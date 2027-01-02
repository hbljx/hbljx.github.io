import { shallowRef } from '../../vendor/vue.esm-browser.prod.js';
import { MacDialog } from './Dialogs.js';
import { MacSymbol } from './MacSymbol.js';

const accounts = [
  { platform: '微信公众号', name: '践行', file: 'wechat.jpg' },
  { platform: '微信小程序', name: '翻页书斋', file: 'mini.jpg' },
  { platform: '微信视频号', name: '李践行', file: 'channels.jpg' },
  { platform: '500px摄影', name: '李践行', file: '500px.png' }
].map(({ platform, name, file }) => {
  const [id, extension] = file.split('.');
  return {
    id, platform, name,
    src: '../assets/ui/liquid/' + file,
    download: name + '-' + platform + '.' + extension
  };
});

const CodeImage = {
  props: { account: Object },
  template: `
    <span class="follow-code" :class="'code-' + account.id">
      <img :src="account.src" :alt="account.platform + '二维码'"
        draggable="false" />
    </span>
  `
};

export const FollowCodes = {
  components: { CodeImage, MacDialog, MacSymbol },
  setup() {
    return { accounts, selected: shallowRef(null) };
  },
  template: `
    <section class="contact-panel liquid-glass follow-grid" aria-labelledby="follow-title">
      <h2 id="follow-title" class="contact-heading">
        <span class="contact-icon code-icon"><MacSymbol name="grid" :size="18" /></span>
        账号矩阵
      </h2>
      <button v-for="item in accounts" :key="item.id" class="follow-card"
        :aria-label="'放大' + item.platform + '「' + item.name + '」二维码'" aria-haspopup="dialog"
        :title="'点按放大 · ' + item.name" @click="selected = item">
        <CodeImage :account="item" />
        <span class="contact-caption">{{ item.platform }}</span>
      </button>
    </section>
    <MacDialog v-if="selected" class="follow-preview" :title="selected.platform" @dismiss="selected = null">
      <button class="icon-btn follow-close" autofocus aria-label="关闭预览" @click="selected = null">
        <MacSymbol name="close" />
      </button>
      <p>{{ selected.name }}</p>
      <CodeImage :account="selected" />
      <a class="apple-btn" :href="selected.src" :download="selected.download">
        <MacSymbol name="download" :size="17" />保存原图
      </a>
    </MacDialog>
  `
};
