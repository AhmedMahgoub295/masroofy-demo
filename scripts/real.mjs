import puppeteer from 'puppeteer-core';
const BASE = 'http://127.0.0.1:3102/masroofy-demo';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox','--disable-gpu'] });
const page = await (await browser.createBrowserContext()).newPage();
await page.setViewport({ width: 1440, height: 900 });
const errors = []; page.on('pageerror', e => errors.push(String(e)));
await page.goto(BASE + '/login', { waitUntil: 'networkidle0' }); await sleep(800);
let authUrl = null;
await page.setRequestInterception(true);
page.on('request', r => { if (r.url().includes('/auth/v1/authorize')) { authUrl = r.url(); r.abort(); } else r.continue(); });
await page.evaluate(() => { const b = [...document.querySelectorAll('button,a')].find(e => /google/i.test(e.textContent || '')); b && b.click(); });
await sleep(2500);
console.log('AUTHURL', authUrl);
if (authUrl) { const u = new URL(authUrl); console.log('host', u.host, 'provider', u.searchParams.get('provider'), 'redirect_to', u.searchParams.get('redirect_to'), 'method', u.searchParams.get('code_challenge_method')); }
console.log('pageerrors', errors.length);
await browser.close();
