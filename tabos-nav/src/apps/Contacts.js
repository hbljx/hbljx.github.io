import { computed, nextTick, ref } from '../../vendor/vue.esm-browser.prod.js';
import { MacSymbol } from '../components/MacSymbol.js';
import { confirmAction, MacDialog } from '../components/Dialogs.js';
import { PublicPhones } from '../components/PublicPhones.js';
import { state, notify } from '../store/state.js';
import { launch, onIntent } from '../store/intent.js';
import { syncBirthday, deleteBirthday } from '../store/daily.js';
import { openTabOSDB, storePut } from '../store/db.js';
import { formatLiteLunar } from '../data/lunar-lite.js';
import { asDate } from '../store/schedule.js';
import { person, cleanPhone, phones, emails, findContacts, websiteLink, mapLink, vCards, readContacts, mergePeople } from '../data/people.js';

const id = () => 'ct-' + (crypto.randomUUID?.() || Date.now() + '-' + Math.random().toString(36).slice(2));

async function commit(updates, removed = [], restoreBirthday = null) {
  try {
    const db = await openTabOSDB();
    await new Promise((resolve, reject) => {
      const tx = db.transaction('contacts', 'readwrite');
      tx.oncomplete = resolve;
      tx.onabort = () => reject(tx.error);
      const store = tx.objectStore('contacts');
      for (const row of updates) store.put(row);
      for (const key of removed) store.delete(key);
    });
  } catch {
    notify('无法保存联系人', '请检查浏览器是否允许本地存储。', 'warn');
    return false;
  }
  const changed = new Set([...updates.map(c => c.id), ...removed]);
  state.contacts = [...updates, ...state.contacts.filter(c => !changed.has(c.id))];
  for (const key of removed) await deleteBirthday(key);
  if (restoreBirthday && await storePut('todos', restoreBirthday)) {
    state.todos = [restoreBirthday, ...state.todos.filter(t => t.id !== restoreBirthday.id)];
  }
  for (const row of updates) await syncBirthday(row);
  return true;
}

export function toggleFavorite(contact) {
  return commit([person({ ...contact, favorite: !contact.favorite })]);
}

export const Avatar = {
  props: { person: Object },
  template: '<span class="person-avatar" aria-hidden="true"><img v-if="person.avatar" :src="person.avatar" alt="" /><template v-else>{{ Array.from(person.name || "人")[0] }}</template></span>'
};

function exportContacts(contacts, json = false) {
  const data = json ? JSON.stringify(contacts, null, 2) : vCards(contacts);
  const url = URL.createObjectURL(new Blob([data], { type: json ? 'application/json' : 'text/vcard;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = (contacts.length === 1 ? contacts[0].name : '通讯录') + (json ? '.json' : '.vcf');
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

function lunarText(date) {
  const label = formatLiteLunar(asDate(date)).monthDay;
  return label ? '农历' + label : '农历生日';
}

const details = { nickname: '昵称', company: '公司', job: '职位', address: '家庭住址', birthday: '生日',
  wechat: '微信', qq: 'QQ', website: '网站', tag: '分组', notes: '备注' };

export const ContactsApp = {
  components: { MacSymbol, PublicPhones, Avatar, MacDialog },
  setup() {
    const query = ref(''), group = ref(''), selected = ref(''), draft = ref(null);
    const tools = ref(false), hotlines = ref(false), saving = ref(false), pane = ref(null);
    const current = computed(() => state.contacts.find(c => c.id === selected.value));
    const groups = computed(() => [...new Set(state.contacts.map(c => c.tag || '个人'))]);
    const results = computed(() => findContacts(state.contacts, query.value)
      .filter(c => !group.value || (group.value === '*' ? c.favorite : (c.tag || '个人') === group.value))
      .sort((a, b) => a.name.localeCompare(b.name, 'zh-CN')));
    const duplicates = computed(() => mergePeople(state.contacts));
    const collision = ref(null);

    function show(contactId = '') {
      selected.value = contactId;
      collision.value = null;
      tools.value = hotlines.value = false;
      draft.value = null;
      nextTick(() => pane.value?.scrollTo(0, 0));
    }
    function edit(contact = {}, focus) {
      draft.value = person(contact);
      tools.value = hotlines.value = false;
      nextTick(() => {
        pane.value?.scrollTo(0, 0);
        if (focus) pane.value?.querySelector('input[type="' + focus + '"]')?.focus();
      });
    }
    onIntent('contacts', async data => {
      if (draft.value && !await confirmAction({ title: '放弃未保存的修改？', confirmLabel: '放弃', destructive: true })) return;
      show(data.action === 'show' ? data.id : '');
      if (data.action === 'new') edit({ phone: data.number, email: data.email, name: data.name });
    });
    async function save(choice) {
      if (saving.value || !draft.value?.name.trim()) return;
      let row = person(draft.value);
      if (row.website && !websiteLink(row.website)) return notify('请输入有效的网站地址', '', 'warn');
      const removed = [];
      if (!choice) {
        // Respect duplicates deliberately saved separately when editing other fields.
        const old = new Set(phones(current.value || {}).map(cleanPhone));
        const added = new Set(phones(row).map(cleanPhone).filter(n => /\d/.test(n) && !old.has(n)));
        const other = state.contacts.find(c => c.id !== row.id && phones(c).some(n => added.has(cleanPhone(n))));
        if (other) {
          collision.value = { other, number: phones(other).find(n => added.has(cleanPhone(n))) };
          return;
        }
      } else if (choice === 'update') {
        const other = collision.value.other;
        if (row.id) removed.push(row.id);
        if (!row.id && row.tag === '个人') row.tag = other.tag;
        row = mergePeople([row, other]).updates[0];
        row.id = other.id;
      }
      collision.value = null;
      row.id ||= id();
      saving.value = true;
      if (await commit([row], removed)) {
        show(row.id);
        if (!groups.value.includes(group.value)) group.value = '';
        notify('已保存联系人', row.name);
      }
      saving.value = false;
    }
    async function remove(contact) {
      if (!await confirmAction({ title: '删除联系人？', message: '将删除「' + contact.name + '」及其生日提醒。',
        confirmLabel: '删除', destructive: true })) return;
      const snapshot = person(contact);
      const reminder = state.todos.find(todo => todo.contactId === contact.id);
      if (await commit([], [contact.id])) {
        query.value = group.value = '';
        show();
        notify('已删除联系人', snapshot.name, 'info', {
          label: '撤销',
          async run() {
            if (state.contacts.some(c => c.id === snapshot.id)) return;
            if (await commit([snapshot], [], reminder && { ...reminder })) notify('已恢复联系人', snapshot.name);
          }
        });
      }
    }
    async function importFile(e) {
      const file = e.target.files[0];
      e.target.value = '';
      if (!file) return;
      let rows;
      try {
        rows = readContacts(await file.text());
        if (!rows.length) throw new Error();
      } catch {
        return notify('未找到可导入的联系人', '请选择 vCard 或本站导出的 JSON 备份。', 'warn');
      }
      if (!await confirmAction({ title: '导入 ' + rows.length + ' 位联系人？',
        message: '保留现有联系人，导入后可合并重复项。', confirmLabel: '导入' })) return;
      if (await commit(rows.map(row => ({ ...row, id: id() })))) {
        query.value = group.value = '';
        show();
        notify('已导入联系人', rows.length + ' 位');
      }
    }
    async function merge() {
      const { updates, removed } = duplicates.value;
      if (!removed.length || !await confirmAction({ title: '合并重复联系人？',
        message: '按相同的电话号码或邮箱合并 ' + updates.length + ' 组联系人，移除 ' + removed.length +
          ' 条重复记录。保留所有号码和邮箱，其他冲突信息存入备注。建议先导出备份。',
        confirmLabel: '合并', destructive: true })) return;
      if (await commit(updates, removed)) {
        group.value = '';
        show();
        notify('已合并重复联系人');
      }
    }
    async function setAvatar(e) {
      const file = e.target.files[0];
      e.target.value = '';
      if (!file) return;
      const record = draft.value;
      try {
        const bitmap = await createImageBitmap(file);
        const size = Math.min(bitmap.width, bitmap.height);
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 240;
        canvas.getContext('2d').drawImage(bitmap, (bitmap.width - size) / 2, (bitmap.height - size) / 2, size, size, 0, 0, 240, 240);
        bitmap.close();
        record.avatar = canvas.toDataURL('image/jpeg', .86);
      } catch { notify('无法读取头像', '请选择照片文件。', 'warn'); }
    }
    function birthday(c) {
      launch('calendar', { action: 'birthday', name: c.name, date: c.birthday, id: c.id, lunar: c.lunar });
    }
    function dial(number) { launch('phone', { action: 'dial', number }); }
    function compose(to) { launch('mail', { action: 'compose', to }); }
    return { state, query, group, groups, show, draft, current, results, tools, hotlines, saving, pane,
      contacts: { phone: '电话号码', email: '电子邮箱' }, other: { phone: 'extraPhones', email: 'extraEmails' },
      details, edit, save, remove, importFile, exportContacts, duplicates, collision, merge, toggleFavorite, setAvatar,
      birthday, lunarText, dial, compose, phones, emails, websiteLink, mapLink };
  },
  template: `
    <div class="phone-app contacts-app">
      <main v-if="!hotlines" class="app-main-pane people-pane" ref="pane">
        <form v-if="draft" class="person-edit" @submit.prevent="save()">
          <div class="people-bar">
            <button type="button" @click="draft = null">取消</button>
            <h3>{{ draft.id ? '编辑联系人' : '新建联系人' }}</h3>
            <button type="submit" :disabled="!draft.name.trim() || saving">完成</button>
          </div>
          <div class="person-hero">
            <Avatar :person="draft" />
            <input ref="photo" type="file" hidden accept="image/*" @change="setAvatar">
            <button type="button" @click="$refs.photo.click()">{{ draft.avatar ? '更换头像' : '添加头像' }}</button>
            <button v-if="draft.avatar" type="button" @click="draft.avatar = ''">移除头像</button>
          </div>
          <div class="people-card">
            <label><span>姓名</span><input aria-label="姓名" v-model="draft.name" required placeholder="必填" autocomplete="off"></label>
            <template v-for="(title,key) in contacts" :key="key">
              <label><span>{{ title }}</span>
                <input :type="key==='phone'?'tel':'email'" v-model="draft[key]" :aria-label="title" :placeholder="title">
                <button type="button" class="icon-btn" :aria-label="'添加' + title" @click="draft[other[key]].push('')"><MacSymbol name="plus"/></button>
              </label>
              <div class="person-extra" v-for="(_, i) in draft[other[key]]" :key="i">
                <input :type="key==='phone'?'tel':'email'" v-model="draft[other[key]][i]" :aria-label="title + (i+2)" :placeholder="'其他' + title">
                <button type="button" class="icon-btn" :aria-label="'移除' + title + (i+2)" @click="draft[other[key]].splice(i,1)"><MacSymbol name="minus"/></button>
              </div>
            </template>
          </div>
          <div class="people-card">
            <template v-for="(title,key) in details" :key="key">
              <label><span>{{ title }}</span>
                <textarea v-if="key==='notes'" rows="3" v-model="draft.notes" aria-label="备注"></textarea>
                <input v-else :type="key==='birthday'?'date':'text'" :list="key==='tag'?'person-groups':null" :aria-label="title"
                  v-model="draft[key]" :placeholder="key==='website'?'example.com':title">
              </label>
              <label v-if="key==='birthday' && draft.birthday">
                <span>农历生日</span><input type="checkbox" v-model="draft.lunar" aria-label="农历生日">
                {{ draft.lunar ? '每年' + lunarText(draft.birthday) + '提醒' : '每年按公历提醒' }}
              </label>
            </template>
            <datalist id="person-groups"><option v-for="g in groups" :key="g" :value="g"></option></datalist>
          </div>
          <button class="apple-btn" type="submit" :disabled="!draft.name.trim() || saving">{{ draft.id ? '保存修改' : '添加到通讯录' }}</button>
        </form>
        <template v-else-if="current">
          <div class="people-bar">
            <button @click="show()"><MacSymbol name="back"/>联系人</button>
            <button class="icon-btn person-more" title="更多操作" aria-label="更多操作" :aria-expanded="tools" @click="tools=!tools"><MacSymbol name="ellipsis" :size="22"/></button>
            <button @click="edit(current)">编辑</button>
          </div>
          <div v-if="tools" class="people-card people-tools">
            <button @click="exportContacts([current],true)">导出 JSON 备份</button>
            <button class="people-danger" @click="remove(current)">删除联系人</button>
          </div>
          <div class="person-hero">
            <Avatar :person="current" /><h2>{{ current.name }}</h2>
            <p>{{ [current.company,current.job].filter(Boolean).join(' · ') }}</p>
          </div>
          <div class="person-actions">
            <button @click="phones(current).length ? dial(phones(current)[0]) : edit(current,'tel')"><MacSymbol name="phone"/>{{ phones(current).length ? '查看号码' : '补充号码' }}</button>
            <button @click="emails(current).length ? compose(emails(current)[0]) : edit(current,'email')"><MacSymbol name="mail"/>{{ emails(current).length ? '写邮件' : '补充邮箱' }}</button>
            <button @click="toggleFavorite(current)" :aria-pressed="!!current.favorite"><MacSymbol name="heart"/>{{ current.favorite?'已收藏':'收藏' }}</button>
            <button @click="exportContacts([current])"><MacSymbol name="download"/>导出</button>
          </div>
          <div class="people-card person-info">
            <button v-for="number in phones(current)" :key="number" @click="dial(number)"><small>电话</small>{{ number }}</button>
            <button v-for="email in emails(current)" :key="email" @click="compose(email)"><small>邮箱</small>{{ email }}</button>
            <template v-for="(title,key) in details" :key="key">
              <template v-if="current[key]">
                <button v-if="key==='birthday'" @click="birthday(current)"><small>生日 · 打开日历</small>{{ current.birthday }}{{ current.lunar?' · '+lunarText(current.birthday):'' }}</button>
                <a v-else-if="key==='address'" :href="mapLink(current.address)" target="_blank" rel="noopener noreferrer"><small>家庭住址 · 打开地图 ↗</small>{{ current.address }}</a>
                <a v-else-if="key==='website' && websiteLink(current.website)" :href="websiteLink(current.website)" target="_blank" rel="noopener noreferrer"><small>网站 ↗</small>{{ current.website }}</a>
                <div v-else class="selectable-text"><small>{{ title }}</small>{{ current[key] }}</div>
              </template>
            </template>
          </div>
        </template>
        <template v-else>
          <div class="people-bar">
            <h2>联系人</h2>
            <button class="icon-btn" title="管理通讯录" aria-label="管理通讯录" :aria-expanded="tools" @click="tools=!tools"><MacSymbol name="ellipsis" :size="22"/></button>
            <button class="icon-btn" title="新建联系人" aria-label="新建联系人" @click="edit()"><MacSymbol name="plus" :size="22"/></button>
          </div>
          <div v-if="tools" class="people-card people-tools">
            <input hidden ref="filePicker" type="file" accept=".vcf,.vcard,.json" @change="importFile">
            <button @click="$refs.filePicker.click()">导入 vCard 或 JSON</button>
            <button :disabled="!state.contacts.length" @click="exportContacts(state.contacts)">导出全部 vCard</button>
            <button :disabled="!state.contacts.length" @click="exportContacts(state.contacts,true)">导出 JSON 备份</button>
            <button :disabled="!duplicates.removed.length" @click="merge">合并重复联系人（{{ duplicates.updates.length }} 组）</button>
          </div>
          <div v-if="!state.contacts.length" class="people-start">
            <MacSymbol name="book" :size="42"/>
            <h3>暂无联系人</h3>
            <button class="apple-btn" @click="edit()"><MacSymbol name="plus"/>添加第一位联系人</button>
          </div>
          <label v-if="state.contacts.length" class="phone-search"><MacSymbol name="search"/><input v-model="query" type="search" aria-label="搜索联系人" placeholder="搜索姓名、拼音首字母或号码"></label>
          <div v-if="state.contacts.length" class="people-filter">
            <select class="apple-input" v-model="group" aria-label="联系人分组">
              <option value="">所有联系人</option><option value="*">常用收藏</option>
              <option v-for="name in groups" :key="name" :value="name">{{ name }}</option>
            </select>
            <span>{{ results.length }} 位</span>
          </div>
          <div class="people-card" v-if="results.length">
            <button class="person-row" v-for="c in results" :key="c.id" @click="show(c.id)">
              <Avatar :person="c"/><span><strong>{{ c.name }}</strong><small>{{ c.company || phones(c)[0] || emails(c)[0] || c.tag }}</small></span>
              <MacSymbol v-if="c.favorite" name="heart" class="person-liked"/><MacSymbol name="forward"/>
            </button>
          </div>
          <p class="system-empty" v-else-if="state.contacts.length">未找到匹配的联系人</p>
        </template>
      </main>
      <PublicPhones v-else/>
      <MacDialog v-if="collision" class="person-duplicate" title="号码已在通讯录中" @dismiss="collision=null">
        <p class="dialog-message">「{{ collision.other.name }}」已使用 {{ collision.number }}。更新已有联系人，还是另存一位？</p>
        <p v-if="draft.id" class="dialog-message">更新会将当前联系人合并到「{{ collision.other.name }}」。</p>
        <div class="dialog-actions">
          <button class="apple-btn" @click="save('update')">更新已有联系人</button>
          <button class="apple-btn secondary" @click="save('separate')">另存一位</button>
          <button class="apple-btn secondary" autofocus @click="collision=null">取消</button>
        </div>
      </MacDialog>
      <div v-if="!draft && !current" class="people-tabs">
        <button @click="hotlines=false" :aria-pressed="!hotlines"><MacSymbol name="book"/>我的联系人</button>
        <button @click="hotlines=true" :aria-pressed="hotlines"><MacSymbol name="phone"/>公益热线</button>
      </div>
    </div>
  `
};
