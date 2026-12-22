import { expect, test, type Frame, type Page } from '@playwright/test';
import * as path from 'node:path';

const mount = 'https://game-hub.example/Game-Hub-App/';
const saveKey = 'coastal-dreams-progress-v1';
type State = {
  mode: string;
  driving: boolean;
  blockHomes: number;
  dirt: { onDirt: boolean; airborne: boolean; height: number; time: number; landedAt: number; best: number;
    gate: number; lastLap: number; bestLap: number };
  photo: boolean;
  camera: { x: number; y: number; z: number; yaw: number };
  renderCalls: number;
  speed: number;
  player: { x: number; y: number; z: number; heading: number };
  dinner: { stage: string; quality: number | null } | null;
  homeTier: number;
  chapter: {
    progress: { cash: number; fund: number; completed: number; firstDrive: boolean };
    sound: boolean;
  };
  lighting: { mode: string; headlights: boolean };
  tour: { index: number } | null;
};
type GameWindow = Window & { advanceTime(ms: number, render?: boolean): void; render_game_to_text(): string };

// Run under a project subpath like GitHub Pages. Serve the actual files, so broken
// imports, missing assets and paths that assume the domain root fail this test.
async function openGame(page: Page) {
  // Keep frame timing independent of the host GPU. Only advance with the
  // public test hook, so traffic and player motion follow the same clock.
  await page.clock.install({ time: new Date('2026-12-21T16:00:00Z') });
  await page.clock.pauseAt(new Date('2026-12-21T16:01:00Z'));
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
  await page.route('**/*', async route => {
    const url = new URL(route.request().url());
    const file = path.resolve(decodeURIComponent(url.pathname.slice('/Game-Hub-App/'.length)));
    if (url.href.startsWith(mount) && file.startsWith(process.cwd() + path.sep)) {
      await route.fulfill({ path: file });
    } else {
      errors.push('Unexpected request ' + url.href);
      await route.abort();
    }
  });
  await page.goto(mount + 'play.html?slug=coastal-dreams', { waitUntil: 'domcontentloaded' });
  const frame = page.locator('iframe.player-frame');
  await expect(frame).toHaveAttribute('src', /\/Game-Hub-App\/games\/Coastal-Dreams\/index\.html/);
  await expect(frame).toHaveAttribute('sandbox', /allow-pointer-lock/);
  await expect(frame.contentFrame().locator('#welcome')).toBeVisible({ timeout: 45_000 });
  const game = page.frames().find(f => f.url().startsWith(mount + 'games/Coastal-Dreams/'))!;
  await game.evaluate(() => (window as GameWindow).advanceTime(0));
  return { game, errors };
}

function snapshot(game: Frame): Promise<State> {
  return game.evaluate(() => JSON.parse((window as GameWindow).render_game_to_text()));
}

// x (east), z (south), approach speed in metres/sec. Follow the streets, enter the
// shopping strip from Santa Fe, then reverse out of the bay and drive home.
type Leg = [number, number, number][];
const outbound: Leg = [
  [-3, 155, 9], [-4, 225, 13], [-4, 288, 12], [-8, 307, 8], [-15, 319, 7],
  [-30, 338, 6], [-13, 356, 6], [-6, 386, 7], [0, 395, 5], [48, 395, 6],
  [48, 381, 5], [49, 343, 6],
];
const backing: Leg = [[49, 388, 5], [49, 395, 4], [60, 395, 4]];
const inbound: Leg = [
  [38, 395, 6], [-1, 395, 6], [-9, 364, 6], [-15, 352, 6], [-30, 338, 6],
  [-13, 316, 6], [-5, 297, 8], [-4, 230, 10], [-2, 161, 12], [-5.96, 115.5, 7],
];

// Use only keyboard events and the game's public fixed-step testing API.
// Read the heading every few frames to correct for steering lag and grade.
async function drive(game: Frame, points: Leg, reverse = false) {
  return game.evaluate(({ points, reverse }) => {
    const api = window as GameWindow;
    const held = new Set<string>();
    function inputs(...keys: string[]) {
      for (const key of held) {
        if (!keys.includes(key)) {
          window.dispatchEvent(new KeyboardEvent('keyup', { key }));
          held.delete(key);
        }
      }
      for (const key of keys) {
        if (key && !held.has(key)) {
          window.dispatchEvent(new KeyboardEvent('keydown', { key }));
          held.add(key);
        }
      }
    }
    let index = 0;
    for (let tick = 0; tick < 1_600; tick++) {
      const state: State = JSON.parse(api.render_game_to_text());
      const { x, z, heading } = state.player;
      const [tx, tz, limit] = points[index];
      const distance = Math.hypot(x - tx, z - tz);
      const last = index === points.length - 1;
      if (!last && distance < 6) { index++; continue; }
      const speed = Math.abs(state.speed);
      if (last && distance < 2.5) {
        inputs(' ');
        api.advanceTime(650, false);
        inputs();
        return;
      }
      const delta = Math.atan2(x - tx, z - tz) - heading + (reverse ? Math.PI : 0);
      const turn = Math.atan2(Math.sin(delta), Math.cos(delta)) * (reverse ? -1 : 1);
      const steer = Math.abs(turn) < .056 ? '' : turn > 0 ? 'ArrowLeft' : 'ArrowRight';
      const target = Math.min(limit, last ? Math.sqrt(5 * distance) : limit);
      const throttle = speed < target ? (reverse ? 'ArrowDown' : 'ArrowUp') : '';
      inputs(throttle, steer);
      api.advanceTime(100, false);
    }
    inputs();
    throw new Error('Cannot reach ' + points[index] + ' from ' + api.render_game_to_text());
  }, { points, reverse });
}

test('Dinner Before Sunset can be driven, finished, deposited and replayed inside Game Hub', async ({ page }) => {
  test.setTimeout(180_000);
  const { game, errors } = await openGame(page);
  await game.locator('#start-btn').click();
  expect((await snapshot(game)).dinner?.stage).toBe('car');
  await page.keyboard.press('e');
  expect((await snapshot(game)).dinner?.stage).toBe('approach');
  await page.keyboard.press('Tab');
  await expect(game.locator('#world-map')).toBeVisible();
  await page.keyboard.press('Tab');
  await page.keyboard.press('p');
  await expect(game.locator('#pause-menu')).toBeVisible();
  const paused = await snapshot(game);
  await game.evaluate(() => (window as GameWindow).advanceTime(500, false));
  expect((await snapshot(game)).player).toEqual(paused.player);
  await page.keyboard.press('p');
  await drive(game, outbound);
  expect((await snapshot(game)).dinner?.stage).toBe('pickup');
  await page.keyboard.press('e');
  expect((await snapshot(game)).dinner).toMatchObject({ stage: 'exit', quality: 100 });
  await drive(game, backing, true);
  expect((await snapshot(game)).dinner?.stage).toBe('home');
  await drive(game, inbound);
  expect((await snapshot(game)).lighting).toMatchObject({ mode: 'dusk', headlights: true });
  await page.keyboard.press('e');
  await expect(game.locator('#dinner-results')).toBeVisible();
  const result = await snapshot(game);
  expect(result.driving).toBe(false);
  expect(result.chapter.progress).toMatchObject({ firstDrive: true, completed: 1 });
  expect(result.chapter.progress.cash).toBeGreaterThanOrEqual(500);
  await game.locator('#dinner-deposit').click();
  const saved = { completed: 1, fund: 500, cash: result.chapter.progress.cash - 500 };
  expect((await snapshot(game)).chapter.progress).toMatchObject(saved);
  await page.reload({ waitUntil: 'domcontentloaded' });
  const reloaded = page.frameLocator('iframe.player-frame');
  await reloaded.locator('#start-btn').click();
  const next = await snapshot(page.frames().find(f => f.url().startsWith(mount + 'games/Coastal-Dreams/'))!);
  expect(next.dinner?.stage).toBe('car');
  expect(next.chapter.progress).toMatchObject(saved);
  expect(errors).toEqual([]);
});

test('free roam preserves old saves, the timed loop, home improvements and ocean activities', async ({ page }) => {
  test.setTimeout(180_000);
  const legacy = {
    cash: 3030, fund: 0, firstDrive: true, completed: 2, badges: ['first'],
    postcards: [1, 9], upgrades: ['grip', 'rack'], paint: 'slate', bestSurf: 3800,
  };
  await page.addInitScript(({ key, data }) => {
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(data));
  }, { key: saveKey, data: { version: 1, ...legacy } });
  const { game, errors } = await openGame(page);
  await game.locator('#free-btn').click();
  const start = await snapshot(game);
  expect(start.dinner).toBeNull();
  expect(start.chapter.progress).toMatchObject(legacy);
  await page.keyboard.press('m');
  expect((await snapshot(game)).chapter.sound).toBe(!start.chapter.sound);
  await page.keyboard.press('e');
  await page.keyboard.press('t');
  expect((await snapshot(game)).tour?.index).toBe(0);
  await page.keyboard.down('ArrowUp');
  await game.evaluate(() => (window as GameWindow).advanceTime(900, false));
  await page.keyboard.up('ArrowUp');
  expect((await snapshot(game)).player.z).toBeGreaterThan(start.player.z + 4);
  await page.keyboard.press('h');
  expect((await snapshot(game)).tour).toBeNull();
  await page.keyboard.press('j');
  await expect(game.locator('#activity-panel')).toBeVisible();
  await game.locator('#courses-tab').click();
  await expect(game.locator('#home-start')).toBeDisabled();
  await game.locator('#garage-tab').click();
  for (let tier = 1; tier <= 5; tier++) {
    await game.locator('#deposit-fund').click();
    expect(await snapshot(game)).toMatchObject({ homeTier: tier, chapter: { progress: { fund: 500 * tier } } });
  }
  await expect(game.locator('#deposit-fund')).toBeDisabled();
  // Reach the unlocked front door from the driveway, away from the parked SUV.
  await page.keyboard.press('j');
  await page.keyboard.press('o');
  await page.keyboard.press('v');
  await page.keyboard.press('v');
  expect(await snapshot(game)).toMatchObject({ photo: true, player: { x: -12.5, z: 120 } });
  await page.keyboard.down('w');
  await game.evaluate(() => (window as GameWindow).advanceTime(4950, false));
  await page.keyboard.up('w');
  await page.keyboard.press('o');
  const door = await snapshot(game);
  expect(Math.hypot(door.player.x + 26.4, door.player.z - 114.9)).toBeLessThan(2.4);
  await expect(game.locator('#interact')).toContainText('Enter home');
  await page.keyboard.press('e');
  expect(await snapshot(game)).toMatchObject({ mode: 'home', homeTier: 5, driving: false });
  await page.keyboard.press('Escape');
  expect(await snapshot(game)).toMatchObject({ mode: 'play', photo: false });
  for (const activity of ['home', 'surf', 'sail']) {
    await page.keyboard.press('j');
    await game.locator('#courses-tab').click();
    await game.locator('#' + activity + '-start').click();
    expect((await snapshot(game)).mode).toBe(activity);
    await page.keyboard.press('Escape');
    expect((await snapshot(game)).mode).toBe('play');
  }
  expect(errors).toEqual([]);
});

test('Walk the block starts at eye level without spoilers and returns to normal play', async ({ page }) => {
  test.setTimeout(150_000);
  const { game, errors } = await openGame(page);
  await game.locator('#walk-btn').click();
  const step = (ms: number) => game.evaluate(n => (window as GameWindow).advanceTime(n, false), ms);
  await game.evaluate(() => (window as GameWindow).advanceTime(25));
  const start = await snapshot(game);
  expect(start).toMatchObject({ mode: 'play', photo: true, driving: false, dinner: null, blockHomes: 13 });
  expect(start.camera.y - start.player.y).toBeCloseTo(1.65, 3);
  await expect(game.locator('#minimap')).toBeHidden();
  await expect(game.locator('#hud')).toBeHidden();
  await page.keyboard.down('w');
  await step(2800);
  await page.keyboard.up('w');
  const walked = await snapshot(game);
  expect(walked.player.z).toBeLessThan(start.player.z - 7);
  await page.keyboard.down('r');
  await step(465);
  await page.keyboard.up('r');
  expect((await snapshot(game)).camera.yaw).toBeLessThan(start.camera.yaw - .7);
  const nextView = async (x: number, z: number) => {
    await page.keyboard.press('v');
    const view=await snapshot(game);
    expect(view).toMatchObject({ photo: true, driving: false });
    expect(view.player.x).toBeCloseTo(x, 3);
    expect(view.player.z).toBeCloseTo(z, 3);
  };
  await nextView(-3.8, 110.1);
  await nextView(-12.5, 120);
  await nextView(-28.4, 121.1);
  await game.evaluate(() => (window as GameWindow).advanceTime(0));
  const garage = await snapshot(game);
  expect(garage.renderCalls).toBeGreaterThan(0);
  expect(garage.camera).toMatchObject({ x: garage.player.x, z: garage.player.z });
  expect(garage.camera.y - garage.player.y).toBeCloseTo(1.65, 3);
  await page.keyboard.down('w');
  await step(4000);
  await page.keyboard.up('w');
  // One fixed walking step is at most 5 cm. Stop one player radius from the wall.
  const stopped = await snapshot(game);
  expect(stopped.player.z).toBeGreaterThanOrEqual(111.9 + .4);
  expect(stopped.player.z).toBeLessThan(111.9 + .4 + .05);
  await nextView(-36.8, 121.2);
  await nextView(start.player.x, start.player.z);
  await nextView(-3.8, 110.1);
  await page.keyboard.press('n');
  await step(25);
  expect((await snapshot(game)).lighting.mode).toBe('dusk');
  await page.keyboard.press('o');
  await expect(game.locator('#minimap')).toBeVisible();
  await page.keyboard.press('h');
  await page.keyboard.press('e');
  await step(16);
  expect(await snapshot(game)).toMatchObject({photo:false,driving:true});
  expect(errors).toEqual([]);
});

test('Pacific Dirt launches, lands, times a clockwise lap and returns to the west-side home', async ({ page }) => {
  test.setTimeout(180_000);
  const { game, errors } = await openGame(page);
  await game.locator('#dirt-btn').click();
  const start=await snapshot(game);
  expect(start).toMatchObject({mode:'play',driving:true,player:{x:328,z:180},dirt:{onDirt:true,airborne:false}});
  await expect(game.locator('#chapter-title')).toContainText('Pacific Dirt');

  // Hold the stock throttle from the start line, then follow the center
  // of each bank. Only use player-visible input events and simulation time.
  const run=await game.evaluate(()=>{
    const api=window as GameWindow;
    const key=(key:string,down:boolean)=>window.dispatchEvent(
      new KeyboardEvent(down?'keydown':'keyup',{key}));
    const read=():State=>JSON.parse(api.render_game_to_text());
    const leg=108, arc=32*Math.PI;
    function aim(x:number,z:number){
      let d=z<72 ? leg+32*Math.atan2(72-z,360-x) :
        z>180 ? 2*leg+arc+32*Math.atan2(z-180,x-360) :
        x<360 ? 180-z : leg+arc+z-72;
      d=(d+10)%(2*(leg+arc));
      if(d<leg)return [328,180-d];
      if(d<leg+arc)return [360-32*Math.cos((d-leg)/32),72-32*Math.sin((d-leg)/32)];
      if(d<2*leg+arc)return [392,72+d-leg-arc];
      const a=(d-2*leg-arc)/32;
      return [360+32*Math.cos(a),180+32*Math.sin(a)];
    }
    let peak=0,airtime=0,landings=0,previous=-10,driving=true;
    const gates=new Set<number>();
    key('w',true);
    for(let tick=0;tick<485;tick++){
      const s=read(), {x,z,heading}=s.player;
      const [tx,tz]=aim(x,z);
      const delta=Math.atan2(x-tx,z-tz)-heading;
      const error=Math.atan2(Math.sin(delta),Math.cos(delta));
      key('a',error>.032);
      key('d',error<-.032);
      const j=s.dirt;
      if(j.airborne && peak===0){
        key('e',true);key('e',false);
        api.advanceTime(0);
        driving=read().driving;
      }
      gates.add(j.gate);
      peak=Math.max(peak,j.height);
      airtime=Math.max(airtime,j.time);
      if(j.landedAt>previous){landings++;previous=j.landedAt}
      if(j.lastLap>0)break;
      api.advanceTime(80,false);
    }
    for(const k of ['w','a','d'])key(k,false);
    return {peak,airtime,driving,landings,gates:[...gates],finish:read().dirt};
  });
  expect(run.driving).toBe(true);
  expect(run.peak).toBeGreaterThan(3);
  expect(run.airtime).toBeGreaterThan(1);
  expect(run.landings).toBeGreaterThanOrEqual(3);
  expect(run.gates).toEqual([0,1,2,3,4]);
  expect(run.finish.bestLap).toBeGreaterThan(10);
  expect(run.finish.bestLap).toBeLessThan(40);
  expect(run.finish.best).toBeGreaterThan(20);
  await page.keyboard.press('x');
  expect(await snapshot(game)).toMatchObject({player:{x:328,z:180},speed:0,dirt:{elapsed:null,bestLap:run.finish.bestLap}});
  await page.keyboard.press('h');
  const home=await snapshot(game);
  expect(home.driving).toBe(false);
  expect(home.player.x).toBeLessThan(-6);
  expect(home.player.z).toBeGreaterThan(103);
  expect(home.player.z).toBeLessThan(126);
  await page.keyboard.press('Tab');
  await game.locator('#world-map').getByRole('button',{name:'Drive track'}).click();
  expect(await snapshot(game)).toMatchObject({mode:'play',driving:true,player:{x:328,z:180}});
  await page.reload({waitUntil:'domcontentloaded'});
  await page.frameLocator('iframe.player-frame').locator('#dirt-btn').click();
  const restored=await snapshot(page.frames().find(f=>f.url().startsWith(mount+'games/Coastal-Dreams/'))!);
  expect(restored.dirt).toMatchObject({bestLap:run.finish.bestLap,best:run.finish.best});
  expect(errors).toEqual([]);
});
