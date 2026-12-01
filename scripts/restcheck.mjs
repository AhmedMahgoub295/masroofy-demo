import puppeteer from 'puppeteer-core';
const BASE = 'http://localhost:3000/masroofy-demo';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', userDataDir: '/tmp/pp-profile', args: ['--no-sandbox', '--disable-gpu'] });
const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 900 });
const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
const rest = [];
page.on('response', async (r) => {
  const u = r.url();
  if (!u.includes('/rest/v1/')) return;
  let body = '';
  try { body = (await r.text()).slice(0, 200); } catch { body = '<unreadable>'; }
  rest.push({ method: r.request().method(), path: u.split('/rest/v1/')[1].split('?')[0], status: r.status(), body });
});
await page.goto(BASE + '/app', { waitUntil: 'networkidle0' }); await sleep(2500);
console.log('URL', page.url());
const t = await page.evaluate(() => document.body.innerText);
console.log('TEXT', t.replace(/\n+/g, ' | ').slice(0, 300));
console.log('rest calls:');
for (const c of rest.slice(0, 8)) console.log(' ', c.method, c.path, c.status, c.body.replace(/\n/g, ' ').slice(0, 160));
console.log('pageerrors', errors.length);
await browser.close();
