// Only the selected provider receives the typed text. Never send the local
// matches or the user's bookmark paths to a suggestion service.
export const searchEngines = [
  {
    id: 'bing', name: '必应', url: 'https://www.bing.com/search?q=',
    suggest: 'https://api.bing.com/qsonhs.aspx?type=cb&cb=suggest&mkt=zh-CN&q=',
    parse: data => data?.AS?.Results?.flatMap(group => group.Suggests.map(item => item.Txt))
  },
  {
    id: 'baidu', name: '百度', url: 'https://www.baidu.com/s?wd=',
    suggest: 'https://suggestion.baidu.com/su?cb=suggest&ie=utf-8&oe=utf-8&wd=',
    parse: data => data?.s
  },
  {
    id: 'google', name: '谷歌', url: 'https://www.google.com/search?q=',
    suggest: 'https://suggestqueries.google.com/complete/search?client=youtube&hl=zh-CN&callback=suggest&q=',
    parse: data => data?.[1]?.map(item => Array.isArray(item) ? item[0] : item)
  }
];

// Leave addresses, long identifiers and likely credentials on the device.
export function canSuggest(text) {
  return text.length > 0 && text.length <= 80 && !/[@:/\\?#=]|\d{7}|[a-z0-9_-]{24}|\b(?:password|token|bearer)\b|密码|验证码/i.test(text);
}

// The public JSONP endpoints don't provide CORS. Run them in disposable,
// opaque-origin frames, never as scripts with access to the desktop's data.
export function requestSuggestions(engine, text, receive) {
  const frame = document.createElement('iframe');
  frame.hidden = true;
  frame.credentialless = true;
  frame.referrerPolicy = 'no-referrer';
  frame.sandbox = 'allow-scripts';
  const source = new URL(engine.suggest + encodeURIComponent(text));
  frame.srcdoc = `<meta name="referrer" content="no-referrer">
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' ${source.origin}">
    <script>
      function suggest(data) { parent.postMessage(data, '*') }
      onmessage = event => {
        if (event.source !== parent) return;
        onmessage = null;
        const script = document.createElement('script');
        script.src = event.data;
        script.onerror = () => suggest(null);
        document.head.append(script);
      };
    </script>`;
  frame.addEventListener('load', () => frame.contentWindow?.postMessage(source.href, '*'), { once: true });
  const timer = setTimeout(stop, 3500);
  function stop() {
    clearTimeout(timer);
    window.removeEventListener('message', onResult);
    frame.remove();
  }
  function onResult(event) {
    if (event.source !== frame.contentWindow || event.origin !== 'null') return;
    stop();
    let words;
    try { words = engine.parse(event.data); } catch { return; }
    if (!Array.isArray(words)) return;
    const terms = new Set([text.toLowerCase()]);
    const suggestions = [];
    for (const word of words) {
      if (typeof word !== 'string' || word.length > 100) continue;
      const value = word.trim();
      if (!value || terms.has(value.toLowerCase())) continue;
      terms.add(value.toLowerCase());
      suggestions.push(value);
      if (suggestions.length === 5) break;
    }
    receive(suggestions);
  }
  window.addEventListener('message', onResult);
  document.body.append(frame);
  return stop;
}
