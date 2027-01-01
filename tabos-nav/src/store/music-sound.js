// A media element can only be captured by Web Audio once. Never capture remote
// streams, which would become silent without CORS permission from the provider.
const chains = new WeakMap();
const pending = new WeakMap();
let context;

export function canEqualize(url) {
  if (!url || location.origin === 'null') return false;
  const source = new URL(url, location.href);
  return source.origin === location.origin && ['blob:', 'http:', 'https:'].includes(source.protocol);
}

export function hasEqualizer(audio) {
  return chains.has(audio);
}

function createChain(audio) {
  function filter(type, frequency) {
    const band = context.createBiquadFilter();
    band.type = type;
    band.frequency.value = frequency;
    return band;
  }
  const low = filter('lowshelf', 180);
  const warmth = filter('peaking', 400);
  const mid = filter('peaking', 1200);
  const presence = filter('peaking', 3300);
  const high = filter('highshelf', 4800);
  const input = context.createGain();
  input.connect(low).connect(warmth).connect(mid).connect(presence).connect(high).connect(context.destination);
  const source = context.createMediaElementSource(audio);
  source.connect(input);
  const chain = { source, input, low, warmth, mid, presence, high };
  chains.set(audio, chain);
  return chain;
}

export async function applyEqualizer(audio, eq) {
  pending.delete(audio);
  if (!audio || !canEqualize(audio.src) || (!eq.enabled && !chains.has(audio))) return;
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    context ||= new AudioContext();
    // Leave native playback untouched while waiting for a user gesture.
    if (context.state !== 'running') {
      const request = { url: audio.src };
      pending.set(audio, request);
      await context.resume();
      if (pending.get(audio) !== request) return;
      pending.delete(audio);
      if (context.state !== 'running' || audio.src !== request.url) return;
    }
    const chain = chains.get(audio) || createChain(audio);
    const now = context.currentTime;
    let headroom = 0;
    for (const name of ['low', 'warmth', 'mid', 'presence', 'high']) {
      const gain = eq.enabled ? Math.max(-12, Math.min(12, Number(eq[name]) || 0)) : 0;
      chain[name].gain.setTargetAtTime(gain, now, 0.015);
      headroom = Math.max(headroom, gain);
    }
    // Compensate for boosted bands and ramp changes to avoid audible clicks.
    chain.input.gain.setTargetAtTime(10 ** (-headroom / 20), now, 0.015);
  } catch {
    // AudioContext or media element capture may be unavailable in embedded views.
  }
}

// Only release a retired element. Use applyEqualizer with enabled=false to bypass.
export function releaseEqualizer(audio) {
  pending.delete(audio);
  const chain = chains.get(audio);
  if (!chain) return;
  for (const node of Object.values(chain)) node.disconnect();
  chains.delete(audio);
}
