'use strict';
const express = require('express');
const { rateLimit } = require('express-rate-limit');
const compression = require('compression');
const path = require('node:path');
const fs = require('node:fs');
const { randomBytes } = require('node:crypto');
const api = require('./api');
const root = path.resolve(__dirname, '..');
const home = '/心理应用/桌宠.html';
const pages = new Map(['桌宠','写日记','拼贴手账','专注模式','探险模式'].map(page =>
  ['/心理应用/' + page + '.html', '心理应用/' + page + '.html']));
pages.set('/only地球任务簿-环游谜境/earth.html','only地球任务簿-环游谜境/earth.html');
const css = '<link rel="icon" href="/心理应用/assets/earth.webp"><link rel="stylesheet" href="/心理应用/cloud.css">';
const login = '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">' +
  '<meta name="viewport" content="width=device-width,initial-scale=1"><title>登录 · 小球心事簿</title>' +
  css + '<script src="/心理应用/cloud.js" defer></script></head><body><noscript>请启用 JavaScript。</noscript></body></html>';

function authenticatedPage(source, state, nonce) {
  // Keep diary text inert, even if a title contains an HTML closing tag.
  const data = JSON.stringify(state).replace(/</g, '\\u003c');
  const boot = css + '<script id="xqBootstrap" type="application/json">' + data +
    '</script><script src="/心理应用/cloud.js"></script>' +
    '<script nonce="' + nonce + '">if (!window.XQCloud) { window.stop(); ' +
    'document.documentElement.textContent = "同步模块加载失败，请刷新页面后重试。"; }</script>';
  return source.replace(/<script(\s|>)/gi, '<script nonce="' + nonce + '"$1')
    .replace(/<meta charset="utf-8"\s*\/?>/i, tag => tag + boot);
}

async function createApp(pool) {
  await api.initSchema(pool);
  const app = express();
  app.disable('x-powered-by');
  app.disable('etag');
  if (process.env.RENDER === 'true' || process.env.NODE_ENV === 'production') {
    app.set('trust proxy', 1);
  }
  const templates = new Map(Array.from(pages, ([url,file]) => [url,fs.readFileSync(path.join(root,file),'utf8')]));
  app.use((req,res,next) => {
    res.set({'X-Content-Type-Options':'nosniff', 'X-Frame-Options':'SAMEORIGIN',
      'Referrer-Policy':'no-referrer','Cache-Control':'private, no-store',
      'Cross-Origin-Resource-Policy':'same-origin'});
    next();
  });
  app.use(compression());
  app.get('/healthz', async (_req,res) => {
    try { await pool.query('SELECT 1'); res.json({ok:true}); }
    catch { res.status(503).json({ok:false}); }
  });
  app.use('/api', (req,res,next) => {
    if (!['GET','HEAD'].includes(req.method)) {
      const origin = req.get('origin');
      if ((origin && origin !== req.protocol + '://' + req.get('host')) ||
          (req.get('sec-fetch-site') && req.get('sec-fetch-site') !== 'same-origin')) {
        return res.status(403).json({error:'仅允许从本站发起操作。'});
      }
      if (!req.is('application/json') && !(origin && req.path === '/logout')) {
        return res.status(415).json({error:'请求必须使用 JSON。'});
      }
    }
    next();
  });
  app.use(['/api/login','/api/register'], rateLimit({
    windowMs: 15 * 60 * 1000, limit: 20, skipSuccessfulRequests:true,
    standardHeaders:'draft-7', legacyHeaders:false, message:{error:'尝试次数过多，请稍后重试。'}
  }), express.json({limit:'4kb'}));
  app.use('/api/register',rateLimit({windowMs:60*60*1000,limit:12,legacyHeaders:false,
    message:{error:'此网络注册次数过多，请稍后再试。'}}));
  app.use('/api', express.json({limit:'10mb'}), api(pool),
    (_req,res) => res.status(404).json({error:'未找到接口。'}));
  app.get(['/','/index.html'], (_req,res) => res.redirect(encodeURI(home)));
  app.use(async (req,res,next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next();
    let url;
    try { url = decodeURIComponent(req.path); } catch { return res.sendStatus(400); }
    if (templates.has(url)) {
      const state = await api.getState(pool,req);
      const nonce = randomBytes(18).toString('base64');
      res.set('Content-Security-Policy', [
        "default-src 'self'", "script-src 'self' 'nonce-" + nonce + "'",
        "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob:",
        "media-src 'self' blob: data:", "connect-src 'self' https:", "object-src 'none'",
        "base-uri 'none'", "frame-ancestors 'self'", "form-action 'self'"
      ].join('; '));
      return res.type('html').send(state ? authenticatedPage(templates.get(url),state,nonce) : login);
    }
    // Do not publish repository roots, historical exports, source documents or .env.
    const asset = /^\/心理应用\/(?:[\w-]+\.(?:css|js)|assets\/(?:[\w-]+\/)*[\w-]+\.(?:webp|jpg|png|mp4|js))$/u;
    const earth = /^\/only地球任务簿-环游谜境\/(?:(?:game|aurora)\.js|styles\.css|aurora\/[\w-]+\.(?:webp|sculta))$/u;
    if (!asset.test(url) && !earth.test(url) && url !== '/心理应用/鼠标特效.js') return next();
    res.set('Cache-Control',url.endsWith('.js') || url.endsWith('.css') ?
      'public, max-age=0, must-revalidate' : 'public, max-age=86400');
    res.sendFile(url.slice(1),{root,dotfiles:'deny'});
  });
  app.use((_req,res) => res.status(404).type('text').send('页面不存在。'));
  app.use((err,_req,res,next) => {
    if (res.headersSent) return next(err);
    const status = [400,403,404,413,415].includes(err.status) ? err.status : 500;
    if (status === 500) console.error('服务请求失败',err.code || err.name);
    res.status(status).json({error:status===413 ? '同步内容过大，请减少配图。' :
      status===500 ? '服务暂时不可用，请稍后重试。' : '无法处理该请求。'});
  });
  return app;
}
module.exports = {createApp};
