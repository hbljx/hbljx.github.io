// Monochrome controls inherit the foreground color, including in selected rows.
const symbols = {
  download: 'M12 3v12m-5-5 5 5 5-5M4 15v4q0 2 2 2h12q2 0 2-2v-4',
  options: 'M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0ZM17 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0Z',
  bluetooth: 'M6 7l12 10-6 5V2l6 5L6 17',
  battery: 'M4 6h13q2 0 2 2v8q0 2-2 2H4q-2 0-2-2V8q0-2 2-2ZM22 10v4M5.5 9.5h8v5h-8z',
  text: 'M3 7V4h13v3M9.5 4v16M6 20h7m1-7v-2h8v2m-4-2v9m-2 0h4',
  chat: 'M21.5 11c0 5-4 8.5-9.5 8.5a12 12 0 0 1-4-.7L3 21l1.4-4.7A8 8 0 0 1 2.5 11c0-5 4-8.5 9.5-8.5s9.5 3.5 9.5 8.5Z',
  phone: 'M7 3q1 0 1.5 1.4l1.3 3.1q.4 1-.4 1.8l-1.5 1.5q1.8 3.7 5.3 5.3l1.6-1.5q.8-.8 1.8-.4l3.2 1.4Q21 16 21 17v2a2.5 2.5 0 0 1-2.6 2C10.2 20.4 3.6 13.8 3 5.6A2.5 2.5 0 0 1 5 3Z',
  backspace: 'M9 5h11q2 0 2 2v10q0 2-2 2H9L2 12zM12 9l6 6m0-6-6 6',
  eye: 'M2 12Q6 5 12 5t10 7q-4 7-10 7T2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
  eyeOff: 'M3 3l18 18M6 7q-2 1-4 5 4 7 10 7 2 0 4-1M10 5q7-1 12 7l-2 3M10 10a3 3 0 0 0 4 4',
  gear: 'M10 2h4l.6 2.5 2.3 1.3 2.4-.6 2 3.4-1.8 1.9v3l1.8 1.9-2 3.4-2.4-.6-2.3 1.3L14 22h-4l-.6-2.5-2.3-1.3-2.4.6-2-3.4 1.8-1.9v-3L2.7 8.6l2-3.4 2.4.6 2.3-1.3ZM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0Z',
  notes: 'M6 3h12q3 0 3 3v12q0 3-3 3H6q-3 0-3-3V6q0-3 3-3ZM3 8h18M7 12h10M7 16h6',
  clock: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM12 6v6l4 2.5',
  sparkles: 'M10 3c1 7 2 8 8 9-6 1-7 2-8 9-1-7-2-8-8-9 6-1 7-2 8-9ZM19 2v5m-2.5-2.5h5M19 17v4m-2-2h4',
  cloud: 'M6.5 19a4.5 4.5 0 0 1-.7-8.95A6.5 6.5 0 0 1 18.5 11a4 4 0 1 1-.5 8Z',
  calendar: 'M6 5h12q3 0 3 3v10q0 3-3 3H6q-3 0-3-3V8q0-3 3-3ZM3 10h18M8 3v4m8-4v4M8 14h.1m3.9 0h.1m3.9 0h.1M8 17h.1m3.9 0h.1',
  list: 'm3 7 2 2 4-5m2 3h10M3 17l2 2 4-5m2 3h10',
  heart: 'M12 21C9 18 2 14 2 8.5 2 3 8 1.5 12 6c4-4.5 10-3 10 2.5C22 14 15 18 12 21Z',
  camera: 'M5 7h2l2-3h6l2 3h2q3 0 3 3v7q0 3-3 3H5q-3 0-3-3v-7q0-3 3-3ZM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0Z',
  photos: 'M6 4h12q3 0 3 3v10q0 3-3 3H6q-3 0-3-3V7q0-3 3-3ZM3 16l5-5 4 4 3-3 6 6M17 8.5a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0Z',
  back: 'm15.5 5-7 7 7 7',
  forward: 'm8.5 5 7 7-7 7',
  bell: 'M4 17h16l-2-4V9a6 6 0 0 0-12 0v4ZM10 20q2 3 4 0',
  location: 'M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
  refresh: 'M20 10a8 8 0 1 0 0 5M20 4v6h-6',
  trash: 'M3 6h18M9 6V3h6v3M5 6l1 13q.2 2 2 2h8q1.8 0 2-2l1-13M10 10v7m4-7v7',
  copy: 'M10 8h9q2 0 2 2v9q0 2-2 2h-9q-2 0-2-2v-9q0-2 2-2ZM5 16q-2 0-2-2V5q0-2 2-2h9q2 0 2 2',
  disc: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0ZM6 12a6 6 0 0 1 6-6',
  compose: 'M12 4H6q-3 0-3 3v11q0 3 3 3h11q3 0 3-3v-6M9 15l1-4 9-9 3 3-9 9-4 1Zm8-11 3 3',
  close: 'm6 6 12 12M18 6 6 18',
  plus: 'M5 12h14M12 5v14',
  up: 'm5 15 7-7 7 7',
  search: 'M17 10.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 1 1 13 0ZM15.5 15.5 21 21',
  wifi: 'M2 8q10-8 20 0M5.4 11.8q6.6-5.4 13.2 0M8.6 15.3q3.4-2.7 6.8 0M12 18.8h.01',
  night: 'M20.6 14.5A9 9 0 0 1 9.5 3.4 9 9 0 1 0 20.6 14.5Z',
  sun: 'M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
  sound: 'M11 4 6 9H3v6h3l5 5zM15 9q3 3 0 6m3-9q6 6 0 12',
  lock: 'M7 10V7a5 5 0 0 1 10 0v3M6 10h12a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2ZM12 15v2',
  play: 'M6 4v16l14-8Z',
  pause: 'M6 4h4v16H6zM14 4h4v16h-4z',
  previous: 'M3 5h2v14H3zM20 5v14L6 12z',
  next: 'M19 5h2v14h-2zM4 5v14l14-7z',
  rewind: 'M11.5 5.5v13L2 12zM22 5.5v13L12.5 12z',
  fastForward: 'M2 5.5v13l9.5-6.5zM12.5 5.5v13L22 12z',
  lyrics: 'M6 4h12q3 0 3 3v8q0 3-3 3h-6l-5 3.5V18H6q-3 0-3-3V7q0-3 3-3ZM10 9H8v2h2l-1 2M16 9h-2v2h2l-1 2',
  ellipsis: 'M5 12h.1M12 12h.1M19 12h.1',
  music: 'M9 17V6l11-3v11M9 17a3.5 2.8 0 1 1-7 0 3.5 2.8 0 1 1 7 0ZM20 14a3.5 2.8 0 1 1-7 0 3.5 2.8 0 1 1 7 0ZM9 10l11-3',
  check: 'm4.5 12.5 5 5 10-11',
  expand: 'M13 4h7v7M20 4 4 20m7 0H4v-7',
  display: 'M4 4h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V6q0-2 2-2ZM12 18v3M8 21h8',
  folder: 'M2 7V6q0-2 2-2h5l2 2h9q2 0 2 2v10q0 2-2 2H4q-2 0-2-2zM2 9h20',
  bookmark: 'M6 21V5q0-2 2-2h8q2 0 2 2v16l-6-4z',
  info: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM12 11v6m0-10v.2'
};

export const MacSymbol = {
  props: { name: String, size: { type: Number, default: 16 } },
  setup() { return { symbols }; },
  template: `
    <svg :width="size" :height="size" viewBox="0 0 24 24" aria-hidden="true"
      :fill="['play','pause','previous','next','rewind','fastForward'].includes(name) ? 'currentColor' : 'none'"
      stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.9">
      <path :d="symbols[name]" />
    </svg>
  `
};
