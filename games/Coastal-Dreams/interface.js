// Keep the driving view clear. Navigate the full catalog of actions while paused.
export function createInterface({state, gameplay}) {
  const byId = id => document.getElementById(id);
  const pauseMenu = byId('pause-menu');
  const actions = byId('pause-actions');
  const activities = byId('activities-btn');
  const map = byId('map-btn');
  const gps = byId('minimap');
  const mph = byId('mph');
  const gear = byId('gear');
  const gauge = document.querySelector('.velocity');
  const wallet = byId('wallet');
  const toast = byId('toast');
  const speed = byId('speed');

  function label(button, text, shortcut) {
    const key = document.createElement('kbd');
    key.textContent = shortcut;
    button.replaceChildren(text, key);
  }
  label(activities, 'Jobs & garage', 'J');
  label(map, 'Neighborhood map', 'Tab');
  actions.prepend(activities, map);
  byId('pause-info').append(byId('chapter-stats'));
  const settings = byId('settings-btn');
  settings.onclick = () => {
    activities.click();
    byId('garage-tab').click();
    byId('look-setting').scrollIntoView({block:'center'});
  };
  // Return to play before invoking the normal street actions. Capture also
  // handles the case where the nested kbd was clicked instead of the button.
  const streetActions = [activities, map, byId('tour-btn'), byId('restart'), byId('waypoint-btn')];
  pauseMenu.addEventListener('click', event => {
    if (!streetActions.includes(event.target.closest('button'))) return;
    state.mode = 'play';
    document.body.dataset.mode = 'play';
    pause(false);
  }, true);
  const welcome = byId('welcome');
  welcome.addEventListener('cancel', event => event.preventDefault());
  pauseMenu.addEventListener('cancel', event => {
    event.preventDefault();
    if (pauseMenu.open) byId('resume-btn').click();
  });
  byId('pause-btn').onclick = () => {
    for (const type of ['keydown', 'keyup']) {
      window.dispatchEvent(new KeyboardEvent(type, {key:'p',code:'KeyP'}));
    }
  };
  function pause(open) {
    if (open && !pauseMenu.open) {
      pauseMenu.showModal();
      pauseMenu.scrollTop = 0;
    } else if (!open && pauseMenu.open) pauseMenu.close();
  }

  // This SVG is cloned for the full map. Keep its viewBox geographic and
  // pan the miniature with CSS so the clone always covers the whole district.
  let lastPosition = '', lastSpeed = '', lastMessage = '', until = 0;
  function syncCash() {
    const amount = gameplay.snapshot().progress.cash;
    wallet.textContent = '$' + amount.toLocaleString('en-US');
  }
  window.addEventListener('coastal-progress-change', syncCash);
  syncCash();
  function update() {
    if (state.mode !== 'play' || state.photo) return;
    const pan = Math.round(state.x) + ',' + Math.round(state.z);
    if (lastPosition !== pan) {
      lastPosition = pan;
      gps.style.setProperty('--pan', 'translate(' + (-100 * (340+state.x) / 1120) + '%, ' + (-100 * (140+state.z) / 800) + '%)');
    }
    if (state.driving) {
      const value = parseInt(speed.textContent, 10) || 0;
      const mode = state.speed < -0.15 ? 'R' : state.speed > 0.15 ? 'D' : 'P';
      if (lastSpeed !== value+mode) {
        lastSpeed = value+mode;
        mph.textContent = value;
        gear.textContent = mode;
        gauge.style.strokeDasharray = Math.min(100,value*100/70) + ' 100';
      }
    }
    const text = toast.textContent;
    if (lastMessage !== text) {
      lastMessage = text;
      until = state.time + 4.2;
    }
    const visible = !!text && state.time < until;
    if (toast.hidden === visible) toast.hidden = !visible;
  }
  return {update, pause};
}

