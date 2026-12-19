export const zones = [
  {
    "id": "blog",
    "name": "全部网址",
    "en": "Directory",
    "icon": "blog",
    "label": "导航手册",
    "groups": []
  },
  {
    "id": "about",
    "name": "日常客厅",
    "en": "Living room",
    "icon": "about",
    "label": "随手收藏与常用入口",
    "groups": [
      "bookmarks-f1",
      "common-sites",
      "google-series"
    ]
  },
  {
    "id": "works",
    "name": "AI 工作台",
    "en": "AI studio",
    "icon": "works",
    "label": "对话、创作与开发",
    "groups": [
      "bookmarks-f5",
      "bookmarks-f6",
      "bookmarks-f8",
      "ai"
    ]
  },
  {
    "id": "writing",
    "name": "灵感书房",
    "en": "Library",
    "icon": "writing",
    "label": "图书、壁纸与设计",
    "groups": [
      "books",
      "bookmarks-f4",
      "design"
    ]
  },
  {
    "id": "coffee",
    "name": "音乐咖啡吧",
    "en": "Music cafe",
    "icon": "coffee",
    "label": "让灵感有个好伴奏",
    "groups": [
      "bookmarks-f3"
    ]
  },
  {
    "id": "lab",
    "name": "工具车库",
    "en": "Workshop",
    "icon": "lab",
    "label": "办公、软件与网络工具",
    "groups": [
      "common-sites",
      "office",
      "software-news",
      "network",
      "software",
      "activation"
    ]
  },
  {
    "id": "court",
    "name": "行情观测站",
    "en": "Market station",
    "icon": "court",
    "label": "行业指数与数据入口",
    "groups": [
      "bookmarks-f2"
    ]
  },
  {
    "id": "pool",
    "name": "社区花园",
    "en": "Community garden",
    "icon": "pool",
    "label": "社区收藏与公益",
    "groups": [
      "bookmarks-f7",
      "charity"
    ]
  }
];

// Keep the homepage and the standalone directory in the same display order.
const priority = new Map(['common-sites', 'google-series', 'software-news'].map((id, index) => [id, index]));
export function directoryGroups(data) {
  return [{ id: 'quickLinks', title: '快捷入口', items: data.quickLinks }, ...data.groups]
    .sort((a, b) => (priority.get(a.id) ?? priority.size) - (priority.get(b.id) ?? priority.size));
}
