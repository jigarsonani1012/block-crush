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

// ---------- main loop ----------
var now=0,dt=0,last=0,fontsReady=false;
function frame(ts){
  requestAnimationFrame(frame);
  dt=Math.min(0.05,(ts-last)/1000||0);last=ts;now=ts/1000;
  ctx.setTransform(DPR*S,0,0,DPR*S,OX*DPR,OY*DPR);
  ctx.fillStyle='#16255c';ctx.fillRect(-OX/S,-OY/S,VW/S,VH/S);
}
requestAnimationFrame(frame);
var fontPromise=(document.fonts&&document.fonts.load)?Promise.all([document.fonts.load('700 40px Fredoka'),document.fonts.load('600 40px Fredoka')]):Promise.resolve();
var fontTimeout=new Promise(function(res){setTimeout(res,2500);});
Promise.race([fontPromise.catch(function(){}),fontTimeout]).then(function(){fontsReady=true;spriteCache={};});

})();