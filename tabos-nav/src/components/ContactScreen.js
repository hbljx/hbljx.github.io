import { APP_ICONS } from '../data/icons.js';
import { switchSiteStyle } from '../store/state.js';
import { FollowCodes } from './FollowCodes.js';
import { MacSymbol } from './MacSymbol.js';
import { MessageWall } from './MessageWall.js';
import { copyText } from './SearchActions.js';

const profile = {
  name: '李践行',
  city: '北京',
  email: 'adminofo@gmail.com',
  bio: '我把常用的网址搭成了这座小岛，也在公众号「践行」分享拍摄和折腾电脑的心得。',
  interests: [['camera', '摄影'], ['book', '阅读'], ['code', '搭网站']],
  signature: '保持好奇，继续建造。'
};

const card = 'data:text/vcard;charset=utf-8,' + encodeURIComponent([
  'BEGIN:VCARD', 'VERSION:3.0', 'FN:' + profile.name, 'N:李;践行;;;',
  'ADR:;;;' + profile.city + ';;;中国', 'EMAIL:' + profile.email,
  'NOTE:' + profile.signature, 'END:VCARD', ''
].join('\r\n'));

const styles = [
  { id: 'liquid', name: '苹果液态玻璃导航', image: 'wallpapers/scenery-6.webp' },
  { id: 'craft', name: 'Minecraft 像素世界', image: 'scenes/hero-06-forest.webp' },
  { id: 'business', name: '世界观察', image: 'ui/business/beijing.webp' }
];

export default {
  components: { FollowCodes, MacSymbol, MessageWall },
  props: { active: Boolean },
  emits: ['home'],
  setup() {
    // The hidden apps pane also contains this icon. Keep SVG paint servers local.
    const wallpaperIcon = APP_ICONS.wallpaper.replaceAll('ic-wp-', 'looks-wp-');
    return { profile, styles, card, copyText, switchSiteStyle, wallpaperIcon };
  },
  template: `
    <div class="contact-grid">
      <article class="contact-panel liquid-glass my-card" aria-label="我的名片">
        <header class="contact-person">
          <span class="contact-photo">
            <img src="../assets/ui/liquid/channels.jpg" :alt="profile.name + '的视频号头像'" draggable="false" />
          </span>
          <div>
            <h2>{{ profile.name }}<small><MacSymbol name="location" :size="14" />{{ profile.city }}</small></h2>
            <p>{{ profile.signature }}</p>
          </div>
          <a class="contact-save" :href="card" :download="profile.name + '.vcf'"
            aria-label="保存到通讯录" title="保存到通讯录"><MacSymbol name="download" :size="18" /></a>
        </header>
        <p class="contact-bio">{{ profile.bio }}</p>
        <ul aria-label="兴趣爱好">
          <li v-for="[icon, label] in profile.interests" :key="icon"><MacSymbol :name="icon" />{{ label }}</li>
        </ul>
        <div class="contact-email">
          <a :href="'mailto:' + profile.email"><MacSymbol name="mail" :size="18" />{{ profile.email }}</a>
          <button class="copy-address" title="复制邮箱" aria-label="复制邮箱" @click="copyText(profile.email)"><MacSymbol name="copy" /></button>
        </div>
      </article>
      <MessageWall :active="active" :email="profile.email" />
      <FollowCodes />
      <section class="contact-panel liquid-glass site-looks" aria-labelledby="looks-title">
        <h2 id="looks-title" class="contact-heading">
          <span class="contact-icon" aria-hidden="true" v-html="wallpaperIcon"></span>网站风格
        </h2>
        <button v-for="look in styles" :key="look.id" :data-look="look.id"
          :aria-current="look.id === 'liquid' ? 'true' : null"
          :title="look.id === 'liquid' ? '返回液态玻璃桌面' : '切换到' + look.name"
          @click="look.id === 'liquid' ? $emit('home') : switchSiteStyle(look.id)">
          <span class="look-preview" aria-hidden="true">
            <img :src="'../assets/' + look.image" alt="" draggable="false" />
            <span v-if="look.id === 'liquid'" class="look-selected"><MacSymbol name="check" :size="13" /></span>
          </span>
          <span class="contact-caption">{{ look.name }}</span>
        </button>
      </section>
    </div>
  `
};
