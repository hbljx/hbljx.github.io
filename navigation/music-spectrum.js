import { createMiniSpectrum } from './music-mini-spectrum.js';

// Keep native media playback until the user interacts. The meter taps the
// same signal as the speakers, without changing playback gain or timing.
export function createMeter(audio, root) {
  const bars = [...root.querySelectorAll('.mc-track-meta .mc-spectrum i')];
  const miniSpectrum = createMiniSpectrum(root.querySelector('.mc-mini-spectrum'));
  let context, analyser, samples, unavailable = false;
  let lastFrame = 0;
  function connect() {
    if (analyser || unavailable || context.state !== 'running') return;
    try {
      const meter = context.createAnalyser();
      meter.fftSize = 1024;
      meter.smoothingTimeConstant = 0.72;
      samples = new Uint8Array(meter.frequencyBinCount);
      const source = context.createMediaElementSource(audio);
      source.connect(context.destination);
      source.connect(meter);
      analyser = meter;
    } catch {
      unavailable = true;
    }
  }
  function enable() {
    if (unavailable || !window.AudioContext || location.protocol === 'file:') return;
    try {
      context ||= new AudioContext();
      if (context.state === 'running') connect();
      else context.resume().then(connect).catch(() => {});
    } catch {
      unavailable = true;
    }
  }
  function draw(now, mini) {
    if (!analyser || now - lastFrame < (mini ? 32 : 60)) return;
    lastFrame = now;
    analyser.getByteFrequencyData(samples);
    if (mini) {
      miniSpectrum.draw(samples, audio.currentTime);
      return;
    }
    let from = 1;
    for (let i = 0; i < bars.length; i++) {
      const to = Math.round(Math.pow(1.62, i + 1));
      let peak = 0;
      for (; from < to; from++) peak = Math.max(peak, samples[from]);
      bars[i].style.height = `${Math.max(1, Math.round(peak / 32)) * 3}px`;
    }
  }
  return { enable, draw, setTrack: miniSpectrum.setTrack };
}
