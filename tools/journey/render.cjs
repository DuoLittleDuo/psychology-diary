// Offline renderer. Set THREE_LIB to three.min.js (r160), FFMPEG to an ffmpeg binary.
// node tools/journey/render.cjs snow lake ...   (no arguments renders all eight)
const { chromium } = require('playwright');
const path = require('node:path');
const fs = require('node:fs');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const groups = {snow:'Alpine', aurora:'Alpine', forest:'Alpine', lake:'Coast', island:'Coast', city:'Sunlands', desert:'Sunlands', terrace:'Sunlands'};
const env = process.env;
const width = +(env.WIDTH || 1280), fps = +(env.FPS || 24);
// Silent renders go to a separate directory to preserve the final sound mixes.
const dir = path.resolve(env.OUTPUT_DIR || 'journey-renders');
async function render(browser, key) {
  const group = groups[key];
  const start = Date.now(), page = await browser.newPage();
  page.on('pageerror', e => console.error(key, e));
  await page.addScriptTag({path:env.THREE_LIB});
  await page.addScriptTag({path:path.join(__dirname, group.toLowerCase()+'.js')});
  await page.evaluate(({width,key,group,fps})=>{
    const renderer=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
    renderer.setSize(width,width*9/16);
    const scene=new THREE.Scene(), camera=new THREE.PerspectiveCamera(45,16/9,.05,400);
    const update=window['make'+group](scene,camera,key);
    window.capture=i=>{
      update(i/fps);
      renderer.render(scene,camera);
      return renderer.domElement.toDataURL('image/jpeg',.95).split(',')[1];
    };
  },{width,key,group,fps});
  const file = path.join(dir,key);
  const enc=spawn(env.FFMPEG || 'ffmpeg',['-y','-hide_banner','-loglevel','error','-f','image2pipe','-framerate',String(fps),'-vcodec','mjpeg','-i','pipe:0','-c:v','libx264','-threads','4','-preset','veryfast','-crf','19','-movflags','+faststart','-pix_fmt','yuv420p','-an',file+'.mp4'],{windowsHide:true,stdio:['pipe','ignore','inherit']});
  const finished=once(enc,'exit');
  try {
    for (let i=0;i<fps*16;i++){
      const data=Buffer.from(await page.evaluate(i=>window.capture(i),i),'base64');
      if(i===Math.round(1.3*fps)) fs.writeFileSync(file+'.jpg',data);
      if (!enc.stdin.write(data)) await once(enc.stdin,'drain');
      if(i===16 || (i+1)%(fps*4)===0) console.log(key, i+1, (Date.now()-start)/1000);
    }
  } finally {enc.stdin.end();await page.close();}
  if ((await finished)[0]) throw Error(key+' encoding failed');
}
(async()=>{
  fs.mkdirSync(dir,{recursive:true});
  const browser=await chromium.launch({channel:env.BROWSER || 'msedge',headless:true,args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
  try{
    const list=process.argv.slice(2);
    for(const key of list.length ? list : Object.keys(groups)) await render(browser,key);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
