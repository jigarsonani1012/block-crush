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