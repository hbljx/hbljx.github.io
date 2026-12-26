/* Local application artwork and website icon fallbacks. */

import { computed } from '../../vendor/vue.esm-browser.prod.js';
import { state } from '../store/state.js';
import { localSiteIcon } from '../../../navigation/category-icons.js';
import { STORE_CATALOG } from './defaults.js';

// Share the desktop clock so cached Dock and search icons turn over at midnight.
const calendarDay = computed(() => state.now.toDateString());
const calendarIcon = computed(() => {
  const today = new Date(calendarDay.value);
  return `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
    <rect width="80" height="80" rx="18" fill="#ffffff"/>
    <text x="40" y="23" text-anchor="middle" fill="#d72d27" font-size="14" font-weight="600">周${'日一二三四五六'[today.getDay()]}</text>
    <text x="40" y="63" text-anchor="middle" fill="#1c1c1e" font-size="42" font-weight="300">${today.getDate()}</text>
  </svg>`;
});

// The widget, Dock and Spotlight all use this dial.
const dialNumbers = Array.from({ length: 12 }, (_, i) => {
  const angle = i * Math.PI / 6;
  const x = (40 + 26 * Math.sin(angle)).toFixed(2);
  const y = (43.3 - 26 * Math.cos(angle)).toFixed(2);
  return `<text x="${x}" y="${y}">${i || 12}</text>`;
}).join('');

export const APP_ICONS = {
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
    <defs>
      <clipPath id="ic-wp-frame"><rect width="80" height="80" rx="18"/></clipPath>
      <linearGradient id="ic-wp-sky" x2="0" y2="1">
        <stop stop-color="#695bf4"/><stop offset=".34" stop-color="#ff9692"/><stop offset=".62" stop-color="#ffde91"/>
      </linearGradient>
      <linearGradient id="ic-wp-hill" x2=".65" y2="1">
        <stop stop-color="#f74a9a"/><stop offset="1" stop-color="#432cbe"/>
      </linearGradient>
      <linearGradient id="ic-wp-wave" x1="0" y1="1" x2="1" y2="0">
        <stop stop-color="#1a4be6"/><stop offset="1" stop-color="#49e3ff"/>
      </linearGradient>
    </defs>
    <g clip-path="url(#ic-wp-frame)">
      <path fill="url(#ic-wp-sky)" d="M0 0h80v80H0z"/>
      <circle cx="52" cy="29" r="11" fill="#fff6ce"/>
      <path fill="#ff7756" d="M0 51Q16 30 34 36T80 22V80H0Z"/>
      <path fill="url(#ic-wp-hill)" d="M0 24C23 26 29 57 80 46V80H0Z"/>
      <path fill="#3c32b0" d="M0 58C30 64 45 26 80 33V80H0Z"/>
      <path fill="url(#ic-wp-wave)" d="M0 66C29 67 50 37 80 41V80H0Z"/>
      <path fill="#0b3cc4" d="M0 79C49 76 61 57 80 55V80H0Z"/>
    </g>
    <rect x=".65" y=".65" width="78.7" height="78.7" rx="17.4" fill="none" stroke="#fff" stroke-opacity=".36"/>
  </svg>`,

  office: `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="ic-office-paper" x2="0" y2="1">
        <stop stop-color="#fff"/><stop offset="1" stop-color="#f2f2f7"/>
      </linearGradient>
      <linearGradient id="ic-office-top" x1="0" y1=".7" x2="1" y2=".3">
        <stop stop-color="#ff5631"/><stop offset=".5" stop-color="#ff9023"/><stop offset="1" stop-color="#fe4c12"/>
      </linearGradient>
      <linearGradient id="ic-office-side" x2=".35" y2="1">
        <stop stop-color="#ff7122"/><stop offset=".7" stop-color="#ff3512"/><stop offset="1" stop-color="#d31011"/>
      </linearGradient>
      <linearGradient id="ic-office-fold" x1=".3" y1="0" x2=".8" y2="1">
        <stop stop-color="#ff302d"/><stop offset="1" stop-color="#ae0049"/>
      </linearGradient>
    </defs>
    <rect width="80" height="80" rx="18" fill="url(#ic-office-paper)"/>
    <path fill="url(#ic-office-top)" d="M17 29q0-4 4-6l20-11q3-1.6 6-.5l12 4.6q4 1.5 4 6L31 28l-14 9Z"/>
    <path fill="url(#ic-office-side)" d="M43 11.3q2-.7 5 .5l11 4.3q4 1.5 4 6v36q0 4-4 5.6l-12 4.8q-3 1.4-6-.5L20 56l25-2V19q0-6-2-7.7Z"/>
    <path fill="url(#ic-office-fold)" d="M17 29q0-4 4-6l20-11q2-1 4-.9L32 21q-2.5 2-2.5 6v20L21 52q-4 2-4-2.5Z"/>
    <path fill="url(#ic-office-fold)" d="m19 55.5 26-1.6v8q0 6 2 6.6-3 1.4-6-.5Z"/>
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

  youtube: `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
    <rect width="80" height="80" rx="18" fill="#fff"/>
    <path fill="#ff0033" d="M40 20c-7 0-18 0-22 1.3-3 .8-5.4 3.3-6.2 6.3C11 31 11 37 11 40s0 9 .8 12.4a9 9 0 0 0 6.2 6.3C22 60 33 60 40 60s18 0 22-1.3a9 9 0 0 0 6.2-6.3C69 49 69 43 69 40s0-9-.8-12.4a9 9 0 0 0-6.2-6.3C58 20 47 20 40 20Z"/>
    <path fill="#fff" d="M34 31v18l16-9Z"/>
  </svg>`,

  // House assembled from Kenney's Tiny Town PNG tiles (CC0) https://opengameart.org/content/tiny-town
  pixelNav: '<img class="pixel-nav-icon" src="../navigation/icons/pixel-nav.png" alt="" draggable="false" />',

  music: `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
    <defs><linearGradient id="ic-mus" x2="0" y2="100%">
      <stop stop-color="#ff6479"/><stop offset=".54" stop-color="#ff3055"/><stop offset="1" stop-color="#ef123a"/>
    </linearGradient></defs>
    <rect width="80" height="80" rx="18" fill="url(#ic-mus)"/>
    <rect x=".75" y=".75" width="78.5" height="78.5" rx="17.25" fill="none" stroke="#fff" stroke-opacity=".24" stroke-width="1.5"/>
    <path fill="white" d="M56 13.5 31 18.6q-3 .6-3 3.7v25q0 2.4-2.4 2.9l-5 1.1c-4.8 1-7.3 4.1-6.6 8.4.7 4.1 4.4 6.3 9.4 5.3 5.5-1.1 8.1-4.3 8.1-9.3V32.1q0-1.9 1.9-2.3l20.3-4.2q1.8-.4 1.8 1.5v14.6q0 2.4-2.4 2.9l-5 1.1c-4.8 1-7.3 4.1-6.6 8.4.7 4.1 4.4 6.3 9.4 5.3 5.5-1.1 8.1-4.3 8.1-9.3V16q0-3.1-3-2.5Z" transform="translate(3 1)"/>
  </svg>`,

  weather: `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="ic-wea-sky" x2="0" y2="1"><stop stop-color="#0876e9"/><stop offset="1" stop-color="#64d9ff"/></linearGradient>
      <linearGradient id="ic-wea-sun" x2="0" y2="1"><stop stop-color="#fff466"/><stop offset="1" stop-color="#ffaf00"/></linearGradient>
      <linearGradient id="ic-wea-cloud" x2="0" y2="1"><stop stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity=".84"/></linearGradient>
    </defs>
    <rect width="80" height="80" rx="18" fill="url(#ic-wea-sky)"/>
    <circle cx="28" cy="32" r="15" fill="url(#ic-wea-sun)"/>
    <path fill="url(#ic-wea-cloud)" d="M28 60a10.6 10.6 0 0 1-.8-21.2A16.4 16.4 0 0 1 59 37a11.6 11.6 0 0 1-.8 23Z"/>
  </svg>`,

  clock: `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
    <rect width="80" height="80" rx="18" fill="#0b0b0c"/>
    <circle cx="40" cy="40" r="35.5" fill="#fff"/>
    <g fill="none" transform="rotate(-.52 40 40)">
      <circle cx="40" cy="40" r="33" pathLength="60" stroke="#939398" stroke-width="2.4" stroke-dasharray=".17 .83"/>
      <circle cx="40" cy="40" r="32.5" pathLength="60" stroke="#111112" stroke-width="3.4" stroke-dasharray=".2 4.8"/>
    </g>
    <g fill="#111113" text-anchor="middle" font-family="-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif" font-size="9.6" font-weight="550" letter-spacing="-.42">${dialNumbers}</g>
    <g stroke="#111113" stroke-linecap="round">
      <path class="wc-hour" d="M40 40V23" stroke-width="2.8"/>
      <path class="wc-minute" d="M40 40V12" stroke-width="2.3"/>
    </g>
    <circle cx="40" cy="40" r="2.35" fill="#111113"/>
    <path class="wc-second" d="M40 47V7" stroke="#ff8800" stroke-width=".95"/>
    <circle cx="40" cy="40" r="1.35" fill="#ff8800"/>
    <circle cx="40" cy="40" r=".52" fill="#fff"/>
  </svg>`,

  notes: `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="ic-note-paper" x2="0" y2="1"><stop stop-color="#f2f2f2"/><stop offset=".45" stop-color="#fff"/><stop offset="1" stop-color="#fafafa"/></linearGradient>
      <linearGradient id="ic-note-band" x2="0" y2="1"><stop stop-color="#ffdd54"/><stop offset="1" stop-color="#ffbf0b"/></linearGradient>
    </defs>
    <rect width="80" height="80" rx="18" fill="url(#ic-note-paper)"/>
    <path d="M0 18A18 18 0 0 1 18 0h44a18 18 0 0 1 18 18v3H0Z" fill="url(#ic-note-band)"/>
    <path d="M0 24h80" stroke="#b5b5b5" stroke-width="1.8" stroke-dasharray="2.2 2.2"/>
    <path d="M0 38h80M0 52h80M1 66h78" stroke="#c9c9cc" stroke-width="1.1"/>
  </svg>`,

  get calendar() { return calendarIcon.value; },

  calculator: `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="ic-calc-key" x2="0" y2="1"><stop stop-color="#636365"/><stop offset="1" stop-color="#404043"/></linearGradient>
      <linearGradient id="ic-calc-equals" x2="0" y2="1"><stop stop-color="#ffb340"/><stop offset="1" stop-color="#ff8b00"/></linearGradient>
    </defs>
    <rect width="80" height="80" rx="18" fill="#161617"/>
    <g fill="url(#ic-calc-key)" stroke="#fff" stroke-opacity=".14" stroke-width=".8">
      <circle cx="23.5" cy="23.5" r="14.7"/><circle cx="56.5" cy="23.5" r="14.7"/>
      <circle cx="23.5" cy="56.5" r="14.7"/><circle cx="56.5" cy="56.5" r="14.7" fill="url(#ic-calc-equals)"/>
    </g>
    <path d="M16 23.5h15M23.5 16v15M49 23.5h15M18 51l11 11m0-11L18 62M49 53.5h15M49 59.5h15" fill="none" stroke="#fff" stroke-linecap="round" stroke-width="3.3"/>
  </svg>`,

  countdown: `<svg class="countdown-icon" viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
    <rect width="80" height="80" rx="18" fill="var(--cd-bg, #2a363b)"/>
    <rect width="78.5" height="78.5" x=".75" y=".75" rx="17.25" fill="none" stroke="#fecea8" stroke-opacity=".2"/>
    <g fill="none" stroke-width="7.5" transform="rotate(-90 40 40)" stroke-linecap="round">
      <circle cx="40" cy="40" r="28" stroke="#fecea8" stroke-opacity=".2"/>
      <circle cx="40" cy="40" r="28" stroke="var(--cd-week, #fecea8)" stroke-dasharray="125 176"/>
      <circle cx="40" cy="40" r="18.5" stroke="#ff9d96" stroke-opacity=".22"/>
      <circle cx="40" cy="40" r="18.5" stroke="var(--cd-month, #ff847c)" stroke-dasharray="85 117"/>
      <circle cx="40" cy="40" r="9" stroke="#f07c8b" stroke-opacity=".24"/>
      <circle cx="40" cy="40" r="9" stroke="var(--cd-year, #e84a5f)" stroke-dasharray="30 57"/>
    </g>
  </svg>`,

  wallet: `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
    <rect width="80" height="80" rx="18" fill="#172033"/>
    <circle cx="40" cy="40" r="27" fill="none" stroke="rgba(56,189,248,0.2)" stroke-width="5.5"/>
    <circle cx="40" cy="40" r="27" fill="none" stroke="#38bdf8" stroke-width="5.5" stroke-linecap="round" stroke-dasharray="116 170" transform="rotate(-90 40 40)"/>
    <circle cx="40" cy="40" r="19" fill="none" stroke="rgba(52,211,153,0.2)" stroke-width="5.5"/>
    <circle cx="40" cy="40" r="19" fill="none" stroke="#34d399" stroke-width="5.5" stroke-linecap="round" stroke-dasharray="78 120" transform="rotate(-90 40 40)"/>
    <circle cx="40" cy="40" r="11" fill="none" stroke="rgba(251,191,36,0.22)" stroke-width="5.5"/>
    <circle cx="40" cy="40" r="11" fill="none" stroke="#fbbf24" stroke-width="5.5" stroke-linecap="round" stroke-dasharray="44 70" transform="rotate(-90 40 40)"/>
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

/* Icons used in both the software folder preview and its expanded view. */
export const FOLDER_MINI_ICONS = {
  miscLinuxDo: `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">
    <rect width="64" height="64" rx="14" fill="#ffffff"/>
    <circle cx="32" cy="32" r="19" fill="#1c1c1e"/>
    <path d="M15,28 A17,17 0 0,1 49,28 Z" fill="#f59e0b"/>
    <path d="M16,36 A17,17 0 0,0 48,36 Z" fill="#f8fafc"/>
  </svg>`,
  misc448: '<img src="../navigation/icons/site-1aq5ki3.png" alt="" draggable="false" />',
  miscV2ex: '<img src="../navigation/icons/site-98pgyg.png" alt="" draggable="false" />',
  miscTopHub: '<img src="../navigation/icons/site-1kbacf0.png" alt="" draggable="false" />'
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

// Resolve by URL so previously installed store links also replace their old glyphs.
const STORE_ICONS = new Map(STORE_CATALOG.map(({ url, iconFile }) => [url, iconFile]));

// Warm only the first rows of a workspace the pointer or keyboard is heading towards.
export function prepareWorkspaceIcons(page) {
  if (page.id === 'home' || page.id === state.currentPageId) return;
  for (const item of page.items.slice(0, 18)) {
    const path = localSiteIcon(item.siteIcon);
    if (!path) continue;
    const icon = new Image();
    icon.src = '../' + path;
    icon.decode().catch(() => {});
  }
}

const iconRenderCache = new WeakMap();

export function resolveIconSvg(item) {
  if (!item || typeof item !== 'object') {
    return makeBrandIcon('App', '#3b82f6', '#1d4ed8', '');
  }
  const calStamp = item.iconKey === 'calendar' ? calendarDay.value : '';
  const sig = `${item.customSvg || ''}|${item.iconKey || ''}|${item.siteIcon ?? ''}|${item.iconUrl || ''}|${item.iconPending ? 1 : 0}|${item.iconFallback || ''}|${item.url || ''}|${item.title || ''}|${item.glyph || ''}|${item.color1 || ''}|${item.color2 || ''}|${calStamp}`;
  const cached = iconRenderCache.get(item);
  if (cached && cached.sig === sig) return cached.html;

  const html = computeIconSvg(item);
  iconRenderCache.set(item, { sig, html });
  return html;
}

function computeIconSvg(item) {
  if (item.customSvg) return item.customSvg;
  const storeIcon = !item.siteIcon && !item.glyph && STORE_ICONS.get(item.url);
  if (storeIcon) {
    return `<img class="store-site-icon" src="../navigation/icons/${storeIcon}" alt="" decoding="async" draggable="false" />`;
  }
  const hue = Math.abs(hashCode(item.id || item.title || 'App')) % 360;
  const fallback = makeBrandIcon(
    item.title || 'App',
    item.color1 || `hsl(${hue} 72% 58%)`,
    item.color2 || `hsl(${hue + 22} 77% 36%)`,
    item.glyph || ''
  );

  if (!item.glyph && item.iconUrl) {
    const isSvg = /\.svg(\?|$)/i.test(item.iconUrl);
    const cls = isSvg ? 'site-icon is-svg' : 'site-icon is-resolved';
    return `<span class="${cls}">${fallback}<img src="${escapeXml(item.iconUrl)}" alt="" decoding="async" loading="lazy" draggable="false" hidden onload="this.hidden=false" onerror="this.remove()" /></span>`;
  }

  if (item.siteIcon !== undefined || (item.kind === 'link' && item.url && !item.iconKey && !item.glyph)) {
    const path = localSiteIcon(item.siteIcon);
    if (path) {
      const cls = path.endsWith('.svg') ? 'site-icon is-svg' : 'site-icon';
      // Keep the fallback visible until the white-backed image has loaded.
      return `<span class="${cls}">${fallback}<img src="../${escapeXml(path)}" alt="" decoding="async" loading="lazy" draggable="false" hidden onload="this.hidden=false" /></span>`;
    }
    if (item.iconPending || item.iconFallback === 'text') {
      return fallback;
    }
    if (item.url) {
      try {
        const host = new URL(item.url).hostname;
        if (host && host !== 'localhost' && !/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) {
          const onlineSrc = `https://favicon.im/${encodeURIComponent(host)}?larger=true`;
          return `<span class="site-icon is-remote">${fallback}<img src="${escapeXml(onlineSrc)}" alt="" decoding="async" loading="lazy" draggable="false" hidden onload="this.hidden=false" onerror="this.remove()" /></span>`;
        }
      } catch {}
    }
    return fallback;
  }
  const key = item.iconKey;
  if (key && APP_ICONS[key]) return APP_ICONS[key];
  if (key && FOLDER_MINI_ICONS[key]) return FOLDER_MINI_ICONS[key];
  return makeBrandIcon(item.title || 'App', item.color1 || '#3b82f6', item.color2 || '#1d4ed8', item.glyph || '');
}
