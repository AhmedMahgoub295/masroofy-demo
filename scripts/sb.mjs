import puppeteer from 'puppeteer-core';
const BASE = process.env.BASE || 'http://127.0.0.1:3101/masroofy-demo';
const results = []; const check = (n, ok, extra='') => { results.push([n, ok]); console.log(`${ok?'PASS':'FAIL'}  ${n} ${extra}`); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox','--disable-gpu'] });
const ctx = await browser.createBrowserContext(); const page = await ctx.newPage();
const errors = []; page.on('pageerror', e => errors.push(String(e))); page.on('console', m => { if (m.type()==='error') errors.push(m.text()); });
const text = () => page.evaluate(() => document.body.innerText);
const go = async p => { await page.goto(BASE + p, { waitUntil: 'networkidle0' }); await sleep(900); };
const setLang = l => page.setCookie({ name: 'masroofy-lang', value: l, url: BASE });

await page.setViewport({ width: 1440, height: 900 });
await go('/login');
let t = await text();
check('login page loads in supabase mode', t.includes('Masroofy') || t.includes('مصروفي'));
check('email+password form present', (await page.$('input[type=email]')) !== null);
check('google button visible (supabase mode)', (await page.$('[data-testid=google], button[data-provider=google]')) !== null || /google/i.test(await page.content()));
const gsel = await page.evaluate(() => {
  const b = [...document.querySelectorAll('button,a')].find(el => /google/i.test(el.textContent||'') || /google/i.test(el.getAttribute('aria-label')||''));
  if (!b) return null; b.setAttribute('data-found','1'); return b.textContent.trim().slice(0,60);
});
check('google control found: ' + JSON.stringify(gsel), !!gsel);

// intercept authorize
let authUrl = null;
await page.setRequestInterception(true);
page.on('request', req => {
  const u = req.url();
  if (u.includes('/auth/v1/authorize')) { authUrl = u; req.abort(); return; }
  if (u.includes('fakeproject')) { req.abort(); return; }
  req.continue();
});
await page.click('[data-found="1"]').catch(e => console.log('click err', e.message));
await sleep(2500);
check('google click hit authorize endpoint', !!authUrl, authUrl ? '' : '(no request seen)');
if (authUrl) {
  const u = new URL(authUrl);
  check('provider=google', u.searchParams.get('provider') === 'google', u.searchParams.get('provider'));
  const rd = u.searchParams.get('redirect_to') || '';
  check('redirect_to keeps base path /masroofy-demo/app/', /^https?:\/\/[^/]+\/masroofy-demo\/app\/?$/.test(rd), rd);
  check('pkce challenge present', (u.searchParams.get('code_challenge') || '').length > 20 && /^s256$/i.test(u.searchParams.get('code_challenge_method') || ''), u.searchParams.get('code_challenge_method'));
  console.log('AUTHURL ' + authUrl);
}

// 390px login, both langs
for (const lang of ['ar','en']) {
  await setLang(lang); await page.setViewport({ width: 390, height: 844 }); await go('/login');
  const ov = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, dir: document.documentElement.dir || document.body.dir }));
  check(`login 390 ${lang} no h-overflow`, ov.sw <= ov.cw + 1, JSON.stringify(ov));
  const gb = await page.evaluate(() => [...document.querySelectorAll('button,a')].some(el => /google/i.test(el.textContent||'')));
  check(`google btn at 390 ${lang}`, gb);
  await page.screenshot({ path: `mshots/sb-login-${lang}-390.png` });
}
// demo mode must still work in supabase mode
await page.setViewport({ width: 1440, height: 900 });
await setLang('en'); await go('/login');
await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => /demo|التجريبية/i.test(b.innerText))?.click());
await sleep(2500);
check('demo mode still works in supabase mode', page.url().includes('/app'), page.url());
const dt = await text();
check('demo dashboard has data', /Supermarket|بقالة|Transaction/i.test(dt), dt.slice(0, 80).replace(/\n/g, ' '));
await page.screenshot({ path: 'mshots/sb-demo.png' });
await browser.close();
console.log(`\n${results.filter(r=>r[1]).length}/${results.length} passed`);
console.log('errors:', errors.slice(0,5));
