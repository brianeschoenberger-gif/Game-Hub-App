import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const live = process.argv.includes('--live');
const url = live ? 'https://brianeschoenberger-gif.github.io/Game-Hub-App/play.html?slug=coastal-dreams' : 'http://localhost:4173/play.html?slug=coastal-dreams';
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
try {
 const page=await browser.newPage({viewport:{width:1200,height:790}});
 page.setDefaultTimeout(90000);
 const errors=[];
 page.on('pageerror',e=>{console.warn('Browser exception',e.stack);errors.push(e.message)});
 page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())});
 page.on('console',m=>{if(m.type()==='error'){console.warn('WebGL error',m.text().slice(0,850));errors.push(m.text().slice(0,450))}});
 await page.clock.install({time:new Date('2026-12-21T16:00:00Z')});
 await page.clock.pauseAt(new Date('2026-12-21T16:01:00Z'));
 await page.goto(url,{waitUntil:'domcontentloaded'});
 console.log('Playing',page.url());
 const shell=page.locator('iframe.player-frame');
 await shell.waitFor();
 const game=shell.contentFrame();
 await game.locator('#welcome[open]').waitFor();
 const frame=page.frames().find(f=>f.url().includes('/games/Coastal-Dreams/'));
 console.log('Frame',frame.url());
 const act=async (ms=40,draw=true)=>frame.evaluate(([ms,draw])=>{window.advanceTime(ms,draw);return JSON.parse(window.render_game_to_text())},[ms,draw]);
 const shoot=async name=>{
   let state=await act();
   console.log('FRAME',name,state.assets,state.renderCalls,state.photo,JSON.stringify(state.player));
   if(live && name!=='block')return;
   if(live && name==='block')assert.equal(state.blockHomes,13);
   const buf=await shell.screenshot({type:'jpeg',quality:73,timeout:45000});
   const image=buf.toString('base64');
   for(let i=0;i<image.length;i+=6000)console.log('JPG_'+name+' '+image.slice(i,i+6000));
 };
 await frame.waitForFunction(()=>JSON.parse(window.render_game_to_text()).assets.dusk==='ready',null,{polling:250,timeout:60000});
 await shoot('menu');
 if(await game.locator('#walk-btn').count()){
   await game.locator('#walk-btn').click();
   assert((await act(16,false)).photo);
   await shoot('block');
   assert(await game.locator('#minimap').isHidden());
   assert(await game.locator('#hud').isHidden());
   await page.keyboard.down('w');await act(2800,false);await page.keyboard.up('w');
   await page.keyboard.down('r');await act(465,false);await page.keyboard.up('r');
   await shoot('porch');
   await page.keyboard.press('n');
   await shoot('evening');
   await page.keyboard.press('n');
   await page.keyboard.down('q');await act(1570,false);await page.keyboard.up('q');
   await shoot('west');
   await page.keyboard.press('o');
   await page.keyboard.press('h');
   assert(!(await act(16,false)).photo);
 }else{
   assert(!live);
   await game.locator('#free-btn').click();
   await page.keyboard.press('o');
   await shoot('before');
 }
 await page.keyboard.press('e');
 const s=await act(40);
 assert(s.driving);
 assert.deepEqual(errors,[]);
 console.log('Verified game in hub',url,s.mode,s.driving);
} finally {await browser.close()}
