/* Local navigation data. No network access and no HTML evaluation. */
export const NavigationStore = (() => {
  "use strict";
  const STORAGE_KEY = "li-plus-navigation-v1";
  const clone = value => JSON.parse(JSON.stringify(value));
  const isRecord = value => value !== null && typeof value === "object" && !Array.isArray(value);
  const fail = message => { throw new Error(message); };
  function text(value, label, max, required = false) {
    if (value === undefined && !required) return "";
    if (typeof value !== "string") fail(`${label}格式不正确。`);
    const result = value.trim();
    if (required && !result) fail(`请填写${label}。`);
    if (result.length > max) fail(`${label}不能超过 ${max} 个字符。`);
    return result;
  }
  function url(value) {
    const input = text(value, "网址", 4096, true);
    if (!/^https?:\/\//i.test(input) || /[\u0000-\u0020\u007f]/.test(input)) fail("网址须以 https:// 或 http:// 开头，且不能包含空格。");
    let parsed;
    try { parsed = new URL(input); } catch { fail("请输入有效的网址。"); }
    if (!['https:', 'http:'].includes(parsed.protocol) || !parsed.hostname || parsed.username || parsed.password) fail("网址不能包含登录凭据，且仅支持 HTTP 或 HTTPS。");
    return parsed.href;
  }
  function icon(value) {
    const input = text(value, "图标地址", 4096);
    if (!input) return "";
    if (/^https:\/\//i.test(input)) return url(input);
    if (/^(?:assets|uploads|style)\/[A-Za-z0-9_./-]+$/.test(input) && !input.split('/').some(part => part === '..' || part === '.')) return input;
    fail("图标仅支持站内素材路径或 HTTPS 图片地址。");
  }
  function collections(value) {
    if (!Array.isArray(value) || !value.length || value.some(item => item !== "original" && item !== "bookmarks")) fail("请至少选择一个有效的收藏范围。");
    return [...new Set(value)];
  }
  function stableId(value) {
    let hash = 2166136261;
    for (let i = 0; i < value.length; i++) hash = Math.imul(hash ^ value.charCodeAt(i), 16777619) >>> 0;
    return `site-${hash.toString(36)}`;
  }
  function create(baseData, storage) {
    if (!isRecord(baseData) || !Array.isArray(baseData.groups) || !Array.isArray(baseData.quickLinks)) fail("网站初始数据格式不正确。");
    const template = clone(baseData);
    const groupIds = new Set();
    for (const group of template.groups) {
      if (!isRecord(group) || typeof group.id !== "string" || !/^[a-zA-Z0-9_-]{1,100}$/.test(group.id) || group.id === "quickLinks" || groupIds.has(group.id)) fail("网站分类数据格式不正确。");
      groupIds.add(group.id);
    }
    function normalizeData(value) {
      if (!isRecord(value) || !Array.isArray(value.groups) || !Array.isArray(value.quickLinks)) fail("请选择由本站导出的 JSON 备份文件。");
      const incomingGroups = new Map();
      let legacyTools = null;
      for (const group of value.groups) {
        // Older browser saves and exported backups still contain both categories.
        if (isRecord(group) && group.id === 'common-tools') {
          if (legacyTools || !Array.isArray(group.items)) fail("备份文件中的分类与当前网站不匹配。");
          legacyTools = group;
          continue;
        }
        if (!isRecord(group) || !groupIds.has(group.id) || incomingGroups.has(group.id) || !Array.isArray(group.items)) fail("备份文件中的分类与当前网站不匹配。");
        incomingGroups.set(group.id, group);
      }
      const splitGoogle = groupIds.has('google-series') && !incomingGroups.has('google-series');
      if (splitGoogle) incomingGroups.set('google-series', { items: [] });
      if (incomingGroups.size !== groupIds.size) fail("备份文件缺少分类，请使用完整备份。");
      if (legacyTools) {
        const common = incomingGroups.get('common-sites');
        incomingGroups.set('common-sites', { ...common, items: [...common.items, ...legacyTools.items] });
      }
      const usedUrls = new Set(), usedIds = new Set();
      let count = 0;
      function normalizeItem(item) {
        if (!isRecord(item)) fail("备份中包含无效的网址条目。");
        if (++count > 10000) fail("单份备份最多支持 10000 个网址。");
        const normalizedUrl = url(item.url);
        if (usedUrls.has(normalizedUrl)) fail(`网址已存在：${normalizedUrl}`);
        usedUrls.add(normalizedUrl);
        let id = item.id;
        if (id === undefined) {
          id = stableId(normalizedUrl);
          let suffix = 1;
          while (usedIds.has(id)) id = `${stableId(normalizedUrl)}-${suffix++}`;
        }
        if (typeof id !== "string" || !/^[a-zA-Z0-9_-]{1,100}$/.test(id) || usedIds.has(id)) fail("备份中的网址编号无效或重复。");
        usedIds.add(id);
        const result = { id, name: text(item.name, "网站名称", 200, true), url: normalizedUrl, description: text(item.description, "说明", 1000), icon: icon(item.icon), collections: collections(item.collections === undefined ? ["original"] : item.collections) };
        if (item.section !== undefined) result.section = text(item.section, "分区", 120);
        if (item.bookmarkFolder !== undefined) result.bookmarkFolder = text(item.bookmarkFolder, "书签文件夹", 200);
        if (item.aliases !== undefined) {
          if (!Array.isArray(item.aliases) || item.aliases.length > 30) fail("网址别名格式不正确。");
          result.aliases = item.aliases.map(value => text(value, "网址别名", 200));
        }
        return result;
      }
      // Configuration, categories and search engines always come from this site's source.
      const result = clone(template);
      result.quickLinks = value.quickLinks.map(normalizeItem);
      result.groups = template.groups.map(group => ({ ...clone(group), items: incomingGroups.get(group.id).items.map(normalizeItem) }));
      if (splitGoogle) {
        // Move only links still in Common. Keep custom labels, manual moves and deletions.
        const common = result.groups.find(group => group.id === 'common-sites');
        const google = result.groups.find(group => group.id === 'google-series');
        for (const site of template.groups.find(group => group.id === google.id).items) {
          const index = common.items.findIndex(item => item.url === site.url);
          if (index !== -1) {
            const [item] = common.items.splice(index, 1);
            // Gmail and Gemini previously inherited unrelated icons and descriptions.
            if (item.icon === 'uploads/gd.png' || item.icon === 'uploads/ms.ico') item.icon = site.icon;
            if (item.description === '让更多人和企业轻松掌控设计，创造价值。' ||
                item.description === '免费强大的网盘的搜索引擎。') item.description = site.description;
            google.items.push(item);
          } else if (site.id === 'site-1vzs0d5' && !usedUrls.has(site.url) && !usedIds.has(site.id)) {
            // AI Studio is the only new default in this split.
            google.items.push(normalizeItem(site));
          }
        }
      }
      return result;
    }
    const base = normalizeData(baseData);
    const baseJSON = JSON.stringify(base);
    let data = clone(base), previous = null, notice = "";
    if (storage && typeof storage.getItem === "function") {
      try {
        const saved = storage.getItem(STORAGE_KEY);
        if (saved !== null && saved !== undefined) {
          const parsed = JSON.parse(saved);
          if (!isRecord(parsed) || parsed.version !== 1) fail("不支持的备份版本。");
          data = normalizeData(parsed.data);
          const keep = item => !(item.id === 'site-1sm065g' && new URL(item.url).hostname === 'real-cugan.webgpu.me');
          data.quickLinks = data.quickLinks.filter(keep);
          for (const group of data.groups) group.items = group.items.filter(keep);
          // Saved directories are full snapshots. Keep custom names and edited URLs.
          const savedItems = allItems(data);
          const previousNames = new Map([
            ['site-1ypukbr', 'ChKSz API - 免费稳定的多平台音乐 API 服务'],
            ['site-nphia', '验证 OpenAI 生成的图像 | OpenAI'],
            ['site-1agtj86', 'image-2 API 的图片生成与编辑工具'],
            ['site-1uph2ir', 'WPS政府版/安装版/绿色版/单文件版（全网最全）'],
            ['site-al7dyd', '全国图书馆参考咨询联盟 文献传递'],
          ]);
          const defaults = new Map(allItems(base).map(item => [item.id, item]));
          for (const item of savedItems) {
            if (item.name !== previousNames.get(item.id)) continue;
            const current = defaults.get(item.id);
            if (current?.url === item.url) item.name = current.name;
          }
          const mimo = savedItems.find(item => item.id === 'site-187vukk');
          if (mimo?.url === 'https://tts.cngov.cc.cd/' && /^mimo\s?tts$/i.test(mimo.name)) {
            const current = defaults.get(mimo.id);
            if (current && !savedItems.some(item => item.url === current.url)) {
              mimo.name = current.name;
              mimo.url = current.url;
            }
          }
        }
      } catch {
        notice = "无法读取本地收藏，已显示网站默认内容。原有本地数据未覆盖。";
      }
    } else notice = "浏览器未开放本地存储，当前无法保存修改。";

    function persist(next) {
      try {
        if (!storage || typeof storage.setItem !== "function" || typeof storage.removeItem !== "function") throw new Error("Storage unavailable");
        if (JSON.stringify(next) === baseJSON) storage.removeItem(STORAGE_KEY);
        else storage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, data: next }));
      } catch { fail("保存失败：浏览器存储不可用或空间不足。当前收藏没有改动，请先导出备份或检查浏览器设置。"); }
    }
    function commit(next) {
      persist(next);
      previous = data;
      data = next;
      notice = "";
    }
    function allItems(source) { return [...source.quickLinks, ...source.groups.flatMap(group => group.items)]; }
    function locate(source, id) {
      if (typeof id !== "string" || !id) fail("找不到这个网址，请刷新后重试。");
      for (const group of [{ id: "quickLinks", items: source.quickLinks }, ...source.groups]) {
        const index = group.items.findIndex(item => item.id === id);
        if (index !== -1) return { item: group.items[index], list: group.items, index, groupId: group.id };
      }
      fail("找不到这个网址，可能已被删除。");
    }
    function save(input) {
      if (!isRecord(input)) fail("网址内容格式不正确。");
      const next = clone(data);
      const found = input.id ? locate(next, input.id) : null;
      if (input.groupId !== "quickLinks" && !groupIds.has(input.groupId)) fail("请选择有效的网站分类。");
      const normalizedUrl = url(input.url);
      if (allItems(next).some(item => item.url === normalizedUrl && item.id !== found?.item.id)) fail("这个网址已经在收藏中，请编辑现有条目。");
      let id = found?.item.id || stableId(normalizedUrl);
      if (!found) {
        let suffix = 1;
        while (allItems(next).some(item => item.id === id)) id = `${stableId(normalizedUrl)}-${suffix++}`;
      }
      const item = { ...(found?.item || {}), id, name: text(input.name, "网站名称", 200, true), url: normalizedUrl, description: text(input.description, "说明", 1000), collections: collections(input.collections), section: text(input.section, "分区", 120) };
      if (!found || found.item.url !== normalizedUrl) { item.icon = ""; item.aliases = []; }
      if (input.groupId === "quickLinks") delete item.section;
      else if (found?.groupId !== input.groupId) {
        const group = next.groups.find(group => group.id === input.groupId);
        if (group.originalFolder) item.bookmarkFolder = group.originalFolder;
        else delete item.bookmarkFolder;
      }
      const target = input.groupId === "quickLinks" ? next.quickLinks : next.groups.find(group => group.id === input.groupId).items;
      if (found?.groupId === input.groupId) target[found.index] = item;
      else { if (found) found.list.splice(found.index, 1); target.push(item); }
      commit(normalizeData(next));
      return id;
    }
    return {
      getData: () => clone(data),
      getNotice: () => notice,
      save,
      remove(id) {
        const next = clone(data), found = locate(next, id);
        found.list.splice(found.index, 1);
        commit(next);
      },
      undo() {
        if (!previous) return false;
        persist(previous);
        data = previous;
        previous = null;
        notice = "";
        return true;
      },
      reset() { commit(clone(base)); },
      importData(value) {
        let parsed = value;
        if (typeof value === "string") {
          try { parsed = JSON.parse(value); } catch { fail("JSON 文件无法读取，请选择有效的收藏备份。"); }
        }
        commit(normalizeData(parsed));
      },
      exportData: () => JSON.stringify(data, null, 2),
      hasSavedChanges: () => JSON.stringify(data) !== baseJSON,
      canUndo: () => previous !== null
    };
  }
  return Object.freeze({ create, STORAGE_KEY });
})();
