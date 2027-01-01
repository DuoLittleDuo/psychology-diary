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
