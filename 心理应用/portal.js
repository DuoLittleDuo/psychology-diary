// Pause before navigation, including the way back to the pet in an embedded page.
function pausePageMedia(){
  for(const media of document.querySelectorAll('audio,video')) media.pause();
}
window.addEventListener('pagehide',pausePageMedia);
document.addEventListener('visibilitychange',()=>{if(document.hidden)pausePageMedia();});
document.addEventListener('play',e=>{
  if(document.hidden && e.target instanceof HTMLMediaElement)e.target.pause();
},true);
function pauseOnLink(event){
  if(event.target.closest('a[href]:not([download])'))pausePageMedia();
}
document.addEventListener('click',pauseOnLink,true);
document.addEventListener('auxclick',e=>{if(e.button===1)pauseOnLink(e);},true);

// File tabs cannot read each other's DOM. Exchange only internal requests.
if (window.parent!==window) {
  document.documentElement.classList.add('embedded');
  window.addEventListener('message',event=>{
    if(event.source===parent && event.data?.app==='xq' && event.data.action==='pause-media')pausePageMedia();
  });
  document.addEventListener('click',function(event){
    const a=event.target.closest('a[href="桌宠.html"]');
    if(!a || event.ctrlKey || event.metaKey)return;
    event.preventDefault();
    window.parent.postMessage({app:'xq',page:'home'},'*');
  });
}
function goHome(){
  pausePageMedia();
  if(parent!==window) parent.postMessage({app:'xq',page:'home'},'*');
  else location.href='桌宠.html';
}
function carryToDiary(from,title,body) {
  try {
    const uid=JSON.parse(localStorage.getItem('xq.diary.v6'))?.session;
    localStorage.setItem('xq.inspiration.v1',JSON.stringify({uid,from,title,body,ts:Date.now()}));
  } catch {
    window.alert('浏览器存储不足，请先保留文字。');
    return;
  }
  location.href='写日记.html?from='+from;
}

// Keep both editors unchanged until the complete, private draft has been written.
function importInspiration(uid,saveDraft,restoreDraft,toast){
  const from=new URLSearchParams(location.search).get('from');
  if(from!=='focus' && from!=='adventure')return;
  const key='xq.inspiration.v1';
  let entry;
  try { entry=JSON.parse(localStorage.getItem(key)); }
  catch { toast('暂时无法读取灵感，请稍后重试'); return; }
  if(!entry || entry.from!==from || (entry.uid && entry.uid!==uid) ||
     !Number.isFinite(entry.ts) || Date.now()-entry.ts>=1800000 ||
     typeof entry.title!=='string' || typeof entry.body!=='string')return;
  const title=document.getElementById('dTitle'), body=document.getElementById('dBody');
  const combined=[body.value,entry.body].filter(Boolean).join('\n\n');
  if(combined.length>body.maxLength){
    toast('合并后正文太长，原草稿未改动。请缩短内容后再带入。');
    return;
  }
  if(!saveDraft(title.value || entry.title.slice(0,title.maxLength),combined,'private')){
    toast('草稿保存失败，原文和灵感已保留。请检查浏览器存储空间。');
    return;
  }
  restoreDraft();
  try { localStorage.removeItem(key); }
  catch { toast('草稿已保存，临时灵感未清除，请勿重复带入'); return; }
  toast('已带入草稿，写完再保存吧');
}

// Retry with the latest state, including changes made while storage was unavailable.
function createProgressSaver(key,state,label,dialog){
  const banners=[document.body,dialog].filter(Boolean).map(parent=>{
    const banner=document.createElement('div');
    banner.className='xq-save-warning';
    banner.hidden=true;
    banner.setAttribute('role','alert');
    const message=document.createElement('span');
    message.textContent=label+'保存失败，最新进度仅在当前页。请检查存储空间，重试成功后再离开。';
    const retry=document.createElement('button');
    retry.type='button';
    retry.textContent='重试保存';
    retry.onclick=save;
    banner.append(message,retry);
    parent.append(banner);
    return banner;
  });
  function save(){
    try { localStorage.setItem(key,JSON.stringify(state)); }
    catch {
      for(const banner of banners)banner.hidden=false;
      return false;
    }
    for(const banner of banners)banner.hidden=true;
    return true;
  }
  return save;
}
