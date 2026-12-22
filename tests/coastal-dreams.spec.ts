import { expect, test, type Frame, type Page } from '@playwright/test';
import * as path from 'node:path';

const mount = 'https://game-hub.example/Game-Hub-App/';
const saveKey = 'coastal-dreams-progress-v1';
type State = {
  mode: string;
  driving: boolean;
  blockHomes: number;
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
  [-13, 316, 6], [-5, 297, 8], [-4, 230, 10], [-2, 161, 12], [-1.33, 128, 7],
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
  expect(await snapshot(game)).toMatchObject({ photo: true, player: { x: 6.3, z: 122.4 } });
  await page.keyboard.down('w');
  await game.evaluate(() => (window as GameWindow).advanceTime(4950, false));
  await page.keyboard.up('w');
  await page.keyboard.press('o');
  const door = await snapshot(game);
  expect(Math.hypot(door.player.x - 20.2, door.player.z - 127.5)).toBeLessThan(2.4);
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
    expect(await snapshot(game)).toMatchObject({ photo: true, driving: false, player: { x, z } });
  };
  await nextView(0, 128.45);
  await nextView(6.3, 122.4);
  await nextView(22.2, 121.3);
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
  expect(stopped.player.z).toBeLessThanOrEqual(130.5 - .4);
  expect(stopped.player.z).toBeGreaterThan(130.5 - .4 - .05);
  await nextView(30.6, 121.2);
  await nextView(start.player.x, start.player.z);
  await nextView(0, 128.45);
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
