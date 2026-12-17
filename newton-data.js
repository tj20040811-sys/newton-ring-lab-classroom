"use strict";
const ringPairs=[[50,20],[49,19],[48,18],[47,17],[46,16],[45,15]];
// 5# demo dataset from PPT Slide 22 (m=47 left 19.029 so 29.019-19.029=9.990 is exact)
const demoReadings={
  mLeft:[18.892,18.929,18.977,19.029,19.082,19.128],
  mRight:[29.175,29.131,29.069,29.019,28.967,28.924],
  nLeft:[20.665,20.749,20.825,20.910,20.989,21.075],
  nRight:[27.389,27.300,27.228,27.147,27.060,26.982]
};

function parseReading(value){
  if(value===null||value===undefined||String(value).trim()==="")return NaN;
  const n=Number(String(value).trim());
  return Number.isFinite(n)&&n>=0&&n<=50?n:NaN;
}

function measuredPair(record,i){
  const row=record?.raw?.[i];
  if(!row||row.length<4)return null;
  const [m,n]=ringPairs[i];
  const [mL,mR,nL,nR]=row.map(parseReading);
  if([mL,mR,nL,nR].some(Number.isNaN))return null;
  const dm=Math.abs(mR-mL),dn=Math.abs(nR-nL);
  if(dm<=0||dn<=0||dm<=dn)return null;
  const dm2=dm*dm,dn2=dn*dn,diffSq=dm2-dn2;
  return {m,n,mL,mR,dm,nL,nR,dn,dm2,dn2,diffSq};
}

function newtonStats(record){
  const valid=ringPairs.map((_,i)=>measuredPair(record,i)).filter(Boolean);
  if(!valid.length)return null;
  const count=valid.length;
  const meanDiffSq=valid.reduce((s,p)=>s+p.diffSq,0)/count;
  const lambdaNm=Number(record?.wavelength)||589.3;
  const lambdaMm=lambdaNm*1e-6;
  const deltaM=0.1,deltaN=0.1,deltaLambda=0.2;
  const mMinusN=30;
  const radiusMean=meanDiffSq/(4*mMinusN*lambdaMm);

  let sigmaDiffSq=0,relUncertainty=0,absUncertainty=0;
  if(count>=2){
    const sumSq=valid.reduce((s,p)=>s+Math.pow(p.diffSq-meanDiffSq,2),0);
    sigmaDiffSq=Math.sqrt(sumSq/(count-1));
    const term1=Math.pow(deltaLambda/lambdaNm,2);
    const term2=Math.pow(1/mMinusN,2)*(deltaM*deltaM+deltaN*deltaN);
    const term3=Math.pow(sigmaDiffSq/meanDiffSq,2);
    relUncertainty=Math.sqrt(term1+term2+term3);
    absUncertainty=radiusMean*relUncertainty;
  }
  return {valid,count,meanDiffSq,lambdaNm,lambdaMm,radiusMean,sigmaDiffSq,relUncertainty,absUncertainty};
}

function newtonSummary(record){
  const st=newtonStats(record);
  if(!st)return [];
  const lines=[
    `有效环对 ${st.count} / 6 组；逐差平均值 (d_m² − d_n²)̄ = ${st.meanDiffSq.toFixed(2)} mm²`,
    `平均曲率半径 R̄ = ${st.meanDiffSq.toFixed(2)} / (4 × 30 × ${(st.lambdaMm).toExponential(4)}) = ${st.radiusMean.toFixed(1)} mm`
  ];
  if(st.count>=2){
    lines.push(`A 类不确定度分量 Δ(d_m²−d_n²) = ${st.sigmaDiffSq.toFixed(2)} mm²`);
    lines.push(`相对不确定度 Δ_R / R = ${(st.relUncertainty*100).toFixed(2)}%（${st.relUncertainty.toFixed(4)}），绝对不确定度 Δ_R = ${st.absUncertainty.toFixed(1)} mm`);
    lines.push(`标准结果表达：R = (${Math.round(st.radiusMean)} ± ${Math.ceil(st.absUncertainty)}) mm`);
  }else{
    lines.push("至少填写 2 组有效环对后可计算样品标准偏差与不确定度。");
  }
  return lines;
}

function drawRingsPlot(target,record){
  const st=newtonStats(record);
  if(!st){target.textContent="填写至少一组完整环对数据后显示 d_k² − k 线性关系图。";return;}
  const pts=[];
  for(const p of st.valid){
    pts.push({k:p.n,d2:p.dn2,group:"n"});
    pts.push({k:p.m,d2:p.dm2,group:"m"});
  }
  const maxD2=Math.max(120,Math.ceil(Math.max(...pts.map(p=>p.d2))/20)*20);
  const x=k=>72+(k-10)*(520/45);
  const y=d2=>225-(d2/maxD2)*185;
  let svg=`<svg viewBox="0 0 660 275" role="img" aria-label="暗环直径平方 d_k^2 与级次 k 的线性关系图">
    <path d="M68 25V225H615" fill="none" stroke="#485b53" stroke-width="1.5"/>
    <text x="10" y="20">d_k² / mm²</text><text x="530" y="264">暗环级次 k</text>`;
  for(let j=0;j<=4;j++){
    const v=Math.round(maxD2*j/4);
    svg+=`<text x="12" y="${y(v)+4}">${v}</text>`;
  }
  for(const k of [15,20,30,40,45,50]){
    svg+=`<text x="${x(k)-8}" y="246">${k}</text>`;
  }
  // Linear regression line
  const mx=pts.reduce((s,p)=>s+p.k,0)/pts.length;
  const my=pts.reduce((s,p)=>s+p.d2,0)/pts.length;
  const num=pts.reduce((s,p)=>s+(p.k-mx)*(p.d2-my),0);
  const den=pts.reduce((s,p)=>s+(p.k-mx)*(p.k-mx),0)||1;
  const slope=num/den,intercept=my-slope*mx;
  svg+=`<line x1="${x(14)}" y1="${y(slope*14+intercept)}" x2="${x(51)}" y2="${y(slope*51+intercept)}" stroke="#9ab5a7" stroke-dasharray="5 4" stroke-width="1.5"/>`;
  for(const p of pts){
    const color=p.group==="m"?"#19715b":"#b86419";
    svg+=`<circle cx="${x(p.k)}" cy="${y(p.d2)}" r="4.5" fill="${color}"/>`;
  }
  svg+="</svg><p>橙色点为 n 组（15–20 环），绿色点为 m 组（45–50 环），虚线为线性拟合趋势线（斜率 ≈ 4Rλ = "+slope.toFixed(3)+" mm²/环）。</p>";
  target.innerHTML=svg;
}
