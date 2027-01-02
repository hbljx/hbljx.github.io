export default {
  name: 'Li+', skin: '', languages: ['zh'], weather: {geolocate:true},
  dock: ['blog', 'about', 'works', 'writing', 'coffee', 'lab', 'court', 'pool'],
  start: {weather:'auto', time:'auto'},
  portal: {directory: [new URL('./navigation/portal-worlds.json', import.meta.url).href]},
  mailbox: {endpoint:'', email:'', turnstileSitekey:''},
  // Public message wall URL (see backend/wall). Empty keeps all messages in this browser.
  wallEndpoint: '',
  // Optional public OAuth client ID for one-click Gmail sign-in. Never put secrets here.
  gmailClientId: '',
  // Public wallpaper settings. Direct image APIs in feeds are loaded client-side with bundled gallery fallback.
  wallpaper: {
    endpoint: '',
    feeds: {
      scenery: 'https://www.luvbree.com/api/image/random?categoryId=1927378231279718402&isNsfw=false&isLandscape=true&type=3&imageType=compressed',
      beauty: 'https://www.luvbree.com/api/image/random?categoryId=1927379887438401537&isNsfw=false&isLandscape=true&type=3&imageType=compressed',
    },
    gallerySize: {scenery: 6, beauty: 4},
    intervalMinutes: 10,
  },
  // GitHub Pages uses each listener's browser key. Optional legacy metadata proxy only.
  music: {endpoint:''},
  badge:true,
};
