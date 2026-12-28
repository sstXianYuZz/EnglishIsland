// Run with Node, Playwright and a local Chrome installation. No network or device required.
const {chromium} = require('playwright');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname,'../app/src/main/assets');
(async () => {
  const browser=await chromium.launch({channel:'chrome',headless:true,
    args:['--disable-background-networking','--mute-audio','--autoplay-policy=no-user-gesture-required']});
  try {
    const pg=await browser.newPage({offline:true,acceptDownloads:true,isMobile:true,hasTouch:true});
    const errors=[];
    pg.on('pageerror',e=>errors.push(String(e.stack || e)));
    pg.on('request',r=>{
      if(!['file:','blob:','data:'].includes(new URL(r.url()).protocol)) errors.push('remote request '+r.url());
    });
    pg.on('requestfailed',r=>{
      if(r.failure()?.errorText!=='net::ERR_ABORTED') errors.push(r.url()+' '+r.failure()?.errorText);
    });
    await pg.clock.setFixedTime(new Date('2026-12-25T12:00:00+08:00'));
    await pg.goto(pathToFileURL(path.join(root,'index.html')).href);
    for(const [width,height] of [[320,540],[360,640],[393,808],[390,880],[768,980]]) {
      await pg.setViewportSize({width,height});
      await pg.locator('.start').tap({timeout:3000});
      await pg.locator('.modal .round').tap({timeout:3000});
      assert(await pg.evaluate(()=>document.body.scrollWidth<=innerWidth));
    }
    await pg.setViewportSize({width:393,height:808});
    await require('./suite.cjs')({pg,errors,log:console.log,assert});
    assert.deepEqual([...new Set(errors)],[]);
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
