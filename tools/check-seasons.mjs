// Run with node tools/check-seasons.mjs [local preview URL]. No external search requests.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { readFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const base=process.argv[2] || readFileSync(new URL('.serve-url',import.meta.url),'utf8').trim();
const out=fileURLToPath(new URL('.check/',import.meta.url));
mkdirSync(out,{recursive:true});
const names={a:'beijing',b:'washington',c:'castle',d:'rain'};
const args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--mute-audio'];
const browser=await chromium.launch({channel:'chrome',args}).catch(()=>chromium.launch({args}));
try {
  const context=await browser.newContext({viewport:{width:1440,height:900}});
  const page=await context.newPage(), errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',e=>{if(e.type()==='error' && /shader|webgl/i.test(e.text())) errors.push(e.text());});
  const model=page.locator('.search-observatory');
  async function selectEngine(engine,id) {
    await page.locator(`.search-engines label:has(input[value="${engine}"])`).click();
    await page.waitForSelector(`.search-observatory[data-engine="${engine}"][data-effect="${id}"][data-interactive]`);
    assert.equal(await page.locator('#home-query').inputValue(),'四季');
  }
  const round=[];
  for(let i=0;i<8;i++) {
    // Four normal loads, then a second shuffled round at phone width with
    // reduced motion. A poster should never silently pass as an interactive model.
    if(i===4) {
      await page.setViewportSize({width:390,height:844});
      await page.emulateMedia({reducedMotion:'reduce'});
    }
    await page.goto(new URL('?style=craft',base).href,{waitUntil:'domcontentloaded'});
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
    if (i===0) {
      // Resize while the scroll animation has the diorama scaled almost to
      // zero, then return without a layout resize. Never reuse a tiny buffer.
      await page.evaluate(()=>window.scrollTo({ top:550, behavior:'instant' }));
      await page.waitForSelector('.hero-copy[aria-hidden="true"]',{state:'attached'});
      await page.setViewportSize({width:1260,height:810});
      await page.waitForFunction(()=> {
        const el=document.querySelector('.search-observatory');
        return el.clientWidth > 500 && el.getBoundingClientRect().width < el.clientWidth / 3;
      });
      await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
      await page.waitForFunction(()=>document.querySelector('.search-observatory').getBoundingClientRect().width>500);
      assert(await model.evaluate(el=>el.width>=el.clientWidth*1.34 && el.height>=el.clientHeight*1.34));
      await page.setViewportSize({width:1440,height:900});
      const restored = await model.evaluate(async el => {
        const gl = el.getContext('webgl2');
        const ext = gl.getExtension('WEBGL_lose_context');
        if (!ext) return 'unsupported';
        const once = name => new Promise(resolve=>el.addEventListener(name, resolve, {once:true}));
        const lost = once('webglcontextlost');
        ext.loseContext();
        await lost;
        if (el.parentNode.hasAttribute('data-effect-visible')) return 'not suspended';
        const ready = once('webglcontextrestored');
        await new Promise(resolve=>setTimeout(resolve,100));
        ext.restoreContext();
        await ready;
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
        return !gl.isContextLost() && gl.drawingBufferWidth === el.width &&
          el.parentNode.hasAttribute('data-effect-visible') && el.hasAttribute('data-interactive');
      });
      if (restored !== 'unsupported') assert.equal(restored,true,'WebGL restore without reload');
      console.log('OK scroll/resize resolution, WebGL restore:',restored);
    }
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
      await selectEngine('bing','b');
      // Exercise the submit animation without leaving the local site.
      await page.evaluate(()=>document.querySelector('.site-search').addEventListener('submit',e=>e.preventDefault(),{once:true}));
      await page.locator('#home-query').press('Enter');
      await page.waitForTimeout(400);
    }
    console.log('OK',name,i<4?'desktop':'phone');
  }
  console.log('Rotation',round.join(''));
  // Install the simulated clock only after checking native resource timings.
  await page.clock.install();
  await page.goto(new URL('?style=craft',base).href,{waitUntil:'domcontentloaded'});
  await page.waitForSelector('.search-environment[data-effect-ready] .search-observatory');
  const order=Object.keys(names);
  const displayMs=30000;
  await page.locator('#home-query').fill('四季');
  await selectEngine('baidu','a');
  await selectEngine('google','c');
  await selectEngine('yuanbao','d');
  await page.clock.fastForward(displayMs+1000);
  assert.equal(await model.getAttribute('data-effect'),'d');
  await page.emulateMedia({reducedMotion:'no-preference'});
  // Changing the media query moves the model out of normal document flow.
  // Keep the viewport on the opening frame to exercise the visible-time clock.
  await page.waitForSelector('.stage-art .search-environment',{state:'attached'});
  await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
  await page.waitForFunction(()=>document.querySelector('.stage-art .search-environment[data-effect-visible]')
    && document.querySelector('.hero-stage').style.getPropertyValue('--shrink') === '0');
  const nextFrame=()=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  await nextFrame();
  await page.clock.fastForward(displayMs/2+1000);
  await selectEngine('bing','b');
  await nextFrame();
  await page.clock.fastForward(displayMs/2);
  assert.equal(await model.getAttribute('data-effect'),'b','click resets the timer');
  for(let i=1;i<=order.length;i++) {
    const id=order[(order.indexOf('b')+i)%order.length];
    await page.clock.fastForward(i===1 ? displayMs/2 : displayMs);
    await page.waitForSelector(`.search-observatory[data-effect="${id}"][data-interactive]`);
    assert.equal(await model.count(),1);
    assert.equal(await model.getAttribute('data-engine'),'bing');
    assert.equal(await page.locator('#home-query').inputValue(),'四季');
  }
  await page.clock.fastForward(displayMs);
  await page.waitForSelector('.search-observatory[data-effect="c"]');
  await selectEngine('bing','b'); // Already checked, but the timer has moved on.
  console.log('OK: engine scenes, timed cycle, reduced motion and preserved search');
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.addInitScript(()=>{
    const get=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(type,...args){
      return type==='webgl2' ? null : get.call(this,type,...args);
    };
  });
  for(let i=0;i<4;i++) {
    await page.goto(new URL('?style=craft',base).href,{waitUntil:'domcontentloaded'});
    await page.waitForSelector('.search-environment[data-effect-ready] .search-observatory');
    const name=names[await model.getAttribute('data-effect')];
    const src=await model.evaluate(el=>getComputedStyle(el).backgroundImage.slice(5,-2));
    assert(src.endsWith(`search-${name}.webp`));
    await page.evaluate(async url=>{const img=new Image(); img.src=url; await img.decode();},src);
  }
  assert.deepEqual(errors,[]);
  console.log('OK: WebGL2 fallback posters and console');
} finally {await browser.close();}
