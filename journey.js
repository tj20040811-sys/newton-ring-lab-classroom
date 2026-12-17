"use strict";
const stageNames=["实验目的","实验仪器","实验步骤与注意事项","实验原理","仿真与自测","实测记录（表8-1）","导出实验报告","扩展"];
const journeyOrder=[0,1,3,2,4,5,7,6];
const stepHash=id=>"#step-"+(journeyOrder.indexOf(id)+1);
draft.responses??={};
const observations=draft.responses[4]??=[];
while(observations.length<3)observations.push("");
let stage=0;
const nav=by("journey"),advance=by("advance"),form=by("entryForm");
const topButtons=journeyOrder.map((id,i)=>{const b=action((i+1)+" "+stageNames[id],()=>location.hash=stepHash(id));nav.append(b);return b;});

function refresh(){
  topButtons.forEach((b,i)=>b.setAttribute("aria-current",journeyOrder[i]===stage?"step":"false"));
  by("continue").hidden=stage===6;
  advance.hidden=stage===6;
}
function dirty(i){
  save();
  document.querySelector(".paper")?.remove();
  updateReferenceGate();
  refresh();
}
function stageChecks(id){
  if(id===5)return calculationChecks(measurementSnapshot(by("mode").value),Number(by("pick").value));
  if(id===6)return writingChecks(thoughtReferences,draft.reflections);
  return writingChecks(rubrics[id],draft.responses[id]);
}
function referenceBox(){
  const box=el("section");box.id="references";
  const toggle=action("查看参考答案",()=>{
    if(!updateReferenceGate())return;
    const content=by("referenceContent");
    if(content.hidden){
      const entries=stage===6?thoughtReferences:rubrics[stage];
      for(const [prompt,reference] of entries)content.append(el("h3",prompt),el("p",reference));
      (draft.referenceViews??={})[stage]=true;
      save();updatePrintGate();
    }else content.replaceChildren();
    content.hidden=!content.hidden;
    toggle.setAttribute("aria-expanded",String(!content.hidden));
    toggle.textContent=content.hidden?"查看参考答案":"收起参考答案";
  });
  toggle.id="showReferences";toggle.setAttribute("aria-controls","referenceContent");
  toggle.setAttribute("aria-expanded","false");toggle.setAttribute("aria-describedby","referenceScore");
  const score=el("p");score.id="referenceScore";score.setAttribute("role","status");
  const content=el("div");content.id="referenceContent";content.hidden=true;
  box.append(toggle,score,content);return box;
}
function updateReferenceGate(){
  const toggle=by("showReferences");if(!toggle)return false;
  const checks=stageChecks(stage),hits=checks.filter(Boolean).length,passed=2*hits>checks.length;
  const unit=stage===5?"计算项":"作答要点";
  const rate=Math.round(1000*hits/checks.length)/10;
  const hint=stage===5?"请在「数据处理与核对」填写同一环对的 d_m² − d_n² 和平均曲率半径 R̄（可用实测或模拟数据）。":"";
  by("referenceScore").textContent=unit+"符合 "+hits+" / "+checks.length+"（"+rate+"%）。"+
    (passed?"可以查看参考答案。":"须超过 50% 才能查看。"+hint);
  toggle.disabled=!passed;
  if(!passed){
    by("referenceContent").hidden=true;by("referenceContent").replaceChildren();
    toggle.setAttribute("aria-expanded","false");toggle.textContent="查看参考答案";
  }
  return passed;
}
function written(){
  form.replaceChildren();
  by("thinking").querySelector("#references")?.remove();
  if(stage===6)by("thinking").append(referenceBox());
  const entries=rubrics[stage];if(!entries||stage>=6)return;
  if(stage===5){form.append(referenceBox());return;}
  const card=el("article");card.className="card";
  card.append(el("h2",stageNames[stage]),el("p","按条用自己的话填写。本环节按作答要点核对，正确率超过 50% 后可查看参考答案。"));
  const answers=draft.responses[stage]??=entries.map(()=>"");
  entries.forEach(([prompt],i)=>{
    const label=el("label",prompt),area=el("textarea");
    area.value=answers[i]||"";area.rows=2;
    area.oninput=()=>{answers[i]=area.value;dirty(stage);};
    label.append(area);card.append(label);
  });
  card.append(referenceBox());form.append(card);
  const reviewIndices=[[0],[1],[],[2,3],[],[]][stage];
  for(const i of reviewIndices){
    const [question,options,correct,reason]=prepChecks[i];
    const practice=el("details");practice.className="card";practice.append(el("summary","随堂练习 · "+question));
    const result=el("p",draft.prepChecks?.[i]?.at(-1)?.value||"");
    options.forEach((option,j)=>practice.append(action(option,()=>{
      draft.prepChecks??={};
      (draft.prepChecks[i]??=[]).push({value:option,ok:j===correct});
      save();result.textContent=(j===correct?"正确。":"再想想。")+reason;
    })));
    practice.append(result);form.append(practice);
  }
}

const submitted=by("submit"),outputs=el("div");outputs.id="reportActions";submitted.before(outputs);
const printButton=action("打印 / 导出 PDF",async()=>{
  if(!updatePrintGate())return;
  const paper=previewReport();
  await Promise.all([...paper.querySelectorAll("img")].map(im=>im.decode().catch(()=>{})));
  if(!by("report").hidden&&updatePrintGate())window.print();
});
const printProgress=el("p");printProgress.id="printProgress";
printButton.setAttribute("aria-describedby","printProgress");
outputs.append(action("预览报告",()=>previewReport().scrollIntoView({block:"start"})),printButton,submitted,printProgress);

function updatePrintGate(){
  const referenceStages=journeyOrder.filter(id=>id!==7);
  const missing=referenceStages.filter(id=>draft.referenceViews?.[id]!==true);
  const pendingDemos=Object.keys(extensionLab.names).filter(key=>!extensionLab.completed(key));
  printButton.disabled=missing.length>0||pendingDemos.length>0;
  document.body.classList.toggle("report-locked",!by("report").hidden&&printButton.disabled);
  printProgress.replaceChildren();
  printProgress.append("参考答案已查看 "+(referenceStages.length-missing.length)+" / "+referenceStages.length+" 个环节，扩展演示已看完 "+(2-pendingDemos.length)+" / 2 段。");
  if(!printButton.disabled){printProgress.append("可以打印或导出 PDF。");return true;}
  if(missing.length)printProgress.append("还需查看参考答案：");
  for(const id of missing){
    const link=el("a",(journeyOrder.indexOf(id)+1)+" "+stageNames[id]);link.href=stepHash(id);
    printProgress.append(" ",link);
  }
  if(pendingDemos.length)printProgress.append("还需看完：");
  for(const key of pendingDemos){
    const link=el("a",extensionLab.names[key]);link.href=stepHash(7);
    link.onclick=()=>extensionLab.select(key);
    printProgress.append(" ",link);
  }
  return false;
}
window.addEventListener("beforeprint",()=>{
  if(!profile||by("report").hidden||!updatePrintGate())return;
  if(!by("report").querySelector(".paper"))previewReport();
  document.body.classList.add("print-report");
});
window.addEventListener("afterprint",()=>document.body.classList.remove("print-report"));
by("report").addEventListener("input",()=>dirty(6));
by("measure").addEventListener("input",e=>{if(stage===5&&e.target.id!=="mode")updateReferenceGate();});
by("mode").addEventListener("change",()=>{if(stage===5)updateReferenceGate();});

const studentPage=()=>location.hash!=="#teacher"&&location.hash!=="#shelf"&&!!location.hash;
function route(){
  stop();
  extensionLab.pause();
  const shelf=!location.hash||location.hash==="#shelf",teacher=location.hash==="#teacher",active=studentPage()&&!!profile;
  by("shelf").hidden=!(shelf||(!profile&&!teacher));by("teacher").hidden=!teacher;
  document.querySelector(".mast").hidden=!active;nav.hidden=advance.hidden=!active;
  by("logout").hidden=!profile;by("learn").hidden=by("measure").hidden=by("report").hidden=by("extension").hidden=true;
  if(!active){updatePrintGate();if(studentPage()&&!by("login").open)by("login").showModal();return;}
  const hash=location.hash.slice(1);
  const requested=/^step-[1-8]$/.test(hash)?journeyOrder[Number(hash.slice(5))-1]:({learn:draft.lastStage??0,report:6,sim:4,quiz:4,data:5,review:6})[hash]??0;
  stage=requested;draft.lastStage=stage;save();history.replaceState(null,"",stepHash(stage));
  by("who").textContent=profile.student+" · "+profile.number;
  by("learn").hidden=stage>=6;by("measure").hidden=stage!==5;by("report").hidden=stage!==6;by("extension").hidden=stage!==7;
  const visiblePanels=[[0],[1],[],[2,3],[4],[],[],[]][stage];
  prepPanels.forEach((panel,i)=>panel.hidden=!visiblePanels.includes(i));
  by("materials").hidden=stage>3;written();
  if(stage===5)by("measure").append(form);else by("learn").prepend(form);
  form.hidden=stage>=6;updateReferenceGate();updatePrintGate();refresh();if(stage===6)previewReport();
  window.scrollTo(0,0);
}
by("continue").onclick=()=>{const next=journeyOrder[journeyOrder.indexOf(stage)+1];if(next!==undefined)location.hash=stepHash(next);};
const login=by("login");
login.querySelector("form").onsubmit=e=>{
  e.preventDefault();const f=e.target.elements,name=f.student.value.trim(),id=f.number.value.trim();
  if(!name||!id||f.password.value!==courseConfig.password){login.querySelector("p").textContent="请检查姓名、学号与课堂密码。";return;}
  sessionStorage.setItem("newton-login",JSON.stringify({student:name,number:id}));
  location.reload();
};
by("cancelLogin").onclick=()=>login.close();
login.onclose=()=>{if(!profile)location.hash="shelf";};
by("logout").onclick=()=>{sessionStorage.removeItem("newton-login");history.replaceState(null,"","#shelf");location.reload();};

// Micrometer slide controls for Lesson 1
const toolsBox=el("div");toolsBox.id="micrometerTools";
const micRange=el("input");micRange.type="range";micRange.min=15000;micRange.max=35000;micRange.step=1;micRange.value=24034;
function moveMic(mm){stop();manualPos=Math.max(15,Math.min(35,Math.round(mm*1000)/1000));draw();}
micRange.oninput=()=>moveMic(Number(micRange.value)/1000);
const coarse=el("label","横向移动显微镜（mm）");coarse.append(micRange);
const fine=el("div");fine.className="dial-fine";
for(const [caption,delta] of [["−0.10 mm",-0.10],["+0.10 mm",0.10],["−0.01 mm",-0.01],["+0.01 mm",0.01]]){
  fine.append(action(caption,()=>moveMic((Number(micRange.value)/1000)+delta)));
}
const presets=el("div");presets.className="mic-presets";
for(const [caption,targetPos] of [["0 环中心 (24.034)",MIC_CENTER_MM],["① 右 55 环 (29.426)",MIC_POS_R55],["② 右 50 环 (29.175)",MIC_POS_R50],["③ 左 50 环 (18.892)",MIC_POS_L50]]){
  presets.append(action(caption,()=>moveMic(targetPos)));
}
toolsBox.append(coarse,fine,presets);by("scene").after(toolsBox);toolsBox.hidden=true;

const micCanvas=by("scene");
let dragStartX=null,dragStartPos=null;
micCanvas.addEventListener("pointerdown",event=>{
  if(lesson!==1)return;
  micCanvas.setPointerCapture(event.pointerId);
  dragStartX=event.clientX;
  dragStartPos=Number(micRange.value)/1000;
});
micCanvas.addEventListener("pointermove",event=>{
  if(lesson===1&&micCanvas.hasPointerCapture(event.pointerId)&&dragStartX!==null){
    const dx=event.clientX-dragStartX;
    moveMic(dragStartPos-dx*0.035);
  }
});
by("lessons").addEventListener("click",()=>{toolsBox.hidden=lesson!==1;micCanvas.style.touchAction=lesson===1?"none":"auto";});

let pasteNoticeTimer;
function discouragePaste(event){
  if(!event.target.matches("#entryForm textarea,#thinking textarea,#analysis,#extensionDiscussion,#measure textarea,#measure input:not([type=file]),#answers input"))return;
  if(event.type==="keydown"&&!(event.key.toLowerCase()==="v"&&(event.ctrlKey||event.metaKey)))return;
  event.preventDefault();
  const status=by("pasteNotice");status.textContent="请用自己的话手动输入，暂不支持直接粘贴";status.hidden=false;
  clearTimeout(pasteNoticeTimer);pasteNoticeTimer=setTimeout(()=>status.hidden=true,3000);
}
for(const type of ["keydown","paste","drop"])document.addEventListener(type,discouragePaste);
window.addEventListener("hashchange",route);window.addEventListener("pageshow",route);route();

document.addEventListener("change",event=>{
  const input=event.target;
  if(input.matches("textarea,input:not([type=file]):not([type=password]),select")&&typeof input.oninput==="function"){
    input.oninput(event);
  }
});
