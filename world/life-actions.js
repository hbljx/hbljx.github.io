// Small activity state machines. Time comes from the world's update loop,
// so leaving an activity never leaves a timer or an audio loop behind.
export function createLifeActions(sound, changed) {
  const cooking = { phase: 'prep', chops: 0, stirs: 0, elapsed: 0, cooldown: 0, dishes: 0 };
  const treadmill = { paused: false, speed: 1, elapsed: 0, distance: 0, stride: 0 };
  const workout = { elapsed: 0, reps: 0 };
  let current = null;
  const change = () => changed?.();
  function start(id) {
    current = id;
    if (id === 'cooking') { cooking.phase = 'prep'; cooking.chops = cooking.stirs = cooking.elapsed = cooking.cooldown = 0; }
    if (id === 'treadmill') { treadmill.paused = false; treadmill.elapsed = treadmill.distance = treadmill.stride = 0; }
    if (id.startsWith('gym-')) { workout.elapsed = workout.reps = 0; }
  }
  function primary() {
    if (current === 'cooking') {
      const c = cooking;
      if (c.cooldown > 0) return true;
      c.cooldown = .35;
      if (c.phase === 'prep') {
        c.chops++; sound.effect('chop');
        if (c.chops >= 3) { c.phase = 'cooking'; c.elapsed = 0; }
      } else if (c.phase === 'cooking') { c.stirs++; sound.effect('stir'); }
      else { start('cooking'); sound.effect('start'); }
      change(); return true;
    }
    if (current === 'treadmill') { treadmill.paused = !treadmill.paused; sound.effect(treadmill.paused ? 'stop' : 'start'); change(); return true; }
    return false;
  }
  function secondary() {
    if (current !== 'treadmill') return false;
    treadmill.speed = treadmill.speed < .9 ? 1 : treadmill.speed < 1.2 ? 1.3 : .75;
    sound.effect('click'); change(); return true;
  }
  function update(dt) {
    if (current === 'cooking') {
      const c = cooking; c.cooldown = Math.max(0, c.cooldown - dt);
      if (c.phase === 'cooking') {
        c.elapsed += dt; sound.loop('sizzle', .65);
        if (c.elapsed >= 6 && c.stirs >= 3) { c.phase = 'ready'; c.dishes++; sound.loop(null); sound.effect('ready'); change(); }
      }
    } else if (current?.startsWith('gym-')) {
      workout.elapsed += dt;
      const reps = Math.floor(workout.elapsed / 1.5);
      if (reps !== workout.reps) { workout.reps = reps; change(); }
    } else if (current === 'treadmill') {
      const t = treadmill;
      sound.loop(t.paused ? null : 'treadmill', t.speed / 1.3);
      if (!t.paused) {
        t.elapsed += dt; t.distance += 6 / 3.6 * t.speed * dt; t.stride += dt * t.speed;
        if (t.stride >= .32) { t.stride %= .32; sound.effect('run', .55); }
      }
    }
  }
  return { cooking, treadmill, workout, start, primary, secondary, update, stop() { current = null; sound.loop(null); } };
}
