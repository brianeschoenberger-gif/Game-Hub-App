// Original Web Audio soundscape. A single reusable noise buffer supplies the air,
// surf, distant traffic, tires and mechanical transients. No samples to fetch.
const clamp = n => Math.max(0, Math.min(1, n));
const setting = 'coastal-sound-v1';

export function createCoastalAudio({state, keys, isPaused = () => state.coursePaused}) {
  const Context = window.AudioContext || window.webkitAudioContext;
  let on = !!Context, blurred = false, failed = false;
  try { on = on && localStorage.getItem(setting) !== 'off'; } catch {}

  let ctx, master, noise, wind, ocean, road, skid, motor, engineGain, exhaust;
  let gear = 0, driving = !!state.driving, lastTime = -1, lastMode = '', lastAudible = false;
  let birdAt = 2, trafficAt = 1, hornAt = -1, impactAt = -1;
  const active = () => on && !failed && !document.hidden && !blurred &&
    (state.mode === 'play' || state.mode === 'results' ||
      ((state.mode === 'surf' || state.mode === 'sail' || state.mode === 'home') && !isPaused()));

  function volume(target, level = 0) {
    const node = ctx.createGain();
    node.gain.value = level;
    node.connect(target);
    return node;
  }

  function filteredNoise(hz, q, target, loop) {
    const source = ctx.createBufferSource(), filter = ctx.createBiquadFilter();
    source.buffer = noise;
    source.loop = loop;
    filter.type = 'bandpass';
    filter.frequency.value = hz;
    filter.Q.value = q;
    source.connect(filter).connect(target);
    return {source, filter};
  }

  function bed(hz, q) {
    const gain = volume(master);
    const {source, filter} = filteredNoise(hz, q, gain, true);
    source.start(0, Math.random() * noise.duration);
    return {level: gain.gain, hz: filter.frequency};
  }

  function build() {
    ctx = new Context();
    master = volume(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate * 5, ctx.sampleRate);
    const samples = noise.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    wind = bed(1050, 0.65);
    ocean = bed(315, 0.55);
    road = bed(570, 0.8);
    skid = bed(1550, 4.5);

    // A four-stroke six-cylinder fires three times per revolution. Accent those
    // pulses but leave a little uneven crankshaft rumble underneath.
    motor = ctx.createOscillator();
    const harmonics = Float32Array.of(0, .24, .15, 1, .19, .13, .62, .09, .18, .48, .09, .06, .25, .05, .04, .15);
    motor.setPeriodicWave(ctx.createPeriodicWave(new Float32Array(harmonics.length), harmonics));
    motor.frequency.value = 14;
    engineGain = volume(master);
    exhaust = ctx.createBiquadFilter();
    exhaust.type = 'lowpass';
    exhaust.frequency.value = 320;
    exhaust.Q.value = 0;
    motor.connect(exhaust).connect(engineGain);
    motor.start();
  }

  function ensureAudio() {
    if (!on || failed || !Context) return;
    try {
      if (!ctx) build();
      if (ctx.state === 'suspended' || ctx.state === 'interrupted') ctx.resume().catch(() => {});
      audioUpdate(true);
    } catch {
      failed = true;
      on = false;
      ctx?.close().catch(() => {});
    }
  }

  // All short sounds have a soft attack and stop themselves. No timer callbacks
  // are needed, even for a multi-note phrase or a passing car.
  function sound(from, to, duration, level, delay = 0, kind = 'sine', attack = .012, pan = 0) {
    if (!ctx || !active()) return;
    const start = ctx.currentTime + delay, end = start + duration;
    let output = master;
    if (pan && ctx.createStereoPanner) {
      output = ctx.createStereoPanner();
      output.pan.setValueAtTime(pan, start);
      if (kind === 'pass') output.pan.linearRampToValueAtTime(-pan, end);
      output.connect(master);
    }
    const amp = volume(output);
    amp.gain.setValueAtTime(0, start);
    amp.gain.linearRampToValueAtTime(level, start + Math.min(duration / 2, attack));
    amp.gain.exponentialRampToValueAtTime(.00001, end);
    let source, pitch;
    if (kind === 'noise' || kind === 'pass') {
      const burst = filteredNoise(from, kind === 'pass' ? .6 : 1.2, amp, false);
      source = burst.source;
      pitch = burst.filter.frequency;
    } else {
      source = ctx.createOscillator();
      source.type = kind;
      pitch = source.frequency;
      source.connect(amp);
    }
    pitch.setValueAtTime(from, start);
    if (from !== to) pitch.exponentialRampToValueAtTime(to, end);
    source.start(start);
    source.stop(end + .015);
  }

  function door(entering) {
    sound(1200, 410, .095, .09, 0, 'noise', .003);
    sound(140, 48, .22, .07, .056);
    sound(290, 90, .2, .21, .05, 'noise');
    if (entering) sound(53, 125, .42, .045, .13, 'triangle', .09);
  }

  function ambient(t, closeToRoad, speed) {
    if (t >= birdAt && speed < 7) {
      birdAt = t + 6 + Math.random() * 12;
      const hz = 1550 + Math.random() * 650, side = Math.random() * 1.6 - .8;
      const level = driving ? .003 : .006;
      sound(hz, hz * 1.4, .115, level, 0, 'sine', .042, side);
      sound(hz * 1.19, hz * .81, .19, level * .82, .14, 'sine', .07, side);
      if (Math.random() > .55) sound(hz, hz * .88, .13, level * .6, .37, 'sine', .03, side);
    }
    if (t >= trafficAt) {
      trafficAt = t + 3 + Math.random() * 5 + (1 - closeToRoad) * 6;
      const side = Math.random() > .5 ? .8 : -.8;
      sound(1000, 440, 3.6, .011 + .063 * closeToRoad, 0, 'pass', 1.42, side);
      sound(183, 107, 3.1, .003 + .013 * closeToRoad, .06, 'pass', 1.3, side);
    }
  }

  function audioUpdate(force = false) {
    if (!ctx || failed) return;
    const t = ctx.currentTime, mode = state.mode, audible = active();
    // The HUD and simulation can both request updates within the same frame.
    if (!force && mode === lastMode && driving === !!state.driving &&
        audible === lastAudible && t - lastTime < .027) return;
    lastMode = mode;
    lastTime = t;
    if (audible !== lastAudible) {
      master.gain.setTargetAtTime(audible ? .67 : 0, t, .018);
      lastAudible = audible;
    }
    if (!audible) return;
    if (driving !== !!state.driving) {
      driving = !!state.driving;
      if (mode === 'play') door(driving);
      gear = 0;
    }
    const street = mode === 'play', inCar = street && driving;
    const atSea = mode === 'surf' || mode === 'sail';
    const speed = inCar ? Math.abs(state.speed || 0) : 0;
    const nearRoad = clamp(1 - Math.abs((state.z || 0) - 403) / 105);
    const swell = .5 + .36 * Math.sin(t * .88) + .14 * Math.cos(t * 1.56);
    const breeze = .65 + .22 * Math.sin(t * .5) + .13 * Math.sin(t * 1.3);
    const exposure = atSea ? 1.8 : inCar ? .42 : street ? 1 : .18;
    wind.level.setTargetAtTime((.027 * breeze + .001 * speed) * exposure, t, .25);
    wind.hz.setTargetAtTime(650 + 910 * breeze + 18 * speed, t, .32);
    ocean.level.setTargetAtTime((atSea ? .15 : .036) * (.48 + swell) * exposure, t, .4);
    ocean.hz.setTargetAtTime(200 + swell * (atSea ? 920 : 250), t, .4);
    if (street) ambient(t, nearRoad, speed);

    const throttle = keys.has('w') || keys.has('ArrowUp') ||
      (state.speed < 0 && (keys.has('s') || keys.has('ArrowDown')));
    const load = throttle ? .55 + .45 * clamp(Math.abs(state.accel || 0) / 7) : 0;
    // Shift with hysteresis, so cruising near a shift point doesn't hunt.
    if (gear < 3 && speed > [7.8, 14.5, 22.5][gear]) gear++;
    if (gear > 0 && speed < [0, 5.5, 11.8, 18.5][gear]) gear--;
    const rpm = 810 + 23 * Math.sin(t * 7) + speed * [375, 228, 158, 116][gear] + load * 310;
    motor.frequency.setTargetAtTime(rpm / 60, t, .096);
    engineGain.gain.setTargetAtTime(inCar ? .046 + .04 * load + speed * .0012 : 0, t, .06);
    exhaust.frequency.setTargetAtTime(200 + 600 * load + rpm * .045, t, .085);
    road.level.setTargetAtTime(.057 * clamp(speed / 23), t, .13);
    road.hz.setTargetAtTime(370 + 24 * speed, t, .18);
    const lateral = Math.abs(state.lateral || 0), slip = Math.abs(state.slip || 0);
    const hardBrake = state.braking && speed > 7 ? clamp((-(state.accel || 0) - 6) / 7) : 0;
    const scrub = inCar ? clamp(Math.max((lateral - 6) / 7, slip / 4, hardBrake)) : 0;
    skid.level.setTargetAtTime(.15 * scrub, t, .045);
    skid.hz.setTargetAtTime(1300 + speed * 17 + 110 * Math.sin(t * 23), t, .025);
  }

  function toggle() {
    if (!Context || failed) return false;
    on = !on;
    try { localStorage.setItem(setting, on ? 'on' : 'off'); } catch {}
    if (on) ensureAudio();
    else audioUpdate(true);
    return on;
  }

  function impact() {
    if (!ctx || ctx.currentTime < impactAt) return;
    impactAt = ctx.currentTime + .23;
    const strength = .32 + .68 * clamp(Math.abs(state.impactSpeed || 0) / 16);
    sound(116, 37, .34, .16 * strength, 0, 'triangle', .004);
    sound(650, 85, .33, .42 * strength, 0, 'noise', .002);
    sound(2400, 600, .16, .09 * strength, .04, 'noise');
  }

  function horn() {
    if (!ctx || ctx.currentTime < hornAt) return;
    hornAt = ctx.currentTime + .3;
    for (const hz of [375, 471]) sound(hz, hz * .98, .37, .049, 0, 'triangle', .15);
  }

  function phrase(notes, interval) {
    notes.forEach((hz, i) => {
      sound(hz, hz * .999, .72, .041, i * interval);
      sound(hz * 2.01, hz * 2, .28, .008, i * interval);
    });
  }

  function wake(event) {
    if (event.isTrusted && on && ctx?.state !== 'running') ensureAudio();
  }
  window.addEventListener('pointerdown', wake, {capture: true, passive: true});
  window.addEventListener('keydown', wake, true);
  window.addEventListener('blur', () => { blurred = true; audioUpdate(true); });
  window.addEventListener('focus', () => { blurred = false; audioUpdate(true); });
  document.addEventListener('visibilitychange', () => audioUpdate(true));

  return {
    ensureAudio, audioUpdate, toggle, enabled: () => on, impact, horn,
    tone: (freq, duration = .2, gain = .04) => sound(freq, freq, duration, Math.min(.065, gain)),
    pickup: () => phrase([587.33, 739.99, 880], .085),
    finish: () => phrase([293.66, 440, 554.37, 659.25, 880, 1174.66], .125)
  };
}
