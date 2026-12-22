import { expect, test, type Frame, type Page } from '@playwright/test';
import * as path from 'node:path';

const mount = 'https://game-hub.example/Game-Hub-App/';
const saveKey = 'coastal-dreams-progress-v1';
const dirtKey = 'coastal-pacific-dirt-v1';
type Vehicle = 'monster' | 'suv' | 'trophy';
type State = {
  mode: string;
  driving: boolean;
  blockHomes: number;
  dirt: { onDirt: boolean; airborne: boolean; height: number; time: number; landedAt: number; best: number;
    vehicle: Vehicle; last: number; elapsed: number | null; valid: boolean;
    score: number; clean: number; hits: number; lastScore: number; lastHits: number; bestScore: number;
    unlocks: string[]; paint: string; debris: number; replay: { active: boolean; ready: boolean; samples: number; clipSamples: number };
    gate: number; delta: number | null; lastLap: number; bestLap: number };
  car: { x: number; y: number; z: number };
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
  lighting: { progress: number; mode: string; headlights: boolean };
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

async function dirtLap(game: Frame, line: 'center' | 'high' | 'targets' = 'center') {
  // Steer ten metres ahead on a concentric line through both banks.
  // The inside line aims at both stacks. The outside line takes the high lip.
  return game.evaluate(line=>{
    const api=window as GameWindow;
    const key=(key:string,down:boolean)=>window.dispatchEvent(
      new KeyboardEvent(down?'keydown':'keyup',{key}));
    const read=():State=>JSON.parse(api.render_game_to_text());
    const leg=108, r=line==='targets'?27.5:line==='high'?37.5:32, arc=r*Math.PI;
    function aim(x:number,z:number){
      let d=z<72 ? leg+r*Math.atan2(72-z,360-x) :
        z>180 ? 2*leg+arc+r*Math.atan2(z-180,x-360) :
        x<360 ? 180-z : leg+arc+z-72;
      d=(d+10)%(2*(leg+arc));
      if(d<leg)return [360-r,180-d];
      if(d<leg+arc)return [360-r*Math.cos((d-leg)/r),72-r*Math.sin((d-leg)/r)];
      if(d<2*leg+arc)return [360+r,72+d-leg-arc];
      const a=(d-2*leg-arc)/r;
      return [360+r*Math.cos(a),180+r*Math.sin(a)];
    }
    let peak=0,airtime=0,landings=0,previous=read().dirt.landedAt,driving=true;
    let apex=-Infinity, entrySpeed=0, entryScore=0, clean=0, score=0, debris=0;
    const gates=new Set<number>(), compared=new Set<number>();
    key('w',true);
    for(let tick=0;tick<485;tick++){
      const s=read(), {x,z,heading}=s.player;
      const [tx,tz]=aim(x,z);
      const delta=Math.atan2(x-tx,z-tz)-heading;
      const error=Math.atan2(Math.sin(delta),Math.cos(delta));
      key('a',error>.032);
      key('d',error<-.032);
      const j=s.dirt;
      if(!gates.has(1)&&x<360&&z>=150) {
        entrySpeed=s.speed;
        entryScore=j.score;
      }
      if(x<360&&z<150&&z>90)apex=Math.max(apex,s.car.y);
      clean=Math.max(clean,j.clean);
      score=Math.max(score,j.score);
      debris=Math.max(debris,j.debris);
      if(j.airborne && peak===0){
        key('e',true);key('e',false);
        key('k',true);key('k',false);
        api.advanceTime(0);
        driving=read().driving;
      }
      gates.add(j.gate);
      if(Number.isFinite(j.delta))compared.add(j.gate);
      peak=Math.max(peak,j.height);
      airtime=Math.max(airtime,j.time);
      if(j.landedAt>previous){landings++;previous=j.landedAt}
      if(gates.has(4)&&j.gate===0&&j.lastLap>0)break;
      api.advanceTime(80,false);
    }
    for(const k of ['w','a','d'])key(k,false);
    return {peak,airtime,driving,landings,gates:[...gates],compared:[...compared],apex,entrySpeed,entryScore,clean,score,debris,finish:read().dirt};
  },line);
}

function expectStandardLap(run: Awaited<ReturnType<typeof dirtLap>>, vehicle: Vehicle) {
  expect(run.finish.vehicle).toBe(vehicle);
  expect(run.driving).toBe(true);
  expect(run.peak).toBeGreaterThan(3);
  expect(run.airtime).toBeGreaterThan(1);
  expect(run.landings).toBeGreaterThanOrEqual(3);
  expect(run.gates).toEqual([0,1,2,3,4]);
  expect(run.finish.bestLap).toBeGreaterThan(10);
  expect(run.finish.bestLap).toBeLessThan(40);
  expect(run.finish.best).toBeGreaterThan(20);
  expect(run.score).toBeGreaterThan(0);
  expect(run.finish).toMatchObject({score:0,hits:0,clean:0,lastScore:run.score});
}

async function reloadTrack(page: Page) {
  await page.reload({waitUntil:'domcontentloaded'});
  await page.frameLocator('iframe.player-frame').locator('#dirt-btn').click();
  return page.frames().find(f=>f.url().startsWith(mount+'games/Coastal-Dreams/'))!;
}

test('Pacific Dirt launches the monster truck, times a clockwise lap and restores the road SUV', async ({ page }) => {
  test.setTimeout(180_000);
  const { game, errors } = await openGame(page);
  await game.locator('#dirt-btn').click();
  expect(await snapshot(game)).toMatchObject({mode:'play',driving:true,speed:0,player:{x:328,z:180},
    dirt:{vehicle:'monster',onDirt:true,airborne:false}});
  await expect(game.locator('#chapter-title')).toContainText('Pacific Dirt');
  const run = await dirtLap(game);
  expectStandardLap(run, 'monster');
  expect(run.finish).toMatchObject({lastHits:0,unlocks:['sunset']});
  await page.keyboard.press('x');
  const high = await dirtLap(game, 'high');
  expectStandardLap(high, 'monster');
  expect(Math.abs(high.entrySpeed - run.entrySpeed)).toBeLessThan(.75);
  expect(run.compared).toEqual([]);
  expect(high.compared).toEqual([1,2,3,4]);
  expect(high.apex - run.apex).toBeGreaterThanOrEqual(.5);
  await page.keyboard.press('x');
  expect(await snapshot(game)).toMatchObject({player:{x:328,z:180},speed:0,
    dirt:{vehicle:'monster',elapsed:null,bestLap:high.finish.bestLap}});
  await page.keyboard.press('h');
  const home=await snapshot(game);
  expect(home.driving).toBe(false);
  expect(home.dirt.vehicle).toBe('suv');
  expect(home.player.x).toBeLessThan(-6);
  expect(home.player.z).toBeGreaterThan(103);
  expect(home.player.z).toBeLessThan(126);
  await page.keyboard.press('e');
  await page.keyboard.down('w');
  await game.evaluate(() => (window as GameWindow).advanceTime(900, false));
  await page.keyboard.up('w');
  const road = await snapshot(game);
  expect(road).toMatchObject({driving:true,dirt:{vehicle:'suv',onDirt:false}});
  expect(road.player.z).toBeGreaterThan(home.car.z + 2);
  await page.keyboard.press('h');
  await page.keyboard.press('Tab');
  await game.locator('#world-map').getByRole('button',{name:'Drive track'}).click();
  expect(await snapshot(game)).toMatchObject({mode:'play',driving:true,player:{x:328,z:180},dirt:{vehicle:'monster'}});
  const restored=await snapshot(await reloadTrack(page));
  expect(restored.dirt).toMatchObject({vehicle:'monster',bestLap:high.finish.bestLap,best:high.finish.best});
  expect(errors).toEqual([]);
});

test.describe('Coastal touch driving', () => {
  test.use({hasTouch:true,viewport:{width:390,height:844}});
  test('holds throttle and steering independently and cancels both safely', async ({page}) => {
    test.setTimeout(120_000);
    const {game,errors}=await openGame(page);
    await game.locator('#dirt-btn').tap();
    const step=(ms:number)=>game.evaluate(n=>(window as GameWindow).advanceTime(n,false),ms);
    const input=await page.context().newCDPSession(page);
    async function finger(key:string,id:number){
      const rect=await game.locator('[data-key="'+key+'"]').boundingBox();
      if(!rect)throw Error('Touch control missing '+key);
      return {id,x:rect.x+rect.width/2,y:rect.y+rect.height/2};
    }
    const w=await finger('w',0),d=await finger('d',1);
    await input.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[w]});
    await step(400);
    await input.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[w,d]});
    await step(250);
    const turning=await snapshot(game);
    expect(turning.speed).toBeGreaterThan(4);
    expect(turning.player.heading).toBeLessThan(-.05);
    await input.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]});
    await step(450);
    expect((await snapshot(game)).speed).toBeLessThan(turning.speed);
    await game.locator('[data-key="x"]').tap();
    expect((await snapshot(game)).speed).toBe(0);
    await game.locator('[data-key="k"]').tap();
    expect((await snapshot(game)).dirt.vehicle).toBe('suv');
    await expect(game.locator('#pause-btn')).toBeVisible();
    expect(errors).toEqual([]);
  });
});

test('Pacific Dirt keeps legacy SUV records separate and ignores an infield landing', async ({ page }) => {
  test.setTimeout(180_000);
  await page.addInitScript(key => {
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({lap:47,jump:4}));
  }, dirtKey);
  const { game, errors } = await openGame(page);
  await game.locator('#dirt-btn').click();
  expect((await snapshot(game)).dirt).toMatchObject({vehicle:'monster',bestLap:0,best:0});
  await page.keyboard.press('k');
  expect((await snapshot(game)).dirt).toMatchObject({vehicle:'suv',bestLap:47,best:4});

  // Turn right before the lip to land in the infield, outside the timed corridor.
  const miss = await game.evaluate(() => {
    const api = window as GameWindow;
    const key = (key:string, down:boolean) => window.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{key}));
    key('w',true);
    let steering=false;
    for(let i=0;i<360;i++) {
      const s: State = JSON.parse(api.render_game_to_text());
      if(s.dirt.landedAt>=0) break;
      if(!steering && s.player.z<=157) {key('d',true);steering=true;}
      api.advanceTime(16,false);
    }
    key('w',false);
    key('d',false);
    return JSON.parse(api.render_game_to_text()) as State;
  });
  expect(miss.player.x).toBeGreaterThan(338.1);
  expect(miss.player.x).toBeLessThan(381.9);
  expect(miss.dirt.last).toBeGreaterThan(4);
  expect(miss.dirt).toMatchObject({onDirt:true,valid:false,best:4,bestLap:47,score:0,hits:0});
  expect(await game.evaluate(key => JSON.parse(localStorage.getItem(key)!), dirtKey)).toMatchObject({lap:47,jump:4});
  await page.keyboard.press('x');
  expect((await snapshot(game)).dirt).toMatchObject({vehicle:'suv',elapsed:null,gate:0,best:4});
  const run = await dirtLap(game);
  expectStandardLap(run, 'suv');
  expect(run.clean).toBeLessThan(3);
  await page.keyboard.press('x');
  await page.keyboard.press('k');
  expect((await snapshot(game)).dirt).toMatchObject({vehicle:'monster',bestLap:0,best:0});
  const reloaded = await reloadTrack(page);
  await page.keyboard.press('k');
  expect((await snapshot(reloaded)).dirt).toMatchObject({vehicle:'suv',bestLap:run.finish.bestLap,best:run.finish.best});
  expect(errors).toEqual([]);
});

test('Pacific Dirt target lap unlocks the trophy truck and replay cannot change the result', async ({ page }) => {
  test.setTimeout(180_000);
  const { game, errors } = await openGame(page);
  await game.locator('#dirt-btn').click();
  const run = await dirtLap(game, 'targets');
  expectStandardLap(run, 'monster');
  expect(run.entryScore).toBe(50);
  expect(run.clean).toBe(3);
  expect(run.debris).toBeGreaterThan(0);
  expect(run.debris).toBeLessThanOrEqual(64);
  expect(run.finish).toMatchObject({lastHits:2,unlocks:['sunset','trophy'],replay:{ready:true,active:false}});

  const liveState = () => game.evaluate(() => {
    const { player, car, speed, dirt, chapter }: State = JSON.parse((window as GameWindow).render_game_to_text());
    return { player, car, speed, dirt, progress:chapter.progress, saved:{...localStorage} };
  });
  const before = await liveState();
  for(const skip of [false,false,true]) {
    await page.keyboard.press('y');
    await game.evaluate(() => (window as GameWindow).advanceTime(400));
    const playing = await snapshot(game);
    expect(playing.dirt.replay.active).toBe(true);
    expect(playing.dirt.elapsed).toBe(before.dirt.elapsed);
    expect(playing.player).toEqual(before.player);
    expect(playing.car).not.toEqual(before.car);
    if(skip) {
      await page.keyboard.press('y');
    } else {
      // Stop on the very frame playback ends, before another live tick.
      await game.evaluate(() => {
        const api = window as GameWindow;
        for(let i=0;i<1100 && JSON.parse(api.render_game_to_text()).dirt.replay.active;i++) api.advanceTime(16,false);
      });
    }
    expect(await liveState()).toEqual(before);
  }
  await page.keyboard.press('x');
  await page.keyboard.press('u');
  await page.keyboard.press('k');
  await page.keyboard.press('k');
  expect((await snapshot(game)).dirt).toMatchObject({vehicle:'trophy',paint:'sunset',bestLap:0});
  const trophy = await dirtLap(game);
  expectStandardLap(trophy, 'trophy');
  const reloaded = await reloadTrack(page);
  expect((await snapshot(reloaded)).dirt).toMatchObject({vehicle:'trophy',paint:'sunset',
    bestLap:trophy.finish.bestLap,unlocks:['sunset','trophy']});
  await page.keyboard.press('h');
  await page.keyboard.press('j');
  await reloaded.locator('#erase-progress').click();
  await reloaded.locator('#erase-yes').click();
  const reset = await snapshot(await reloadTrack(page));
  expect(reset.dirt).toMatchObject({vehicle:'monster',paint:'stock',bestLap:0,best:0,bestScore:0,unlocks:[]});
  expect(errors).toEqual([]);
});

test('Pacific Dirt handles low speed, boost, invalid laps and blocked saves', async ({ page }) => {
  test.setTimeout(150_000);
  await page.addInitScript(({saveKey,dirtKey}) => {
    localStorage.setItem(saveKey, JSON.stringify({version:1,upgrades:['boost']}));
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function(key, value) {
      if (key===saveKey || key.startsWith(dirtKey)) throw new DOMException('Storage unavailable','QuotaExceededError');
      write.call(this,key,value);
    };
  }, {saveKey,dirtKey});
  const { game, errors } = await openGame(page);
  await game.locator('#dirt-btn').click();
  const step = (ms: number) => game.evaluate(n => (window as GameWindow).advanceTime(n,false),ms);
  await page.keyboard.down('w');
  await step(350);
  await page.keyboard.up('w');
  await step(1300);
  expect((await snapshot(game)).dirt).toMatchObject({airborne:false,last:0,valid:false});
  await page.keyboard.press('x');
  await page.keyboard.down('Shift');
  await page.keyboard.down('w');
  await step(2000);
  expect((await snapshot(game)).speed).toBeGreaterThan(23);
  await step(650);
  const jump = await snapshot(game);
  expect(jump.dirt).toMatchObject({valid:true,airborne:true});
  await page.keyboard.press('p');
  await step(500);
  expect((await snapshot(game)).dirt).toEqual(jump.dirt);
  await page.keyboard.press('p');
  await page.keyboard.press('x');
  await page.keyboard.up('w');
  await page.keyboard.up('Shift');
  await step(100);
  expect(await snapshot(game)).toMatchObject({speed:0,dirt:{airborne:false,valid:false,score:0,best:0}});
  await page.keyboard.down('w');
  await step(2100);
  await page.keyboard.up('w');
  expect((await snapshot(game)).dirt.valid).toBe(true);
  await page.keyboard.press('Tab');
  await game.locator('#world-map [data-route="0"]').click();
  await step(16);
  expect((await snapshot(game)).dirt).toMatchObject({valid:false,elapsed:null,lastLap:0,score:0});
  await page.keyboard.press('x');
  const run = await dirtLap(game);
  expectStandardLap(run,'monster');
  expect(run.finish.unlocks).toEqual(['sunset']);
  expect(await game.evaluate(key => localStorage.getItem(key), dirtKey+'-monster')).toBeNull();
  expect(errors).toEqual([]);
});

test('Alive advances the outdoor clock, brings on headlights and respects manual daylight', async ({page}) => {
  const {game,errors}=await openGame(page);
  await game.locator('#free-btn').evaluate((b:HTMLButtonElement)=>b.click());
  const start=await snapshot(game);
  expect(start.lighting.progress).toBeLessThan(.01);
  await game.evaluate(()=>(window as GameWindow).advanceTime(120000,false));
  expect((await snapshot(game)).lighting.progress).toBeCloseTo(.5,2);
  await expect(game.locator('#coast-time')).toHaveText('5:30 PM');
  await game.evaluate(()=>(window as GameWindow).advanceTime(121000));
  expect((await snapshot(game)).lighting).toMatchObject({mode:'dusk',headlights:true,progress:1});
  await game.evaluate(()=>window.dispatchEvent(new KeyboardEvent('keydown',{key:'n'})));
  expect((await snapshot(game)).lighting.mode).toBe('day');
  expect(errors).toEqual([]);
});

test('California Dreaming connects Golden Road to Moonlight and runs a scored 101 sprint',async({page})=>{
  test.setTimeout(160000);
  const {game,errors}=await openGame(page);
  await game.locator('#free-btn').click();
  await page.keyboard.press('e');
  await page.keyboard.press('Tab');
  await game.locator('[data-route="7"]').click();
  await game.evaluate(()=>(window as GameWindow).advanceTime(450,false));
  await drive(game,[...outbound.slice(0,8),[-9,400,5],[-33,404,6],[-113,404,14],[-326,403,18],[-800,395,19],[-913,393,11],[-927,386,6],[-927,330,9],[-927,45,17],[-930,33,6],[-957,31,8],[-1089,30,11]]);
  await game.evaluate(()=>(window as GameWindow).advanceTime(30));
  expect((await snapshot(game)).player.x).toBeLessThan(-1080);
  await page.screenshot({path:test.info().outputPath('beach.png')});
  await page.keyboard.press('Tab');
  await game.locator('[data-coast="race"]').click();
  await page.keyboard.down('w');
  await game.evaluate(()=>(window as GameWindow).advanceTime(32000,false));
  await page.keyboard.up('w');
  const result=await snapshot(game);
  expect(result).toMatchObject({coast:{kind:null,outcome:expect.stringContaining('won')}});
  expect(result.chapter.progress.cash).toBeGreaterThanOrEqual(700);
  await page.keyboard.press('h');
  expect((await snapshot(game)).driving).toBe(false);
  expect(errors).toEqual([]);
});
