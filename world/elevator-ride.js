const DOOR_SECONDS = .38, BOARD_SECONDS = .98;
const turnEast = Math.PI / 2, turnWest = -Math.PI / 2;
const smooth = value => value * value * (3 - 2 * value);
const mix = (a, b, t) => a + (b - a) * t;
const travelSeconds = (from, to) => .65 + Math.abs(to - from) * .16;
const floorBadge = id => id === 'B1' ? id : id + 'F';

export function createElevatorRide({ player, avatar, rig, sound }, elevator, available) {
  const { stops, exteriorLanding, cabX, cabZ } = elevator;
  const floors = new Map(stops.map(stop => [stop.id, stop]));
  const hud = document.createElement('section');
  hud.id = 'house-elevator';
  hud.hidden = true;
  hud.setAttribute('aria-label', '观景电梯');
  hud.innerHTML = `
    <button id="house-elevator-call" type="button" aria-controls="house-elevator-floors" aria-expanded="false">
      <span>观景电梯</span><kbd aria-hidden="true">E</kbd>
    </button>
    <div id="house-elevator-floors" role="group" aria-labelledby="house-elevator-title" hidden>
      <div class="activity-heading"><strong id="house-elevator-title">选择楼层</strong><button type="button" class="elevator-close" aria-label="关闭楼层选择">×</button></div>
      <div class="elevator-floor-grid">
        ${stops.slice().reverse().map(stop => `<button type="button" data-elevator-floor="${stop.id}">
          <strong>${floorBadge(stop.id)}</strong><span>${stop.label}</span>
        </button>`).join('')}
      </div>
      <p class="activity-status" role="status"></p>
    </div>`;
  document.body.append(hud);
  const call = hud.querySelector('#house-elevator-call'), panel = hud.querySelector('#house-elevator-floors');
  const closeButton = panel.querySelector('.elevator-close'), message = panel.querySelector('[role="status"]');
  const buttons = [...panel.querySelectorAll('[data-elevator-floor]')];
  let floor = floors.get('1'), height = floor.y, door = 0, doorExterior = false, near = null, picker = null, ride = null;
  let priorVisibility, priorNear, priorPhase;
  const outside = () => player.pos.x > cabX;

  function eligibleStop() {
    if (!available() || player.mode !== 'ground' || rig.introActive ||
        document.body.classList.contains('phone-on') ||
        document.querySelector('dialog[open], #weatherMenu:not([hidden])')) return null;
    return stops.find(stop => {
      if (Math.abs(player.y - stop.y) >= .65) return false;
      if (outside() && stop.id !== '1') return false;
      const landing = outside() ? exteriorLanding : stop.landing;
      return Math.hypot(player.pos.x - landing.x, player.pos.z - cabZ) < 2.1;
    }) || null;
  }

  function sync() {
    const visible = !!(near || ride);
    if (visible !== priorVisibility) { hud.hidden = !visible; priorVisibility = visible; }
    const phase = ride?.step ?? picker?.id;
    if (phase === priorPhase && near === priorNear) return;
    priorPhase = phase;
    priorNear = near;
    document.body.classList.toggle('elevator-riding', !!ride);
    panel.hidden = !picker && !ride;
    call.hidden = !!ride;
    call.setAttribute('aria-expanded', String(!panel.hidden));
    closeButton.disabled = !!ride;
    for (const button of buttons) {
      const id = button.dataset.elevatorFloor;
      button.disabled = !!ride || id === picker?.id && !outside();
      button.classList.toggle('elevator-selected', id === ride?.to.id || id === picker?.id);
    }
    if (ride) {
      const label = ride.to.label;
      message.textContent = ({
        call: '轿厢正在到达本层',
        opening: '轿门正在开启',
        aligning: '正在走进电梯',
        boarding: '正在走进电梯',
        closing: '轿门正在关闭',
        moving: `正在前往${label}`,
        arriving: `已到达${label}`,
        exiting: `已到达${label}`,
      })[ride.step];
    } else message.textContent = picker ? `当前楼层 · ${picker.label}` : '';
  }

  function open() {
    if (ride) return false;
    near = eligibleStop();
    if (!near) return false;
    picker = near;
    sync();
    return true;
  }

  function close() {
    if (!picker || ride) return false;
    picker = null;
    sync();
    return true;
  }

  function phase(step, duration) {
    ride.step = step;
    ride.duration = duration;
    ride.elapsed = 0;
  }

  function select(id) {
    const to = floors.get(id);
    if (!to || ride || !picker || picker !== eligibleStop() || to === picker && !outside()) return false;
    const from = picker;
    picker = null;
    player.cancel();
    const fromExterior = outside();
    ride = {
      from, to, previousHeight: height, previousDoor: door, fromExterior,
      startX: player.pos.x, startZ: player.pos.z, landing: fromExterior ? exteriorLanding : from.landing,
    };
    // A second call can come in while the previous landing doors are closing.
    if (floor === from && (door === 0 || doorExterior === fromExterior)) {
      doorExterior = fromExterior;
      phase('opening', DOOR_SECONDS);
    } else phase('call', door * DOOR_SECONDS + travelSeconds(height, from.y));
    sound.effect('click');
    sync();
    return true;
  }

  function pose(dt, direction, walking) {
    avatar.root.position.set(player.pos.x, player.y, player.pos.z);
    avatar.root.rotation.set(0, direction, 0);
    avatar.update(dt, { speed: walking ? 2.6 : 0, fly: -1 });
  }

  function advance(progress, dt) {
    const { from, to, landing, fromExterior } = ride;
    const boardingDirection = fromExterior ? turnWest : turnEast;
    switch (ride.step) {
      case 'call': {
        const closeTime = ride.previousDoor * DOOR_SECONDS;
        door = Math.max(0, ride.previousDoor - ride.elapsed / DOOR_SECONDS);
        height = mix(ride.previousHeight, from.y, smooth(Math.max(0, (ride.elapsed - closeTime) / (ride.duration - closeTime))));
        if (progress === 1) { floor = from; doorExterior = fromExterior; ride.previousDoor = 0; phase('opening', DOOR_SECONDS); }
        break;
      }
      case 'opening':
        door = mix(ride.previousDoor, 1, progress);
        if (progress === 1) phase('aligning', .18 + Math.hypot(ride.startX - landing.x, ride.startZ - cabZ) / 2.6);
        break;
      case 'aligning': {
        const x = mix(ride.startX, landing.x, progress), z = mix(ride.startZ, cabZ, progress);
        const clear = player.moveAnchor(x, from.y, z, boardingDirection);
        pose(dt, boardingDirection, true);
        if (progress === 1 && clear) phase('boarding', BOARD_SECONDS);
        break;
      }
      case 'boarding': {
        const clear = player.moveAnchor(mix(landing.x, cabX, progress), height, cabZ, boardingDirection);
        pose(dt, boardingDirection, true);
        if (progress === 1 && clear) phase('closing', DOOR_SECONDS);
        break;
      }
      case 'closing':
        door = 1 - progress;
        pose(dt, boardingDirection, false);
        if (progress === 1) phase('moving', travelSeconds(from.y, to.y));
        break;
      case 'moving':
        height = mix(from.y, to.y, progress);
        player.anchor(cabX, height, cabZ, boardingDirection);
        pose(dt, boardingDirection, false);
        if (progress === 1) { floor = to; doorExterior = false; sound.effect('start'); phase('arriving', DOOR_SECONDS); }
        break;
      case 'arriving': {
        const heading = mix(boardingDirection, turnWest, progress);
        door = progress;
        player.anchor(cabX, height, cabZ, heading);
        pose(dt, heading, false);
        if (progress === 1) phase('exiting', BOARD_SECONDS);
        break;
      }
      case 'exiting': {
        const clear = player.moveAnchor(mix(cabX, to.landing.x, progress), height, cabZ, turnWest);
        pose(dt, turnWest, true);
        if (progress === 1 && clear && player.restore(to.landing.x, to.y, cabZ, turnWest) &&
            Math.abs(player.y - to.y) < .65) ride = null;
        break;
      }
    }
  }

  function update(dt) {
    if (ride) {
      ride.elapsed = Math.min(ride.duration, ride.elapsed + dt);
      advance(smooth(ride.elapsed / ride.duration), dt);
    } else {
      door = Math.max(0, door - dt / DOOR_SECONDS);
      near = eligibleStop();
      if (picker !== near) picker = null;
    }
    elevator.position(height, door, floor.id, doorExterior);
    sync();
  }

  function keyDown(event) {
    const key = event.key.toLowerCase();
    if (ride) return key !== 'escape';
    if (picker) {
      if (key === 'escape') return close();
      if (key === 'b' || /^[1-3]$/.test(key)) {
        if (!event.repeat) select(key === 'b' ? 'B1' : key);
        return true;
      }
    }
    if (!['e', 'f'].includes(key)) return false;
    if (event.repeat) return !!near;
    return picker ? close() : open();
  }

  call.addEventListener('click', () => picker ? close() : open());
  closeButton.addEventListener('click', close);
  for (const button of buttons) button.addEventListener('click', () => select(button.dataset.elevatorFloor));
  return {
    player, open, close, select, update, keyDown,
    get locked() { return !!ride; },
    status: () => ({
      floor: floor.id, target: ride?.to.id ?? null, phase: ride?.step ?? 'idle',
      rider: !!ride && ['closing', 'moving', 'arriving', 'exiting'].includes(ride.step),
      door, height,
    }),
  };
}
