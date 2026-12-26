import { computed, ref } from '../../vendor/vue.esm-browser.prod.js';
import { MacSymbol } from './MacSymbol.js';

// Keep this built-in directory separate from private, editable IndexedDB contacts.
const directory = [
  {
    label: '紧急求助',
    entries: [
      ['110', '公安报警', '人身危险、治安和刑事案件'],
      ['119', '消防救援', '火灾、爆炸和抢险救援'],
      ['120', '医疗急救', '急危重症和意外伤害'],
      ['122', '交通事故报警', '道路交通事故']
    ]
  },
  {
    label: '咨询与维权',
    entries: [
      ['12345', '政务服务便民热线', '非紧急求助、咨询和投诉'],
      ['12348', '公共法律服务', '法律咨询和法律援助'],
      ['12315', '消费者维权', '消费纠纷、市场监管投诉举报'],
      ['96110', '反诈咨询', '诈骗预警和防范咨询，报案请拨 110'],
      ['12338', '妇女维权', '妇女儿童权益和婚姻家庭咨询'],
      ['12355', '青少年服务台', '青少年心理咨询和成长困扰'],
      ['12385', '残疾人维权', '残疾人权益保护']
    ]
  },
  {
    label: '日常服务',
    entries: [
      ['12333', '人力资源和社会保障', '就业、劳动权益和社保咨询'],
      ['12393', '医疗保障', '医保政策和待遇咨询'],
      ['12329', '住房公积金', '公积金缴存、提取和贷款'],
      ['12366', '纳税服务', '个税和办税咨询'],
      ['12328', '交通运输服务监督', '交通运输咨询和投诉'],
      ['12367', '移民管理服务', '护照和出入境业务咨询']
    ]
  }
];

export const PublicPhones = {
  components: { MacSymbol },
  props: { tab: String, showHotlines: Boolean },
  setup(props) {
    const isPublic = ref(props.showHotlines);
    const search = ref('');
    const groups = computed(() => {
      const q = search.value.trim();
      return directory.map(({ label, entries }) => ({
        label, entries: entries.filter(row => label.includes(q) || row.some(field => field.includes(q)))
      })).filter(group => group.entries.length);
    });
    return { isPublic, search, groups };
  },
  template: `
    <div class="phone-app">
      <div class="pill-tabs" role="group" aria-label="电话视图">
        <button :class="{ active: !isPublic }" :aria-pressed="!isPublic" @click="isPublic = false">{{ tab }}</button>
        <button :class="{ active: isPublic }" :aria-pressed="isPublic" @click="isPublic = true">公益热线</button>
      </div>
      <slot v-if="!isPublic"></slot>
      <main v-else class="app-main-pane public-phones">
      <label class="phone-search">
        <MacSymbol name="search" />
        <input v-model="search" type="search" aria-label="搜索公益热线" placeholder="搜索号码或服务"/>
      </label>
      <section v-for="(group, index) in groups" :key="group.label">
        <h3>{{ group.label }}<span v-if="!index">中国大陆</span></h3>
        <div class="glass-panel-card">
          <div v-for="[number, name, detail] in group.entries" :key="number" class="phone-row">
            <div class="selectable-text">
              <strong>{{ name }}</strong>
              <small>{{ detail }}</small>
            </div>
            <a :href="'tel:' + number" :aria-label="'用系统电话拨打' + name + ' ' + number">
              {{ number }} <MacSymbol name="phone" :size="17" />
            </a>
          </div>
        </div>
      </section>
      <p v-if="!groups.length" class="system-empty" role="status">未找到相关热线</p>
      <footer>
        <p>轻点号码使用系统电话拨打。部分地区的政务热线已并入 12345。</p>
        <details>
          <summary>号码来源</summary>
          <a target="_blank" rel="noopener" href="https://www.cneb.gov.cn/yjzn/">国家应急广播 · 应急指南</a>
          <a target="_blank" rel="noopener" href="https://bjca.miit.gov.cn/zwgk/tzgg/art/2022/art_8d4eb93ee3424f30826c97ee400e8937.html">北京市通信管理局 · 公益服务号码</a>
          <a target="_blank" rel="noopener" href="https://jsz.mof.gov.cn/zhengcefagui/202111/t20211130_3770322.htm">国务院办公厅 · 政务服务便民热线清单</a>
          <a target="_blank" rel="noopener" href="https://www.qinshui.gov.cn/xwdt_361/bmdt_366/202608/t20260803_2377506.shtml">沁水县司法局 · 妇女和青少年求助热线</a>
        </details>
      </footer>
      </main>
    </div>
  `
};
