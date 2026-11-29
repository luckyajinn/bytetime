// PC ambience, made with Web Audio: a soft fan hum and hard drive seek clicks. The
// busier the machine (higher output), the faster the fan spins and the more the drive
// clicks. All sound is generated here; there are no audio files.

function noiseBuffer(ctx, seconds, brown) {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    const white = Math.random() * 2 - 1;
    if (brown) {
      last = (last + 0.02 * white) / 1.02;
      d[i] = last * 3.5;
    } else d[i] = white;
  }
  return buf;
}

export function createAmbience(ctx, destination) {
  const out = ctx.createGain();
  out.gain.value = 0;
  out.connect(destination);

  // Fan: looped brown noise through a low-pass filter, with a slow wobble, plus a faint hum.
  const fanSrc = ctx.createBufferSource();
  fanSrc.buffer = noiseBuffer(ctx, 4, true);
  fanSrc.loop = true;
  const fanFilter = ctx.createBiquadFilter();
  fanFilter.type = 'lowpass';
  fanFilter.frequency.value = 350;
  fanFilter.Q.value = 0.7;
  const fanGain = ctx.createGain();
  fanGain.gain.value = 0.35;
  const wobble = ctx.createOscillator();
  wobble.frequency.value = 0.17;
  const wobbleDepth = ctx.createGain();
  wobbleDepth.gain.value = 40;
  wobble.connect(wobbleDepth).connect(fanFilter.frequency);
  fanSrc.connect(fanFilter).connect(fanGain).connect(out);
  const hum = ctx.createOscillator();
  hum.type = 'sine';
  hum.frequency.value = 58;
  const humGain = ctx.createGain();
  humGain.gain.value = 0.025;
  hum.connect(humGain).connect(out);

  // Drive clicks: short band-passed noise bursts, sometimes in quick "seek" runs.
  const clickBuf = noiseBuffer(ctx, 0.03, false);
  const clickFilter = ctx.createBiquadFilter();
  clickFilter.type = 'bandpass';
  clickFilter.frequency.value = 2600;
  clickFilter.Q.value = 1.4;
  const clickGain = ctx.createGain();
  clickGain.gain.value = 0.5;
  clickFilter.connect(clickGain).connect(out);

  let intensity = 0.1;
  let running = false;
  let started = false;
  let timer = null;

  function click(at, level) {
    const src = ctx.createBufferSource();
    src.buffer = clickBuf;
    const g = ctx.createGain();
    g.gain.setValueAtTime(level, at);
    g.gain.exponentialRampToValueAtTime(0.001, at + 0.012 + Math.random() * 0.01);
    src.connect(g).connect(clickFilter);
    src.start(at);
    src.stop(at + 0.03);
    src.onended = () => g.disconnect();
  }

  // Clicks per second grow with intensity: from about one every 4 s to about 3 per second.
  function scheduleClicks() {
    if (!running) return;
    const rate = 0.25 + intensity * 2.75;
    const gap = (-Math.log(1 - Math.random()) / rate) * 1000;
    timer = setTimeout(() => {
      if (!running) return;
      const t = ctx.currentTime + 0.02;
      const seek = Math.random() < 0.25 + intensity * 0.3;
      const n = seek ? 3 + Math.floor(Math.random() * 6) : 1;
      for (let i = 0; i < n; i++) click(t + i * (0.018 + Math.random() * 0.03), 0.18 + Math.random() * 0.25);
      scheduleClicks();
    }, Math.min(8000, gap));
  }

  function applyIntensity() {
    const t = ctx.currentTime;
    fanFilter.frequency.setTargetAtTime(260 + intensity * 900, t, 1.5);
    fanGain.gain.setTargetAtTime(0.25 + intensity * 0.35, t, 1.5);
    hum.frequency.setTargetAtTime(52 + intensity * 30, t, 2);
  }

  return {
    start() {
      if (running) return;
      running = true;
      if (!started) {
        fanSrc.start();
        hum.start();
        wobble.start();
        started = true;
      }
      applyIntensity();
      out.gain.setTargetAtTime(1, ctx.currentTime, 0.6);
      scheduleClicks();
    },
    stop() {
      running = false;
      clearTimeout(timer);
      out.gain.setTargetAtTime(0, ctx.currentTime, 0.3);
    },
    // 0 = idle machine, 1 = flat out.
    setIntensity(x) {
      intensity = Math.max(0, Math.min(1, x));
      if (running) applyIntensity();
    },
    get running() {
      return running;
    },
    get intensity() {
      return intensity;
    },
    dispose() {
      this.stop();
      try {
        fanSrc.stop();
        hum.stop();
        wobble.stop();
      } catch {
        // already stopped
      }
      out.disconnect();
    },
  };
}

// Maps Bytes per second to an intensity: idle at 0 B/s, about half at 1 MB/s, full past 1 PB/s.
export function intensityForRate(rate) {
  if (!(rate > 0)) return 0.05;
  return Math.max(0.05, Math.min(1, Math.log10(rate + 1) / 15));
}
