import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
const BASE = process.env.BASE || 'http://127.0.0.1:3100/masroofy-demo';
const res = []; const check = (n, ok, x='') => { res.push(ok); console.log(`${ok?'PASS':'FAIL'}  ${n} ${x}`); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox','--disable-gpu'] });
const page = await (await browser.createBrowserContext()).newPage();
await page.setViewport({ width: 1440, height: 900 });
const errors = []; page.on('pageerror', e => errors.push(String(e)));
const cdp = await page.createCDPSession(); await cdp.send('Page.setDownloadBehavior', { behavior: 'allow', downloadPath: '/tmp/dl' });
const text = () => page.evaluate(() => document.body.innerText);
const go = async p => { await page.goto(BASE + p, { waitUntil: 'networkidle0' }); await sleep(800); };
const clickText = async (re) => page.evaluate((src) => { const rx = new RegExp(src,'i'); const b=[...document.querySelectorAll('button,a')].find(e=>rx.test(e.innerText)); if(!b) return false; b.click(); return true; }, re.source);
const data = () => page.evaluate(() => {
  const raw0 = localStorage.getItem('masroofy:v1:session');
  let uid = null; try { const s = JSON.parse(raw0); uid = typeof s === 'string' ? s : (s && (s.userId || s.id || s.user || s.uid)); } catch { uid = raw0; }
  if (!uid) return null;
  const raw = localStorage.getItem('masroofy:v1:data:' + uid); return raw ? JSON.parse(raw) : null;
});

await go('/register');
await page.type('input[autocomplete=name]', 'Backup Tester');
await page.type('input[type=email]', 'backup' + Date.now() + '@example.com');
const pws = await page.$$('input[type=password]');
await pws[0].type('Testpass123'); await pws[1].type('Testpass123');
await page.evaluate(() => document.querySelector('form').requestSubmit());
await sleep(2500);
check('registered and landed in app', page.url().includes('/app'), page.url());

await go('/app/settings');
await clickText(/Load sample data|تحميل بيانات تجريبية/); await sleep(1500);
const before = await data();
check('sample data loaded', !!before && before.transactions.length > 0, before ? `${before.transactions.length} tx` : 'none');

check('export button clicked', await clickText(/Download backup|تنزيل نسخة/));
let file = null;
for (let i = 0; i < 40; i++) { await sleep(250); const f = fs.readdirSync('/tmp/dl').filter(n => n.endsWith('.json')); if (f.length) { file = '/tmp/dl/' + f[0]; break; } }
check('backup file downloaded', !!file, file || '');
let bk = null; if (file) { bk = JSON.parse(fs.readFileSync(file, 'utf8')); }
if (bk) {
  check('backup is version 2', bk.version === 2, String(bk.version));
  check('backup has all arrays', ['transactions','accounts','categories','budgets','debts','goals','recurring'].every(k => Array.isArray(bk.data[k])), Object.keys(bk.data).join(','));
  check('backup counts match data', bk.counts && bk.counts.transactions === before.transactions.length, JSON.stringify(bk.counts));
  check('backup has settings/profile', !!bk.settings && !!bk.settings.language, JSON.stringify(bk.settings||{}).slice(0,60));
}

// clear all
check('clear-all clicked', await clickText(/Delete all my financial data|حذف كل بياناتي/)); await sleep(600);
await page.evaluate(() => { const b=[...document.querySelectorAll('button')].filter(e=>/^(Delete|حذف)$/i.test(e.innerText.trim())); b[b.length-1]?.click(); });
await sleep(1500);
const cleared = await data();
check('clear-all emptied data', !cleared || cleared.transactions.length === 0, cleared ? `${cleared.transactions.length} tx` : 'null');

// restore
const input = await page.$('input[type=file]');
await input.uploadFile(file); await sleep(800);
const dlg = await text();
check('restore dialog shows counts', /transactions|معاملة/.test(dlg), dlg.split('\n').filter(l=>/transaction|معاملة/i.test(l))[0] || '');
await page.evaluate(() => { const b=[...document.querySelectorAll('button')].filter(e=>/^(Restore|استعادة)$/i.test(e.innerText.trim())); b[b.length-1]?.click(); });
await sleep(2000);
const after = await data();
check('restore brought data back', !!after && after.transactions.length === before.transactions.length, after ? `${after.transactions.length} vs ${before.transactions.length}` : 'null');
check('restore kept settings', !!after && after.accounts.length === before.accounts.length, after ? `accounts ${after.accounts.length}/${before.accounts.length}` : '');

// corrupt file
fs.writeFileSync('/tmp/dl/bad.json', JSON.stringify({ version: 2, transactions: 'nope' }));
const inp2 = await page.$('input[type=file]'); await inp2.uploadFile('/tmp/dl/bad.json'); await sleep(1200);
const t2 = await text();
check('corrupt backup rejected with message', /Invalid backup file|ملف غير صالح/.test(t2), t2.split('\n').find(l=>/invalid|غير صالح/i.test(l)) || '');
const stillOk = await data();
check('corrupt import left data intact', !!stillOk && stillOk.transactions.length === before.transactions.length, stillOk ? `${stillOk.transactions.length} tx` : 'null');
await page.screenshot({ path: 'mshots/backup-restored.png' });
await browser.close();
console.log(`\n${res.filter(Boolean).length}/${res.length} passed; pageerrors: ${errors.length}`, errors.slice(0,3));
