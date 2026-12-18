// After npm run build and npm ci --prefix browser-tests, run node scripts/test-dashboard.mjs.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { preview } from 'vite';

const fromKit = createRequire(new URL('../browser-tests/package.json', import.meta.url));
const { chromium } = fromKit(process.env.PLAYWRIGHT_PATH || 'playwright');
const root = fileURLToPath(new URL('../', import.meta.url));

test('Order filters, totals and fulfillment changes stay consistent', async (t) => {
  const server = await preview({
    configFile: false,
    root,
    publicDir: false,
    build: { outDir: 'dist' },
    preview: { host: '127.0.0.1', port: 0 },
    logLevel: 'error'
  });
  t.after(() => server.close());
  const host = 'http://127.0.0.1:' + server.httpServer.address().port;
  const browser = await chromium.launch();
  t.after(() => browser.close());

  for (const width of [320, 390, 1440]) {
    const page = await browser.newPage({
      viewport: { width, height: 850 },
      colorScheme: 'light',
      reducedMotion: 'reduce'
    });
    page.setDefaultTimeout(10000);
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    // Keep this test local and exercise the offline behavior.
    await page.route('**/*', (route) =>
      new URL(route.request().url()).origin === host ? route.continue() : route.abort()
    );
    await page.goto(host + '/index.html');
    await exercise(page);
    const snapshot = await page.evaluate(() =>
      JSON.parse(localStorage.getItem('concept.dashboard.v1'))
    );
    assert.equal(snapshot.rows[0].status, 'Delivered');
    assert.equal(snapshot.rows[0].amount, 84);
    await checkMore(page, host);
    await checkMessages(page, host);
    await checkActions(page, host);
    await page.goto(host + '/pages/email/inbox.html');
    if (width < 992) await page.click('.sidebar-toggler');
    await page.click('[data-bs-target="#submenu-tools"]');
    await page.click('#submenu-tools a[href$="tool=analyst"]');
    await page.locator('.native-tools[data-tool=analyst][data-ready=true]').waitFor();
    await page.waitForURL(/index\.html\?tool=analyst$/);
    assert.equal(await page.locator('#submenu-tools .active').getAttribute('aria-current'), 'page');
    await page.goto(host + '/index.html');
    await checkHeader(page, host);
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
      true,
      'horizontal overflow at ' + width
    );
    assert.deepEqual(errors, []);
    await page.close();
  }
});

async function exercise(p) {
  const panel = p.locator('#recent-orders');
  await panel.locator('[type=search]').fill('marta');
  assert.equal(await panel.locator('tbody tr:visible').count(), 1);
  assert.match(await panel.locator('[data-order-count]').innerText(), /84.00/);
  await panel.locator('tr:visible button').click();
  await panel.locator('#fulfillment').selectOption('Delivered');
  await panel.locator('button[value=save]').click();
  await panel.locator('tr[data-status=Delivered][data-order="1048"]').waitFor();
  await p.reload();
  await panel.locator('select').first().selectOption('Delivered');
  assert.equal(await panel.locator('tbody tr:visible').count(), 3);
  await panel.locator('input').fill('zero matches');
  assert.equal(await panel.locator('tbody tr:visible').count(), 0);
  await panel.locator('[data-clear-orders]').click();
  assert.equal(await panel.locator('tbody tr:visible').count(), 6);
}

async function checkHeader(page, host) {
  const panel = page.locator('[data-feed="notifications"]');
  const bell = page.locator('#navbarNotifications, #notificationDropdown');
  const account = page.locator('#navbarUser, #userDropdown');
  await bell.click();
  await panel.waitFor();
  const bounds = await panel.boundingBox();
  assert.ok(bounds.x >= 0 && bounds.x + bounds.width <= page.viewportSize().width + 1);
  await panel.locator('[data-read-id="account"]').click();
  await page.waitForURL(/pages\/users\.html$/);
  await page.goto(host + '/index.html');
  assert.equal(await bell.locator('[data-count]').innerText(), '2');
  await bell.click();
  await panel.locator('[data-read-all]').click();
  await page.reload();
  assert.equal(await bell.locator('[data-count]').isVisible(), false);
  await page.locator('#navbarMessages, #messageDropdown').click();
  await page.locator('[data-read-id="launch"]').click();
  await page.waitForURL(/pages\/email\/details\.html\?id=1$/);
  await page.goto(host + '/index.html');
  await account.click();
  await page.locator('[data-native-language]').selectOption('es');
  await page.locator('[data-native-theme]').click();
  await page.reload();
  assert.equal(await page.locator('html').getAttribute('data-bs-theme'), 'dark');
  assert.equal(await page.locator('html').getAttribute('lang'), 'es');
  await page.locator('.legacy-trigger').click();
  await page.locator('#legacy-prefs label:has(input[value="ar"])').click();
  assert.equal(await page.locator('html').getAttribute('dir'), 'rtl');
  await page.locator('#legacy-prefs label:has(input[value="es"])').click();
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('html').getAttribute('dir'), 'ltr');
  const open = page.locator('#search-toggle, [data-bs-target="#searchModal"]');
  if (await open.isVisible()) await open.click();
  const input = page.locator('[data-page-search]:visible');
  await input.fill('zzzmissing');
  await page.locator('.page-results:visible [role="status"]').waitFor();
  const localizedTheme = await page
    .locator('a[href$="pages/settings.html#appearance"]')
    .first()
    .innerText();
  assert.ok(localizedTheme.trim().length > 0);
  await input.fill(localizedTheme.trim());
  await input.press('Enter');
  await page.waitForURL(/pages\/settings\.html#appearance$/);
  assert.equal(await page.locator('html').getAttribute('data-bs-theme'), 'dark');
  assert.equal(await page.locator('html').getAttribute('lang'), 'es');
  await page.locator('#appearance.active').waitFor();
  await page.locator('[data-color="success"]').click();
  await page.locator('label[for="themeLight"]').click();
  await page.reload();
  assert.equal(await page.locator('html').getAttribute('data-bs-theme'), 'light');
  assert.equal(await page.locator('html').getAttribute('data-accent'), '#087C71');
  await bell.click();
  await panel.locator('[data-read-id="orders"]').click();
  await page.waitForURL(host + '/index.html#recent-orders');
}

async function checkActions(page, host) {
  await page.locator('[data-report]').first().click();
  await page.locator('.modal.show input[type=search]').fill('Campaign#2');
  assert.equal(await page.locator('.modal.show table tr').count(), 2);
  const file = page.waitForEvent('download');
  await page.click('.modal.show .modal-footer button');
  assert.equal((await file).suggestedFilename(), 'report.csv');
  await page.goto(host + '/pages/dashboards/finance.html');
  await page.locator('[data-report]').first().click();
  await page.locator('.modal.show table tr').nth(3).waitFor();
  await page.goto(host + '/pages/tables/general-tables.html');
  await page.locator('[data-edit-item]').first().click();
  await page.locator('.modal.show input').last().fill('0');
  await page.click('.modal.show .modal-footer button');
  await page.reload();
  assert.equal(
    await page.locator('tr:has([data-edit-item])').first().locator('td').nth(3).innerText(),
    '0'
  );
  await page.goto(host + '/pages/ecommerce/products.html');
  await page.fill('#productSearch', 'Sony');
  assert.equal(await page.locator('.product-card:visible').count(), 1);
  await page.click('.product-card .card-footer button');
  await page.locator('[data-cart-link]').waitFor();
  await page.click('[data-bs-target="#addProductModal"]');
  await page.selectOption('#productCategory', 'books');
  for (const [field, value] of Object.entries({
    Name: 'Demo book',
    Description: 'Sample',
    SKU: 'zz',
    Price: '12',
    Stock: '1'
  }))
    await page.fill('#product' + field, value);
  await page.click('button[form=addProductForm]');
  await page.locator('.product-card:has-text("Demo book")').waitFor();
  await page.reload();
  await page.selectOption('#categoryFilter', 'books');
  assert.equal(await page.locator('.product-card:visible').count(), 1);
  await page.goto(host + '/pages/ecommerce/product-single.html');
  await page.fill('#quantity', '2');
  await page.click('.product-info .btn-success');
  await page.waitForURL(/checkout\.html/);
  assert.equal(await page.locator('.order-item').count(), 2);
  await page.fill('#promoCode', 'SAVE10');
  await page.click('#promoCode + button');
  assert.match(await page.locator('.order-totals').innerText(), /3,777\.30/);
  await page.locator('.order-item button').first().click();
  await page.reload();
  assert.equal(await page.locator('.order-item').count(), 1);
  await page.check('#paypal');
  for (const field of ['firstName', 'lastName', 'phone', 'address', 'zip'])
    await page.fill('#' + field, 'Sample');
  await page.fill('#email', 'demo@example.org');
  await page.selectOption('#state', 'CA');
  await page.click('#completeOrder');
  await page.locator('a[href="products.html"].btn-primary').waitFor();
  assert.equal(await page.evaluate(() => localStorage.getItem('concept.demo.cart')), '[]');
  await page.goto(host + '/index.html');
}

async function checkMessages(page, host) {
  const mail = host + '/pages/email/';
  await page.goto(mail + 'inbox.html');
  await page.click('[data-email-id="1"].email-item');
  await page.waitForURL(/details\.html/);
  await page.fill('#replyForm textarea', 'Sample <b>reply</b>');
  await page.click('.email-sidebar [data-folder=drafts]');
  await page.locator('.email-item:has-text("Sample")').first().click();
  await page.waitForURL(/details\.html/);
  assert.equal(await page.inputValue('#replyForm textarea'), 'Sample <b>reply</b>');
  assert.deepEqual(await page.evaluate(() => window.dashboardRecords('Sample <b>reply</b>')), []);
  await page.click('#replyForm button[type=submit]');
  await page.waitForURL(/folder=sent/);
  await page.reload();
  assert.match(await page.locator('.email-item').first().innerText(), /Sample <b>reply/);
  await page.goto(mail + 'compose.html');
  await page.locator('.ql-editor').waitFor();
  await page.fill('#toEmail', 'recipient@example.org');
  await page.fill('#emailSubject', 'Testing drafts');
  await page.fill('.ql-editor', 'Draft body');
  await page.click('button:has(.fa-save)');
  await page.waitForURL(/folder=drafts/);
  await page.reload();
  await page.click('.email-item:has-text("Testing drafts")');
  assert.match(await page.locator('.ql-editor').innerText(), /Draft body/);
  await page.click('#composeForm button[type=submit]');
  await page.waitForURL(/folder=sent/);
  await page.click('.email-item:has-text("Testing drafts")');
  await page.locator('.email-body:has-text("Draft body")').waitFor();
  await page.goto(host + '/pages/chat.html');
  await page.fill('#messageInput', 'Local chat text');
  await page.click('#sendButton');
  await page.reload();
  await page.locator('.message p:has-text("Local chat text")').waitFor();
  await page.goto(host + '/index.html');
  const [reply] = await page.evaluate(() => window.dashboardRecords('Sample <b>reply</b>'));
  await page.goto(host + '/' + reply.href);
  await page.locator('.flow-highlight .flow-task').first().waitFor();
  const [chat] = await page.evaluate(() => window.dashboardRecords('Local chat text'));
  await page.goto(host + '/' + chat.href);
  await page.locator('.flow-highlight .flow-event').click();
  await page.locator('dialog.event-editor button[type=submit]').click();
  await page.reload();
  await page.locator('.flow-highlight a.flow-event').click();
  await page.locator('dialog.event-editor .flow-back').click();
  await page.locator('.flow-highlight:has-text("Local chat text")').waitFor();
  await page.goto(host + '/pages/calendar.html');
  await page.locator('[data-flow-agenda]:has-text("Local chat text")').waitFor();
  await page.goto(host + '/index.html');
}

async function checkMore(page, host) {
  await page.goto(host + '/pages/timeline.html');
  await page.fill('#userSearch', 'Jane Smith');
  assert.equal(await page.locator('.timeline-item:visible').count(), 1);
  await page.click('[data-type=transaction] button');
  await page.locator('.modal.show a[download]').waitFor();
  await page.goto(host + '/pages/settings.html');
  await page.fill('#siteName', 'Test demo');
  await page.click('#general [type=submit]');
  await page.reload();
  assert.equal(await page.inputValue('#siteName'), 'Test demo');
  await page.click('#advanced-tab');
  const exported = page.waitForEvent('download');
  await page.click('[data-backup]');
  const json = JSON.parse((await (await (await exported).createReadStream()).toArray()).join(''));
  assert.equal(json.settings.siteName, 'Test demo');
  assert.ok(!('smtpPassword' in json.settings));
  const about = page.locator('.footer-links a').first();
  assert.match(await about.getAttribute('href'), /github\.com\/puikinsh\/concept#readme$/);
  await page.goto(host + '/pages/apps/influencer-finder.html');
  await page.fill('.influencer-search-form input', 'Henry');
  assert.equal(await page.locator('.influencer-card:visible').count(), 1);
  await page.goto(host + '/pages/apps/influencer-profile.html');
  await page.click('#packages-tab');
  await page.locator('.pricing-card .btn').first().click();
  await page.locator('#subject').waitFor();
  assert.match(await page.inputValue('#subject'), /150/);
}
