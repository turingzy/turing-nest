// 水墨梅花与竖排题诗
(function(){
'use strict';
var cv=document.getElementById('ink-plum-canvas'),C=null;
if(!cv)return;
var W=0,H=0,LB=0,dpr=1,seed=0,prog=0,t0=0,scene=null,raf=0;
var desktop=matchMedia('(min-width:961px)'),motion=matchMedia('(prefers-reduced-motion:reduce)');
var THEMES={
  dark:{ink:'#e6ebf2',mid:'#a6b4c8',pale:'rgba(166,180,200,.34)',bg:'#1a1a1a',stroke:'rgba(226,232,240,.85)',poem:'#d8e0ec',accent:'#cf7b76',seal:'#c75b56',wash:'rgba(185,202,221,.16)',blush:'rgba(207,123,118,.18)'},
  light:{ink:'#1f1c1a',mid:'#544e4a',pale:'rgba(84,78,74,.28)',bg:'#ffffff',stroke:'rgba(41,37,36,.82)',poem:'#292524',accent:'#a8423b',seal:'#b03a32',wash:'rgba(92,76,68,.11)',blush:'rgba(176,58,50,.13)'}
};
var ALPHAS=[.96,.82,.62,.46];

function rng(){seed=(seed*9301+49297)%233280;return seed/233280;}
function rr(a,b){return a+rng()*(b-a);}
function ease(t){return 1-Math.pow(1-t,3);}
function easeB(t){return 1+2.2*Math.pow(t-1,3)+1.2*Math.pow(t-1,2);}
function lp(a,b,t){return a+(b-a)*t;}
function clamp(v,lo,hi){return v<lo?lo:v>hi?hi:v;}
function dot(x,y,r){C.beginPath();C.arc(x,y,r,0,Math.PI*2);C.fill();}
function inBox(x,y,b,p){return x>=b.x1-p&&x<=b.x2+p&&y>=b.y1-p&&y<=b.y2+p;}

function bezPt(a,b,c,d,t){
  var m=1-t,m2=m*m,t2=t*t;
  return{x:m2*m*a.x+3*m2*t*b.x+3*m*t2*c.x+t2*t*d.x,y:m2*m*a.y+3*m2*t*b.y+3*m*t2*c.y+t2*t*d.y};
}

// 预烘焙变宽毛笔枝段（零每帧几何计算与对象分配）
function bakeBranch(p0,p1,p2,p3,w0,w1,d,ts,te,isFar){
  var n=d===0?12:d===1?8:5,pts=new Float32Array((n+1)*4),ph=rng()*6.28,marks=[];
  for(var i=0;i<=n;i++){
    var t=i/n,m=1-t,pt=bezPt(p0,p1,p2,p3,t);
    var dx=3*m*m*(p1.x-p0.x)+6*m*t*(p2.x-p1.x)+3*t*t*(p3.x-p2.x);
    var dy=3*m*m*(p1.y-p0.y)+6*m*t*(p2.y-p1.y)+3*t*t*(p3.y-p2.y);
    var dl=Math.hypot(dx,dy)||1,nx=-dy/dl,ny=dx/dl;
    var w=lp(w0,w1,t)*(d===0?1+.09*Math.sin(t*Math.PI*3.2+ph):1),hw=Math.max(.35,w*.5);
    var o=i*4;
    pts[o]=pt.x+nx*hw;pts[o+1]=pt.y+ny*hw;pts[o+2]=pt.x-nx*hw;pts[o+3]=pt.y-ny*hw;
  }
  if(!isFar&&w0>=1.6){
    for(var j=0,mc=d===0?11:6;j<mc;j++){
      var u=rr(.06,.92),a=bezPt(p0,p1,p2,p3,u),b=bezPt(p0,p1,p2,p3,Math.min(1,u+.045));
      var mx=a.x+rr(-w0*.22,w0*.22),my=a.y+rr(-w0*.15,w0*.15),s=rr(.55,.95);
      marks.push([u,mx,my,mx+(b.x-a.x)*s,my+(b.y-a.y)*s,rr(.45,.85)]);
    }
  }
  return{pts:pts,n:n,x0:p0.x,y0:p0.y,w0:w0,d:d,ts:ts,te:te,marks:marks};
}

function drawBranch(b,p,col,paper){
  if(p<b.ts)return;
  var u=p>=b.te?1:(p-b.ts)/(b.te-b.ts),eu=ease(u);
  var f=eu*b.n,k=Math.min(b.n-1,f|0),t=f-k,a=b.pts,o=k*4;
  var lx=lp(a[o],a[o+4],t),ly=lp(a[o+1],a[o+5],t),rx=lp(a[o+2],a[o+6],t),ry=lp(a[o+3],a[o+7],t);
  if(u<1){
    var cx=(lx+rx)*.5,cy=(ly+ry)*.5;
    lx=cx+(lx-cx)*.72;ly=cy+(ly-cy)*.72;rx=cx+(rx-cx)*.72;ry=cy+(ry-cy)*.72;
  }
  C.beginPath();C.moveTo(a[0],a[1]);
  for(var i=1;i<=k;i++)C.lineTo(a[i*4],a[i*4+1]);
  C.lineTo(lx,ly);C.lineTo(rx,ry);
  for(var j=k;j>=0;j--)C.lineTo(a[j*4+2],a[j*4+3]);
  C.closePath();C.fillStyle=col;C.fill();
  if(b.w0>=1.4)dot(b.x0,b.y0,b.w0*.46);
  if(b.marks.length){
    C.save();C.globalAlpha*=.46;C.strokeStyle=paper;C.lineCap='round';
    for(var m of b.marks){
      if(m[0]>eu)continue;
      C.lineWidth=m[5];C.beginPath();C.moveTo(m[1],m[2]);C.lineTo(m[3],m[4]);C.stroke();
    }
    C.restore();
  }
}

// 题诗与印章版式（传统自右向左竖排 + 留白避让盒）
function buildPoemLayout(mn,mx){
  var sp=mx-mn,narrow=sp<148,col1='宝剑锋从磨砺出',col2='梅花香自苦寒来';
  var size=narrow?clamp(sp*.165,13,16):clamp(sp*.072,17,22);
  var lineH=size*1.34,colGap=size*(narrow?1.45:1.62),stagger=lineH*(narrow?.75:1.25),sealSize=Math.round(size*.9);
  var leftX=narrow?(mn+mx-colGap)*.5:mn+Math.max(size*.95,sp*.12),rightX=leftX+colGap;
  var blockH=stagger+(col2.length-1)*lineH+lineH*1.3+sealSize;
  var topY=narrow?clamp(H*.075,26,76):clamp(H*.12,38,Math.max(38,H-blockH-120));
  var col2Y=topY+stagger,sealY=col2Y+(col2.length-1)*lineH+lineH*.92;
  return{
    narrow:narrow,size:size,lineH:lineH,sealSize:sealSize,sealX:leftX,sealY:sealY,
    box:{x1:leftX-size*.95,y1:topY-size*.9,x2:rightX+size*.95,y2:sealY+sealSize*.6+size*.9},
    columns:[{text:col1,x:rightX,y:topY},{text:col2,x:leftX,y:col2Y}]
  };
}

// 梅花构建（左下起势、斜逸避让题诗、远枝虚实、三五成簇）
function buildPlum(mn,mx,poem){
  seed=55667;
  var br=[],farBr=[],fl=[],dots=[],petals=[],sp=mx-mn,box=poem.box,narrow=poem.narrow;
  var px=mn+sp*(narrow?.34:.3),py=H+10,pw=clamp(sp*.032,4.4,6.8),pa=-Math.PI/2+(narrow?.16:.26);
  var topY=narrow?Math.min(H*.76,Math.max(box.y2+22,H*.46)):H*.11,segs=narrow?6:8,anchors=[];

  function addFlower(sx,sy,ang,len,tp,sz,bt){
    var fx=sx+Math.cos(ang)*len,fy=sy+Math.sin(ang)*len;
    if(fx<mn+6||fx>mx-6||inBox(fx,fy,box,12))return;
    fl.push({
      sx:sx,sy:sy,x:fx,y:fy,
      cx:(sx+fx)*.5+Math.cos(ang+.5)*2,cy:(sy+fy)*.5+Math.sin(ang+.5)*2,
      a:ang+rr(-.35,.35),r:sz,tp:tp,bt:bt,sd:rng()
    });
  }

  function addTwig(x,y,a,w,d,ts,isFar){
    if(d>(isFar?2:3)||w<(isFar?.5:.58))return;
    var len=(isFar?rr(46,84):rr(34,68))*Math.pow(isFar?.78:.8,d);
    var ew=Math.max(isFar?.45:.52,w*(isFar?.56:rr(.54,.7))),ba=a+rr(-.26,.26);
    var te=Math.min(isFar?.92:.94,ts+rr(.16,.24));
    var c1={x:x+Math.cos(a)*len*.42,y:y+Math.sin(a)*len*.42};
    var c2={x:x+Math.cos(ba)*len*.8,y:y+Math.sin(ba)*len*.8};
    var ep={x:clamp(x+Math.cos(ba)*len,mn+8,mx-8),y:clamp(y+Math.sin(ba)*len,18,H-18)};
    if(inBox(ep.x,ep.y,box,isFar?8:6)){
      if(isFar||d>1)return;
      ep.x=Math.min(mx-8,Math.max(ep.x,box.x2+14));
      if(inBox(ep.x,ep.y,box,6))return;
    }
    var target=isFar?farBr:br;
    target.push(bakeBranch({x:x,y:y},c1,c2,ep,w,ew,isFar?d+1:d,ts,te,isFar));

    if(!isFar){
      for(var i=0,n=d>=1&&rng()<.68?2:1;i<n;i++){
        var fr=rr(.26,.92),fp=bezPt({x:x,y:y},c1,c2,ep,fr);
        if(fp.x<mn+8||fp.x>mx-8||inBox(fp.x,fp.y,box,12))continue;
        var pa2=ba+(i%2?1:-1)*(Math.PI/2+rr(-.24,.24)),ft=Math.min(.95,ts+(te-ts)*fr+rr(.04,.11));
        var r=rng(),tp=r<.28?'bud':r<.58?'semi':'full';
        addFlower(fp.x,fp.y,pa2,rr(5,9.5),tp,tp==='bud'?rr(4.4,6.6):tp==='semi'?rr(8.8,12.2):rr(11.5,15.8),ft);
        if(tp!=='bud'&&rng()<.45){
          var btp=rng()<.68?'bud':'semi';
          addFlower(fp.x,fp.y,pa2+rr(-.85,.85),rr(7,12),btp,btp==='bud'?rr(3.8,5.6):rr(7.2,9.4),Math.min(.97,ft+.04));
        }
      }
    }
    if(d<(isFar?2:3)){
      var ns=ts+(te-ts)*(isFar?.6:.64);
      addTwig(ep.x,ep.y,ba+rr(isFar?.32:.4,isFar?.62:.72),ew,d+1,ns,isFar);
      if(!isFar&&rng()<.62)addTwig(ep.x,ep.y,ba-rr(.4,.72),ew,d+1,ns+.03,false);
    }
  }

  for(var i=0;i<segs;i++){
    var sl=((H-topY)/segs)*rr(.94,1.1),ew=Math.max(1.5,pw*rr(.81,.88)),bend=(i%2?1:-1)*rr(.18,.32);
    pa+=bend;
    if(!narrow&&py<box.y2+70&&px<box.x2+26)pa=clamp(pa,-Math.PI/2+.15,-Math.PI/2+.52);
    if(px>mx-30)pa-=.38;if(px<mn+26)pa+=.38;
    var p0={x:px,y:py},c1={x:px+Math.cos(pa-bend*.45)*sl*.48,y:py+Math.sin(pa-bend*.45)*sl*.48};
    var c2={x:px+Math.cos(pa)*sl*.82,y:py+Math.sin(pa)*sl*.82};
    var ex=clamp(px+Math.cos(pa)*sl,mn+10,mx-10),ey=py+Math.sin(pa)*sl;
    if(!narrow&&inBox(ex,ey,box,12)){ex=Math.min(mx-12,box.x2+24);c2.x=Math.max(c2.x,box.x2+14);}
    var ep={x:ex,y:ey},t0_=i/segs*.54,t1_=(i+1)/segs*.54;
    br.push(bakeBranch(p0,c1,c2,ep,pw,ew,0,t0_,t1_,false));
    anchors.push(ep);

    if(i>=1&&i<segs-1){
      for(var d=0,dc=Math.floor(rr(2,5));d<dc;d++){
        var du=rr(.15,.85),dp=bezPt(p0,c1,c2,ep,du);
        dots.push({x:dp.x+rr(-pw*.75,pw*.75),y:dp.y+rr(-4,4),rx:rr(1.1,2.2),ry:rr(.7,1.4),a:rr(-.7,.7),t:t0_+(t1_-t0_)*du+.03});
      }
    }
    if(i>=1){
      var side=(!narrow&&py<box.y2+45)?1:(i%2?1:-1),lr=rr(.32,.84),ls=bezPt(p0,c1,c2,ep,lr);
      addTwig(ls.x,ls.y,pa+side*rr(.62,1.15),pw*.58,1,t0_+(t1_-t0_)*lr,false);
      if(!narrow&&i===2&&Math.abs(ls.y-Math.max(box.y2+26,ls.y))<H*.28){
        addTwig(ls.x,ls.y,-Math.PI+rr(.18,.42),pw*.46,1,t0_+.16,false);
      }
    }
    px=ep.x;py=ep.y;pw=ew;
  }
  addTwig(px,py,pa-.26,pw*.9,1,.54,false);
  addTwig(px,py,pa+.32,pw*.85,1,.58,false);
  if(!narrow&&anchors.length>=5){
    addTwig(anchors[2].x-6,anchors[2].y+12,-Math.PI/2+.55,2.2,1,.26,true);
    addTwig(anchors[4].x+4,anchors[4].y+8,-Math.PI/2-.22,1.8,1,.44,true);
  }
  for(var k=0,pc=narrow?2:3;k<pc;k++){
    var fx=rr(mn+sp*.14,mx-sp*.14),fy=rr(Math.max(box.y2+25,H*.36),H*.86);
    if(inBox(fx,fy,box,12))fy=Math.min(H*.88,box.y2+45+k*36);
    petals.push({x:fx,y:fy,rx:rr(3.2,4.8),ry:rr(4.8,6.8),a:rr(0,Math.PI*2),t:rr(.72,.92),blush:rng()>.55});
  }
  return{br:br,farBr:farBr,fl:fl,dots:dots,petals:petals};
}

function petal(cx,cy,rx,ry,pl,useBlush){
  C.save();C.fillStyle=pl.bg;C.beginPath();C.moveTo(cx,cy+ry*.56);
  C.bezierCurveTo(cx-rx*1.08,cy+ry*.22,cx-rx*1.08,cy-ry*.64,cx-rx*.18,cy-ry*.88);
  C.bezierCurveTo(cx-rx*.06,cy-ry*.82,cx+rx*.06,cy-ry*.82,cx+rx*.18,cy-ry*.88);
  C.bezierCurveTo(cx+rx*1.08,cy-ry*.64,cx+rx*1.08,cy+ry*.22,cx,cy+ry*.56);
  C.fill();
  C.save();C.clip();C.fillStyle=useBlush?pl.blush:pl.wash;
  C.beginPath();C.ellipse(cx+rx*.12,cy+ry*.34,rx*.9,ry*.62,-.2,0,Math.PI*2);C.fill();C.restore();
  C.strokeStyle=pl.stroke;C.lineWidth=.72;C.stroke();C.restore();
}

function renderPlum(s,p,pl){
  C.save();C.globalAlpha=.42;
  for(var fb of s.farBr)drawBranch(fb,p,pl.pale,pl.bg);
  C.restore();
  for(var b of s.br){
    C.save();C.globalAlpha=ALPHAS[b.d]||.46;
    drawBranch(b,p,b.d===0?pl.ink:pl.mid,pl.bg);C.restore();
  }
  C.fillStyle=pl.ink;
  for(var d of s.dots){
    if(p<d.t)continue;
    C.save();C.globalAlpha=.88;C.translate(d.x,d.y);C.rotate(d.a);
    C.beginPath();C.ellipse(0,0,d.rx,d.ry,0,0,Math.PI*2);C.fill();C.restore();
  }
  for(var f of s.fl){
    if(p<f.bt)continue;
    var sc=easeB(Math.min(1,(p-f.bt)/.12));if(sc<=0)continue;
    C.save();C.strokeStyle=pl.ink;C.globalAlpha=.85;C.lineWidth=.8;
    C.beginPath();C.moveTo(f.sx,f.sy);C.quadraticCurveTo(f.cx,f.cy,f.x,f.y);C.stroke();C.restore();

    C.save();C.translate(f.x,f.y);C.rotate(f.a);C.scale(sc,sc);
    var r=f.r,useBlush=f.sd>.68,core=useBlush?pl.accent:pl.ink;
    C.globalAlpha=f.tp==='bud'?.88:1;
    if(f.tp==='bud'){
      C.fillStyle=pl.ink;
      for(var e=-1;e<=1;e++){C.save();C.rotate(e*.52);C.beginPath();C.ellipse(0,r*.36,r*.19,r*.35,0,0,Math.PI*2);C.fill();C.restore();}
      C.fillStyle=pl.bg;dot(0,-r*.14,r*.5);
      C.fillStyle=useBlush?pl.blush:pl.wash;dot(r*.06,-r*.06,r*.36);
      C.strokeStyle=pl.stroke;C.lineWidth=.72;C.stroke();
    }else if(f.tp==='semi'){
      C.fillStyle=pl.ink;dot(-r*.26,r*.28,r*.17);dot(r*.26,r*.28,r*.17);
      for(var i=-1;i<=1;i++){C.save();C.rotate(i*.44);petal(0,-r*.4,r*(.46+.06*Math.sin(f.sd*9+i)),r*.68,pl,useBlush);C.restore();}
      C.strokeStyle=pl.ink;C.lineWidth=.65;C.fillStyle=core;
      for(var j=-2;j<=2;j++){
        var sx=Math.sin(j*.19)*r*.45,sy=-Math.cos(j*.19)*r*.45;
        C.beginPath();C.moveTo(0,0);C.lineTo(sx,sy);C.stroke();dot(sx,sy,1.05);
      }
    }else{
      C.fillStyle=pl.ink;
      for(var e=0;e<5;e++){var ea=e*Math.PI*2/5+Math.PI/5;dot(Math.cos(ea)*r*.38,Math.sin(ea)*r*.38,r*.14);}
      for(var i=0;i<5;i++){C.save();C.rotate(i*Math.PI*2/5);petal(0,-r*.45,r*(.46+.06*Math.sin(f.sd*9+i)),r*(.6+.05*Math.cos(i+f.sd*7)),pl,useBlush);C.restore();}
      C.strokeStyle=pl.ink;C.lineWidth=.64;
      for(var k=0;k<11;k++){
        var sa=k*Math.PI*2/11+f.sd*3.2,sl=r*(.27+(k%3)*.075),sx=Math.cos(sa)*sl,sy=Math.sin(sa)*sl;
        C.beginPath();C.moveTo(0,0);C.lineTo(sx,sy);C.stroke();
        C.fillStyle=k%3===0?core:pl.ink;dot(sx,sy,1.02);
      }
      C.fillStyle=core;dot(0,0,r*.13);
    }
    C.restore();
  }
  for(var pt of s.petals){
    if(p<pt.t)continue;
    var a=Math.min(1,(p-pt.t)/.12);
    C.save();C.globalAlpha=.42*a;C.translate(pt.x,pt.y-(1-a)*6);C.rotate(pt.a);
    petal(0,0,pt.rx,pt.ry,pl,pt.blush);C.restore();
  }
}

function renderPoem(poem,pl,p){
  var size=poem.size,lineH=poem.lineH;
  C.save();C.fillStyle=pl.poem;C.textAlign='center';C.textBaseline='middle';
  C.font='500 '+size+'px "Kaiti SC","STKaiti","KaiTi","BiauKai","STSong",serif';
  for(var c=0;c<2;c++){
    var col=poem.columns[c];
    for(var i=0;i<col.text.length;i++){
      var tk=.22+((c?poem.columns[0].text.length:0)+i)*.044+(c?.07:0);
      if(p<tk)continue;
      var ea=ease(Math.min(1,(p-tk)/.045));
      C.save();C.globalAlpha=.86*ea;
      C.translate(col.x+(i%2?1:-1)*size*.018,col.y+i*lineH-(1-ea)*4);
      C.rotate(((i+c)%3-1)*.016);C.fillText(col.text[i],0,0);C.restore();
    }
  }
  C.restore();
  if(p<.92)return;
  var eu=ease(Math.min(1,(p-.92)/.12)),s=poem.sealSize,hs=s*.5,sc=1+(1-eu)*.16;
  C.save();C.translate(poem.sealX,poem.sealY);C.scale(sc,sc);
  C.globalAlpha=.84*eu;C.fillStyle=pl.seal;C.beginPath();
  if(C.roundRect)C.roundRect(-hs,-hs,s,s,Math.max(2,s*.14));else C.rect(-hs,-hs,s,s);
  C.fill();
  C.strokeStyle=pl.bg;C.lineWidth=.8;C.globalAlpha=.55*eu;C.strokeRect(-hs+1.8,-hs+1.8,s-3.6,s-3.6);
  C.globalAlpha=.94*eu;C.fillStyle=pl.bg;C.textAlign='center';C.textBaseline='middle';
  C.font='600 '+Math.round(s*.64)+'px "Kaiti SC","STKaiti","KaiTi","STSong",serif';
  C.fillText('梅',0,.5);C.restore();
}

function measure(){
  var el=document.querySelector('article.posts')||document.querySelector('article');
  LB=Math.max(0,(el?el.getBoundingClientRect().left:(W-800)/2)-20);
}

function build(){
  scene={};
  if(LB<70)return;
  var maxW=Math.min(LB-16,360),mn=Math.max(12,Math.floor((LB-maxW)*.45)),mx=Math.min(LB-8,mn+maxW);
  scene.poem=buildPoemLayout(mn,mx);
  scene.plum=buildPlum(mn,mx,scene.poem);
}

function draw(p){
  if(!C||!scene)return;
  var pl=THEMES[document.documentElement.getAttribute('data-theme')==='dark'?'dark':'light'];
  C.clearRect(0,0,LB,H);
  C.save();C.beginPath();if(LB>0)C.rect(0,0,LB,H);C.clip();
  renderPlum(scene.plum,p,pl);
  renderPoem(scene.poem,pl,p);
  C.restore();
}

function step(ts){
  if(!t0)t0=ts;
  prog=Math.min(1.08,(ts-t0)/3400*1.08);draw(prog);
  raf=prog<1.08?requestAnimationFrame(step):0;
}
function stop(){cancelAnimationFrame(raf);raf=0;}
function finish(){stop();prog=1.08;draw(prog);}
function resize(){
  stop();W=innerWidth;H=innerHeight;measure();
  if(!desktop.matches||LB<70){scene=null;cv.width=1;cv.height=1;cv.style.width='0px';return;}
  C=C||cv.getContext('2d');if(!C)return;
  dpr=Math.min(devicePixelRatio||1,2);
  cv.width=Math.ceil(LB*dpr);cv.height=Math.ceil(H*dpr);
  cv.style.width=LB+'px';cv.style.height=H+'px';
  C.setTransform(dpr,0,0,dpr,0,0);build();prog=1.08;draw(prog);
}
function start(){
  stop();if(!desktop.matches||!C||!scene)return;
  if(motion.matches||document.hidden){finish();return;}
  t0=0;prog=0;draw(0);raf=requestAnimationFrame(step);
}
new MutationObserver(function(){draw(prog);}).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
var rt;addEventListener('resize',function(){clearTimeout(rt);rt=setTimeout(resize,120);});
document.addEventListener('visibilitychange',function(){if(document.hidden)finish();});
motion.addEventListener('change',function(){if(motion.matches)finish();});
window.restartGentlemen=start;
document.addEventListener('DOMContentLoaded',function(){resize();start();});
})();

// 文章热力图
(function() {
    var blogPages = JSON.parse(document.getElementById('heatmap-data').textContent);

    // 按日期索引，避免每个格子都 filter 整个列表
    var pagesByDate = {};
    for (var i = 0; i < blogPages.length; i++) {
        var p = blogPages[i];
        if (!pagesByDate[p.date]) pagesByDate[p.date] = [];
        pagesByDate[p.date].push(p);
    }

    var numMonths = window.innerWidth < 768 ? 6 : 12;
    var monthNames = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    var today = new Date();

    // 生成月份标签
    var monthDiv = document.getElementById('heatmap-months');
    var startMonthIndex = (today.getMonth() - (numMonths - 1) + 12) % 12;
    for (var m = 0; m < numMonths; m++) {
        var span = document.createElement('span');
        span.textContent = monthNames[(startMonthIndex + m) % 12];
        monthDiv.appendChild(span);
    }

    // 计算起始日期（numMonths 个月前的月初，对齐到周一）
    function getStartDate() {
        var d = new Date(today.getFullYear(), today.getMonth() - numMonths + 1, 1);
        while (d.getDay() !== 1) d.setDate(d.getDate() + 1);
        return d;
    }

    function pad(n) { return n < 10 ? '0' + n : '' + n; }

    function toDateKey(d) {
        return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
    }

    function formatDateDisplay(d) {
        return monthNames[d.getMonth()] + ' ' + d.getDate() + ', ' + d.getFullYear();
    }

    // 按篇数决定颜色等级
    function getLevel(postCount) {
        if (postCount === 0) return 0;
        if (postCount === 1) return 1;
        if (postCount === 2) return 2;
        if (postCount === 3) return 3;
        return 4;
    }

    // 单例 tooltip
    var tooltip = document.getElementById('heatmap-tooltip');

    function showTooltip(ev, dateStr, articles) {
        var html = '<span class="heatmap_tooltip_date">' + dateStr + '</span>';
        if (articles && articles.length > 0) {
            var titles = [];
            for (var i = 0; i < articles.length; i++) {
                titles.push(articles[i].title);
            }
            html += '<span class="heatmap_tooltip_title">' + titles.join(', ') + '</span>';
        }
        tooltip.innerHTML = html;
        tooltip.classList.add('is-visible');
        positionTooltip(ev);
    }

    var supportsAnchor = (window.CSS && CSS.supports && CSS.supports('anchor-name', '--test'));
    function positionTooltip(ev) {
        if (supportsAnchor) {
            tooltip.style.left = '';
            tooltip.style.top = '';
            return;
        }
        var rect = ev.target.getBoundingClientRect();
        var tw = tooltip.offsetWidth;
        var th = tooltip.offsetHeight;
        var left = rect.left + rect.width / 2 - tw / 2;
        var top = rect.top - th - 6;
        // 防止超出左右边界
        if (left < 4) left = 4;
        if (left + tw > window.innerWidth - 4) left = window.innerWidth - 4 - tw;
        // 如果上方放不下，放到下方
        if (top < 4) top = rect.bottom + 6;
        tooltip.style.left = left + 'px';
        tooltip.style.top = top + 'px';
    }

    function hideTooltip() {
        tooltip.classList.remove('is-visible');
    }

    // 构建热力图
    var container = document.getElementById('heatmap');
    var startDate = getStartDate();
    var endDate = new Date();
    var cur = new Date(startDate);
    var dayIndex = 0;
    var week = null;

    while (cur <= endDate) {
        if (dayIndex % 7 === 0) {
            week = document.createElement('div');
            week.className = 'heatmap_week';
            container.appendChild(week);
        }

        var key = toDateKey(cur);
        var articles = pagesByDate[key] || null;
        var postCount = articles ? articles.length : 0;
        var level = getLevel(postCount);

        var day = document.createElement('div');
        day.className = 'heatmap_day heatmap_day_level_' + level;

        // 用闭包保存数据供事件使用
        (function(dateDisplay, arts) {
            day.addEventListener('mouseenter', function(e) { showTooltip(e, dateDisplay, arts); });
            day.addEventListener('mouseleave', hideTooltip);
        })(formatDateDisplay(cur), articles);

        week.appendChild(day);

        dayIndex++;
        cur.setDate(cur.getDate() + 1);
    }
})();
