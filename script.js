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

var screen='title',overlay=null,now=0,dt=0;
var G={grid:emptyGrid(),tray:[null,null,null],saved:null};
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

// ---------- overlays ----------
function dim(a){ctx.setTransform(DPR,0,0,DPR,0,0);ctx.fillStyle='rgba(8,10,28,'+(a||0.6)+')';ctx.fillRect(0,0,VW,VH);ctx.setTransform(DPR*S,0,0,DPR*S,OX*DPR,OY*DPR);}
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

// ---------- main loop ----------
var last=0,fontsReady=false;
function frame(ts){
  requestAnimationFrame(frame);
  dt=Math.min(0.05,(ts-last)/1000||0);last=ts;now=ts/1000;
  buttons=[];
  drawBackground();
  if(!fontsReady){text('Loading…',DW/2,DH/2,{size:40,color:theme.text});lastButtons=buttons;return;}
  if(overlay==='themes')drawThemesOverlay();
  lastButtons=buttons;
}
requestAnimationFrame(frame);
var fontPromise=(document.fonts&&document.fonts.load)?Promise.all([document.fonts.load('700 40px Fredoka'),document.fonts.load('600 40px Fredoka')]):Promise.resolve();
var fontTimeout=new Promise(function(res){setTimeout(res,2500);});
Promise.race([fontPromise.catch(function(){}),fontTimeout]).then(function(){fontsReady=true;spriteCache={};});

})();