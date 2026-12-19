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
  hero.style.setProperty('--biz-slide-duration', interval + 'ms');
  controls.innerHTML = `<span class="biz-location">${icon('map-pin')}<span></span></span>
    <div class="biz-slides">${landscapes.map(([id, name]) =>
      `<button type="button" data-landscape="${id}" data-place="${name}" aria-label="切换到${name}" aria-pressed="false">
        <span class="biz-slide-meter" aria-hidden="true"></span>
      </button>`
    ).join('')}</div>
    <button type="button" data-playback></button>`;
  const label = controls.querySelector('.biz-location span');
  const buttons = [...controls.querySelectorAll('[data-landscape]')];
  const playback = controls.querySelector('[data-playback]');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let paused = reduced.matches;
  let visible = false;
  let current = -1;
  let prepared, preloadTimer, advanceTimer;
  let request = 0;
  let started = null;
  let remaining = interval;
  let loading = false;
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

  // Freeze the countdown and the two CSS animations together, including off-screen time.
  function suspend() {
    clearTimeout(preloadTimer);
    clearTimeout(advanceTimer);
    if (started !== null) remaining = Math.max(0, remaining - (performance.now() - started));
    started = null;
    hero.removeAttribute('data-carousel-running');
  }

  function schedule() {
    if (current < 0 || loading || !running()) return suspend();
    if (started !== null) return;
    started = performance.now();
    hero.setAttribute('data-carousel-running', '');
    preloadTimer = setTimeout(() => {
      if (running()) load(nextIndex(), 'low');
    }, Math.max(0, remaining - 2000));
    advanceTimer = setTimeout(() => show(nextIndex(), true), remaining);
  }

  async function show(index, automatic = false) {
    const id = ++request;
    loading = true;
    suspend();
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
        if (reduced.matches || !visible || document.hidden) previous.remove();
        else {
          const fade = image.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 850, easing: 'ease-in-out' });
          fade.finished.then(() => previous.remove(), () => previous.remove());
        }
      }
      current = index;
      remaining = interval;
      label.textContent = landscapes[index][1];
      buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
      break;
    }
    loading = false;
    // If all other files failed, wait a full interval before trying them again.
    if (remaining === 0) remaining = interval;
    schedule();
  }

  function setPaused(value) {
    paused = value;
    label.setAttribute('aria-live', paused ? 'polite' : 'off');
    playback.title = paused ? '自动播放风景' : '暂停轮播';
    playback.setAttribute('aria-label', playback.title);
    playback.innerHTML = icon(paused ? 'play' : 'pause');
    schedule();
  }

  const wrap = index => (index + landscapes.length) % landscapes.length;
  buttons.forEach((button, i) => {
    button.addEventListener('click', () => show(i));
    button.addEventListener('keydown', event => {
      if (event.altKey || event.ctrlKey || event.metaKey || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
      event.preventDefault();
      const index = wrap(i + (event.key === 'ArrowRight' ? 1 : -1));
      buttons[index].focus({ preventScroll: true });
      show(index);
    });
  });
  // Passive listeners leave scrolling, pinch zoom and all form gestures native.
  let touch;
  hero.addEventListener('touchstart', event => {
    touch = null;
    if (event.touches.length !== 1 || event.target.closest('form, button, a, #biz-periods')) return;
    const { clientX, clientY } = event.touches[0];
    touch = { clientX, clientY, scrollY: window.scrollY };
  }, { passive: true });
  hero.addEventListener('touchcancel', () => { touch = null; }, { passive: true });
  hero.addEventListener('touchend', event => {
    const start = touch;
    touch = null;
    if (!start || event.touches.length || current < 0 || Math.abs(window.scrollY - start.scrollY) > 5) return;
    const dx = event.changedTouches[0].clientX - start.clientX;
    const dy = event.changedTouches[0].clientY - start.clientY;
    if (Math.abs(dx) >= 48 && Math.abs(dx) > 1.8 * Math.abs(dy)) show(wrap(current + (dx < 0 ? 1 : -1)));
  }, { passive: true });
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
