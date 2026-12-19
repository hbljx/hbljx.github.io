// Business-only presentation. The shared directory keeps its original groups and order.
const topics = [
  ['ai', 'AI 工具', 'brain-circuit', {
    chat: '智能对话', generation: '图像视频', voice: '语音工具', api: 'API 服务',
  }],
  ['office', '办公协作', 'briefcase-business', {
    mail: '电子邮箱', documents: '办公工具', publishing: '公众号排版', slides: 'PPT 模板',
  }],
  ['finance', '金融行情', 'chart-no-axes-combined', {
    funds: '基金限额', markets: '行情数据',
  }],
  ['design', '设计素材', 'palette', {
    canvas: '在线设计', images: '图片素材', icons: '字体图标', wallpaper: '桌面壁纸',
  }],
  ['learning', '学习阅读', 'book-open', {
    library: '图书文献', courses: '在线课程',
  }],
  ['development', '开发与社区', 'code-xml', {
    coding: '编程开发', forums: '技术社区',
  }],
  ['software', '软件与网络', 'monitor', {
    news: '软件资讯', downloads: '软件下载', systems: '系统工具', network: '网络工具',
  }],
  ['media', '影音与生活', 'music', {
    music: '音乐工具', video: '在线影视', daily: '生活服务',
  }],
  ['community', '公益与社工', 'heart-handshake', {
    social: '社工服务', charity: '公益平台',
  }],
];

// Key exceptions by source group as well as site ID so moving a bookmark to a
// different group respects the new destination. New sites inherit the group default.
function route(fallback, exceptions = {}) {
  const overrides = new Map();
  for (const [section, ids] of Object.entries(exceptions)) {
    for (const id of ids) overrides.set(id, section);
  }
  return id => overrides.get(id) ?? fallback;
}

const routes = new Map([
  ['common-sites', route(null, {
    chat: ['site-1tj7a38', 'site-1rg9kkr', 'site-1351hxs'],
    mail: ['site-semthd'],
    publishing: ['site-9ruonp', 'site-1inm435'],
    canvas: ['site-129j19k'],
    documents: ['site-128t1m9'],
    courses: ['site-1j585c8'],
    coding: ['site-38puz2'],
  })],
  ['google-series', route(null, {
    mail: ['site-1iulbtu'],
    chat: ['site-1dx2srv', 'site-lnv6jj'],
    generation: ['site-1dzut9d'],
    api: ['site-1vzs0d5'],
  })],
  ['office', route('documents')],
  ['bookmarks-f1', route(null, {
    library: ['site-1ksrjxd'],
    network: ['site-xkoxeg'],
    social: ['site-ejzaml'],
    canvas: ['site-7v5wl4'],
  })],
  ['bookmarks-f2', route('markets', {
    funds: ['site-1jzpuzc', 'site-k2h6x8', 'site-1ix5jj2', 'site-1fplqij', 'site-1orzkx3'],
  })],
  ['bookmarks-f3', route('music')],
  ['bookmarks-f4', route('wallpaper')],
  ['bookmarks-f5', route('api', {
    generation: ['site-9on49y'],
    icons: ['site-xfeswc'],
    coding: ['site-1dbs25h'],
  })],
  ['bookmarks-f6', route('generation', {
    api: ['site-3lsh98'],
    canvas: ['site-trmu5d'],
    chat: ['site-9pvihv'],
  })],
  ['bookmarks-f7', route('forums', {
    network: ['site-g096bl', 'site-1oejvkv', 'site-16dof83'],
    slides: ['site-1oknukp', 'site-16mzccw'],
    video: ['site-qti362'],
    coding: ['site-3756m', 'site-18hcz8d', 'site-pbg26n', 'site-1xizv5n', 'site-11pv5h5'],
    voice: ['site-187vukk'],
    daily: ['site-16n1e2c'],
    mail: ['site-19ype75', 'site-1iep3pi'],
    documents: ['site-1t5878u', 'site-1uph2ir'],
    publishing: ['site-1e4595s', 'site-mp5b4d'],
  })],
  ['bookmarks-f8', route('charity')],
  ['books', route('library')],
  ['ai', route('chat', {
    voice: ['site-1pp22cj'],
    library: ['site-1ihknmr', 'site-al7dyd'],
    courses: ['site-11fa2fx'],
  })],
  ['design', route('images', {
    canvas: ['site-pfof83', 'site-4qwuez'],
    icons: ['site-ognsq0', 'site-1d4r0iw'],
    slides: ['site-17mmf9h', 'site-qk0z1l', 'site-1xwg8t7'],
  })],
  ['software-news', route('news', {
    forums: ['site-5sphno', 'site-98pgyg', 'site-1izi96l', 'site-1uecxuj'],
    network: ['site-94w9za'],
  })],
  ['software', route('downloads', {
    music: ['site-m16u5'],
    network: ['site-t8otlj'],
    systems: ['site-7tomt8'],
  })],
  ['activation', route('systems')],
  ['network', route('network', {
    daily: ['site-174xwet', 'site-mec340'],
  })],
  ['charity', route('social', {
    library: ['site-u5x50i'],
    charity: ['site-d8yns'],
  })],
  ['quickLinks', route('daily', {
    coding: ['site-1mo8j1y'],
    video: ['site-1sxiifq'],
  })],
]);

export function buildCategories(groups) {
  const categories = [];
  const bySection = new Map();
  const extra = [];
  for (const group of groups) {
    const common = group.id === 'common-sites';
    if (common && group.items.length) {
      categories.push({
        id: 'common', title: '常用网址', icon: 'compass',
        sections: [{ id: group.id, title: '常用网址', items: group.items.slice() }],
      });
    }
    const sectionFor = routes.get(group.id);
    const unclassified = [];
    for (const site of group.items) {
      const section = sectionFor?.(site.id);
      if (!section) {
        unclassified.push(site);
        continue;
      }
      if (!bySection.has(section)) bySection.set(section, []);
      bySection.get(section).push(site);
    }
    if (unclassified.length) {
      const title = common ? '其他常用' : group.title || '其他网址';
      extra.push({ id: 'custom-' + group.id, title, items: unclassified });
    }
  }
  for (const [id, title, icon, labels] of topics) {
    const sections = Object.entries(labels)
      .filter(([key]) => bySection.has(key))
      .map(([key, label]) => ({ id: key, title: label, items: bySection.get(key) }));
    if (sections.length) categories.push({ id, title, icon, sections });
  }
  if (extra.length) categories.push({ id: 'extra', title: '其他网址', icon: 'folder', sections: extra });
  return categories;
}
