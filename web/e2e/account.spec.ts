import { randomInt, randomUUID } from 'node:crypto';

import { expect, test as base, type Page } from '@playwright/test';

// Sign-in allows only a few tries per network address, so every visitor in these tests gets their own.
// (On Vercel this header is set by Vercel and can't be faked.)
const ownAddress = () => ({ 'x-forwarded-for': `10.${randomInt(256)}.${randomInt(256)}.${randomInt(1, 255)}` });
const test = base.extend({ extraHTTPHeaders: ({}, provide) => provide(ownAddress()) });

test.skip(!process.env.DATABASE_URL, 'accounts need a database');

const password = 'a long enough password';
const newEmail = () => `${randomUUID()}@example.com`;
const reviews = [...Array(6).fill('size chota hai'), 'size bara hai', 'size bohat tight hai', 'size theek nahi', 'quality achi hai'].join('\n');

async function createAccount(page: Page, email: string) {
  const dialog = page.getByRole('dialog', { name: 'Your account' });
  await dialog.getByLabel('Email').fill(email);
  await dialog.getByLabel('Password').fill(password);
  await dialog.getByRole('button', { name: 'Create account' }).click();
}
const send = (from: Page, path: string, method: string, body?: unknown) =>
  from.evaluate(async ([to, how, data]) => (await fetch(to as string, { method: how as string, body: data ? JSON.stringify(data) : undefined })).status, [path, method, body]);

async function askAndSave(page: Page, title: string, email?: string) {
  await page.goto('/');
  await page.getByLabel('Copy the reviews from a product page').fill(reviews);
  await page.getByRole('button', { name: 'Ask for the review' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Size is out');
  await page.getByLabel('Save this decision as').fill(title);
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  if (email) await createAccount(page, email);
  await expect(page).toHaveURL(/\/saved\/[0-9a-f-]{36}$/);
  await expect(page.getByText(title, { exact: true })).toBeVisible();
}

test('save, compare, share, switch the link off, delete everything', async ({ page, browser, baseURL }) => {
  const email = newEmail();
  await askAndSave(page, 'Blue kurta', email);
  await askAndSave(page, 'Black kurta');

  await page.getByRole('button', { name: 'Share with a link' }).click();
  const link = await page.getByLabel('Anyone with this link can see it').inputValue();
  const friend = await browser.newPage({ baseURL });
  await friend.goto(link);
  await expect(friend.getByRole('heading', { level: 1 })).toHaveText('Size is out');
  await expect(friend.getByText('Teesra can’t check where they came from.')).toBeVisible();
  await expect(friend.getByText(email)).toHaveCount(0);
  await expect(friend.getByRole('button', { name: 'Delete' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Switch the link off' }).click();
  await expect(page.getByRole('button', { name: 'Share with a link' })).toBeVisible();
  await friend.reload();
  await expect(friend.getByRole('heading', { level: 1 })).toHaveText('No ball');
  await friend.close();

  await page.getByRole('link', { name: 'Saved', exact: true }).click();
  const table = page.getByRole('table');
  await expect(table.getByRole('row')).toHaveCount(3);
  await expect(table.getByRole('row').nth(1)).toContainText('Black kurta');
  await expect(table.getByRole('row').nth(1)).toContainText('Out');
  await table.getByRole('link', { name: 'Black kurta' }).click();
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await page.getByRole('button', { name: 'Delete it' }).click();
  await expect(page).toHaveURL(/\/saved$/);
  await expect(table.getByRole('row')).toHaveCount(2);

  await page.getByRole('button', { name: 'Delete my account' }).click();
  await page.getByLabel('Your password').fill(password);
  await page.getByRole('dialog').getByRole('button', { name: 'Delete my account' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Review the reviews');
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
});

test('signing out and in again, with a wrong password on the way', async ({ page }) => {
  const email = newEmail();
  await askAndSave(page, 'Kurta', email);
  await page.goto('/saved');
  await expect(page.getByText(`Signed in as ${email}.`)).toBeVisible();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
  await page.goto('/saved');
  await page.getByRole('main').getByRole('button', { name: 'Sign in' }).click();
  const dialog = page.getByRole('dialog', { name: 'Your account' });
  await dialog.getByRole('button', { name: 'Sign in' }).click();
  await dialog.getByLabel('Email').fill(email);
  await dialog.getByLabel('Password').fill('the wrong password');
  await dialog.locator('button[type=submit]').click();
  await expect(dialog.getByRole('alert')).toHaveText("That email and password don't match.");
  await dialog.getByLabel('Password').fill(password);
  await dialog.locator('button[type=submit]').click();
  await expect(page.getByRole('link', { name: 'Kurta' })).toBeVisible();
});

test('the save addresses check who is asking and what they send', async ({ page, request, browser, baseURL }) => {
  expect((await request.post('/api/saved', { data: {} })).status()).toBe(403); // no Origin: not from a page
  const review = { text: 'acha hai', stars: null, says: 'happy', why: [], topics: {} };
  const good = { title: 'x', line: 0.25, reviews: [review] };
  await page.goto('/');
  expect(await send(page, '/api/saved', 'POST', good)).toBe(401);
  await askAndSave(page, 'Mine', newEmail());
  const mine = new URL(page.url()).pathname;
  expect(await send(page, '/api/saved', 'POST', { ...good, title: '' })).toBe(400);
  expect(await send(page, '/api/saved', 'POST', { ...good, line: 0.9 })).toBe(400);
  expect(await send(page, '/api/saved', 'POST', { ...good, reviews: [{ ...review, stars: 7 }] })).toBe(400);
  expect(await send(page, '/api/saved', 'POST', { ...good, more: 1 })).toBe(400);
  expect(await send(page, '/api/saved', 'POST', good)).toBe(201);

  const stranger = await browser.newPage({ baseURL, extraHTTPHeaders: ownAddress() });
  await stranger.goto('/');
  await stranger.getByRole('button', { name: 'Sign in' }).click();
  await createAccount(stranger, newEmail());
  await expect(stranger).toHaveURL(/\/saved$/);
  expect(await send(stranger, `/api${mine}`, 'DELETE')).toBe(404);
  expect(await send(stranger, `/api${mine}/link`, 'PUT', { on: true })).toBe(404);
  await stranger.goto(mine);
  await expect(stranger.getByRole('heading', { level: 1 })).toHaveText('No ball');
  await stranger.close();
  await page.reload();
  await expect(page.getByText('Mine', { exact: true })).toBeVisible();
});

test('guessing passwords is slowed down', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Sign in' }).click();
  const dialog = page.getByRole('dialog', { name: 'Your account' });
  await dialog.getByRole('button', { name: 'Sign in' }).click();
  await dialog.getByLabel('Email').fill(newEmail());
  for (const guess of ['first guess', 'second guess', 'third guess', 'fourth guess']) {
    await dialog.getByLabel('Password').fill(guess);
    await dialog.locator('button[type=submit]').click();
    await expect(dialog.locator('button[type=submit]')).toBeEnabled();
  }
  await expect(dialog.getByRole('alert')).toContainText('Too many tries.');
});
