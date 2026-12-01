import puppeteer from 'puppeteer-core';
const BASE = process.env.BASE || 'http://localhost:3100';
const results = []; const check = (name, ok, extra = '') => { results.push([name, ok]); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name} ${extra}`); };
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-gpu'] });
const ctx = await browser.createBrowserContext();
const page = await ctx.newPage(); await page.setViewport({ width: 1440, height: 900 });
const errors = []; page.on('pageerror', (e) => errors.push(String(e))); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const text = () => page.evaluate(() => document.body.innerText);
const setLang = async (l) => { await page.setCookie({ name: 'masroofy-lang', value: l, url: BASE }); };
const go = async (p) => { await page.goto(BASE + p, { waitUntil: 'networkidle0' }); await sleep(900); };
const click = async (sel) => { await page.locator(sel).setTimeout(8000).click(); await sleep(350); };
const type = async (sel, v) => { await page.locator(sel).setTimeout(8000).fill(v); };
const shot = (n) => page.screenshot({ path: `shots/${n}.png` });
const nav = async (href) => { await page.evaluate((h) => document.querySelector(`aside a[href$="${h}/"]`)?.click(), href); await sleep(1000); };

// ---- English functional run with a real (local) account ----
await setLang('en');
await go('/register');
await click('button[type=submit]'); // empty submit -> validation
let t = await text(); check('register validation shows required errors', /required/i.test(t) && /valid email/i.test(t));
await type('input[autocomplete=name]', 'Ahmed Mahgoub'); await type('input[type=email]', 'ahmed@example.com'); await type('input[autocomplete=new-password]', 'short');
await click('button[type=submit]'); t = await text(); check('short password rejected', /at least 8/i.test(t));
const pws = await page.$$('input[type=password]'); await pws[0].click({ clickCount: 3 }); await pws[0].type('secret123'); await pws[1].type('secret123');
await click('button[type=submit]'); await sleep(1500);
check('register lands on dashboard', page.url().includes('/app'));
t = await text(); check('fresh account shows empty state, no demo data', /Add your first transaction/.test(t) && !/Supermarket/.test(t));
await shot('en-dashboard-empty');
// add income
await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => b.innerText.trim() === 'Income')?.click()); await sleep(500);
await click('button[type=submit]'); t = await text(); check('transaction form rejects empty amount', /greater than zero/.test(t));
await type('input[inputmode=decimal]', '10000'); await click('button[type=submit]'); await sleep(900);
await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => b.innerText.trim() === 'Expense')?.click()); await sleep(500);
await type('input[inputmode=decimal]', '250.50'); await click('button[type=submit]'); await sleep(900);
t = await text(); check('balance = 10,000 - 250.50 = 9,749.50', t.includes('EGP\u00a09,749.50') || /EGP\s?9,749\.50/.test(t), '');
check('income card shows 10,000.00', /EGP\s?10,000\.00/.test(t));
// arabic-indic input
await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => b.innerText.trim() === 'Expense')?.click()); await sleep(500);
await type('input[inputmode=decimal]', '٤٩٫٥٠'); await click('button[type=submit]'); await sleep(900);
t = await text(); check('Arabic-Indic amount ٤٩٫٥٠ parsed as 49.50 (balance 9,700.00)', /EGP\s?9,700\.00/.test(t));
// transactions page: search + delete
await nav('/app/transactions'); t = await text(); check('transactions list shows 3 rows', /3 transactions/.test(t));
await type('input[type=text], input:not([type])', 'zzzz'); await sleep(300); t = await text(); check('search with no match shows empty state', /No matching transactions/.test(t));
await type('input[type=text], input:not([type])', ''); await sleep(300);
// budgets: free plan allows overall only
await nav('/app/budgets'); await click('button::-p-text(New budget)'); await sleep(300);
await type('input[inputmode=decimal]', '5000'); await click('button[type=submit]'); await sleep(900);
t = await text(); check('overall budget 5,000 shows 6% (299.50/5000=5.99%)', /6%/.test(t) && /EGP\s?5,000\.00/.test(t));
await click('button::-p-text(New budget)'); await sleep(300);
t = await text(); await click('button[type=submit]'); await sleep(500); t = await text();
check('free plan blocks a second overall budget / per-category budget', /already exists|Premium feature/.test(t));
await page.keyboard.press('Escape'); await sleep(200);
// debts
await nav('/app/debts'); await click('button::-p-text(New debt)'); await type('input[maxlength="80"]', 'Sara'); await type('input[inputmode=decimal]', '1000'); await click('button[type=submit]'); await sleep(900);
await click('button::-p-text(Record payment)'); await sleep(300); await type('input[inputmode=decimal]', '400'); await click('button[type=submit]'); await sleep(900);
t = await text(); check('debt: 1,000 receivable, 400 paid, remaining 600 shown, total receivables 600', (t.match(/EGP\s?600\.00/g) || []).length >= 2 && /Paid EGP\s?400\.00/.test(t));
await click('button::-p-text(Record payment)'); await sleep(300); await type('input[inputmode=decimal]', '700'); await click('button[type=submit]'); await sleep(500); t = await text();
check('overpayment rejected', /more than the remaining/.test(t)); await page.keyboard.press('Escape'); await sleep(200);
// goals locked on free
await nav('/app/goals'); t = await text(); check('savings goals locked on Free plan', /Premium feature/.test(t));
await nav('/app/settings'); await click('button::-p-text(Activate Premium)'); await sleep(800);
await nav('/app/goals'); await click('button::-p-text(New goal)'); await type('input[maxlength="60"]', 'Emergency fund'); await type('input[inputmode=decimal]', '10000'); await click('button[type=submit]'); await sleep(900);
await click('button::-p-text(Add funds)'); await type('input[inputmode=decimal]', '2500'); await click('button[type=submit]'); await sleep(900);
t = await text(); check('goal: 2,500 of 10,000 = 25%', /25%/.test(t) && /EGP\s?2,500\.00/.test(t));
await nav('/app'); t = await text(); check('balance after debt payment +400 and goal -2,500 = 7,600.00', /EGP\s?7,600\.00/.test(t));
check('current savings card = 2,500.00', /Current savings\s*\n?\s*EGP\s?2,500\.00/.test(t));
// logout / login / isolation
await page.evaluate(() => document.querySelector('aside button[aria-label="Log out"]')?.click()); await sleep(1200);
check('logout returns to landing', page.url().replace(/\/$/,'') === BASE);
await go('/login'); await type('input[type=email]', 'ahmed@example.com'); await type('input[type=password]', 'wrongpass1'); await click('button[type=submit]'); await sleep(900); t = await text();
check('wrong password rejected', /Incorrect email or password/.test(t));
await go('/register'); await type('input[autocomplete=name]', 'Second User'); await type('input[type=email]', 'second@example.com'); const p2 = await page.$$('input[type=password]'); await p2[0].type('secret123'); await p2[1].type('secret123'); await click('button[type=submit]'); await sleep(1500);
t = await text(); check('second user sees none of first user\'s data (isolation)', /Add your first transaction/.test(t) && !/9,700/.test(t));
await page.evaluate(() => document.querySelector('aside button[aria-label="Log out"]')?.click()); await sleep(1000);
await go('/login'); await type('input[type=email]', 'ahmed@example.com'); await type('input[type=password]', 'secret123'); await click('button[type=submit]'); await sleep(1500);
t = await text(); check('login restores first user data', /EGP\s?7,600\.00/.test(t));
await go('/app'); // guard
await page.evaluate(() => document.querySelector('aside button[aria-label="Log out"]')?.click()); await sleep(800);
await go('/app/budgets'); check('protected route redirects anonymous to /login', page.url().includes('/login'));

// ---- Screenshots: demo mode in both languages ----
for (const lang of ['ar', 'en']) {
  await setLang(lang); await go('/'); await shot(`${lang}-landing`);
  await page.evaluate(() => window.scrollTo(0, 1500)); await sleep(400); await shot(`${lang}-landing-2`);
  await go('/login'); await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => /demo|التجريبية/.test(b.innerText))?.click()); await sleep(2000);
  check(`${lang}: demo mode opens dashboard`, page.url().includes('/app'));
  const dir = await page.evaluate(() => [document.documentElement.dir, document.documentElement.lang]); check(`${lang}: html dir/lang = ${dir}`, lang === 'ar' ? dir[0] === 'rtl' && dir[1] === 'ar' : dir[0] === 'ltr' && dir[1] === 'en');
  await go('/app'); await shot(`${lang}-dashboard`); await page.evaluate(() => [...document.querySelectorAll('[role=tab]')].find((b) => /This year|هذه السنة/.test(b.innerText))?.click()); await sleep(900); await shot(`${lang}-dashboard-year`); await page.evaluate(() => [...document.querySelectorAll('[role=tab]')].find((b) => /This month|هذا الشهر/.test(b.innerText))?.click()); await sleep(500);
  for (const [h, n] of [['/app/transactions', 'transactions'], ['/app/budgets', 'budgets'], ['/app/debts', 'debts'], ['/app/goals', 'savings'], ['/app/reports', 'reports'], ['/app/settings', 'settings']]) { await nav(h); await sleep(600); await shot(`${lang}-${n}`); }
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true }); await go('/app'); await shot(`${lang}-mobile-dashboard`); await nav; 
  await page.evaluate(() => document.querySelector('nav[aria-label=Primary] button[aria-label]')?.click()); await sleep(500); await shot(`${lang}-mobile-add`); await page.keyboard.press('Escape');
  await page.goto(BASE + '/app/budgets', { waitUntil: 'networkidle0' }); await sleep(800); await shot(`${lang}-mobile-budgets`);
  await page.setViewport({ width: 1440, height: 900 });
  await page.goto(BASE + '/app', { waitUntil: 'networkidle0' }); await sleep(600);
  await page.evaluate(() => document.querySelector('aside button[aria-label]')?.click()); await sleep(800);
}
// dark mode
await setLang('ar'); await go('/login'); await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => /التجريبية/.test(b.innerText))?.click()); await sleep(1800);
await page.evaluate(() => document.querySelector('header button[aria-label*="mode"]')?.click()); await sleep(600); await shot('ar-dashboard-dark');
const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor); check('dark mode applies dark background', bg !== 'rgb(247, 249, 252)', bg);
const font = await page.evaluate(() => getComputedStyle(document.body).fontFamily); check('Arabic UI font stack starts with Cairo', /Cairo/.test(font.split(',')[0]), font.slice(0, 40));
check('no uncaught page errors', errors.filter((e) => !/favicon|Failed to load resource/.test(e)).length === 0, errors.slice(0, 2).join(' | '));
await browser.close();
const failed = results.filter((r) => !r[1]).length; console.log(`\n${results.length - failed}/${results.length} passed`); process.exit(failed ? 1 : 0);
