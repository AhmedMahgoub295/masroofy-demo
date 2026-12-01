import puppeteer from 'puppeteer-core';
const BASE = 'http://localhost:3200/masroofy';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-gpu'] });
const ctx = await b.createBrowserContext(); const page = await ctx.newPage();
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const go = async (p) => { await page.goto(BASE + p, { waitUntil: 'networkidle0' }); await sleep(900); };
for (const lang of ['ar', 'en']) {
  await page.setCookie({ name: 'masroofy-lang', value: lang, url: BASE });
  await go('/'); await page.screenshot({ path: `m-${lang}-landing.png` });
  await go('/login'); await page.screenshot({ path: `m-${lang}-login.png` });
  await page.evaluate(() => [...document.querySelectorAll('button')].find((x) => /demo|التجريبية/.test(x.innerText))?.click()); await sleep(2000);
  for (const r of ['app', 'app/transactions', 'app/budgets', 'app/debts', 'app/goals', 'app/reports', 'app/settings']) {
    await go('/' + r + '/'); // hard load = refresh/deep link
    const o = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth, document.documentElement.dir, document.body.innerText.length]);
    console.log(lang, r, 'scrollW', o[0], 'vw', o[1], o[2], 'textlen', o[3], o[0] > o[1] ? 'OVERFLOW' : 'ok');
    await page.screenshot({ path: `m-${lang}-${r.replace('/', '-')}.png` });
  }
}
await b.close();
