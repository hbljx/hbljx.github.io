import { pageURL, mountEmbed } from './ui/embed.js';
// Homecraft: boots the world (`@world/`), puts the player in it, and wires the
// Dock, the radar, the pages (index.html), the phone and the portal together.
// A world's build.js may also export setup(app) for its own moving parts.
import * as THREE from 'three';
import * as L from '@world/layout.js';
import * as W from '@world/build.js';
import { config } from './config.js';
import { createStage, detectQuality, prepareWorldDepth } from './world/stage.js';
import { createWorld } from './world/world.js';
import { createNav } from './world/nav.js';
import { createAvatar, readFace, createCat, createDog } from './world/avatar.js';
import { createPetLife } from './world/pets.js';
import { createAtmosphere } from './world/atmosphere.js';
import { createWeatherFx } from './world/weather-fx.js';
import { createMailbox } from './world/mailbox.js';
import { createWeather, timeOfDay, WEATHER_LABELS, TIME_LABELS, WEATHER_PRESETS } from './weather.js';
import { mountWeatherLocation } from './ui/weather-location.js';
import { createPlayer } from './world/player.js';
import { createRig } from './world/rig.js';
import { createInput } from './input.js';
import { createMinimap } from './ui/minimap.js';
import { createSound } from './ui/sound.js';
import { icon, setFace } from './ui/icons.js';
import { createPhone } from './ui/phone.js';
import { createWorkbench } from './ui/workbench.js';
import { createMailboxForm } from './ui/mailbox.js';
import { createFlightPad } from './ui/flightpad.js';
import { createPortal, arrival, visitWorld, isTravelling, placePortalControls } from './portal.js';
import { wornSkin } from './traveller.js';
import { createWorldList } from './ui/worlds.js';
import { setLoadingProgress as progress, finishLoading, hideLoading } from './ui/loading.js';
import { mountHud } from './hud.js';
import { t, nameOf, applyLang, onLang, langSwitch } from './lang.js';

const STATIONS = L.STATIONS || [], HOUSE = L.HOUSE || null;
const POOL = L.POOL && L.POOL.water > (L.SEA_LEVEL ?? -Infinity) ? L.POOL : null;
const inPool = POOL ? (x, z) => x >= POOL.x0 && x < POOL.x1 && z >= POOL.z0 && z < POOL.z1 : () => false;
const inHouse = HOUSE ? (x, z) => x >= HOUSE.x0 && x < HOUSE.x1 && z >= HOUSE.z0 && z < HOUSE.z1 : () => false;
// Nothing to swim in: the parts of the loop that ask about water get plain answers.
const NO_POOL = { submerged: false, fogColor: null, update() {}, warmup() {}, splash() {}, ripple() {}, exhale() {} };

// The interface first: everything below looks it up.
mountHud();

const $ = s => document.querySelector(s);
const nextFrame = () => new Promise(r => requestAnimationFrame(() => r()));

// Only an iPhone or iPad can install from an App Store link. On a computer or
// an Android phone the button opens the app's own site instead, which explains
// it and shows a QR code for the phone.
const canInstall = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
if (!canInstall) for (const a of document.querySelectorAll('#pages a[data-site]')) {
  a.href = a.dataset.site;
  for (const attr of ['aria-label', 'data-en-label', 'data-zh-label']) {
    const label = a.getAttribute(attr);
    if (label) a.setAttribute(attr, label.replace('在 App Store ', '').replace(' on the App Store', ''));
  }
}
applyLang();

// The radar's Homecraft badge follows home.config.js (the BetterMapIt credit
// beside it always shows, icon only); pixel icons named in the markup
// (data-icon) are drawn here.
if (!config.badge) $('#minimap .badge.made')?.remove();
for (const img of document.querySelectorAll('img[data-icon]')) img.src = icon(img.dataset.icon).url;
// A world-to-world visit uses the same loading screen as a fresh visit.
// 'door' (through a portal), 'history' (Back or Forward), or null for a fresh visit.
const arrivedBy = arrival();
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

let bootFailed = false, bootRenderer = null, bootPhase = 'renderer', plainShown = false;
function copyText(value) {
  if (navigator.clipboard?.writeText) return navigator.clipboard.writeText(value).catch(() => fallbackCopy(value));
  return Promise.resolve(fallbackCopy(value));
}
function fallbackCopy(value) {
  const input = Object.assign(document.createElement('textarea'), { value });
  input.style.cssText = 'position:fixed;opacity:0;pointer-events:none';
  document.body.append(input); input.select();
  try { document.execCommand('copy'); } catch {}
  input.remove();
}
function plain(error = null) {
  if (plainShown) return;
  plainShown = true;
  hideLoading();
  document.documentElement.classList.remove('world-booting');
  document.documentElement.classList.add('world-failed');
  document.body.classList.add('plain');
  $('#loading')?.remove();
  const notice = $('#startupNotice');
  if (notice) {
    notice.hidden = false;
    if (!error) {
      const title = $('#startupTitle'), retry = $('#retry3D');
      title.dataset.zh = '正在查看文字版'; title.dataset.en = 'Reading the text version';
      title.textContent = t(title.dataset.zh, title.dataset.en);
      $('#startupMessage').hidden = true;
      retry.dataset.zh = '回到 3D 世界'; retry.dataset.en = 'Back to the 3D world';
      retry.textContent = t(retry.dataset.zh, retry.dataset.en);
    }
    const flip = langSwitch(); flip.classList.add('mc-button');
    $('#retry3D').after(flip);
  }
  if (error?.webglContext) {
    // The browser itself refused to draw 3D: say what to change there.
    const edge = /\bEdg\//.test(navigator.userAgent);
    const chromium = edge || /Chrom(?:e|ium)\//i.test(navigator.userAgent);
    const restartUrl = edge ? 'edge://restart' : 'chrome://restart';
    const gpuUrl = edge ? 'edge://gpu' : 'chrome://gpu';
    const message = $('#startupMessage');
    if (message) {
      const [zh, en] = error.webglSupport === 'webgl1'
        ? ['当前浏览器只支持旧版 WebGL 1，3D 世界需要 WebGL 2。请把浏览器更新到最新版（Chrome、Edge、Firefox 或 Safari 15 以上）后再试，下面的内容可以继续阅读。',
          'This browser only offers the older WebGL 1, and the 3D world needs WebGL 2. Update the browser (Chrome, Edge, Firefox or Safari 15+) and try again, or keep reading below.']
        : chromium
          ? [`浏览器的显卡加速当前已暂停（常见于 GPU 进程崩溃次数达上限，或硬件加速被关闭）。注意：直接点右上角 × 关闭窗口不会退出后台进程，请在地址栏粘贴 ${restartUrl} 并回车以彻底重启浏览器（会自动恢复所有标签页）；若仍不行，请到浏览器设置中开启“使用图形加速”，或在 ${gpuUrl} 查看 WebGL 状态。下面的内容可以继续阅读。`,
            `Browser graphics acceleration is currently paused (often after a GPU process crash limit, or if hardware acceleration is off). Closing the window (×) keeps background processes running — paste ${restartUrl} in the address bar and press Enter to fully restart the browser (your tabs will reopen). If it still fails, turn on graphics acceleration in Settings or check ${gpuUrl}. You can keep reading below.`]
          : ['浏览器暂时无法用显卡绘制 3D 画面。请在浏览器设置中开启“使用图形加速 / 硬件加速”，完全退出并重新打开浏览器后再试，或更新显卡驱动。下面的内容可以继续阅读。',
            'The browser can’t use the graphics card for 3D right now. Turn on hardware acceleration in the browser’s settings, quit and reopen the browser, or update the graphics driver. You can keep reading below.'];
      message.dataset.zh = zh; message.dataset.en = en;
      message.textContent = t(zh, en);
    }
    if (chromium && error.webglSupport !== 'webgl1' && $('#retry3D')) {
      const copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.className = 'mc-button';
      copyBtn.dataset.zh = `复制 ${restartUrl}`;
      copyBtn.dataset.en = `Copy ${restartUrl}`;
      copyBtn.textContent = t(copyBtn.dataset.zh, copyBtn.dataset.en);
      copyBtn.addEventListener('click', async () => {
        await copyText(restartUrl);
        copyBtn.dataset.zh = '已复制，请粘贴到地址栏回车';
        copyBtn.dataset.en = 'Copied — paste in address bar';
        copyBtn.textContent = t(copyBtn.dataset.zh, copyBtn.dataset.en);
      });
      $('#retry3D').after(copyBtn);
    }
  }
  if (error) {
    const tag = error.gpuDisabled ? 'gpu-disabled' : error.webglSupport;
    window.__homeStartupError = { phase: bootPhase, message: error.message || String(error), ...(tag && { webgl: tag }) };
    // One quiet line with the cause, so a screenshot is enough to diagnose it.
    const detail = document.createElement('p');
    detail.className = 'startup-detail';
    detail.textContent = `${bootPhase} · ${window.__homeStartupError.message}${tag ? ` (${tag})` : ''}`;
    $('#startupMessage')?.after(detail);
  }
  for (const el of document.querySelectorAll('#pages [data-icon]')) el.style.setProperty('--icon', `url(${icon(el.dataset.icon).url})`);
  createMailboxForm().mount($('#pages'));
}

$('#retry3D')?.addEventListener('click', () => {
  const url = new URL(location.href); url.searchParams.delete('plain');
  location.replace(url.href);
});

// Let the actual renderer test graphics support. The previous preflight
// allocated a second, unused WebGL context on every page opening.
if (new URLSearchParams(location.search).has('plain')) plain();
else boot().catch(err => {
  bootFailed = true;
  console.error('3D startup failed:', bootPhase, err);
  if (bootRenderer) { bootRenderer.dispose(); bootRenderer.forceContextLoss(); }
  $('#world').replaceChildren();
  delete window.__home;
  plain(err);
});

async function boot() {
  let backdropReady = false;
  const quality = detectQuality();
  progress(0.12, t('正在初始化画面', 'Initializing graphics'));
  await nextFrame();
  let stage;
  try { stage = createStage($('#world'), quality); }
  catch (error) {
    if (!error.webglContext || error.webglSupport === 'webgl1' || error.gpuDisabled) throw error;
    // A browser whose GPU process is restarting refuses contexts for a moment.
    console.warn('WebGL context refused, retrying once:', error.webglSupport);
    await new Promise(resolve => setTimeout(resolve, 700));
    stage = createStage($('#world'), quality);
  }
  bootRenderer = stage.renderer;
  let lostTimer = 0;
  stage.renderer.domElement.addEventListener('webglcontextlost', () => {
    clearTimeout(lostTimer);
    lostTimer = setTimeout(() => {
      if (bootFailed || !stage.renderer.getContext()?.isContextLost?.()) return;
      bootFailed = true;
      const err = new Error('WebGL context lost and was not restored.');
      err.webglContext = true; err.webglSupport = 'none'; err.gpuDisabled = true;
      $('#world').replaceChildren();
      delete window.__home;
      plain(err);
    }, 4000);
  });
  stage.renderer.domElement.addEventListener('webglcontextrestored', () => {
    clearTimeout(lostTimer);
    backdropReady = false;
  });
  bootPhase = 'world';
  progress(0.3, t('正在搭建像素家园', 'Building the island'));
  await nextFrame();
  const world = createWorld(stage, quality);
  progress(0.66, t('正在准备角色与互动', 'Preparing characters and activities'));
  await nextFrame();
  // The mailbox and the portal add their footprints before the walkable grid is built.
  const mailbox = createMailbox({ stage, world });
  const portal = createPortal({ stage, world, onOpen: openPortal });
  const nav = createNav(world.grid, world.obstacles, world.ground);
  bootPhase = 'furniture-and-pets';
  const sound = createSound();
  // The skin's own face becomes the About icon once the PNG has loaded. A
  // visitor who came through a portal keeps the character they set out as; the
  // About icon still shows this site's owner.
  let phoneReady = false;
  const ownFace = rows => {
    setFace(rows);
    for (const img of document.querySelectorAll('img[data-icon="about"]')) img.src = icon('about').url;
    for (const el of document.querySelectorAll('[data-icon-bg="about"]')) el.style.backgroundImage = `url(${icon('about').url})`;
    if (phoneReady) phone.setAccounts(accounts());
  };
  const worn = await wornSkin();
  const avatar = createAvatar(worn.url, worn.carried ? {} : { onFace: ownFace });
  if (worn.carried && config.skin) readFace(config.skin, ownFace);
  stage.scene.add(avatar.root, avatar.blob);
  // Pets live where the world says (its PETS: { cat, dog } with anchors to wander between).
  const pets = [], bodies = {};
  for (const [kind, make, seed] of [['cat', createCat, 1989], ['dog', createDog, 2525]]) {
    const plan = L.PETS?.[kind];
    if (!plan) continue;
    const body = bodies[kind] = make(); stage.scene.add(body.root);
    pets.push(createPetLife(body, nav, { kind, seed, ...plan }));
  }
  const cat = bodies.cat || null, dog = bodies.dog || null;
  const atmosphere = createAtmosphere(stage, world.surfaces);
  // Rain, snow and lightning around the camera, and wet or snowy ground.
  const weatherFx = createWeatherFx({ stage, world, quality, sound });
  // The pool's water, seen from above or from inside it, with its bubbles;
  // loaded only for a world that has one.
  const pool = POOL ? (await import('./world/pool.js')).createPool({ stage, world, shelter: weatherFx.shelter, quality }) : NO_POOL;
  // A TV (surfaces.tvScreen) shows a small 3D city at night, drawn into a render target.
  const screen = world.surfaces.tvScreen;
  const aerial = screen ? (await import('./world/aerial.js')).createAerial(stage.renderer, quality) : null;
  if (aerial) { screen.material.map = aerial.texture; screen.material.needsUpdate = true; }
  const marker = atmosphere.navigation;
  // home.config.js `start` until the visitor picks something else (a clear day
  // by default: live time is often night, and a world without lamps is dark).
  const { weather: startWeather, time: startTime } = config.start;
  let weatherMode = startWeather in WEATHER_LABELS ? startWeather : 'clear', timeMode = startTime in TIME_LABELS ? startTime : 'day', mood = null, timeMinute = -1;
  let weatherState = { data: null, status: config.weather ? 'loading' : 'off', condition: null };
  let weatherIconName = null;
  const weatherMenu = $('#weatherMenu');
  let locationControls;
  const weatherMenuOpen = () => !!weatherMenu && !weatherMenu.hidden;
  function applyWeather(date = new Date()) {
    const { data, status, condition } = weatherState;
    // Live weather is a mix of amounts; each preview is one fixed mix.
    const params = weatherMode === 'auto' ? condition?.params || WEATHER_PRESETS.clear : WEATHER_PRESETS[weatherMode];
    stage.setWeather(params); weatherFx.setWeather(params);
    const next = timeMode === 'auto' ? timeOfDay(date, data) : timeMode;
    if (mood !== next) {
      mood = next; world.setMood(mood);
      document.body.classList.toggle('night', mood === 'night');
    }
    // Use the same weather source as the scene, even when the hour is unchanged.
    const kind = weatherMode === 'auto' ? (status === 'off' ? 'clear' : condition?.kind) : weatherMode;
    const skyIcon = mood === 'night' ? 'moon' : 'sun';
    const nextIcon = kind === 'clear'
      ? weatherMode === 'auto' && params.cloud >= .4 ? `cloud-${skyIcon}` : skyIcon
      : kind || 'weather-unknown';
    if (weatherIconName !== nextIcon) {
      weatherIconName = nextIcon;
      $('#moodButton span').style.backgroundImage = `url(${icon(nextIcon).url})`;
    }
    const background = `#${stage.fogTarget.getHexString()}`;
    document.querySelector('meta[name="theme-color"]').content = background;
    if (!document.body.classList.contains('underwater')) document.body.style.background = background;
    // Weather symbol plus live temperature; clear skies also reflect day/night.
    const live = data ? `${t(...condition.description)} ${Math.round(data.temperature)}°C` : status === 'off' ? t(...WEATHER_LABELS.clear) : status === 'locating' ? '正在获取位置' : status === 'loading' ? t('获取天气中', 'Getting the weather') : status === 'location-required' ? '请选择天气位置' : status === 'denied' || status.startsWith('location-') ? '尚未获取天气位置' : t('天气暂不可用', 'Weather unavailable');
    const now = `${weatherMode === 'auto' ? live : t(...WEATHER_LABELS[weatherMode])} · ${t(...TIME_LABELS[mood])}`;
    const buttonWeather=weatherMode==='auto'?(condition?t(...condition.description):status==='off'?t(...WEATHER_LABELS.clear):t('天气未知','Weather unknown')):t(...WEATHER_LABELS[weatherMode]);
    const buttonLabel=`${buttonWeather} · ${t(...TIME_LABELS[mood])}`;
    $('#moodButton b').textContent = data ? `${Math.round(data.temperature)}℃` : '';
    $('#moodButton').title = buttonLabel;
    $('#moodButton').setAttribute('aria-label', buttonLabel);
    const line = weatherMenu?.querySelector('.now');
    if (line) line.textContent = now;
    locationControls?.update(weatherState);
    for (const b of weatherMenu?.querySelectorAll('[data-weather], [data-time]') || []) {
      const checked = b.hasAttribute('data-weather') ? b.dataset.weather === weatherMode : b.dataset.time === timeMode;
      b.setAttribute('aria-checked', String(checked)); b.tabIndex = checked ? 0 : -1;
    }
  }
  const weather = createWeather({ onChange(state) { weatherState = state; applyWeather(); } });
  if(config.weather) locationControls=mountWeatherLocation(weatherMenu,weather,()=>setWeatherMode('auto'));
  // Without a weather city there is no data source to credit.
  if (!config.weather) weatherMenu?.querySelector('a[href*="open-meteo"]')?.closest('p')?.remove();
  function toggleWeatherMenu(open = weatherMenu?.hidden, restoreFocus = false) {
    if (!weatherMenu) return;
    weatherMenu.hidden = !open;
    $('#moodButton').setAttribute('aria-expanded', String(open));
    if (open) weatherMenu.querySelector('[data-weather][aria-checked="true"]')?.focus({ preventScroll: true });
    else if (restoreFocus) $('#moodButton').focus({ preventScroll: true });
  }
  function setWeatherMode(mode) {
    if (!Object.hasOwn(WEATHER_LABELS, mode)) return;
    weatherMode = mode; applyWeather();
  }
  function setTimeMode(mode) {
    if (!Object.hasOwn(TIME_LABELS, mode)) return;
    timeMode = mode; applyWeather();
  }
  const setMood = next => setTimeMode(next);
  for (const b of weatherMenu?.querySelectorAll('[data-weather]') || []) b.addEventListener('click', () => setWeatherMode(b.dataset.weather));
  for (const b of weatherMenu?.querySelectorAll('[data-time]') || []) b.addEventListener('click', () => setTimeMode(b.dataset.time));
  $('#environmentReset')?.addEventListener('click', () => { weatherMode = timeMode = 'auto'; applyWeather(); });
  $('#environmentDone')?.addEventListener('click', () => toggleWeatherMenu(false, true));
  document.addEventListener('pointerdown', e => {
    if (!weatherMenu?.hidden && !e.target.closest('#weatherMenu, #moodButton')) toggleWeatherMenu(false);
  });
  weatherMenu?.addEventListener('keydown', e => {
    if (!['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp'].includes(e.key)) return;
    const group = e.target.closest('[role="radiogroup"]'); if (!group) return;
    e.preventDefault(); e.stopPropagation();
    const buttons = [...group.querySelectorAll('button')], at = buttons.indexOf(document.activeElement);
    const step = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 2, ArrowUp: -2 }[e.key];
    const button = buttons[(at + step + buttons.length) % buttons.length]; button.focus(); button.click();
  });

  // Going into the water, climbing out and breathing out under it.
  function onWater(kind, x, y, z, power, ocean) {
    if (ocean) {
      if (kind === 'splash') sound.play('splash', power);
      else if (kind === 'exhale' && player.underwater) sound.play('bubbles');
      return;
    }
    if (kind === 'splash') { pool.splash(x, z, power); sound.play('splash', power); }
    else if (kind === 'climb') { pool.ripple(x, z, power); sound.play('drip'); }
    else if (kind === 'exhale') { pool.exhale(x, y, z); if (pool.submerged) sound.play('bubbles'); }
  }
  const sea = world.seaSwimming && { ...world.seaSwimming, water: world.coast.sea.position.y };
  const seaFog = sea && { color: new THREE.Color(0x245968), near: 12, far: 110 };
  const player = createPlayer({ avatar, nav, grid: world.grid, ground: world.ground, doors: world.animated?.doors, sea, onWater });
  stage.scene.add(player.web);
  const rig = createRig(stage.camera, world);
  // The world's own moving parts (a sailboat, a Vertec, …): build.js setup(app).
  const extras = W.setup?.({ stage, world, nav, player, avatar, sound, rig, quality, config }) || {};
  progress(0.85, t('正在准备探索路线', 'Preparing your journey'));

  // Clock and weather start in automatic mode on every visit. The corner
  // weather symbol opens the weather and time menu.
  applyWeather();
  $('#moodButton').addEventListener('click', () => { toggleWeatherMenu(); sound.play('click'); });
  function syncSound() {
    $('#soundButton span').style.backgroundImage = `url(${icon(sound.on ? 'sound' : 'mute').url})`;
    $('#soundButton').setAttribute('aria-pressed', String(sound.on));
  }
  syncSound();
  $('#soundButton').addEventListener('click', () => {
    sound.setOn(!sound.on);
    syncSound();
    sound.play('click');
  });

  // ---------- Pages ----------
  // Two stacked project cards share one viewport-sized workbench.
  // The world keeps rendering while the dialog blocks movement.
  const panel = $('#panel');
  const workbench = createWorkbench(panel);
  // A note sent from the mailbox's page raises the flag on the mailbox itself.
  const mailboxForm = createMailboxForm({ onSent: () => mailbox.raiseFlag() });
  const worldList = createWorldList({ onChoose(world) { closePage(); depart(world); } });
  // Standing at the portal, on foot: walk into it, seen from behind. From
  // anywhere else (the Dock, first person, flying), straight to loading.
  function depart(world) {
    if (!portal?.canWalkIn(player) || rig.firstPerson || reducedMotion) { void visitWorld(world); return; }
    rig.set(portal.front.heading + 0.3, 0.2, 6.5);
    portal.leave(world, player, async () => { if (!await visitWorld(world)) portal.reset(); });
  }
  // Every <article class="page" data-station> in index.html is a page, except
  // the contact list (the phone reads that). A page whose id is also one of
  // the world's STATIONS can open there unless marked data-dock-only.
  const pageEl = id => document.querySelector(`#pages .page[data-station="${id}"]`);
  const titleOf = page => { const h = page?.querySelector('h2'); return h ? { name: h.getAttribute('data-zh') ?? h.textContent, en: h.dataset.en || h.textContent } : {}; };
  const stationFor = id => {
    const page = pageEl(id), placed = STATIONS.find(s => s.id === id);
    return { id, ...titleOf(page), ...placed, icon: placed?.icon || page?.dataset.icon || id, dockOnly: page.hasAttribute('data-dock-only') };
  };
  const publicStations = [...document.querySelectorAll('#pages .page[data-station]')]
    .map(p => p.dataset.station).filter(id => id !== 'contact').map(stationFor);
  const sceneStations = publicStations.filter(s => !s.dockOnly);
  // The portal is a place to press F at too, though it has no page.
  const portalStation = portal && STATIONS.find(s => s.id === 'portal');
  const popOut = document.createElement('a');
  popOut.className = 'pop-out'; popOut.target = '_blank'; popOut.rel = 'noopener'; popOut.textContent = '↗'; popOut.hidden = true;
  panel.querySelector('header .close').before(popOut);
  let openStation = null, pageKeepsScene = false;
  function openPage(id, { preserveScene = false } = {}) {
    if (!preserveScene) extras.stop?.();
    if (id === 'portal') { openPortal(); return; }
    if (!publicStations.some(s => s.id === id)) return;
    const page = pageEl(id);
    if (!page) return;
    worldList.destroy();
    // A page that is only a link (data-link) opens in a new tab.
    if (page.dataset.link) { const url = pageURL(page.dataset.link); if (url) window.open(url.href, '_blank', 'noopener'); return; }
    togglePhone(false);
    openStation = id;
    pageKeepsScene = preserveScene;
    if (preserveScene) extras.pause?.();
    panel.dataset.station = id;
    $('#panelTitle').textContent = page.querySelector('h2').textContent;
    panel.querySelector('header .icon').style.backgroundImage = `url(${icon(publicStations.find(s => s.id === id).icon || id).url})`;
    const body = panel.querySelector('.body');
    mailboxForm.unmount();
    // An existing website (data-embed) shows inside the card, with ↗ to open it in a tab.
    const embed = page.dataset.embed && pageURL(page.dataset.embed);
    popOut.hidden = !embed;
    panel.dataset.kind = embed ? 'embed' : '';
    if (embed) {
      popOut.href = embed.href;
      popOut.setAttribute('aria-label', t('在新标签页打开', 'Open in a new tab'));
      mountEmbed(body, embed, page.querySelector('h2').textContent);
    } else {
      body.className = 'body page';
      body.innerHTML = page.innerHTML;
    }
    for (const li of body.querySelectorAll('[data-icon]')) li.style.setProperty('--icon', `url(${icon(li.dataset.icon).url})`);
    workbench.mount(body);
    mailboxForm.mount(body);
    placePortalControls(panel);
    if (!panel.open) panel.showModal();
    // On a phone the radar and switches step aside while a page is open.
    document.body.classList.add('reading');
    input.clear();
    player.cancel();
    marker.hide();
    body.scrollTop = 0;
    workbench.focus();
    sound.play('click');
    markSlot(id);
  }
  function openPortal() {
    extras.stop?.();
    if (isTravelling() || portal?.busy) return;
    togglePhone(false); toggleWeatherMenu(false); minimap.toggleBig(false); rig.skipIntro();
    openStation = 'portal'; pageKeepsScene = false; panel.dataset.station = 'portal'; panel.dataset.kind = '';
    $('#panelTitle').textContent = t('传送门', 'Portal');
    panel.querySelector('header .icon').style.backgroundImage = `url(${icon('portal').url})`;
    popOut.hidden = true;
    const body = panel.querySelector('.body'); body.className = 'body';
    mailboxForm.unmount();
    worldList.mount(body); workbench.mount(body); mailboxForm.mount(body);
    placePortalControls(panel);
    if (!panel.open) panel.showModal();
    document.body.classList.add('reading');
    input.clear(); player.cancel(); marker.hide(); markSlot('portal');
    body.focus({ preventScroll: true }); sound.play('click');
  }
  function closePage() { if (panel.open) panel.close(); }
  panel.querySelector('.close').addEventListener('click', closePage);
  // A click on empty space (or the backdrop) closes the page, like putting
  // a card down. Both ends of the press must miss the cards and controls,
  // so a drag that wanders off a card does not count and text on a card
  // stays selectable.
  const keepsOpen = target => target.closest('.work-deck > li, .about, .world-directory, button, a, form');
  let pressedOutside = false;
  panel.addEventListener('pointerdown', e => { pressedOutside = !keepsOpen(e.target); });
  panel.addEventListener('click', e => { if (pressedOutside && !keepsOpen(e.target)) closePage(); });
  panel.addEventListener('cancel', e => { e.preventDefault(); closePage(); });
  // Links inside a page that open another page, or the phone, in the world.
  panel.addEventListener('click', e => {
    const link = e.target.closest('[data-open]');
    if (!link) return;
    e.preventDefault();
    if (link.dataset.open === 'phone') togglePhone(true); else openPage(link.dataset.open, { preserveScene: pageKeepsScene });
  });
  panel.addEventListener('close', () => {
    if (panel.open) return;
    worldList.destroy();
    mailboxForm.unmount();
    placePortalControls($('#hud'));
    panel.querySelector('.body iframe')?.remove();
    openStation = null; pageKeepsScene = false; markSlot(null);
    document.body.classList.remove('reading');
  });

  // ---------- The prompt in the corner ----------
  // Near something you can open, its icon appears in the toolbar; F (or a tap) opens it.
  const promptEl = $('#prompt');
  let promptFor = null;
  const proximityPoint = new THREE.Vector3();
  function targetDistance(s) {
    proximityPoint.set(player.pos.x, player.floorY + 0.7, player.pos.z);
    let d = Math.hypot(s.at[0] - player.pos.x, s.at[1] - player.pos.z);
    for (const h of world.hotspots) if (h.id === s.id) d = Math.min(d, h.box.distanceToPoint(proximityPoint));
    return d;
  }
  function nearestTarget() {
    let best = null, bestD = 2.6;
    for (const s of [...sceneStations, ...(portalStation ? [portalStation] : [])]) {
      if (!s.at) continue;
      const d = targetDistance(s);
      if (d < bestD && Math.abs((s.floor || 0) - Math.max(0, player.floorY)) < 1.5) { best = s; bestD = d; }
    }
    return best;
  }
  function updatePrompt() {
    const s = rig.introActive || portal?.busy ? null : nearestTarget();
    const show = !!s && !(panel.open && openStation === s.id);
    if (show && promptFor !== s.id) {
      promptFor = s.id;
      promptEl.querySelector('.icon').style.backgroundImage = `url(${icon(s.icon || s.id).url})`;
      promptEl.querySelector('span').textContent = nameOf(s);
      promptEl.setAttribute('aria-label', `${nameOf(s)} · F 打开`);
    }
    if (!show) promptFor = null;
    promptEl.hidden = !show;
  }
  function useTarget(id) {
    if (id === 'portal') { openPortal(); return; }
    if (panel.open && openStation === id) closePage();
    else openPage(id, { preserveScene: true });
  }
  promptEl.addEventListener('click', () => { if (promptFor) useTarget(promptFor); });

  // ---------- Hotbar ----------
  const hotbar = $('#hotbar');
  const tooltip = $('#tooltip');
  function showTip(text, r) {
    tooltip.textContent = text;
    tooltip.hidden = false;
    const above = r.top;
    tooltip.style.left = Math.round(r.left + r.width / 2 - tooltip.offsetWidth / 2) + 'px';
    tooltip.style.top = Math.round(above - tooltip.offsetHeight - 12) + 'px';
  }
  // name() gives the button's name in the language showing.
  const docked = [];
  function dockButton(name, iconName, onClick) {
    const b = document.createElement('button');
    b.setAttribute('aria-label', name());
    docked.push([b, name]);
    b.innerHTML = `<img src="${icon(iconName).url}" alt="" data-icon="${iconName}">`;
    b.addEventListener('click', e => { tooltip.hidden = true; onClick(e); });
    b.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') showTip(name(), b.getBoundingClientRect()); });
    b.addEventListener('pointerleave', () => { tooltip.hidden = true; });
    hotbar.append(b);
    return b;
  }
  function markSlot(id) { for (const b of hotbar.querySelectorAll('[data-station]')) b.classList.toggle('on', b.dataset.station === id); }

  // Explicit world navigation (used by scene links and the debug API).
  // The Dock opens pages independently, without moving the player or camera.
  function go(id) {
    if (id === 'portal') { openPortal(); return; }
    const s = STATIONS.find(s => s.id === id);
    if (!s) { rig.skipIntro(); openPage(id); tooltip.hidden = true; return; }
    rig.skipIntro();
    if (s.page === false) closePage(); else openPage(id);
    if(world.seaBridge?.contains(...s.at))navigate(...s.at);
    else player.teleport(...s.at, s);
    rig.recenter(player, true);
    if (s.show) rig.showcase(...(stage.camera.aspect < 0.8 && s.showPortrait ? s.showPortrait : s.show));
    marker.show(player.pos.x, player.floorY, player.pos.z, 0xf2ead7);
    tooltip.hidden = true;
  }

  // ---------- Picking ----------
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const hotspots = world.hotspots.filter(h => sceneStations.some(s => s.id === h.id));

  function pick(clientX, clientY) {
    ndc.set((clientX / innerWidth) * 2 - 1, -(clientY / innerHeight) * 2 + 1);
    ray.setFromCamera(ndc, stage.camera);
    const o = ray.ray.origin, d = ray.ray.direction;
    const block = world.grid.raycast(o, d, 160, (type, group) => type.kind !== 'glass' && !world.hidden.has(group));
    // Outside ground (the shore pier and mountain) is not in
    // the block grid; it answers the ray itself.
    // Analytic glass/room roofs must follow the same cutaway as visible blocks.
    const isle = world.ground.pick(ray.ray, hit =>
      !(world.hidden.has('roof') && ['roof', 'tea-roof'].includes(hit.site) && hit.point.y > player.y + 1.8));
    const island = isle && (!block || isle.t < block.t) ? isle : null;
    let best = null;
    const hit = new THREE.Vector3();
    for (const h of hotspots) {
      if (!ray.ray.intersectBox(h.box, hit)) continue;
      const t = hit.distanceTo(o);
      if (block && t > block.t + 0.35) continue;
      if (!best || t < best.t) best = { t, h };
    }
    const portalHit = portal?.pick(ray.ray);
    if (portalHit != null && (!block || portalHit <= block.t + .35) && (!island || portalHit <= island.t) && (!best || portalHit < best.t)) {
      best = { t: portalHit, h: { id: 'portal' } };
    }
    // Water is picked before anything below its surface.
    function waterHit(level, contains) {
      if (Math.abs(d.y) < 1e-4) return null;
      const t = (level - o.y) / d.y;
      if (t <= 0 || t > stage.camera.far || (block && t >= block.t) || (island && t >= island.t)) return null;
      const x = o.x + d.x * t, z = o.z + d.z * t;
      return contains(x, z) ? { t, x, z, y: level } : null;
    }
    const water = (POOL && waterHit(POOL.water, inPool)) ||
      (sea && player.island !== 'sea-tunnel' && waterHit(sea.water, player.seaAt));
    return { block: island ? null : block, spot: best?.h || null, island, water };
  }

  // ---------- Web-zip ----------
  // Spider-Man's point launch, on demand: in web mode (toggled by the top-right
  // web button), somewhere within 55 m and in sight, with room to stand, shows
  // the spider marker, and a click shoots a web there and pulls the player straight
  // over (onto roofs and tree tops as well). Otherwise a click walks or flies as before.
  // Things in the house open only with F (or the Dock).
  const REACH = 55, aim = $('#aim'), eye = new THREE.Vector3(), way = new THREE.Vector3();
  // Where to land for an anchor: on top of what was hit (a top, or over a
  // ledge up to 4 m above, so the upper wall of the house reaches the roof),
  // or, for a low wall, the floor in front of it.
  function landingNear(a, n) {
    const ledge = !!n && Math.abs(n[1]) < 0.5, above = ledge ? 4 : 0.4;
    const top = (x, z) => {
      const g = world.ground.topAt(x, z, a.y + above);
      const s = g && g.y > a.y - 2.5 ? world.ground.nearestStand(x, z, g.y) : null;
      return s && { x: s.x, z: s.z, y: s.y, island: s.site };
    };
    const floor = (x, z) => {
      const s = nav.nearestStand(x, z), h = nav.heightAt(s.x, s.z);
      return nav.canStand(s.x, s.z) && h <= a.y + above && h > a.y - 2.5 ? { x: s.x, z: s.z, y: h, island: null } : null;
    };
    if (!ledge) return top(a.x, a.z) || floor(a.x, a.z);
    // Behind the face only outside ground counts (never through a wall into the house).
    return top(a.x - n[0] * 0.8, a.z - n[2] * 0.8) || floor(a.x + n[0] * 0.7, a.z + n[2] * 0.7);
  }
  function zipTarget(clientX, clientY) {
    if (player.zipping || rig.introActive) return null;
    const { block, island } = pick(clientX, clientY);
    if (!block && !island) return null;
    const anchor = island ? island.point : new THREE.Vector3(block.x, block.y, block.z), normal = island ? null : block.normal;
    eye.set(player.pos.x, player.y + 1.7, player.pos.z);
    const d = eye.distanceTo(anchor);
    if (d > REACH || d < 1.5) return null;
    // In sight: nothing solid, glass included, short of the anchor itself.
    way.subVectors(anchor, eye).normalize();
    const hit = world.grid.raycast(eye, way, d, () => true);
    if (hit && hit.t < d - 0.7) return null;
    const land = landingNear(anchor, normal);
    return land && { ...land, anchor, normal };
  }
  function webTo(target) {
    closePage(); minimap.toggleBig(false); input.clear();
    if (!player.zipTo(target)) return false;
    sound.play('web');
    return true;
  }

  let webMode = false;
  const webButton = $('#webButton');
  webButton.querySelector('span').style.backgroundImage = `url(${icon('web').url})`;
  function toggleWeb(on = !webMode) { webMode = on; webButton.setAttribute('aria-pressed', String(on)); refreshAim(); }
  webButton.addEventListener('click', () => { toggleWeb(); sound.play('click'); });

  // While in web mode, the spider marker follows the cursor wherever a zip is possible;
  // checked as the pointer moves (at most every 60 ms) and as the camera turns.
  const mouse = { x: -1, y: -1 };
  let aimCheck = 0, aimOk = false;
  function hover(x, y, fromPointer = false) {
    if (fromPointer) { mouse.x = x; mouse.y = y; }
    const now = performance.now();
    if (x < 0 || rig.introActive || !webMode) aimOk = false;
    else if (!fromPointer || now - aimCheck > 60) { aimCheck = now; aimOk = !!zipTarget(x, y); }
    aim.hidden = !aimOk;
    if (aimOk) aim.style.transform = `translate(${x}px, ${y}px)`;
    stage.renderer.domElement.style.cursor = aimOk ? 'none' : x >= 0 && pick(x, y).spot?.id === 'portal' ? 'pointer' : '';
  }
  function refreshAim() {
    if (rig.firstPerson) hover(innerWidth / 2, innerHeight / 2);
    else hover(mouse.x, mouse.y);
  }

  function tap(x, y) {
    const target = pick(x, y);
    const wasInteracting = !!extras.locked;
    if (wasInteracting) {
      // Only a ground tap ends an activity; sky and walls leave it running.
      const ground = target.water || target.island || target.block?.normal[1] === 1;
      if (!ground || extras.stop?.(false) === false || extras.locked) return;
    }
    if (!wasInteracting && target.spot?.id === 'portal') { openPortal(); return; }
    // A tap during the opening shot only cuts it short; it does not send
    // the player towards wherever the far-away view happened to be touched.
    if (rig.introActive) { rig.skipIntro(); return; }
    if (!wasInteracting && target.spot?.id === 'mailbox') { useTarget('mailbox'); return; }
    const floorTap = target.block?.normal[1] === 1 &&
      Math.abs(target.block.y - nav.heightAt(target.block.x, target.block.z)) < .7 &&
      nav.canStand(target.block.x, target.block.z);
    if (!wasInteracting && target.spot && !floorTap && !target.island) { useTarget(target.spot.id); return; }
    // Lying on the pool's floor looking up, a tap only brings them up again.
    if (player.gazing) { player.toggleDive(); return; }
    if (webMode && !wasInteracting) {
      const target = zipTarget(x, y);
      if (target) return webTo(target);
    }
    const { block, island, water } = target;
    if (water) return navigate(water.x, water.z, water.y);
    if (island?.site === 'roof-ladder') {
      const target = player.island === 'roof' ? world.roofAccess.foot : world.roofAccess.exit;
      return navigate(target.x, target.z, target.y, true);
    }
    if (island) return navigate(island.point.x, island.point.z, island.point.y);
    if (block && block.normal[1] === 1) navigate(block.x, block.z, block.y);
  }

  // Walk if the place is reachable on foot from here; otherwise fly there.
  function navigate(x, z, targetY = null, useRoofLadder = false) {
    closePage(); minimap.toggleBig(false); input.clear(); rig.skipIntro();
    const feet = targetY ?? nav.heightAt(x, z);
    const submergedTarget = L.SEA_LEVEL !== undefined && sea && feet < sea.water
      && !world.ground.isDry(x, feet + .7, z);
    if (!player.flying && !player.swimming &&
        (!player.island || nav.canStand(player.pos.x, player.pos.z, player.y)) &&
        (targetY === null || Math.abs(targetY - nav.heightAt(x, z)) < .7) &&
        !submergedTarget && nav.canStand(x, z)) {
      const walked = player.goTo(x, z);
      const route = world.animated?.doors?.walkPath(player, x, z, nav);
      const length = points => {
        let distance = 0, previous = player.pos;
        for (const point of points || []) { distance += Math.hypot(point.x - previous.x, point.z - previous.z); previous = point; }
        return points?.length ? distance : Infinity;
      };
      const useDoor = route?.length && (!walked || length(route) < length(player.path));
      const accepted = useDoor ? player.follow(route) : walked;
      marker.show(x, nav.heightAt(x, z), z, accepted ? 0x85c9ff : 0xeab66a);
      return accepted;
    }
    const seaSpot = sea && (targetY === sea.water || submergedTarget) && player.seaAt(x, z);
    if ((seaSpot && !player.swimming) || player.oceanSwimming) {
      const accepted = seaSpot ? (player.oceanSwimming ? player.swimTo(x, z) : player.flyIntoSea(x, z))
        : inPool(x, z) && (targetY === null || targetY < 0) ? player.flyIntoPool(x, z)
        : player.flyTo(x, z);
      marker.show(x, targetY ?? nav.heightAt(x, z), z, accepted ? 0x85c9ff : 0xeab66a);
      return accepted;
    }
    // A dry submerged room uses its staircase in both directions.
    const basement = world.basement;
    const fromBasement = player.island === 'basement' || player.island === 'basement-stairs';
    const toBasement = basement && targetY !== null && targetY < -.05 &&
      x > basement.room.x0 && x < basement.room.x1 && z > basement.room.z0 && z < basement.room.z1;
    if (basement && !player.flying && !player.swimming && (fromBasement || toBasement) &&
        (toBasement || targetY === null || Math.abs(targetY) < .05)) {
      const y = toBasement ? targetY : 0;
      const points = basement.route(player.pos.x, player.y, player.pos.z, x, y, z);
      const accepted = points.length > 0 && player.follow(points, fromBasement ? null : basement.foot,
        toBasement ? null : () => player.goTo(x, z));
      marker.show(x, y, z, accepted ? 0x85c9ff : 0xeab66a);
      return accepted;
    }
    const landscape=world.travelLandscape?.(player,world,nav,x,z,targetY,()=>navigate(x,z,targetY));
    if(landscape!==null&&landscape!==undefined){
      marker.show(x,targetY??world.ground.topAt(x,z,Infinity)?.y??0,z,landscape?0x85c9ff:0xeab66a);
      return landscape;
    }
    // The pool: swim there; from the deck walk to its side and dive in, from
    // anywhere else fly over and drop in. Swimming, a place on land is
    // reached by climbing out on the nearest side first.
    const poolSpot = inPool(x, z) && (targetY === null || targetY < 0);
    if (player.swimming) {
      const accepted = poolSpot ? player.swimTo(x, z) : player.leavePool(x, z, () => navigate(x, z, targetY));
      marker.show(x, poolSpot ? POOL.water : targetY ?? nav.heightAt(x, z), z, accepted ? 0x85c9ff : 0xeab66a);
      return accepted;
    }
    if (poolSpot) {
      const accepted = player.flying || player.island ? player.flyIntoPool(x, z) : player.enterPool(x, z);
      marker.show(x, POOL.water, z, accepted ? 0x85c9ff : 0xeab66a);
      return accepted;
    }
    // Somewhere on the same island and about the same height is a walk;
    // any disconnected surface is a short flight.
    const ceiling = targetY === null ? (!player.island && nav.canStand(x, z) ? nav.heightAt(x, z) + .7 : Infinity) : targetY + .7;
    const surface = world.ground.topAt(x, z, ceiling);
    const isle = surface?.site ? surface : null;
    // A moored carrier connects to the east shore by its boarding pier. At sea,
    // its own deck remains walkable; disconnected destinations use flight.
    const carrier = world.carrier, onCarrier = player.island === 'carrier', toCarrier = isle?.site === 'carrier';
    if (carrier && !player.flying && (onCarrier || toCarrier) &&
        (onCarrier && toCarrier || carrier.docked() && (!player.island || onCarrier) && (!isle || toCarrier))) {
      const end = toCarrier ? { x, z, y: isle.y } : carrier.foot;
      const points = carrier.route(player.pos.x, player.y, player.pos.z, end.x, end.y, end.z);
      const accepted = points.length > 0 ? player.follow(points, onCarrier ? null : carrier.foot, toCarrier ? null : () => player.goTo(x, z)) : player.flyTo(x, z);
      marker.show(x, end.y, z, accepted ? 0x85c9ff : 0xeab66a);
      return accepted;
    }
    // The new third floor connects to the second-floor landing by its own stair.
    const third = world.thirdFloor, thirdStair = site => site === 'third-stairs';
    const thirdRoof = site => site === 'roof';
    if (third && !useRoofLadder && !player.flying &&
        (thirdStair(isle?.site) || thirdStair(player.island) || thirdRoof(isle?.site) || thirdRoof(player.island)) &&
        (!isle || thirdStair(isle.site) || thirdRoof(isle.site)) &&
        (!player.island || thirdStair(player.island) || thirdRoof(player.island))) {
      const toY = isle?.y ?? nav.heightAt(x, z);
      const points = third.route(player.pos.x, player.y, player.pos.z, x, toY, z);
      const onUpper = thirdRoof(player.island) || thirdStair(player.island);
      const accepted = points.length > 0 && player.follow(points, onUpper ? null : third.foot, isle ? null : () => player.goTo(x, z));
      marker.show(x, toY, z, accepted ? 0x85c9ff : 0xeab66a);
      return accepted;
    }
    const roofSite = site => site === 'roof' || site === 'roof-ladder';
    if (world.roofAccess && !player.flying && (!player.island || roofSite(player.island)) && (roofSite(isle?.site) || (roofSite(player.island) && !isle))) {
      const access = world.roofAccess, toY = isle?.y ?? nav.heightAt(x, z);
      // Same-height roof clicks go straight across the flush glazing. All
      // other roof/ground travel uses the wall ladder.
      const points = roofSite(player.island) && player.y > 10.7 && isle?.site === 'roof'
        ? [{ x, z }] : access.route(player.pos.x, player.y, player.pos.z, x, toY, z);
      const accepted = player.follow(points, player.island ? null : access.foot, isle ? null : () => player.goTo(x, z));
      marker.show(x, toY, z, accepted ? 0x85c9ff : 0xeab66a);
      return accepted;
    }
    if (world.outer?.foot && !player.flying && (isle?.site === 'pier' || player.island === 'pier') && (!player.island || player.island === 'pier')) {
      const foot = world.outer.foot;
      const target = isle?.site === 'pier' ? world.ground.nearestStand(x, z, isle.y) : foot;
      const needsFlight = L.SEA_LEVEL !== undefined && (player.island !== 'pier' || isle?.site !== 'pier');
      const accepted = needsFlight ? player.flyTo(x, z)
        : target && player.follow([target], player.island ? null : foot, isle ? null : () => player.goTo(x, z));
      marker.show(x, isle?.y ?? nav.heightAt(x, z), z, accepted ? 0x85c9ff : 0xeab66a);
      return !!accepted;
    }
    // Climb and descend on foot, handing back to the island at the trailhead.
    if (world.mountain && !player.flying && (!player.island || player.island === 'mountain') &&
      (isle?.site === 'mountain' || player.island === 'mountain' && !isle)) {
      const on = player.island === 'mountain', down = isle?.site !== 'mountain';
      const target = down ? { ...world.mountain.trailhead, y: .02 } : { x, y: isle.y, z };
      const road = world.mountain.route(player.pos.x, on ? player.y : null, player.pos.z, target.x, target.y, target.z);
      const accepted = player.follow(road, on ? null : world.mountain.trailhead, down ? () => player.goTo(x, z) : null);
      marker.show(x, isle?.y ?? nav.heightAt(x, z), z, accepted ? 0x85c9ff : 0xeab66a);
      if (accepted) return true;
    }
    const onFoot = !player.flying && (isle ? isle.site === player.island && Math.abs(isle.y - player.y) < 1.5 : !player.island);
    if (!onFoot) {
      const accepted = player.flyTo(x, z);
      marker.show(x, isle ? isle.y : nav.heightAt(x, z), z, accepted ? 0x85c9ff : 0xeab66a);
      return accepted;
    }
    if (isle) {
      const accepted = player.goTo(x, z);
      marker.show(x, isle.y, z, accepted ? 0x85c9ff : 0xeab66a);
      return accepted;
    }
    const stand = nav.nearestStand(x, z);
    const accepted = stand && nav.canStand(stand.x, stand.z) && player.goTo(stand.x, stand.z);
    const target = accepted ? player.path.at(-1) || stand : { x, z };
    marker.show(target.x, nav.heightAt(target.x, target.z), target.z, accepted ? 0x85c9ff : 0xeab66a);
    return !!accepted;
  }

  function activate(id) {
    if (!sceneStations.some(s => s.id === id)) return;
    const s = STATIONS.find(s => s.id === id);
    if (!s) return;
    const d = targetDistance(s);
    if (d < 2.6 && Math.abs((s.floor || 0) - Math.max(0, player.floorY)) < 1.5) {
      useTarget(id); marker.show(player.pos.x, player.floorY, player.pos.z, 0xf2ead7);
    } else if (player.flying || player.island) {
      if (player.flyTo(...s.at)) marker.show(s.at[0], nav.heightAt(...s.at), s.at[1]);
    } else if (player.visit(id)) {
      const end = player.path.at(-1);
      marker.show(end.x, nav.heightAt(end.x, end.z), end.z);
    }
  }

  // ---------- Radar ----------
  const minimap = createMinimap({
    root: $('#minimap'), bigRoot: $('#bigmap'), grid: world.grid, obstacles: world.obstacles, decorate: world.drawMap,
    getPlayer: () => ({ x: player.pos.x, z: player.pos.z, heading: player.heading }),
    getLandscape: () => world.mountain.mapShape, drawTransit: world.drawTransitMap,
    getResidents: () => {const w=extras.household?.woman;return w?[{x:w.pos.x,z:w.pos.z}]:[];},
    getYaw: () => rig.yaw,
    getRoute: () => player.path,
    onPick: navigate,
  });

  // ---------- First person ----------
  const viewButton = $('#viewButton'), crosshair = $('#crosshair');
  viewButton.querySelector('span').style.backgroundImage = `url(${icon('eye').url})`;
  function toggleView() {
    extras.stop?.();
    rig.skipIntro();
    rig.setFirstPerson(!rig.firstPerson, player.heading);
    sound.play('click');
  }
  viewButton.addEventListener('click', toggleView);

  // ---------- Flight ----------
  // Keys: Space jumps, a double tap flies. The corner button does the same for
  // touch screens, where tapping a place then flies the player there. In the pool
  // the same button dives to the bottom, and brings them back up.
  const flyButton = $('#flyButton');
  let flyIcon = null;
  function syncFlyButton() {
    if (extras.activities?.syncMovement) { extras.activities.syncMovement(); return; }
    const name = player.swimming ? 'dive' : 'fly';
    if (flyIcon !== name) {
      flyIcon = name;
      flyButton.querySelector('span').style.backgroundImage = `url(${icon(name).url})`;
      flyButton.setAttribute('aria-label', player.swimming ? t('潜水', 'Dive') : t('飞行', 'Fly'));
    }
    flyButton.setAttribute('aria-pressed', String(player.swimming ? player.diving : player.flying));
  }
  syncFlyButton();
  function toggleFly() { extras.stop?.(); rig.skipIntro(); player.toggleFly(); closePage(); syncFlyButton(); }
  flyButton.addEventListener('click', () => {
    if (extras.activities?.cycleMovement && !player.swimming) { closePage(); extras.activities.cycleMovement(); return; }
    extras.stop?.();
    rig.skipIntro(); closePage();
    if (player.swimming) player.toggleDive(); else player.toggleFly();
    syncFlyButton(); sound.play('click');
  });
  // A touch screen uses the same D-pad and vertical rocker for flight and swimming.
  const flightPad = matchMedia('(pointer: coarse)').matches ? createFlightPad($('#flightPad')) : null;
  const swimControls = $('#swimControls'), strokeButton = $('#strokeButton'), swimBoost = $('#swimBoost');
  const strokeLabel = strokeButton.querySelector('.swim-name');
  const strokeNames = { freestyle: ['自由泳', 'Freestyle'], butterfly: ['蝶泳', 'Butterfly'], backstroke: ['仰泳', 'Backstroke'] };
  let boosted = false;
  function syncSwimControls() {
    const show = player.oceanSwimming && !panel.open && !minimap.isBigOpen() && !weatherMenuOpen() && !phone.up;
    if (swimControls.hidden === show) swimControls.hidden = !show;
    if (!player.oceanSwimming && boosted) {
      boosted = false;
      swimBoost.setAttribute('aria-pressed', 'false');
    }
  }
  function syncStrokeLabel() {
    const name = t(...strokeNames[player.swimStroke]);
    strokeLabel.textContent = name;
    strokeButton.setAttribute('aria-label', t('切换泳姿', 'Change stroke') + ' · ' + name);
  }
  function cycleStroke() {
    if (swimControls.hidden || !player.cycleSwimStroke()) return false;
    syncStrokeLabel();
    sound.play('click');
    return true;
  }
  strokeButton.addEventListener('click', cycleStroke);
  swimBoost.addEventListener('click', () => {
    if (swimControls.hidden) return;
    boosted = !boosted;
    swimBoost.setAttribute('aria-pressed', String(boosted));
  });
  syncStrokeLabel();

  // ---------- Phone ----------
  // P or its Dock slot, like GTA's: it comes up bottom right and the player
  // holds one in hand. Its apps are the accounts in the page's contact
  // list, so the text page and the phone share one reviewed source.
  const accounts = () => [...document.querySelectorAll('#pages [data-station="contact"] li[data-app]')].map(li => {
    const link = li.querySelector('a');
    return { id: li.dataset.app, name: li.querySelector('span').textContent.trim(), href: link?.getAttribute('href')?.trim() ? link.href : '', handle: link?.textContent.trim() || '', note: li.querySelector('p')?.textContent.trim() || '' };
  });
  const phone = createPhone($('#phone'), accounts(), { write: pageEl('mailbox') ? () => openPage('mailbox') : null });
  phoneReady = true;
  // The Dock, in home.config.js order: pages by their data-station id, and 'phone'.
  let phoneButton = null;
  for (const id of config.dock) {
    if (id === 'phone') {
      phoneButton = dockButton(() => t('手机', 'Phone'), 'phone', () => togglePhone());
      phoneButton.setAttribute('aria-pressed', 'false');
      continue;
    }
    const s = publicStations.find(s => s.id === id);
    if (s) {
      const button = dockButton(() => nameOf(s), s.icon || s.id, () => openPage(s.id, { preserveScene: true }));
      button.dataset.station = s.id;
      button.toggleAttribute('data-dock-only', s.dockOnly);
    }
  }
  function togglePhone(on = !phone.up) {
    if (on === phone.up) return;
    phone.toggle(on);
    if (on) { extras.stop?.(); rig.skipIntro(); closePage(); }
    phoneButton?.setAttribute('aria-pressed', String(on));
    phoneButton?.classList.toggle('on', on);
    document.body.classList.toggle('phone-on', on);
    avatar.holdPhone(on);
    sound.play('phone', on);
  }

  // ---------- Language ----------
  // The 中/EN switch sits in every page's header, beside the close button.
  // Switching renames what the world built in the other language; the open
  // workbench is laid out again for its screenshots in that language.
  panel.querySelector('header .close').before(langSwitch());
  onLang(() => {
    for (const [b, name] of docked) b.setAttribute('aria-label', name());
    promptFor = null; flyIcon = null;
    syncFlyButton(); syncStrokeLabel(); applyWeather();
    phone.setAccounts(accounts());
    if (openStation === 'portal') openPortal();
    else if (openStation === 'works') openPage('works', { preserveScene: pageKeepsScene });
    else if (openStation) $('#panelTitle').textContent = document.querySelector(`#pages .page[data-station="${openStation}"] h2`).textContent;
  });

  // ---------- Input ----------
  const input = createInput(stage.renderer.domElement, {
    blocked: () => minimap.isBigOpen() || panel.open || weatherMenuOpen() || isTravelling() || !!portal?.busy || !!extras.locked,
    pointerBlocked: () => minimap.isBigOpen() || panel.open || weatherMenuOpen() || isTravelling() || !!portal?.busy,
    shortcutsBlocked: () => minimap.isBigOpen() || weatherMenuOpen() || isTravelling() || !!portal?.busy || !!extras.locked,
    keydown: e => {
      if ((e.code === 'KeyC' || e.key.toLowerCase() === 'c') && player.oceanSwimming && !swimControls.hidden) {
        if (!e.repeat) cycleStroke();
        return true;
      }
      return e.key.toLowerCase() === 'e' && !extras.locked && nearestTarget() ? false : extras.keyDown?.(e);
    },
    keyup: e => extras.keyUp?.(e),
    run: () => player.oceanSwimming ? boosted : extras.running,
    escape: () => { if (weatherMenuOpen()) toggleWeatherMenu(false, true); else if (minimap.isBigOpen()) minimap.toggleBig(false); else if (panel.open) closePage(); else if (phone.up) { if (!phone.back()) togglePhone(false); } else toggleWeb(false); },
    interact: () => {
      const s = nearestTarget();
      if (s) { useTarget(s.id); return; }
      // First person: whatever sits under the crosshair.
      if (rig.firstPerson) {
        const { spot } = pick(innerWidth / 2, innerHeight / 2);
        if (spot?.id === 'portal') openPortal();
        else if (spot) activate(spot.id);
      }
    },
    view: toggleView,
    jump: () => { rig.skipIntro(); player.jump(); },
    verticalOnly: () => player.oceanSwimming || player.mode === 'ladder' && player.island === world.offshore?.ladder?.site,
    toggleFly,
    phone: () => togglePhone(),
    map: () => minimap.toggleBig(),
    slot: n => {
      const button = hotbar.children[n - 1];
      if (button && !button.hasAttribute('data-dock-only')) button.click();
    },
    orbit: (dx, dy) => { rig.skipIntro(!!extras.locked); rig.orbit(dx, dy); },
    zoom: f => rig.zoom(f),
    tap,
    hover: (x, y) => hover(x, y, true),
    anyKey: () => rig.skipIntro(!!extras.locked),
    pad: () => flightPad?.state,
  });

  // ---------- Loop ----------
  // Compile all display materials and the initial shadow map while the loading
  // screen is still up. The first walk should not trigger cold shader work.
  progress(0.92, t('正在准备光影与首帧画面', 'Preparing lighting and the first frame'));
  bootPhase = 'shader-warmup';
  // The same baked field lights furniture, printed artwork, the player and pets.
  // Bind it before warmup so night/day switches never compile another shader.
  world.lighting.apply(stage.scene);
  prepareWorldDepth(stage);
  // The web is normally hidden, so include it in warmup explicitly; otherwise
  // its shader would compile on the first zip.
  player.web.position.set(0, -30, 0); player.web.visible = true;
  atmosphere.warmup(true);
  weatherFx.warmup(true);
  pool.warmup(true);
  extras.warmup?.(true);
  const cameraMask = stage.camera.layers.mask;
  stage.camera.layers.enable(1);
  if (aerial) { await stage.renderer.compileAsync(aerial.scene, aerial.camera); aerial.render(); }
  // A full cloud deck turns the sun, and its shadow lookups, off. Compile
  // both cases, then draw once with the sun to bake its shadow map, so no
  // change of weather ever compiles a shader.
  stage.settle();
  const sunOn = stage.sun.visible;
  stage.sun.visible = false;
  await stage.renderer.compileAsync(stage.scene, stage.camera);
  stage.sun.visible = true;
  await stage.renderer.compileAsync(stage.scene, stage.camera);
  stage.camera.layers.mask = cameraMask;
  rig.update(1 / 60, player);
  stage.render();
  stage.sun.visible = sunOn;
  player.web.visible = false;
  atmosphere.warmup(false);
  weatherFx.warmup(false);
  pool.warmup(false);
  extras.warmup?.(false);
  progress(1);
  await nextFrame();
  // Outside the portal, facing away from it, the light at rest behind.
  function settlePortalArrival() {
    const f = portal?.front;
    if (f) {
      portal.reset();
      player.teleport(f.x, f.z, { look: [f.x + Math.sin(f.heading) * 6, f.z + Math.cos(f.heading) * 6] });
      // A side view keeps the portal out of the arrival camera's way.
      rig.set(f.heading + Math.PI * .52, .38, stage.camera.aspect < .8 ? 8.5 : 8);
    }
    rig.recenter(player);
  }
  // Every visit opens on the whole island; any key, click or drag cuts it
  // short. Reduced motion goes straight in. Through another world's portal,
  // the player stands in this portal's light and walks out once the world
  // shows; Back or Forward to here, or a world without one, settles outside it
  // (or at spawn).
  const walkOut = arrivedBy === 'door' && !reducedMotion ? portal?.arrive(player) : null;
  if (walkOut) {
    // Seen from the front, coming out of the light.
    rig.set(portal.front.heading + 0.45, 0.2, stage.camera.aspect < .8 ? 8 : 7);
    rig.recenter(player);
    stage.render();
  } else if (arrivedBy) {
    settlePortalArrival();
    stage.render();
  } else if (!reducedMotion) rig.startIntro(player);
  finishLoading();
  walkOut?.();

  addEventListener('pageshow', event => {
    if (!event.persisted) return;
    settlePortalArrival();
  });

  let last = performance.now();
  // ---------- Budget ----------
  // What the last frame cost, against the budget in AGENTS.md. ?debug shows
  // it in the corner (red when over); __home.stats() returns it.
  const BUDGET = { calls: 60, triangles: 200000, frameMs: 1000 / 30 };
  const frameTimes = new Float32Array(60);
  let frameIndex = 0;
  function stats() {
    const info = stage.renderer.info, frames = [...frameTimes].filter(Boolean);
    const frameMs = frames.length ? frames.reduce((a, b) => a + b, 0) / frames.length : 0;
    return { calls: info.render.calls, triangles: info.render.triangles, textures: info.memory.textures, geometries: info.memory.geometries,
      programs: info.programs?.length ?? 0, lights: world.lights.length, pixelRatio: +stage.renderer.getPixelRatio().toFixed(2), frameMs: +frameMs.toFixed(1), budget: BUDGET };
  }
  const debugEl = new URLSearchParams(location.search).has('debug') ? document.body.appendChild(Object.assign(document.createElement('pre'), { id: 'debugStats' })) : null;
  let debugClock = 0;
  const weatherFocus = new THREE.Vector3();
  document.addEventListener('visibilitychange', () => {
    last = performance.now();
  });
  let mapClock = 0, promptClock = 0, hoverClock = 0;
  let hudShown = false;
  let wasPaused = false;
  // Lying still on the pool's floor, looking up, the HUD fades away until the
  // next touch, key or mouse movement.
  let quiet = false, lastInput = performance.now(), underwater = null;
  const stir = () => { lastInput = performance.now(); if (quiet) { quiet = false; document.body.classList.remove('quiet'); } };
  for (const type of ['pointermove', 'pointerdown', 'keydown', 'wheel']) addEventListener(type, stir, { passive: true });

  function loop(now) {
    if (bootFailed) return;
    requestAnimationFrame(loop);
    if (document.hidden) return;
    const browsing = panel.open && pageKeepsScene;
    // Dock cards hold the camera still. Reuse the rendered backdrop while
    // reading, and render another frame if the viewport was resized.
    if (browsing && backdropReady) { last = now; return; }
    const elapsed = Math.max(0, now - last) / 1000;
    const paused = minimap.isBigOpen() || panel.open || weatherMenuOpen() || isTravelling() || !!extras.locked;
    if (paused && !wasPaused) { player.cancel(); input.clear(); }
    wasPaused = paused;
    last = now;
    const minute = Math.floor(Date.now() / 60000);
    if (minute !== timeMinute) { timeMinute = minute; if (timeMode === 'auto') applyWeather(); if (phone.up) phone.tick(); }
    const dt = Math.min(elapsed, 0.05);

    const move = paused || rig.introActive || portal?.busy ? { x: 0, z: 0, run: false, up: false, down: false } : input.read();
    const fp = rig.firstPerson && !rig.introActive;
    // Browsing from the Dock holds the scene exactly where it was opened,
    // including an activity in progress, until the page is dismissed.
    if (!browsing) {
      if (!extras.locked) player.update(dt, move, rig.yaw, fp);
      extras.update?.(dt, elapsed, now);
      portal?.update(dt, player);
      rig.update(rig.introActive ? elapsed : dt, player);
    }
    const airborne = extras.activities?.current === 'airplane' && !extras.activities.flight.parked;
    stage.setClearance(rig.introActive ? stage.camera.position.distanceTo(player.pos) : 0,
      airborne ? stage.camera.position.y : 0);
    for (const pet of pets) pet.update(dt, stage.camera, player);
    aerial?.update(elapsed, stage.camera, screen);
    atmosphere.update(elapsed, now);
    weatherFx.update(elapsed, stage.camera, weatherFocus.set(player.pos.x, player.y + 1, player.pos.z));
    const weatherNow = weatherFx.state, cam = stage.camera.position;
    const oceanView = L.SEA_LEVEL !== undefined && sea && cam.y < sea.water;
    const cameraInSea = oceanView ? !world.ground.isDry(cam.x, cam.y, cam.z)
      : player.oceanSwimming && cam.y < sea.water;
    const oceanFog = cameraInSea ? seaFog : null;
    pool.update(elapsed, stage.camera, player, weatherNow, oceanFog);
    if (!POOL && sea) stage.setSubmerged(oceanView ? seaFog : oceanFog);
    if (L.SEA_LEVEL !== undefined) {
      stage.sky.visible = !oceanView;
      stage.scene.background = oceanView ? seaFog.color : null;
    }
    // Behind the blurred edges use the fog of the water the camera is in.
    const waterColor = pool.submerged ? pool.fogColor : oceanFog?.color ?? null;
    if (waterColor !== underwater) {
      underwater = waterColor;
      document.body.classList.toggle('underwater', !!underwater);
      document.body.style.background = `#${(underwater ?? stage.fogTarget).getHexString()}`;
    }
    sound.ambience(weatherNow.rain, !!underwater, inHouse(cam.x, cam.z) && cam.y < HOUSE.height);
    stage.update(elapsed);
    // Looking up through their own eyes from the pool's floor, as in first
    // person, their body is out of the way.
    avatar.root.visible = !fp && rig.gazeAmount < 0.7;
    avatar.blob.visible = !fp && !player.swimming && !extras.locked;
    crosshair.hidden = !fp;
    viewButton.setAttribute('aria-pressed', String(fp));
    syncFlyButton();
    syncSwimControls();
    const atOffshoreTurbine = player.island === world.offshore?.ladder?.site;
    flightPad?.show((player.flying && !player.piloting || player.oceanSwimming || atOffshoreTurbine) &&
      !paused && !rig.introActive && !phone.up, player.oceanSwimming);

    // A page closes itself once the player walks away from where it belongs.
    if (openStation && openStation !== 'portal' && !pageKeepsScene) {
      const st = STATIONS.find(st => st.id === openStation);
      if (st && targetDistance(st) > 3.5) closePage();
    }
    promptClock += elapsed;
    if (promptClock >= 0.1) { promptClock = 0; updatePrompt(); }

    if (!rig.introActive && !hudShown) { hudShown = true; $('#hud').hidden = false; }
    const still = player.gazing && rig.gazeAmount >= 1 && !paused && !phone.up;
    if (still && !quiet && now - lastInput > 2500) { quiet = true; document.body.classList.add('quiet'); }
    else if (!still && quiet) { quiet = false; document.body.classList.remove('quiet'); }
    mapClock += elapsed;
    if (hudShown && mapClock >= 0.1) { mapClock = 0; minimap.draw(); }
    hoverClock += elapsed;
    if (hoverClock >= 0.1) {
      hoverClock = 0;
      if (fp) hover(innerWidth / 2, innerHeight / 2);
      else if (mouse.x >= 0) hover(mouse.x, mouse.y);
    }
    stage.render();
    backdropReady = browsing;
    frameTimes[frameIndex = (frameIndex + 1) % frameTimes.length] = elapsed * 1000;
    if (debugEl && (debugClock += elapsed) > 0.5) {
      debugClock = 0;
      const st = stats(), over = (v, max) => (v > max ? ' over' : '');
      debugEl.innerHTML = `<b class="${over(st.calls, BUDGET.calls)}">${st.calls} calls</b> · <b class="${over(st.triangles, BUDGET.triangles)}">${Math.round(st.triangles / 1000)}k tris</b> · <b class="${over(st.frameMs, BUDGET.frameMs)}">${st.frameMs} ms</b> · ${st.programs} programs · DPR ${st.pixelRatio}`;
    }

    // Keep the chosen resolution stable. Frame spikes must not progressively
    // downsample the world and leave the rest of the visit permanently blurry.

  }
  requestAnimationFrame(loop);

  addEventListener('resize', () => { backdropReady = false; stage.resize(); });
  // Handy when poking at it from the console.
  window.__home = {
    stage, world, player, avatar, rig, nav, sound, pets, cat, dog, extras, portal, worn, atmosphere, weatherFx, pool, weather, config, stats, setWeatherMode, getWeatherMode: () => weatherMode, setTimeMode, getTimeMode: () => timeMode, navigate, openPage, openPortal, go, setMood,
    teleport(x, z) { player.teleport(x, z); rig.recenter(player); },
    project(x, y, z) {
      const v = new THREE.Vector3(x, y, z).project(stage.camera);
      return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight };
    },
    hotspot(id) { const h = world.hotspots.find(h => h.id === id); const c = h.box.getCenter(new THREE.Vector3()); return [c.x, c.y, c.z]; },
    activate,
  };
  weather.start();
  bootPhase = 'ready';
}
