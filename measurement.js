"use strict";
function calculationChecks(record,index){
  const pair=measuredPair(record,index);
  const st=newtonStats(record);
  const userDiff=Number(record?.diffSq);
  const userR=Number(record?.radiusInput);
  return [
    !!pair&&Number.isFinite(userDiff)&&Math.abs(userDiff-pair.diffSq)<=Math.max(0.15,pair.diffSq*0.005),
    !!st&&Number.isFinite(userR)&&userR>0&&Math.abs(userR-st.radiusMean)<=Math.max(3,st.radiusMean*0.005)
  ];
}

const measurementSnapshot=(()=>{
  const el=id=>document.getElementById(id);
  let data;
  const mode=()=>el("mode").value;
  function persist(){
    if(draft.measurements){draft.measurements[mode()]=data;save();return;}
    try{localStorage.setItem(measurementKey(mode()),JSON.stringify(data));showSaveStatus(true);}
    catch{showSaveStatus(false);}
  }
  function calculationIssue(){
    const idx=Number(el("pick").value);
    const pair=measuredPair(data,idx);
    if(!pair)return "所选环对需要 4 个有效位置读数（0–50 mm），且需满足 d_m > d_n。";
    const diffVal=Number(data.diffSq),rVal=Number(data.radiusInput);
    if(!Number.isFinite(diffVal)||!Number.isFinite(rVal)||rVal<=0)return "请填写有效的 d_m² − d_n² 与平均曲率半径 R̄。";
    const checks=calculationChecks(data,idx);
    if(!checks[0])return `第 ${pair.m}−${pair.n} 环对的 d_m² − d_n² 未吻合（当前计算约为 ${pair.diffSq.toFixed(2)} mm²）。`;
    if(!checks[1]){
      const st=newtonStats(data);
      return `平均曲率半径 R̄ 未吻合，请检查 λ 是否已从 nm 换算为 mm（当前数据给出 R̄ ≈ ${st.radiusMean.toFixed(1)} mm）。`;
    }
    return "";
  }
  function makeInput(rowIndex,col,value){
    const input=document.createElement("input");
    input.type="number";input.step="0.001";input.min="0";input.max="50";
    input.placeholder="0.000";
    input.value=value??"";
    const [m,n]=ringPairs[rowIndex];
    const labels=[`${m}环 左`,`${m}环 右`,`${n}环 左`,`${n}环 右`];
    input.setAttribute("aria-label",labels[col]+" / mm");
    input.oninput=()=>{
      const hint=el("readingHint");
      const v=input.value.trim();
      if(v!==""&&(Number.isNaN(Number(v))||Number(v)<0||Number(v)>50)){
        hint.textContent=labels[col]+" 读数应在 0–50 mm 之间。";
        return;
      }
      hint.textContent="";
      data.raw[rowIndex][col]=v;
      persist();render();
    };
    return input;
  }
  function emptyRecord(demo){
    return {
      instrument:demo?"JCD3 读数显微镜":"JCD3",
      ringId:demo?"5#":"",
      wavelength:"589.3",
      major:"",
      labDate:"",
      procedurePlan:"",
      work:"",
      note:"",
      pick:"0",
      diffSq:"",
      radiusInput:"",
      raw:ringPairs.map((_,i)=>demo
        ?[demoReadings.mLeft[i].toFixed(3),demoReadings.mRight[i].toFixed(3),demoReadings.nLeft[i].toFixed(3),demoReadings.nRight[i].toFixed(3)]
        :["","","",""])
    };
  }
  function load(){
    el("readingHint").textContent="";
    const demo=mode()==="demo";
    const stored=storedMeasurement(mode());
    data=stored&&Array.isArray(stored.raw)&&stored.raw.length===ringPairs.length?stored:emptyRecord(demo);
    if(!data.wavelength)data.wavelength="589.3";
    const body=el("record").querySelector("tbody");body.replaceChildren();
    for(const id of ["instrument","ringId","wavelength","major","labDate","procedurePlan","work","note"])el(id).value=data[id]??"";
    ringPairs.forEach(([m,n],i)=>{
      const row=body.insertRow();
      row.insertCell().textContent=m;
      row.insertCell().append(makeInput(i,0,data.raw[i][0]));
      row.insertCell().append(makeInput(i,1,data.raw[i][1]));
      const dmCell=row.insertCell();dmCell.className="computed";
      row.insertCell().textContent=n;
      row.insertCell().append(makeInput(i,2,data.raw[i][2]));
      row.insertCell().append(makeInput(i,3,data.raw[i][3]));
      const dnCell=row.insertCell();dnCell.className="computed";
      const diffCell=row.insertCell();diffCell.className="computed";
    });
    el("diffSq").value=data.diffSq??"";
    el("radiusInput").value=data.radiusInput??"";
    el("pick").value=data.pick??"0";
    render();
  }
  function render(){
    el("mathFeedback").textContent="";
    const rowsDom=el("record").querySelector("tbody").rows;
    ringPairs.forEach((_,i)=>{
      const p=measuredPair(data,i);
      const cells=rowsDom[i].cells;
      cells[3].textContent=p?p.dm.toFixed(3):"—";
      cells[7].textContent=p?p.dn.toFixed(3):"—";
      cells[8].textContent=p?p.diffSq.toFixed(2):"—";
    });
    drawRingsPlot(el("plot"),data);
    const summaries=newtonSummary(data);
    el("stats").replaceChildren(...summaries.map(text=>{const p=document.createElement("p");p.textContent=text;return p;}));
  }

  ringPairs.forEach(([m,n],i)=>el("pick").add(new Option(`${m} 环 − ${n} 环`,String(i))));
  el("check").onclick=()=>{el("mathFeedback").textContent=calculationIssue()||"本组核对吻合！";};
  for(const id of ["instrument","ringId","wavelength","major","labDate","procedurePlan","work","note"]){
    el(id).oninput=()=>{data[id]=el(id).value;persist();if(id==="wavelength")render();};
  }
  for(const id of ["diffSq","radiusInput","pick"]){
    el(id).oninput=()=>{data[id]=el(id).value;persist();render();};
  }
  el("mode").value=draft.measurementMode||"real";
  el("mode").onchange=()=>{draft.measurementMode=el("mode").value;save();load();};
  load();
  return source=>source===mode()?data:storedMeasurement(source);
})();
