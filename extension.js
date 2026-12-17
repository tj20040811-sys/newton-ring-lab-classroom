"use strict";

const extensionLab=(()=>{
  const names={
    color:"为什么出现彩色牛顿环",
    fringe:"为什么有的是竖直条纹有的是牛顿环"
  };
  const duration=15;
  const watched=draft.extensionWatched??={};
  const completed=key=>watched[key]===duration;
  let selected=completed("color")&&!completed("fringe")?"fringe":"color";
  let elapsed=watched[selected]||0;
  let playing=false,lastTick=0,frame=0;

  // Approximate perceptual sRGB weights for visible wavelengths (nm)
  function wavelengthToRGB(nm){
    let r=0,g=0,b=0;
    if(nm>=380&&nm<440){r=-(nm-440)/(440-380);b=1;}
    else if(nm>=440&&nm<490){g=(nm-440)/(490-440);b=1;}
    else if(nm>=490&&nm<510){g=1;b=-(nm-510)/(510-490);}
    else if(nm>=510&&nm<580){r=(nm-510)/(580-510);g=1;}
    else if(nm>=580&&nm<645){r=1;g=-(nm-645)/(645-580);}
    else if(nm>=645&&nm<=740){r=1;}
    let factor=1;
    if(nm>=380&&nm<420)factor=0.3+0.7*(nm-380)/(420-380);
    else if(nm>=645&&nm<=740)factor=0.3+0.7*(740-nm)/(740-645);
    return [r*factor,g*factor,b*factor];
  }

  // Precompute 19 spectral samples for fast real-time white-light rendering
  const spectralTable=[];
  for(let nm=420;nm<=680;nm+=14){
    spectralTable.push({nm,rgb:wavelengthToRGB(nm)});
  }
  const rgbSamples=[
    {nm:650,rgb:[1,0.12,0.08]},
    {nm:532,rgb:[0.12,0.95,0.28]},
    {nm:450,rgb:[0.18,0.42,1]}
  ];

  // ---------- TAB 1: COLORFUL NEWTON'S RINGS ----------
  function renderColor(){
    const mode=by("lightSourceMode").value;
    const spread=Number(by("spectrumSpread").value)/100;
    const R=Number(by("colorRadius").value);
    const e0Um=Number(by("centerGap").value);
    by("spectrumSpreadValue").value=Math.round(spread*100)+"%";
    by("colorRadiusValue").value=R+" mm";
    by("centerGapValue").value=e0Um.toFixed(2)+" μm";

    const cmp=by("colorCompareCanvas"),cg=cmp.getContext("2d");
    const cw=cmp.width,ch=cmp.height;
    cg.clearRect(0,0,cw,ch);
    cg.fillStyle="#0d252a";cg.fillRect(0,0,cw,ch);
    const maxR=4.2; // mm
    const ox=42,oy=ch-36,gw=cw-62,gh=ch-72;
    cg.strokeStyle="#577b74";cg.lineWidth=1.2;
    cg.beginPath();cg.moveTo(ox,24);cg.lineTo(ox,oy);cg.lineTo(ox+gw,oy);cg.stroke();
    cg.fillStyle="#b8d5c9";cg.font="12px system-ui";
    cg.fillText("相对光强 I",10,18);
    cg.fillText("径向距离 r / mm（同级半径 r_k ∝ √λ）",ox+gw-210,ch-10);

    const curves=mode==="sodium"
      ?[{nm:589.3,color:"#ffbe46",label:"钠光 589.3 nm"}]
      :[
        {nm:589.3+spread*(650-589.3),color:"#ff6d5e",label:"红光"},
        {nm:589.3+spread*(532-589.3),color:"#70e898",label:"绿光"},
        {nm:589.3+spread*(450-589.3),color:"#6caeff",label:"蓝光"}
      ];
    curves.forEach((c,idx)=>{
      cg.beginPath();
      for(let i=0;i<=180;i++){
        const r=(i/180)*maxR;
        const eUm=e0Um+(r*r)/(2*R)*1000;
        const phase=(2*Math.PI*eUm)/(c.nm/1000);
        const inten=Math.pow(Math.sin(phase),2);
        const px=ox+(i/180)*gw,py=oy-inten*gh*0.88;
        if(i===0)cg.moveTo(px,py);else cg.lineTo(px,py);
      }
      cg.strokeStyle=c.color;cg.lineWidth=2;cg.stroke();
      cg.fillStyle=c.color;cg.fillText(c.label+" ("+Math.round(c.nm)+"nm)",ox+12+idx*118,22);
    });
    cg.fillStyle="#e2efe7";
    cg.fillText("内圈波长错位明显 → 彩环；外圈各波峰谷混叠 → 退白",ox+8,oy+22);

    // Right canvas: 2D interference image
    const ringC=by("colorRingsCanvas"),rg=ringC.getContext("2d");
    const rw=ringC.width,rh=ringC.height;
    const img=rg.createImageData(rw,rh);
    const data=img.data;
    const cx=rw/2,cy=rh/2,pxScale=maxR/(Math.min(rw,rh)*0.48);

    let activeSamples;
    if(mode==="sodium"){
      activeSamples=[{nm:589.3,rgb:[1,0.68,0.16]}];
    }else if(mode==="rgb"){
      activeSamples=rgbSamples.map(s=>({nm:589.3+spread*(s.nm-589.3),rgb:s.rgb}));
    }else{
      activeSamples=spectralTable.map(s=>({nm:589.3+spread*(s.nm-589.3),rgb:s.rgb}));
    }
    // Normalization weight so white light balances cleanly
    let normR=0,normG=0,normB=0;
    for(const s of activeSamples){normR+=s.rgb[0];normG+=s.rgb[1];normB+=s.rgb[2];}
    normR=normR||1;normG=normG||1;normB=normB||1;

    for(let py=0;py<rh;py++){
      const dy=(py-cy)*pxScale;
      for(let px=0;px<rw;px++){
        const dx=(px-cx)*pxScale;
        const r2=dx*dx+dy*dy;
        const eUm=e0Um+(r2/(2*R))*1000;
        let rr=0,gg=0,bb=0;
        for(let s=0;s<activeSamples.length;s++){
          const smp=activeSamples[s];
          const phase=(2*Math.PI*eUm)/(smp.nm/1000);
          const inten=Math.pow(Math.sin(phase),2);
          rr+=inten*smp.rgb[0];
          gg+=inten*smp.rgb[1];
          bb+=inten*smp.rgb[2];
        }
        const idx=(py*rw+px)*4;
        if(mode==="sodium"){
          data[idx]=Math.min(255,Math.round(28+225*(rr/normR)));
          data[idx+1]=Math.min(255,Math.round(16+155*(gg/normG)));
          data[idx+2]=Math.min(255,Math.round(4+36*(bb/normB)));
        }else{
          data[idx]=Math.min(255,Math.round(255*Math.pow(rr/normR,0.88)));
          data[idx+1]=Math.min(255,Math.round(255*Math.pow(gg/normG,0.88)));
          data[idx+2]=Math.min(255,Math.round(255*Math.pow(bb/normB,0.88)));
        }
        data[idx+3]=255;
      }
    }
    rg.putImageData(img,0,0);
    // Subtle crosshair
    rg.strokeStyle="rgba(255,255,255,0.22)";rg.lineWidth=1;
    rg.beginPath();rg.moveTo(cx,0);rg.lineTo(cx,rh);rg.moveTo(0,cy);rg.lineTo(rw,cy);rg.stroke();

    by("colorCaption").textContent=playing
      ?(elapsed<4?"第一步：单色钠光（589.3 nm）下，只有一种波长，呈现明暗相间的黄色圆环。"
        :elapsed<9.5?"第二步：引入短波蓝光与长波红光——同级环半径 r_k ∝ √λ，蓝环紧靠中心，红环偏外。"
        :"第三步：完整白光连续光谱叠加！第 1–5 级色彩鲜明，外圈各色重叠混白；调节 e₀ 还可看到中心斑变色。")
      :"拖动「光谱展宽程度」或切换光源，观察单色环如何错位分裂为彩色牛顿环；增大中心间隙 e₀ 可见中心暗斑随干涉级次变色。";
  }

  // ---------- TAB 2: VERTICAL FRINGES VS NEWTON'S RINGS ----------
  function renderFringe(){
    const curv=Number(by("curvatureSlider").value)/100; // 0 = flat, 1 = curved lens
    const tilt=Number(by("tiltSlider").value)/100;     // 0 = parallel, 1 = wedge tilt
    const contours=by("showContours").checked;
    const preset=by("surfacePreset").value;

    by("curvatureValue").value=Math.round(curv*100)+"%";
    by("tiltValue").value=Math.round(tilt*100)+"%";

    // Height field e(x, y) in micrometres over normalized coords x,y in [-1, 1]
    const defectAmp=preset==="defect"?0.55:0;
    function thicknessUm(nx,ny){
      const wedge=tilt*2.6*(nx+1)/2; // up to 2.6 um linear slope
      const lens=curv*2.1*(nx*nx+ny*ny); // up to 2.1 um parabolic air gap
      const defect=defectAmp*Math.exp(-((nx-0.18)*(nx-0.18)+(ny+0.12)*(ny+0.12))/0.09);
      return wedge+lens+defect;
    }

    // Left canvas: 1D side cross-section at y = 0
    const prof=by("wedgeProfileCanvas"),pg=prof.getContext("2d");
    const pw=prof.width,ph=prof.height;
    pg.clearRect(0,0,pw,ph);
    pg.fillStyle="#0d252a";pg.fillRect(0,0,pw,ph);
    const baseY=ph-48,leftX=34,rightX=pw-34,spanW=rightX-leftX;

    // Flat bottom plate
    pg.fillStyle="#244a52";pg.fillRect(leftX,baseY,spanW,24);
    pg.strokeStyle="#8ac4d4";pg.lineWidth=2;pg.strokeRect(leftX,baseY,spanW,24);
    pg.fillStyle="#cfe8ed";pg.font="13px system-ui";
    pg.fillText("平玻璃板（下表面平面）",leftX+12,baseY+17);

    // Upper surface cross section along y=0
    const pxPerUm=32;
    pg.beginPath();
    for(let i=0;i<=120;i++){
      const nx=-1+2*(i/120);
      const x=leftX+(i/120)*spanW;
      const y=baseY-thicknessUm(nx,0)*pxPerUm;
      if(i===0)pg.moveTo(x,y);else pg.lineTo(x,y);
    }
    pg.lineTo(rightX,baseY-140);pg.lineTo(leftX,baseY-140);pg.closePath();
    pg.fillStyle="rgba(128,195,212,0.22)";pg.fill();
    pg.beginPath();
    for(let i=0;i<=120;i++){
      const nx=-1+2*(i/120);
      const x=leftX+(i/120)*spanW;
      const y=baseY-thicknessUm(nx,0)*pxPerUm;
      if(i===0)pg.moveTo(x,y);else pg.lineTo(x,y);
    }
    pg.strokeStyle="#a6e2f2";pg.lineWidth=2.6;pg.stroke();

    // Draw sample thickness arrows
    for(const nx of [-0.6,0,0.6]){
      const x=leftX+((nx+1)/2)*spanW;
      const yTop=baseY-thicknessUm(nx,0)*pxPerUm;
      if(baseY-yTop>5){
        pg.strokeStyle="#ffdc79";pg.lineWidth=1.5;
        pg.beginPath();pg.moveTo(x,yTop);pg.lineTo(x,baseY);pg.stroke();
      }
    }
    pg.fillStyle="#ffdc79";pg.fillText("空气薄膜厚度 e(x, y)",leftX+10,32);
    const shapeLabel=curv<0.08&&tilt>0.1?"平面 + 倾角 → 线性厚度 e = xθ"
      :curv>0.1&&tilt<0.08?"对称球面 → 抛物线厚度 e = r²/(2R)"
      :preset==="defect"?"微倾平面 + 局部凹凸缺陷":"球面叠加倾斜 → 偏心二次曲面";
    pg.fillStyle="#bfe3d3";pg.fillText(shapeLabel,leftX+10,54);

    // Right canvas: 2D interference field
    const fld=by("fringeFieldCanvas"),fg=fld.getContext("2d");
    const fw=fld.width,fh=fld.height;
    const img=fg.createImageData(fw,fh),data=img.data;
    const lamUm=0.5893;
    for(let py=0;py<fh;py++){
      const ny=(py-fh/2)/(fh/2);
      for(let px=0;px<fw;px++){
        const nx=(px-fw/2)/(fw/2);
        const e=thicknessUm(nx,ny);
        const phase=(2*Math.PI*e)/lamUm;
        const inten=Math.pow(Math.sin(phase),2);
        const idx=(py*fw+px)*4;
        data[idx]=Math.round(24+224*inten);
        data[idx+1]=Math.round(14+154*inten);
        data[idx+2]=Math.round(4+32*inten);
        data[idx+3]=255;
      }
    }
    fg.putImageData(img,0,0);

    if(contours){
      fg.fillStyle="rgba(160,255,210,0.68)";
      for(let k=1;k<=14;k++){
        const targetE=k*(lamUm/2);
        for(let py=2;py<fh;py+=3){
          const ny=(py-fh/2)/(fh/2);
          for(let px=2;px<fw;px+=3){
            const nx=(px-fw/2)/(fw/2);
            const e=thicknessUm(nx,ny);
            if(Math.abs(e-targetE)<0.015)fg.fillRect(px,py,1.5,1.5);
          }
        }
      }
    }

    by("fringeCaption").textContent=playing
      ?(elapsed<4.5?"第一步：曲率 = 0，只有倾斜角（空气劈尖），等厚线为等间距平行竖直直条纹。"
        :elapsed<10?"第二步：平凸透镜曲率逐渐增大，竖直条纹向中心弯曲闭合，变成偏心圆环。"
        :"第三步：倾角归零、纯球面接触——等厚线成为以接触点为圆心的对称牛顿环（内疏外密）。")
      :"核心规律：干涉条纹就是空气薄膜厚度 e(x, y) 的等高线！试着切换「空气劈尖」「偏心过渡」「牛顿环」或「表面缺陷检验」。";
  }

  function applyPreset(){
    const p=by("surfacePreset").value;
    if(p==="wedge"){by("curvatureSlider").value=0;by("tiltSlider").value=80;}
    else if(p==="mixed"){by("curvatureSlider").value=75;by("tiltSlider").value=45;}
    else if(p==="newton"){by("curvatureSlider").value=100;by("tiltSlider").value=0;}
    else if(p==="defect"){by("curvatureSlider").value=0;by("tiltSlider").value=65;}
    renderFringe();
  }

  function applyTour(){
    const ramp=(start,len)=>Math.max(0,Math.min(1,(elapsed-start)/len));
    if(selected==="color"){
      by("colorRadius").value=900;
      by("centerGap").value="0.00";
      if(elapsed<4){
        by("lightSourceMode").value="sodium";
        by("spectrumSpread").value=0;
      }else if(elapsed<9.5){
        by("lightSourceMode").value="rgb";
        by("spectrumSpread").value=Math.round(100*ramp(4,4.5));
      }else{
        by("lightSourceMode").value="white";
        by("spectrumSpread").value=100;
      }
      renderColor();
    }else{
      by("showContours").checked=true;
      if(elapsed<4.5){
        by("surfacePreset").value="wedge";
        by("curvatureSlider").value=0;
        by("tiltSlider").value=Math.round(80*ramp(0.5,3.5));
      }else if(elapsed<10){
        by("surfacePreset").value="mixed";
        by("curvatureSlider").value=Math.round(100*ramp(4.5,5));
        by("tiltSlider").value=Math.round(80*(1-0.5*ramp(4.5,5)));
      }else{
        by("surfacePreset").value="newton";
        by("curvatureSlider").value=100;
        by("tiltSlider").value=Math.round(40*(1-ramp(10,4)));
      }
      renderFringe();
    }
  }

  const choices={color:by("chooseColor"),fringe:by("chooseFringe")};
  function updateControls(){
    for(const key of Object.keys(names)){
      choices[key].setAttribute("aria-pressed",String(key===selected));
      choices[key].textContent=names[key]+(completed(key)?" ✓":"");
      by(key+"Panel").hidden=by(key+"Notes").hidden=key!==selected;
    }
    by("extensionCount").textContent="已看完 "+Object.keys(names).filter(completed).length+" / 2 段";
    by("extensionPlay").textContent=playing?"暂停":elapsed>=duration?"重播演示":elapsed>0?"继续播放":"播放演示";
    for(const input of by(selected+"Panel").querySelectorAll("input, select"))input.disabled=playing;
    by("extensionProgress").value=elapsed;
    by("extensionTime").textContent=Math.floor(elapsed)+" / "+duration+" 秒";
  }

  function remember(){
    const seconds=elapsed===duration?duration:Math.floor(elapsed);
    if(seconds>(watched[selected]||0)){watched[selected]=seconds;save();}
  }

  function pause(){
    if(!playing)return;
    cancelAnimationFrame(frame);playing=false;remember();updateControls();
  }

  function tick(now){
    if(!playing)return;
    if(document.hidden||by("extension").hidden){pause();return;}
    if(now-lastTick>=90){
      elapsed=Math.min(duration,elapsed+Math.min(now-lastTick,250)/1000);
      lastTick=now;
      applyTour();
      if(elapsed>=duration){pause();updatePrintGate();return;}
      remember();
      by("extensionProgress").value=elapsed;
      by("extensionTime").textContent=Math.floor(elapsed)+" / "+duration+" 秒";
    }
    frame=requestAnimationFrame(tick);
  }

  function select(key){
    pause();selected=key;
    elapsed=watched[key]||0;
    if(elapsed)applyTour();
    updateControls();
  }

  for(const [key,button] of Object.entries(choices))button.onclick=()=>select(key);
  by("extensionPlay").onclick=()=>{
    if(playing){pause();return;}
    if(elapsed>=duration)elapsed=0;
    playing=true;
    const scene=by(selected+"Scene");
    const rect=scene.getBoundingClientRect();
    if(rect.bottom<110||rect.top>innerHeight-60)scene.scrollIntoView({block:"center"});
    applyTour();updateControls();lastTick=performance.now();frame=requestAnimationFrame(tick);
  };

  const visibility=new IntersectionObserver(entries=>{
    for(const entry of entries){
      if(playing&&entry.target===by(selected+"Scene")&&!entry.isIntersecting)pause();
    }
  });
  for(const key of Object.keys(names))visibility.observe(by(key+"Scene"));
  document.addEventListener("visibilitychange",()=>{if(document.hidden)pause();});
  window.addEventListener("pagehide",pause);

  by("lightSourceMode").onchange=renderColor;
  for(const id of ["spectrumSpread","colorRadius","centerGap"])by(id).oninput=renderColor;
  by("surfacePreset").onchange=applyPreset;
  for(const id of ["curvatureSlider","tiltSlider"])by(id).oninput=()=>{
    by("surfacePreset").value=Number(by("curvatureSlider").value)<5?"wedge":Number(by("tiltSlider").value)<5?"newton":"mixed";
    renderFringe();
  };
  by("showContours").onchange=renderFringe;

  by("extensionDiscussion").value=draft.extensionDiscussion||"";
  by("extensionDiscussion").oninput=()=>{draft.extensionDiscussion=by("extensionDiscussion").value;save();};

  renderColor();
  renderFringe();
  select(selected);
  return {names,duration,completed,pause,select};
})();
