/* 鼠标移动特效：柔和光晕 + 星点/爱心拖尾 + 点击绽放。触屏设备或系统开启“减少动态效果”时自动关闭。 */
(function () {
  'use strict';
  if (window.__cursorFx) return;
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) return;

  var COLORS = ['#8fbde8', '#93d5b4', '#ffc98a', '#f5a8bf', '#b9a8ee', '#7ec7d9'];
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

  var parts = [], MAX = 240;
  var last = null, target = null, glow = null;
  var running = false, lastTs = 0;

  function rand(a, b) { return a + Math.random() * (b - a); }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function rgba(hex, a) {
    var n = parseInt(hex.slice(1), 16);
    return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
  }

  function spawn(x, y, o) {
    o = o || {};
    if (parts.length >= MAX) parts.shift();
    var life = o.life || rand(420, 820);
    parts.push({
      type: o.type || 'dot', x: x, y: y,
      vx: o.vx != null ? o.vx : rand(-0.05, 0.05),
      vy: o.vy != null ? o.vy : rand(-0.14, 0.02),
      g: o.type === 'star' || o.type === 'heart' ? 0.0002 : 0.00012,
      life: life, max: life,
      size: o.size || 5,
      rot: rand(0, Math.PI * 2), vr: rand(-0.003, 0.003),
      color: o.color || pick(COLORS)
    });
  }

  function start() {
    if (!running) { running = true; lastTs = 0; requestAnimationFrame(frame); }
  }

  function drawStar(s) {
    ctx.beginPath();
    for (var i = 0; i < 8; i++) {
      var rad = i % 2 === 0 ? s : s * 0.34;
      var a = i * Math.PI / 4 - Math.PI / 2;
      if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
      else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    ctx.closePath();
    ctx.fill();
  }
  function drawHeart(s) {
    ctx.beginPath();
    ctx.moveTo(0, s * 0.42);
    ctx.bezierCurveTo(-s * 0.95, -s * 0.12, -s * 0.62, -s * 0.95, 0, -s * 0.42);
    ctx.bezierCurveTo(s * 0.62, -s * 0.95, s * 0.95, -s * 0.12, 0, s * 0.42);
    ctx.closePath();
    ctx.fill();
  }

  function frame(ts) {
    if (!lastTs) lastTs = ts;
    var dt = Math.min(48, ts - lastTs) || 16;
    lastTs = ts;
    ctx.clearRect(0, 0, W, H);

    if (target && glow) {
      var k = Math.min(1, dt / 90);
      glow.x += (target.x - glow.x) * k;
      glow.y += (target.y - glow.y) * k;
      var gr = ctx.createRadialGradient(glow.x, glow.y, 0, glow.x, glow.y, 46);
      gr.addColorStop(0, 'rgba(143,189,232,0.20)');
      gr.addColorStop(1, 'rgba(143,189,232,0)');
      ctx.fillStyle = gr;
      ctx.beginPath();
      ctx.arc(glow.x, glow.y, 46, 0, Math.PI * 2);
      ctx.fill();
    }

    for (var i = parts.length - 1; i >= 0; i--) {
      var p = parts[i];
      p.life -= dt;
      if (p.life <= 0) { parts.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.vy += p.g * dt;
      p.rot += p.vr * dt;
      var kk = p.life / p.max;
      var alpha = Math.min(1, (1 - kk) * 8) * Math.min(1, kk * 1.6);
      ctx.save();
      ctx.translate(p.x, p.y);
      if (p.type === 'dot') {
        var r = p.size * (0.55 + 0.45 * kk) * 2;
        var dg = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
        dg.addColorStop(0, rgba(p.color, 0.95 * alpha));
        dg.addColorStop(0.45, rgba(p.color, 0.5 * alpha));
        dg.addColorStop(1, rgba(p.color, 0));
        ctx.fillStyle = dg;
        ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.globalAlpha = alpha * 0.95;
        ctx.fillStyle = p.color;
        ctx.rotate(p.rot);
        var s = p.size * (0.5 + 0.5 * kk);
        if (p.type === 'star') drawStar(s);
        else drawHeart(s);
      }
      ctx.restore();
    }

    if (parts.length) requestAnimationFrame(frame);
    else { running = false; lastTs = 0; ctx.clearRect(0, 0, W, H); }
  }

  window.addEventListener('pointermove', function (e) {
    if (e.pointerType === 'touch') return;
    var x = e.clientX, y = e.clientY;
    target = { x: x, y: y };
    if (!glow) glow = { x: x, y: y };
    if (!last) { last = { x: x, y: y }; return; }
    var dx = x - last.x, dy = y - last.y;
    var dist = Math.sqrt(dx * dx + dy * dy);
    if (dist < 5) return;
    var steps = Math.max(1, Math.min(14, Math.floor(dist / 9)));
    for (var i = 1; i <= steps; i++) {
      var t = i / steps;
      var px = last.x + dx * t, py = last.y + dy * t;
      spawn(px, py, { type: 'dot', size: rand(2.6, 5.2) });
      var r = Math.random();
      if (r < 0.10) spawn(px, py, { type: 'star', size: rand(7, 11), life: rand(520, 900), vy: rand(-0.09, -0.02) });
      else if (r < 0.155) spawn(px, py, { type: 'heart', size: rand(8, 12), life: rand(700, 1050), vy: rand(-0.10, -0.03) });
    }
    last = { x: x, y: y };
    start();
  }, { passive: true });

  window.addEventListener('pointerdown', function (e) {
    if (e.pointerType === 'touch') return;
    for (var i = 0; i < 12; i++) {
      var a = (Math.PI * 2 * i) / 12 + rand(-0.22, 0.22);
      var sp = rand(0.10, 0.34);
      spawn(e.clientX, e.clientY, {
        type: i % 3 === 0 ? 'heart' : (i % 3 === 1 ? 'star' : 'dot'),
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 0.04,
        life: rand(480, 820), size: i % 3 === 2 ? rand(3, 5) : rand(6, 10)
      });
    }
    start();
  }, { passive: true });

  window.__cursorFx = { count: function () { return parts.length; } };
})();
