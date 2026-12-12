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
  let checks = 0;
  page.on('pageerror', (error) => errors.push(error.message));
  await page.route('**/*', (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (['127.0.0.1', 'localhost'].includes(url.hostname)) {
      if (url.pathname === '/api/analyze' && request.method() === 'POST') checks += 1;
      return route.continue();
    }
    outside.push(route.request().url());
    return route.abort();
  });
  await page.goto('/');
  const switch301 = page.getByRole('switch', { name: 'Room 301 in service' });
  const decision = page.getByRole('region', { name: 'Assignment check' });
  const drawer = page.getByRole('dialog');
  const verifyStart = Date.now();
  await expect(switch301).not.toBeChecked();
  await expect(page.getByRole('banner').getByRole('button')).toHaveText(['Reset demo', 'View graph']);
  await expect(page.getByRole('banner').getByRole('combobox')).toHaveCount(1);
  await expect(page.getByRole('banner').getByLabel('Message extraction status')).toBeVisible();
  await expect(page.getByRole('banner').getByLabel('Room matching status')).toBeVisible();
  await expect(page.locator('link[rel="icon"]')).toHaveAttribute('href', '/assets/yakusoku-mark.svg');
  const logo = page.locator('.brand-mark');
  await expect(logo).toHaveJSProperty('complete', true);
  expect(await logo.evaluate((mark) => (mark as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  await expect(page.getByText(/Booking preview|Before check-in|Fictional property|Room reassignment preview/)).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'View Aya’s messages' })).toContainText('Room 301 out of service');
  await expect(decision.locator('.decision-body')).toBeHidden();
  await expect(page.getByRole('combobox', { name: 'Assigned guest for room 102' })).toHaveValue('');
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
    await expect(occupied.getByRole('combobox')).toHaveCount(0);
  }
  const opening = await decision.boundingBox();
  const rooms = await page.getByRole('region', { name: 'Room board' }).boundingBox();
  expect(opening && opening.y + opening.height).toBeLessThan(768);
  expect(rooms && rooms.y + rooms.height).toBeLessThan(768);

  await decision.getByRole('button', { name: 'Check assignments' }).click();
  await expect(decision.getByRole('heading', { name: 'Valid room plan' })).toBeVisible();
  await expect(decision.getByText('1 of 6 assignments keeps every guarantee.')).toBeVisible();
  await expect(decision.getByRole('list', { name: 'Proposed room assignments' }).locator('li')).toHaveCount(3);
  for (const route of ['Room 301 to 302', 'Room 302 to 202', 'Room 202 to 102']) {
    await expect(decision.locator('[aria-label="' + route + '"]')).toBeVisible();
  }
  await expect(decision.getByRole('button', { name: 'Chika’s bathtub preference is unmet in this plan.' })).toBeVisible();
  const ayaCard = page.getByRole('button', { name: 'View Aya’s messages' });
  await expect(ayaCard.locator('.commitment-chip')).toHaveText(['Third floor · Guaranteed', 'Bathtub · Preference']);
  await expect(page.getByRole('button', { name: 'View Chika’s messages' }).locator('.commitment-chip.met'))
    .toHaveText('Bathtub · Preference met');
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

  await ayaCard.click();
  await expect(drawer.locator('.promise-line blockquote')).toHaveText('We guarantee a room on the third floor.');
  await expect(drawer.getByText('We’ve noted your bathtub preference. It depends on availability that day.')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(drawer).toHaveCount(0);
  await expect(decision.getByRole('button', { name: 'Preview on board' })).toHaveCount(0);
  await expect(decision.getByRole('button', { name: 'Apply plan' })).toBeVisible();
  await expect(page.getByRole('combobox', { name: 'Assigned guest for room 302' })).toHaveValue('Ben');

  await decision.getByRole('button', { name: /Chika’s bathtub preference is unmet/ }).click();
  await expect(drawer.getByText('Assigned room 202', { exact: true })).toBeVisible();
  await expect(drawer.getByText('Bathtub · Preference met', { exact: true })).toBeVisible();
  await expect(drawer.getByText('We have noted your preference. It depends on availability that day.')).toBeVisible();
  await drawer.getByRole('button', { name: 'Use guaranteed reply' }).click();
  await expect(drawer.locator('blockquote').last()).toHaveText('We guarantee a room with a bathtub.');
  await expect(drawer.getByText('Not analyzed')).toBeVisible();
  await drawer.getByRole('button', { name: 'Check assignments' }).click();
  await expect(decision.getByRole('heading', { name: 'Best available plan' })).toBeVisible();
  await expect(decision.getByText('Only 2 rooms qualify for these 3 guests.')).toBeVisible();
  await expect(decision.getByText('Shortfall of 1', { exact: true })).toBeVisible();
  await expect(decision.getByRole('list', { name: 'Proposed room assignments' })).toHaveCount(0);
  const fallback = decision.getByRole('list', { name: 'Best available assignments' });
  await expect(fallback.getByRole('listitem')).toHaveCount(3);
  const ayaFallback = fallback.getByRole('button', { name: /^Aya/ });
  await expect(ayaFallback).toContainText('Unmet guarantee · Third floor');
  for (const route of ['Room 301 to 102', 'Room 302 to 302', 'Room 202 to 202']) {
    await expect(fallback.locator('[aria-label="' + route + '"]')).toBeVisible();
  }
  for (const guest of ['Ben', 'Chika']) {
    await expect(fallback.getByRole('button', { name: guest + ' Keeps the bathtub guarantee' })).toBeVisible();
  }
  await expect(decision.getByRole('button', { name: 'Apply best available plan' })).toBeVisible();
  const details = decision.getByRole('button', { name: /Room eligibility details/ });
  await expect(details).toHaveAttribute('aria-expanded', 'false');
  await board.getByRole('button', { name: 'Inspect room 201' }).click();
  await expect(details).toHaveAttribute('aria-expanded', 'true');
  await expect(decision.getByText(/Bathtub · Occupied/)).toBeVisible();
  await decision.getByRole('button', { name: 'Why room 102?' }).click();
  await expect(decision.getByText('Aya needs the third floor. Ben and Chika need a bathtub.')).toBeVisible();
  await details.click();
  await expect(details).toHaveAttribute('aria-expanded', 'false');
  await expect(decision.getByRole('status')).toContainText('The fallback calls for an apology to Aya.');
  await expect(switch301).not.toBeChecked();
  if (process.env.YAKUSOKU_EXPECT_NEO4J === '1') {
    await expect(page.getByLabel('Room matching status').getByText('Neo4j matching')).toBeVisible();
  }
  await screenshot(page, 'b-conflict');

  await ayaFallback.click();
  await expect(drawer.locator('.promise-line blockquote')).toHaveText('We guarantee a room on the third floor.');
  await drawer.getByRole('button', { name: 'Chika', exact: true }).click();
  await expect(drawer.locator('.promise-line blockquote')).toHaveText('We guarantee a room with a bathtub.');
  await drawer.getByRole('button', { name: 'Back to desk' }).click();
  await decision.getByRole('button', { name: 'Check whether 301 can reopen' }).click();
  await expect(switch301).not.toBeChecked();
  await decision.getByRole('button', { name: 'Reopen 301', exact: true }).click();
  await expect(switch301).toBeChecked();
  await expect(decision.locator('.decision-body')).toBeHidden();
  expect(checks).toBe(2);
  const start = Date.now();
  const [request] = await Promise.all([
    page.waitForRequest((request) => request.url().endsWith('/api/analyze') && request.method() === 'POST'),
    decision.getByRole('button', { name: 'Check assignments' }).click(),
  ]);
  const payload = request.postDataJSON();
  expect(Object.keys(payload).sort()).toEqual(['revision', 'scenario']);
  expect(payload.scenario.rooms).toContainEqual(expect.objectContaining({ number: '301', available: true }));
  await expect(decision.getByRole('heading', { name: 'Valid room plan' })).toBeVisible();
  expect(checks).toBe(3);
  const reopenMs = Date.now() - start;
  await expect(decision.getByText('2 of 24 assignments keep every guarantee.')).toBeVisible();
  await expect(fallback).toHaveCount(0);
  await expect(decision.getByText('Room changes', { exact: true }).locator('..')).toHaveText('0Room changes');
  await expect(decision.getByRole('button', { name: 'Apply plan' })).toHaveCount(0);
  await expect(decision.locator('.plan-actions')).toHaveCount(0);
  await expect(decision.getByText('Guarantees kept', { exact: true }).locator('..')).toHaveText('3Guarantees kept');
  await expect(decision.getByRole('button', { name: 'Aya’s bathtub preference is unmet in this plan.' })).toBeVisible();
  await expect(decision.getByRole('list', { name: 'Proposed room assignments' })).toHaveCount(0);
  await expect(decision.getByText('Current assignments', { exact: true })).toBeVisible();
  if (process.env.YAKUSOKU_EXPECT_NEO4J === '1') {
    await expect(page.getByLabel('Room matching status').getByText('Neo4j matching')).toBeVisible();
  }
  await screenshot(page, 'c-reopened');
  const elapsed = Date.now() - verifyStart;
  await page.getByRole('button', { name: 'Reset demo' }).click();
  await expect(switch301).not.toBeChecked();
  await expect(decision.locator('.decision-body')).toBeHidden();
  await page.getByRole('button', { name: 'View Chika’s messages' }).click();
  await expect(drawer.locator('blockquote').last()).toHaveText('We have noted your preference. It depends on availability that day.');
  expect(outside).toEqual([]);
  expect(errors).toEqual([]);
  console.log('A → B → C browser sequence ' + elapsed + ' ms · reopening check ' + reopenMs + ' ms');
});

test('clarification, keyboard evidence, and two resets', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'View Chika’s messages' }).click();
  const drawer = page.getByRole('dialog');
  for (const [edit, text] of [
    ['Edit Chika message 1', 'バスタブ付きと、朝食の追加をお願いできますか。'],
    ['Edit Hotel message 2', 'どちらか一つだけ手配できました。'],
  ]) {
    await drawer.getByRole('button', { name: edit }).click();
    await drawer.getByRole('textbox', { name: 'Message text' }).fill(text);
    await drawer.getByRole('button', { name: 'Save message' }).click();
  }
  await drawer.getByRole('button', { name: 'Back to desk' }).click();
  const find = page.getByRole('button', { name: 'Check assignments' });
  await find.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Did the hotel confirm the bathtub or breakfast?' })).toBeVisible();
  await expect(page.getByText('Awaiting clarification')).toBeVisible();
  await expect(page.getByRole('list', { name: 'Proposed room assignments' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Review Chika’s messages' }).focus();
  await page.keyboard.press('Space');
  await expect(drawer.locator('.question-line blockquote')).toHaveText('We could arrange only one of the two.');
  await expect(drawer.getByRole('button', { name: 'Use guaranteed reply' })).toHaveCount(0);
  await page.keyboard.press('Escape');
  const reset = page.getByRole('button', { name: 'Reset demo' });
  await reset.focus();
  await page.keyboard.press('Enter');
  await reset.click();
  await expect(page.getByRole('button', { name: 'View Aya’s messages' })).toContainText('Room 301 out of service');
  await expect(page.getByText('Not analyzed', { exact: true })).toHaveCount(3);
  await expect(page.getByRole('heading', { name: 'Did the hotel confirm the bathtub or breakfast?' })).toHaveCount(0);
});

test('the room board accepts manual changes and applies the current plan in one click', async ({ page }) => {
  const checks: unknown[] = [];
  await page.route('**/api/analyze', async (route) => {
    checks.push(route.request().postDataJSON());
    return route.continue();
  });
  await page.goto('/');

  const decision = page.getByRole('region', { name: 'Assignment check' });
  const check = decision.getByRole('button', { name: 'Check assignments' });
  const apply = decision.getByRole('button', { name: 'Apply plan' });
  const assigned = (room: string) => page.getByRole('combobox', { name: 'Assigned guest for room ' + room });
  await expect(check).toBeVisible();
  const bounds = await check.boundingBox();
  expect(bounds && bounds.y + bounds.height).toBeLessThan(page.viewportSize()!.height);
  await expect(assigned('301').locator('option')).toHaveText(['Empty', 'Aya']);
  await check.click();
  await expect(apply).toBeVisible();
  await assigned('302').selectOption('Aya');
  await expect(assigned('301')).toHaveValue('');
  await expect(assigned('302')).toHaveValue('Aya');
  await expect(apply).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'View Ben’s messages' })).toContainText('No room assigned');
  await check.click();
  await expect(decision.getByRole('heading', { name: 'Valid room plan' })).toBeVisible();
  const moves = decision.getByRole('list', { name: 'Proposed room assignments' });
  await expect(moves.getByRole('listitem')).toHaveCount(2);
  await expect(moves.getByRole('button', { name: /^Aya/ })).toHaveCount(0);
  await expect(moves.locator('[aria-label="Assign room 202"]')).toBeVisible();
  await expect(moves.locator('[aria-label="Room 202 to 102"]')).toBeVisible();
  expect(checks[1]).toMatchObject({ scenario: { reservations: expect.arrayContaining([
    expect.objectContaining({ guest: 'Ben', assigned_room: null }),
  ]) } });
  await apply.click();
  await expect(decision.getByRole('heading', { name: 'Plan applied' })).toBeVisible();
  await expect(assigned('302')).toHaveValue('Aya');
  await expect(assigned('202')).toHaveValue('Ben');
  await expect(assigned('102')).toHaveValue('Chika');
  await expect(page.getByRole('button', { name: 'View Chika’s messages' }).locator('.commitment-chip.requested'))
    .toHaveText('Bathtub · Preference');
  await expect(apply).toHaveCount(0);
  expect(checks).toHaveLength(2);
});

test('the best available plan clears unusable rooms and shows guests needing follow-up', async ({ page }) => {
  await page.goto('/');
  const decision = page.getByRole('region', { name: 'Assignment check' });
  const check = decision.getByRole('button', { name: 'Check assignments' });
  const apply = decision.getByRole('button', { name: 'Apply best available plan' });
  const followUp = decision.getByRole('list', { name: 'Guests needing follow-up' });
  const assigned = (room: string) => page.getByRole('combobox', { name: 'Assigned guest for room ' + room });
  const drawer = page.getByRole('dialog');

  await page.getByRole('button', { name: 'View Chika’s messages' }).click();
  await drawer.getByRole('button', { name: 'Use guaranteed reply' }).click();
  await drawer.getByRole('button', { name: 'Check assignments' }).click();
  await expect(assigned('301')).toHaveValue('Aya');
  await apply.click();

  await expect(decision.getByRole('heading', { name: 'Best available plan applied' })).toBeVisible();
  await expect(assigned('301')).toHaveValue('');
  await expect(assigned('301')).toBeDisabled();
  await expect(assigned('102')).toHaveValue('Aya');
  await expect(assigned('302')).toHaveValue('Ben');
  await expect(assigned('202')).toHaveValue('Chika');
  await expect(apply).toHaveCount(0);
  await expect(followUp.getByRole('listitem')).toHaveCount(1);
  await expect(followUp.getByRole('listitem')).toContainText('102');
  await expect(decision.getByRole('status')).toContainText('Follow up with Aya.');
  await followUp.getByRole('button', { name: 'Aya Unmet guarantee · Third floor' }).click();
  await expect(drawer.getByText('Assigned room 102', { exact: true })).toBeVisible();
  await drawer.getByRole('button', { name: 'Back to desk' }).click();

  await check.click();
  await expect(decision.getByRole('heading', { name: 'Best available plan', exact: true })).toBeVisible();
  await expect(apply).toHaveCount(0);

  await page.getByRole('switch', { name: 'Room 302 in service' }).click();
  await page.getByRole('switch', { name: 'Room 202 in service' }).click();
  await expect(decision.locator('.decision-body')).toBeHidden();
  await check.click();
  const fallback = decision.getByRole('list', { name: 'Best available assignments' });
  await expect(fallback.getByText('No room', { exact: true })).toHaveCount(2);
  await apply.click();
  await expect(assigned('102')).toHaveValue('Aya');
  await expect(assigned('302')).toHaveValue('');
  await expect(assigned('202')).toHaveValue('');
  await expect(followUp.getByText('No room', { exact: true })).toHaveCount(2);
  for (const guest of ['Ben', 'Chika']) {
    await expect(page.getByRole('button', { name: 'View ' + guest + '’s messages' })).toContainText('No room assigned');
  }
  await expect(page.getByRole('article', { name: 'Room 201' }).getByText('Occupied', { exact: true })).toBeVisible();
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
  await page.getByRole('button', { name: 'Check assignments' }).click();
  await arrived;
  await expect(page.getByRole('button', { name: 'Checking…' })).toBeDisabled();
  const room = page.getByRole('switch', { name: 'Room 301 in service' });
  await room.click();
  await expect(room).toBeChecked();
  await page.getByRole('button', { name: 'Reset demo' }).click();
  release();
  await finished;
  await expect(room).not.toBeChecked();
  await expect(page.getByRole('button', { name: 'View Aya’s messages' })).toContainText('Room 301 out of service');
  await expect(page.getByRole('heading', { name: 'Valid room plan' })).toHaveCount(0);
  expect(requests).toBe(1);
});

test('narrow layout and editable Japanese, with explicit recovery for unsampled text', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 760 });
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
  await page.getByRole('combobox', { name: 'Language' }).selectOption('ja');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
  await page.getByRole('button', { name: 'ちか様のメッセージを表示' }).click();
  const drawer = page.getByRole('dialog');
  await expect(drawer.locator('blockquote[lang="ja"]')).toHaveCount(2);
  expect(await drawer.evaluate((element) => element.scrollWidth)).toBe(360);
  const edited = 'バスタブ付きのお部屋をお手配します。\nご到着をお待ちしております。';
  await drawer.getByRole('button', { name: 'ホテルからの2通目を編集' }).click();
  await drawer.getByRole('textbox', { name: 'メッセージ本文' }).fill(edited);
  await drawer.getByRole('button', { name: '保存', exact: true }).click();
  await expect(drawer.locator('blockquote').last()).toHaveJSProperty('textContent', edited);
  await expect(drawer.getByText('It depends on availability that day.', { exact: false })).toHaveCount(0);
  await drawer.getByRole('button', { name: 'フロント画面に戻る' }).click();
  await page.getByRole('banner').getByRole('combobox', { name: '表示言語' }).selectOption('en');
  await page.getByRole('button', { name: 'View Chika’s messages' }).click();
  await expect(drawer.getByText('Choose Japanese in the menu to read this message.')).toBeVisible();
  await expect(drawer.locator('blockquote[lang="ja"]')).toHaveCount(0);
  await drawer.getByRole('button', { name: 'Back to desk' }).click();
  await page.getByRole('banner').getByRole('combobox', { name: 'Language' }).selectOption('ja');
  await page.getByRole('button', { name: 'ちか様のメッセージを表示' }).click();
  await expect(drawer.locator('blockquote').last()).toHaveJSProperty('textContent', edited);
  await drawer.getByRole('button', { name: '部屋割りを確認' }).click();
  await expect(page.getByRole('heading', { name: '部屋割りを確認できませんでした' })).toBeVisible();
  await expect(page.getByRole('region', { name: '部屋割りの確認' }).getByRole('paragraph'))
    .toHaveText('変更後のメッセージに対応するテストデータがありません。');
  await expect(page.getByRole('list', { name: '部屋の変更案' })).toHaveCount(0);
  await page.getByRole('button', { name: 'デモをリセット' }).click();
  await page.getByRole('combobox', { name: '表示言語' }).selectOption('en');
  await expect(page.getByRole('button', { name: 'View Aya’s messages' })).toContainText('Room 301 out of service');
  await page.getByRole('button', { name: 'Check assignments' }).click();
  await expect(page.getByRole('heading', { name: 'Valid room plan' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
});

test('a live failure clears the previous plan and allows a fresh retry', async ({ page }) => {
  let checks = 0;
  await page.route('**/api/analyze', async (route) => {
    checks += 1;
    if (checks === 2) {
      return route.fulfill({ status: 504, json: {
        code: 'inference_timeout', description: 'Nebius timed out reading these messages.',
        retry: true,
      } });
    }
    return route.continue();
  });
  await page.goto('/');
  const decision = page.getByRole('region', { name: 'Assignment check' });
  await decision.getByRole('button', { name: 'Check assignments' }).click();
  await expect(decision.getByRole('heading', { name: 'Valid room plan' })).toBeVisible();
  await decision.getByRole('button', { name: 'Check assignments' }).click();
  await expect(decision.getByRole('heading', { name: 'Couldn’t complete the analysis' })).toBeVisible();
  await expect(decision.getByRole('list', { name: 'Proposed room assignments' })).toHaveCount(0);
  await expect(page.getByLabel('Message extraction status')).toContainText('Nebius check failed');
  await page.getByRole('button', { name: 'View graph' }).click();
  const graph = page.getByRole('dialog', { name: 'Room graph' });
  await expect(graph.getByRole('alert')).toHaveText('Nebius timed out reading these messages.');
  await expect(graph.getByText('Local room graph')).toBeVisible();
  await graph.getByRole('button', { name: 'Back to desk' }).click();
  await expect(decision.getByRole('heading', { name: 'Couldn’t complete the analysis' })).toBeVisible();
  await expect(decision.getByRole('button', { name: 'Retry' })).toBeVisible();
  expect(checks).toBe(2);
  await decision.getByRole('button', { name: 'Retry' }).click();
  await expect(decision.getByRole('heading', { name: 'Valid room plan' })).toBeVisible();
  expect(checks).toBe(3);
});

test('only the language menu switches the desk, chat and graph language', async ({ page }) => {
  await page.goto('/');
  const desk = page.getByRole('region', { name: 'Assignment check' });
  await desk.getByRole('button', { name: 'Check assignments' }).click();
  await expect(desk.getByRole('heading', { name: 'Valid room plan' })).toBeVisible();
  await page.getByRole('combobox', { name: 'Language' }).selectOption('ja');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ja');
  await expect(page).toHaveTitle('Yakusoku｜ホテルフロント');
  await expect(page.locator('.brand')).toHaveText('yakusoku');
  await expect(page.getByRole('heading', { name: '本日の部屋割り' })).toBeVisible();
  await expect(page.getByRole('heading', { name: '確約を守れる部屋割り' })).toBeVisible();
  await expect(page.getByRole('combobox', { name: '301号室に割り当てる宿泊者' }).locator('option:checked')).toHaveText('あや');
  await expect(page.getByRole('combobox', { name: '302号室に割り当てる宿泊者' }).locator('option:checked')).toHaveText('Ben');
  await expect(page.getByRole('button', { name: 'ちか様のメッセージを表示' })).toContainText('バスタブ付き（希望どおり）');
  await page.getByRole('button', { name: 'Ben様のメッセージを表示' }).click();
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
  await guestBubble.getByRole('button', { name: 'Ben様からの1通目を編集' }).click();
  await expect(drawer.getByRole('textbox', { name: 'メッセージ本文' })).toHaveValue('Does the room have a bathtub?');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ja');
  await drawer.getByRole('button', { name: 'キャンセル' }).click();
  await drawer.getByRole('button', { name: 'フロント画面に戻る' }).click();
  await page.getByRole('button', { name: '関係図を表示' }).click();
  const japaneseGraph = page.getByRole('dialog', { name: '宿泊者と客室の関係図' });
  await japaneseGraph.getByRole('button', { name: 'あや', exact: true }).click();
  await expect(japaneseGraph.getByText('条件に合う客室 302号室')).toBeVisible();
  await japaneseGraph.getByRole('button', { name: 'やり取りを見る' }).click();
  await expect(drawer.getByText('3階のお部屋を確約いたします。')).toBeVisible();
  await drawer.getByRole('button', { name: 'フロント画面に戻る' }).click();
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
  await graph.getByRole('button', { name: 'Check assignments' }).click();
  const guarantee = graph.getByRole('button', { name: 'Third floor Guaranteed' });
  const preferences = graph.getByRole('button', { name: 'Bathtub Preference', exact: true });
  await expect(guarantee).toHaveCSS('background-color', 'rgb(229, 244, 235)');
  await expect(preferences).toHaveCount(2);
  for (const preference of await preferences.all()) {
    await expect(preference).toHaveCSS('background-color', 'rgb(234, 243, 255)');
  }
  await guarantee.click();
  await expect(guarantee).toHaveAttribute('aria-pressed', 'true');
  await expect(guarantee).toHaveCSS('background-color', 'rgb(229, 244, 235)');
  await expect(graph.getByText('Local room graph')).toBeVisible();
  await graph.getByRole('button', { name: 'Aya', exact: true }).click();
  await expect(graph.getByText('Eligible rooms · 302')).toBeVisible();
});
