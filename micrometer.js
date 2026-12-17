"use strict";
let manualPos=null;
function resetMicrometer(){manualPos=null;}

const MIC_CENTER_MM=24.0335;
const MIC_R50_MM=5.1415; // (29.175 - 18.892) / 2
const MIC_K_FACTOR=(MIC_R50_MM*MIC_R50_MM)/50; // 0.52870045 mm^2
const MIC_POS_R50=29.175;
const MIC_POS_R55=Number((MIC_CENTER_MM+Math.sqrt(55*MIC_K_FACTOR)).toFixed(3)); // 29.426
const MIC_POS_L50=18.892;

function signedRingOrder(mm){
  const dx=mm-MIC_CENTER_MM;
  return Math.sign(dx)*(dx*dx)/MIC_K_FACTOR;
}

let panoramaCache=null;
function getPanoramaLayer(w,h){
  if(panoramaCache&&panoramaCache.width===w&&panoramaCache.height===h)return panoramaCache;
  const off=document.createElement("canvas");
  off.width=w;off.height=h;
  const og=off.getContext("2d");
  const img=og.createImageData(w,h),data=img.data;
  const cx=w/2,cy=h/2,pxPerMm=47;
  for(let py=0;py<h;py++){
    const dyMm=(py-cy)/pxPerMm;
    for(let px=0;px<w;px++){
      const dxMm=(px-cx)/pxPerMm;
      const kLocal=(dxMm*dxMm+dyMm*dyMm)/MIC_K_FACTOR;
      const inten=Math.pow(Math.sin(Math.PI*kLocal),2);
      const distNorm=Math.hypot((px-cx)/(w*0.55),(py-cy)/(h*0.75));
      const vig=Math.max(0.32,1-0.42*distNorm*distNorm);
      const v=inten*vig;
      const idx=(py*w+px)*4;
      data[idx]=Math.round(45+205*v);
      data[idx+1]=Math.round(20+125*v);
      data[idx+2]=Math.round(5+22*v);
      data[idx+3]=255;
    }
  }
  og.putImageData(img,0,0);
  panoramaCache=off;
  return off;
}

function drawArrowH(g,x1,x2,y,color,width=2.2){
  g.save();
  g.strokeStyle=color;g.fillStyle=color;g.lineWidth=width;
  g.beginPath();g.moveTo(x1,y);g.lineTo(x2,y);g.stroke();
  const dir=x2>=x1?1:-1;
  g.beginPath();
  g.moveTo(x2,y);
  g.lineTo(x2-dir*8,y-4.5);
  g.lineTo(x2-dir*8,y+4.5);
  g.closePath();
  g.fill();
  g.restore();
}

function drawPillText(g,text,x,y,bg,fg,size=12){
  g.save();
  g.font=size+"px system-ui,'Microsoft YaHei',sans-serif";
  const tw=g.measureText(text).width;
  g.fillStyle=bg;
  g.fillRect(x-5,y-size-1,tw+10,size+6);
  g.fillStyle=fg;
  g.fillText(text,x,y);
  g.restore();
}

function drawMicrometer(g,automaticPos,animProgress=0){
  const pos=manualPos??automaticPos;
  const sOrder=signedRingOrder(pos);
  const absOrder=Math.abs(sOrder);

  // 1. Left Panel: High-magnification eyepiece view (cx=124, cy=132, rView=76)
  const cx=124,cy=132,rView=76;
  const pxPerMmEye=115;
  label("高倍显微镜视场",56,30,"#d7ece2",15);
  const eyeImg=g.createImageData(rView*2,rView*2);
  const ed=eyeImg.data;
  for(let py=0;py<rView*2;py++){
    const dyPx=py-rView;
    const dyMm=dyPx/pxPerMmEye;
    for(let px=0;px<rView*2;px++){
      const dxPx=px-rView;
      const dist=Math.hypot(dxPx,dyPx);
      const idx=(py*rView*2+px)*4;
      if(dist>rView){ed[idx+3]=0;continue;}
      const xMm=pos+dxPx/pxPerMmEye;
      const dxMm=xMm-MIC_CENTER_MM;
      const kLocal=(dxMm*dxMm+dyMm*dyMm)/MIC_K_FACTOR;
      const inten=Math.pow(Math.sin(Math.PI*kLocal),2);
      const vig=Math.max(0.32,1-0.45*Math.pow(dist/rView,2));
      const v=inten*vig;
      ed[idx]=Math.round(32+218*v);
      ed[idx+1]=Math.round(14+138*v);
      ed[idx+2]=Math.round(4+20*v);
      ed[idx+3]=255;
    }
  }
  g.putImageData(eyeImg,cx-rView,cy-rView);
  // Crisp crosshair in eyepiece
  line(cx,cy-rView,cx,cy+rView,"rgba(255,255,255,0.4)",2.2);
  line(cx-rView,cy,cx+rView,cy,"rgba(255,255,255,0.4)",2.2);
  line(cx,cy-rView,cx,cy+rView,"#121614",1.1);
  line(cx-rView,cy,cx+rView,cy,"#121614",1.1);
  g.beginPath();g.arc(cx,cy,rView,0,2*Math.PI);g.strokeStyle="#8fb6a9";g.lineWidth=2;g.stroke();

  // Ring status & active direction badge under eyepiece
  let ringStatus;
  if(absOrder<0.6)ringStatus="当前对准：0 环中心暗斑";
  else if(Math.abs(pos-MIC_POS_R55)<0.015)ringStatus="当前对准：右 55 环（过冲）";
  else if(Math.abs(pos-MIC_POS_R50)<0.015)ringStatus="当前对准：右 50 环暗纹";
  else if(Math.abs(pos-MIC_POS_L50)<0.015)ringStatus="当前对准：左 50 环暗纹";
  else ringStatus=`当前位置：${sOrder>0?"右":"左"} ${absOrder.toFixed(1)} 环`;
  label(ringStatus,28,236,"#cced99",15);

  let dirBadge="手动模式 · 可拖动视场或滑块";
  let dirColor="#ffd98a";
  if(manualPos===null){
    if(animProgress<=0.5){dirBadge="起点：先从 0 环中心出发";dirColor="#d7ece2";}
    else if(animProgress<=25){dirBadge="① 向右移至右 55 环位置 →";dirColor="#ff9f76";}
    else if(animProgress<=42){dirBadge="② ← 返回右 50 环开始测量";dirColor="#ffdc79";}
    else if(animProgress<99.5){dirBadge="③ ← 单向向左（中途禁回移）";dirColor="#89e5a1";}
    else{dirBadge="测量完成：已测至左 50 环";dirColor="#89e5a1";}
  }
  label(dirBadge,28,262,dirColor,14);
  label("分度值 0.01 mm（估读 0.001 mm）",28,288,"#9ec0b4",13);

  // 2. Top-Right Panel: Full Newton's Rings Scanning Panorama (PPT Slide 17-18)
  label("牛顿环扫描路线图（防空程差 · 单向测量流程）",250,24,"#d7ece2",14);
  const px0=250,py0=32,pw=614,ph=132;
  const panCx=px0+pw/2,panCy=py0+ph/2,pxPerMmPan=47;
  g.save();
  g.beginPath();g.rect(px0,py0,pw,ph);g.clip();
  g.drawImage(getPanoramaLayer(pw,ph),px0,py0);

  const mapX=mm=>panCx+(mm-MIC_CENTER_MM)*pxPerMmPan;
  const xL50=mapX(MIC_POS_L50),x0=mapX(MIC_CENTER_MM),xR50=mapX(MIC_POS_R50),xR55=mapX(MIC_POS_R55);

  // Reference vertical markers at L50, 0, R50, R55
  g.setLineDash([4,3]);
  for(const [rx,lbl,ly] of [[xL50,"左50环",py0+22],[x0,"0环",py0+22],[xR50,"右50环",py0+22],[xR55,"右55环",py0+110]]){
    line(rx,py0,rx,py0+ph,"rgba(255,255,255,0.45)",1);
    drawPillText(g,lbl,rx-16,ly,"rgba(15,32,35,0.78)","#eef8f1",11);
  }
  g.setLineDash([]);

  // Trajectory arrows matching PPT Slide 17-18
  const p1Active=manualPos===null&&animProgress>0.5&&animProgress<=25;
  const p2Active=manualPos===null&&animProgress>25&&animProgress<=42;
  const p3Active=manualPos===null&&animProgress>42;

  // ① Move right to R55
  drawArrowH(g,x0,xR55,py0+42,p1Active?"#ffeb66":"rgba(255,104,88,0.88)",p1Active?3:2);
  drawPillText(g,"① 移到右55环位置",x0+24,py0+38,"rgba(16,33,36,0.82)",p1Active?"#ffeb66":"#ffd2cc",12);

  // ② Return to R50
  drawArrowH(g,xR55+2,xR50-2,py0+66,p2Active?"#ffeb66":"rgba(255,196,92,0.92)",p2Active?3.2:2.2);
  drawPillText(g,"② 返回到右50环开始测量",xR50-166,py0+62,"rgba(16,33,36,0.82)",p2Active?"#ffeb66":"#ffe6a6",12);

  // ③ Continuous leftward scan from R50 through center to L50
  const scanTip=p3Active?Math.max(xL50,Math.min(xR50,mapX(pos))):xL50;
  drawArrowH(g,xR50,xL50,py0+114,"rgba(137,229,161,0.45)",2);
  if(p3Active&&xR50-scanTip>3)drawArrowH(g,xR50,scanTip,py0+114,"#92ffad",3.2);
  else if(!p3Active)drawArrowH(g,xR50,xL50,py0+114,"#89e5a1",2.2);
  drawPillText(g,"③ 通过中心继续向左测量，一直测到左50环（中途不能回移）",xL50+26,py0+106,"rgba(16,33,36,0.85)",p3Active?"#92ffad":"#d9f7df",12);

  // Moving panoramic crosshair
  const crossX=Math.max(px0+4,Math.min(px0+pw-4,mapX(pos)));
  line(px0,panCy,px0+pw,panCy,"rgba(255,255,255,0.48)",2.2);
  line(px0,panCy,px0+pw,panCy,"#111514",1.1);
  line(crossX,py0,crossX,py0+ph,"rgba(255,255,255,0.58)",2.6);
  line(crossX,py0,crossX,py0+ph,"#111514",1.4);
  g.beginPath();g.arc(crossX,panCy,4.5,0,2*Math.PI);
  g.fillStyle="#cced99";g.fill();g.strokeStyle="#111514";g.lineWidth=1.2;g.stroke();

  g.restore();
  g.strokeStyle="#6c9489";g.lineWidth=1.5;g.strokeRect(px0,py0,pw,ph);

  // 3. Bottom-Right Panel: Main Scale (15-35 mm) + Drum (0-100) + Readout
  const sx=254,sy=186,sw=360,sh=36;
  g.fillStyle="#d9d6c5";g.fillRect(sx,sy,sw,sh);
  g.strokeStyle="#4b645c";g.lineWidth=1.5;g.strokeRect(sx,sy,sw,sh);
  const mmStart=15,mmEnd=35,pxPerScaleMm=sw/(mmEnd-mmStart);
  for(let mm=mmStart;mm<=mmEnd;mm++){
    const tx=sx+(mm-mmStart)*pxPerScaleMm;
    const h=mm%10===0?18:mm%5===0?13:8;
    line(tx,sy+sh-h,tx,sy+sh,"#243934",mm%5===0?1.6:1.1);
    if(mm%5===0){
      g.save();g.textAlign="center";label(String(mm),tx,sy+15,"#20342f",12);g.restore();
    }
  }
  const clamped=Math.max(mmStart,Math.min(mmEnd,pos));
  const pxIndex=sx+(clamped-mmStart)*pxPerScaleMm;
  line(pxIndex,sy-7,pxIndex,sy+sh+5,"#c83e37",2.4);
  g.beginPath();g.moveTo(pxIndex-5,sy-7);g.lineTo(pxIndex+5,sy-7);g.lineTo(pxIndex,sy-1);g.closePath();
  g.fillStyle="#c83e37";g.fill();

  // Drum strip
  const drumX=254,drumY=236,drumW=210,drumH=76;
  g.fillStyle="#193b40";g.fillRect(drumX,drumY,drumW,drumH);
  g.strokeStyle="#6a9288";g.strokeRect(drumX,drumY,drumW,drumH);
  const stripX=drumX+56,stripW=136,centerY=drumY+drumH/2;
  g.fillStyle="#e2dfd0";g.fillRect(stripX,drumY+4,stripW,drumH-8);
  const fracMm=((pos%1)+1)%1,divs=fracMm*100;
  g.save();
  g.beginPath();g.rect(stripX,drumY+4,stripW,drumH-8);g.clip();
  for(let d=-16;d<=16;d++){
    const tickDiv=Math.round(divs)+d,modDiv=((tickDiv%100)+100)%100;
    const ty=centerY-(tickDiv-divs)*5.0;
    const long=modDiv%10===0,med=modDiv%5===0;
    line(stripX,ty,stripX+(long?34:med?24:15),ty,"#213630",long?1.8:1.1);
    if(long)label(String(modDiv).padStart(2,"0"),stripX+40,ty+4,"#213630",13);
  }
  g.restore();
  line(drumX+10,centerY,stripX+22,centerY,"#ffcc6d",2.4);
  label("基线",drumX+14,centerY-8,"#ffcc6d",12);

  // Digital readout card on bottom-right
  g.fillStyle="#153237";g.fillRect(482,236,382,76);
  g.strokeStyle="#4d736a";g.strokeRect(482,236,382,76);
  const mainMm=Math.floor(pos+1e-6);
  const drumStr=(pos-mainMm).toFixed(3).slice(1);
  label("测微读数：",498,266,"#b7cec6",14);
  label(pos.toFixed(3)+" mm",582,271,"#f2d682",27);
  label("主尺 "+mainMm+" mm + 鼓轮 0"+drumStr+" mm　|　表 8-1 记录格式",498,298,"#c7dbd0",13);

  const controls=document.getElementById("micrometerTools");
  if(controls){
    controls.hidden=false;
    const slider=controls.querySelector("input");
    if(slider)slider.value=Math.round(pos*1000);
  }
}
