import fs from 'node:fs';
import puppeteer from 'puppeteer-core';
const BASE = 'http://localhost:3000/masroofy-demo';
const PROFILE = process.env.PROFILE || '/tmp/pp-profile';
const KEY = fs.readFileSync('/downloads/sb-anon-key-1532a25d.txt', 'utf8').trim();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', userDataDir: PROFILE, args: ['--no-sandbox', '--disable-gpu'] });
const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 900 });
const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
await page.goto(BASE + '/app', { waitUntil: 'networkidle0' }); await sleep(2500);
console.log('URL', page.url());
const txt = await page.evaluate(() => document.body.innerText);
console.log('DASHBOARD', txt.replace(/\n+/g, ' | ').slice(0, 200));

const out = await page.evaluate(async (anonKey) => {
  const entry = Object.entries(localStorage).find(([k]) => k.startsWith('sb-') && k.endsWith('-auth-token'));
  if (!entry) return { error: 'no session in storage' };
  const sess = JSON.parse(entry[1]);
  const token = sess.access_token;
  const uid = sess.user && sess.user.id;
  const base = 'https://txaqanxaeiuycrbajabq.supabase.co/rest/v1';
  const h = (extra = {}) => ({ apikey: anonKey, Authorization: 'Bearer ' + token, 'Content-Type': 'application/json', ...extra });
  const call = async (method, path, body, extra) => {
    const r = await fetch(base + path, { method, headers: h(extra), body: body ? JSON.stringify(body) : undefined });
    let b = ''; try { b = await r.text(); } catch {}
    return { status: r.status, body: b.slice(0, 240) };
  };
  const today = new Date().toISOString().slice(0, 10);
  const acc = await call('GET', '/accounts?select=id,name');
  let accountId = null; try { accountId = JSON.parse(acc.body)[0].id; } catch {}
  const row = (userId, desc) => ({ id: crypto.randomUUID(), user_id: userId, type: 'expense', amount: 12.5, date: today, account_id: accountId, description: desc });
  const results = {
    profiles: await call('GET', '/profiles?select=id,full_name,plan'),
    accounts: acc,
    categories: await call('GET', '/categories?select=id&limit=100'),
    insertOwn: await call('POST', '/transactions', row(uid, 'real-project test'), { Prefer: 'return=representation' }),
    readBack: await call('GET', '/transactions?select=id,description,user_id'),
    insertForeign: await call('POST', '/transactions', row('11111111-1111-4111-8111-111111111111', 'foreign row')),
    insertNoUserId: await call('POST', '/transactions', { id: crypto.randomUUID(), type: 'expense', amount: 3, date: today, account_id: accountId, description: 'no user id, defaults to auth.uid()' }, { Prefer: 'return=representation' }),
    profilesOther: await call('GET', '/profiles?select=id&id=neq.' + uid),
    planEscalate: await call('PATCH', '/profiles?id=eq.' + uid, { plan: 'premium' }),
    deleteForeign: await call('DELETE', '/transactions?user_id=eq.11111111-1111-4111-8111-111111111111'),
    budgetForeign: await call('POST', '/budgets', { id: crypto.randomUUID(), user_id: '11111111-1111-4111-8111-111111111111', category_id: null, amount: 100 }),
    readBack2: await call('GET', '/transactions?select=id,description,user_id'),
  };
  return { uid, results };
}, KEY);
console.log(JSON.stringify(out, null, 1));
console.log('pageerrors', errors.length);
await browser.close();
