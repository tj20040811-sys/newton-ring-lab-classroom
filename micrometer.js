"use strict";
let manualPos=null;
function resetMicrometer(){manualPos=null;}

function drawMicrometer(g,automaticPos){
  const pos=manualPos??automaticPos;
  // Left eyepiece field of view: centered at (165, 165), radius 83
  const cx=165,cy=165,rView=83;
  const centerMm=24.0335,Rmm=861,lambdaMm=589.3e-6;
  const pxPerMm=14.2;

  label("显微镜视场（45° 反光）",48,54);
  g.save();
  g.beginPath();g.arc(cx,cy,rView,0,2*Math.PI);g.fillStyle="#1e1103";g.fill();g.clip();
  // Render sodium Newton's rings smoothly across the eyepiece
  for(let px=cx-rView;px<=cx+rView;px+=2){
    const xMm=pos+(px-cx)/pxPerMm;
    const dxMm=xMm-centerMm;
    for(let py=cy-rView;py<=cy+rView;py+=2){
      const dyMm=(py-cy)/pxPerMm;
      const r2=dxMm*dxMm+dyMm*dyMm;
      if(r2>80)continue;
      const e=r2/(2*Rmm);
      const phase=2*Math.PI*e/lambdaMm;
      const intensity=Math.pow(Math.sin(phase),2);
      const dist=Math.hypot(px-cx,py-cy);
      const vig=Math.max(0.25,1-0.45*Math.pow(dist/rView,2));
      const v=intensity*vig;
      const cr=Math.round(32+215*v),cg=Math.round(16+135*v),cb=Math.round(4+18*v);
      g.fillStyle=`rgb(${cr},${cg},${cb})`;
      g.fillRect(px,py,2,2);
    }
  }
  // Crosshair reticle
  line(cx,cy-rView,cx,cy+rView,"rgba(240,248,238,0.72)",1.2);
  line(cx-rView,cy,cx+rView,cy,"rgba(240,248,238,0.72)",1.2);
  g.restore();
  g.beginPath();g.arc(cx,cy,rView,0,2*Math.PI);g.strokeStyle="#8fb6a9";g.lineWidth=2;g.stroke();

  // Status caption below eyepiece
  const dist50L=Math.abs(pos-18.892),dist50R=Math.abs(pos-29.175),dist0=Math.abs(pos-centerMm);
  const statusText=dist0<0.025?"0 级中央暗斑（中心）":dist50R<0.015?"右 50 环暗纹对准叉丝":dist50L<0.015?"左 50 环暗纹对准叉丝":"横向扫描环纹中…";
  label(statusText,52,284,"#c6edda",17);

  // Right side: reading microscope main scale (1 mm ticks) + micrometer drum (0.01 mm/div)
  label("读数标尺与测微鼓轮 · 局部放大",385,54);
  const sx=410,sy=112,sw=420,sh=42;
  g.fillStyle="#d9d6c5";g.fillRect(sx,sy,sw,sh);
  g.strokeStyle="#4b645c";g.lineWidth=1.5;g.strokeRect(sx,sy,sw,sh);
  // Main scale ticks from 15 mm to 35 mm
  const mmStart=15,mmEnd=35,pxPerScaleMm=sw/(mmEnd-mmStart);
  for(let mm=mmStart;mm<=mmEnd;mm++){
    const tx=sx+(mm-mmStart)*pxPerScaleMm;
    const h=mm%10===0?20:mm%5===0?14:9;
    line(tx,sy+sh-h,tx,sy+sh,"#243934",mm%5===0?1.6:1.1);
    if(mm%5===0){
      g.save();g.textAlign="center";label(String(mm),tx,sy+17,"#20342f",13);g.restore();
    }
  }
  // Sliding pointer index at pos
  const clamped=Math.max(mmStart,Math.min(mmEnd,pos));
  const pxIndex=sx+(clamped-mmStart)*pxPerScaleMm;
  line(pxIndex,sy-10,pxIndex,sy+sh+6,"#c83e37",2.5);
  g.beginPath();g.moveTo(pxIndex-6,sy-10);g.lineTo(pxIndex+6,sy-10);g.lineTo(pxIndex,sy-2);g.closePath();
  g.fillStyle="#c83e37";g.fill();

  // Rotating drum (100 divisions = 1.00 mm, 0.01 mm per division)
  const drumX=445,drumY=186,drumW=210,drumH=78;
  g.fillStyle="#193b40";g.fillRect(drumX,drumY,drumW,drumH);
  g.strokeStyle="#6a9288";g.strokeRect(drumX,drumY,drumW,drumH);
  // Drum scale vertical strip on right of sleeve
  const stripX=drumX+58,stripW=130,centerY=drumY+drumH/2;
  g.fillStyle="#e2dfd0";g.fillRect(stripX,drumY+4,stripW,drumH-8);
  const fracMm=((pos%1)+1)%1; // 0..1 mm -> 0..100 divs
  const divs=fracMm*100;
  g.save();
  g.beginPath();g.rect(stripX,drumY+4,stripW,drumH-8);g.clip();
  for(let d=-16;d<=16;d++){
    const tickDiv=Math.round(divs)+d;
    const modDiv=((tickDiv%100)+100)%100;
    const ty=centerY-(tickDiv-divs)*5.2;
    const long=modDiv%10===0,med=modDiv%5===0;
    line(stripX,ty,stripX+(long?34:med?24:15),ty,"#213630",long?1.8:1.1);
    if(long){
      label(String(modDiv).padStart(2,"0"),stripX+40,ty+4,"#213630",13);
    }
  }
  g.restore();
  // Fixed baseline fiducial on sleeve
  line(drumX+10,centerY,stripX+22,centerY,"#ffcc6d",2.4);
  label("基线",drumX+14,centerY-8,"#ffcc6d",12);

  // Digital style verified reading display
  const mainMm=Math.floor(pos+1e-6);
  const drumStr=(pos-mainMm).toFixed(3).slice(1); // .xxx
  label(pos.toFixed(3)+" mm",685,222,"#f2d682",26);
  label("主尺 "+mainMm+" mm + 鼓轮 0"+drumStr+" mm",678,248,"#c7dbd0",13);
  label("分度值 0.01 mm（估读至 0.001 mm）",445,290,"#9ec0b4",14);

  const controls=document.getElementById("micrometerTools");
  if(controls){
    controls.hidden=false;
    const slider=controls.querySelector("input");
    if(slider)slider.value=Math.round(pos*1000);
  }
}
