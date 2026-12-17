"use strict";

(()=>{
  if(!profile)return;
  const format="newton-draft-backup-1";
  const status=by("draftStatus");
  const picker=by("draftFile");
  const noticeKey="newton-restored:"+profile.number;
  const isObject=value=>value!==null&&typeof value==="object"&&!Array.isArray(value);
  const isText=value=>typeof value==="string";
  const isHistory=list=>Array.isArray(list)&&list.every(item=>isObject(item)&&isText(item.value)&&typeof item.ok==="boolean");

  function indexedValues(value,check){
    if(value==null)return true;
    return (isObject(value)||Array.isArray(value))&&Object.entries(value).every(
      ([key,item])=>/^\d+$/.test(key)&&(item===null||check(item))
    );
  }

  function validDraft(d){
    return isObject(d)&&isText(d.id)&&d.id.length>0
      &&Number.isSafeInteger(d.version)&&d.version>=0
      &&isText(d.student)&&isObject(d.identity)&&isText(d.identity.number)
      &&isText(d.analysis)&&(d.materialText==null||isText(d.materialText))
      &&(d.extensionDiscussion==null||isText(d.extensionDiscussion))
      &&(d.extensionWatched==null||(isObject(d.extensionWatched)&&Object.entries(d.extensionWatched).every(
        ([key,seconds])=>Object.hasOwn(extensionLab.names,key)&&Number.isInteger(seconds)&&seconds>=0&&seconds<=extensionLab.duration)))
      &&Array.isArray(d.attempts)&&d.attempts.length===lessons.length&&d.attempts.every(isHistory)
      &&indexedValues(d.responses,answers=>Array.isArray(answers)&&answers.every(v=>v===null||isText(v)))
      &&(d.referenceViews==null||(isObject(d.referenceViews)&&Object.entries(d.referenceViews).every(([id,v])=>/^[0-6]$/.test(id)&&v===true)))
      &&indexedValues(d.reflections,isText)&&indexedValues(d.prepChecks,isHistory)
      &&indexedValues(d.quizInputs,v=>isText(v)||Number.isFinite(v))
      &&(d.lastStage==null||(Number.isInteger(d.lastStage)&&d.lastStage>=0&&d.lastStage<stageNames.length))
      &&(d.measurementMode==null||["real","demo"].includes(d.measurementMode))
      &&[d.figure,d.sketch,d.material].every(v=>v==null||v===""||(isText(v)&&/^data:image\/(?:png|jpeg|webp);base64,[\w+/=]+$/.test(v)))
      &&(d.review==null||(isObject(d.review)&&isText(d.review.comment)));
  }

  function validMeasurement(m){
    return m===null||(isObject(m)&&Array.isArray(m.raw)&&m.raw.length===ringPairs.length
      &&m.raw.every(row=>Array.isArray(row)&&row.length===4&&row.every(v=>isText(v)||Number.isFinite(v)))
      &&["instrument","ringId","wavelength","major","labDate","procedurePlan","work","note"].every(key=>m[key]==null||isText(m[key]))
      &&["diffSq","radiusInput"].every(key=>m[key]==null||isText(m[key])||Number.isFinite(m[key]))
      &&(m.pick==null||/^[0-5]$/.test(String(m.pick))));
  }

  by("backupDraft").onclick=()=>{
    try{
      const {measurements,restoreId,...work}=draft;
      const savedAt=new Date().toISOString();
      const backup={format,savedAt,draft:work,measurements:{real:measurementSnapshot("real"),demo:measurementSnapshot("demo")}};
      download(backup,profile.number+"-牛顿环草稿-"+savedAt.replace(/[:.]/g,"-")+".json");
      status.textContent="已生成草稿备份。换设备后用同一学号登录，选择「恢复草稿」打开此文件。";
    }catch{
      status.textContent="读取草稿失败，请保留当前页面后重试。";
    }
  };

  by("restoreDraft").onclick=()=>picker.click();
  picker.onchange=async()=>{
    const file=picker.files[0];if(!file)return;
    picker.value="";
    try{
      let backup;
      try{backup=JSON.parse(await file.text());}
      catch{throw Error("文件无法读取，请重新选择下载的草稿备份 JSON。");}
      if(backup?.format!==format)throw Error("请选择用「备份草稿」下载的 JSON 文件。");
      if(!validDraft(backup.draft)||!isObject(backup.measurements)||
         !validMeasurement(backup.measurements.real)||!validMeasurement(backup.measurements.demo)||
         !isText(backup.savedAt)||!Number.isFinite(Date.parse(backup.savedAt))){
        throw Error("备份内容不完整，请重新选择完整的草稿备份。");
      }
      const work=backup.draft;
      if(work.identity.number!==profile.number)throw Error("备份学号与当前学号不符，请登录备份所属学号后恢复。");
      const savedAt=new Date(backup.savedAt).toLocaleString("zh-CN");
      if(!window.confirm("恢复学号 "+profile.number+" 于 "+savedAt+" 备份的草稿？\n本机该学号的作答、图像和测量记录将被替换。")){
        status.textContent="已取消恢复。";return;
      }
      const restored={...work,student:profile.student,measurements:backup.measurements,restoreId:crypto.randomUUID()};
      try{localStorage.setItem(draftKey,JSON.stringify(restored));}
      catch{throw Error("恢复未完成，原草稿已保留。请检查浏览器存储空间或更换设备重试。");}
      try{sessionStorage.setItem(noticeKey,"1");}catch{}
      history.replaceState(null,"",stepHash(work.lastStage??0));
      location.reload();
    }catch(error){
      status.textContent=error.message;
    }
  };

  window.addEventListener("storage",event=>{
    if(event.key===draftKey&&event.newValue&&JSON.parse(event.newValue).restoreId!==draft.restoreId)location.reload();
  });
  if(sessionStorage.getItem(noticeKey)){
    status.textContent="草稿已恢复，可以继续填写。";
    sessionStorage.removeItem(noticeKey);
  }
})();
