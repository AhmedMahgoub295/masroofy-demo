import puppeteer from 'puppeteer-core';
const BASE = 'http://localhost:3200/masroofy'; const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-gpu'] });
async function run(lang, theme) {
  const page = await (await b.createBrowserContext()).newPage();
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await page.setCookie({ name: 'masroofy-lang', value: lang, url: BASE }, { name: 'masroofy-theme', value: theme, url: BASE });
  const tag = `${lang}-${theme}`;
  const chk = async (name) => { await sleep(700); const o = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth, document.documentElement.dir, document.documentElement.dataset.theme]); console.log(tag, name, o[0] > o[1] ? 'OVERFLOW' : 'ok', o.join(' ')); await page.screenshot({ path: `m-${tag}-${name}.png` }); };
  const go = async (p) => { await page.goto(BASE + p, { waitUntil: 'networkidle0' }); };
  for (const p of ['', '/login/', '/register/', '/forgot-password/', '/reset-password/']) { await go('/' + p.replace(/^\//, '')); await chk('pub' + p.replace(/\W/g, '') || 'landing'); }
  await go('/login/'); await page.evaluate(() => [...document.querySelectorAll('button')].find((x) => /demo|التجريبية/.test(x.innerText))?.click()); await sleep(2000);
  for (const r of ['app', 'app/transactions', 'app/budgets', 'app/debts', 'app/goals', 'app/reports', 'app/settings']) { await go('/' + r + '/'); await chk(r.replace('/', '-')); }
  await go('/app/transactions/');
  await page.evaluate(() => document.querySelector('nav[aria-label=Primary] button[aria-label]')?.click()); await chk('addsheet'); await page.keyboard.press('Escape');
  await go('/app/'); await page.evaluate(() => [...document.querySelectorAll('[role=tab]')].find((x) => /year|السنة/i.test(x.innerText))?.click()); await chk('dash-year');
  await go('/app/goals/'); await page.evaluate(() => document.querySelector('main button')?.click()); await chk('goals-click');
  await page.close();
}
await run('en', 'light'); await run('en', 'dark'); await run('ar', 'dark'); await b.close();
