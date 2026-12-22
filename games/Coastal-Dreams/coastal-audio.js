// Original Web Audio soundscape. A single reusable noise buffer supplies the air,
// surf, distant traffic, tires and mechanical transients. No samples to fetch.
const clamp = n => Math.max(0, Math.min(1, n));
const setting = 'coastal-sound-v1';

export function createCoastalAudio({state, keys, isPaused = () => state.coursePaused}) {
  const Context = window.AudioContext || window.webkitAudioContext;
  let on = !!Context, blurred = false, failed = false;
  try { on = on && localStorage.getItem(setting) !== 'off'; } catch {}

  let ctx, master, noise, wind, ocean, road, skid, motor, engineGain, exhaust;
  let waves, voice = 'suv', flying = false;
  const transients = new Set();
  let gear = 0, driving = !!state.driving, lastTime = -1, lastMode = '', lastAudible = false;
  let birdAt = 2, trafficAt = 1, hornAt = -1, impactAt = -1;
  let porchAt = 4, cricketAt = 0, stepAt = 0;
  const active = () => on && !failed && !document.hidden && !blurred && !state.replaying &&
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

    // Reuse one motor. The road six fires three times per revolution, the
    // monster V8 accents four pulses over a heavy second harmonic and the
    // short-course six carries more high harmonics through the exhaust.
    motor = ctx.createOscillator();
    const wave = (...partials) => ctx.createPeriodicWave(
      new Float32Array(partials.length), Float32Array.from(partials));
    waves = {
      suv: wave(0, .24, .15, 1, .19, .13, .62, .09, .18, .48, .09, .06, .25, .05, .04, .15),
      monster: wave(0, .37, .88, .27, 1, .18, .55, .09, .62, .19, .1, .04, .34, .07, .1, .03, .21),
      trophy: wave(0, .08, .16, .93, .08, .16, 1, .14, .04, .68, .19, .07, .53, .05, .04, .4, .11, .05, .19)
    };
    motor.setPeriodicWave(waves.suv);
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
    transients.add(source);
    source.onended = () => transients.delete(source);
  }

  function door(entering) {
    sound(1200, 410, .095, .09, 0, 'noise', .003);
    sound(140, 48, .22, .07, .056);
    sound(290, 90, .2, .21, .05, 'noise');
    if (entering) sound(53, 125, .42, .045, .13, 'triangle', .09);
  }

  function ambient(t, closeToRoad, speed) {
    const twilight = state.twilight || 0;
    const nearPorch = clamp(1 - Math.abs(state.x || 0) / 56)
      * clamp(1 - Math.abs((state.z || 0) - 118) / 148);
    if (nearPorch && speed < 6 && t >= porchAt) {
      porchAt = t + 14 + Math.random() * 22;
      // A breeze catches three aluminium tubes on a neighboring porch.
      const side = Math.random() > .5 ? .76 : -.76;
      for (const hz of [783.99, 1174.66, 987.77]) {
        const delay = Math.random() * .64;
        sound(hz, hz * .999, 2.7, .008 * nearPorch, delay, 'sine', .008, side);
        sound(hz * 2.74, hz * 2.74, .42, .002 * nearPorch, delay, 'sine', .004, side);
      }
    }
    if (twilight > .52 && t >= cricketAt && speed < 7) {
      cricketAt = t + .9 + Math.random() * 2.6;
      const side = Math.random() * 1.6 - .8, hz = 3720 + 330 * Math.random();
      const level = (twilight - .52) * (driving ? .002 : .006);
      for(let i=0;i<4;i++)sound(hz, hz * .985, .078, level, i*.084, 'sine', .027, side);
    }
    if (t >= birdAt && speed < 7 && twilight < .86) {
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
    const nextVoice = state.vehicleId === 'monster' || state.vehicleId === 'trophy' ? state.vehicleId : 'suv';
    const airborne = !!(state.driving && state.jump?.airborne);
    // The HUD and simulation can both request updates within the same frame.
    if (!force && mode === lastMode && driving === !!state.driving &&
        audible === lastAudible && nextVoice === voice && flying === airborne && t - lastTime < .027) return;
    lastMode = mode;
    lastTime = t;
    if (audible !== lastAudible) {
      master.gain.setTargetAtTime(audible ? .67 : 0, t, .018);
      // Cancel delayed impacts and their tails so a quick resume cannot
      // bring back fragments of a sound from before a pause or replay.
      if (!audible) {
        for (const source of transients) source.stop(t + .018);
        transients.clear();
      }
      lastAudible = audible;
    }
    if (!audible) return;
    if (nextVoice !== voice) {
      voice = nextVoice;
      motor.setPeriodicWave(waves[voice]);
      gear = 0;
    }
    flying = airborne;
    if (driving !== !!state.driving) {
      driving = !!state.driving;
      if (mode === 'play') door(driving);
      gear = 0;
    }
    const street = mode === 'play', inCar = street && driving;
    if(street && !driving && !state.photo && !state.air && t>=stepAt &&
      ['w','a','s','d','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].some(k=>keys.has(k))) {
      const running=keys.has('Shift');
      stepAt=t+(running ? .303 : .49);
      sound(242, 101, .14, running ? .112 : .066, 0, 'noise', .01);
      sound(1840, 825, .16, running ? .043 : .024, .026, 'noise', .021);
    }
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
    const previousGear = gear;
    if (gear < 3 && speed > [7.8, 14.5, 22.5][gear]) gear++;
    if (gear > 0 && speed < [0, 5.5, 11.8, 18.5][gear]) gear--;
    if (inCar && !flying && previousGear !== gear) {
      // Transmission load releases briefly, then settles into the new ratio.
      sound(135, 62, .16, .028, .02, 'triangle', .013);
      sound(445, 128, .22, .059, .04, 'noise', .027);
      if (gear < previousGear) sound(122, 191, .245, .018, 0, 'triangle', .096);
    }
    const monster = voice === 'monster', trophy = voice === 'trophy';
    const base = monster ? 680 : trophy ? 1130 : 810;
    const gearing = monster ? .78 : trophy ? 1.29 : 1;
    const idle = monster ? 49 * Math.sin(5 * t) + 32 * Math.cos(11 * t) : 23 * Math.sin(t * 7);
    const rpm = base + idle + gearing * (speed * [375, 228, 158, 116][gear] + load * 310)
      + (flying && throttle ? 710 * gearing : 0);
    motor.frequency.setTargetAtTime(rpm / 60, t, trophy ? .068 : .096);
    const power = monster ? 1.36 : trophy ? .95 : 1;
    engineGain.gain.setTargetAtTime(inCar ? power * (.046 + .04 * load + speed * .0012) : 0, t, .06);
    exhaust.frequency.setTargetAtTime((200 + 600 * load + rpm * .045) * gearing, t, .085);
    // Free-revving engines stay audible in the air, without tire hiss or scrub.
    road.level.setTargetAtTime(flying ? 0 : .057 * clamp(speed / 23), t, flying ? .014 : .13);
    road.hz.setTargetAtTime((370 + 24 * speed) * (monster ? .67 : 1), t, .18);
    const lateral = Math.abs(state.lateral || 0), slip = Math.abs(state.slip || 0);
    const hardBrake = state.braking && speed > 7 ? clamp((-(state.accel || 0) - 6) / 7) : 0;
    const scrub = inCar ? clamp(Math.max((lateral - 6) / 7, slip / 4, hardBrake)) : 0;
    skid.level.setTargetAtTime(flying ? 0 : .15 * scrub, t, flying ? .014 : .045);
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

  function touchdown(impact) {
    if (!ctx || !active() || !state.driving || state.mode !== 'play' || isPaused()) return;
    const strength = .18 + .82 * clamp((impact || 0) / 13);
    const heavy = state.vehicleId === 'monster';
    // Four tire contacts merge into a low thump, then loose dirt scatters
    // and the springs unload. Harder landings carry a brief chassis knock.
    sound(heavy ? 84 : 119, heavy ? 33 : 49, .31, .17 * strength, 0, 'triangle', .005);
    sound(354, 83, .34, .38 * strength, 0, 'noise', .007);
    sound(1690, 460, .39, .117 * strength, .037, 'noise', .018);
    if (strength > .54) sound(195, 109, .14, .063 * strength, .081, 'sine', .004);
  }

  function smash() {
    if (!ctx || !active() || !state.driving || state.mode !== 'play' || isPaused()) return;
    // A hollow foam slap with shorter, softer bounces spreading to the sides.
    const strength = .4 + .6 * clamp(Math.abs(state.speed || 0) / 19);
    sound(340, 109, .16, .135 * strength, 0, 'triangle', .003);
    sound(1540, 230, .24, .32 * strength, 0, 'noise', .002);
    sound(2260, 481, .16, .17 * strength, .051, 'noise', .004, -.43);
    sound(947, 217, .22, .14 * strength, .111, 'noise', .005, .51);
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
    ensureAudio, audioUpdate, toggle, enabled: () => on, impact, horn, touchdown, smash,
    tone: (freq, duration = .2, gain = .04) => sound(freq, freq, duration, Math.min(.065, gain)),
    pickup: () => phrase([587.33, 739.99, 880], .085),
    finish: () => phrase([293.66, 440, 554.37, 659.25, 880, 1174.66], .125)
  };
}
