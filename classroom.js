"use strict";
const by=id=>document.getElementById(id);
const lessons=[
  {
    title:"牛顿环的形成与空气膜厚度",
    page:0,
    ref:"实验原理 · 等厚干涉",
    steps:[
      "单色平行钠光经 45° 玻璃片反射后，垂直入射到平凸透镜与平玻璃板之间的空气薄膜。",
      "透镜下表面反射光与平玻璃板上表面反射光（存在 λ/2 半波损失）满足相干条件。",
      "空气膜厚度相同处连成以接触点为圆心的同心圆，中心 e=0 处光程差 δ=λ/2，呈现零级暗斑。",
      "由 r_k = √(kRλ) 可知，环半径随 √k 增长，因此条纹呈“内疏外密”；曲率半径 R 越大，环越大。"
    ],
    q:"保持波长不变，观察单色牛顿环由中心向外缘的分布规律，相邻暗环之间的距离如何变化？",
    choices:["内疏外密，越往外环距越小","等间距分布","内密外疏，越往外环距越大"],
    answer:0,
    hint:"由 r_k = √(kRλ) 比较 r_{k+1} − r_k 随级次 k 增大的趋势。"
  },
  {
    title:"跟随读数显微镜读数",
    page:3,
    ref:"表 8-1 · 左右暗环位置测量",
    steps:[
      "第 1 步 · 寻找中心零级暗斑。先将标尺调到可移动范围中点附近（约 24.034 mm），使叉丝对准 0 环暗斑中心。",
      "第 2 步 · 先移到右 55 环位置（约 29.426 mm）。避免直接停在右 50 环后需要倒转产生空程差。",
      "第 3 步 · 返回到右 50 环开始测量（29.175 mm）。使鼓轮向左咬合齿轮，之后保持一直向左转动。",
      "第 4 步 · 通过中心继续向左测量，一直测到左 50 环（18.892 mm），中途不能回移。",
      "第 5 步 · 计算第 50 环直径：d_50 = 29.175 − 18.892 = 10.283 mm。"
    ],
    q:"根据上述右 50 环（29.175 mm）与左 50 环（18.892 mm）的读数，第 50 级暗环的直径 d_50 是多少 mm？",
    answer:"10.283",
    hint:"直接相减 |x_右 − x_左| = 29.175 − 18.892，注意保留三位小数。"
  },
  {
    title:"螺距空程差与单向旋转",
    page:5,
    ref:"注意事项 · 消除空程误差",
    steps:[
      "读数显微镜依靠螺杆带动螺母和载物镜筒移动，螺纹配合面之间不可避免存在机械间隙。",
      "当螺杆正向转动时，螺纹左齿面紧贴并推动螺母同步前进。",
      "一旦中途反向倒转鼓轮，在齿面重新咬合前，测微鼓轮读数已经变化，但显微镜筒并未移动（空程差）。",
      "因此测量全过程必须沿同一方向转动鼓轮；若不慎越过待测环，需退回几圈后再按原方向重新逼近。"
    ],
    q:"向左测量第 48 环时，不小心多转过了头。为了消除空程差，正确的做法是？",
    choices:["立刻微调往回倒转半格对准","先向右多退回几圈，再重新向左单向转动对准","忽略该环直接跳过"],
    answer:1,
    hint:"直接反向微调会引入螺距空程差；必须退回超过空程再沿同一方向逼近。"
  }
];

const profile=JSON.parse(sessionStorage.getItem("newton-login")||"null");
const suffix=profile?":"+profile.number:":guest";
const draftKey="newton-class-draft-v1"+suffix;
const measurementKey=mode=>"newton-measure-v1-"+mode+suffix;
const draft=JSON.parse(localStorage.getItem(draftKey)||"null")||{id:crypto.randomUUID(),version:0,attempts:[[],[],[]],student:"",analysis:"",figure:"",material:""};
if(profile){draft.student=profile.student;draft.identity={...draft.identity,number:profile.number};}

function storedMeasurement(mode){
  if(draft.measurements)return draft.measurements[mode];
  return JSON.parse(localStorage.getItem(measurementKey(mode))||"null");
}
function showSaveStatus(ok){
  const status=by("saveStatus");
  if(status){status.textContent=ok?"已自动保存 · 本浏览器":"保存失败，请保留当前页面并检查浏览器存储空间";status.dataset.state=ok?"saved":"error";}
}
function save(){
  try{localStorage.setItem(draftKey,JSON.stringify(draft));showSaveStatus(true);return true;}
  catch{showSaveStatus(false);return false;}
}

const canvas=by("scene"),ctx=canvas.getContext("2d");
let lesson=0,progress=0,timer=null,stepFrame=null,stepTarget=null;
const micStops=[0,25,42,72,100];

function micStep(){return progress<25?0:progress<42?1:progress<72?2:progress<100?3:4;}
function micPosition(){
  const smooth=(a,b)=>{const u=Math.max(0,Math.min(1,(progress-a)/(b-a)));return u*u*(3-2*u);};
  if(progress<=25)return MIC_CENTER_MM+(MIC_POS_R55-MIC_CENTER_MM)*smooth(2,25);
  if(progress<=42)return MIC_POS_R55+(MIC_POS_R50-MIC_POS_R55)*smooth(25,42);
  if(progress<=72)return MIC_POS_R50+(MIC_CENTER_MM-MIC_POS_R50)*smooth(42,72);
  return MIC_CENTER_MM+(MIC_POS_L50-MIC_CENTER_MM)*smooth(72,100);
}

function line(x,y,X,Y,color,width=2){ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(X,Y);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();}
function label(s,x,y,c="#b7cec6",size=18){ctx.fillStyle=c;ctx.font=size+"px system-ui,'Microsoft YaHei',sans-serif";ctx.fillText(s,x,y);}

const curvaturePresets=[800,1000,1200];
let opticsView="raypath",curvatureIndex=1;
function activeCurvature(){return curvaturePresets[curvatureIndex];}

function syncOpticsTools(){
  by("opticsTools").hidden=lesson!==0;
  by("curvatures").hidden=opticsView!=="ringdist";
  for(const button of by("opticsTools").querySelectorAll("[data-view]"))button.setAttribute("aria-pressed",String(button.dataset.view===opticsView));
  for(const [i,button] of [...by("curvatures").children].entries())button.setAttribute("aria-pressed",String(i===curvatureIndex));
  const R=activeCurvature();
  const r1=Math.sqrt(1*R*589.3e-6).toFixed(2),r50=Math.sqrt(50*R*589.3e-6).toFixed(2);
  by("rayReading").textContent=opticsView==="raypath"
    ?"钠光 λ = 589.3 nm 经 45° 玻璃片垂直入射 · 下表面反射引入 λ/2 半波损失。"
    :`R = ${R} mm　第 1 暗环 r₁ = ${r1} mm　第 50 暗环 r₅₀ = ${r50} mm（内疏外密）`;
}
for(const button of by("opticsTools").querySelectorAll("[data-view]"))button.onclick=()=>{
  if(opticsView===button.dataset.view)return;
  opticsView=button.dataset.view;syncOpticsTools();seek(opticsView==="ringdist"?100:0);
};
curvaturePresets.forEach((R,i)=>{
  const button=document.createElement("button");button.type="button";button.textContent="R = "+R+" mm";
  button.onclick=()=>{curvatureIndex=i;syncOpticsTools();draw();};by("curvatures").append(button);
});

function drawNewtonPrinciple(t){
  if(opticsView==="ringdist"){
    const R=activeCurvature();
    const cx=235,cy=165,maxRpx=126;
    const scaleMm=maxRpx/6.4;
    label("俯视等厚干涉图样（R = "+R+" mm）",46,42,"#d7ece2",16);
    ctx.save();ctx.beginPath();ctx.arc(cx,cy,maxRpx,0,2*Math.PI);ctx.fillStyle="#1f1203";ctx.fill();ctx.clip();
    const maxK=Math.floor((6.4*6.4)/(R*589.3e-6));
    for(let k=1;k<=maxK;k++){
      const rBright=Math.sqrt((k-0.5)*R*589.3e-6)*scaleMm*t;
      ctx.beginPath();ctx.arc(cx,cy,rBright,0,2*Math.PI);
      ctx.strokeStyle="rgba(255,168,48,0.88)";ctx.lineWidth=Math.max(1.2,4.8/Math.sqrt(k));ctx.stroke();
    }
    ctx.restore();
    ctx.beginPath();ctx.arc(cx,cy,maxRpx,0,2*Math.PI);ctx.strokeStyle="#6a9186";ctx.lineWidth=1.5;ctx.stroke();
    line(cx-maxRpx,cy,cx+maxRpx,cy,"rgba(210,235,224,.35)",1);
    line(cx,cy-maxRpx,cx,cy+maxRpx,"rgba(210,235,224,.35)",1);

    // Right side radial spacing chart
    const gx=430,gy=235,gw=390,gh=150;
    line(gx,gy,gx+gw,gy,"#7da398",1.5);line(gx,gy,gx,gy-gh,"#7da398",1.5);
    label("环半径 r_k = √(kRλ) 随级次增长",gx,42,"#d7ece2",16);
    label("级次 k",gx+gw-45,gy+26,"#b7cec6",14);
    label("r_k",gx-34,gy-gh+14,"#b7cec6",14);
    ctx.beginPath();
    for(let k=0;k<=30;k++){
      const px=gx+(k/30)*(gw-20);
      const rk=Math.sqrt(k*R*589.3e-6);
      const py=gy-(rk/6.4)*gh;
      if(k===0)ctx.moveTo(px,py);else ctx.lineTo(px,py);
    }
    ctx.strokeStyle="#f4b142";ctx.lineWidth=2.5;ctx.stroke();
    for(const k of [1,5,15,30]){
      const px=gx+(k/30)*(gw-20),rk=Math.sqrt(k*R*589.3e-6),py=gy-(rk/6.4)*gh;
      ctx.beginPath();ctx.arc(px,py,4,0,2*Math.PI);ctx.fillStyle="#cced99";ctx.fill();
      label("k="+k,px-12,py-10,"#dcebe3",12);
    }
    label("Δr_k 随级次增大而减小 → 内疏外密",gx+10,gy+54,"#f2d682",15);
    return;
  }

  // Raypath & half-wave loss view
  const lampX=680,glassX=300,lensY=235,plateY=265;
  label("钠光灯",lampX-20,90,"#ffd97d",16);
  ctx.fillStyle="#35555a";ctx.fillRect(lampX-18,102,42,56);
  ctx.fillStyle="#ffbd44";ctx.fillRect(lampX-22,118,8,24);

  // 45 deg splitter
  line(glassX-32,162,glassX+32,98,"#9fd6e3",4);
  label("45° 半透反射镜 G",glassX+42,126,"#b7dce4",15);
  // Microscope above
  ctx.strokeStyle="#8ab3a7";ctx.strokeRect(glassX-22,22,44,44);
  label("显微镜",glassX+30,48,"#c8dfd6",15);

  // Plano-convex lens & flat plate
  ctx.beginPath();ctx.moveTo(150,210);ctx.quadraticCurveTo(glassX,268,450,210);
  ctx.lineTo(450,200);ctx.lineTo(150,200);ctx.closePath();
  ctx.fillStyle="rgba(130,190,205,0.22)";ctx.fill();ctx.strokeStyle="#9fd6e3";ctx.lineWidth=2;ctx.stroke();
  ctx.fillStyle="rgba(110,170,185,0.25)";ctx.fillRect(150,plateY-26,300,24);
  ctx.strokeRect(150,plateY-26,300,24);
  label("平凸透镜",160,192,"#c6e4eb",14);
  label("平玻璃板",160,plateY+18,"#c6e4eb",14);

  // Animated rays
  const total=560,d=t*total;
  const hLen=Math.min(d,lampX-22-glassX);
  if(hLen>0)line(lampX-22,130,lampX-22-hLen,130,"#ffd05b",3);
  const downLen=Math.max(0,Math.min(d-(lampX-22-glassX),115));
  if(downLen>0){
    line(glassX-12,130,glassX-12,130+downLen,"#ffd05b",2.5);
    line(glassX+16,130,glassX+16,130+downLen,"#ffd05b",2.5);
  }
  const upLen=Math.max(0,d-(lampX-22-glassX)-115);
  if(upLen>0){
    const topY=Math.max(66,245-upLen);
    line(glassX-12,235,glassX-12,topY,"#ffa73b",2.5);
    line(glassX+16,240,glassX+16,topY,"#ff823b",2.5);
    label("① 上表面反射（无半波损失）",475,198,"#ffd05b",14);
    label("② 下表面反射（半波损失 λ/2）",475,224,"#ff984d",14);
    label("光程差 δ = 2e + λ/2",475,254,"#cced99",16);
  }
}

function drawBacklash(t){
  // Screw & nut clearance animation
  label("螺母—螺杆配合间隙（空程差示意）",55,44,"#d7ece2",16);
  const stageShift=t<0.35?t*110:t<0.55?0.35*110:0.35*110-(t-0.55)*110;
  const drumShift=t<0.35?t*110:0.35*110-(t-0.35)*110;

  // Stage & nut (moves only after thread clearance closes)
  const nutX=160+stageShift,nutY=128;
  ctx.fillStyle="#244a4e";ctx.fillRect(nutX,72,280,44);ctx.strokeStyle="#8fb8ad";ctx.strokeRect(nutX,72,280,44);
  label("显微镜载物滑台（真实位移）",nutX+30,99,"#e6f4ec",15);
  // Nut teeth
  ctx.beginPath();
  for(let i=0;i<5;i++){
    const x=nutX+30+i*46;
    ctx.moveTo(x,116);ctx.lineTo(x+18,154);ctx.lineTo(x+36,116);
  }
  ctx.strokeStyle="#f0786c";ctx.lineWidth=3;ctx.stroke();

  // Screw shaft
  const screwX=150+drumShift;
  ctx.fillStyle="#1a6354";ctx.fillRect(120,174,470,30);
  ctx.beginPath();
  for(let i=0;i<7;i++){
    const x=screwX+i*46;
    ctx.moveTo(x,174);ctx.lineTo(x+18,136);ctx.lineTo(x+36,174);
  }
  ctx.strokeStyle="#89e5a1";ctx.lineWidth=3;ctx.stroke();
  label("测微螺杆",305,195,"#e6f9ed",14);

  // Drum indicator on right
  ctx.fillStyle="#225e50";ctx.fillRect(610,148,70,82);ctx.strokeStyle="#97c8b8";ctx.strokeRect(610,148,70,82);
  label("鼓轮",628,176,"#f2d682",15);
  const reading=(25.000-drumShift*0.02).toFixed(2);
  label(reading+" mm",616,208,"#ffffff",14);

  const phaseText=t<0.35?"正向推进：螺杆紧贴齿面，滑台与鼓轮同步移动"
    :t<0.55?"刚反向转动（空程阶段）：鼓轮读数变了，但间隙未消除，滑台静止不动！"
    :"咬合后继续反向：此时虽能移动，但读数已产生系统性空程误差";
  label(phaseText,55,274,t>=0.35&&t<0.55?"#ff9f76":"#cced99",16);
}

function draw(){
  ctx.clearRect(0,0,880,330);
  for(let x=0;x<880;x+=40)line(x,0,x,330,"#1b353b",1);
  for(let y=0;y<330;y+=40)line(0,y,880,y,"#1b353b",1);
  const t=progress/100;
  if(lesson===0)drawNewtonPrinciple(t);
  else if(lesson===1)drawMicrometer(ctx,micPosition(),progress);
  else drawBacklash(t);

  const step=Math.min(3,Math.floor(progress/25));
  let caption=lessons[lesson].steps[step];
  if(lesson===0&&opticsView==="ringdist")caption="切换不同曲率半径 R，对比同一级次暗环的半径变化与“内疏外密”的平方根规律。";
  if(lesson===1){
    caption=lessons[1].steps[micStep()];
    if(progress>1&&progress<=25)caption="① 移到右 55 环位置（29.426 mm）：为消除后续测量时的空程差，先向右移过右 50 环。";
    if(progress>25&&progress<=42)caption="② 返回到右 50 环开始测量（29.175 mm）：向左退回对准右 50 环，使齿轮向左咬合。";
    if(progress>42&&progress<99.5)caption="③ 通过中心继续向左测量，一直测到左 50 环（18.892 mm），中途不能回移！";
    if(manualPos!==null)caption="手动测量 · 当前读数 "+manualPos.toFixed(3)+" mm（可点击下方快捷定位对比 0 环 / 右 55 / 右 50 / 左 50 环）";
  }
  by("caption").textContent=caption;
  by("timeline").value=progress;
}

function stop(){
  cancelAnimationFrame(stepFrame);stepFrame=null;stepTarget=null;
  clearInterval(timer);timer=null;
  by("play").textContent=progress>=100?"重播演示":"播放演示";
}

function answer(value){
  const unit=lessons[lesson];
  const ok=lesson===1
    ? (Number.isFinite(Number(value)) && Math.abs(Number(value)-10.283)<=0.003)
    : value===unit.answer;
  draft.attempts[lesson].push({value:unit.choices?unit.choices[value]:String(value)+" mm",ok});
  save();
  by("feedback").textContent=ok?"判断正确。"+unit.steps.at(-1):"再核对一次。"+unit.hint;
}

function select(i){
  resetMicrometer();stop();lesson=i;progress=0;syncOpticsTools();
  const tools=by("micrometerTools");if(tools)tools.hidden=i!==1;
  const u=lessons[i];
  by("number").textContent="0"+(i+1)+" / 03";
  by("title").textContent=u.title;
  by("pageName").textContent=u.ref;
  by("guide").textContent=[
    "实验目标：理解牛顿环的半波损失与等厚干涉条纹特征，学会分辨内疏外密的环纹。",
    "实验操作：先移过右 50 环再退回，随后单向向左测至左 50 环。鼓轮分度值 0.01 mm，需估读至 0.001 mm。",
    "注意空程差：螺母与螺杆之间存在间隙，测量中途不可倒转鼓轮；若过头需退回几圈再重测。"
  ][i];
  by("question").textContent=u.q;
  by("answers").replaceChildren();
  by("feedback").textContent=draft.attempts[i].length?"上次作答："+draft.attempts[i].at(-1).value:"";
  for(const [j,b] of [...by("lessons").children].entries())b.classList.toggle("active",i===j);

  if(u.choices){
    u.choices.forEach((c,j)=>{const b=document.createElement("button");b.textContent=c;b.onclick=()=>answer(j);by("answers").append(b);});
  }else{
    const lbl=document.createElement("label");lbl.textContent="第 50 环直径 d_50（mm）";
    const inp=document.createElement("input");inp.type="number";inp.step="0.001";inp.min="0";inp.max="30";inp.required=true;
    inp.value=draft.quizInputs?.[i]??"";
    inp.oninput=()=>{(draft.quizInputs??={})[i]=inp.value;save();};
    lbl.append(inp);by("answers").append(lbl);
    const b=document.createElement("button");b.textContent="检查计算";
    b.onclick=()=>{if(inp.reportValidity())answer(inp.value);};
    by("answers").append(b);
  }
  draw();
}

lessons.forEach((u,i)=>{const b=document.createElement("button");b.textContent="0"+(i+1)+"　"+u.title;b.onclick=()=>select(i);by("lessons").append(b);});
by("play").onclick=()=>{
  if(timer){stop();return;}
  stop();resetMicrometer();
  if(progress>=100)progress=0;
  by("play").textContent="暂停";
  timer=setInterval(()=>{progress=Math.min(100,progress+.6);draw();if(progress===100)stop();},85);
};
function seek(v){resetMicrometer();stop();progress=Math.min(100,Math.max(0,v));draw();}
function moveStep(direction){
  if(lesson!==1){seek((direction>0?Math.floor(progress/25)+1:Math.ceil(progress/25)-1)*25);return;}
  const from=stepTarget??progress;
  const target=direction>0?micStops.find(n=>n>from)??100:micStops.filter(n=>n<from).at(-1)??0;
  if(matchMedia("(prefers-reduced-motion: reduce)").matches){seek(target);return;}
  stop();resetMicrometer();stepTarget=target;
  const start=performance.now(),initial=progress;
  function tick(now){
    const fraction=Math.min(1,(now-start)/650);
    progress=initial+(target-initial)*fraction;draw();
    if(fraction<1)stepFrame=requestAnimationFrame(tick);else stop();
  }
  stepFrame=requestAnimationFrame(tick);
}
by("next").onclick=()=>moveStep(1);
by("back").onclick=()=>moveStep(-1);
by("timeline").oninput=e=>seek(+e.target.value);
select(0);
