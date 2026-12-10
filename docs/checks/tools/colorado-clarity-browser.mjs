import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { chromium, webkit } from 'playwright';
import { expect } from '@playwright/test';
import { preview } from 'astro';

const output = 'docs/checks/ColoradoClarity/attempt-1/';
const json = async path => JSON.parse(await readFile(path, 'utf8'));
const source = await json('public/data/colorado/barcode.json');
const meta = await json('public/data/colorado/meta.json');
const { changedFootprints } = await json(output + 'data.json');
const sorted = source.bi.map((cell, i) => ({ cell, b: source.b[i], d: source.d[i] }))
  .sort((a,b) => a.b-b.b || a.cell-b.cell);
const grid = await readFile('public/data/colorado/grid.f32');
const min = grid.readFloatLE(meta.min.cell*4);
const max = grid.readFloatLE(meta.max.cell*4);
const url = 'http://127.0.0.1:4321/rising-water/';
const readouts = [];
let browser;
let server;
const ready = page => page.waitForSelector('[data-ready="true"]');
const settle = page => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));

async function inspectCanvas(page) {
  // Capture actual draw commands, using the plotted diagonal and infinity line as independent calibration.
  return page.evaluate(async ({sorted,min,max,cases}) => {
    const ex = document.querySelector('[data-explorer]').__explorer;
    const ctx = ex.els.strip.getContext('2d');
    let arcs, labels, paths, path, pendingArc;
    const previous = new Map();
    function wrap(name, capture) {
      const original = ctx[name];
      previous.set(name, original);
      ctx[name] = function(...args) { capture(...args); return original.apply(this,args); };
    }
    wrap('clearRect', () => { arcs=[]; labels=[]; paths=[]; path=[]; });
    wrap('beginPath', () => { path=[]; pendingArc=null; });
    wrap('moveTo', (x,y) => path.push([x,y]));
    wrap('lineTo', (x,y) => path.push([x,y]));
    wrap('arc', (x,y) => { pendingArc=[x,y]; });
    wrap('fill', () => { if(pendingArc) arcs.push([...pendingArc,'filled']); });
    wrap('stroke', () => {
      if(pendingArc) arcs.push([...pendingArc,'ring']);
      if(path.length===2) paths.push([...path,ctx.getLineDash().length]);
    });
    wrap('fillText', (s,x,y) => labels.push([s,x,y]));
    const frame = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const result = [];
    try {
      for (const [level,units,pacing] of [[1600,'m','linear'],[max,'ft','percentile']]) {
        ex.update({minPersistence:1, topN:600, view:'diagram', units, pacing});
        ex.setLevel(level);
        await frame();
        const diagonal = paths.find(([[x1,y1],[x2,y2],dash]) => !dash && x2-x1>50 && Math.abs((x2-x1)-(y1-y2)) < 1e-7);
        if(!diagonal) throw Error('Missing diagonal');
        const [[x0,y0],[x1]] = diagonal;
        const dashed = paths.filter(([[x,y],[u,v],dash]) => dash && u-x>50 && y===v);
        const yInf = Math.min(...dashed.map(p=>p[0][1]));
        const scale = (x1-x0)/(max-min);
        const filled = arcs.filter(p=>p[2]==='filled');
        const rings = arcs.filter(p=>p[2]==='ring');
        const living = sorted.filter(b=>b.b<=level && (b.d===null || level<b.d));
        if(filled.length!==600 || rings.length!==living.length) throw Error('Dot/ring count mismatch '+[filled.length,rings.length,living.length]);
        let maxError = 0;
        for(const [bars,commands,live] of [[sorted,filled,false],[living,rings,true]]) {
          for(let i=0;i<bars.length;i++) {
            const b=bars[i], x=x0+(b.b-min)*scale;
            const y=live ? y0-(level-min)*scale : b.d===null ? yInf : y0-(b.d-min)*scale;
            maxError=Math.max(maxError,Math.abs(x-commands[i][0]),Math.abs(y-commands[i][1]));
          }
        }
        if(maxError>1e-6 || !labels.some(l=>l[0].endsWith(units))) throw Error('Incorrect diagram projection or axis units: '+maxError);
        result.push({level,units,pacing,filled:filled.length,rings:rings.length,maxErrorPx:maxError});
      }
    } finally {
      for (const [name,method] of previous) ctx[name]=method;
    }
    let verified = 0;
    for(const c of cases) {
      if(!ex.selectCell(c.bi)) throw Error('Missing cell '+c.bi);
      for(const after of [false,true]) {
        if(after) ex.setLevel(ex.selected.death);
        await frame();
        const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', ex.mask));
        const hash=Array.from(bytes,n=>n.toString(16).padStart(2,'0')).join('');
        if(hash!==c.sha256) throw Error('Footprint mismatch for '+c.bi+' after merge='+after);
        verified++;
      }
    }
    return {diagram:result, distinctPlateauLakes:cases.length, preAndPostSpillMasks:verified};
  },{sorted,min,max,cases:changedFootprints});
}

try {
  server = await preview({server:{host:'127.0.0.1',port:4321},vite:{preview:{strictPort:true}}});
  assert.equal(server.port,4321);
  browser = await chromium.launch();
  for (const [width,height] of [[375,812],[768,1024],[1280,800]]) {
    for (const colorScheme of ['light','dark']) {
      const context = await browser.newContext({viewport:{width,height}, reducedMotion:'reduce', colorScheme,deviceScaleFactor:1});
      try {
        const page = await context.newPage();
        const errors=[];
        page.on('pageerror',error=>errors.push(error.message));
        page.on('console',msg=>{if(msg.type()==='error') errors.push(msg.text());});
        await page.goto(url);
        await ready(page);
        await page.evaluate(()=>document.fonts.ready);
        const layout = await page.evaluate(() => {
          const root=document.querySelector('[data-explorer]');
          const map=root.querySelector('[data-ex-map]').getBoundingClientRect();
          return {width:document.documentElement.scrollWidth,height:document.scrollingElement.scrollHeight,
            computeMs:Number(root.dataset.computeMs),aspect:map.width/map.height};
        });
        assert.equal(layout.width,width);
        assert(Math.abs(layout.aspect/meta.derived.displayAspect -1) < 0.01);
        const table=page.locator('#lakes summary');
        await table.click();
        const pick=colorScheme==='light'?1:3;
        await page.getByRole('button',{name:'Show lake '+pick+' on the map',exact:true}).click();
        await table.click();
        const diagram=(width===768)!==(colorScheme==='light');
        if(diagram) await page.getByRole('button',{name:'Diagram',exact:true}).click();
        await page.evaluate(()=>scrollTo({top:0,behavior:'instant'}));
        await settle(page);
        const file=width+'-'+colorScheme+'.png';
        if (!process.env.SKIP_SCREENSHOTS) await page.screenshot({path:output+file,fullPage:true,animations:'disabled'});
        const record={file,width,colorScheme,pick,view:diagram?'diagram':'barcode',...layout};
        if(width===1280 && colorScheme==='dark') {
          record.accuracy=await inspectCanvas(page);
          const timings=await page.evaluate(async()=>{
            const e=document.querySelector('[data-explorer]').__explorer;
            e.select(null);e.update({minPersistence:10,topN:40,view:'barcode'});e.scrubTo(0.1);
            document.querySelector('[data-ex-stage]').scrollIntoView({behavior:'instant'});
            await new Promise(resolve=>setTimeout(resolve,200));
            e.setPlaying(true);
            const times=[];
            for(let i=0;i<60;i++){
              await new Promise(requestAnimationFrame);
              const t=e.renderTimes(); if(i>5) times.push(t.at(-1));
            }
            e.setPlaying(false);
            times.sort((a,b)=>a-b);
            return {samples:times.length,medianMs:times[Math.floor(times.length/2)],p95Ms:times[Math.floor(times.length*.95)]};
          });
          record.render=timings;
        }
        assert.deepEqual(errors,[]);
        readouts.push(record);
      } finally {await context.close();}
    }
  }
  const ranks=[sorted.find(r=>r.d===null),...sorted.filter(r=>r.d!==null).sort((a,b)=>(b.d-b.b)-(a.d-a.b)).slice(0,20)];
  for (const engine of [chromium,webkit]) {
    const instance=engine===chromium ? browser : await webkit.launch();
    const context=await instance.newContext({viewport:{width:375,height:812},javaScriptEnabled:false,reducedMotion:'reduce'});
    try {
      const page=await context.newPage();
      await page.goto(url+'#lakes');
      const table=page.locator('#lakes table');
      assert(!await table.isVisible());
      await page.locator('#lakes summary').focus();
      await page.keyboard.press('Enter');
      assert(await table.isVisible());
      const rows=await page.locator('[data-lake-row]').evaluateAll(rows=>rows.map(el=>({
        cell:Number(el.dataset.lakeRow), values:[...el.querySelectorAll('[data-m]')].map(span=>Number(span.dataset.m))
      })));
      assert.equal(rows.length,21);
      for(let i=0;i<rows.length;i++) {
        assert.equal(rows[i].cell,ranks[i].cell);
        const {b,d}=ranks[i];
        assert.deepEqual(rows[i].values,d===null?[b]:[d-b,b,d]);
      }
      assert.equal(await page.locator('[data-lake-cell]:visible').count(),0);
      const fragments=['how-to-read','about-data','place-labels-source','code'];
      for(const fragment of fragments) {
        await page.goto(url+'#'+fragment);
        await expect(page.locator('#'+fragment)).toBeInViewport({timeout:5000});
      }
      const notice=page.locator('[data-required-notice]');
      assert(await notice.isVisible());
      assert.equal((await notice.textContent()).trim(),meta.licence.requiredNotice);
      readouts.push({noJS:engine.name(),rows:rows.length,deepLinks:fragments.length+1,licenceVerbatim:true});
    } finally {
      await context.close();
      if(engine===webkit) await instance.close();
    }
  }
} finally {
  try {await browser?.close();} finally {await server?.stop();}
}
await writeFile(output+'browser.json',JSON.stringify(readouts,null,2)+'\n');
console.log(JSON.stringify(readouts));
