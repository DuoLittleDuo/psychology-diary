// File tabs cannot read each other's DOM. Exchange only internal navigation requests.
if (window.parent!==window) {
  document.documentElement.classList.add('embedded');
  document.addEventListener('click',function(event){
    const a=event.target.closest('a[href="桌宠.html"]');
    if(!a || event.ctrlKey || event.metaKey)return;
    event.preventDefault();
    window.parent.postMessage({app:'xq',page:'home'},'*');
  });
}
function goHome(){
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
