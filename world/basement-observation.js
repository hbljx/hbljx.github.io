import * as THREE from 'three';
import { BASEMENT } from './layout.js';

const station = { x: 2, z: BASEMENT.z0 + 2.55 };
const storageKey = 'li-basement-field-guide';
const targets = [
  {
    kind: 'fish-school', label: '鱼群', title: '珊瑚礁鱼群',
    detail: '成群游动有助于小鱼躲避捕食者。留意它们在珊瑚上方一起转向的瞬间。',
    eyeX: 2,
  },
  {
    kind: 'turtle', label: '海龟', title: '北礁海龟',
    detail: '海龟用前肢划水，也会浮到水面呼吸。它常从北侧珊瑚礁的东边游过。',
    eyeX: 15.1,
  },
];

export function addBasementObservation(B, room, barriers, lighting) {
  const { x, z } = station;
  const y = room.y;
  const frame = { tex: 'black_metal', tint: 0x385860 };
  const edge = { tex: 'paint', tint: 0x729791 };
  const wood = { tex: 'maple', tint: 0xd2bf9e };
  const lens = { tex: 'paint', tint: 0xa0e7d3, emissive: .55 };

  B.box(x, y, z, 2.4, .13, 1.05, frame);
  B.box(x, y + .13, z, 1.92, .74, .56, frame);
  B.box(x, y + .87, z, 2.62, .15, .98, wood);
  B.box(x, y + .47, z + .286, 1.66, .25, .028, edge);
  B.box(x, y + .89, z + .5, 1.9, .058, .028, edge);

  // Two open, nested frames keep the reef visible through the finder.
  for (const [depth, width, height] of [[-.25, .92, .69], [.10, .70, .54]]) {
    const center = y + 1.41;
    for (const side of [-1, 1]) {
      B.box(x + side * width / 2, center - height / 2, z + depth, .087, height, .12, frame);
      B.box(x, center + side * height / 2 - .044, z + depth, width, .087, .12, frame);
    }
  }
  for (const side of [-1, 1]) {
    B.box(x + side * .33, y + 1.12, z - .05, .1, .085, .48, frame);
    B.box(x + side * .29, y + 1.63, z + .17, .077, .036, .018, lens);
    B.box(x + side * .96, y + 1.02, z + .18, .18, .025, .18, lens);
  }
  barriers.push({ x0: x - 1.32, x1: x + 1.32, z0: z - .53, z1: z + .53, y0: y, y1: y + 1.76 });
  lighting.push({ id: 'basement-observation', position: [x, y + 3.8, z + 1], power: .75, radius: 6, direction: [0, -1, 0] });
}

function loadRecords() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    return new Set(targets.filter(({ kind }) => Array.isArray(saved) && saved.includes(kind)).map(({ kind }) => kind));
  } catch {
    return new Set();
  }
}

export function createBasementObservation({ player, rig, stage, world, sound }, available) {
  const records = loadRecords();
  const { basementGroup } = world.oceanLife;
  const subjects = targets.map(target => ({
    ...target,
    animal: basementGroup.children.find(({ userData }) =>
      userData.kind === target.kind && userData.z < BASEMENT.z0),
  }));
  const hud = document.createElement('section');
  hud.id = 'basement-observation';
  hud.hidden = true;
  hud.setAttribute('aria-label', '北窗观测站');
  hud.innerHTML = `
    <button id="basement-observe" type="button" aria-controls="basement-field-guide" aria-expanded="false">北窗观测 <kbd aria-hidden="true">E</kbd></button>
    <div class="basement-sight" aria-hidden="true" hidden></div>
    <div id="basement-field-guide" role="region" aria-labelledby="basement-observation-title" hidden>
      <header><strong id="basement-observation-title">海洋图鉴</strong><button id="basement-observation-close" type="button" aria-label="退出观测">×</button></header>
      <div class="basement-species" role="group" aria-label="选择观测方向">
        ${subjects.map(({ kind, label }) => `<button type="button" data-observe="${kind}" aria-pressed="false">${label}</button>`).join('')}
      </div>
      <p id="basement-observation-result" aria-live="polite" aria-atomic="true"><strong></strong><span></span></p>
    </div>`;
  document.body.append(hud);
  const opener = hud.querySelector('#basement-observe');
  const panel = hud.querySelector('#basement-field-guide');
  const result = hud.querySelector('#basement-observation-result');
  const resultName = result.querySelector('strong'), resultDetail = result.querySelector('span');
  const sight = hud.querySelector('.basement-sight');
  const closeButton = hud.querySelector('#basement-observation-close');
  const buttons = [...hud.querySelectorAll('[data-observe]')];
  const projected = new THREE.Vector3();
  let target = null, elapsed = 0, inSight = 0;

  function nearStation() {
    return available() && player.mode === 'ground' && !rig.introActive &&
      Math.abs(player.y - BASEMENT.y) < .6 &&
      Math.hypot(player.pos.x - station.x, player.pos.z - station.z) < 2.9 &&
      !document.body.classList.contains('phone-on') &&
      !document.querySelector('dialog[open], #weatherMenu:not([hidden])');
  }

  function showRecord() {
    const recorded = records.has(target.kind);
    result.dataset.observationRecord = recorded ? target.kind : '';
    resultName.textContent = recorded ? target.title : '等待生物入镜';
    resultDetail.textContent = recorded ? target.detail : '生物进入取景框后会自动记入图鉴。';
    for (const button of buttons) {
      const kind = button.dataset.observe;
      button.setAttribute('aria-pressed', String(kind === target.kind));
      button.classList.toggle('recorded', records.has(kind));
      button.setAttribute('aria-label', records.has(kind) ? `${button.textContent}，已记录` : button.textContent);
    }
  }

  function watch(subject) {
    if (!subject.animal) return;
    target = subject;
    elapsed = inSight = 0;
    const { x, y, z } = subject.animal.position;
    rig.showcase([subject.eyeX, BASEMENT.y + 2.4, BASEMENT.z0 + .82], [x, y, z], { interactive: true });
    showRecord();
  }

  function open() {
    if (target || !nearStation() || !subjects[0].animal) return false;
    watch(subjects[0]);
    hud.hidden = false;
    opener.setAttribute('aria-expanded', 'true');
    opener.hidden = true;
    panel.hidden = sight.hidden = false;
    document.body.classList.add('basement-observing');
    sound.effect('click');
    buttons[0].focus({ preventScroll: true });
    return true;
  }

  function close() {
    if (!target) return false;
    const focusWasInPanel = panel.contains(document.activeElement);
    target = null;
    rig.skipIntro();
    document.body.classList.remove('basement-observing');
    panel.hidden = sight.hidden = true;
    opener.setAttribute('aria-expanded', 'false');
    opener.hidden = false;
    hud.hidden = !nearStation();
    if (!hud.hidden && focusWasInPanel) opener.focus({ preventScroll: true });
    return true;
  }

  opener.addEventListener('click', open);
  closeButton.addEventListener('click', close);
  for (const [index, button] of buttons.entries()) {
    button.disabled = !subjects[index].animal;
    button.addEventListener('click', () => {
      if (target) {
        sound.effect('click');
        watch(subjects[index]);
      }
    });
  }

  return {
    get active() { return target !== null; },
    close,
    keyDown(event) {
      const key = event.key.toLowerCase();
      if (target && (key === 'e' || key === 'escape')) {
        if (!event.repeat) close();
        return true;
      }
      if (key !== 'e') return false;
      return event.repeat ? nearStation() : open();
    },
    update(dt) {
      const hidden = !nearStation();
      if (target && hidden) close();
      if (hud.hidden !== hidden) hud.hidden = hidden;
      if (!target || records.has(target.kind)) return;
      elapsed += dt;
      if (elapsed < .35 || !basementGroup.visible || !target.animal.visible) return;
      projected.copy(target.animal.position).project(stage.camera);
      const framed = Math.abs(projected.x) < .68 && Math.abs(projected.y) < .44 && Math.abs(projected.z) < 1;
      inSight = framed ? inSight + 1 : 0;
      if (inSight < 2) return;
      records.add(target.kind);
      try { localStorage.setItem(storageKey, JSON.stringify([...records])); } catch {}
      showRecord();
    },
  };
}
