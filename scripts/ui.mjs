import puppeteer from 'puppeteer-core';
const BASE = 'http://localhost:3000/masroofy-demo';
const PROFILE = process.env.PROFILE || '/tmp/pp-profile';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', userDataDir: PROFILE, args: ['--no-sandbox', '--disable-gpu'] });
const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 900 });
const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
await page.goto(BASE + '/app', { waitUntil: 'networkidle0' }); await sleep(2000);
await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find((e) => /معاملة جديدة|New transaction/i.test(e.innerText)); b && b.click(); });
await sleep(1200);
const fields = await page.evaluate(() => [...document.querySelectorAll('input,select,textarea')].map((e) => ({
  tag: e.tagName, type: e.type, id: e.id, name: e.name, ph: e.placeholder, val: e.value,
  label: (document.querySelector(`label[for="${e.id}"]`) || {}).innerText || '',
  opts: e.tagName === 'SELECT' ? [...e.options].slice(0, 4).map((o) => o.value + ':' + o.text) : undefined,
})));
console.log(JSON.stringify(fields, null, 1));
const btns = await page.evaluate(() => [...document.querySelectorAll('button')].map((b) => b.innerText.trim()).filter(Boolean).slice(0, 12));
console.log('BUTTONS', JSON.stringify(btns));
console.log('pageerrors', errors.length);
await browser.close();
