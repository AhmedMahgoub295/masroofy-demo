import puppeteer from 'puppeteer-core';
const BASE='http://localhost:3300'; const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-gpu']});
const page=await (await b.createBrowserContext()).newPage(); const errs=[];
page.on('pageerror',e=>errs.push(String(e))); page.on('console',m=>{if(m.type()==='error')errs.push(m.text())}); page.on('response',r=>{if(r.status()>=400)errs.push(r.status()+' '+r.url())});
await page.setViewport({width:390,height:844,deviceScaleFactor:2,isMobile:true,hasTouch:true});
await page.goto(BASE+'/',{waitUntil:'networkidle0'}); await page.goto(BASE+'/login/',{waitUntil:'networkidle0'});
await page.evaluate(()=>[...document.querySelectorAll('button')].find(x=>/demo|التجريبية/.test(x.innerText))?.click()); await sleep(2000);
for (const r of ['app','app/transactions','app/budgets','app/debts','app/goals','app/reports','app/settings']) { await page.goto(BASE+'/'+r+'/',{waitUntil:'networkidle0'}); await sleep(500); console.log(r, await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth?'ok':'OVERFLOW')); }
await page.goto(BASE+'/nope/',{waitUntil:'networkidle0'}); console.log('errors',errs.length, errs.slice(0,5));
await b.close();
