// Only the Worker touches the shared store. No site visitor needs credentials.
export default {
  async fetch(request, env) {
    if (new URL(request.url).pathname !== '/messages') return new Response(null, { status: 404 });
    const wall = () => env.WALL.get(env.WALL.idFromName('public'));
    if (request.method === 'DELETE') {
      if (!env.ADMIN_TOKEN || request.headers.get('Authorization') !== 'Bearer ' + env.ADMIN_TOKEN) {
        return new Response(null, { status: 403 });
      }
      return wall().fetch(request);
    }
    const origin = request.headers.get('Origin');
    if (!origin || !env.SITE.split(',').map(s => s.trim()).includes(origin)) {
      return new Response(null, { status: 403 });
    }
    const headers = {
      'Access-Control-Allow-Origin': origin, 'Vary': 'Origin', 'Cache-Control': 'no-store',
      'Access-Control-Allow-Methods': 'GET, POST', 'Access-Control-Allow-Headers': 'Content-Type'
    };
    const fail = status => new Response(null, { status, headers });
    if (request.method === 'OPTIONS') return fail(204);
    if (!['GET', 'POST'].includes(request.method)) return fail(405);
    if (request.method === 'POST') {
      if (!/^application\/json\b/i.test(request.headers.get('Content-Type'))) return fail(415);
      const length = Number(request.headers.get('Content-Length'));
      if (!length || length > 2048) return fail(413);
      const key = request.headers.get('CF-Connecting-IP') || 'local';
      if (!(await env.WALL_LIMIT.limit({ key })).success) return fail(429);
    }
    const result = await wall().fetch(request);
    return new Response(result.body, {
      status: result.status, headers: { ...headers, 'Content-Type': 'application/json; charset=utf-8' }
    });
  }
};

export class MessageWall {
  constructor(ctx) {
    this.sql = ctx.storage.sql;
    this.sql.exec('CREATE TABLE IF NOT EXISTS messages (id TEXT PRIMARY KEY, text TEXT NOT NULL, time INTEGER NOT NULL)');
  }

  async fetch(request) {
    if (request.method === 'DELETE') {
      const id = new URL(request.url).searchParams.get('id');
      if (!id) return new Response(null, { status: 400 });
      this.sql.exec('DELETE FROM messages WHERE id = ?', id);
      return new Response(null, { status: 204 });
    }
    if (request.method === 'POST') {
      const data = await request.json().catch(() => null);
      const text = typeof data?.text === 'string' && data.text.trim();
      if (!text || text.length > 200 || /[\u0000-\u001f\u007f]/.test(text)) {
        return new Response(null, { status: 400 });
      }
      this.sql.exec('INSERT INTO messages VALUES (?, ?, ?)', crypto.randomUUID(), text, Date.now());
      this.sql.exec('DELETE FROM messages WHERE rowid NOT IN (SELECT rowid FROM messages ORDER BY rowid DESC LIMIT 50)');
    }
    return Response.json({ messages: [...this.sql.exec('SELECT id, text, time FROM messages ORDER BY rowid')] });
  }
}
