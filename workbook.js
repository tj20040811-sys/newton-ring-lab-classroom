"use strict";
const prepPanels=[...document.querySelectorAll("[data-panel]")];
const el=(tag,text)=>Object.assign(document.createElement(tag),{textContent:text||""});
const action=(text,fn)=>{const button=el("button",text);button.onclick=fn;return button;};

const catalogTitles=[
  "长度与密度测量","单摆法测重力加速度","拉伸法测杨氏模量","示波器的使用",
  "惠斯登电桥测电阻","分光计的调节","迈克耳孙干涉仪","用牛顿环测透镜的曲率半径","衍射光栅及其特性"
];
for(let i=1;i<=9;i++){
  const li=el("li","实验"+["一","二","三","四","五","六","七","八","九"][i-1]);
  const item=el(i===8?"a":"span",i===8?catalogTitles[i-1]+" →":catalogTitles[i-1]+" · 未开放");
  if(i===8)item.href="#learn";
  li.append(item);by("catalog").append(li);
}

const spectrum=document.querySelector(".spectrum");
if(spectrum){
  spectrum.append(action("暂停演示",e=>{
    const paused=spectrum.classList.toggle("paused");
    e.target.textContent=paused?"继续演示":"暂停演示";
  }));
}

const instruments=document.querySelector(".instruments");
const figures=document.querySelectorAll(".apparatus-gallery figure");
if(instruments){
  instruments.querySelectorAll("dt").forEach((term,i)=>{
    const details=el("details");
    details.append(el("summary",term.textContent),el("p",term.nextElementSibling.textContent));
    figures[i].before(details);details.append(figures[i]);
  });
  instruments.remove();
}

for(const i of [2,3]){
  const headings=[...prepPanels[i].querySelectorAll(":scope > h3")];
  for(const h of headings){
    const details=el("details");details.className="principle-step";details.append(el("summary",h.textContent));h.before(details);
    while(h.nextElementSibling&&h.nextElementSibling.tagName!=="H3")details.append(h.nextElementSibling);
    h.remove();
  }
}

const drawing=el("section");drawing.className="card";
drawing.append(el("h3","画出牛顿环反射光路图"),el("p","标出钠光灯、45° 半透玻璃片、平凸透镜、平玻璃板以及反射成像方向。可用鼠标、触控笔或手指绘制。"));
const pad=el("canvas");pad.width=880;pad.height=300;pad.className="sketch-pad";pad.setAttribute("aria-label","牛顿环光路图绘图区");
drawing.append(pad);prepPanels[2].append(drawing);
const ink=pad.getContext("2d");
let pointer=null,brush="#145845",imageLoading=false,sketchFormat="image/png";
const undo=[];
function resizePad(width,height){pad.width=width;pad.height=height;pad.style.maxWidth=(width/height*65)+"vh";}
function rememberSketch(){undo.push({pixels:ink.getImageData(0,0,pad.width,pad.height),format:sketchFormat});if(undo.length>8)undo.shift();}
function saveSketch(){draft.sketch=pad.toDataURL(sketchFormat,.84);save();}
function whiteBackground(){ink.fillStyle="white";ink.fillRect(0,0,pad.width,pad.height);}
whiteBackground();
if(draft.sketch){
  imageLoading=true;
  const restored=new Image();
  restored.onload=()=>{
    resizePad(restored.naturalWidth,restored.naturalHeight);whiteBackground();
    ink.drawImage(restored,0,0);imageLoading=false;
    sketchFormat=draft.sketch.startsWith("data:image/jpeg")?"image/jpeg":"image/png";
  };
  restored.onerror=()=>{imageLoading=false;};
  restored.src=draft.sketch;
}
function position(e){
  const box=pad.getBoundingClientRect();
  return [(e.clientX-box.left)*pad.width/box.width,(e.clientY-box.top)*pad.height/box.height];
}
pad.onpointerdown=e=>{
  if(pointer!==null||imageLoading||e.button!==0)return;
  pointer=e.pointerId;pad.setPointerCapture(pointer);rememberSketch();
  ink.lineWidth=(brush==="white"?18:3)*pad.width/pad.getBoundingClientRect().width;
  ink.lineCap="round";ink.lineJoin="round";ink.strokeStyle=brush;
  const [x,y]=position(e);ink.beginPath();ink.moveTo(x,y);ink.lineTo(x+.01,y);ink.stroke();
};
pad.onpointermove=e=>{if(e.pointerId===pointer){ink.lineTo(...position(e));ink.stroke();}};
pad.onpointerup=pad.onpointercancel=e=>{if(e.pointerId===pointer){pointer=null;saveSketch();}};
const toolbar=el("div");toolbar.className="sketch-tools";drawing.append(toolbar);
const palette=el("div");palette.className="palette";toolbar.append(palette);
for(const [name,color] of [["深绿","#145845"],["黑色","#1d2b28"],["红色","#c83e37"],["蓝色","#2563eb"],["橡皮擦","white"]]){
  const button=action(name,()=>{
    brush=color;
    for(const item of palette.children)item.setAttribute("aria-pressed",String(item===button));
  });
  button.style.setProperty("--ink",color);
  button.setAttribute("aria-pressed",String(color===brush));palette.append(button);
}
toolbar.append(action("撤销一笔",()=>{
  if(!undo.length||imageLoading||pointer!==null)return;
  const {pixels,format}=undo.pop();resizePad(pixels.width,pixels.height);
  ink.putImageData(pixels,0,0);sketchFormat=format;saveSketch();
}),action("清空画板",()=>{
  if(imageLoading||pointer!==null)return;
  rememberSketch();resizePad(880,300);whiteBackground();sketchFormat="image/png";draft.sketch="";save();
}));
const uploadLabel=el("label","上传自绘光路图"),upload=el("input");
upload.type="file";upload.accept="image/jpeg,image/png,image/webp";uploadLabel.append(upload);drawing.append(uploadLabel);
upload.onchange=async()=>{
  const file=upload.files[0];
  if(!file||imageLoading||pointer!==null)return;
  imageLoading=true;upload.disabled=true;
  try{
    if(!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>15e6)throw Error("请选择小于 15 MB 的 JPG、PNG 或 WebP 图片。");
    const bitmap=await createImageBitmap(file);
    const scale=Math.min(1,1200/Math.max(bitmap.width,bitmap.height));
    rememberSketch();resizePad(Math.max(1,Math.round(bitmap.width*scale)),Math.max(1,Math.round(bitmap.height*scale)));
    whiteBackground();ink.drawImage(bitmap,0,0,pad.width,pad.height);bitmap.close();
    sketchFormat="image/jpeg";saveSketch();
  }catch(error){alert(error.message);}finally{imageLoading=false;upload.disabled=false;upload.value="";}
};

function renderIdentity(parent,r){writeText(parent,"p","姓名　"+r.student+"　　 学号　"+(r.identity?.number||"—"));}
function renderSketch(parent,data){if(typeof data==="string"&&/^data:image\/(png|jpeg);base64,[\w+/=]+$/.test(data)){const img=el("img");img.src=data;img.alt="学生绘图";parent.append(img);}}
function renderResponses(parent,report,index){
  parent.append(el("h2",stageNames[index]));
  rubrics[index].forEach(([prompt],j)=>{
    const item=el("div");item.className="written-answer";
    item.append(el("strong",prompt),el("p",report.responses?.[index]?.[j]||"—"));
    parent.append(item);
  });
}

function reportTable(measurement){
  const table=el("table"),head=table.createTHead().insertRow(),body=table.createTBody();
  for(const title of ["m","m左 / mm","m右 / mm","d_m / mm","n","n左 / mm","n右 / mm","d_n / mm","d_m²−d_n² / mm²"])head.append(el("th",title));
  ringPairs.forEach(([m,n],i)=>{
    const tr=body.insertRow();
    const p=measurement&&measuredPair(measurement,i);
    const raw=measurement?.raw?.[i]||["","","",""];
    const vals=[
      String(m),raw[0]||"",raw[1]||"",p?p.dm.toFixed(3):"",
      String(n),raw[2]||"",raw[3]||"",p?p.dn.toFixed(3):"",
      p?p.diffSq.toFixed(2):""
    ];
    vals.forEach((v,idx)=>{
      if(idx===0||idx===4)tr.append(el("th",v));
      else tr.insertCell().textContent=v||(measurement?"—":"");
    });
  });
  return table;
}

function rawDataSheet(){
  const sheet=el("section");sheet.className="raw-sheet";
  sheet.append(el("h1","物理实验原始数据记录"),el("p","实验八　用牛顿环测透镜的曲率半径"));
  const info=el("div");info.className="sheet-info";
  for(const name of ["专业","班级","学号","姓名","实验日期","仪器组号","牛顿环编号","波长 λ ="]){
    const field=el("span",name);field.append(el("i"));
    if(name.endsWith("="))field.append(" 589.3 nm");
    info.append(field);
  }
  const space=el("div");space.className="handwriting-space";
  sheet.append(info,el("h2","表 8-1　平凸透镜曲率半径的测量数据记录"),reportTable(),el("h2","数据处理与结果记录"),space,el("p","教师签字 __________________　　日期 ______________"));
  return sheet;
}

function previewReport(){
  const report=currentReport(),m=report.measurement;
  const paper=el("article");paper.className="paper";
  paper.append(el("h1","大学物理实验报告"),el("h2","实验八　用牛顿环测透镜的曲率半径"));
  renderIdentity(paper,report);
  paper.append(el("p","专业　"+(m.major||"________")+"　　 实验日期　"+(m.labDate||"________")));
  for(const i of [0,1,3,2]){
    renderResponses(paper,report,i);
    if(i===3)renderSketch(paper,report.sketch);
  }
  renderResponses(paper,report,4);
  lessons.forEach((unit,i)=>paper.append(el("p",unit.title+" · 自测　"+(report.attempts[i]?.at(-1)?.value??"尚未作答"))));
  if(m.raw.some(row=>row.some(Boolean))||m.instrument||m.ringId){
    paper.append(el("h2","表 8-1　实测记录"),el("p","仪器组号　"+(m.instrument||"—")+"　牛顿环编号　"+(m.ringId||"—")+"　波长 λ　"+(m.wavelength||"589.3")+" nm"),reportTable(m));
    const st=newtonStats(m);
    if(st){
      const chart=el("div");drawRingsPlot(chart,m);paper.append(chart);
      newtonSummary(m).forEach(t=>paper.append(el("p",t)));
    }
  }
  [report.responses[5]?.[0],m.procedurePlan,m.work,m.note].filter(Boolean).forEach(t=>paper.append(el("p",t)));
  paper.append(el("h2","思考题"));
  thoughtPrompts.forEach((q,i)=>paper.append(el("strong",(i+1)+"）"+q),el("p",report.reflections[i]||"—")));
  paper.append(el("h2","分析与讨论"),el("p",report.discussion||"—"));
  renderSketch(paper,report.figure);
  if(report.extensionDiscussion)paper.append(el("h2","扩展分析与讨论"),el("p",report.extensionDiscussion));
  paper.append(by("processingTemplate").content.cloneNode(true),rawDataSheet());
  by("report").querySelector(".paper")?.remove();
  by("report").append(paper);
  return paper;
}
