/**
 * TabOS 1:1 Apple Squircle Icons, Original Asset Bindings & Multi-Layer Vector Artwork
 */

const ORIG_ICON_URLS = {
  ranking: 'https://ios.25pan.com/icons/app_ranking.png',
  office: 'https://ios.25pan.com/icons/office.svg',
  lockscreen: 'https://ios.25pan.com/icons/lock.png',
  ai: 'https://ios.25pan.com/icons/AI.png',
  trashEmpty: 'https://ios.25pan.com/icons/recycle.png',
  trashFull: 'https://ios.25pan.com/icons/recycle.png'
};

export const APP_ICONS = {
  ranking: `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
    <defs><linearGradient id="ic-rank" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#f5362c"/><stop offset="100%" stop-color="#c91914"/></linearGradient></defs>
    <rect width="80" height="80" rx="18" fill="url(#ic-rank)"/>
    <rect x="16" y="42" width="9.5" height="21" rx="2.5" fill="#fff"/>
    <rect x="30" y="30" width="9.5" height="33" rx="2.5" fill="#fff"/>
    <rect x="44" y="45" width="8.5" height="18" rx="2.5" fill="rgba(255,255,255,0.9)"/>
    <rect x="56" y="19" width="9.5" height="44" rx="2.5" fill="#fff"/>
  </svg>`,

  settings: `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="ic-set-bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#b8bcc3"/><stop offset="100%" stop-color="#767b83"/></linearGradient>
      <linearGradient id="ic-set-metal" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#f8fafc"/><stop offset="100%" stop-color="#c7ccd4"/></linearGradient>
    </defs>
    <rect width="80" height="80" rx="18" fill="url(#ic-set-bg)"/>
    <circle cx="40" cy="40" r="30" fill="#2e3136"/>
    <g transform="translate(40,40)">
      <circle cx="0" cy="0" r="26" fill="none" stroke="url(#ic-set-metal)" stroke-width="5" stroke-dasharray="4.2 2.6"/>
      <circle cx="0" cy="0" r="22.5" fill="none" stroke="url(#ic-set-metal)" stroke-width="4.8"/>
      <circle cx="0" cy="0" r="13.5" fill="none" stroke="#d5d9e0" stroke-width="3.4"/>
      <line x1="0" y1="-22" x2="0" y2="22" stroke="#e2e6ec" stroke-width="3.2"/>
      <line x1="-19" y1="-11" x2="19" y2="11" stroke="#e2e6ec" stroke-width="3.2"/>
      <line x1="-19" y1="11" x2="19" y2="-11" stroke="#e2e6ec" stroke-width="3.2"/>
      <circle cx="0" cy="0" r="6.8" fill="#3b3f46" stroke="#f1f5f9" stroke-width="3"/>
    </g>
  </svg>`,

  recorder: `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
    <rect width="80" height="80" rx="18" fill="#141518"/>
    <line x1="8" y1="40" x2="72" y2="40" stroke="rgba(255,255,255,0.18)" stroke-width="1"/>
    <g stroke-linecap="round">
      <line x1="14" y1="36" x2="14" y2="44" stroke="#8e939e" stroke-width="2.3"/>
      <line x1="20" y1="30" x2="20" y2="50" stroke="#cfd4de" stroke-width="2.3"/>
      <line x1="26" y1="23" x2="26" y2="57" stroke="#ff453a" stroke-width="2.6"/>
      <line x1="32" y1="29" x2="32" y2="51" stroke="#ff453a" stroke-width="2.6"/>
      <line x1="38" y1="14" x2="38" y2="66" stroke="#ff3b30" stroke-width="2.8"/>
      <line x1="44" y1="22" x2="44" y2="58" stroke="#ff453a" stroke-width="2.6"/>
      <line x1="50" y1="33" x2="50" y2="47" stroke="#ff6961" stroke-width="2.4"/>
      <line x1="56" y1="27" x2="56" y2="53" stroke="#d5dae3" stroke-width="2.3"/>
      <line x1="62" y1="34" x2="62" y2="46" stroke="#8e939e" stroke-width="2.3"/>
      <line x1="67" y1="38" x2="67" y2="42" stroke="#666b75" stroke-width="2"/>
    </g>
  </svg>`,

  browser: `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
    <defs><linearGradient id="ic-saf" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#2ac7ff"/><stop offset="100%" stop-color="#0066ec"/></linearGradient></defs>
    <rect width="80" height="80" rx="18" fill="#ffffff"/>
    <circle cx="40" cy="40" r="33" fill="url(#ic-saf)"/>
    <circle cx="40" cy="40" r="28.5" fill="none" stroke="rgba(255,255,255,0.75)" stroke-width="2.2" stroke-dasharray="1.3 3.7"/>
    <g transform="translate(40,40) rotate(44)">
      <polygon points="0,-25 5,0 -5,0" fill="#ff3b30"/>
      <polygon points="0,25 5,0 -5,0" fill="#ffffff"/>
      <circle cx="0" cy="0" r="2.3" fill="#e2e8f0"/>
    </g>
  </svg>`,

  camera: `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="ic-cam-bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#cfd4dc"/><stop offset="100%" stop-color="#7c818a"/></linearGradient>
      <radialGradient id="ic-cam-lens" cx="40%" cy="36%" r="58%"><stop offset="0%" stop-color="#3b82f6"/><stop offset="42%" stop-color="#172554"/><stop offset="100%" stop-color="#090b10"/></radialGradient>
    </defs>
    <rect width="80" height="80" rx="18" fill="url(#ic-cam-bg)"/>
    <circle cx="40" cy="40" r="27" fill="#17191e" stroke="#e5e9f0" stroke-width="2.4"/>
    <circle cx="40" cy="40" r="19.5" fill="url(#ic-cam-lens)" stroke="#323741" stroke-width="2"/>
    <circle cx="34" cy="34" r="5.2" fill="#60a5fa" opacity="0.6"/>
    <circle cx="46" cy="46" r="2.5" fill="#93c5fd" opacity="0.45"/>
    <circle cx="62" cy="18" r="3" fill="#facc15"/>
  </svg>`,

  store: `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
    <defs><linearGradient id="ic-store" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#25c6ff"/><stop offset="100%" stop-color="#0066e6"/></linearGradient></defs>
    <rect width="80" height="80" rx="18" fill="url(#ic-store)"/>
    <g stroke="#fff" stroke-width="6.6" stroke-linecap="round">
      <line x1="40" y1="18" x2="22" y2="57"/>
      <line x1="40" y1="18" x2="58" y2="57"/>
      <line x1="21" y1="47" x2="59" y2="47"/>
    </g>
  </svg>`,

  contacts: `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
    <rect width="80" height="80" rx="18" fill="#ece7dc"/>
    <rect x="68" y="9" width="6.5" height="15" rx="2" fill="#5ac8fa"/>
    <rect x="68" y="25" width="6.5" height="15" rx="2" fill="#34c759"/>
    <rect x="68" y="41" width="6.5" height="15" rx="2" fill="#ff9500"/>
    <rect x="68" y="57" width="6.5" height="14" rx="2" fill="#af52de"/>
    <circle cx="36" cy="40" r="22" fill="#b7b2a7"/>
    <circle cx="36" cy="34" r="8" fill="#f9f7f2"/>
    <path d="M22,54 C24,45 48,45 50,54" fill="#f9f7f2"/>
  </svg>`,

  files: `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
    <defs><linearGradient id="ic-file-f" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#6ad3ff"/><stop offset="100%" stop-color="#007aff"/></linearGradient></defs>
    <rect width="80" height="80" rx="18" fill="#f4f6fa"/>
    <path d="M11,22 C11,18.5 13.8,16 17,16 L31,16 C33.5,16 35,17.3 36.6,19.5 L39,22.5 L63,22.5 C66.3,22.5 69,25 69,28.5 L69,60 C69,63.5 66.3,66 63,66 L17,66 C13.7,66 11,63.5 11,60 Z" fill="#34aadc"/>
    <rect x="15" y="24" width="50" height="12" rx="3" fill="#ffffff"/>
    <rect x="11" y="29" width="58" height="37" rx="7" fill="url(#ic-file-f)"/>
  </svg>`,

  wallpaper: `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
    <defs><radialGradient id="ic-wp-orb" cx="38%" cy="32%" r="68%"><stop offset="0%" stop-color="#93c5fd"/><stop offset="35%" stop-color="#1e293b"/><stop offset="80%" stop-color="#0f172a"/><stop offset="100%" stop-color="#05070c"/></radialGradient></defs>
    <rect width="80" height="80" rx="18" fill="#181920"/>
    <circle cx="40" cy="40" r="27" fill="url(#ic-wp-orb)" stroke="rgba(255,255,255,0.62)" stroke-width="1.6"/>
    <path d="M18,52 L33,40 L44,49 L53,42 L62,51 C56,62 24,62 18,52 Z" fill="rgba(255,255,255,0.75)"/>
    <circle cx="30" cy="27" r="4.5" fill="#fff" opacity="0.88"/>
  </svg>`,

  office: `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
    <rect width="80" height="80" rx="18" fill="#ffffff"/>
    <path d="M22,56 L22,24 L45,15 L58,19 L58,61 L45,65 L22,56 L45,59 L45,23 L31,29 L31,51 Z" fill="#0078d4"/>
    <path d="M45,15 L58,19 L58,61 L45,65 Z" fill="#2997ff"/>
  </svg>`,

  mail: `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
    <defs><linearGradient id="ic-mail" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#1d8eff"/><stop offset="100%" stop-color="#5bc9fa"/></linearGradient></defs>
    <rect width="80" height="80" rx="18" fill="url(#ic-mail)"/>
    <rect x="14" y="22" width="52" height="36" rx="6" fill="#ffffff"/>
    <path d="M15,24 L40,43 L65,24" fill="none" stroke="#3aa0ff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`,

  lockscreen: `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
    <defs><linearGradient id="ic-lock" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#7c3aed"/><stop offset="55%" stop-color="#c026d3"/><stop offset="100%" stop-color="#f43f5e"/></linearGradient></defs>
    <rect width="80" height="80" rx="18" fill="url(#ic-lock)"/>
    <circle cx="40" cy="40" r="26" fill="rgba(255,255,255,0.16)" stroke="rgba(255,255,255,0.35)" stroke-width="1.5"/>
    <rect x="27" y="38" width="26" height="20" rx="5" fill="#ffffff"/>
    <path d="M32,38 L32,31 C32,26.2 35.5,23 40,23 C44.5,23 48,26.2 48,31 L48,38" fill="none" stroke="#ffffff" stroke-width="4.5" stroke-linecap="round"/>
    <circle cx="40" cy="48" r="2.6" fill="#9333ea"/>
  </svg>`,

  phone: `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
    <defs><linearGradient id="ic-phone" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#65eb78"/><stop offset="100%" stop-color="#28cd41"/></linearGradient></defs>
    <rect width="80" height="80" rx="18" fill="url(#ic-phone)"/>
    <path d="M25.5,19 C28,18.5 31,22 32.8,26.2 C34,29 33,31.2 31,33.2 L29.2,35 C32.2,41.2 38.8,47.8 45,50.8 L46.8,49 C48.8,47 51,46 53.8,47.2 C58,49 61.5,52 61,54.5 C60.3,58.8 55.2,62 50.5,61.5 C36,60 20,44 18.5,29.5 C18,24.8 21.2,19.7 25.5,19 Z" fill="#ffffff"/>
  </svg>`,

  maps: `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
    <clipPath id="ic-map-clip"><rect width="80" height="80" rx="18"/></clipPath>
    <g clip-path="url(#ic-map-clip)">
      <rect width="80" height="80" fill="#f3efe6"/>
      <polygon points="0,0 44,0 26,45 0,34" fill="#5ad469"/>
      <polygon points="48,0 80,0 80,48 40,36" fill="#7be382"/>
      <polygon points="0,56 36,48 42,80 0,80" fill="#58b9ff"/>
      <path d="M-5,44 L85,24" stroke="#ffd60a" stroke-width="9"/>
      <path d="M26,-5 L56,85" stroke="#ffffff" stroke-width="10"/>
      <path d="M26,-5 L56,85" stroke="#ff5e7e" stroke-width="5"/>
      <circle cx="43" cy="46" r="15" fill="#007aff" stroke="#ffffff" stroke-width="3"/>
      <polygon points="43,36 50,53 43,49 36,53" fill="#ffffff"/>
    </g>
  </svg>`,

  messages: `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
    <defs><linearGradient id="ic-msg" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#65eb78"/><stop offset="100%" stop-color="#23c53c"/></linearGradient></defs>
    <rect width="80" height="80" rx="18" fill="url(#ic-msg)"/>
    <path d="M40,18 C25.6,18 14,27.4 14,39 C14,45.5 17.7,51.3 23.5,55.1 L20.5,63 L29.8,58.6 C33,59.5 36.4,60 40,60 C54.4,60 66,50.6 66,39 C66,27.4 54.4,18 40,18 Z" fill="#ffffff"/>
  </svg>`,

  ai: `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
    <rect width="80" height="80" rx="18" fill="#101215"/>
    <g transform="translate(40,40)" fill="none" stroke="#ffffff" stroke-width="3.4" stroke-linejoin="round">
      <rect x="-11" y="-21" width="22" height="26" rx="11" transform="rotate(0)"/>
      <rect x="-11" y="-21" width="22" height="26" rx="11" transform="rotate(60)"/>
      <rect x="-11" y="-21" width="22" height="26" rx="11" transform="rotate(120)"/>
      <rect x="-11" y="-21" width="22" height="26" rx="11" transform="rotate(180)"/>
      <rect x="-11" y="-21" width="22" height="26" rx="11" transform="rotate(240)"/>
      <rect x="-11" y="-21" width="22" height="26" rx="11" transform="rotate(300)"/>
    </g>
  </svg>`,

  photos: `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
    <rect width="80" height="80" rx="18" fill="#ffffff"/>
    <g transform="translate(40,40)">
      <ellipse cx="0" cy="-14" rx="8.5" ry="13.5" fill="#ff3b30" opacity="0.86" transform="rotate(0)"/>
      <ellipse cx="0" cy="-14" rx="8.5" ry="13.5" fill="#ff9500" opacity="0.86" transform="rotate(45)"/>
      <ellipse cx="0" cy="-14" rx="8.5" ry="13.5" fill="#ffcc00" opacity="0.86" transform="rotate(90)"/>
      <ellipse cx="0" cy="-14" rx="8.5" ry="13.5" fill="#34c759" opacity="0.86" transform="rotate(135)"/>
      <ellipse cx="0" cy="-14" rx="8.5" ry="13.5" fill="#5ac8fa" opacity="0.86" transform="rotate(180)"/>
      <ellipse cx="0" cy="-14" rx="8.5" ry="13.5" fill="#007aff" opacity="0.86" transform="rotate(225)"/>
      <ellipse cx="0" cy="-14" rx="8.5" ry="13.5" fill="#5856d6" opacity="0.86" transform="rotate(270)"/>
      <ellipse cx="0" cy="-14" rx="8.5" ry="13.5" fill="#ff2d55" opacity="0.86" transform="rotate(315)"/>
    </g>
  </svg>`,

  tv: `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
    <defs><linearGradient id="ic-tv" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#2c2e33"/><stop offset="45%" stop-color="#131417"/><stop offset="100%" stop-color="#090a0c"/></linearGradient></defs>
    <rect width="80" height="80" rx="18" fill="url(#ic-tv)"/>
    <path d="M25.2,27.5 C26.6,27.5 27.9,26.4 28.1,25 C26.7,25.1 25.3,26 25.2,27.5 Z M28.7,35.6 C28.7,33.2 30.6,32 30.7,31.9 C29.6,30.3 27.9,30 27.3,30 C25.8,29.8 24.4,30.8 23.6,30.8 C22.9,30.8 21.8,30 20.5,30 C18.9,30 17.4,31 16.6,32.4 C14.9,35.3 16.2,39.6 17.8,41.9 C18.6,43.1 19.5,44.4 20.8,44.3 C22,44.2 22.4,43.5 23.9,43.5 C25.3,43.5 25.7,44.3 27,44.3 C28.3,44.3 29.1,43.1 29.9,42 C30.8,40.7 31.2,39.4 31.2,39.3 C31.2,39.2 28.7,38.3 28.7,35.6 Z" fill="#ffffff"/>
    <text x="34" y="44" fill="#ffffff" font-family="-apple-system,BlinkMacSystemFont,sans-serif" font-size="22" font-weight="700" letter-spacing="-0.8">tv</text>
  </svg>`,

  music: `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
    <defs><linearGradient id="ic-mus" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#ff5e7a"/><stop offset="100%" stop-color="#fa243c"/></linearGradient></defs>
    <rect width="80" height="80" rx="18" fill="url(#ic-mus)"/>
    <path d="M54,19 L31,24 L31,51 C29.3,50 27,49.8 24.6,50.5 C20.8,51.6 18.5,55 19.5,58 C20.5,61 24.4,62.4 28.2,61.2 C31.4,60.2 33.8,57.6 33.8,55 L33.8,32.5 L51.2,28.8 L51.2,46.5 C49.5,45.5 47.2,45.3 44.8,46 C41,47.1 38.7,50.5 39.7,53.5 C40.7,56.5 44.6,57.9 48.4,56.7 C51.6,55.7 54,53.1 54,50.5 Z" fill="#fff"/>
  </svg>`,

  weather: `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
    <defs><linearGradient id="ic-wea" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#2b8eff"/><stop offset="100%" stop-color="#69c6ff"/></linearGradient></defs>
    <rect width="80" height="80" rx="18" fill="url(#ic-wea)"/>
    <circle cx="31" cy="31" r="12" fill="#ffd60a"/>
    <path d="M27,56 L55,56 C60.5,56 64.5,52 64.5,46.8 C64.5,42 60.8,38.2 56,37.8 C54.5,31.2 48.6,26.5 41.5,26.5 C33.5,26.5 27,32.8 26.8,40.8 C22,41.4 18.5,45.3 18.5,50 C18.5,53.5 22.2,56 27,56 Z" fill="rgba(255,255,255,0.94)"/>
  </svg>`,

  clock: `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
    <rect width="80" height="80" rx="18" fill="#141518"/>
    <circle cx="40" cy="40" r="30" fill="#1e2026" stroke="#3a3d46" stroke-width="2"/>
    <line x1="40" y1="40" x2="40" y2="21" stroke="#fff" stroke-width="3" stroke-linecap="round"/>
    <line x1="40" y1="40" x2="55" y2="40" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/>
    <circle cx="40" cy="40" r="2.8" fill="#ff9f0a"/>
  </svg>`,

  notes: `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
    <rect width="80" height="80" rx="18" fill="#ffffff"/>
    <path d="M0,18 C0,8 8,0 18,0 L62,0 C72,0 80,8 80,18 L80,23 L0,23 Z" fill="#ffd60a"/>
    <line x1="14" y1="36" x2="66" y2="36" stroke="#dcdfe6" stroke-width="2"/>
    <line x1="14" y1="48" x2="66" y2="48" stroke="#dcdfe6" stroke-width="2"/>
    <line x1="14" y1="60" x2="50" y2="60" stroke="#dcdfe6" stroke-width="2"/>
  </svg>`,

  calendar: `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
    <rect width="80" height="80" rx="18" fill="#ffffff"/>
    <text x="40" y="24" text-anchor="middle" fill="#ff3b30" font-size="13" font-weight="700">周三</text>
    <text x="40" y="61" text-anchor="middle" fill="#1c1c1e" font-size="38" font-weight="300">23</text>
  </svg>`,

  calculator: `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
    <rect width="80" height="80" rx="18" fill="#FD8501"/>
    <rect x="20" y="14" width="40" height="52" rx="8" fill="#1c1c1e"/>
    <rect x="25" y="19" width="30" height="11" rx="3" fill="#3a3a3c"/>
    <circle cx="29" cy="38" r="3.5" fill="#8e8e93"/><circle cx="40" cy="38" r="3.5" fill="#8e8e93"/><circle cx="51" cy="38" r="3.5" fill="#ff9f0a"/>
    <circle cx="29" cy="48" r="3.5" fill="#636366"/><circle cx="40" cy="48" r="3.5" fill="#636366"/><circle cx="51" cy="48" r="3.5" fill="#ff9f0a"/>
    <circle cx="29" cy="58" r="3.5" fill="#636366"/><circle cx="40" cy="58" r="3.5" fill="#636366"/><circle cx="51" cy="58" r="3.5" fill="#ff9f0a"/>
  </svg>`,

  wallet: `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
    <rect width="80" height="80" rx="18" fill="#1c1c1e"/>
    <rect x="13" y="17" width="54" height="22" rx="5" fill="#5ac8fa"/>
    <rect x="13" y="24" width="54" height="22" rx="5" fill="#34c759"/>
    <rect x="13" y="31" width="54" height="22" rx="5" fill="#ff9500"/>
    <path d="M11,37 L69,37 L69,60 C69,63.5 66.2,66 63,66 L17,66 C13.8,66 11,63.5 11,60 Z" fill="#d8d4c8"/>
  </svg>`,

  trashEmpty: `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
    <defs><linearGradient id="ic-trash" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="rgba(255,255,255,0.82)"/><stop offset="50%" stop-color="rgba(210,214,222,0.62)"/><stop offset="100%" stop-color="rgba(165,170,180,0.72)"/></linearGradient></defs>
    <path d="M18,18 L62,18 L56,67 C55.6,70.2 53,72 49.5,72 L30.5,72 C27,72 24.4,70.2 24,67 Z" fill="url(#ic-trash)" stroke="rgba(255,255,255,0.76)" stroke-width="1.5"/>
    <ellipse cx="40" cy="18" rx="22" ry="5.2" fill="rgba(145,150,162,0.68)" stroke="rgba(255,255,255,0.85)" stroke-width="1.4"/>
  </svg>`,

  trashFull: `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
    <defs><linearGradient id="ic-trash-f" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="rgba(255,255,255,0.84)"/><stop offset="100%" stop-color="rgba(165,170,180,0.74)"/></linearGradient></defs>
    <polygon points="26,20 35,11 43,19 37,25" fill="#f8fafc" stroke="#cbd5e1"/>
    <polygon points="40,18 51,12 57,21 45,25" fill="#e2e8f0" stroke="#94a3b8"/>
    <path d="M18,18 L62,18 L56,67 C55.6,70.2 53,72 49.5,72 L30.5,72 C27,72 24.4,70.2 24,67 Z" fill="url(#ic-trash-f)" stroke="rgba(255,255,255,0.82)" stroke-width="1.5"/>
    <ellipse cx="40" cy="18" rx="22" ry="5.2" fill="rgba(140,145,156,0.45)" stroke="rgba(255,255,255,0.9)" stroke-width="1.4"/>
  </svg>`
};

/* Exact Calico & Ginger Lucky Cat SVG (viewBox 0 0 200 180 matching TabOS .lucky-cat palette) */
export const LUCKY_CAT_SVG = `<svg viewBox="0 0 200 180" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <radialGradient id="lc-halo" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#ffd160"/>
      <stop offset="70%" stop-color="#f99b29"/>
      <stop offset="100%" stop-color="#f99b29" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <!-- Golden Sun Halo & Glint Stars -->
  <circle cx="102" cy="90" r="68" fill="#f99b29" opacity="0.45"/>
  <circle cx="102" cy="90" r="56" fill="url(#lc-halo)" opacity="0.88"/>
  <polygon points="145,35 148,43 156,46 148,49 145,57 142,49 134,46 142,43" fill="#ffedab"/>
  <circle cx="52" cy="54" r="3" fill="#ffedab"/>
  <!-- Ears: Left Dark Calico (#35283a) + Flower, Right Ginger (#e7751d) -->
  <path d="M60,76 L51,33 L84,54 Z" fill="#fff9e8" stroke="#35283a" stroke-width="3" stroke-linejoin="round"/>
  <path d="M60,67 L54,36 L78,52 Z" fill="#35283a"/>
  <path d="M136,76 L146,33 L113,54 Z" fill="#fff9e8" stroke="#e7751d" stroke-width="3" stroke-linejoin="round"/>
  <path d="M135,67 L142,37 L119,52 Z" fill="#e7751d"/>
  <!-- Red-Gold Hairpin Flower -->
  <g transform="translate(65,48)">
    <circle cx="-5" cy="-3" r="5.5" fill="#ef3d31"/><circle cx="5" cy="-3" r="5.5" fill="#ef3d31"/>
    <circle cx="-4" cy="5" r="5.5" fill="#ef3d31"/><circle cx="4" cy="5" r="5.5" fill="#ef3d31"/>
    <circle cx="0" cy="1" r="4" fill="#ffca29"/>
  </g>
  <!-- Body & Head -->
  <ellipse cx="100" cy="136" rx="46" ry="30" fill="#fff9e8"/>
  <ellipse cx="99" cy="92" rx="47" ry="39" fill="#fffdf7"/>
  <path d="M114,54 C134,58 145,74 144,92 C132,88 122,74 114,54 Z" fill="#e7751d"/>
  <!-- Collar & Golden Bell -->
  <rect x="62" y="121" width="76" height="11" rx="5.5" fill="#f53328"/>
  <circle cx="100" cy="132" r="10.5" fill="#ffdc46" stroke="#c27803" stroke-width="2"/>
  <line x1="92" y1="130" x2="108" y2="130" stroke="#c27803" stroke-width="1.8"/>
  <circle cx="100" cy="135" r="2.6" fill="#78350f"/>
  <!-- Happy Arched Eyes, Blush, Whiskers & Smile -->
  <path d="M74,89 Q82,79 90,89" fill="none" stroke="#352134" stroke-width="3.8" stroke-linecap="round"/>
  <path d="M108,89 Q116,79 124,89" fill="none" stroke="#352134" stroke-width="3.8" stroke-linecap="round"/>
  <ellipse cx="68" cy="98" rx="6" ry="3.8" fill="#fca5a5" opacity="0.85"/>
  <ellipse cx="130" cy="98" rx="6" ry="3.8" fill="#fca5a5" opacity="0.85"/>
  <path d="M93,97 Q99,103 105,97" fill="none" stroke="#ef3d31" stroke-width="3" stroke-linecap="round"/>
  <g stroke="#352134" stroke-width="2" stroke-linecap="round" opacity="0.65">
    <line x1="46" y1="92" x2="59" y2="94"/><line x1="45" y1="100" x2="59" y2="100"/>
    <line x1="152" y1="92" x2="139" y2="94"/><line x1="153" y1="100" x2="139" y2="100"/>
  </g>
  <!-- Waving Paw & Golden Fan/Coin -->
  <ellipse cx="56" cy="108" rx="13" ry="20" transform="rotate(-18 56 108)" fill="#ffffff" stroke="#fde68a" stroke-width="2"/>
  <ellipse cx="134" cy="126" rx="18" ry="12" fill="#ffda81" stroke="#d97706" stroke-width="2"/>
  <line x1="120" y1="126" x2="154" y2="120" stroke="#fef3c7" stroke-width="3.5" stroke-linecap="round"/>
  <line x1="122" y1="131" x2="155" y2="127" stroke="#fef3c7" stroke-width="3.5" stroke-linecap="round"/>
</svg>`;

/* Folder Mini-Tile SVGs matching screenshot details */
export const FOLDER_MINI_ICONS = {
  gameCar: `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">
    <defs><linearGradient id="gc-bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#abb2bc"/><stop offset="65%" stop-color="#dfe4ec"/><stop offset="100%" stop-color="#9ca3af"/></linearGradient></defs>
    <rect width="64" height="64" rx="14" fill="url(#gc-bg)"/>
    <path d="M5,26 L23,14 L18,22 Z" fill="#f8fafc" stroke="#475569" stroke-width="1.4"/>
    <path d="M59,26 L41,14 L46,22 Z" fill="#f8fafc" stroke="#475569" stroke-width="1.4"/>
    <ellipse cx="32" cy="49" rx="22" ry="4" fill="rgba(0,0,0,0.32)"/>
    <rect x="13" y="25" width="38" height="22" rx="7" fill="#ffffff" stroke="#334155" stroke-width="1.6"/>
    <path d="M18,27 L46,27 L43,34 L21,34 Z" fill="#1e293b"/>
    <rect x="16" y="37" width="8" height="3.5" rx="1.5" fill="#0f172a"/>
    <rect x="40" y="37" width="8" height="3.5" rx="1.5" fill="#0f172a"/>
    <rect x="25" y="40" width="14" height="3" rx="1.2" fill="#1e293b"/>
  </svg>`,
  gameCats: `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">
    <rect width="64" height="64" rx="14" fill="#f87171"/>
    <!-- Top Black & White Cat -->
    <polygon points="21,17 24,7 31,14" fill="#18181b"/><polygon points="45,17 42,7 35,14" fill="#18181b"/>
    <circle cx="33" cy="21" r="12" fill="#18181b"/>
    <ellipse cx="33" cy="24" rx="9" ry="7" fill="#ffffff"/>
    <circle cx="29" cy="20" r="1.7" fill="#111"/><circle cx="37" cy="20" r="1.7" fill="#111"/>
    <!-- Bottom Orange Shiba Inu -->
    <polygon points="17,39 19,28 27,35" fill="#ea580c"/><polygon points="47,39 45,28 37,35" fill="#ea580c"/>
    <ellipse cx="32" cy="46" rx="16" ry="13" fill="#f97316"/>
    <ellipse cx="32" cy="49" rx="12" ry="9" fill="#ffffff"/>
    <circle cx="27" cy="43" r="2" fill="#111"/><circle cx="37" cy="43" r="2" fill="#111"/>
    <path d="M29,48 Q32,52 35,48" fill="#ef4444"/>
  </svg>`,
  gameDragon: `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">
    <rect width="64" height="64" rx="14" fill="#67e8f9"/>
    <circle cx="13" cy="15" r="9" fill="#22c55e"/><circle cx="52" cy="48" r="10" fill="#16a34a"/>
    <path d="M12,52 C24,46 34,30 48,14" fill="none" stroke="#eab308" stroke-width="7.5" stroke-linecap="round"/>
    <path d="M12,52 C24,46 34,30 48,14" fill="none" stroke="#ef4444" stroke-width="3" stroke-dasharray="3 4" stroke-linecap="round"/>
    <circle cx="49" cy="13" r="5.5" fill="#dc2626"/>
  </svg>`,
  gameBadminton: `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">
    <defs><linearGradient id="gb-bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#38bdf8"/><stop offset="100%" stop-color="#0369a1"/></linearGradient></defs>
    <rect width="64" height="64" rx="14" fill="url(#gb-bg)"/>
    <ellipse cx="37" cy="36" rx="17" ry="12" transform="rotate(-38 37 36)" fill="rgba(255,255,255,0.15)" stroke="#e0f2fe" stroke-width="3"/>
    <line x1="12" y1="53" x2="25" y2="44" stroke="#facc15" stroke-width="4" stroke-linecap="round"/>
    <polygon points="19,17 34,23 25,33" fill="#ffffff"/>
    <circle cx="17" cy="16" r="4.5" fill="#ef4444"/>
  </svg>`,
  miscLinuxDo: `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">
    <rect width="64" height="64" rx="14" fill="#ffffff"/>
    <circle cx="32" cy="32" r="19" fill="#1c1c1e"/>
    <path d="M15,28 A17,17 0 0,1 49,28 Z" fill="#f59e0b"/>
    <path d="M16,36 A17,17 0 0,0 48,36 Z" fill="#f8fafc"/>
  </svg>`,
  misc52Pojie: `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">
    <rect width="64" height="64" rx="14" fill="#be1e2d"/>
    <text x="19" y="26" text-anchor="middle" fill="#fff" font-size="16" font-weight="800">破</text>
    <text x="45" y="26" text-anchor="middle" fill="#fff" font-size="16" font-weight="800">吾</text>
    <text x="19" y="49" text-anchor="middle" fill="#fecdd3" font-size="16" font-weight="800">解</text>
    <text x="45" y="49" text-anchor="middle" fill="#fecdd3" font-size="16" font-weight="800">爱</text>
  </svg>`,
  miscGreasy: `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">
    <rect width="64" height="64" rx="14" fill="#090d16"/>
    <text x="6" y="19" fill="#cbd5e1" font-family="monospace" font-size="7.5">var xhr=null</text>
    <text x="6" y="31" fill="#94a3b8" font-family="monospace" font-size="7.5">window.GM_ap</text>
    <text x="6" y="43" fill="#64748b" font-family="monospace" font-size="7.5">supportURL()</text>
    <line x1="14" y1="8" x2="46" y2="54" stroke="#ffffff" stroke-width="4.5" stroke-linecap="round"/>
  </svg>`
};

export function makeBrandIcon(label, bg1, bg2, glyph = '') {
  const text = glyph || Array.from(label)[0] || 'A';
  const id = 'bg-' + Math.abs(hashCode(label + bg1));
  return `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${bg1}"/>
        <stop offset="100%" stop-color="${bg2}"/>
      </linearGradient>
    </defs>
    <rect width="80" height="80" rx="18" fill="url(#${id})"/>
    <text x="40" y="51" text-anchor="middle" fill="#ffffff" font-family="-apple-system,BlinkMacSystemFont,'PingFang SC',sans-serif" font-size="${text.length > 2 ? 20 : 32}" font-weight="700">${escapeXml(text)}</text>
  </svg>`;
}

function hashCode(s) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = ((h << 5) - h + s.charCodeAt(i)) | 0;
  return h;
}

function escapeXml(str) {
  return String(str).replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' }[c]));
}

export function resolveIconSvg(item) {
  if (item.customSvg) return item.customSvg;
  const key = item.iconKey;
  if (key && ORIG_ICON_URLS[key]) {
    const fallbackDataUri =
      'data:image/svg+xml;utf8,' + encodeURIComponent(APP_ICONS[key] || '');
    const extraStyle =
      key === 'office'
        ? 'background:#ffffff;padding:12%;border-radius:22.5%;'
        : '';
    return `<img src="${ORIG_ICON_URLS[key]}" alt="" onerror="this.onerror=null;this.src='${fallbackDataUri}'" style="width:100%;height:100%;object-fit:contain;display:block;${extraStyle}" />`;
  }
  if (key && APP_ICONS[key]) return APP_ICONS[key];
  if (key && FOLDER_MINI_ICONS[key]) return FOLDER_MINI_ICONS[key];
  return makeBrandIcon(item.title || 'App', item.color1 || '#3b82f6', item.color2 || '#1d4ed8', item.glyph || '');
}
