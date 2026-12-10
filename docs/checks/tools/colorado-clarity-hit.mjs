import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { drawBarcode, barcodeHit, stripLayout } from '../../../src/lib/viz/explorer/strip.ts';

const b=JSON.parse(readFileSync('public/data/colorado/barcode.json'));
const sorted=b.bi.map((birthCell,i)=>({birthCell,birth:b.b[i],death:b.d[i]??Infinity}))
  .sort((a,b)=>a.birth-b.birth||a.birthCell-b.birthCell);
const raw=readFileSync('public/data/colorado/grid.f32');
const minH=raw.readFloatLE(133025*4),maxH=raw.readFloatLE(56383*4);
const output=[];
for (const dpr of [1,2]) {
  const rectangles=[],glyphs=[];
  const ctx=new Proxy({
    fillRect:(x,y,w,h)=>rectangles.push({x,y,w,h}),
    fillText:(text,x,y)=>{if(text==='∞')glyphs.push({x,y});},
  },{get:(obj,name)=>name in obj?obj[name]:()=>{}});
  const state={L:stripLayout(340,240,dpr),minH,maxH,level:minH-1,rows:sorted,fills:sorted.map(()=>''),colors:{},
    selected:-1,ticks:[],tickText:[],levelText:'',font:'11px monospace'};
  drawBarcode(ctx,state);
  assert.equal(rectangles.length,sorted.length);
  const [glyph]=glyphs;
  assert.equal(barcodeHit(glyph.x+3.3*dpr,glyph.y,state),0);
  assert.equal(barcodeHit(14.5*dpr,8.5*dpr,state),0);
  let unique=0;
  for(let y=0.5;y<state.L.h;y+=dpr) {
    const lane=rectangles.map((r,i)=>({r,i})).filter(({r})=>r.y<y&&r.y+r.h>y);
    for(let x=10*dpr+0.5;x<state.L.right;x+=dpr) {
      const visible=lane.filter(({r})=>r.x<x&&r.x+r.w>x);
      if(visible.length===1) {
        assert.equal(barcodeHit(x,y,state),visible[0].i,'Visible segment at '+[x,y,dpr]);
        unique++;
      }
    }
  }
  output.push({dpr,rows:sorted.length,singlePaintedTargets:unique,allTargetsCorrect:true,infinityGlyph:true});
}
console.log(JSON.stringify(output));
