/* 鼠标移动特效 · 萤火星尘版：暖萤呼吸光球 + 四角星芒 + 点击光晕涟漪，贴合《小球心事簿》的星夜 / 嫩芽主题。
   触屏设备或系统开启“减少动态效果”时自动关闭。 */
(function () {
  'use strict';
  if (window.__cursorFx) return;
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) return;

  /* 主题配色：暖萤黄 / 嫩芽绿 / 星夜蓝 / 月光白。改这里即可整体调风格 */
  var CFG = {
    colors: ['#fde68a', '#d9f99d', '#a5c8ff', '#bef264', '#fde68a', '#ffffff'],
    starColor: '#fffbe6',
    coreR: 15, coreA: 0.55,
    haloR: 34, haloA: 0.16, haloColor: '#dce8b4',
    rate: 22, size: [1.8, 3.0], life: [1000, 1700],
    vy: [-0.022, 0.004], twinkle: [0.005, 0.009],
    burst: 7, burstSpeed: [0.04, 0.12],
    starChance: 0.26,
    rippleR: [7, 46], rippleLife: 640
  };

  var cv = document.createElement('canvas');
  cv.id = 'cursorFx';
  cv.setAttribute('aria-hidden', 'true');
  cv.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:2147483000';
  document.body.appendChild(cv);
  var ctx = cv.getContext('2d');
  var W = 0, H = 0, dpr = 1;

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();
  window.addEventListener('resize', resize);

  var parts = [], ripples = [], MAX = 140, MAX_RIPPLES = 6;
  var last = null, target = null, core = null, halo = null;
  var running = false, lastTs = 0, paused = false;

  function rand(a, b) { return a + Math.random() * (b - a); }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function rgba(hex, a) {
    var n = parseInt(hex.slice(1), 16);
    return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
  }

  function spawn(x, y, o) {
    if (parts.length >= MAX) parts.shift();
    o = o || {};
    var life = rand(CFG.life[0], CFG.life[1]);
    parts.push({
      x: x, y: y,
      vx: o.vx != null ? o.vx : rand(-0.02, 0.02),
      vy: o.vy != null ? o.vy : rand(CFG.vy[0], CFG.vy[1]),
      life: life, max: life,
      size: o.size != null ? o.size : rand(CFG.size[0], CFG.size[1]),
      color: o.color || pick(CFG.colors),
      star: o.star != null ? o.star : Math.random() < CFG.starChance,
      phase: rand(0, Math.PI * 2),
      blink: rand(CFG.twinkle[0], CFG.twinkle[1])
    });
  }

  function start() {
    if (!running) { running = true; lastTs = 0; requestAnimationFrame(frame); }
  }

  /* 发光小球：亮白暖核 + 主题色柔光外圈 */
  function drawGlow(r, color, alpha) {
    var g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
    g.addColorStop(0, 'rgba(255,255,255,' + (0.95 * alpha) + ')');
    g.addColorStop(0.2, rgba(color, 0.75 * alpha));
    g.addColorStop(0.55, rgba(color, 0.28 * alpha));
    g.addColorStop(1, rgba(color, 0));
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
  }

  /* 四角星芒：两片细长的菱形交叉，像随手的星光 */
  function drawStar(r, color, alpha) {
    ctx.fillStyle = rgba(color, alpha);
    ctx.beginPath();
    var s = r * 0.9, w = r * 0.16;
    ctx.moveTo(0, -s); ctx.quadraticCurveTo(w, -w, s, 0);
    ctx.quadraticCurveTo(w, w, 0, s); ctx.quadraticCurveTo(-w, w, -s, 0);
    ctx.quadraticCurveTo(-w, -w, 0, -s);
    ctx.fill();
  }

  function frame(ts) {
    if (!lastTs) lastTs = ts;
    var dt = Math.min(48, ts - lastTs) || 16;
    lastTs = ts;
    ctx.clearRect(0, 0, W, H);

    /* 双层延迟光晕：紧凑亮核跟得紧，更大更淡的光晕慢半拍 */
    if (target) {
      if (!core) core = { x: target.x, y: target.y };
      if (!halo) halo = { x: target.x, y: target.y };
      var kc = Math.min(1, dt / 85);
      core.x += (target.x - core.x) * kc;
      core.y += (target.y - core.y) * kc;
      var kh = Math.min(1, dt / 190);
      halo.x += (target.x - halo.x) * kh;
      halo.y += (target.y - halo.y) * kh;

      var g1 = ctx.createRadialGradient(core.x, core.y, 0, core.x, core.y, CFG.coreR);
      g1.addColorStop(0, 'rgba(255,255,255,' + CFG.coreA + ')');
      g1.addColorStop(0.5, rgba(CFG.colors[0], CFG.coreA * 0.5));
      g1.addColorStop(1, rgba(CFG.colors[0], 0));
      ctx.fillStyle = g1;
      ctx.beginPath(); ctx.arc(core.x, core.y, CFG.coreR, 0, Math.PI * 2); ctx.fill();

      var g2 = ctx.createRadialGradient(halo.x, halo.y, 0, halo.x, halo.y, CFG.haloR);
      g2.addColorStop(0, rgba(CFG.haloColor, CFG.haloA));
      g2.addColorStop(1, rgba(CFG.haloColor, 0));
      ctx.fillStyle = g2;
      ctx.beginPath(); ctx.arc(halo.x, halo.y, CFG.haloR, 0, Math.PI * 2); ctx.fill();

      /* 核心处一颗很淡的小星，像光标在眨眼 */
      var tw = 0.55 + 0.45 * Math.sin(ts * 0.004);
      ctx.save(); ctx.translate(core.x, core.y); drawStar(CFG.coreR * 1.25, CFG.starColor, 0.35 + 0.3 * tw); ctx.restore();
    }

    /* 点击涟漪：一圈向外晕开的星光 */
    for (var r = ripples.length - 1; r >= 0; r--) {
      var rp = ripples[r];
      rp.age += dt;
      if (rp.age >= rp.life) { ripples.splice(r, 1); continue; }
      var rk = rp.age / rp.life;
      var ease = 1 - Math.pow(1 - rk, 3);
      var rr = CFG.rippleR[0] + (CFG.rippleR[1] - CFG.rippleR[0]) * ease;
      var ra = (1 - rk) * 0.55;
      ctx.save();
      ctx.strokeStyle = rgba(rp.color, ra);
      ctx.lineWidth = 1.8 * (1 - rk * 0.6);
      ctx.beginPath(); ctx.arc(rp.x, rp.y, rr, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }

    for (var i = parts.length - 1; i >= 0; i--) {
      var p = parts[i];
      p.life -= dt;
      if (p.life <= 0) { parts.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      var k = Math.min(1, p.life / p.max);
      var fade = Math.min(1, (1 - k) * 5) * Math.min(1, k * 2.5);
      var flicker = 0.7 + 0.3 * Math.sin(p.phase + ts * p.blink);
      var size = p.size * 2.2;
      ctx.save();
      ctx.translate(p.x, p.y);
      if (p.star) {
        drawGlow(size * 0.55, p.color, fade * flicker * 0.6);
        ctx.rotate(p.phase * 0.5 + ts * 0.0012);
        drawStar(size * 1.7, CFG.starColor, fade * flicker * 0.9);
      } else {
        drawGlow(size, p.color, fade * flicker);
      }
      ctx.restore();
    }

    if (paused) { running = false; lastTs = 0; return; }
    if (parts.length || ripples.length || target) requestAnimationFrame(frame);
    else { running = false; lastTs = 0; ctx.clearRect(0, 0, W, H); }
  }

  document.addEventListener('visibilitychange', function () {
    paused = document.hidden;
    if (!paused && target) start();
  });

  window.addEventListener('pointermove', function (e) {
    if (e.pointerType === 'touch') return;
    var x = e.clientX, y = e.clientY;
    target = { x: x, y: y };
    if (!last) { last = { x: x, y: y }; start(); return; }
    var dx = x - last.x, dy = y - last.y;
    var dist = Math.sqrt(dx * dx + dy * dy);
    if (dist < CFG.rate) return;
    var steps = Math.max(1, Math.min(6, Math.floor(dist / CFG.rate)));
    for (var i = 1; i <= steps; i++) {
      var t = i / steps;
      spawn(last.x + dx * t, last.y + dy * t);
    }
    last = { x: x, y: y };
    start();
  }, { passive: true });

  window.addEventListener('pointerdown', function (e) {
    if (e.pointerType === 'touch') return;
    for (var i = 0; i < CFG.burst; i++) {
      var a = (Math.PI * 2 * i) / CFG.burst + rand(-0.22, 0.22);
      var sp = rand(CFG.burstSpeed[0], CFG.burstSpeed[1]);
      spawn(e.clientX, e.clientY, { vx: Math.cos(a) * sp, vy: Math.sin(a) * sp });
    }
    if (ripples.length >= MAX_RIPPLES) ripples.shift();
    ripples.push({ x: e.clientX, y: e.clientY, age: 0, life: CFG.rippleLife, color: pick(['#fde68a', '#bfe8c9', '#a5c8ff']) });
    start();
  }, { passive: true });

  window.__cursorFx = {
    count: function () { return parts.length + ripples.length; }
  };
})();
