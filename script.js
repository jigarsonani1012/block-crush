(function(){
'use strict';
/* ============================================================
   BLOCK CRUSH PUZZLE
   Canvas 2D, procedural sprites, procedural audio, no assets.
   ============================================================ */

// ---------- constants / layout (design space 720x1280) ----------
var DW=720, DH=1280;
var GRID=8, P=76, CELL=76, GAP=0, PAD=24;
var BOARD_W=GRID*P-GAP+PAD*2;           // 656
var BOARD_X=(DW-BOARD_W)/2;             // 32
var BOARD_Y=190;
var CX=BOARD_X+PAD, CY=BOARD_Y+PAD;     // cell origin
var BOARD_B=BOARD_Y+BOARD_W;            // 846
var TRAY_Y=1085, TRAY_SCALE=0.46, SLOT_W=218;
var SKIP_BTN={x:40,y:BOARD_B+22,w:124,h:62};
var SAVE_SLOT={x:DW-40-90,y:BOARD_B+22,w:90,h:90};
var LEVEL_COUNT=40;
var FONT="'Fredoka','Arial Rounded MT Bold','Nunito',Arial,sans-serif";

// ---------- utils ----------
function clamp(v,a,b){return v<a?a:v>b?b:v;}
function lerp(a,b,t){return a+(b-a)*t;}
function easeOutCubic(t){t=clamp(t,0,1);return 1-Math.pow(1-t,3);}
function easeOutBack(t){t=clamp(t,0,1);var c1=1.70158,c3=c1+1;return 1+c3*Math.pow(t-1,3)+c1*Math.pow(t-1,2);}
function easeInCubic(t){t=clamp(t,0,1);return t*t*t;}
function rnd(a,b){return a+Math.random()*(b-a);}
function hexToRgb(h){h=h.replace('#','');if(h.length===3)h=h[0]+h[0]+h[1]+h[1]+h[2]+h[2];var n=parseInt(h,16);return [(n>>16)&255,(n>>8)&255,n&255];}
function rgbToHex(r,g,b){return '#'+[r,g,b].map(function(v){v=clamp(Math.round(v),0,255);return (v<16?'0':'')+v.toString(16);}).join('');}
function shade(hex,amt){var c=hexToRgb(hex);var t=amt>0?255:0;var a=Math.abs(amt);return rgbToHex(c[0]+(t-c[0])*a,c[1]+(t-c[1])*a,c[2]+(t-c[2])*a);}
function rgba(hex,a){var c=hexToRgb(hex);return 'rgba('+c[0]+','+c[1]+','+c[2]+','+a+')';}
function mulberry32(a){return function(){a|=0;a=a+0x6D2B79F5|0;var t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
function fmt(n){return Math.round(n).toLocaleString('en-US');}

// ---------- persistence ----------
var COL_TO_CHAR={yellow:'y',orange:'o',red:'r',pink:'p',purple:'u',blue:'b',cyan:'c',green:'g',tan:'t'};
var CHAR_TO_COL={y:'yellow',o:'orange',r:'red',p:'pink',u:'purple',b:'blue',c:'cyan',g:'green',t:'tan'};
function packGrid(grid){
  var s='';
  for(var r=0;r<GRID;r++)for(var c=0;c<GRID;c++){
    var cl=grid&&grid[r]&&grid[r][c];s+=cl?(COL_TO_CHAR[cl.col]||'b'):'.';
  }
  return s;
}
function unpackGrid(raw){
  var g=[];for(var r=0;r<GRID;r++){g.push([]);for(var c=0;c<GRID;c++)g[r].push(null);}
  if(typeof raw==='string'&&raw.length>=64){
    for(var i=0;i<64;i++){
      var ch=raw[i];if(ch!=='.'){var rr=Math.floor(i/GRID),cc=i%GRID;g[rr][cc]={col:CHAR_TO_COL[ch]||'blue'};}
    }
    return g;
  }
  if(Array.isArray(raw))return raw;
  return g;
}
var SAVE_KEY='block_crush_puzzle_data';
var data=(function(){try{var d=JSON.parse(localStorage.getItem(SAVE_KEY)||localStorage.getItem('block_crush_puzzle_v1')||localStorage.getItem('blocky_blast_puzzle_v1')||'null');if(d&&typeof d==='object')return d;}catch(e){}return null;})()||{};
var defaults={best:0,totalScore:0,totalBlocks:0,adv:0,theme:'standard',sound:true,music:true,vibe:true,run:null,tutorialDone:false};
for(var k in defaults)if(!(k in data))data[k]=defaults[k];
delete data.games;
if(data.run){
  delete data.run.blocks;delete data.run.moves;
  if(Array.isArray(data.run.grid)){data.run.board=packGrid(data.run.grid);delete data.run.grid;}
}
var saveTimer=null;
function persist(){if(saveTimer)return;saveTimer=setTimeout(function(){saveTimer=null;try{localStorage.setItem(SAVE_KEY,JSON.stringify(data));}catch(e){}},80);}

// ---------- themes ----------
var PAL_STD={yellow:'#ffc43a',orange:'#ff8a2b',red:'#f0483f',pink:'#f45fae',purple:'#b14ff0',blue:'#3f86f2',cyan:'#31d3ee',green:'#46d14a'};
var PAL_NEON={yellow:'#fff23a',orange:'#ff9a1f',red:'#ff3355',pink:'#ff4fd8',purple:'#c04bff',blue:'#3a8bff',cyan:'#19f5ff',green:'#3dff6b'};
var PAL_WHITE={yellow:'#f7c541',orange:'#f99a52',red:'#f26b6b',pink:'#f48cc2',purple:'#b58af2',blue:'#6aa0f5',cyan:'#5fd0e8',green:'#6fd470'};
var PAL_PINK={yellow:'#ffd04a',orange:'#ff8d3f',red:'#ff5a6b',pink:'#ff7ad0',purple:'#c566ff',blue:'#5b9cff',cyan:'#4fe3ff',green:'#62e36a'};
var THEMES={
  standard:{
    name:'Standard',
    bg:['#223d86','#16255c','#0a102c'],
    ambient:[[0,'rgba(100,170,255,0.22)'],[0.45,'rgba(70,120,230,0.10)'],[1,'rgba(30,60,160,0)']],
    blocks:['#4a7bff','#7a4aff','#4ac8ff','#ff6ba8'],
    vig:'rgba(0,0,0,.52)',
    stroke:'rgba(255,255,255,.24)',
    board:'#1c234a',cell:'#252d58',text:'#ffffff',dim:'#aab4e0',panel:'#222955',panelEdge:'#14193b',hud:'#28335f',slot:'#161b3b',track:'#141937',fill:'#f0be55',pal:PAL_STD,glow:false,dark:false
  },
  neon:{
    name:'Neon',
    bg:['#1a0c38','#100624','#06020e'],
    ambient:[[0,'rgba(180,50,255,0.26)'],[0.45,'rgba(0,225,255,0.14)'],[1,'rgba(0,225,255,0)']],
    blocks:['#00f0ff','#ff007f','#39ff14','#bc13fe'],
    vig:'rgba(0,0,0,.60)',
    stroke:'rgba(255,255,255,.30)',
    board:'#131027',cell:'#1b1735',text:'#ffffff',dim:'#9a93c8',panel:'#171431',panelEdge:'#0a081a',hud:'#221c43',slot:'#0c0a1d',track:'#0a0817',fill:'#19f5ff',pal:PAL_NEON,glow:true,dark:false
  },
  pink:{
    name:'Pink',
    bg:['#8a1a58','#520e36','#240417'],
    ambient:[[0,'rgba(255,130,190,0.24)'],[0.45,'rgba(255,80,150,0.11)'],[1,'rgba(255,60,130,0)']],
    blocks:['#ff7ad0','#ff4081','#ff80ab','#ffd54f'],
    vig:'rgba(0,0,0,.48)',
    stroke:'rgba(255,255,255,.24)',
    board:'#47183a',cell:'#592049',text:'#ffffff',dim:'#ffd4ea',panel:'#581e48',panelEdge:'#38102e',hud:'#642553',slot:'#360e2b',track:'#2e0a24',fill:'#ffd34d',pal:PAL_PINK,glow:false,dark:false
  },
  lightblue:{
    name:'Light Blue',
    bg:['#1a64b6','#103f76','#082142'],
    ambient:[[0,'rgba(120,215,255,0.24)'],[0.45,'rgba(70,165,255,0.11)'],[1,'rgba(50,130,240,0)']],
    blocks:['#38bdf8','#60a5fa','#818cf8','#34d399'],
    vig:'rgba(0,0,0,.48)',
    stroke:'rgba(255,255,255,.24)',
    board:'#17365d',cell:'#1f4575',text:'#ffffff',dim:'#d6ecff',panel:'#204778',panelEdge:'#112c4e',hud:'#244d80',slot:'#112847',track:'#0d203a',fill:'#ffd34d',pal:PAL_STD,glow:false,dark:false
  },
  pinkblue:{
    name:'Pink-Blue',
    bg:['#781d60','#2e1e5c','#120d2c'],
    ambient:[[0,'rgba(220,110,255,0.22)'],[0.45,'rgba(80,160,255,0.12)'],[1,'rgba(50,100,220,0)']],
    blocks:['#f43f5e','#38bdf8','#c084fc','#f472b6'],
    vig:'rgba(0,0,0,.50)',
    stroke:'rgba(255,255,255,.24)',
    board:'#241c48',cell:'#2e245a',text:'#ffffff',dim:'#e4d9ff',panel:'#30265c',panelEdge:'#1b143a',hud:'#382d6c',slot:'#191336',track:'#140e2d',fill:'#ffd34d',pal:PAL_STD,glow:false,dark:false
  },
  white:{
    name:'White',
    bg:['#f8fafc','#e2e8f0','#cbd5e1'],
    ambient:[[0,'rgba(255,255,255,0.70)'],[0.45,'rgba(255,255,255,0.25)'],[1,'rgba(255,255,255,0)']],
    blocks:['#60a5fa','#f472b6','#34d399','#a78bfa'],
    vig:'rgba(30,41,59,.15)',
    stroke:'rgba(30,41,59,.14)',
    board:'#d9dde9',cell:'#ffffff',text:'#2b3358',dim:'#6b7599',panel:'#ffffff',panelEdge:'#c9cfdf',hud:'#e3e7f1',slot:'#c7cde0',track:'#cfd5e4',fill:'#f0b429',pal:PAL_WHITE,glow:false,dark:true
  }
};
var THEME_ORDER=['standard','pink','lightblue','pinkblue','neon','white'];
var theme=THEMES[data.theme]||THEMES.standard;
function setTheme(id){theme=THEMES[id]||THEMES.standard;data.theme=id;persist();document.body.style.background=theme.bg[theme.bg.length-1];spriteCache={};bgBase=null;bgVig=null;initBgBlocks();}
document.body.style.background=theme.bg[theme.bg.length-1];
var GEM={red:{dark:'#8e0c28',mid:'#ee2b4e',light:'#ff95aa'},blue:{dark:'#0c3a94',mid:'#2d7bf0',light:'#9ccdff'}};
var TAN='#e6c48d', GREY='#6f7488';

// ---------- shapes ----------
function parseRows(rows){var c=[];rows.forEach(function(r,y){for(var x=0;x<r.length;x++)if(r[x]==='#')c.push([y,x]);});return c;}
function normCells(c){var mr=1e9,mc=1e9;c.forEach(function(p){mr=Math.min(mr,p[0]);mc=Math.min(mc,p[1]);});return c.map(function(p){return [p[0]-mr,p[1]-mc];}).sort(function(a,b){return a[0]-b[0]||a[1]-b[1];});}
function rotCells(c){var h=0;c.forEach(function(p){h=Math.max(h,p[0]);});h++;return normCells(c.map(function(p){return [p[1],h-1-p[0]];}));}
function cellKey(c){return c.map(function(p){return p.join(',');}).join(';');}
var FAMILIES=[
  {name:'dot',rows:['#'],col:'yellow',w:2.2},
  {name:'line2',rows:['##'],col:'pink',w:3},
  {name:'line3',rows:['###'],col:'orange',w:3},
  {name:'line4',rows:['####'],col:'cyan',w:2.4},
  {name:'line5',rows:['#####'],col:'red',w:1.5},
  {name:'sq2',rows:['##','##'],col:'green',w:3},
  {name:'sq3',rows:['###','###','###'],col:'blue',w:0.9},
  {name:'rect23',rows:['###','###'],col:'purple',w:1.6},
  {name:'l3',rows:['#.','##'],col:'orange',w:3},
  {name:'l4',rows:['#.','#.','##'],col:'purple',w:2.4},
  {name:'j4',rows:['.#','.#','##'],col:'blue',w:2.4},
  {name:'l5',rows:['#..','#..','###'],col:'blue',w:1.6},
  {name:'t4',rows:['###','.#.'],col:'red',w:2.4},
  {name:'s4',rows:['.##','##.'],col:'green',w:1.6},
  {name:'z4',rows:['##.','.##'],col:'cyan',w:1.6}
];
var SHAPES=[];
FAMILIES.forEach(function(f,fi){
  var seen={},c=normCells(parseRows(f.rows));
  f.variants=[];
  for(var i=0;i<4;i++){
    var kk=cellKey(c);
    if(!seen[kk]){seen[kk]=1;var rows=0,cols=0;c.forEach(function(p){rows=Math.max(rows,p[0]+1);cols=Math.max(cols,p[1]+1);});
      SHAPES.push({id:SHAPES.length,cells:c,rows:rows,cols:cols,col:f.col,fam:fi});f.variants.push(SHAPES.length-1);}
    c=rotCells(c);
  }
});
var FAM_W_TOTAL=FAMILIES.reduce(function(a,f){return a+f.w;},0);
function randomShape(){var r=Math.random()*FAM_W_TOTAL;for(var i=0;i<FAMILIES.length;i++){r-=FAMILIES[i].w;if(r<=0){var v=FAMILIES[i].variants;return v[Math.floor(Math.random()*v.length)];}}return 0;}
var pieceSeq=1;
function makePiece(sid){return {s:sid,col:SHAPES[sid].col,id:pieceSeq++};}
function randomPiece(){return makePiece(randomShape());}

// ---------- grid logic ----------
function emptyGrid(){var g=[];for(var r=0;r<GRID;r++){g.push([]);for(var c=0;c<GRID;c++)g[r].push(null);}return g;}
function canPlace(grid,sh,r,c){if(r<0||c<0||r+sh.rows>GRID||c+sh.cols>GRID)return false;for(var i=0;i<sh.cells.length;i++){if(grid[r+sh.cells[i][0]][c+sh.cells[i][1]])return false;}return true;}
function anyFit(grid,sh){for(var r=0;r<=GRID-sh.rows;r++)for(var c=0;c<=GRID-sh.cols;c++)if(canPlace(grid,sh,r,c))return true;return false;}
function pieceCanFit(piece){
  if(!piece)return false;
  var fam=FAMILIES[SHAPES[piece.s].fam];
  if(!fam||!fam.variants)return anyFit(G.grid,SHAPES[piece.s]);
  for(var i=0;i<fam.variants.length;i++){
    if(anyFit(G.grid,SHAPES[fam.variants[i]]))return true;
  }
  return false;
}
function rotatePiece(piece){
  if(!piece)return false;
  var fam=FAMILIES[SHAPES[piece.s].fam];
  if(!fam||!fam.variants||fam.variants.length<=1)return false;
  var idx=fam.variants.indexOf(piece.s);
  if(idx===-1)return false;
  piece.s=fam.variants[(idx+1)%fam.variants.length];
  return true;
}
function fullLines(grid){var rows=[],cols=[];for(var r=0;r<GRID;r++){var ok=true;for(var c=0;c<GRID;c++)if(!grid[r][c]){ok=false;break;}if(ok)rows.push(r);}for(var c2=0;c2<GRID;c2++){var ok2=true;for(var r2=0;r2<GRID;r2++)if(!grid[r2][c2]){ok2=false;break;}if(ok2)cols.push(c2);}return {rows:rows,cols:cols};}
function previewLines(grid,sh,r,c){var g=grid.map(function(row){return row.slice();});sh.cells.forEach(function(p){g[r+p[0]][c+p[1]]={col:'x'};});return fullLines(g);}
function canClearLine(grid,sh){for(var r=0;r<=GRID-sh.rows;r++)for(var c=0;c<=GRID-sh.cols;c++)if(canPlace(grid,sh,r,c)){var fl=previewLines(grid,sh,r,c);if(fl.rows.length>0||fl.cols.length>0)return true;}return false;}
function isLargeShape(sid){var fam=SHAPES[sid].fam;return fam===6||fam===4||fam===7||fam===11;}

// ---------- canvas setup ----------
var cv=document.getElementById('game'),ctx=cv.getContext('2d');
var VW=1,VH=1,DPR=1,S=1,OX=0,OY=0;
var spriteCache={};
function resize(){
  var d=Math.min(2.5,window.devicePixelRatio||1);
  VW=window.innerWidth;VH=window.innerHeight;
  if(d!==DPR){DPR=d;spriteCache={};}
  cv.width=Math.round(VW*DPR);cv.height=Math.round(VH*DPR);bgBase=null;bgVig=null;
  S=Math.min(VW/DW,VH/DH);OX=(VW-DW*S)/2;OY=(VH-DH*S)/2;
}
window.addEventListener('resize',resize);
resize();

// ---------- block sprites (premium juicy 3D bevelled blocks) ----------
function roundRect(c,x,y,w,h,r){
  r=Math.min(r,w/2,h/2);
  c.beginPath();c.moveTo(x+r,y);
  c.arcTo(x+w,y,x+w,y+h,r);
  c.arcTo(x+w,y+h,x,y+h,r);
  c.arcTo(x,y+h,x,y,r);
  c.arcTo(x,y,x+w,y,r);
  c.closePath();
}
function poly(c,pts,fill){c.beginPath();c.moveTo(pts[0][0],pts[0][1]);for(var i=1;i<pts.length;i++)c.lineTo(pts[i][0],pts[i][1]);c.closePath();c.fillStyle=fill;c.fill();}
function paintBlock(c,x,y,s,hex){
  var r=Math.max(2,Math.round(s*0.115));
  var b=Math.max(2,Math.round(s*0.165));

  // 1. Tactile contact drop shadow (adds physical depth onto the board)
  c.save();
  c.shadowColor='rgba(0,0,0,0.36)';
  c.shadowBlur=Math.round(s*0.14);
  c.shadowOffsetY=Math.max(2,Math.round(s*0.07));
  c.fillStyle=shade(hex,-0.55);
  roundRect(c,x,y,s,s,r);
  c.fill();
  c.restore();

  // 2. Beveled 3D facets (clipped inside the rounded rectangle)
  var top=shade(hex,0.42),left=shade(hex,0.20),right=shade(hex,-0.26),bot=shade(hex,-0.46);
  var inner={x:x+b,y:y+b,w:s-b*2,h:s-b*2};

  c.save();
  roundRect(c,x,y,s,s,r);
  c.clip();

  c.fillStyle=hex;
  c.fillRect(x,y,s,s);

  poly(c,[[x,y],[x+s,y],[inner.x+inner.w,inner.y],[inner.x,inner.y]],top);
  poly(c,[[x,y],[inner.x,inner.y],[inner.x,inner.y+inner.h],[x,y+s]],left);
  poly(c,[[x+s,y],[x+s,y+s],[inner.x+inner.w,inner.y+inner.h],[inner.x+inner.w,inner.y]],right);
  poly(c,[[x,y+s],[inner.x,inner.y+inner.h],[inner.x+inner.w,inner.y+inner.h],[x+s,y+s]],bot);

  // 3. Rounded inner face with soft vertical gradient
  var innerR=Math.max(2,Math.round(r*0.55));
  var g=c.createLinearGradient(0,inner.y,0,inner.y+inner.h);
  g.addColorStop(0,shade(hex,0.14));
  g.addColorStop(0.55,hex);
  g.addColorStop(1,shade(hex,-0.12));
  c.fillStyle=g;
  roundRect(c,inner.x,inner.y,inner.w,inner.h,innerR);
  c.fill();

  // 4. Specular glass gloss highlight (angled upper-left crystal reflection)
  var sg=c.createLinearGradient(inner.x,inner.y,inner.x+inner.w*0.82,inner.y+inner.h*0.82);
  sg.addColorStop(0,'rgba(255,255,255,0.38)');
  sg.addColorStop(0.42,'rgba(255,255,255,0.06)');
  sg.addColorStop(1,'rgba(255,255,255,0)');
  c.fillStyle=sg;
  roundRect(c,inner.x,inner.y,inner.w,inner.h,innerR);
  c.fill();

  // 5. Subtle inner facet seam line
  c.strokeStyle='rgba(0,0,0,0.13)';
  c.lineWidth=Math.max(1,s*0.016);
  roundRect(c,inner.x,inner.y,inner.w,inner.h,innerR);
  c.stroke();
  c.restore();

  // 6. Soft rounded outer outline matching tile curvature
  var strokeW=Math.max(1,s*0.026);
  c.strokeStyle='rgba(0,0,0,0.22)';
  c.lineWidth=strokeW;
  roundRect(c,x+strokeW/2,y+strokeW/2,s-strokeW,s-strokeW,r);
  c.stroke();
}
function paintGem(c,cx,cy,s,gem){
  var g=GEM[gem],rx=s*0.33,ry=s*0.25;
  c.save();
  c.shadowColor='rgba(0,0,0,0.35)';c.shadowBlur=s*0.06;c.shadowOffsetY=s*0.03;
  poly(c,[[cx,cy-ry],[cx+rx,cy],[cx,cy+ry],[cx-rx,cy]],g.dark);
  c.shadowColor='transparent';
  var ix=rx*0.56,iy=ry*0.56;
  poly(c,[[cx,cy-iy],[cx+ix,cy],[cx,cy+iy],[cx-ix,cy]],g.mid);
  poly(c,[[cx,cy-ry],[cx-rx,cy],[cx-ix,cy],[cx,cy-iy]],g.light);
  poly(c,[[cx,cy-ry],[cx+rx,cy],[cx+ix,cy],[cx,cy-iy]],shade(g.mid,0.25));
  poly(c,[[cx-rx,cy],[cx,cy+ry],[cx,cy+iy],[cx-ix,cy]],shade(g.mid,-0.15));
  poly(c,[[cx+rx,cy],[cx,cy+ry],[cx,cy+iy],[cx+ix,cy]],shade(g.dark,0.1));
  c.fillStyle='rgba(255,255,255,0.85)';c.beginPath();c.ellipse(cx-rx*0.35,cy-ry*0.3,s*0.045,s*0.03,-0.6,0,Math.PI*2);c.fill();
  c.restore();
}
function blockSprite(hex,gem){
  var key=hex+'|'+(gem||'')+'|'+(theme.glow?1:0);
  var sp=spriteCache[key];if(sp)return sp;
  var s=CELL,pad=theme.glow?Math.ceil(s*0.3):Math.ceil(s*0.16);
  var c=document.createElement('canvas');c.width=c.height=Math.ceil((s+pad*2)*DPR);
  var g=c.getContext('2d');g.scale(DPR,DPR);
  if(theme.glow){g.save();g.shadowColor=hex;g.shadowBlur=s*0.28;g.fillStyle=hex;roundRect(g,pad,pad,s,s,Math.round(s*0.115));g.fill();roundRect(g,pad,pad,s,s,Math.round(s*0.115));g.fill();g.restore();}
  paintBlock(g,pad,pad,s,hex);
  if(gem)paintGem(g,pad+s/2,pad+s/2,s,gem);
  sp={c:c,pad:pad};spriteCache[key]=sp;return sp;
}
function colorOf(cell){if(cell.gem)return TAN;if(cell.col==='grey')return GREY;return theme.pal[cell.col]||cell.col;}
function drawBlock(x,y,s,hex,gem){var sp=blockSprite(hex,gem);var k=s/CELL;ctx.drawImage(sp.c,x-sp.pad*k,y-sp.pad*k,(CELL+sp.pad*2)*k,(CELL+sp.pad*2)*k);}

// ---------- drawing helpers ----------
function rr(x,y,w,h,r){r=Math.min(r,w/2,h/2);ctx.beginPath();ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath();}
function text(str,x,y,o){o=o||{};ctx.save();ctx.font=(o.weight||700)+' '+(o.size||32)+'px '+FONT;ctx.textBaseline=o.base||'middle';
  var sp=o.spacing||0;
  if(o.shadow){ctx.shadowColor=typeof o.shadow==='string'?o.shadow:'rgba(0,0,0,0.35)';ctx.shadowBlur=o.shadowBlur||0;ctx.shadowOffsetY=o.shadowY||3;}
  if(sp>0&&str.length>1){
    var totalW=0,cws=[];
    for(var i=0;i<str.length;i++){var cw=ctx.measureText(str[i]).width;cws.push(cw);totalW+=cw+(i<str.length-1?sp:0);}
    var align=o.align||'center';
    var curX=align==='left'?x:(align==='right'?x-totalW:x-totalW/2);
    ctx.textAlign='left';
    for(var j=0;j<str.length;j++){
      if(o.stroke){ctx.lineJoin='round';ctx.lineWidth=o.strokeW||6;ctx.strokeStyle=o.stroke;ctx.strokeText(str[j],curX,y);}
      ctx.fillStyle=o.color||theme.text;
      ctx.fillText(str[j],curX,y);
      curX+=cws[j]+sp;
    }
  }else{
    ctx.textAlign=o.align||'center';
    if(o.stroke){ctx.lineJoin='round';ctx.lineWidth=o.strokeW||6;ctx.strokeStyle=o.stroke;ctx.strokeText(str,x,y);}
    ctx.shadowColor='transparent';
    if(o.shadow&&!o.stroke){ctx.shadowColor=typeof o.shadow==='string'?o.shadow:'rgba(0,0,0,0.35)';ctx.shadowBlur=o.shadowBlur||0;ctx.shadowOffsetY=o.shadowY||3;}
    ctx.fillStyle=o.color||theme.text;
    ctx.fillText(str,x,y);
  }
  ctx.restore();}
function measure(str,size,weight,spacing){ctx.save();ctx.font=(weight||700)+' '+size+'px '+FONT;var w=ctx.measureText(str).width;if(spacing&&str.length>1)w+=(str.length-1)*spacing;ctx.restore();return w;}
function panel(x,y,w,h,r){r=r||28;ctx.save();ctx.shadowColor='rgba(0,0,0,0.35)';ctx.shadowBlur=30;ctx.shadowOffsetY=12;rr(x,y,w,h,r);ctx.fillStyle=theme.panelEdge;ctx.fill();ctx.restore();rr(x,y,w,h-8,r);ctx.fillStyle=theme.panel;ctx.fill();rr(x+3,y+3,w-6,h-14,r-3);ctx.strokeStyle=theme.dark?'rgba(0,0,0,0.06)':'rgba(255,255,255,0.08)';ctx.lineWidth=2;ctx.stroke();}

// ---------- icons ----------
function icoTrophy(x,y,s,col){ctx.save();ctx.translate(x,y);ctx.scale(s/40,s/40);ctx.fillStyle=col;ctx.beginPath();ctx.moveTo(-13,-18);ctx.lineTo(13,-18);ctx.lineTo(12,-4);ctx.quadraticCurveTo(10,8,0,10);ctx.quadraticCurveTo(-10,8,-12,-4);ctx.closePath();ctx.fill();ctx.lineWidth=3.2;ctx.strokeStyle=col;ctx.beginPath();ctx.moveTo(-13,-13);ctx.quadraticCurveTo(-22,-12,-19,-3);ctx.quadraticCurveTo(-17,3,-10,2);ctx.moveTo(13,-13);ctx.quadraticCurveTo(22,-12,19,-3);ctx.quadraticCurveTo(17,3,10,2);ctx.stroke();ctx.fillRect(-3,9,6,6);ctx.beginPath();rr(-10,14,20,5,2);ctx.fill();ctx.fillStyle='rgba(255,255,255,0.35)';ctx.beginPath();ctx.ellipse(-6,-9,2.5,5,0.2,0,Math.PI*2);ctx.fill();ctx.restore();}
function icoGear(x,y,s,col){ctx.save();ctx.translate(x,y);ctx.fillStyle=col;for(var i=0;i<8;i++){ctx.save();ctx.rotate(i*Math.PI/4);rr(-s*0.11,-s*0.5,s*0.22,s*0.26,s*0.04);ctx.fill();ctx.restore();}ctx.beginPath();ctx.arc(0,0,s*0.34,0,Math.PI*2);ctx.fill();ctx.globalCompositeOperation='destination-out';ctx.beginPath();ctx.arc(0,0,s*0.14,0,Math.PI*2);ctx.fill();ctx.restore();}
function icoPalette(x,y,s,col){ctx.save();ctx.translate(x,y);ctx.fillStyle=col;ctx.beginPath();ctx.ellipse(0,0,s*0.48,s*0.42,0,0,Math.PI*2);ctx.fill();ctx.globalCompositeOperation='destination-out';ctx.beginPath();ctx.arc(s*0.22,s*0.14,s*0.16,0,Math.PI*2);ctx.fill();ctx.restore();var dots=[['#f0483f',-0.22,-0.14],['#ffc43a',0.02,-0.22],['#46d14a',0.26,-0.08],['#3f86f2',-0.24,0.14]];dots.forEach(function(d){ctx.fillStyle=d[0];ctx.beginPath();ctx.arc(x+d[1]*s,y+d[2]*s,s*0.085,0,Math.PI*2);ctx.fill();});}
function icoSwap(x,y,s,col){ctx.save();ctx.translate(x,y);ctx.strokeStyle=col;ctx.fillStyle=col;ctx.lineWidth=s*0.12;ctx.lineCap='round';ctx.lineJoin='round';ctx.beginPath();ctx.moveTo(-s*0.42,-s*0.18);ctx.lineTo(s*0.3,-s*0.18);ctx.stroke();ctx.beginPath();ctx.moveTo(s*0.14,-s*0.38);ctx.lineTo(s*0.42,-s*0.18);ctx.lineTo(s*0.14,s*0.02);ctx.closePath();ctx.fill();ctx.beginPath();ctx.moveTo(s*0.42,s*0.2);ctx.lineTo(-s*0.3,s*0.2);ctx.stroke();ctx.beginPath();ctx.moveTo(-s*0.14,0);ctx.lineTo(-s*0.42,s*0.2);ctx.lineTo(-s*0.14,s*0.4);ctx.closePath();ctx.fill();ctx.restore();}
function icoHome(x,y,s,col){ctx.save();ctx.translate(x,y);ctx.fillStyle=col;ctx.beginPath();ctx.moveTo(0,-s*0.48);ctx.lineTo(s*0.5,-s*0.02);ctx.lineTo(s*0.36,-s*0.02);ctx.lineTo(s*0.36,s*0.44);ctx.lineTo(s*0.08,s*0.44);ctx.lineTo(s*0.08,s*0.14);ctx.lineTo(-s*0.08,s*0.14);ctx.lineTo(-s*0.08,s*0.44);ctx.lineTo(-s*0.36,s*0.44);ctx.lineTo(-s*0.36,-s*0.02);ctx.lineTo(-s*0.5,-s*0.02);ctx.closePath();ctx.fill();ctx.restore();}
function icoRestart(x,y,s,col){ctx.save();ctx.translate(x,y);ctx.strokeStyle=col;ctx.fillStyle=col;ctx.lineCap='round';ctx.lineJoin='round';var r=s*0.35,lw=Math.max(3.2,s*0.18);ctx.lineWidth=lw;ctx.beginPath();ctx.arc(0,0,r,Math.PI*0.08,Math.PI*1.5,false);ctx.stroke();var hl=s*0.34,hw=s*0.40;ctx.beginPath();ctx.moveTo(hl*0.55,-r);ctx.lineTo(-hl*0.45,-r-hw*0.5);ctx.lineTo(-hl*0.45,-r+hw*0.5);ctx.closePath();ctx.fill();ctx.restore();}
function icoPlay(x,y,s,col){ctx.save();ctx.fillStyle=col;ctx.beginPath();ctx.moveTo(x-s*0.3,y-s*0.42);ctx.lineTo(x+s*0.45,y);ctx.lineTo(x-s*0.3,y+s*0.42);ctx.closePath();ctx.fill();ctx.restore();}
function icoLock(x,y,s,col){ctx.save();ctx.translate(x,y);ctx.fillStyle=col;ctx.strokeStyle=col;ctx.lineWidth=s*0.12;ctx.beginPath();ctx.arc(0,-s*0.12,s*0.24,Math.PI,0);ctx.stroke();rr(-s*0.36,-s*0.1,s*0.72,s*0.5,s*0.08);ctx.fill();ctx.restore();}
function icoCheck(x,y,s,col){ctx.save();ctx.strokeStyle=col;ctx.lineWidth=s*0.16;ctx.lineCap='round';ctx.lineJoin='round';ctx.beginPath();ctx.moveTo(x-s*0.34,y+s*0.02);ctx.lineTo(x-s*0.1,y+s*0.28);ctx.lineTo(x+s*0.38,y-s*0.28);ctx.stroke();ctx.restore();}
function icoClose(x,y,s,col){ctx.save();ctx.strokeStyle=col;ctx.lineWidth=s*0.16;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(x-s*0.3,y-s*0.3);ctx.lineTo(x+s*0.3,y+s*0.3);ctx.moveTo(x+s*0.3,y-s*0.3);ctx.lineTo(x-s*0.3,y+s*0.3);ctx.stroke();ctx.restore();}
function icoHelp(x,y,s,col){ctx.save();ctx.translate(x,y);ctx.strokeStyle=col;ctx.fillStyle=col;ctx.lineWidth=Math.max(2.5,s*0.14);ctx.lineCap='round';ctx.beginPath();ctx.arc(0,-s*0.14,s*0.22,-Math.PI*0.8,Math.PI*0.12);ctx.lineTo(0,s*0.06);ctx.stroke();ctx.beginPath();ctx.arc(0,s*0.28,s*0.075,0,Math.PI*2);ctx.fill();ctx.restore();}
function icoBack(x,y,s,col){ctx.save();ctx.strokeStyle=col;ctx.lineWidth=s*0.16;ctx.lineCap='round';ctx.lineJoin='round';ctx.beginPath();ctx.moveTo(x+s*0.18,y-s*0.34);ctx.lineTo(x-s*0.18,y);ctx.lineTo(x+s*0.18,y+s*0.34);ctx.stroke();ctx.restore();}
function icoNext(x,y,s,col){ctx.save();ctx.strokeStyle=col;ctx.lineWidth=s*0.16;ctx.lineCap='round';ctx.lineJoin='round';ctx.beginPath();ctx.moveTo(x-s*0.18,y-s*0.34);ctx.lineTo(x+s*0.18,y);ctx.lineTo(x-s*0.18,y+s*0.34);ctx.stroke();ctx.restore();}
function icoHeart(x,y,s,col){ctx.save();ctx.translate(x,y+s*0.06);ctx.fillStyle=col;ctx.beginPath();ctx.moveTo(0,s*0.4);ctx.bezierCurveTo(-s*0.6,0,-s*0.42,-s*0.5,0,-s*0.22);ctx.bezierCurveTo(s*0.42,-s*0.5,s*0.6,0,0,s*0.4);ctx.fill();ctx.restore();}
function icoBookmark(x,y,s,col){ctx.save();ctx.strokeStyle=col;ctx.lineWidth=s*0.1;ctx.lineJoin='round';ctx.beginPath();ctx.moveTo(x-s*0.3,y-s*0.42);ctx.lineTo(x+s*0.3,y-s*0.42);ctx.lineTo(x+s*0.3,y+s*0.42);ctx.lineTo(x,y+s*0.16);ctx.lineTo(x-s*0.3,y+s*0.42);ctx.closePath();ctx.stroke();ctx.restore();}
function icoMedal(x,y,s,col,on){ctx.save();ctx.globalAlpha=on?1:0.3;ctx.fillStyle='#3f5ac0';ctx.beginPath();ctx.moveTo(x-s*0.22,y-s*0.5);ctx.lineTo(x-s*0.02,y-s*0.5);ctx.lineTo(x-s*0.08,y-s*0.05);ctx.lineTo(x-s*0.28,y-s*0.05);ctx.closePath();ctx.fill();ctx.fillStyle='#e14b5a';ctx.beginPath();ctx.moveTo(x+s*0.22,y-s*0.5);ctx.lineTo(x+s*0.02,y-s*0.5);ctx.lineTo(x+s*0.08,y-s*0.05);ctx.lineTo(x+s*0.28,y-s*0.05);ctx.closePath();ctx.fill();ctx.fillStyle=shade(col,-0.3);ctx.beginPath();ctx.arc(x,y+s*0.18,s*0.32,0,Math.PI*2);ctx.fill();ctx.fillStyle=col;ctx.beginPath();ctx.arc(x,y+s*0.15,s*0.28,0,Math.PI*2);ctx.fill();ctx.fillStyle=shade(col,-0.25);ctx.beginPath();ctx.arc(x,y+s*0.15,s*0.19,0,Math.PI*2);ctx.fill();ctx.fillStyle=shade(col,0.35);ctx.beginPath();ctx.arc(x-s*0.1,y+s*0.05,s*0.06,0,Math.PI*2);ctx.fill();ctx.restore();}
function gemIcon(x,y,s,gem){paintGem(ctx,x,y,s,gem);}

// ---------- UI buttons (immediate-mode) ----------
var buttons=[],lastButtons=[],pressedId=null,hoverId=null;
function regButton(b){buttons.push(b);return pressedId===b.id&&!b.disabled;}
function hitButton(p){for(var i=lastButtons.length-1;i>=0;i--){var b=lastButtons[i];if(p.x>=b.x&&p.x<=b.x+b.w&&p.y>=b.y&&p.y<=b.y+b.h)return b;}return null;}
var BTN={gold:['#f8c447','#c98a12'],green:['#55cf52','#2f9430'],blue:['#4b90f3','#2a5cb8'],grey:['#5c6893','#3c4567'],red:['#ef5b55','#b53330'],purple:['#9b63f2','#6a3fb8']};
function button3d(o){
  var pr=regButton(o);var cols=BTN[o.color||'gold'];var edge=7,dy=pr?5:0;
  ctx.save();if(o.disabled)ctx.globalAlpha=0.45;
  ctx.shadowColor='rgba(0,0,0,0.25)';ctx.shadowBlur=10;ctx.shadowOffsetY=6;
  rr(o.x,o.y+edge,o.w,o.h-edge,o.r||20);ctx.fillStyle=cols[1];ctx.fill();ctx.shadowColor='transparent';
  rr(o.x,o.y+dy,o.w,o.h-edge,o.r||20);var g=ctx.createLinearGradient(0,o.y,0,o.y+o.h);g.addColorStop(0,shade(cols[0],0.18));g.addColorStop(1,cols[0]);ctx.fillStyle=g;ctx.fill();
  rr(o.x+3,o.y+dy+3,o.w-6,(o.h-edge)*0.45,(o.r||20)-3);ctx.fillStyle='rgba(255,255,255,0.14)';ctx.fill();
  var cy=o.y+dy+(o.h-edge)/2;
  var hasSub=!!o.sub;
  var mainSz=o.size||34;
  var subSz=o.subSize||(o.h>90?18:15);
  var mainY=hasSub?cy-Math.round(subSz*0.72):cy;
  var subY=cy+Math.round(mainSz*0.44)+3;
  var sp=o.spacing||0;
  var tx=o.x+o.w/2;
  if(o.icon&&o.label){
    var tw=measure(o.label,mainSz,700,sp);
    var isz=o.iconSize||Math.round(mainSz*1.05);
    var igap=o.iconGap||14;
    var totalW=isz+igap+tw;
    var iconX=o.x+(o.w-totalW)/2+isz/2;
    tx=o.x+(o.w-totalW)/2+isz+igap+tw/2;
    o.icon(iconX,mainY,isz,'#fff');
  }else if(o.icon){
    o.icon(tx,mainY,o.iconSize||mainSz,'#fff');
  }
  if(o.label)text(o.label,tx,mainY+1,{size:mainSz,color:'#fff',shadow:'rgba(0,0,0,0.3)',shadowY:2,spacing:sp});
  if(o.sub)text(o.sub,o.x+o.w/2,subY,{size:subSz,weight:600,color:'rgba(255,255,255,0.85)'});
  ctx.restore();
}
function roundButton(o){
  var pr=regButton(o);var r=o.w/2,cx=o.x+r,cy=o.y+r;var fill=o.fill||theme.hud;
  ctx.save();if(o.disabled)ctx.globalAlpha=0.4;
  ctx.shadowColor='rgba(0,0,0,0.25)';ctx.shadowBlur=8;ctx.shadowOffsetY=4;
  ctx.beginPath();ctx.arc(cx,cy+4,r,0,Math.PI*2);ctx.fillStyle=shade(fill,theme.dark?-0.12:-0.35);ctx.fill();ctx.shadowColor='transparent';
  ctx.beginPath();ctx.arc(cx,cy+(pr?3:0),r,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill();
  ctx.beginPath();ctx.arc(cx,cy+(pr?3:0),r-2,0,Math.PI*2);ctx.strokeStyle=theme.dark?'rgba(0,0,0,0.08)':'rgba(255,255,255,0.12)';ctx.lineWidth=2;ctx.stroke();
  o.icon(cx,cy+(pr?3:0),o.iconSize||r*1.05,o.iconColor||theme.text);
  ctx.restore();
}
function toggle(o){
  var pr=regButton(o);var on=o.on;var w=o.w,h=o.h,x=o.x,y=o.y;
  rr(x,y,w,h,h/2);ctx.fillStyle=on?'#4fc957':(theme.dark?'#b7becf':'#4a5478');ctx.fill();
  var kx=on?x+w-h/2:x+h/2;ctx.beginPath();ctx.arc(kx,y+h/2,h/2-4,0,Math.PI*2);ctx.fillStyle='#fff';ctx.shadowColor='rgba(0,0,0,0.3)';ctx.shadowBlur=4;ctx.shadowOffsetY=2;ctx.fill();ctx.shadowColor='transparent';
  if(pr){}
}

// ---------- audio (procedural) ----------
var AU={ctx:null,master:null,music:null,timer:null,nextBeat:0,beat:0};
function audioInit(){
  if(AU.ctx)return;var C=window.AudioContext||window.webkitAudioContext;if(!C)return;
  try{AU.ctx=new C();}catch(e){return;}
  AU.master=AU.ctx.createGain();AU.master.gain.value=0.6;AU.master.connect(AU.ctx.destination);
  AU.music=AU.ctx.createGain();AU.music.gain.value=data.music?0.22:0;
  var lp=AU.ctx.createBiquadFilter();lp.type='lowpass';lp.frequency.value=1800;AU.music.connect(lp);lp.connect(AU.master);
  AU.nextBeat=AU.ctx.currentTime+0.1;
  AU.timer=setInterval(musicTick,120);
}
function audioResume(){if(AU.ctx&&AU.ctx.state==='suspended')AU.ctx.resume();}
function tone(o){
  if(!AU.ctx||!data.sound)return;var c=AU.ctx,now=c.currentTime+(o.t||0),d=o.d||0.15;
  var osc=c.createOscillator(),g=c.createGain();osc.type=o.type||'sine';osc.frequency.setValueAtTime(o.f,now);
  if(o.slide)osc.frequency.exponentialRampToValueAtTime(o.slide,now+d);
  g.gain.setValueAtTime(0.0001,now);g.gain.linearRampToValueAtTime(o.v||0.2,now+(o.a||0.006));g.gain.exponentialRampToValueAtTime(0.0001,now+d);
  osc.connect(g);g.connect(AU.master);osc.start(now);osc.stop(now+d+0.03);
}
var noiseBuf=null;
function noise(d,v,t){
  if(!AU.ctx||!data.sound)return;var c=AU.ctx;
  if(!noiseBuf){noiseBuf=c.createBuffer(1,c.sampleRate*0.5,c.sampleRate);var ch=noiseBuf.getChannelData(0);for(var i=0;i<ch.length;i++)ch[i]=Math.random()*2-1;}
  var src=c.createBufferSource();src.buffer=noiseBuf;var g=c.createGain(),f=c.createBiquadFilter();f.type='bandpass';f.frequency.value=900;f.Q.value=0.7;
  var now=c.currentTime+(t||0);g.gain.setValueAtTime(v,now);g.gain.exponentialRampToValueAtTime(0.0001,now+d);src.connect(f);f.connect(g);g.connect(AU.master);src.start(now);src.stop(now+d+0.02);
}
var sfx={
  click:function(){tone({f:880,type:'triangle',d:0.07,v:0.12});},
  pick:function(){tone({f:520,type:'sine',d:0.09,v:0.1,slide:880});},
  place:function(){tone({f:210,type:'triangle',d:0.1,v:0.28,slide:110});noise(0.06,0.12);},
  rotate:function(){tone({f:620,type:'sine',d:0.08,v:0.15,slide:960});},
  bad:function(){tone({f:200,type:'square',d:0.09,v:0.04,slide:150});},
  clear:function(n,combo){var base=[523,659,784,988,1175,1319];var m=1+0.05*Math.min(combo,6);for(var i=0;i<Math.min(n+1,6);i++)tone({f:base[i]*m,type:'triangle',t:i*0.055,d:0.32,v:0.2});noise(0.14,0.18);},
  combo:function(c){var n=[659,784,988,1319,1568];for(var i=0;i<Math.min(c,5);i++)tone({f:n[i],type:'sine',t:0.12+i*0.05,d:0.28,v:0.14});},
  over:function(){[440,392,330,262].forEach(function(f,i){tone({f:f,type:'triangle',t:i*0.17,d:0.34,v:0.18});});},
  win:function(){[523,659,784,1047].forEach(function(f,i){tone({f:f,type:'triangle',t:i*0.1,d:0.35,v:0.22});});tone({f:1319,type:'triangle',t:0.42,d:0.7,v:0.2});},
  goal:function(){[784,988,1175,1568].forEach(function(f,i){tone({f:f,type:'sine',t:i*0.07,d:0.26,v:0.18});});},
  gem:function(){tone({f:1300,type:'sine',d:0.22,v:0.14,slide:2200});},
  skip:function(){tone({f:520,type:'sine',d:0.1,v:0.12,slide:300});tone({f:420,type:'sine',t:0.09,d:0.14,v:0.12,slide:900});},
  save:function(){tone({f:700,type:'triangle',d:0.1,v:0.12,slide:1000});},
  grey:function(){tone({f:160,type:'triangle',d:0.06,v:0.08});}
};
var CHORDS=[[261.6,329.6,392,523.3],[220,261.6,329.6,440],[174.6,220,261.6,349.2],[196,246.9,293.7,392]];
function musicTick(){
  if(!AU.ctx||!data.music)return;var c=AU.ctx;var spb=60/104;
  while(AU.nextBeat<c.currentTime+0.35){
    var b=AU.beat,bar=Math.floor(b/8)%4,chord=CHORDS[bar],t=AU.nextBeat;
    if(b%8===0){var bass=c.createOscillator(),bg=c.createGain();bass.type='sine';bass.frequency.value=chord[0]/2;bg.gain.setValueAtTime(0.0001,t);bg.gain.linearRampToValueAtTime(0.5,t+0.05);bg.gain.exponentialRampToValueAtTime(0.0001,t+spb*7.5);bass.connect(bg);bg.connect(AU.music);bass.start(t);bass.stop(t+spb*8);
      chord.slice(1).forEach(function(f){var o=c.createOscillator(),g=c.createGain();o.type='triangle';o.frequency.value=f;g.gain.setValueAtTime(0.0001,t);g.gain.linearRampToValueAtTime(0.12,t+0.6);g.gain.linearRampToValueAtTime(0.0001,t+spb*8);o.connect(g);g.connect(AU.music);o.start(t);o.stop(t+spb*8+0.05);});}
    if(b%2===0||Math.random()<0.35){var idx=(Math.floor(b/2)+ (b%3))%chord.length;var f=chord[idx]*(b%4===2?2:1)*(Math.random()<0.2?2:1);var o2=c.createOscillator(),g2=c.createGain();o2.type='sine';o2.frequency.value=f;g2.gain.setValueAtTime(0.0001,t);g2.gain.linearRampToValueAtTime(0.28,t+0.02);g2.gain.exponentialRampToValueAtTime(0.0001,t+spb*1.6);o2.connect(g2);g2.connect(AU.music);o2.start(t);o2.stop(t+spb*1.7);}
    AU.nextBeat+=spb;AU.beat++;
  }
}
function setMusic(on){data.music=on;persist();if(AU.music){AU.music.gain.setTargetAtTime(on?0.22:0,AU.ctx.currentTime,0.05);if(on)AU.nextBeat=Math.max(AU.nextBeat,AU.ctx.currentTime+0.05);}}
function vibrate(ms){if(data.vibe&&navigator.vibrate){try{navigator.vibrate(ms);}catch(e){}}}

// ---------- game state ----------
var screen='title', overlay=null, now=0, dt=0;
var G=null;
var fx={placing:[],clearing:[],particles:[],floats:[],glows:[],banner:null,flyers:[],toast:null,trayIn:[0,0,0],rotTray:[0,0,0],saveIn:0,rotSave:0,grayT:-1,pendingCheck:0,scoreShown:0,bump:0,skipPulse:0,savePulse:0,barFlash:0,gemPop:{red:0,blue:0},levelIntro:0,shake:0,hintT:0,shakeTile:null};
var drag=null;

function newGame(mode,level){
  G={mode:mode,level:level||1,grid:emptyGrid(),tray:[null,null,null],saved:null,score:0,combo:0,comboLeft:0,skips:mode==='adventure'?3:2,target:400,phase:'play',revived:false,gems:{red:0,blue:0},gemsTotal:{red:0,blue:0},gemShown:{red:0,blue:0},newBest:false,won:false,tutorial:null};
  fx.placing=[];fx.clearing=[];fx.particles=[];fx.floats=[];fx.glows=[];fx.banner=null;fx.flyers=[];fx.toast=null;fx.grayT=-1;fx.pendingCheck=0;fx.scoreShown=0;fx.saveIn=0;fx.rotTray=[0,0,0];fx.rotSave=0;fx.hint=null;fx.returning=null;
  if(mode==='adventure'){
    buildLevel(level);
    refillTray();
  }else if(!data.tutorialDone){
    G.tutorial={step:1,t:now};
    G.tray=[null,makePiece(FAMILIES[5].variants[0]),null];
  }else{
    refillTray();
  }
  fx.levelIntro=now;
  persist();
  overlay=null;screen='game';
}
function buildLevel(lv){
  var rng=mulberry32(lv*7919+13);
  var red=Math.min(6,1+Math.floor((lv-1)/4)),blue=Math.min(6,1+Math.floor(lv/4));
  var density=0.13+Math.min(0.3,(lv-1)*0.011);
  var grid=emptyGrid();
  var colors=['yellow','orange','red','pink','purple','blue','cyan','green'];
  for(var tries=0;tries<200;tries++){
    grid=emptyGrid();
    for(var r=0;r<GRID;r++)for(var c=0;c<GRID;c++){var bias=1+0.6*(r/(GRID-1));if(rng()<density*bias)grid[r][c]={col:colors[Math.floor(rng()*colors.length)]};}
    var fl=fullLines(grid);fl.rows.forEach(function(r){grid[r][Math.floor(rng()*GRID)]=null;});fl.cols.forEach(function(c){grid[Math.floor(rng()*GRID)][c]=null;});
    var filled=[];for(var r2=0;r2<GRID;r2++)for(var c2=0;c2<GRID;c2++)if(grid[r2][c2])filled.push([r2,c2]);
    if(filled.length<red+blue+4)continue;
    // prefer trapped cells (more neighbours)
    filled.sort(function(a,b){return nb(grid,b)-nb(grid,a)+(rng()-0.5)*1.5;});
    var pick=filled.slice(0,Math.min(filled.length,(red+blue)*2));
    for(var i=pick.length-1;i>0;i--){var j=Math.floor(rng()*(i+1));var tmp=pick[i];pick[i]=pick[j];pick[j]=tmp;}
    var gi=0;
    for(var k=0;k<red;k++){var p=pick[gi++];grid[p[0]][p[1]]={col:'tan',gem:'red'};}
    for(var k2=0;k2<blue;k2++){var p2=pick[gi++];grid[p2[0]][p2[1]]={col:'tan',gem:'blue'};}
    if(anyFit(grid,SHAPES[FAMILIES[5].variants[0]]))break;
  }
  G.grid=grid;G.gems={red:red,blue:blue};G.gemsTotal={red:red,blue:blue};G.gemShown={red:red,blue:blue};
}
function nb(grid,p){var n=0;[[1,0],[-1,0],[0,1],[0,-1]].forEach(function(d){var r=p[0]+d[0],c=p[1]+d[1];if(r<0||c<0||r>=GRID||c>=GRID||grid[r][c])n++;});return n;}
function genTray(){
  var grid=G&&G.grid;
  if(!grid)return [randomPiece(),randomPiece(),randomPiece()];
  var filled=0;
  for(var r=0;r<GRID;r++)for(var c=0;c<GRID;c++)if(grid[r][c])filled++;
  var density=filled/(GRID*GRID);
  var clearingSids=[];
  if(density>=0.55){
    for(var s=0;s<SHAPES.length;s++)if(canClearLine(grid,SHAPES[s]))clearingSids.push(s);
  }
  for(var a=0;a<50;a++){
    var ps=[];
    var largeCount=0;
    var needHero=(density>=0.70&&clearingSids.length>0)||(density>=0.55&&clearingSids.length>0&&Math.random()<0.85);
    if(needHero){
      var heroSid=clearingSids[Math.floor(Math.random()*clearingSids.length)];
      ps.push(makePiece(heroSid));
      if(isLargeShape(heroSid))largeCount++;
    }
    while(ps.length<3){
      var sid=randomShape();
      if(isLargeShape(sid)){
        if(largeCount>0)continue;
        largeCount++;
      }
      ps.push(makePiece(sid));
    }
    for(var i=ps.length-1;i>0;i--){
      var j=Math.floor(Math.random()*(i+1));
      var tmp=ps[i];ps[i]=ps[j];ps[j]=tmp;
    }
    if(ps.some(function(p){return anyFit(grid,SHAPES[p.s]);}))return ps;
  }
  var fallbackFits=[];
  for(var f=0;f<SHAPES.length;f++)if(anyFit(grid,SHAPES[f]))fallbackFits.push(f);
  if(fallbackFits.length>0){
    var fSid=fallbackFits[Math.floor(Math.random()*fallbackFits.length)];
    return [makePiece(fSid),randomPiece(),randomPiece()];
  }
  return [randomPiece(),randomPiece(),randomPiece()];
}
function refillTray(){G.tray=genTray();fx.trayIn=[now,now+0.06,now+0.12];}
function trayEmpty(){return !G.tray[0]&&!G.tray[1]&&!G.tray[2];}
function hasAnyMove(){
  var pieces=G.tray.filter(Boolean);
  if(pieces.some(pieceCanFit))return true;
  if(G.saved&&pieceCanFit(G.saved))return true;
  if(!G.saved&&pieces.length===1)return true;
  if(G.skips>0)return true;
  return false;
}
function trayFits(){return G.tray.filter(Boolean).some(pieceCanFit)||(G.saved&&pieceCanFit(G.saved));}
function saveRun(){
  if(G.mode!=='classic'){return;}
  if(G.phase!=='play'){data.run=null;persist();return;}
  data.run={board:packGrid(G.grid),tray:G.tray.map(function(p){return p?p.s:-1;}),saved:G.saved?G.saved.s:-1,score:G.score,combo:G.combo,comboLeft:G.comboLeft,skips:G.skips,target:G.target,revived:G.revived};
  persist();
}
function resumeRun(){
  var r=data.run;if(!r)return false;
  try{
    var grid=unpackGrid(r.board||r.grid);
    G={mode:'classic',level:1,grid:grid,tray:r.tray.map(function(s){return s>=0?makePiece(s):null;}),saved:r.saved>=0?makePiece(r.saved):null,score:r.score,combo:r.combo,comboLeft:r.comboLeft,skips:r.skips,target:r.target,phase:'play',revived:!!r.revived,gems:{red:0,blue:0},gemsTotal:{red:0,blue:0},gemShown:{red:0,blue:0},newBest:false,won:false};
    if(trayEmpty())refillTray();
    fx.placing=[];fx.clearing=[];fx.particles=[];fx.floats=[];fx.glows=[];fx.banner=null;fx.flyers=[];fx.toast=null;fx.grayT=-1;fx.pendingCheck=now+0.2;fx.scoreShown=G.score;fx.trayIn=[now,now+0.06,now+0.12];fx.hint=null;fx.returning=null;
    overlay=null;screen='game';return true;
  }catch(e){data.run=null;persist();return false;}
}
function addScore(n){G.score+=n;data.totalScore+=n;if(G.mode==='classic'&&G.score>data.best){if(!G.newBest&&data.best>0)G.newBest=true;data.best=G.score;}
  if(G.mode==='classic'&&G.score>=G.target){G.target*=2;G.skips=Math.min(3,G.skips+1);fx.toast={t:now,txt:'GOAL REACHED!  +1 SKIP'};fx.barFlash=now;sfx.goal();}
  persist();}

// ---------- placing / clearing ----------
function placePiece(piece,r,c){
  var sh=SHAPES[piece.s];
  var cxp=CX+(c+sh.cols/2)*P-GAP/2, cyp=CY+(r+sh.rows/2)*P-GAP/2;
  sh.cells.forEach(function(p){G.grid[r+p[0]][c+p[1]]={col:piece.col};fx.placing.push({r:r+p[0],c:c+p[1],t:now});});
  fx.hint=null;addScore(sh.cells.length);
  sfx.place();vibrate(12);
  var fl=fullLines(G.grid),lines=fl.rows.length+fl.cols.length,hex=theme.pal[piece.col];
  if(lines>0){
    G.combo++;G.comboLeft=3;
    var gain=lines*10*G.combo;
    var set={};fl.rows.forEach(function(rr_){for(var i=0;i<GRID;i++)set[rr_*GRID+i]=1;});fl.cols.forEach(function(cc){for(var i=0;i<GRID;i++)set[i*GRID+cc]=1;});
    var maxDelay=0;
    Object.keys(set).forEach(function(k){var idx=+k,rr_=Math.floor(idx/GRID),cc=idx%GRID;var cell=G.grid[rr_][cc];if(!cell)return;
      var d=Math.hypot(CX+cc*P+CELL/2-cxp,CY+rr_*P+CELL/2-cyp)*0.00075;maxDelay=Math.max(maxDelay,d);
      fx.clearing.push({r:rr_,c:cc,cell:cell,t:now,delay:d,tint:hex,spawned:false});
      if(cell.gem){collectGem(cell.gem,rr_,cc,d);}
      G.grid[rr_][cc]=null;data.totalBlocks++;});
    fl.rows.forEach(function(rr_){fx.glows.push({type:'row',i:rr_,t:now,hex:hex});});
    fl.cols.forEach(function(cc){fx.glows.push({type:'col',i:cc,t:now,hex:hex});});
    addScore(gain);
    fx.floats.push({x:cxp,y:cyp-30,t:now,txt:'+'+gain,hex:hex,size:lines>1?52:42});
    if(G.combo>=2)fx.banner={t:now,txt:'Combo '+G.combo,hex:hex};
    sfx.clear(lines,G.combo);if(G.combo>=2)sfx.combo(G.combo);vibrate(lines>1?[20,30,20]:25);
    fx.bump=now;fx.shake=lines>=2?now:0;
    fx.pendingCheck=now+0.35+maxDelay;
  }else{
    if(G.combo>0&&--G.comboLeft<=0)G.combo=0;
    fx.pendingCheck=now+0.05;
  }
  if(G&&G.tutorial){
    if(G.tutorial.step===1){
      G.tutorial.step=2;G.tutorial.t=now;
      for(var c2=0;c2<7;c2++)G.grid[6][c2]={col:['yellow','orange','cyan','purple','green','blue','red'][c2]};
      G.tray=[null,makePiece(0),null];
      fx.trayIn=[0,now,0];
      sfx.win();
    }else if(G.tutorial.step===2){
      data.tutorialDone=true;persist();
      G.tutorial=null;
      fx.toast={t:now,txt:'🎉 Awesome! You are ready to play!'};
      refillTray();
    }
  }else if(trayEmpty()){
    refillTray();
  }
  saveRun();
}
function collectGem(gem,r,c,delay){
  var tx=gem==='red'?DW/2-62:DW/2+62,ty=78;
  fx.flyers.push({gem:gem,x:CX+c*P+CELL/2,y:CY+r*P+CELL/2,tx:tx,ty:ty,t:now+delay+0.15});
  G.gems[gem]=Math.max(0,G.gems[gem]-1);
}
function runEndChecks(){
  if(!G||G.phase!=='play')return;
  if(G.mode==='adventure'&&G.gems.red===0&&G.gems.blue===0){
    G.phase='won';G.won=true;if(G.level>data.adv){data.adv=G.level;}persist();
    setTimeout(function(){if(G&&G.phase==='won'){overlay='levelwin';sfx.win();}},700);return;
  }
  if(!hasAnyMove()){startDying();return;}
  if(!trayFits()){fx.hint=G.skips>0?'skip':((!G.saved&&G.tray.filter(Boolean).length===1)?'save':null);}else fx.hint=null;
}
function startDying(){G.phase='dying';fx.grayT=0;drag=null;sfx.over();data.run=null;persist();}
function skipPieces(){
  if(!G||G.phase!=='play'||drag||G.skips<=0)return;
  G.skips--;sfx.skip();fx.trayIn=[now+0.1,now+0.16,now+0.22];
  G.tray=genTray();fx.hint=null;fx.pendingCheck=now+0.3;saveRun();
}
function revive(){
  if(!G||G.revived||G.mode!=='classic')return;G.revived=true;
  for(var r=2;r<6;r++)for(var c=2;c<6;c++){var cell=G.grid[r][c];if(cell&&!cell.gem){fx.clearing.push({r:r,c:c,cell:cell,t:now,delay:(Math.abs(r-3.5)+Math.abs(c-3.5))*0.04,tint:'#ffffff',spawned:false});G.grid[r][c]=null;}}
  // also clear bottom two rows for breathing room
  for(var r2=6;r2<8;r2++)for(var c2=0;c2<8;c2++){var cl=G.grid[r2][c2];if(cl&&!cl.gem){fx.clearing.push({r:r2,c:c2,cell:cl,t:now,delay:0.2+(c2)*0.02,tint:'#ffffff',spawned:false});G.grid[r2][c2]=null;}}
  G.phase='play';fx.grayT=-1;overlay=null;G.combo=0;G.comboLeft=0;
  G.tray=genTray();fx.trayIn=[now+0.3,now+0.36,now+0.42];
  fx.pendingCheck=now+0.6;sfx.win();saveRun();
}
function finishGameOver(){
  G.phase='over';overlay='gameover';data.run=null;persist();
}
function goHome(){saveRun();drag=null;overlay=null;screen='title';}

// ---------- input ----------
function toDesign(e){return {x:(e.clientX-OX)/S,y:(e.clientY-OY)/S};}
function trayRect(i){return {x:DW/2+(i-1)*SLOT_W-SLOT_W/2,y:TRAY_Y-105,w:SLOT_W,h:210};}
function inRect(p,r,m){if(!p||!r)return false;m=m||0;return p.x>=r.x-m&&p.x<=r.x+r.w+m&&p.y>=r.y-m&&p.y<=r.y+r.h+m;}
function updateCursor(p){
  if(drag){cv.style.cursor='grabbing';document.body.style.cursor='grabbing';return;}
  document.body.style.cursor='';
  var b=p?hitButton(p):null;
  if(b&&!b.disabled){cv.style.cursor='pointer';return;}
  if(p&&screen==='game'&&!overlay&&G&&G.phase==='play'&&(G.tray.some(function(pc,i){return pc&&inRect(p,trayRect(i));})||(G.saved&&inRect(p,SAVE_SLOT,16)))){
    cv.style.cursor='grab';
    return;
  }
  cv.style.cursor='default';
}
function getSlotCenter(from,idx){
  if(from==='tray')return {x:DW/2+(idx-1)*SLOT_W,y:TRAY_Y};
  return {x:SAVE_SLOT.x+SAVE_SLOT.w/2,y:SAVE_SLOT.y+(SAVE_SLOT.h-5)/2};
}
function startDrag(piece,from,idx,p,type){
  var lift=type==='touch'?120:28;
  var sc=getSlotCenter(from,idx);
  var grabOffX=p.x-sc.x,grabOffY=p.y-sc.y;
  drag={piece:piece,from:from,idx:idx,originX:sc.x,originY:sc.y,grabOffX:grabOffX,grabOffY:grabOffY,x:sc.x,y:sc.y,targetLift:lift,lift:0,t:now,sx:p.x,sy:p.y,startScale:from==='save'?0.4:TRAY_SCALE,type:type,dragProgress:0,picked:false};
  if(from==='tray')G.tray[idx]=null;else G.saved=null;
  cv.style.cursor='grabbing';
  document.body.style.cursor='grabbing';
}
function dragCenter(){return {x:drag.x,y:drag.y};}
function dragGridPos(){var sh=SHAPES[drag.piece.s];var left=drag.x-sh.cols*P/2+GAP/2,top=drag.y-sh.rows*P/2+GAP/2;return {r:Math.round((top-CY)/P),c:Math.round((left-CX)/P)};}
function returnDrag(){
  var sh=SHAPES[drag.piece.s];
  var target=drag.from==='tray'?{x:DW/2+(drag.idx-1)*SLOT_W,y:TRAY_Y,s:TRAY_SCALE}:{x:SAVE_SLOT.x+SAVE_SLOT.w/2,y:SAVE_SLOT.y+SAVE_SLOT.h/2,s:0.4};
  fx.returning={piece:drag.piece,from:drag.from,idx:drag.idx,x0:drag.x,y0:drag.y,t:now,tx:target.x,ty:target.y,ts:target.s};
  if(drag.from==='tray')G.tray[drag.idx]=drag.piece;else G.saved=drag.piece;
  drag=null;
  updateCursor();
}
function isSaveTarget(p){
  if(!drag||!G||G.phase!=='play')return false;
  var sh=SHAPES[drag.piece.s];
  var gp=dragGridPos();
  // Board placement ALWAYS takes priority when piece fits on grid
  if(canPlace(G.grid,sh,gp.r,gp.c))return false;

  var ss=SAVE_SLOT;
  // 1. Block itself is dragged over or near the Save slot
  if(inRect({x:drag.x,y:drag.y},ss,26))return true;

  // 2. Touch/finger over Save slot on mobile, strictly below the board line
  var touchPos=p||{x:drag.x,y:drag.y+drag.lift};
  if(touchPos.y>=BOARD_B+10&&inRect(touchPos,ss,8)){
    // Block must be dragged down towards the slot, not hovering over upper/middle board
    if(drag.y>BOARD_B-55)return true;
  }
  return false;
}
function endDrag(p){
  if(!drag)return;
  var sh=SHAPES[drag.piece.s];
  var gp=dragGridPos();
  // 1. Board placement has priority
  if(canPlace(G.grid,sh,gp.r,gp.c)){var piece=drag.piece;drag=null;updateCursor(p);placePiece(piece,gp.r,gp.c);return;}
  // 2. Tap to rotate (tray pieces or save slot piece)
  var elapsed=now-drag.t;
  var dist=Math.hypot(p.x-drag.sx,p.y-drag.sy);
  if(elapsed<0.35&&dist<32){
    var pc=drag.piece;
    var rotated=rotatePiece(pc);
    if(drag.from==='tray'){
      G.tray[drag.idx]=pc;
      fx.rotTray[drag.idx]=now;
    }else if(drag.from==='save'){
      G.saved=pc;
      fx.rotSave=now;
    }
    if(rotated)sfx.rotate();else sfx.click();
    vibrate(12);
    fx.hint=null;fx.pendingCheck=now+0.05;
    drag=null;updateCursor(p);saveRun();return;
  }
  // 3. Save slot drop
  if(isSaveTarget(p)){
    if(drag.from==='save'){G.saved=drag.piece;drag=null;updateCursor(p);return;}
    if(!G.saved){G.saved=drag.piece;fx.saveIn=now;drag=null;updateCursor(p);sfx.save();fx.hint=null;if(trayEmpty())refillTray();fx.pendingCheck=now+0.1;saveRun();return;}
    // swap
    var old=G.saved;G.saved=drag.piece;G.tray[drag.idx]=old;fx.saveIn=now;fx.trayIn[drag.idx]=now;drag=null;updateCursor(p);sfx.save();saveRun();return;
  }
  sfx.bad();returnDrag();
}
function onDown(e){
  audioInit();audioResume();
  if(e.pointerType==='mouse'&&e.button===2){
    if(drag){rotatePiece(drag.piece);sfx.rotate();return;}
  }
  if(e.pointerType==='mouse'&&e.button!==0)return;
  try{cv.setPointerCapture(e.pointerId);}catch(err){}
  var p=toDesign(e);
  var b=hitButton(p);
  if(b){if(!b.disabled)pressedId=b.id;return;}
  if(screen==='game'&&!overlay&&G&&G.phase==='play'&&!drag&&!fx.returning){
    for(var i=0;i<3;i++){if(G.tray[i]&&inRect(p,trayRect(i))){startDrag(G.tray[i],'tray',i,p,e.pointerType);return;}}
    if(G.saved&&inRect(p,SAVE_SLOT,16)){startDrag(G.saved,'save',0,p,e.pointerType);return;}
  }
}
function onMove(e){
  var p=toDesign(e);hoverId=null;
  if(drag){
    var dist=Math.hypot(p.x-drag.sx,p.y-drag.sy);
    drag.dragProgress=clamp(dist/28,0,1);
    if(dist>6&&!drag.picked){drag.picked=true;sfx.pick();}
    var alignProg=clamp(dist/45,0,1);
    var curOffX=lerp(drag.grabOffX,0,alignProg);
    var curOffY=lerp(drag.grabOffY,0,alignProg);
    drag.lift=drag.targetLift*drag.dragProgress;
    drag.x=p.x-curOffX;
    drag.y=p.y-curOffY-drag.lift;
    cv.style.cursor='grabbing';
    document.body.style.cursor='grabbing';
    return;
  }
  var b=hitButton(p);if(b&&!b.disabled)hoverId=b.id;
  updateCursor(p);
}
function onUp(e){
  var p=toDesign(e);
  if(pressedId){var b=hitButton(p);if(b&&b.id===pressedId&&!b.disabled){sfx.click();b.onClick();}pressedId=null;return;}
  if(drag){
    var dist=Math.hypot(p.x-drag.sx,p.y-drag.sy);
    drag.dragProgress=clamp(dist/28,0,1);
    var alignProg=clamp(dist/45,0,1);
    var curOffX=lerp(drag.grabOffX,0,alignProg);
    var curOffY=lerp(drag.grabOffY,0,alignProg);
    drag.lift=drag.targetLift*drag.dragProgress;
    drag.x=p.x-curOffX;
    drag.y=p.y-curOffY-drag.lift;
    endDrag(p);
  }
  updateCursor(p);
}
function onCancel(){pressedId=null;if(drag)returnDrag();updateCursor(null);}
cv.addEventListener('pointerdown',onDown);
cv.addEventListener('pointermove',onMove);
cv.addEventListener('pointerup',onUp);
cv.addEventListener('pointercancel',onCancel);
cv.addEventListener('contextmenu',function(e){e.preventDefault();});
window.addEventListener('keydown',function(e){
  if(e.key==='Escape'){if(screen==='game'&&G&&G.phase==='play'){overlay=overlay?null:'pause';}else if(overlay&&overlay!=='gameover'&&overlay!=='levelwin')overlay=null;}
  if(e.key===' '&&screen==='game'&&!overlay)skipPieces();
  if((e.key==='r'||e.key==='R')&&screen==='game'&&!overlay&&G&&G.phase==='play'){
    if(drag){rotatePiece(drag.piece);sfx.rotate();vibrate(10);}
  }
});
document.addEventListener('visibilitychange',function(){if(document.hidden){if(AU.ctx)AU.ctx.suspend();if(screen==='game'&&G&&G.phase==='play'&&!overlay)overlay='pause';}else audioResume();});

// ---------- drawing: pieces ----------
function drawPiece(piece,cx,cy,scale,alpha,rot){
  var sh=SHAPES[piece.s],hex=theme.pal[piece.col];
  ctx.save();if(alpha!==undefined)ctx.globalAlpha=alpha;
  ctx.translate(cx,cy);if(rot)ctx.rotate(rot);ctx.scale(scale,scale);
  var ox=-(sh.cols*P-GAP)/2,oy=-(sh.rows*P-GAP)/2;
  sh.cells.forEach(function(p){drawBlock(ox+p[1]*P,oy+p[0]*P,CELL,hex);});
  ctx.restore();
}

// ---------- exact index.html floating background (adaptive to all themes) ----------
var bgBlocks = [];
var bgBase = null, bgVig = null, bgThemeKey = '';


function updateBgCanvases() {
  var w = Math.round(VW * Math.min(1.5, DPR)), h = Math.round(VH * Math.min(1.5, DPR));
  if (!w || !h) return;

  var th = theme;
  bgThemeKey = (data && data.theme) || 'standard';

  // 1. Symmetrical vertical base gradient (balanced left and right)
  bgBase = document.createElement('canvas');
  bgBase.width = w; bgBase.height = h;
  var b = bgBase.getContext('2d');

  var g = b.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, th.bg[0]);
  g.addColorStop(0.45, th.bg[1]);
  g.addColorStop(1, th.bg[2] || th.bg[1]);
  b.fillStyle = g;
  b.fillRect(0, 0, w, h);

  // 2. Centered radial ambient spotlight (spreads equally to left and right wings)
  b.globalCompositeOperation = th.dark ? 'source-over' : 'lighter';
  var cx = w / 2, cy = h * 0.44;
  var maxR = Math.max(w, h) * 0.65;
  var rg = b.createRadialGradient(cx, cy, 0, cx, cy, maxR);
  var amb = th.ambient || th.beam;
  if (amb) {
    for (var i = 0; i < amb.length; i++) {
      rg.addColorStop(amb[i][0], amb[i][1]);
    }
  }
  b.fillStyle = rg;
  b.fillRect(0, 0, w, h);

  // 3. Centered radial vignette (subtle darkening towards outer perimeter)
  bgVig = document.createElement('canvas');
  bgVig.width = w; bgVig.height = h;
  var v = bgVig.getContext('2d');
  var vg = v.createRadialGradient(w / 2, h * 0.46, Math.min(w, h) * 0.28, w / 2, h * 0.5, Math.max(w, h) * 0.76);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, th.vig || 'rgba(0,0,0,.55)');
  v.fillStyle = vg;
  v.fillRect(0, 0, w, h);
}

function initBgBlocks() {
  bgBlocks = [];
  var n = Math.round((VW * VH) / 90000) + 6;
  var th = theme;
  var cols = th.blocks || ['#4a7bff', '#7a4aff', '#4ac8ff', '#ff6ba8'];
  for (var i = 0; i < n; i++) {
    bgBlocks.push({
      x: rnd(0, 1),
      y: rnd(0, 1),
      s: rnd(26, 78),
      rot: rnd(0, 6.28),
      vr: rnd(-0.12, 0.12),
      vy: rnd(-0.012, -0.004),
      a: rnd(0.045, 0.095),
      col: cols[i % cols.length]
    });
  }
}

// ---------- drawing: game ----------
function drawBackground() {
  var curTheme = (data && data.theme) || 'standard';
  if (!bgBase || !bgVig || bgThemeKey !== curTheme) {
    updateBgCanvases();
  }
  if (!bgBlocks.length) {
    initBgBlocks();
  }

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';

  var w = cv.width, h = cv.height;

  // 1. Draw base gradient + warm light beam
  if (bgBase) ctx.drawImage(bgBase, 0, 0, w, h);

  // 2. Draw floating rounded-square cubes exactly like index.html
  var th = theme;
  var cols = th.blocks || ['#4a7bff', '#7a4aff', '#4ac8ff', '#ff6ba8'];
  var stroke = th.stroke || 'rgba(255,255,255,.25)';
  var stepK = (dt ? dt / 0.016 : 1);

  for (var i = 0; i < bgBlocks.length; i++) {
    var b = bgBlocks[i];
    b.y += b.vy * 0.016 * stepK;
    b.rot += b.vr * 0.016 * stepK;
    if (b.y < -0.15) {
      b.y = 1.15;
      b.x = Math.random();
    }
    var s = b.s * (w / 900);
    ctx.save();
    ctx.globalAlpha = b.a * (th.dark ? 1.6 : 1);
    ctx.translate(b.x * w, b.y * h);
    ctx.rotate(b.rot);
    ctx.fillStyle = cols[i % cols.length];
    roundRect(ctx, -s / 2, -s / 2, s, s, s * 0.2);
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = s * 0.05;
    ctx.stroke();
    ctx.restore();
  }

  // 3. Draw vignette overlay
  if (bgVig) ctx.drawImage(bgVig, 0, 0, w, h);

  ctx.setTransform(DPR * S, 0, 0, DPR * S, OX * DPR, OY * DPR);
}

function drawHUD(){
  var t=theme;
  // right icons
  roundButton({id:'theme',x:DW-152,y:36,w:60,h:60,icon:function(x,y,s,c){icoPalette(x,y,s*0.95,theme.dark?'#2b3358':'#e9ecff');},onClick:function(){overlay='themes';}});
  roundButton({id:'gear',x:DW-80,y:36,w:60,h:60,icon:function(x,y,s,c){icoGear(x,y,s*0.95,c);},onClick:function(){overlay='pause';}});
  if(G.mode==='classic'){
    // best
    icoTrophy(56,66,34,'#ffc53d');
    text(fmt(data.best),84,66,{size:30,align:'left',color:t.text,shadow:true});
    // score
    var bump=1+0.18*Math.max(0,1-(now-fx.bump)/0.3)*(fx.bump?1:0);
    ctx.save();ctx.translate(DW/2,74);ctx.scale(bump,bump);text(fmt(fx.scoreShown),0,0,{size:64,color:t.text,shadow:true,shadowY:4});ctx.restore();
    // progress bar
    var bw=300,bx=DW/2-bw/2,by=120,bh=16;
    rr(bx,by,bw,bh,bh/2);ctx.fillStyle=t.track;ctx.fill();
    var prog=clamp(G.score/G.target,0,1);var pf=Math.max(0,1-(now-fx.barFlash)/0.6);
    if(prog>0){rr(bx,by,Math.max(bh,bw*prog),bh,bh/2);var g=ctx.createLinearGradient(0,by,0,by+bh);g.addColorStop(0,shade(t.fill,0.3));g.addColorStop(1,t.fill);ctx.fillStyle=g;ctx.fill();}
    if(pf>0){rr(bx-4,by-4,bw+8,bh+8,(bh+8)/2);ctx.strokeStyle=rgba('#ffffff',pf*0.9);ctx.lineWidth=4;ctx.stroke();}
    text(fmt(G.target),bx+bw+12,by+bh/2,{size:22,weight:600,align:'left',color:t.dim});
  }else{
    // adventure HUD: level + gem goals
    rr(28,40,150,52,26);ctx.fillStyle=t.hud;ctx.fill();
    text('LEVEL '+G.level,103,67,{size:26,color:t.text});
    var chips=[['red',DW/2-62],['blue',DW/2+62]];
    chips.forEach(function(ch){var gem=ch[0],x=ch[1];var pop=1+0.35*Math.max(0,1-(now-fx.gemPop[gem])/0.35)*(fx.gemPop[gem]?1:0);
      rr(x-50,46,100,64,22);ctx.fillStyle=t.hud;ctx.fill();
      ctx.save();ctx.translate(x-20,78);ctx.scale(pop,pop);gemIcon(0,0,64,gem);ctx.restore();
      var left=G.gemShown[gem];
      if(left<=0){ctx.beginPath();ctx.arc(x+20,78,15,0,Math.PI*2);ctx.fillStyle='#4fc957';ctx.fill();icoCheck(x+20,78,22,'#fff');}
      else text(String(left),x+22,79,{size:30,color:t.text});
    });
    text(fmt(fx.scoreShown),DW/2,138,{size:30,color:t.text,shadow:true});
  }
}
function drawBoard(){
  var t=theme;
  var sh=fx.shake?Math.max(0,1-(now-fx.shake)/0.3):0;
  ctx.save();if(sh>0)ctx.translate(Math.sin(now*90)*4*sh,Math.cos(now*70)*3*sh);
  // panel
  ctx.save();ctx.shadowColor='rgba(0,0,0,0.35)';ctx.shadowBlur=24;ctx.shadowOffsetY=10;rr(BOARD_X,BOARD_Y,BOARD_W,BOARD_W+8,26);ctx.fillStyle=shade(t.board,t.dark?-0.08:-0.35);ctx.fill();ctx.restore();
  rr(BOARD_X,BOARD_Y,BOARD_W,BOARD_W,26);ctx.fillStyle=t.board;ctx.fill();
  // cells
  ctx.fillStyle=t.cell;
  var inset=3; for(var r=0;r<GRID;r++)for(var c=0;c<GRID;c++){rr(CX+c*P+inset,CY+r*P+inset,CELL-inset*2,CELL-inset*2,8);ctx.fill();}
  // ghost / line preview
  var ghost=null,lines=null;
  if(drag){var gp=dragGridPos();var s=SHAPES[drag.piece.s];if(canPlace(G.grid,s,gp.r,gp.c)){ghost={r:gp.r,c:gp.c,sh:s,hex:theme.pal[drag.piece.col]};lines=previewLines(G.grid,s,gp.r,gp.c);}}
  if(lines&&(lines.rows.length||lines.cols.length)){
    var pulse=0.55+0.25*Math.sin(now*10);
    lines.rows.forEach(function(rr_){rr(CX-6,CY+rr_*P-6,GRID*P-GAP+12,CELL+12,10);ctx.fillStyle=rgba(ghost.hex,0.28*pulse);ctx.fill();});
    lines.cols.forEach(function(cc){rr(CX+cc*P-6,CY-6,CELL+12,GRID*P-GAP+12,10);ctx.fillStyle=rgba(ghost.hex,0.28*pulse);ctx.fill();});
  }
  // dead grey wave
  var greyRows=-1;if(G.phase==='dying'||G.phase==='over'){greyRows=G.phase==='over'?GRID:Math.floor(fx.grayT/0.09);}
  // blocks
  for(var r2=0;r2<GRID;r2++)for(var c2=0;c2<GRID;c2++){var cell=G.grid[r2][c2];if(!cell)continue;
    var x=CX+c2*P,y=CY+r2*P;
    var isGrey=greyRows>=0&&(GRID-1-r2)<greyRows;
    var hex=isGrey?GREY:colorOf(cell);
    var pl=null;for(var i=0;i<fx.placing.length;i++)if(fx.placing[i].r===r2&&fx.placing[i].c===c2){pl=fx.placing[i];break;}
    if(pl){var k=clamp((now-pl.t)/0.16,0,1);var sc=1+0.16*(1-easeOutCubic(k))*Math.sin(k*Math.PI);ctx.save();ctx.translate(x+CELL/2,y+CELL/2);ctx.scale(sc,sc);drawBlock(-CELL/2,-CELL/2,CELL,hex,isGrey?null:cell.gem);ctx.restore();}
    else drawBlock(x,y,CELL,hex,isGrey?null:cell.gem);
    if(lines&&!isGrey){var inLine=lines.rows.indexOf(r2)>=0||lines.cols.indexOf(c2)>=0;if(inLine){ctx.fillStyle=rgba('#ffffff',0.22+0.12*Math.sin(now*10));rr(x,y,CELL,CELL,8);ctx.fill();}}
  }
  // ghost cells
  if(ghost){ghost.sh.cells.forEach(function(p){var x=CX+(ghost.c+p[1])*P,y=CY+(ghost.r+p[0])*P;ctx.save();ctx.globalAlpha=lines&&(lines.rows.length||lines.cols.length)?0.8:0.45;drawBlock(x,y,CELL,ghost.hex);ctx.restore();});}
  // clearing cells
  for(var j=fx.clearing.length-1;j>=0;j--){var cl=fx.clearing[j];var age=now-cl.t-cl.delay;var x3=CX+cl.c*P,y3=CY+cl.r*P;
    if(age<0){drawBlock(x3,y3,CELL,colorOf(cl.cell),cl.cell.gem);ctx.fillStyle=rgba(cl.tint,0.55);rr(x3,y3,CELL,CELL,8);ctx.fill();continue;}
    if(!cl.spawned){cl.spawned=true;spawnBurst(x3+CELL/2,y3+CELL/2,cl.tint,colorOf(cl.cell));}
    var k2=age/0.3;if(k2>=1){fx.clearing.splice(j,1);continue;}
    ctx.save();ctx.globalAlpha=1-k2;ctx.translate(x3+CELL/2,y3+CELL/2);var s2=1-easeInCubic(k2)*0.9;ctx.scale(s2,s2);drawBlock(-CELL/2,-CELL/2,CELL,cl.cell.gem?TAN:colorOf(cl.cell),cl.cell.gem);ctx.fillStyle=rgba('#ffffff',0.6*(1-k2));rr(-CELL/2,-CELL/2,CELL,CELL,8);ctx.fill();ctx.restore();
  }
  // line glows
  for(var q=fx.glows.length-1;q>=0;q--){var gl=fx.glows[q];var k3=(now-gl.t)/0.7;if(k3>=1){fx.glows.splice(q,1);continue;}
    var a=(1-k3)*(1-k3);ctx.save();ctx.shadowColor=gl.hex;ctx.shadowBlur=30*a;
    if(gl.type==='row'){rr(CX-8,CY+gl.i*P-8,GRID*P-GAP+16,CELL+16,12);}else{rr(CX+gl.i*P-8,CY-8,CELL+16,GRID*P-GAP+16,12);}
    ctx.fillStyle=rgba(gl.hex,0.35*a);ctx.fill();ctx.strokeStyle=rgba('#ffffff',0.7*a);ctx.lineWidth=3;ctx.stroke();ctx.restore();}
  ctx.restore();
}
function spawnBurst(x,y,tint,own){
  if(fx.particles.length>420)return;
  for(var i=0;i<7;i++){var a=rnd(0,Math.PI*2),sp=rnd(120,420);fx.particles.push({x:x+rnd(-14,14),y:y+rnd(-14,14),vx:Math.cos(a)*sp,vy:Math.sin(a)*sp-150,sz:rnd(6,15),hex:Math.random()<0.6?tint:own,life:rnd(0.5,0.95),t:now,rot:rnd(0,6),vr:rnd(-8,8)});}
}
function drawParticles(){
  for(var i=fx.particles.length-1;i>=0;i--){var p=fx.particles[i];var age=now-p.t;if(age>p.life){fx.particles.splice(i,1);continue;}
    p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=1100*dt;p.vx*=0.985;p.rot+=p.vr*dt;
    var k=age/p.life;ctx.save();ctx.globalAlpha=1-k*k;ctx.translate(p.x,p.y);ctx.rotate(p.rot);var s=p.sz*(1-k*0.5);ctx.fillStyle=p.hex;ctx.fillRect(-s/2,-s/2,s,s);ctx.fillStyle='rgba(255,255,255,0.35)';ctx.fillRect(-s/2,-s/2,s,s*0.35);ctx.restore();}
}
function drawControls(){
  var t=theme;
  // skip button
  var sp=(fx.hint==='skip'&&G.phase==='play')?1:0;
  var pulse=sp>0?1+0.04*Math.sin(now*4):1;
  var sb=SKIP_BTN;
  var pr=regButton({id:'skip',x:sb.x,y:sb.y,w:sb.w,h:sb.h,disabled:G.skips<=0||G.phase!=='play',onClick:skipPieces});

  // Dynamic theme-aware accent colors:
  // On light themes (t.dark=true), yellow washes out, so we use rich amber-gold (#b45309 / #d97706).
  // On dark themes (t.dark=false), glowing golden yellow (#ffd34d) shines brilliantly.
  var accentCol = t.dark ? '#b45309' : '#ffd34d';
  var auraCol = t.dark ? '#d97706' : '#ffd34d';
  var auraShadow = t.dark ? 'rgba(217, 119, 6, 0.55)' : 'rgba(255, 211, 77, 0.7)';

  ctx.save();
  ctx.translate(sb.x+sb.w/2,sb.y+sb.h/2);
  ctx.scale(pulse,pulse);
  ctx.translate(-sb.w/2,-sb.h/2);

  if(G.skips<=0)ctx.globalAlpha=0.45;

  // Outer ambient gold aura when hint active (ALWAYS visible, minimum 0.55 alpha, never hides!)
  if(sp>0){
    var haloAlpha = t.dark ? (0.7 + 0.25 * Math.sin(now * 4)) : (0.55 + 0.35 * Math.sin(now * 4));
    ctx.save();
    ctx.shadowColor = auraShadow;
    ctx.shadowBlur = 16 + 6 * Math.sin(now * 4);
    rr(-4,-4,sb.w+8,sb.h+8,22);
    ctx.strokeStyle = rgba(auraCol, haloAlpha);
    ctx.lineWidth = 3.5;
    ctx.stroke();
    ctx.restore();
  }

  ctx.shadowColor='rgba(0,0,0,0.25)';ctx.shadowBlur=8;ctx.shadowOffsetY=4;
  rr(0,5,sb.w,sb.h-5,18);ctx.fillStyle=shade(t.hud,t.dark?-0.12:-0.35);ctx.fill();
  ctx.shadowColor='transparent';

  rr(0,pr?3:0,sb.w,sb.h-5,18);ctx.fillStyle=t.hud;ctx.fill();

  var iconCol = sp > 0 ? accentCol : t.text;
  icoSwap(38, (sb.h - 5)/2 + (pr ? 3 : 0), 34, iconCol);
  text(String(G.skips), 86, (sb.h - 5)/2 + 1 + (pr ? 3 : 0), {size: 30, color: iconCol, align: 'center'});
  ctx.restore();

  // Unified baseline for both labels below controls
  var labelY = BOARD_B + 120;
  var skipLabelCol = sp > 0 ? accentCol : (t.dark ? '#334155' : '#cbd5e1');
  text('SKIP', sb.x + sb.w/2, labelY, {size: 20, weight: 700, color: skipLabelCol});

  // save slot
  var ss = SAVE_SLOT;
  var svp = (fx.hint === 'save' && G.phase === 'play') ? 1 : 0;
  var over = isSaveTarget();

  ctx.save();
  ctx.shadowColor='rgba(0,0,0,0.25)';ctx.shadowBlur=8;ctx.shadowOffsetY=4;
  rr(ss.x, ss.y + 5, ss.w, ss.h - 5, 18);
  ctx.fillStyle=shade(t.slot,t.dark?-0.1:-0.4);
  ctx.fill();
  ctx.restore();

  rr(ss.x, ss.y, ss.w, ss.h - 5, 18);
  ctx.fillStyle=t.slot;
  ctx.fill();

  var svAlpha = t.dark ? (0.7 + 0.25 * Math.sin(now * 4)) : (0.55 + 0.35 * Math.sin(now * 4));
  var borderStroke = over ? auraCol : (svp > 0 ? rgba(auraCol, svAlpha) : (t.dark ? 'rgba(0,0,0,0.12)' : 'rgba(255,255,255,0.1)'));
  
  ctx.save();
  if (over || svp > 0) {
    ctx.shadowColor = auraShadow;
    ctx.shadowBlur = 14;
  }
  rr(ss.x + 3, ss.y + 3, ss.w - 6, ss.h - 11, 15);
  ctx.strokeStyle = borderStroke;
  ctx.lineWidth = over ? 4 : (svp > 0 ? 3.5 : 2);
  ctx.stroke();
  ctx.restore();

  if(G.saved){
    var k = clamp((now - fx.saveIn)/0.25, 0, 1);
    var sc = 0.4 * easeOutBack(k);
    var fits = pieceCanFit(G.saved);
    var rotAngle=0,rotBounce=1;
    if(fx.rotSave&&now-fx.rotSave<0.22){
      var rk=clamp((now-fx.rotSave)/0.22,0,1);
      rotAngle=lerp(-Math.PI/2,0,easeOutCubic(rk));
      rotBounce=1+0.08*Math.sin(rk*Math.PI);
    }
    drawPiece(G.saved, ss.x + ss.w/2, ss.y + (ss.h - 5)/2, Math.max(0.01, sc*rotBounce), fits||G.phase!=='play'?1:0.45, rotAngle);
  }else{
    icoBookmark(ss.x + ss.w/2, ss.y + (ss.h - 5)/2, 34, t.dark ? 'rgba(43,51,88,0.55)' : 'rgba(255,255,255,0.35)');
  }

  var saveLabelCol = (svp > 0 || over) ? accentCol : (t.dark ? '#334155' : '#cbd5e1');
  text('SAVE', ss.x + ss.w/2, labelY, {size: 20, weight: 700, color: saveLabelCol});
}
function drawTray(){
  for(var i=0;i<3;i++){var pc=G.tray[i];if(!pc)continue;
    var k=clamp((now-fx.trayIn[i])/0.3,0,1);if(k<=0)continue;
    var sc=TRAY_SCALE*easeOutBack(k);
    var fits=pieceCanFit(pc);
    var cx=DW/2+(i-1)*SLOT_W,cy=TRAY_Y;
    if(G.phase!=='play')sc*=1;
    var rotAngle=0,rotBounce=1;
    if(fx.rotTray&&now-fx.rotTray[i]<0.22){
      var rk=clamp((now-fx.rotTray[i])/0.22,0,1);
      rotAngle=lerp(-Math.PI/2,0,easeOutCubic(rk));
      rotBounce=1+0.08*Math.sin(rk*Math.PI);
    }
    drawPiece(pc,cx,cy,Math.max(0.01,sc*rotBounce),fits||G.phase!=='play'?1:0.45,rotAngle);
  }
  // returning piece animation
  if(fx.returning){var rt=fx.returning;var k2=clamp((now-rt.t)/0.2,0,1);var e=easeOutCubic(k2);
    var px=lerp(rt.x0,rt.tx,e),py=lerp(rt.y0,rt.ty,e),ps=lerp(1,rt.ts,e);
    if(rt.from==='tray')G.tray[rt.idx]=null;else G.saved=null;
    drawPiece(rt.piece,px,py,ps);
    if(rt.from==='tray')G.tray[rt.idx]=rt.piece;else G.saved=rt.piece;
    if(k2>=1)fx.returning=null;}
}
function drawDrag(){
  if(!drag)return;
  var timeFactor=clamp((now-drag.t-0.28)/0.15,0,1);
  var progress=Math.max(drag.dragProgress,timeFactor);
  var df=easeOutCubic(progress);
  var sc=lerp(drag.startScale,1.0,df);
  var sh=SHAPES[drag.piece.s];
  if(df>0.02){
    ctx.save();
    ctx.globalAlpha=0.28*df;
    ctx.fillStyle='#000';
    ctx.translate(drag.x+6*df,drag.y+16*df);
    ctx.scale(sc,sc);
    var ox=-(sh.cols*P-GAP)/2,oy=-(sh.rows*P-GAP)/2;
    sh.cells.forEach(function(p){rr(ox+p[1]*P,oy+p[0]*P,CELL,CELL,4);ctx.fill();});
    ctx.restore();
  }
  drawPiece(drag.piece,drag.x,drag.y,sc);
}
function drawFloats(){
  for(var i=fx.floats.length-1;i>=0;i--){var f=fx.floats[i];var k=(now-f.t)/1.0;if(k>=1){fx.floats.splice(i,1);continue;}
    var y=f.y-easeOutCubic(k)*90;var a=k<0.7?1:1-(k-0.7)/0.3;var sc=k<0.15?easeOutBack(k/0.15):1;
    ctx.save();ctx.globalAlpha=a;ctx.translate(f.x,y);ctx.scale(sc,sc);text(f.txt,0,0,{size:f.size,color:'#fff',stroke:shade(f.hex,-0.35),strokeW:8,shadow:true});ctx.restore();}
  if(fx.banner){var b=fx.banner;var k2=(now-b.t)/1.1;if(k2>=1)fx.banner=null;else{
    var sc2=k2<0.18?easeOutBack(k2/0.18):1;var a2=k2<0.75?1:1-(k2-0.75)/0.25;var yy=CY+4.3*P-easeOutCubic(Math.max(0,k2-0.6)/0.4)*40;
    ctx.save();ctx.globalAlpha=a2;ctx.translate(DW/2,yy);ctx.scale(sc2,sc2);
    ctx.shadowColor=b.hex;ctx.shadowBlur=30;
    text(b.txt,0,0,{size:76,color:'#fff',stroke:shade(b.hex,-0.3),strokeW:12,shadow:'rgba(0,0,0,0.4)',shadowY:5});ctx.restore();
    if(k2<0.05&&fx.particles.length<380){for(var q=0;q<26;q++){var an=rnd(0,Math.PI*2),spd=rnd(200,620);fx.particles.push({x:DW/2,y:yy,vx:Math.cos(an)*spd,vy:Math.sin(an)*spd-100,sz:rnd(5,12),hex:Math.random()<0.5?b.hex:'#ffffff',life:rnd(0.5,1.1),t:now,rot:rnd(0,6),vr:rnd(-9,9)});}}
  }}

  // gem flyers
  for(var j=fx.flyers.length-1;j>=0;j--){var fl=fx.flyers[j];if(now<fl.t)continue;var k4=(now-fl.t)/0.65;
    if(k4>=1){fx.flyers.splice(j,1);G.gemShown[fl.gem]=Math.max(0,G.gemShown[fl.gem]-1);fx.gemPop[fl.gem]=now;sfx.gem();continue;}
    var e=easeInCubic(k4)*0.5+k4*0.5;var mx=(fl.x+fl.tx)/2,my=Math.min(fl.y,fl.ty)-160;
    var x=(1-e)*(1-e)*fl.x+2*(1-e)*e*mx+e*e*fl.tx,y=(1-e)*(1-e)*fl.y+2*(1-e)*e*my+e*e*fl.ty;
    ctx.save();ctx.shadowColor=GEM[fl.gem].mid;ctx.shadowBlur=20;gemIcon(x,y,80*(1-k4*0.3),fl.gem);ctx.restore();}
}
function drawLevelIntro(){
  if(G.mode!=='adventure')return;var k=(now-fx.levelIntro)/1.6;if(k>=1)return;
  var a=k<0.15?k/0.15:k>0.75?1-(k-0.75)/0.25:1;var sc=k<0.2?easeOutBack(k/0.2):1;
  ctx.save();ctx.globalAlpha=a;ctx.translate(DW/2,CY+3.5*P);ctx.scale(sc,sc);
  rr(-250,-70,500,140,30);ctx.fillStyle='rgba(15,18,40,0.82)';ctx.fill();
  text('LEVEL '+G.level,0,-26,{size:48,color:'#ffd34d'});
  text('Collect all gems',0,26,{size:28,weight:600,color:'#fff'});ctx.restore();
}

// ---------- overlays ----------
function dim(a){ctx.setTransform(DPR,0,0,DPR,0,0);ctx.fillStyle='rgba(8,10,28,'+(a||0.6)+')';ctx.fillRect(0,0,VW,VH);ctx.setTransform(DPR*S,0,0,DPR*S,OX*DPR,OY*DPR);}

function drawPauseOverlay(){
  dim(0.65);
  regButton({id:'backdrop_pause',x:-2000,y:-2000,w:DW+4000,h:DH+4000,onClick:function(){overlay=null;}});
  var inGame=screen==='game';
  var w=540,h=inGame?528:504,x=DW/2-w/2,y=DH/2-h/2;
  regButton({id:'panel_pause',x:x,y:y,w:w,h:h,onClick:function(){}});
  panel(x,y,w,h);
  text(inGame?'PAUSED':'SETTINGS',DW/2,y+50,{size:38,weight:700,color:theme.text});
  roundButton({id:'close_pause_x',x:x+w-58,y:y+16,w:44,h:44,icon:function(xx,yy,s,c){icoClose(xx,yy,s*0.85,c);},onClick:function(){overlay=null;}});

  var boxY=y+88,boxH=220;
  rr(x+36,boxY,w-72,boxH,20);
  ctx.fillStyle=theme.dark?'#eef0f6':'rgba(0,0,0,0.22)';
  ctx.fill();
  rr(x+36,boxY,w-72,boxH,20);
  ctx.strokeStyle=theme.dark?'rgba(0,0,0,0.06)':'rgba(255,255,255,0.08)';
  ctx.lineWidth=1.5;
  ctx.stroke();

  var rows=[['Sound','sound'],['Music','music'],['Vibration','vibe']];
  rows.forEach(function(r,i){
    var ry=boxY+38+i*72;
    text(r[0],x+66,ry,{size:28,align:'left',color:theme.text,weight:600});
    toggle({id:'tg_'+r[1],x:x+w-66-84,y:ry-22,w:84,h:44,on:!!data[r[1]],onClick:function(){data[r[1]]=!data[r[1]];persist();if(r[1]==='music')setMusic(data.music);}});
    if(i<rows.length-1){
      ctx.beginPath();
      ctx.moveTo(x+56,ry+36);
      ctx.lineTo(x+w-56,ry+36);
      ctx.strokeStyle=theme.dark?'rgba(0,0,0,0.06)':'rgba(255,255,255,0.06)';
      ctx.lineWidth=1;
      ctx.stroke();
    }
  });

  if(inGame){
    button3d({id:'resume',x:x+36,y:boxY+boxH+18,w:w-72,h:72,label:'RESUME',color:'green',onClick:function(){overlay=null;}});
    var halfW=(w-72-16)/2;
    button3d({id:'restart',x:x+36,y:boxY+boxH+102,w:halfW,h:68,label:'RESTART',size:26,color:'blue',icon:function(xx,yy,s,c){icoRestart(xx,yy,s,c);},onClick:function(){newGame(G.mode,G.level);}});
    button3d({id:'home',x:x+36+halfW+16,y:boxY+boxH+102,w:halfW,h:68,label:'HOME',size:26,color:'grey',icon:function(xx,yy,s,c){icoHome(xx,yy,s,c);},onClick:goHome});
  }else{
    button3d({id:'closeset',x:x+36,y:boxY+boxH+22,w:w-72,h:72,label:'CLOSE',color:'green',onClick:function(){overlay=null;}});
  }
}

function drawThemesOverlay(){
  dim(0.65);
  regButton({id:'backdrop_themes',x:-2000,y:-2000,w:DW+4000,h:DH+4000,onClick:function(){overlay=null;}});
  var w=620,h=708,x=DW/2-w/2,y=DH/2-h/2;
  regButton({id:'panel_themes',x:x,y:y,w:w,h:h,onClick:function(){}});
  panel(x,y,w,h);

  text('COLOR THEME',DW/2,y+50,{size:38,weight:700,color:theme.text});
  roundButton({id:'closeth_x',x:x+w-58,y:y+16,w:44,h:44,icon:function(xx,yy,s,c){icoClose(xx,yy,s*0.85,c);},onClick:function(){overlay=null;}});

  var tw=260,thh=150,gapX=24,gapY=14;
  var startX=x+(w-(2*tw+gapX))/2;
  var startY=y+96;

  THEME_ORDER.forEach(function(id,i){
    var th=THEMES[id];
    var col=i%2,row=Math.floor(i/2);
    var tx=startX+col*(tw+gapX);
    var ty=startY+row*(thh+gapY);
    var isSel=(data.theme===id)||(theme===th);
    var pr=regButton({id:'th_'+id,x:tx,y:ty,w:tw,h:thh,onClick:function(){setTheme(id);sfx.save();}});

    ctx.save();
    ctx.shadowColor='rgba(0,0,0,0.3)';
    ctx.shadowBlur=10;
    ctx.shadowOffsetY=4;
    rr(tx,ty+(pr?3:0),tw,thh,20);
    var g=ctx.createLinearGradient(tx,ty,tx,ty+thh);
    g.addColorStop(0,th.bg[0]);
    g.addColorStop(1,th.bg[1]);
    ctx.fillStyle=g;
    ctx.fill();
    ctx.restore();

    rr(tx,ty+(pr?3:0),tw,thh,20);
    ctx.strokeStyle=th.dark?'rgba(0,0,0,0.12)':'rgba(255,255,255,0.14)';
    ctx.lineWidth=1.5;
    ctx.stroke();

    var bw=110,bh=74;
    var bx=tx+tw/2-bw/2,by=ty+15+(pr?3:0);
    rr(bx,by,bw,bh,10);
    ctx.fillStyle=th.board;
    ctx.fill();

    var mini=[['yellow',0,0],['yellow',1,0],['blue',0,1],['green',2,1],['red',0,2],['red',1,2],['purple',2,2]];
    ctx.save();
    var saveTheme=theme;
    theme=th;
    mini.forEach(function(m){drawBlock(bx+9+m[1]*32,by+6+m[2]*22,20,th.pal[m[0]]);});
    theme=saveTheme;
    ctx.restore();

    text(th.name,tx+tw/2,ty+thh-20+(pr?3:0),{size:22,weight:700,color:th.text,shadow:!th.dark});

    if(isSel){
      rr(tx-3,ty-3+(pr?3:0),tw+6,thh+6,23);
      ctx.strokeStyle='#ffd34d';
      ctx.lineWidth=4;
      ctx.stroke();
      var cx=tx+tw-20,cy=ty+20+(pr?3:0);
      ctx.beginPath();
      ctx.arc(cx,cy,14,0,Math.PI*2);
      ctx.fillStyle='#4fc957';
      ctx.fill();
      icoCheck(cx,cy,20,'#ffffff');
    }
  });

  var btnW=320,btnH=70;
  var btnX=x+(w-btnW)/2;
  var btnY=startY+3*(thh+gapY)+14;
  button3d({id:'closeth',x:btnX,y:btnY,w:btnW,h:btnH,label:'DONE',color:'green',onClick:function(){overlay=null;}});
}

function drawAchievementsOverlay(){
  dim(0.65);
  regButton({id:'backdrop_achv',x:-2000,y:-2000,w:DW+4000,h:DH+4000,onClick:function(){overlay=null;}});
  var w=620,h=678,x=DW/2-w/2,y=DH/2-h/2;
  regButton({id:'panel_achv',x:x,y:y,w:w,h:h,onClick:function(){}});
  panel(x,y,w,h);

  text('ACHIEVEMENTS',DW/2,y+50,{size:38,weight:700,color:theme.text});
  roundButton({id:'closeach_x',x:x+w-58,y:y+16,w:44,h:44,icon:function(xx,yy,s,c){icoClose(xx,yy,s*0.85,c);},onClick:function(){overlay=null;}});

  var cards=[
    {title:'Total Score',val:data.totalScore,tiers:[5000,25000,100000]},
    {title:'Blocks Destroyed',val:data.totalBlocks,tiers:[1000,10000,50000]}
  ];
  var cardH=216,cardGap=16;
  var startY=y+96;

  cards.forEach(function(cd,i){
    var cy=startY+i*(cardH+cardGap);
    rr(x+30,cy,w-60,cardH,22);
    ctx.fillStyle=theme.dark?'#eef0f6':'rgba(0,0,0,0.22)';
    ctx.fill();

    rr(x+30,cy,w-60,cardH,22);
    ctx.strokeStyle=theme.dark?'rgba(0,0,0,0.06)':'rgba(255,255,255,0.08)';
    ctx.lineWidth=1.5;
    ctx.stroke();

    text(cd.title,x+56,cy+32,{size:26,align:'left',weight:700,color:theme.text});
    text(fmt(cd.val),x+w-56,cy+32,{size:26,align:'right',weight:700,color:'#ffd34d'});

    var medals=[['#c97a3d','BRONZE'],['#c9ced8','SILVER'],['#f6c744','GOLD']];
    medals.forEach(function(m,j){
      var mx=x+w/2+(j-1)*165,my=cy+98;
      var on=cd.val>=cd.tiers[j];
      icoMedal(mx,my,60,m[0],on);
      text(m[1],mx,my+50,{size:15,weight:600,color:on?theme.text:theme.dim});
      text(fmt(cd.tiers[j]),mx,my+70,{size:15,weight:600,color:theme.dim});
    });

    var next=cd.tiers.filter(function(t){return cd.val<t;})[0];
    var prog=next?clamp(cd.val/next,0,1):1;
    var barY=cy+184;
    rr(x+56,barY,w-112,14,7);
    ctx.fillStyle=theme.track;
    ctx.fill();
    if(prog>0){
      rr(x+56,barY,Math.max(14,(w-112)*prog),14,7);
      ctx.fillStyle=theme.fill;
      ctx.fill();
    }
  });

  var btnW=320,btnH=70;
  var btnX=x+(w-btnW)/2;
  var btnY=startY+2*(cardH+cardGap)+14;
  button3d({id:'closeach',x:btnX,y:btnY,w:btnW,h:btnH,label:'CLOSE',color:'green',onClick:function(){overlay=null;}});
}

function drawGameOverOverlay(){
  dim(0.68);
  var adv=G.mode==='adventure';
  var canRevive=!G.revived && !adv;
  var w=560,h=canRevive?542:438,x=DW/2-w/2,y=DH/2-h/2;
  panel(x,y,w,h);

  text(adv?'LEVEL FAILED':'GAME OVER',DW/2,y+48,{size:42,weight:700,color:adv?'#ff6b6b':theme.text});
  text(adv?'No space left for the next blocks':'No more moves',DW/2,y+82,{size:19,weight:600,color:theme.dim});

  var scY=y+106,scH=192;
  rr(x+46,scY,w-92,scH,22);
  ctx.fillStyle=theme.dark?'#eef0f6':'rgba(0,0,0,0.22)';
  ctx.fill();
  rr(x+46,scY,w-92,scH,22);
  ctx.strokeStyle=theme.dark?'rgba(0,0,0,0.06)':'rgba(255,255,255,0.08)';
  ctx.lineWidth=1.5;
  ctx.stroke();

  // Score section
  text('SCORE',DW/2,scY+26,{size:18,weight:700,color:theme.dim});
  text(fmt(G.score),DW/2,scY+70,{size:48,weight:700,color:theme.dark?'#d97706':'#ffd34d'});

  // Subtle separator line (prevents any visual collision between score and best)
  ctx.beginPath();
  ctx.moveTo(x+76,scY+112);
  ctx.lineTo(x+w-76,scY+112);
  ctx.strokeStyle=theme.dark?'rgba(0,0,0,0.06)':'rgba(255,255,255,0.08)';
  ctx.lineWidth=1.5;
  ctx.stroke();

  if(adv){
    // In Adventure mode, show remaining level objective (gems) instead of Classic high score
    var gx=DW/2;
    var redLeft=G.gems?G.gems.red:0;
    var blueLeft=G.gems?G.gems.blue:0;
    [['red',-70,redLeft],['blue',70,blueLeft]].forEach(function(item){
      var gName=item[0],ox=item[1],cnt=item[2];
      ctx.save();ctx.shadowColor=GEM[gName].mid;ctx.shadowBlur=12;gemIcon(gx+ox-20,scY+152,38,gName);ctx.restore();
      if(cnt<=0){
        ctx.beginPath();ctx.arc(gx+ox+18,scY+152,12,0,Math.PI*2);ctx.fillStyle='#4fc957';ctx.fill();icoCheck(gx+ox+18,scY+152,18,'#fff');
      }else{
        text(cnt+' left',gx+ox+22,scY+153,{size:20,weight:700,color:theme.text});
      }
    });
  }else if(G.newBest){
    var pulse=1+0.06*Math.sin(now*6);
    ctx.save();
    ctx.translate(DW/2,scY+150);
    ctx.scale(pulse,pulse);
    text('NEW BEST!',0,0,{size:24,weight:700,color:'#ff6b9d',stroke:'#fff',strokeW:4});
    ctx.restore();
  }else{
    var bLabel='BEST  '+fmt(data.best);
    var tSz=24,tGap=10;
    var tVisualW=tSz*1.1;
    var tw=measure(bLabel,22,600);
    var totalW=tVisualW+tGap+tw;
    var startX=DW/2-totalW/2;
    icoTrophy(startX+tVisualW/2,scY+150,tSz,'#ffc53d');
    text(bLabel,startX+tVisualW+tGap,scY+150,{size:22,weight:600,align:'left',color:theme.text});
  }

  var by=scY+scH+18;
  if(canRevive){
    button3d({id:'revive',x:x+46,y:by,w:w-92,h:84,label:'REVIVE',size:32,spacing:5,iconGap:16,color:'purple',icon:function(xx,yy,s,c){icoHeart(xx,yy,s*0.95,'#ff6b9d');},onClick:revive,sub:'Clear center blocks & continue',subSize:15});
    by+=96;
    var halfW=(w-92-16)/2;
    button3d({id:'again',x:x+46,y:by,w:halfW,h:72,label:adv?'RETRY':'AGAIN',size:26,color:'green',icon:function(xx,yy,s,c){icoRestart(xx,yy,s,c);},onClick:function(){newGame(G.mode,G.level);}});
    button3d({id:'home2',x:x+46+halfW+16,y:by,w:halfW,h:72,label:'HOME',size:26,color:'grey',icon:function(xx,yy,s,c){icoHome(xx,yy,s,c);},onClick:goHome});
  }else{
    var halfW2=(w-92-16)/2;
    button3d({id:'again',x:x+46,y:by,w:halfW2,h:72,label:adv?'RETRY':'AGAIN',size:26,color:'green',icon:function(xx,yy,s,c){icoRestart(xx,yy,s,c);},onClick:function(){newGame(G.mode,G.level);}});
    button3d({id:'home2',x:x+46+halfW2+16,y:by,w:halfW2,h:72,label:'HOME',size:26,color:'grey',icon:function(xx,yy,s,c){icoHome(xx,yy,s,c);},onClick:goHome});
  }
}

function drawLevelWinOverlay(){
  dim(0.65);
  var w=560,h=546,x=DW/2-w/2,y=DH/2-h/2;
  panel(x,y,w,h);

  var k=clamp((now-(fx.winT||(fx.winT=now)))/0.6,0,1);
  ctx.save();
  ctx.translate(DW/2,y+52);
  ctx.scale(easeOutBack(k),easeOutBack(k));
  text('LEVEL '+G.level,0,-14,{size:24,weight:600,color:theme.dim});
  text('COMPLETE!',0,30,{size:46,weight:700,color:'#ffd34d',stroke:theme.dark?'#2b3358':'#1a2048',strokeW:7});
  ctx.restore();

  var cardY=y+116,cardH=192;
  rr(x+46,cardY,w-92,cardH,22);
  ctx.fillStyle=theme.dark?'#eef0f6':'rgba(0,0,0,0.22)';
  ctx.fill();
  rr(x+46,cardY,w-92,cardH,22);
  ctx.strokeStyle=theme.dark?'rgba(0,0,0,0.06)':'rgba(255,255,255,0.08)';
  ctx.lineWidth=1.5;
  ctx.stroke();

  var gx=DW/2;
  [['red',-64],['blue',64]].forEach(function(g){
    ctx.save();
    ctx.shadowColor=GEM[g[0]].mid;
    ctx.shadowBlur=20;
    gemIcon(gx+g[1],cardY+44,66,g[0]);
    ctx.restore();
    text('x'+G.gemsTotal[g[0]],gx+g[1],cardY+88,{size:24,weight:700,color:theme.text});
  });

  // Subtle separator line
  ctx.beginPath();
  ctx.moveTo(x+76,cardY+118);
  ctx.lineTo(x+w-76,cardY+118);
  ctx.strokeStyle=theme.dark?'rgba(0,0,0,0.06)':'rgba(255,255,255,0.08)';
  ctx.lineWidth=1.5;
  ctx.stroke();

  text('SCORE  '+fmt(G.score),DW/2,cardY+152,{size:26,weight:700,color:theme.dark?'#d97706':'#ffd34d'});

  var by=cardY+cardH+20; // y + 116 + 192 + 20 = y + 328
  button3d({
    id:'next',
    x:x+46,
    y:by,
    w:w-92,
    h:76,
    label:'NEXT LEVEL',
    color:'green',
    icon:function(xx,yy,s,c){icoPlay(xx,yy,s*0.8,c);},
    onClick:function(){newGame('adventure',G.level+1);}
  });
  by+=92; // y + 420
  button3d({
    id:'home3',
    x:x+46,
    y:by,
    w:w-92,
    h:68,
    label:'HOME',
    size:26,
    color:'grey',
    icon:function(xx,yy,s,c){icoHome(xx,yy,s,c);},
    onClick:goHome
  });
}

function easeInOutQuad(t){return t<0.5 ? 2*t*t : 1-Math.pow(-2*t+2,2)/2;}
function drawTutorialHand(x, y, rip) {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.arc(0, 0, 14 + rip * 22, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255, 210, 77, ' + (1 - rip) * 0.85 + ')';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 9, 0, Math.PI * 2);
  ctx.fillStyle = '#ffd34d';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, 0, 6, 0, Math.PI * 2);
  ctx.fillStyle = '#fff';
  ctx.fill();
  ctx.font = '52px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 6;
  ctx.fillText('👆', 4, 34);
  ctx.restore();
}

function drawTutorial() {
  if(!G || !G.tutorial || G.phase !== 'play') return;
  var tut = G.tutorial;
  var step = tut.step;

  // Target highlight on board
  var tr = step === 1 ? 3 : 6;
  var tc = step === 1 ? 3 : 7;
  var tRows = step === 1 ? 2 : 1;
  var tCols = step === 1 ? 2 : 1;
  var tx = CX + tc * P - 2;
  var ty = CY + tr * P - 2;
  var tw = tCols * P - GAP + 4;
  var th = tRows * P - GAP + 4;
  var pulse = 0.5 + 0.5 * Math.sin(now * 5);

  ctx.save();
  ctx.shadowColor = '#ffd34d';
  ctx.shadowBlur = 18 + 8 * pulse;
  ctx.strokeStyle = '#ffd34d';
  ctx.lineWidth = 3 + 1.5 * pulse;
  roundRect(ctx, tx, ty, tw, th, 14);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 211, 77, ' + (0.12 + 0.08 * pulse) + ')';
  ctx.fill();
  ctx.restore();

  // Instruction banner
  var bannerTxt = step === 1 ? '👆  Drag the block to the board' : '💥  Complete the line to blast it!';
  var bw = measure(bannerTxt, 22, 700) + 52;
  var by = BOARD_Y - 38;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.4)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 4;
  rr(DW/2 - bw/2, by, bw, 46, 23);
  ctx.fillStyle = 'rgba(15, 20, 48, 0.92)';
  ctx.fill();
  ctx.strokeStyle = '#ffd34d';
  ctx.lineWidth = 2;
  ctx.stroke();
  text(bannerTxt, DW/2, by + 23, {size: 21, weight: 700, color: '#ffd34d'});
  ctx.restore();

  // Skip tutorial pill (positioned neatly on the right, below HUD)
  var skX = DW - 142, skY = BOARD_Y - 44, skW = 106, skH = 38;
  var pr = regButton({
    id: 'skip_tut',
    x: skX,
    y: skY,
    w: skW,
    h: skH,
    onClick: function() {
      data.tutorialDone = true;
      persist();
      G.tutorial = null;
      G.grid = emptyGrid();
      refillTray();
      fx.toast = { t: now, txt: 'Tutorial skipped!' };
    }
  });
  rr(skX, skY + (pr ? 2 : 0), skW, skH, 19);
  ctx.fillStyle = theme.dark ? '#eef0f6' : 'rgba(0,0,0,0.32)';
  ctx.fill();
  rr(skX, skY + (pr ? 2 : 0), skW, skH, 19);
  ctx.strokeStyle = theme.dark ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  text('SKIP ❯', skX + skW/2, skY + skH/2 + (pr ? 3 : 1), {size: 16, weight: 700, color: theme.dim});

  // Animated gliding hand
  if(!drag) {
    var loopDur = 1.6;
    var pTime = ((now - tut.t) % loopDur) / loopDur;
    var k = pTime < 0.2 ? 0 : pTime > 0.85 ? 1 : (pTime - 0.2) / 0.65;
    k = easeInOutQuad(k);

    var startX = DW/2;
    var startY = TRAY_Y - 20;
    var endX = tx + tw/2;
    var endY = ty + th/2;

    var curX = (1 - k) * startX + k * endX;
    var curY = (1 - k) * startY + k * endY - Math.sin(k * Math.PI) * 45;

    var alpha = pTime < 0.1 ? pTime / 0.1 : pTime > 0.88 ? 1 - (pTime - 0.88) / 0.12 : 1;
    ctx.save();
    ctx.globalAlpha = alpha;
    drawTutorialHand(curX, curY, (now * 2) % 1);
    ctx.restore();
  }
}

function startTutorial(){
  overlay=null;
  newGame('classic');
  G.tutorial={step:1,t:now};
  G.grid=emptyGrid();
  G.tray=[null,makePiece(FAMILIES[5].variants[0]),null];
}

// ---------- title & level select ----------
var LOGO=[['yellow',1,0],['yellow',2,0],['blue',0,1],['yellow',2,1],['blue',0,2],['tan:red',1,2],['green',3,2],['orange',0,3],['orange',1,3],['tan:blue',2,3],['green',3,3]];
function drawTitle(){
  // decorative floating blocks in background
  var t=theme;
  // title text
  var ty=140;
  text('BLOCK',DW/2,ty,{size:100,color:'#ffd23f',stroke:t.dark?'#3a3f66':'#1b2250',strokeW:15,shadow:'rgba(0,0,0,0.4)',shadowY:8});
  ctx.save();ctx.font='700 100px '+FONT;var g=ctx.createLinearGradient(0,ty-48,0,ty+48);g.addColorStop(0,'#fff0a8');g.addColorStop(0.5,'#ffcf3a');g.addColorStop(1,'#f59c1a');ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=g;ctx.fillText('BLOCK',DW/2,ty);ctx.restore();
  text('CRUSH',DW/2,ty+92,{size:100,color:'#fff',stroke:t.dark?'#3a3f66':'#1b2250',strokeW:15,shadow:'rgba(0,0,0,0.4)',shadowY:8});
  ctx.save();ctx.font='700 100px '+FONT;var g2=ctx.createLinearGradient(0,ty+44,0,ty+140);g2.addColorStop(0,'#ffffff');g2.addColorStop(1,'#bcd4ff');ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=g2;ctx.fillText('CRUSH',DW/2,ty+92);ctx.restore();
  text('P U Z Z L E',DW/2,ty+162,{size:28,weight:600,color:t.text,shadow:true});
  // logo cluster
  var cs=66,lx=DW/2-2*cs,ly=375+Math.sin(now*1.2)*6;
  ctx.save();ctx.shadowColor='rgba(0,0,0,0.35)';ctx.shadowBlur=30;ctx.shadowOffsetY=16;rr(lx-16,ly-16,4*cs+32,4*cs+32,22);ctx.fillStyle=t.board;ctx.fill();ctx.restore();
  for(var r=0;r<4;r++)for(var c=0;c<4;c++){rr(lx+c*cs+2,ly+r*cs+2,cs-4,cs-4,6);ctx.fillStyle=t.cell;ctx.fill();}
  LOGO.forEach(function(m,i){var parts=m[0].split(':');var bob=Math.sin(now*2+i*0.7)*2;var hex=parts[0]==='tan'?TAN:t.pal[parts[0]];drawBlock(lx+m[1]*cs+2,ly+m[2]*cs+2+bob,cs-4,hex,parts[1]||null);});
  // best
  var by=682;
  var tLabel='BEST  '+fmt(data.best);
  var tSz=28,tGap=12;
  var tVisualW=tSz*1.1;
  var tw=measure(tLabel,26,700);
  var tTotalW=tVisualW+tGap+tw;
  var pillW=Math.max(240,tTotalW+44);
  rr(DW/2-pillW/2,by,pillW,52,26);ctx.fillStyle=t.dark?'rgba(0,0,0,0.08)':'rgba(0,0,0,0.25)';ctx.fill();
  var tStartX=DW/2-tTotalW/2;
  icoTrophy(tStartX+tVisualW/2,by+26,tSz,'#ffc53d');
  text(tLabel,tStartX+tVisualW+tGap,by+27,{size:26,weight:700,align:'left',color:t.text});
  // buttons
  var run=data.run;
  button3d({id:'classic',x:DW/2-220,y:780,w:440,h:104,label:run?'CONTINUE':'CLASSIC',size:42,color:'gold',sub:run?'Classic  ·  '+fmt(run.score)+' pts':'Endless block puzzle',onClick:function(){if(!resumeRun())newGame('classic');}});
  if(run)button3d({id:'newclassic',x:DW/2-220,y:900,w:210,h:76,label:'NEW GAME',size:26,color:'blue',onClick:function(){data.run=null;persist();newGame('classic');}});
  button3d({id:'adventure',x:run?DW/2+10:DW/2-220,y:900,w:run?210:440,h:run?76:104,label:'ADVENTURE',size:run?26:42,color:'green',sub:run?null:('Level '+(data.adv+1)+'  ·  Collect the gems'),onClick:function(){screen='levels';levelsPage=Math.floor(data.adv/LEVELS_PER_PAGE);}});
  // bottom icon row
  var icons=[
    ['achv',function(x,y,s,c){icoTrophy(x,y,s*0.9,'#ffc53d');},function(){overlay='achv';}],
    ['theme2',function(x,y,s){icoPalette(x,y,s*0.95,theme.dark?'#2b3358':'#e9ecff');},function(){overlay='themes';}],
    ['set2',function(x,y,s,c){icoGear(x,y,s*0.95,c);},function(){overlay='pause';}]
  ];
  icons.forEach(function(ic,i){roundButton({id:ic[0],x:DW/2-130+i*100,y:1050,w:76,h:76,icon:ic[1],onClick:ic[2]});});
}
var levelsPage=0;
var LEVELS_PER_PAGE=40;

function drawToast(){
  if(!fx.toast)return;
  var tt=fx.toast;
  var k3=(now-tt.t)/2.0;
  if(k3>=1){fx.toast=null;return;}
  var a3=k3<0.15?k3/0.15:k3>0.8?1-(k3-0.8)/0.2:1;
  ctx.save();
  ctx.globalAlpha=a3;
  var w=measure(tt.txt,26,700)+64;
  var ty=156;
  ctx.shadowColor='rgba(0,0,0,0.4)';
  ctx.shadowBlur=16;
  ctx.shadowOffsetY=6;
  rr(DW/2-w/2,ty,w,52,26);
  ctx.fillStyle='rgba(15,20,44,0.94)';
  ctx.fill();
  ctx.strokeStyle='rgba(255,210,77,0.5)';
  ctx.lineWidth=2;
  ctx.stroke();
  text(tt.txt,DW/2,ty+27,{size:24,weight:700,color:'#ffd34d'});
  ctx.restore();
}

function drawLevels(){
  var t=theme;
  var maxUnlocked=data.adv+1;
  var activePage=Math.floor((maxUnlocked-1)/LEVELS_PER_PAGE);
  var maxNavPage=activePage+1;
  if(levelsPage>maxNavPage)levelsPage=maxNavPage;
  if(levelsPage<0)levelsPage=0;

  var isLockedChapter=(levelsPage>activePage);

  roundButton({id:'back',x:36,y:36,w:60,h:60,icon:function(x,y,s,c){icoBack(x,y,s*0.9,c);},onClick:function(){screen='title';}});
  text('ADVENTURE',DW/2,66,{size:44,weight:700,color:t.text,shadow:true});

  if(isLockedChapter){
    text('🔒 Chapter '+(levelsPage+1)+'  ·  Unlocks after Level '+(levelsPage*LEVELS_PER_PAGE),DW/2,106,{size:22,weight:700,color:'#ff9a52'});
  } else {
    var completedInChapter=Math.min(LEVELS_PER_PAGE, Math.max(0, data.adv - levelsPage*LEVELS_PER_PAGE));
    text('Chapter '+(levelsPage+1)+'  ·  '+completedInChapter+'/'+LEVELS_PER_PAGE+' Completed',DW/2,106,{size:22,weight:600,color:t.dim});
  }

  var startLv=levelsPage*LEVELS_PER_PAGE+1;
  var endLv=(levelsPage+1)*LEVELS_PER_PAGE;

  roundButton({
    id:'prev_page',
    x:DW/2-180,
    y:126,
    w:46,
    h:46,
    disabled:levelsPage<=0,
    icon:function(x,y,s,c){icoBack(x,y,s*0.8,c);},
    onClick:function(){if(levelsPage>0)levelsPage--;}
  });

  text('LEVELS  '+startLv+' – '+endLv,DW/2,149,{size:24,weight:700,color:isLockedChapter?'#ffaa66':'#ffd34d'});

  roundButton({
    id:'next_page',
    x:DW/2+134,
    y:126,
    w:46,
    h:46,
    icon:function(x,y,s,c){icoNext(x,y,s*0.8,c);},
    onClick:function(){
      if(levelsPage<maxNavPage){
        levelsPage++;
      } else {
        sfx.bad();
        vibrate(20);
        fx.toast={t:now,txt:'🔒 Complete Level '+(levelsPage*LEVELS_PER_PAGE)+' to unlock more!'};
      }
    }
  });

  var cols=5,tw=110,gap=16,gw=cols*tw+(cols-1)*gap,sx=DW/2-gw/2,sy=190;
  for(var i=0;i<LEVELS_PER_PAGE;i++){
    var lv=startLv+i,c=i%cols,r=Math.floor(i/cols),tileX=sx+c*(tw+gap),tileY=sy+r*(tw+gap);
    var done=lv<=data.adv,unlocked=lv<=data.adv+1;

    if(fx.shakeTile&&fx.shakeTile.id==='lv'+lv){
      var sk=Math.max(0,1-(now-fx.shakeTile.t)/0.3);
      if(sk>0)tileX+=Math.sin(now*60)*6*sk;
    }

    (function(lv,unlocked,done,tileX,tileY){
      var pr=regButton({
        id:'lv'+lv,
        x:tileX,
        y:tileY,
        w:tw,
        h:tw,
        onClick:function(){
          if(unlocked){
            newGame('adventure',lv);
          } else {
            sfx.bad();
            vibrate(20);
            fx.shakeTile={id:'lv'+lv,t:now};
            if(isLockedChapter){
              fx.toast={t:now,txt:'🔒 Complete Level '+(levelsPage*LEVELS_PER_PAGE)+' to unlock Chapter '+(levelsPage+1)+'!'};
            } else {
              fx.toast={t:now,txt:'🔒 Complete Level '+(data.adv+1)+' first to unlock!'};
            }
          }
        }
      });

      ctx.save();
      ctx.shadowColor='rgba(0,0,0,0.25)';
      ctx.shadowBlur=8;
      ctx.shadowOffsetY=4;
      rr(tileX,tileY+6,tw,tw-6,20);
      ctx.fillStyle=done?'#2f9430':unlocked?'#2a5cb8':shade(t.board,-0.3);
      ctx.fill();
      ctx.restore();

      rr(tileX,tileY+(pr?4:0),tw,tw-6,20);
      ctx.fillStyle=done?'#55cf52':unlocked?'#4b90f3':(isLockedChapter?shade(t.board,-0.15):t.board);
      ctx.fill();

      if(!unlocked){
        icoLock(tileX+tw/2,tileY+tw/2-4,40,isLockedChapter?'rgba(255,255,255,0.22)':'rgba(255,255,255,0.35)');
      } else {
        var fontSize=lv>=100?30:38;
        text(String(lv),tileX+tw/2,tileY+tw/2-(done?10:2)+(pr?4:0),{size:fontSize,weight:700,color:'#fff',shadow:'rgba(0,0,0,0.3)',shadowY:2});
        if(done)icoCheck(tileX+tw/2,tileY+tw/2+28,24,'#fff');
      }

      if(lv===data.adv+1&&unlocked){
        rr(tileX-4,tileY-4,tw+8,tw+8,24);
        ctx.strokeStyle=rgba('#ffd34d',0.6+0.4*Math.sin(now*5));
        ctx.lineWidth=4;
        ctx.stroke();
      }
    })(lv,unlocked,done,tileX,tileY);
  }
}

// ---------- main loop ----------
var last=0,fontsReady=false,bootT=performance.now();
function frame(ts){
  requestAnimationFrame(frame);
  dt=Math.min(0.05,(ts-last)/1000||0);last=ts;now=ts/1000;
  buttons=[];
  drawBackground();
  if(!fontsReady){text('Loading…',DW/2,DH/2,{size:40,color:theme.text});lastButtons=buttons;return;}
  if(screen==='title'){drawTitle();}
  else if(screen==='levels'){drawLevels();}
  else if(screen==='game'&&G){
    // update
    if(fx.pendingCheck&&now>=fx.pendingCheck&&fx.clearing.length===0){fx.pendingCheck=0;runEndChecks();}
    if(G.phase==='dying'){var prev=Math.floor(fx.grayT/0.09);fx.grayT+=dt;var cur=Math.floor(fx.grayT/0.09);if(cur!==prev&&cur<=GRID)sfx.grey();if(fx.grayT>0.09*GRID+0.5)finishGameOver();}
    if(fx.scoreShown<G.score){fx.scoreShown=Math.min(G.score,fx.scoreShown+Math.max(1,(G.score-fx.scoreShown)*dt*8+60*dt));}else fx.scoreShown=G.score;
    for(var i=fx.placing.length-1;i>=0;i--)if(now-fx.placing[i].t>0.2)fx.placing.splice(i,1);
    // draw
    drawHUD();drawBoard();drawControls();drawTray();drawParticles();drawFloats();drawDrag();drawLevelIntro();if(G.tutorial)drawTutorial();
  }
  if(overlay==='pause')drawPauseOverlay();
  else if(overlay==='themes')drawThemesOverlay();
  else if(overlay==='achv')drawAchievementsOverlay();
  else if(overlay==='gameover')drawGameOverOverlay();
  else if(overlay==='levelwin')drawLevelWinOverlay();
  else fx.winT=0;
  drawToast();
  lastButtons=buttons;
}
requestAnimationFrame(frame);
var fontPromise=(document.fonts&&document.fonts.load)?Promise.all([document.fonts.load('700 40px Fredoka'),document.fonts.load('600 40px Fredoka')]):Promise.resolve();
var fontTimeout=new Promise(function(res){setTimeout(res,2500);});
Promise.race([fontPromise.catch(function(){}),fontTimeout]).then(function(){fontsReady=true;spriteCache={};});
window.addEventListener('beforeunload',function(){if(G)saveRun();});
window.__BB={getG:function(){return G;},setG:function(v){G=v;},getOverlay:function(){return overlay;},setOverlay:function(o){overlay=o;},getScreen:function(){return screen;},setScreen:function(s){screen=s;},getData:function(){return data;},getTheme:function(){return theme;},newGame:newGame,setTheme:setTheme,placePiece:placePiece,startTutorial:startTutorial,getButtons:function(){return buttons;},rotatePiece:rotatePiece,pieceCanFit:pieceCanFit,endDrag:endDrag};

})();
