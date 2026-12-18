import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const b=await chromium.launch({channel:"chrome"});
try{
for(const width of [1440,390,320]){
const p=await b.newPage({viewport:{width,height:900},hasTouch:width<500,reducedMotion:width<500?'reduce':'no-preference'});
p.on('pageerror',e=>console.log(e.message));
await p.goto('http://localhost:4321/');await p.waitForTimeout(750);
await p.locator('#contact').evaluate(el=>el.scrollIntoView());await p.waitForTimeout(900);
const f=p.locator('footer');await f.screenshot({path:'/tmp/ft'+width+'.png'});
assert.equal(await f.locator('a[href^="tel:"]').count(),2);
await f.locator('nav a').first().hover();console.log(width,await p.evaluate(()=>[document.documentElement.scrollWidth-innerWidth,getComputedStyle(document.querySelector('footer nav a')).cursor]));
await f.locator('.up').click();await p.waitForTimeout(1200);assert(await p.evaluate(()=>scrollY<3));await p.close()
}}finally{await b.close()}
