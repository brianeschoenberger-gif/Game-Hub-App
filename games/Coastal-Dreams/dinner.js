export const homeTiers = [
  'Landscaping and porch lighting',
  'Fence and front yard',
  'Exterior renovation',
  'Garage and driveway',
  'Furnished home',
];

export function dinnerJob(home) {
  return {
    id: 'family', title: 'Dinner Before Sunset', reward: 500, drive: true,
    description: 'Pick up dinner at El Nopalito and bring it home. A smooth ride keeps the drinks full and earns up to $150 extra.',
    stops: [
      { stage: 'approach', x: 48, z: 396, name: 'Santa Fe Drive · shop entrance', pass: true },
      { stage: 'pickup', x: 49, z: 343, name: 'El Nopalito' },
      { stage: 'exit', x: 48, z: 396, name: 'Santa Fe Drive · shop exit', pass: true },
      { stage: 'home', ...home, name: 'Home · Golden Road' },
    ],
  };
}

const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const inBay = (state, stop) => distance(state, stop) <= 8;
const stopped = state => Math.abs(state.speed) < 1;
const bonusFor = quality => Math.round(quality * 1.5);

// Only the return drive puts the drinks at risk. Apply sustained forces per
// second, but charge each collision only once via the game's impact cooldown.
export function updateDinner(run, job, state, dt) {
  if (!state.driving) return;
  const stop = job.stops[run.index];
  if (stop.pass && (distance(state, stop) < 12 || inBay(state, job.stops[run.index + 1]))) {
    run.index++;
    state.message = stop.stage === 'approach' ? 'The pickup bay is beside El Nopalito.' : 'Take Regal Road back to Golden Road.';
  }
  if (run.quality === null || state.impactSpeed || Math.abs(state.speed) <= 5) return;
  const braking = Math.max(0, Math.abs(state.accel || 0) - 13);
  const cornering = Math.max(0, Math.abs(state.lateral || 0) - 14);
  run.quality = Math.max(0, run.quality - dt * (braking * 2.5 + cornering * 1.2));
}

export function dinnerImpact(run, state) {
  if (run.quality === null) return;
  const loss = Math.min(35, Math.max(5, (state.impactSpeed || 0) * 2));
  run.quality = Math.max(0, run.quality - loss);
}

export function dinnerInfo(run, stop, state, car) {
  const stage = state.driving ? stop.stage : 'car';
  const quality = run.quality === null ? null : Math.round(run.quality);
  const timer = quality === null ? '$500 delivery  ·  Up to $150 extra' : 'Drinks ' + quality + '%  ·  +$' + bonusFor(quality);
  let objective, prompt;
  if (stage === 'car') {
    const nearby = distance(state, car) < 4.5;
    objective = nearby ? 'Get in your car.' : 'Walk to your car on Golden Road.';
    prompt = nearby ? 'E · Enter car' : 'WASD · Walk to car';
  } else if (stage === 'exit' && state.z < 384 && Math.cos(state.heading) > 0.5) {
    objective = 'Back out toward Santa Fe Drive. Hold B to look behind you.';
    prompt = 'S · Reverse';
  } else if (stop.pass) {
    objective = stage === 'approach' ? 'Follow Regal Road to the shops on Santa Fe Drive.' : 'Return to Santa Fe Drive. Take the turns gently.';
    prompt = 'WASD · Drive';
  } else {
    const pickup = stage === 'pickup';
    objective = pickup ? 'Park in the gold ring at El Nopalito.' : 'Park in the gold ring at home.';
    prompt = distance(state, stop) < 22 && !stopped(state) ? 'Space · Brake' : 'WASD · Drive';
    if (inBay(state, stop) && stopped(state)) {
      objective = pickup ? 'Dinner is ready at the curb.' : 'Your dog is waiting for you.';
      prompt = pickup ? 'E · Pick up dinner' : 'E · Bring dinner home';
    }
  }
  return { stage, quality, objective, prompt, timer };
}

export function dinnerInteraction(run, stop, state, sunset, finish) {
  if (!state.driving) return false;
  if (stop.pass || !inBay(state, stop)) {
    // Keep the normal exit action away from the pickup and delivery bays.
    if (stop.pass || distance(state, stop) > 15) return false;
    state.message = 'Pull into the gold ring.';
  } else if (!stopped(state)) {
    state.message = 'Hold Space to stop, then press E.';
  } else if (stop.stage === 'pickup') {
    run.quality = 100;
    run.index++;
    sunset();
    state.message = 'Dinner packed. Brake gently to keep the drinks full.';
  } else {
    const quality = Math.round(run.quality);
    finish(quality, bonusFor(quality));
  }
  return true;
}

// All markup is static or derived from the fixed list of home upgrades.
// Runtime amounts, including the player's saved balances, use textContent.
export function createDinnerResults(onChoice) {
  const style = document.createElement('style');
  style.textContent = `
    #dinner-results {
      width: min(450px, 94vw); max-height: 92vh; padding: clamp(18px, 3.5vh, 30px);
      border: 1px solid #fff6e24d; border-radius: 20px; color: #fff6e2;
      background: radial-gradient(ellipse at 100% 0%, #46635c 0%, transparent 48%), #102b30;
      font: 15px/1.35 "Segoe UI",sans-serif; box-shadow: 0 22px 80px #05191c70;
      font-variant-numeric: tabular-nums;
    }
    #dinner-results::backdrop { background: #071e2059; }
    #dinner-results h2 { font: italic 700 clamp(32px,5vh,45px)/1.1 Georgia,serif; letter-spacing: -.04em; margin: 6px 0 12px; color:#fff6e2; }
    #dinner-results .dinner-kicker { font-size: 11px; letter-spacing: .15em; font-weight: 800; color:#ffc56d; text-transform: uppercase; }
    #dinner-results .dinner-row { display:flex; justify-content: space-between; gap: 8px; margin: 5px 0; color:#c2d6d2; }
    #dinner-results .dinner-row[hidden], #dinner-results button[hidden] { display:none; }
    #dinner-results .dinner-row b { color:#fff6e2; }
    #dinner-results .dinner-total { font-size: 20px; margin: 10px 0 14px; border-top: 1px solid #fff6e230; padding-top: 10px; font-weight: 700; color:#fff6e2; }
    #dinner-results .dinner-total b { color:#96e7d7; }
    #dinner-results .dinner-fund { padding: 12px 14px; border-radius:12px; background: #fff6e210; font-size: 13px; }
    #dinner-results .dinner-fund .dinner-row { margin: 0; }
    #dinner-results .dinner-bars { display:flex; gap:4px; margin: 10px 0; }
    #dinner-results .dinner-bars i { flex:1; height:5px; border-radius: 6px; background:#fff6e230; }
    #dinner-results .dinner-bars .earned { background:#96e7d7; }
    #dinner-results .dinner-bars .next { background:#ffc56d; }
    #dinner-results button { padding: 11px 9px; font: 700 14px/1.25 "Segoe UI",sans-serif; border:1px solid #fff6e230; border-radius: 10px; background:#fff6e20d; color:#fff6e2; cursor:pointer; }
    #dinner-results #dinner-deposit { width:100%; margin-top: 12px; border-color:transparent; background:#ffc56d; color:#102b30; font-size: 16px; }
    #dinner-results .dinner-actions { display:grid; gap:7px; grid-template-columns:repeat(3,1fr); margin-top: 8px; }
    #dinner-results button:hover, #dinner-results button:focus-visible { filter: brightness(1.1); outline:2px solid #96e7d7; outline-offset:2px; }
    #dinner-results #dinner-best { font-size:12px; text-align:center; color:#c2d6d2; margin-top:12px; }
    @media (max-height: 510px) {
      #dinner-results { max-height: 97vh; padding: 14px; font-size:13px; }
      #dinner-results h2 { font-size:28px; margin:4px 0; }
      #dinner-results .dinner-total { margin:6px 0; padding-top:4px; }
      #dinner-results button { padding:8px 4px; }
    }
  `;
  document.head.append(style);
  const dialog = document.createElement('dialog');
  dialog.id = 'dinner-results';
  dialog.setAttribute('aria-labelledby', 'dinner-heading');
  dialog.innerHTML = `
    <div class="dinner-kicker">Dinner Before Sunset · Complete</div>
    <h2 id="dinner-heading">Home for dinner.</h2>
    <div class="dinner-row"><span>Delivery</span><b id="dinner-base"></b></div>
    <div class="dinner-row"><span id="dinner-quality"></span><b id="dinner-bonus"></b></div>
    <div class="dinner-row"><span id="dinner-badges"></span><b id="dinner-extra"></b></div>
    <div class="dinner-row dinner-total">Earned today<b id="dinner-total"></b></div>
    <div class="dinner-fund">
      <div class="dinner-row"><b id="dinner-cash"></b><span id="dinner-fund"></span></div>
      <div class="dinner-bars" aria-hidden="true">${'<i></i>'.repeat(homeTiers.length)}</div>
      <div id="dinner-next"></div>
    </div>
    <button id="dinner-deposit">Deposit $500</button>
    <div class="dinner-actions">
      <button id="dinner-garage">Garage</button>
      <button id="dinner-replay">Replay</button>
      <button id="dinner-roam">Free roam</button>
    </div>
    <div id="dinner-best"></div>`;
  document.body.append(dialog);
  const element = name => dialog.querySelector('#dinner-' + name);
  function choose(choice) {
    if (!dialog.open) return;
    dialog.close();
    onChoice(choice);
  }
  for (const choice of ['deposit', 'garage', 'replay', 'roam']) {
    element(choice).onclick = () => choose(choice);
  }
  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    choose('roam');
  });
  return ({ base, quality, bonus, awards, progress, saveError }) => {
    const currency = n => '$' + n.toLocaleString('en-US');
    const tier = Math.floor(progress.fund / 500);
    const extra = awards.length * 150;
    element('base').textContent = currency(base);
    element('quality').textContent = 'Drinks ' + quality + '% full';
    element('bonus').textContent = '+' + currency(bonus);
    element('badges').parentElement.hidden = !awards.length;
    element('badges').textContent = awards.join(' + ');
    element('extra').textContent = '+' + currency(extra);
    element('total').textContent = '+' + currency(base + bonus + extra);
    element('cash').textContent = currency(progress.cash) + ' cash';
    element('fund').textContent = 'Home ' + currency(progress.fund) + ' / $2,500';
    dialog.querySelectorAll('.dinner-bars i').forEach((bar, i) => {
      bar.className = i < tier ? 'earned' : i === tier ? 'next' : '';
    });
    element('next').textContent = homeTiers[tier] ? 'Next up · ' + homeTiers[tier] : 'Furnished home unlocked · Visit from Ocean & home';
    element('deposit').hidden = tier >= homeTiers.length;
    element('best').textContent = saveError ? 'Browser save unavailable' :
      'Best delivery · ' + progress.bestDinner + '% full  /  ' + progress.dinners + (progress.dinners === 1 ? ' trip' : ' trips');
    dialog.showModal();
  };
}
