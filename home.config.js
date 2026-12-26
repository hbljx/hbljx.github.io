export default {
  name: 'Li+', skin: '', languages: ['zh'], weather: {geolocate:true},
  dock: ['blog', 'about', 'works', 'writing', 'coffee', 'lab', 'court', 'pool'],
  start: {weather:'auto', time:'auto'},
  portal: {directory: [new URL('./navigation/portal-worlds.json', import.meta.url).href]},
  mailbox: {endpoint:'', email:'', turnstileSitekey:''},
  // Optional public OAuth client ID for one-click Gmail sign-in. Never put secrets here.
  gmailClientId: '',
  // Public settings only. The optional endpoint is a deployed proxy, never an upstream URL.
  wallpaper: {endpoint:'', gallerySize:{scenery:6, beauty:4}, intervalMinutes:10},
  // Public Worker origin only. See backend/music/README.md.
  music: {endpoint:'https://li-music-catalog.adminofo.workers.dev/'},
  badge:true,
};
