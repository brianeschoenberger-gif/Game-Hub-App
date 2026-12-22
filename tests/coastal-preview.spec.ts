import { expect, test, type Locator, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import * as path from 'node:path';

const mount = 'https://game-hub.example/Game-Hub-App/';

async function openDetail(page: Page, slug = 'coastal-dreams') {
  await page.route('**/*', async route => {
    const request = route.request();
    const url = new URL(request.url());
    const file = path.resolve(decodeURIComponent(url.pathname.slice('/Game-Hub-App/'.length)));
    if (!url.href.startsWith(mount) || !file.startsWith(process.cwd() + path.sep)) return route.abort();

    // Chromium can request the video header and the end of the file separately.
    const media = /\.(webm|mp4)$/i.exec(file);
    const range = /^bytes=(\d+)-(\d*)$/.exec(request.headers().range ?? '');
    if (!media || !range) return route.fulfill({ path: file });
    const bytes = await readFile(file);
    const start = Number(range[1]);
    const end = Math.min(Number(range[2] || bytes.length - 1), bytes.length - 1);
    if (start > end) return route.fulfill({ status: 416, headers: { 'Content-Range': `bytes */${bytes.length}` } });
    await route.fulfill({
      status: 206, contentType: 'video/' + media[1].toLowerCase(),
      headers: { 'Accept-Ranges': 'bytes', 'Content-Range': `bytes ${start}-${end}/${bytes.length}` },
      body: bytes.subarray(start, end + 1),
    });
  });
  await page.goto(mount + 'game.html?slug=' + slug, { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#game-detail .btn-primary')).toHaveJSProperty('href', mount + 'play.html?slug=' + slug);
  return page.locator('video.coastal-preview');
}

async function expectPlayback(video: Locator) {
  await expect.poll(() => video.evaluate(v => (v as HTMLVideoElement).currentTime), { timeout: 15_000 }).toBeGreaterThan(0);
  expect((await video.evaluate(v => (v as HTMLVideoElement).currentSrc)).startsWith(mount)).toBe(true);
}

test('Coastal Dreams plays a silent local preview and keeps the detail links', async ({ page }) => {
  const video = await openDetail(page);
  await expect(page.getByRole('heading', { name: 'Coastal Dreams: Encinitas' })).toBeVisible();
  await expect(page.locator('#game-detail')).toContainText('Golden Road');
  await expect(page.locator('#game-detail a[href="archive.html"]')).toBeVisible();
  await expect(video).toBeVisible();
  for (const property of ['muted', 'loop', 'playsInline']) await expect(video).toHaveJSProperty(property, true);
  await expectPlayback(video);
  const toggle = page.locator('#preview-toggle');
  await expect(toggle).toHaveAccessibleName('Pause preview');
  await toggle.click();
  await expect(video).toHaveJSProperty('paused', true);
  await expect(toggle).toHaveAccessibleName('Play preview');
  await toggle.click();
  await expect(video).toHaveJSProperty('paused', false);
  await page.getByRole('link', { name: 'Play now' }).click();
  await expect(page).toHaveURL(mount + 'play.html?slug=coastal-dreams');
});

test('mobile reduced motion shows a static poster until the player opts in', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const video = await openDetail(page);
  await expect(video).toBeVisible();
  await video.evaluate(v => {
    const poster = new Image();
    poster.src = (v as HTMLVideoElement).poster;
    return poster.decode();
  });
  await expect(video).toHaveJSProperty('paused', true);
  await expect(video).toHaveJSProperty('currentTime', 0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole('button', { name: 'Play preview' }).click();
  await expectPlayback(video);
});

test('other game details retain their metadata and have no Coastal Dreams preview', async ({ page }) => {
  await openDetail(page, 'combat-lab');
  await expect(page.getByRole('heading', { name: 'Combat Lab' })).toBeVisible();
  await expect(page.locator('#game-detail .meta')).toContainText('5 min');
  await expect(page.locator('.coastal-preview, #preview-toggle')).toHaveCount(0);
});

test('the poster and Play now remain available if the video fails', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const video = await openDetail(page);
  await page.route('**/coastal-dreams.mp4', route => route.abort());
  await page.getByRole('button', { name: 'Play preview' }).click();
  await expect(video).toBeHidden();
  await expect(page.locator('#preview-toggle')).toBeHidden();
  await expect(page.locator('.coastal-scene')).toHaveCSS('background-image', /coastal-dreams\.webp/);
  await expect(page.getByRole('link', { name: 'Play now' })).toBeVisible();
});
