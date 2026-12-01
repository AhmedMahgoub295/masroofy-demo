import puppeteer from 'puppeteer-core';
const BASE='http://localhost:3200/masroofy'; const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-gpu']});
for (const lang of ['en','ar']) {
 const page=await (await b.createBrowserContext()).newPage();
 await page.setViewport({width:390,height:844,deviceScaleFactor:2,isMobile:true,hasTouch:true});
 await page.setCookie({name:'masroofy-lang',value:lang,url:BASE});
 await page.goto(BASE+'/login/',{waitUntil:'networkidle0'}); await page.evaluate(()=>[...document.querySelectorAll('button')].find(x=>/demo|التجريبية/.test(x.innerText))?.click()); await sleep(2000);
 for (const r of ['app','app/transactions','app/budgets','app/reports','app/settings']) { await page.goto(BASE+'/'+r+'/',{waitUntil:'networkidle0'}); await sleep(700);
  const o=await page.evaluate(()=>[document.documentElement.scrollWidth,innerWidth]); console.log(lang,r,o[0]>o[1]?'OVERFLOW':'ok');
  if(r==='app') { await page.screenshot({path:`n-${lang}-dash.png`,clip:{x:0,y:80,width:390,height:260}});
    const tabs=await page.evaluate(()=>{const t=document.querySelector('[role=tablist]'); return [t.scrollWidth,t.clientWidth]}); console.log('tabs scrollW/clientW',tabs);}
  if(r==='app/transactions') { await page.screenshot({path:`n-${lang}-tx.png`});
    await page.evaluate(()=>document.querySelector('[role=menu]')||document.querySelector('button[aria-label="⋯"]')?.click()); await sleep(400); await page.screenshot({path:`n-${lang}-tx-menu.png`});
    const m=await page.evaluate(()=>[...document.querySelectorAll('[role=menuitem]')].map(x=>x.innerText)); console.log('menu',m);
    const before=await page.evaluate(()=>document.body.innerText.match(/\d+(?= (transactions|معاملة))/)?.[0]);
    await page.evaluate(()=>[...document.querySelectorAll('[role=menuitem]')].find((x,i)=>i===1)?.click()); await sleep(800);
    const after=await page.evaluate(()=>document.body.innerText.match(/\d+(?= (transactions|معاملة))/)?.[0]); console.log('count before/after duplicate',before,after); }
 }
}
await b.close();
