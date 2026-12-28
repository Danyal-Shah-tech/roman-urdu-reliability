import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

import { daraz, darazPhone } from './shop';

const box = (page: Page) => page.getByLabel('Copy the reviews from a product page');
const row = (page: Page, name: string) => page.getByRole('listitem').filter({ has: page.getByRole('heading', { name, exact: true, level: 3 }) }).first(); // prettier-ignore
const decide = (page: Page) => page.getByRole('button', { name: 'Ask for the review' }).click();

const complaints = ['size chota hai', 'size bohat bara hai wapis kar diya', 'xl mangwaya tha aur medium mila', 'size theek nahi tha', 'size bilkul ghalat hai', 'fitting tight hai', 'size chota nikla', 'size bara hai'];
const praise = ['kapra bohat acha hai', 'quality achi hai', 'achi quality hai shukriya', 'bohat achi quality', 'kapra naram aur acha hai', 'zabardast quality', 'quality behtareen hai', 'kapra acha hai', 'mayar bohat acha hai', 'quality bohat achi hai', 'achay miyaar ka kapra', 'behtareen kapra hai'];

test('paste reviews, get a decision, read the words behind it', async ({ page }) => {
  await page.goto('/');
  await box(page).fill([...complaints, ...praise].join('\n'));
  await expect(page.getByText('20 reviews ready.')).toBeVisible();
  await decide(page);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Size is out');
  await expect(row(page, 'Size')).toContainText('Out');
  await expect(row(page, 'Quality')).toContainText('Not out');
  await row(page, 'Size').getByRole('button', { name: /Read all/ }).click(); // prettier-ignore
  await expect(row(page, 'Size').getByRole('listitem')).toHaveCount(8);
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Size is out'); // still there in this tab
});

test('a copied Daraz page keeps its stars and loses its names', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const pages = [
    [
      { stars: 1, name: 'A***n', text: 'kapra bilkul bekar hai', reply: 'sorry sir, please contact us' },
      { stars: 5, name: 'Test Buyer', text: 'achi hai<br>size theek' },
    ],
    [
      { stars: 5, name: 'Test Buyer', text: 'achi hai<br>size theek' },
      { stars: 4, name: 'Someone E.', text: 'rang tasveer se alag hai' },
    ],
  ];
  await page.goto('/');
  for (const items of pages) {
    const shop = await context.newPage();
    await shop.setContent(daraz(items));
    await shop.keyboard.press('ControlOrMeta+A');
    await shop.keyboard.press('ControlOrMeta+C');
    await shop.close();
    await box(page).focus();
    await page.keyboard.press('ControlOrMeta+V');
  }
  await expect(box(page)).toHaveValue('1★ kapra bilkul bekar hai\n5★ achi hai size theek\n4★ rang tasveer se alag hai');
  await expect(page.getByRole('status')).toContainText('Added 1 review with their stars. One was already here. Names were left out.');
});

test('screenshots from a phone are read on the device', async ({ page, browser }) => {
  test.setTimeout(120_000);
  const items = [
    { stars: 2, name: 'Mahnoor K.', text: 'size chota hai, medium mangwaya tha small mila. wapis kar raha hun', reply: 'thanks for sharing' },
    { stars: 5, name: 'Bilal', text: 'bohat achi quality hai aur kapra bhi naram hai' },
    { stars: 4, name: 'Areeba T.', text: 'rang bilkul tasveer jaisa hai. Shukriya daraz' },
  ];
  const phone = await browser.newPage({ viewport: { width: 375, height: 640 }, deviceScaleFactor: 2.88 });
  await phone.setContent(darazPhone(items));
  const buffer = await phone.screenshot({ fullPage: true });
  await phone.close();
  const sent: string[] = [];
  page.on('request', (request) => request.method() === 'POST' && sent.push(request.url()));
  await page.goto('/');
  await page.getByLabel('Screenshots or a CSV file').setInputFiles({ name: 'one.png', mimeType: 'image/png', buffer });
  await expect(box(page)).toHaveValue(items.map((item) => `${item.stars}★ ${item.text}`).join('\n'), { timeout: 90_000 });
  expect(sent).toEqual([]);
});

test('a CSV file with ratings', async ({ page }) => {
  await page.goto('/');
  const csv = 'id,Rating,Review Text\n1,5,"acha hai, ""bohat"" acha"\n2,1,bekar\n3,,theek hai\n';
  await page.getByLabel('Screenshots or a CSV file').setInputFiles({ name: 'reviews.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
  await expect(box(page)).toHaveValue('5★ acha hai, "bohat" acha\n1★ bekar\ntheek hai');
});

test('moving the line and correcting a reading change the call', async ({ page }) => {
  await page.goto('/example/shirts');
  const title = page.getByRole('heading', { level: 1 });
  await expect(title).toHaveText('Size is out');
  await page.getByLabel('Give it out when more than').selectOption('0.5');
  await expect(title).toHaveText('Not out');
  await page.getByLabel('Give it out when more than').selectOption('0.25');
  await expect(title).toHaveText('Size is out');

  const size = row(page, 'Size');
  await size.getByRole('button', { name: /Read all/ }).click();
  const readings = size.getByLabel('This review sounds');
  for (let i = 0; i < 10; i++) await readings.nth(i).selectOption('happy');
  await expect(title).not.toHaveText('Size is out');
  await expect(size).not.toContainText('27 unhappy');
});

test('good stars with bad news are found', async ({ page }) => {
  await page.goto('/example/shirts');
  const news = page.getByRole('region', { name: 'Good stars, bad news' });
  await expect(news).toContainText('The goods are nice, but they send me yellow instead of white');
  const before = await news.getByRole('listitem').count();
  await news.getByRole('button', { name: /^Read/ }).click();
  expect(await news.getByRole('listitem').count()).toBeGreaterThan(before);
});

test('it says what it can’t do', async ({ page }) => {
  await page.goto('/');
  await decide(page);
  await expect(page.getByRole('alert').filter({ hasText: 'Put some reviews in first' })).toBeVisible();
  await box(page).fill('یہ کپڑا بہت اچھا ہے');
  await decide(page);
  await expect(page.getByRole('alert').filter({ hasText: 'Urdu script' })).toBeVisible();
  await box(page).fill('acha hai\nsize chota hai');
  await decide(page);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Too few reviews to call');
  await page.getByRole('link', { name: 'Add more reviews' }).click();
  await expect(box(page)).toHaveValue('acha hai\nsize chota hai');

  await page.route('**/api/decide', (route) => route.abort());
  await decide(page);
  await expect(page.getByRole('alert').filter({ hasText: 'The umpire didn’t answer' })).toBeVisible();
});

test('a sentence is read while it is typed', async ({ page }) => {
  await page.goto('/how');
  const answer = page.locator('.try-answer');
  await expect(answer).toContainText('Quality');
  await page.getByLabel('Write a review the way you’d type it').fill('price bht ziyada hai');
  await expect(answer).toContainText('Price');
  await expect(answer.getByText('unhappy', { exact: true })).toBeVisible();
});

test('unknown pages and an empty decision lead somewhere', async ({ page }) => {
  await page.goto('/nothing-here');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('No ball');
  await page.goto('/decision');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Nothing to decide yet');
});

for (const path of ['/', '/example/shirts', '/example/watch', '/example/shoes', '/how', '/saved', '/decision']) {
  test(`${path} has no accessibility faults and fits its screen`, async ({ page }) => {
    const faults: string[] = [];
    page.on('console', (message) => message.type() === 'error' && faults.push(message.text()));
    page.on('pageerror', (error) => faults.push(error.message));
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    if (path.startsWith('/example')) await page.getByRole('button', { name: /Read all/ }).first().click(); // prettier-ignore
    await page.waitForTimeout(1300); // the ball has come to rest
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`)).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    expect(faults).toEqual([]);
  });
}

test('without motion, the wicket is already down', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/example/shirts');
  await expect(page.locator('.stump-out:visible')).toHaveCount(1);
  await expect(page.locator('.before:visible')).toHaveCount(0);
});
