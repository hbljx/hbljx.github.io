import { ref } from '../../vendor/vue.esm-browser.prod.js';
import { MacSymbol } from '../components/MacSymbol.js';
import { MacDialog, confirmAction } from '../components/Dialogs.js';
import { mapLink } from '../data/people.js';
import { kvGet, kvSet } from '../store/db.js';
import { notify } from '../store/state.js';

const key = 'saved_places_v1';
const defaults = [{ name: '家庭', address: '' }, { name: '公司', address: '' }];

export const Places = {
  components: { MacDialog, MacSymbol },
  props: { address: String },
  emits: ['search'],
  setup(props) {
    const places = ref(defaults), editing = ref(null), index = ref(-1);
    const ready = ref(false);
    kvGet(key).then(rows => {
      if (Array.isArray(rows) && rows.length >= 2) places.value = rows;
      ready.value = true;
    });
    function edit(i) {
      index.value = i;
      editing.value = { name: places.value[i]?.name || '', address: places.value[i]?.address || props.address };
    }
    async function save(remove = false) {
      const entry = { name: editing.value.name.trim(), address: editing.value.address.trim() };
      const rows = places.value.slice();
      const i = index.value;
      if (remove) {
        if (!await confirmAction({ title: '移除已保存的地点？', message: rows[i].name,
          confirmLabel: '移除', destructive: true })) return;
        if (i < 2) rows[i] = { ...defaults[i] };
        else rows.splice(i, 1);
      } else if (!entry.name || !entry.address) return;
      else if (i === -1) rows.push(entry);
      else rows[i] = entry;
      if (!await kvSet(key, rows)) return notify('地点保存失败', '请检查本地存储权限。', 'warn');
      places.value = rows;
      editing.value = null;
    }
    return { places, edit, editing, index, ready, save, mapLink };
  },
  template: `
    <section class="saved-places" aria-label="常用地点">
      <a class="apple-btn" :href="mapLink(address,true)" target="_blank" rel="noopener noreferrer" :title="'导航到'+address">
        <MacSymbol name="location"/>导航
      </a>
      <button class="icon-btn" aria-label="添加常用地点" title="添加常用地点" :disabled="!ready" @click="edit(-1)"><MacSymbol name="plus" :size="20"/></button>
      <div class="places-rail">
        <div v-for="(place,i) in places" :key="i" class="saved-place">
          <button :disabled="!ready" :title="place.address || '设置'+place.name+'地址'"
            @click="place.address ? $emit('search',place.address) : edit(i)">
            <MacSymbol :name="i===0?'home':i===1?'briefcase':'bookmark'"/><span>{{ place.name }}</span>
          </button>
          <template v-if="place.address">
            <a :href="mapLink(place.address,true)" :aria-label="'导航到'+place.name" :title="'导航到'+place.name" target="_blank" rel="noopener noreferrer"><MacSymbol name="location"/></a>
            <button :aria-label="'编辑'+place.name" title="编辑地点" @click="edit(i)"><MacSymbol name="ellipsis"/></button>
          </template>
        </div>
      </div>
      <MacDialog v-if="editing" class="place-editor" :title="index===-1?'添加常用地点':'编辑地点'" @dismiss="editing=null">
        <form @submit.prevent="save()">
          <label>名称<input class="apple-input" v-model="editing.name" required maxlength="40" :readonly="index===0 || index===1" placeholder="地点名称"></label>
          <label>地址<input class="apple-input" v-model="editing.address" required maxlength="240" placeholder="详细地址"></label>
          <p>地址仅保存在本机。搜索或导航时会将地址交给地图服务。</p>
          <button v-if="places[index]?.address" type="button" class="people-danger" @click="save(true)">移除地点</button>
          <div class="dialog-actions">
            <button type="button" class="apple-btn secondary" @click="editing=null">取消</button>
            <button type="submit" class="apple-btn" :disabled="!editing.name.trim() || !editing.address.trim()">保存</button>
          </div>
        </form>
      </MacDialog>
    </section>
  `
};
