import puppeteer from 'puppeteer-core';
const BASE = process.env.BASE;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-gpu'] });
const page = await (await browser.createBrowserContext()).newPage();
await page.setViewport({ width: 1440, height: 900 });
const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
await page.goto(BASE + '/login', { waitUntil: 'networkidle0' }); await sleep(800);
const hasGoogle = await page.evaluate(() => [...document.querySelectorAll('button,a')].some((e) => /google/i.test(e.textContent || '')));
const hasEmail = (await page.$('input[type=email]')) !== null;
let authUrl = null;
await page.setRequestInterception(true);
page.on('request', (r) => { if (r.url().includes('/auth/v1/authorize')) { authUrl = r.url(); r.abort(); } else r.continue(); });
if (hasGoogle) {
  await page.evaluate(() => { const b = [...document.querySelectorAll('button,a')].find((e) => /google/i.test(e.textContent || '')); b && b.click(); });
  await sleep(2500);
}
console.log('BASE', BASE, '| google button', hasGoogle, '| email form', hasEmail, '| authorize', authUrl ? new URL(authUrl).host + ' ' + new URL(authUrl).searchParams.get('provider') : 'none', '| pageerrors', errors.length);
await browser.close();
