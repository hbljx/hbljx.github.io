import { getSiteStyle } from './style-switcher.js';

// The focal heights accommodate the different skyline and mountain silhouettes.
const landscapes = [
  ['beijing', '北京 · 故宫角楼', '29%'],
  ['taiwan', '台湾 · 台北 101', '23%'],
  ['shenzhen', '深圳 · 福田天际线', '19%'],
  ['xinjiang', '新疆 · 喀纳斯', '13%'],
  ['tibet', '西藏 · 布达拉宫', '38%'],
];
const interval = 8000;

export function mountBusinessCarousel(hero, icon) {
  const stage = hero.querySelector('.biz-landscape');
  const controls = hero.querySelector('.biz-carousel');
  controls.innerHTML = `<span class="biz-location">${icon('map-pin')}<span></span></span>
    <div class="biz-slides">${landscapes.map(([id, name]) =>
      `<button data-landscape="${id}" title="${name}" aria-label="切换到${name}" aria-pressed="false"></button>`
    ).join('')}</div>
    <button data-playback></button>`;
  const label = controls.querySelector('.biz-location span');
  const buttons = [...controls.querySelectorAll('[data-landscape]')];
  const playback = controls.querySelector('[data-playback]');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let paused = reduced.matches;
  let visible = false;
  let current = -1;
  let prepared, preloadTimer, advanceTimer;
  let request = 0;
  const running = () => visible && !document.hidden && !paused && getSiteStyle() === 'business';
  const nextIndex = () => (current + 1) % landscapes.length;

  function load(index, priority) {
    if (prepared?.index === index) return prepared.ready;
    const [id, , horizon] = landscapes[index];
    const image = new Image();
    image.alt = '';
    image.fetchPriority = priority;
    image.style.objectPosition = `73% ${horizon}`;
    image.src = `assets/ui/business/${id}.webp`;
    const ready = image.decode().then(() => image, () => null);
    prepared = { index, ready };
    return ready;
  }

  function schedule() {
    clearTimeout(preloadTimer);
    clearTimeout(advanceTimer);
    if (current < 0 || !running()) return;
    preloadTimer = setTimeout(() => {
      if (running()) load(nextIndex(), 'low');
    }, interval - 2000);
    advanceTimer = setTimeout(() => show(nextIndex(), true), interval);
  }

  async function show(index, automatic = false) {
    const id = ++request;
    clearTimeout(preloadTimer);
    clearTimeout(advanceTimer);
    // Skip missing files without ever replacing a working image with a blank one.
    for (let n = 0; n < landscapes.length && index !== current; n++) {
      if (automatic && !running()) break;
      const image = await load(index, 'high');
      if (id !== request) return;
      if (automatic && !running()) break;
      if (!image) {
        prepared = null;
        index = (index + 1) % landscapes.length;
        continue;
      }
      prepared = null;
      const previous = stage.lastElementChild;
      stage.append(image);
      if (previous) {
        if (reduced.matches) previous.remove();
        else {
          const fade = image.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 850, easing: 'ease-in-out' });
          fade.finished.then(() => previous.remove(), () => previous.remove());
        }
      }
      current = index;
      label.textContent = landscapes[index][1];
      buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
      break;
    }
    schedule();
  }

  function setPaused(value) {
    paused = value;
    playback.title = paused ? '自动播放风景' : '暂停轮播';
    playback.setAttribute('aria-label', playback.title);
    playback.innerHTML = icon(paused ? 'play' : 'pause');
    schedule();
  }

  buttons.forEach((button, i) => button.addEventListener('click', () => show(i)));
  playback.addEventListener('click', () => setPaused(!paused));
  reduced.addEventListener('change', () => setPaused(reduced.matches));
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    schedule();
  }).observe(hero);
  document.addEventListener('visibilitychange', schedule);
  window.addEventListener('li-style-change', schedule);
  setPaused(paused);
  show(0);
}
