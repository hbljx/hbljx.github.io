// Run with node tools/check-seasons.mjs [local preview URL]. No external search requests.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { readFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const base=process.argv[2] || readFileSync(new URL('.serve-url',import.meta.url),'utf8').trim();
const out=fileURLToPath(new URL('.check/',import.meta.url));
mkdirSync(out,{recursive:true});
const names={a:'beijing',b:'washington',c:'castle',d:'rain'};
const args=['--use-angle=swiftshader','--enable-unsafe-swiftshader'];
const browser=await chromium.launch({channel:'chrome',args}).catch(()=>chromium.launch({args}));
try {
  const context=await browser.newContext({viewport:{width:1440,height:900}});
  const page=await context.newPage(), errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',e=>{if(e.type()==='error' && /shader|webgl/i.test(e.text())) errors.push(e.text());});
  const model=page.locator('.search-observatory');
  const round=[];
  for(let i=0;i<8;i++) {
    // Four normal loads, then a second shuffled round at phone width with
    // reduced motion. A poster should never silently pass as an interactive model.
    if(i===4) {
      await page.setViewportSize({width:390,height:844});
      await page.emulateMedia({reducedMotion:'reduce'});
    }
    await page.goto(base,{waitUntil:'domcontentloaded'});
    await page.waitForSelector('.search-environment[data-effect-ready] .search-observatory');
    const id=await model.getAttribute('data-effect'),name=names[id];
    assert.equal(await model.getAttribute('data-interactive'),'',name);
    const resources=await page.evaluate(()=>performance.getEntriesByType('resource').map(e=>new URL(e.name).pathname));
    const loaded=resources.filter(url=>/\/(?:seasons\/(beijing|castle|washington)|search-effect-rain)\.js$/.test(url));
    assert.equal(loaded.length,1);
    assert(loaded[0].endsWith(`${name}.js`));
    assert(!resources.some(path=>/search-effect-(index|portal|optics)|search-.*\.webp/.test(path)));
    assert.notEqual(round.at(-1),id);
    round.push(id);
    if(round.length%4===0)assert.equal(new Set(round.slice(-4)).size,4);
    await page.waitForFunction(()=>document.querySelector('.search-environment').hasAttribute('data-effect-visible'));
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    const bounds=await model.boundingBox();
    assert(bounds.width>100 && bounds.x>=-1 && bounds.x+bounds.width<=page.viewportSize().width+1);
    await page.screenshot({path:out+`season-${name}-${i<4?'desktop':'phone'}.png`});
    if(i>=4) {
      // With the weather frozen, a camera gesture must actually change the pixels.
      const before=await model.screenshot();
      const x=bounds.x+bounds.width/2, y=bounds.y+bounds.height/2;
      const drag=async button=>{
        await page.mouse.move(x,y);await page.mouse.down({button});
        await page.mouse.move(x+41,y+12,{steps:3});await page.mouse.up({button});
      };
      await drag('left');
      const orbit=await model.screenshot();assert(!before.equals(orbit),'orbit');
      await drag('right');
      const pan=await model.screenshot();assert(!orbit.equals(pan),'pan');
      await page.mouse.move(x,y);await page.mouse.wheel(0,-158);
      assert(!pan.equals(await model.screenshot()),'zoom');
      await model.dblclick();assert(before.equals(await model.screenshot()),'reset');
    } else {
      await page.locator('#home-query').fill('四季');
      await page.locator('.search-engines label:has(input[value="bing"])').click();
      assert.equal(await model.getAttribute('data-engine'),'bing');
      // Exercise the submit animation without leaving the local site.
      await page.evaluate(()=>document.querySelector('.site-search').addEventListener('submit',e=>e.preventDefault(),{once:true}));
      await page.locator('#home-query').press('Enter');
      await page.waitForTimeout(400);
    }
    console.log('OK',name,i<4?'desktop':'phone');
  }
  console.log('Rotation',round.join(''));
  await page.addInitScript(()=>{
    const get=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(type,...args){
      return type==='webgl2' ? null : get.call(this,type,...args);
    };
  });
  for(let i=0;i<4;i++) {
    await page.goto(base,{waitUntil:'domcontentloaded'});
    await page.waitForSelector('.search-environment[data-effect-ready] .search-observatory');
    const name=names[await model.getAttribute('data-effect')];
    const src=await model.evaluate(el=>getComputedStyle(el).backgroundImage.slice(5,-2));
    assert(src.endsWith(`search-${name}.webp`));
    await page.evaluate(async url=>{const img=new Image(); img.src=url; await img.decode();},src);
  }
  assert.deepEqual(errors,[]);
  console.log('OK: WebGL2 fallback posters and console');
} finally {await browser.close();}
