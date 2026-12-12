import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

const capture = process.env.YAKUSOKU_CAPTURE_DEMO;

async function screenshot(page: Page, name: string) {
  if (!capture) return;
  await mkdir(capture, { recursive: true });
  await page.screenshot({ path: join(capture, name + '.png'), animations: 'disabled' });
}

test('room outage, guarantee edit, and verified reopening use the same baseline', async ({ page }) => {
  const errors: string[] = [];
  const outside: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.route('**/*', (route) => {
    if (['127.0.0.1', 'localhost'].includes(new URL(route.request().url()).hostname)) return route.continue();
    outside.push(route.request().url());
    return route.abort();
  });
  await page.goto('/');
  const switch301 = page.getByRole('switch', { name: 'Room 301 in service' });
  const decision = page.getByRole('region', { name: 'Tonight’s decision' });
  const drawer = page.getByRole('dialog');
  const verifyStart = Date.now();
  await expect(switch301).not.toBeChecked();
  await expect(page.getByRole('banner').getByRole('button')).toHaveText(['Reset demo', 'View graph']);
  await expect(page.locator('link[rel="icon"]')).toHaveAttribute('href', '/assets/yakusoku-mark.svg');
  const logo = page.locator('.brand-mark');
  await expect(logo).toHaveJSProperty('complete', true);
  expect(await logo.evaluate((mark) => (mark as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  await expect(page.getByText(/Booking preview|Before check-in|Fictional property|Room reassignment preview/)).toHaveCount(0);
  await expect(decision.getByRole('heading', { name: 'Can Aya take room 102?' })).toBeVisible();
  await expect(page.getByRole('article', { name: 'Room 102' }).getByText('Empty')).toBeVisible();
  const board = page.getByRole('region', { name: 'Room board' });
  await expect(board.locator('.floor-row')).toHaveCount(3);
  await expect(board.getByRole('article')).toHaveCount(6);
  const availableInk = await board.getByRole('article', { name: 'Room 102' }).locator('.room-number')
    .evaluate((number) => getComputedStyle(number).color);
  for (const number of ['101', '201']) {
    const occupied = board.getByRole('article', { name: 'Room ' + number });
    await expect(occupied.getByText('Occupied', { exact: true })).toBeVisible();
    await expect(occupied.locator('.room-number')).toHaveCSS('color', availableInk);
    await expect(occupied.getByRole('switch')).toHaveCount(0);
  }
  const opening = await decision.boundingBox();
  const rooms = await page.getByRole('region', { name: 'Room board' }).boundingBox();
  expect(opening && opening.y + opening.height).toBeLessThan(768);
  expect(rooms && rooms.y + rooms.height).toBeLessThan(768);

  await decision.getByRole('button', { name: 'Find a plan' }).click();
  await expect(decision.getByRole('heading', { name: 'Valid room plan' })).toBeVisible();
  await expect(decision.getByText('1 of 6 assignments keeps every guarantee.')).toBeVisible();
  await expect(decision.getByRole('list', { name: 'Proposed room assignments' }).locator('li')).toHaveCount(3);
  for (const route of ['Room 301 to 302', 'Room 302 to 202', 'Room 202 to 102']) {
    await expect(decision.locator('[aria-label="' + route + '"]')).toBeVisible();
  }
  await expect(decision.getByRole('button', { name: /Chika’s bathtub preference is unmet/ })).toBeVisible();
  if (process.env.YAKUSOKU_EXPECT_NEO4J === '1') {
    await expect(page.getByLabel('Room matching status').getByText('Neo4j matching')).toBeVisible();
    await page.getByRole('button', { name: 'View graph' }).click();
    const graph = page.getByRole('dialog', { name: 'Room graph' });
    await expect(graph.getByText('Recorded from Neo4j')).toBeVisible();
    await graph.getByRole('button', { name: 'Aya', exact: true }).click();
    await expect(graph.getByText('Eligible rooms · 302')).toBeVisible();
    await expect(graph.locator('.graph-lines > path.highlight')).not.toHaveCount(0);
    await graph.getByRole('button', { name: 'Close graph' }).click();
  }
  await screenshot(page, 'a-recovery');

  await page.getByRole('button', { name: 'View Aya’s messages' }).click();
  await expect(drawer.locator('.promise-line blockquote')).toHaveText('We guarantee a room on the third floor.');
  await page.keyboard.press('Escape');
  await expect(drawer).toHaveCount(0);
  await decision.getByRole('button', { name: 'Compare with original' }).click();
  await expect(page.getByRole('article', { name: 'Room 302' }).getByText('Proposed Aya')).toBeVisible();

  await decision.getByRole('button', { name: /Chika’s bathtub preference is unmet/ }).click();
  await expect(drawer.getByText('We have noted your preference. It depends on availability that day.')).toBeVisible();
  await drawer.getByRole('button', { name: 'Use guaranteed reply' }).click();
  await expect(drawer.locator('blockquote').last()).toHaveText('We guarantee a room with a bathtub.');
  await expect(drawer.getByText('Not analyzed')).toBeVisible();
  await drawer.getByRole('button', { name: 'Find a plan' }).click();
  await expect(decision.getByRole('heading', { name: 'No valid plan' })).toBeVisible();
  await expect(decision.getByText('Only 2 rooms qualify for these 3 guests.')).toBeVisible();
  await expect(decision.getByText('Shortfall of 1', { exact: true })).toBeVisible();
  await expect(decision.getByRole('list', { name: 'Proposed room assignments' })).toHaveCount(0);
  await expect(decision.getByText('Aya needs the third floor. Ben and Chika need a bathtub.')).toBeVisible();
  const apologies = decision.getByRole('region', { name: 'Guests to apologize to' });
  const ayaApology = apologies.getByRole('button', { name: /^Aya/ });
  await expect(apologies.getByRole('button')).toHaveCount(1);
  await expect(ayaApology).toContainText('Unmet guarantee · Third floor');
  await expect(ayaApology).toContainText('Fallback room 102');
  await expect(decision.getByRole('status')).toContainText('The fallback calls for an apology to Aya.');
  await expect(switch301).not.toBeChecked();
  if (process.env.YAKUSOKU_EXPECT_NEO4J === '1') {
    await expect(page.getByLabel('Room matching status').getByText('Neo4j matching')).toBeVisible();
  }
  await screenshot(page, 'b-conflict');

  await ayaApology.click();
  await expect(drawer.locator('.promise-line blockquote')).toHaveText('We guarantee a room on the third floor.');
  await drawer.getByRole('button', { name: 'Chika', exact: true }).click();
  await expect(drawer.locator('.promise-line blockquote')).toHaveText('We guarantee a room with a bathtub.');
  await drawer.getByRole('button', { name: 'Back to desk' }).click();
  await decision.getByRole('button', { name: 'Check whether 301 can reopen' }).click();
  await expect(switch301).not.toBeChecked();
  const start = Date.now();
  const request = page.waitForRequest((request) => request.url().endsWith('/api/analyze') && request.method() === 'POST');
  await decision.getByRole('button', { name: 'Reopen 301', exact: true }).click();
  expect((await request).postDataJSON().cache_only).toBe(true);
  await expect(decision.getByRole('heading', { name: 'Valid room plan' })).toBeVisible();
  const reopenMs = Date.now() - start;
  await expect(decision.getByText('2 of 24 assignments keep every guarantee.')).toBeVisible();
  await expect(apologies).toHaveCount(0);
  await expect(decision.getByText('Room changes', { exact: true }).locator('..')).toHaveText('0Room changes');
  await expect(decision.getByText('Guarantees kept', { exact: true }).locator('..')).toHaveText('3Guarantees kept');
  for (const route of ['Room 301 to 301', 'Room 302 to 302', 'Room 202 to 202']) {
    await expect(decision.locator('[aria-label="' + route + '"]')).toBeVisible();
  }
  if (process.env.YAKUSOKU_EXPECT_NEO4J === '1') {
    await expect(page.getByLabel('Room matching status').getByText('Neo4j matching')).toBeVisible();
  }
  await screenshot(page, 'c-reopened');
  await expect(page.getByRole('combobox', { name: 'Scenario' })).toHaveValue('01');
  expect(outside).toEqual([]);
  expect(errors).toEqual([]);
  console.log('A → B → C browser sequence ' + (Date.now() - verifyStart) + ' ms · room-only update ' + reopenMs + ' ms');
});

test('clarification, keyboard evidence, and two resets', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('combobox', { name: 'Scenario' }).selectOption('06');
  const find = page.getByRole('button', { name: 'Find a plan' });
  await find.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Did the hotel confirm the bathtub or breakfast?' })).toBeVisible();
  await expect(page.getByText('Awaiting clarification')).toBeVisible();
  await expect(page.getByRole('list', { name: 'Proposed room assignments' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Review Chika’s messages' }).focus();
  await page.keyboard.press('Space');
  const drawer = page.getByRole('dialog');
  await expect(drawer.locator('.question-line blockquote')).toHaveText('We could arrange only one of the two.');
  await expect(drawer.getByRole('button', { name: 'Use guaranteed reply' })).toHaveCount(0);
  await page.keyboard.press('Escape');
  const reset = page.getByRole('button', { name: 'Reset demo' });
  await reset.focus();
  await page.keyboard.press('Enter');
  await reset.click();
  await expect(page.getByRole('combobox', { name: 'Scenario' })).toHaveValue('01');
  await expect(page.getByRole('heading', { name: 'Can Aya take room 102?' })).toBeVisible();
  await expect(page.getByText('Not analyzed', { exact: true })).toHaveCount(3);
});

test('uncached analysis is above the fold and available after editing in the drawer', async ({ page }) => {
  await page.route('**/api/health', async (route) => {
    const response = await route.fetch();
    const body = await response.json();
    body.nebius.configured = true;
    await route.fulfill({ response, json: body });
  });
  await page.route('**/api/analyze', async (route) => {
    const payload = route.request().postDataJSON();
    const response = await route.fetch({ postData: { ...payload, mode: 'rehearsal' } });
    await route.fulfill({ response });
  });
  const nextAnalysis = () => page.waitForRequest((request) => request.url().endsWith('/api/analyze') && request.method() === 'POST');
  await page.goto('/');

  const decision = page.getByRole('region', { name: 'Tonight’s decision' });
  const uncached = decision.getByRole('button', { name: 'Run uncached' });
  await expect(uncached).toBeVisible();
  const bounds = await uncached.boundingBox();
  expect(bounds && bounds.y + bounds.height).toBeLessThan(page.viewportSize()!.height);

  const recovery = nextAnalysis();
  await uncached.click();
  expect((await recovery).postDataJSON()).toMatchObject({ mode: 'live', bypass_cache: true });
  await expect(decision.getByRole('heading', { name: 'Valid room plan' })).toBeVisible();

  await page.setViewportSize({ width: 360, height: 760 });
  await page.getByRole('button', { name: 'View Chika’s messages' }).click();
  const drawer = page.getByRole('dialog');
  await expect(drawer).toBeVisible();
  expect(await drawer.evaluate((element) => element.scrollWidth)).toBe(360);
  await drawer.getByRole('button', { name: 'Use guaranteed reply' }).click();
  const blocked = nextAnalysis();
  await drawer.getByRole('button', { name: 'Run uncached' }).click();
  expect((await blocked).postDataJSON()).toMatchObject({ mode: 'live', bypass_cache: true });
  await expect(drawer).toHaveCount(0);
  await expect(decision.getByRole('heading', { name: 'No valid plan' })).toBeVisible();
});

test('reset and availability controls supersede a delayed response', async ({ page }) => {
  let release = () => {};
  let signalArrived = () => {};
  let signalFinished = () => {};
  let requests = 0;
  const gate = new Promise<void>((resolve) => { release = resolve; });
  const arrived = new Promise<void>((resolve) => { signalArrived = resolve; });
  const finished = new Promise<void>((resolve) => { signalFinished = resolve; });
  await page.route('**/api/analyze', async (route) => {
    requests += 1;
    const response = await route.fetch();
    signalArrived();
    await gate;
    await route.fulfill({ response }).catch(() => {});
    signalFinished();
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Find a plan' }).click();
  await arrived;
  await expect(page.getByRole('button', { name: 'Analyzing…' })).toBeDisabled();
  const room = page.getByRole('switch', { name: 'Room 301 in service' });
  await room.click();
  await expect(room).toBeChecked();
  await page.getByRole('button', { name: 'Reset demo' }).click();
  release();
  await finished;
  await expect(room).not.toBeChecked();
  await expect(page.getByRole('heading', { name: 'Can Aya take room 102?' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Valid room plan' })).toHaveCount(0);
  expect(requests).toBe(1);
});

test('narrow layout and editable Japanese, with explicit recovery for unsampled text', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 760 });
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
  await page.getByRole('combobox', { name: 'Language' }).selectOption('ja');
  await page.getByRole('button', { name: 'チカ様のメッセージを表示' }).click();
  const drawer = page.getByRole('dialog');
  await expect(drawer.locator('blockquote[lang="ja"]')).toHaveCount(2);
  expect(await drawer.evaluate((element) => element.scrollWidth)).toBe(360);
  const edited = 'バスタブ付きのお部屋をお手配します。\nご到着をお待ちしております。';
  await drawer.getByRole('button', { name: 'ホテルのメッセージ2を編集' }).click();
  await drawer.getByRole('textbox', { name: 'メッセージ本文' }).fill(edited);
  await drawer.getByRole('button', { name: '保存', exact: true }).click();
  await expect(drawer.locator('blockquote').last()).toHaveJSProperty('textContent', edited);
  await expect(drawer.getByText('It depends on availability that day.', { exact: false })).toHaveCount(0);
  await drawer.getByRole('button', { name: 'フロントに戻る' }).click();
  await page.getByRole('banner').getByRole('combobox', { name: '表示言語' }).selectOption('en');
  await page.getByRole('button', { name: 'View Chika’s messages' }).click();
  await expect(drawer.getByText('Choose Japanese in the menu to read this message.')).toBeVisible();
  await expect(drawer.locator('blockquote[lang="ja"]')).toHaveCount(0);
  await drawer.getByRole('button', { name: 'Back to desk' }).click();
  await page.getByRole('banner').getByRole('combobox', { name: 'Language' }).selectOption('ja');
  await page.getByRole('button', { name: 'チカ様のメッセージを表示' }).click();
  await expect(drawer.locator('blockquote').last()).toHaveJSProperty('textContent', edited);
  await drawer.getByRole('button', { name: '配室を確認' }).click();
  await expect(page.getByRole('heading', { name: 'ライブ分析が必要です' })).toBeVisible();
  await expect(page.getByRole('list', { name: 'Proposed room assignments' })).toHaveCount(0);
  await page.getByRole('button', { name: 'サンプルに戻す' }).click();
  await page.getByRole('combobox', { name: '表示言語' }).selectOption('en');
  await expect(page.getByRole('heading', { name: 'Can Aya take room 102?' })).toBeVisible();
  await page.getByRole('button', { name: 'Find a plan' }).click();
  await expect(page.getByRole('heading', { name: 'Valid room plan' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
});

test('live failure clears the plan and only resumes rehearsal on request', async ({ page }) => {
  const modes: string[] = [];
  await page.route('**/api/analyze', async (route) => {
    const payload = route.request().postDataJSON();
    modes.push(payload.mode);
    if (payload.mode === 'live') {
      return route.fulfill({ status: 504, json: {
        code: 'inference_timeout', description: 'Nebius timed out reading these messages.',
        retry: true, rehearsal: true,
      } });
    }
    return route.continue();
  });
  await page.goto('/');
  const decision = page.getByRole('region', { name: 'Tonight’s decision' });
  await decision.getByRole('button', { name: 'Find a plan' }).click();
  await expect(decision.getByRole('heading', { name: 'Valid room plan' })).toBeVisible();
  const mode = page.getByRole('combobox', { name: 'Extraction mode' });
  await mode.selectOption('live');
  await expect(decision.getByRole('list', { name: 'Proposed room assignments' })).toHaveCount(0);
  await page.getByRole('button', { name: 'View graph' }).click();
  const graph = page.getByRole('dialog', { name: 'Room graph' });
  await graph.getByRole('button', { name: 'Find a plan' }).click();
  await expect(graph.getByRole('alert')).toHaveText('Nebius timed out reading these messages.');
  await expect(graph.getByText('Local room graph')).toBeVisible();
  await graph.getByRole('button', { name: 'Back to desk' }).click();
  await expect(decision.getByRole('heading', { name: 'Couldn’t complete the analysis' })).toBeVisible();
  await expect(decision.getByRole('button', { name: 'Retry' })).toBeVisible();
  expect(modes).toEqual(['rehearsal', 'live']);
  await decision.getByRole('button', { name: 'Use rehearsal data' }).click();
  await expect(mode).toHaveValue('rehearsal');
  await expect(decision.getByRole('heading', { name: 'Valid room plan' })).toBeVisible();
  expect(modes).toEqual(['rehearsal', 'live', 'rehearsal']);
});

test('only the language menu switches the desk, chat and graph language', async ({ page }) => {
  await page.goto('/');
  const desk = page.getByRole('region', { name: 'Tonight’s decision' });
  await desk.getByRole('button', { name: 'Find a plan' }).click();
  await expect(desk.getByRole('heading', { name: 'Valid room plan' })).toBeVisible();
  await page.getByRole('combobox', { name: 'Language' }).selectOption('ja');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ja');
  await expect(page.getByRole('heading', { name: '配室案が見つかりました' })).toBeVisible();
  await page.getByRole('button', { name: 'ベン様のメッセージを表示' }).click();
  const drawer = page.getByRole('dialog');
  await expect(drawer.getByText('お部屋にはバスタブがありますか？')).toBeVisible();
  await expect(drawer.getByText('Does the room have a bathtub?')).toHaveCount(0);
  const guestBubble = drawer.locator('.message-row-guest .message');
  const hotelBubble = drawer.locator('.message-row-hotel .message');
  await expect(hotelBubble.locator('blockquote')).toHaveText('はい。バスタブ付きのお部屋を確約いたします。');
  const left = await guestBubble.boundingBox();
  const right = await hotelBubble.boundingBox();
  expect(left!.x + left!.width / 2).toBeLessThan(right!.x + right!.width / 2);
  await expect(drawer.getByRole('button', { name: /原文を表示|英訳を表示|日本語訳/ })).toHaveCount(0);
  await guestBubble.getByRole('button', { name: 'ベンのメッセージ1を編集' }).click();
  await expect(drawer.getByRole('textbox', { name: 'メッセージ本文' })).toHaveValue('Does the room have a bathtub?');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ja');
  await drawer.getByRole('button', { name: 'キャンセル' }).click();
  await drawer.getByRole('button', { name: 'フロントに戻る' }).click();
  await page.getByRole('banner').getByRole('combobox', { name: '表示言語' }).selectOption('en');
  await page.getByRole('button', { name: 'View Ben’s messages' }).click();
  await expect(drawer.getByText('Does the room have a bathtub?')).toBeVisible();
  await expect(drawer.getByText('お部屋にはバスタブがありますか？')).toHaveCount(0);
  await expect(drawer.getByRole('button', { name: /view original|translation/i })).toHaveCount(0);
  await drawer.getByRole('button', { name: 'Back to desk' }).click();
  await page.getByRole('button', { name: 'View graph' }).click();
  await expect(page.getByRole('dialog', { name: 'Room graph' }).getByText('Local room graph')).toBeVisible();
  await page.getByRole('button', { name: 'Close graph' }).click();
  await page.getByRole('combobox', { name: 'Language' }).selectOption('ja');
  await page.reload();
  await expect(page.getByRole('combobox', { name: '表示言語' })).toHaveValue('ja');
});

test('the graph stays visible before analysis and with an older room-check response', async ({ page }) => {
  await page.route('**/api/analyze', async (route) => {
    const response = await route.fetch();
    const body = await response.json();
    delete body.graph;
    body.sources.matching = 'neo4j';
    await route.fulfill({ response, json: body });
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'View graph' }).click();
  const graph = page.getByRole('dialog', { name: 'Room graph' });
  await expect(graph.getByText('Local room graph')).toBeVisible();
  await expect(graph.getByRole('button', { name: 'Room 201 Occupied' })).toBeVisible();
  await graph.getByRole('button', { name: 'Find a plan' }).click();
  await expect(graph.getByRole('button', { name: 'Third floor Guaranteed' })).toBeVisible();
  await expect(graph.getByText('Local room graph')).toBeVisible();
  await graph.getByRole('button', { name: 'Aya', exact: true }).click();
  await expect(graph.getByText('Eligible rooms · 302')).toBeVisible();
});
