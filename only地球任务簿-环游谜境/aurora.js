'use strict';

const rideGoal = 24;
const jumpDuration = .86;
const rideImages = {};
for (const name of ['sky', 'fir', 'rider', 'coin', 'barrier']) {
  const image = new Image();
  image.src = 'aurora/' + name + '.webp';
  rideImages[name] = image;
}

// Each group has a clear lane of three coins. The gap between groups
// leaves time to cross two lanes even at the highest speed.
function extendTrail(q) {
  const route = [0, -1, 0, 1, -1, 0, -1, 1, 0, 1, -1, 1];
  while (q.nextGroup < q.distance + 115) {
    const lane = route[q.group % route.length];
    for (const offset of [0, 9, 18]) {
      q.items.push({kind: 'coin', lane, at: q.nextGroup + offset});
    }
    for (const other of [-1, 0, 1]) {
      if (other === lane) continue;
      const offset = (q.group + other + 1) % 3 * 5 + 5;
      q.items.push({kind: 'barrier', lane: other, at: q.nextGroup + offset});
    }
    q.nextGroup += 46;
    q.group++;
  }
}

function newRide() {
  const q = {
    id: 1, phase: 'ready', score: 0, errors: 0, clock: 0, distance: 0,
    speed: 0, lane: 0, x: 0, lean: 0, jump: 0, height: 0, immunity: 0,
    group: 0, nextGroup: 10, items: [], bursts: [], tracks: []
  };
  extendTrail(q);
  return q;
}

const ridePreview = newRide();
function currentRide() {
  const q = run?.expedition;
  return q?.id === 1 ? q : null;
}

function updateRideStats(q) {
  $('rideCount').textContent = q.score;
  $('rideProgress').style.width = q.score / rideGoal * 100 + '%';
  $('rideHearts').setAttribute('aria-label', '剩余爱心 ' + (3 - q.errors) + ' 颗');
  for (const [i, heart] of [...$('rideHearts').children].entries()) {
    heart.classList.toggle('empty', i >= 3 - q.errors);
  }
}

function setRidePhase(q, phase) {
  q.phase = phase;
  $('game').dataset.ride = phase;
  $('rideStart').hidden = phase !== 'ready';
  $('ridePause').hidden = phase !== 'riding';
  $('ridePanel').hidden = phase === 'ready' || phase === 'riding';
  if ($('ridePanel').hidden) return;
  const progress = '已收集 ' + q.score + ' / ' + rideGoal + ' 枚金币';
  if (phase === 'paused') {
    $('rideHeading').textContent = '已暂停';
    $('rideSummary').textContent = progress + '。左右换道，向上跳跃，避开路障。';
    $('rideContinue').textContent = '继续追光';
  } else if (phase === 'won') {
    q.speed = 0;
    q.immunity = 0;
    q.lean = 0;
    q.height = 0;
    $('rideHeading').textContent = '追上极光了！';
    const reward = q.reward ? '　线索币 +' + q.reward : '';
    $('rideSummary').textContent = '★'.repeat(3 - q.errors) + '　极光带印记' + reward;
    $('rideContinue').textContent = '返回大厅';
  } else {
    $('rideHeading').textContent = '爱心耗尽';
    $('rideSummary').textContent = progress + '，还差 ' + (rideGoal - q.score) + ' 枚。';
    $('rideContinue').textContent = '再试一次';
  }
  $('rideRestart').hidden = phase === 'lost';
  if (!$('modal').open) $('rideContinue').focus({preventScroll: true});
}

function launchRide() {
  const q = run.expedition = newRide();
  $('snow').setAttribute('aria-label', '雪地摩托跑酷，左右换道，上滑或空格跳跃，收集 ' + rideGoal + ' 枚金币');
  $('ride').hidden = false;
  $('rideGoal').textContent = rideGoal;
  $('rideSpeed').textContent = '0';
  updateRideStats(q);
  setRidePhase(q, 'ready');
  notify('');
}

function closeRide() {
  $('ride').hidden = true;
  delete $('game').dataset.ride;
}

function pauseRide() {
  const q = currentRide();
  if (q?.phase === 'riding') setRidePhase(q, 'paused');
}

function rideAction(action) {
  const q = currentRide();
  if (!q || !$('travel').hidden || $('modal').open) return;
  if (action === 'pause') {
    if (q.phase === 'paused') setRidePhase(q, 'riding');
    else pauseRide();
    return;
  }
  if (q.phase === 'ready') setRidePhase(q, 'riding');
  if (q.phase !== 'riding') return;
  if (action === 'left') q.lane = Math.max(-1, q.lane - 1);
  if (action === 'right') q.lane = Math.min(1, q.lane + 1);
  if (action === 'jump' && !q.jump) q.jump = jumpDuration;
}

function rideKeydown(event) {
  if ($('modal').open || event.ctrlKey || event.altKey || event.metaKey) return;
  const keys = {
    arrowleft: 'left', a: 'left', arrowright: 'right', d: 'right',
    arrowup: 'jump', w: 'jump', ' ': 'jump', p: 'pause', escape: 'pause'
  };
  const action = keys[event.key.toLowerCase()];
  if (!action || (event.key === ' ' && !$('ridePanel').hidden)) return;
  event.preventDefault();
  if (!event.repeat) rideAction(action);
}

function bindRideControls() {
  $('rideStart').onclick = () => rideAction('start');
  $('ridePause').onclick = pauseRide;
  $('rideRestart').onclick = launchRide;
  $('rideContinue').onclick = () => {
    const q = currentRide();
    if (q.done) leave();
    else if (q.phase === 'lost') launchRide();
    else rideAction('pause');
  };
  for (const button of $('ride').querySelectorAll('[data-ride]')) {
    button.onclick = () => rideAction(button.dataset.ride);
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pauseRide();
  });
  let swipe = null;
  $('snow').addEventListener('pointerdown', e => {
    if (currentRide() && e.isPrimary) swipe = {id: e.pointerId, x: e.clientX, y: e.clientY};
  });
  $('snow').addEventListener('pointermove', e => {
    if (swipe?.id !== e.pointerId) return;
    const dx = e.clientX - swipe.x, dy = e.clientY - swipe.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 26) return;
    swipe = null;
    if (Math.abs(dx) > Math.abs(dy)) rideAction(dx < 0 ? 'left' : 'right');
    else if (dy < 0) rideAction('jump');
  });
  $('snow').addEventListener('lostpointercapture', () => { swipe = null; });
}

function advanceRide(q, dt) {
  q.clock += dt;
  q.immunity = Math.max(0, q.immunity - dt);
  q.speed = Math.min(22, 14 + q.distance / 60) * (q.immunity > 1 ? .58 : 1);
  q.distance += q.speed * dt;
  const delta = clamp(q.lane - q.x, -dt * 5, dt * 5);
  q.x += delta;
  q.lean += (delta / (dt * 5) - q.lean) * Math.min(1, dt * 12);
  q.jump = Math.max(0, q.jump - dt);
  const t = q.jump / jumpDuration;
  q.height = 4 * t * (1 - t);
  q.tracks.push({at: q.distance, lane: q.x, air: q.height > .1});
  q.tracks = q.tracks.filter(mark => mark.at > q.distance - 9);
  extendTrail(q);
  q.items = q.items.filter(item => item.at >= q.distance - 7);
  for (const item of q.items) {
    if (item.passed || item.at > q.distance) continue;
    item.passed = true;
    if (Math.abs(item.lane - q.x) > .5) continue;
    if (item.kind === 'coin') {
      item.collected = true;
      q.score++;
      q.bursts.push({lane: item.lane, time: q.clock});
      updateRideStats(q);
      if (q.score === rideGoal) {
        q.reward = recordExpedition(q, 3 - q.errors);
        setRidePhase(q, 'won');
        return;
      }
    } else if (q.height < .38 && !q.immunity) {
      item.hit = true;
      q.errors++;
      q.immunity = 1.8;
      updateRideStats(q);
      if (q.errors === 3) {
        setRidePhase(q, 'lost');
        return;
      }
    }
  }
}

function tickRide(q, dt) {
  const data = context($('snow'));
  if (!data) return;
  if (!$('modal').open && $('travel').hidden) {
    if (q.phase === 'ready' || q.phase === 'won') q.clock += dt;
    // Substeps keep steering and obstacle contact consistent at low frame rates.
    while (dt > 0 && q.phase === 'riding') {
      const step = Math.min(dt, 1 / 60);
      advanceRide(q, step);
      dt -= step;
    }
  }
  const speed = String(Math.round(q.speed * 3.6));
  if ($('rideSpeed').textContent !== speed) $('rideSpeed').textContent = speed;
  if (q.bursts.length) q.bursts = q.bursts.filter(b => q.clock - b.time < .55);
  drawRide(...data, q, q.clock);
}

// Deterministic scenery stays in place as the camera advances down the trail.
function trailNoise(i) {
  const n = Math.sin(i * 69.61 + 12.3) * 9431.89;
  return n - Math.floor(n);
}

// A second moving curtain comes into view as the rider collects coins.
function paintAurora(c, w, horizon, time, progress) {
  const height = horizon * (.32 + progress * .47);
  const ribbon = c.createLinearGradient(0, -height, 0, 0);
  ribbon.addColorStop(0, '#5653ff00');
  ribbon.addColorStop(.53, '#7295ff42');
  ribbon.addColorStop(.9, '#03ffc088');
  ribbon.addColorStop(.97, '#68ffe8ba');
  ribbon.addColorStop(1, '#00ffbc00');
  c.save();
  c.globalCompositeOperation = 'screen';
  c.fillStyle = ribbon;
  const step = Math.max(2, w / 400);
  for (let x = 0; x < w; x += step) {
    const phase = x / w * 8 + time * .38;
    const bottom = horizon * (.41 + .19 * Math.sin(phase) + .05 * Math.sin(phase * 3.2 + time * .5));
    c.globalAlpha = (.12 + progress * .68) * (.76 + .24 * Math.sin(x * .4 + time));
    c.translate(0, bottom);
    c.fillRect(x, -height, step + .5, height);
    c.translate(0, -bottom);
  }
  c.restore();
}

function paintTrail(c, w, h, road, q) {
  const {horizon, depth, unit, center} = road;
  const snow = c.createLinearGradient(0, horizon, 0, h);
  snow.addColorStop(0, '#a8caff');
  snow.addColorStop(.14, '#d6ecff');
  snow.addColorStop(.6, '#90b4f4');
  snow.addColorStop(1, '#6188d0');
  c.fillStyle = snow;
  c.fillRect(0, horizon, w, h - horizon);

  // Use the same perspective for the lane edges, the moving snow and all objects.
  function strip(left, right, color, start = 0, end = 1.8) {
    const points = [];
    for (let i = 0; i <= 20; i++) {
      const s = start + (end - start) * i / 20;
      const x = center(s), y = horizon + depth * s;
      points.push([x + unit * left * s, y]);
      points.unshift([x + unit * right * s, y]);
    }
    shape(c, points, color);
  }
  const groomed = c.createLinearGradient(0, horizon, 0, h);
  groomed.addColorStop(0, '#a3caff');
  groomed.addColorStop(.16, '#bedbff');
  groomed.addColorStop(.68, '#b2d2fc');
  groomed.addColorStop(1, '#7ca6e4');
  strip(-1.56, 1.56, groomed);
  for (const side of [-1, 1]) {
    strip(side * 1.48, side * 1.68, '#edfaff9e');
    strip(side * 1.47, side * 1.5, '#7297ddaf');
    strip(side * .465, side * .535, '#edfaff70');
    strip(side * .475, side * .488, '#789ee49e');
    for (const lane of [-1, 0, 1]) {
      const rut = lane + side * .22;
      strip(rut, rut + .024, '#537ece36');
      strip(rut + .024, rut + .038, '#efffff70');
    }
  }
  for (let i = 0; i < 620; i++) {
    const z = (i * 7.03 + 58 - q.distance % 58) % 58 - 6;
    const s = road.scale(z);
    const lane = (trailNoise(i) - .5) * 7.5;
    const x = center(s) + lane * unit * s, y = horizon + depth * s;
    if (x < 0 || x > w || y > h) continue;
    const width = unit * s * (.005 + trailNoise(i + 4) * .024);
    const dy = width * (i % 4 ? .36 : 1.65) * s;
    const dx = (x - w / 2) / (y - horizon) * dy;
    shape(c, [[x - width, y], [x + dx, y + dy], [x + width, y]],
      i % 3 ? '#f7ffff5c' : '#5379c239');
  }
  for (const side of [-1, 1]) {
    c.beginPath();
    for (const mark of q.tracks) {
      const s = road.scale(mark.at - q.distance - 1.8);
      const x = center(s) + (mark.lane + side * .2) * unit * s;
      const y = horizon + depth * s;
      if (mark.air) c.moveTo(x, y);
      else c.lineTo(x, y);
    }
    c.lineWidth = unit * .043;
    c.strokeStyle = '#3056a26e';
    c.stroke();
  }
}

function paintTrailSide(c, w, road, q) {
  const {horizon, depth, unit, center, scale} = road;
  const first = Math.floor((q.distance - 7) / 6);
  for (let row = first + 24; row >= first; row--) {
    for (const side of [-1, 1]) {
      for (let layer = 2; layer >= 0; layer--) {
        const seed = row * 11 + layer * 2 + side * 3;
        const z = row * 6 - q.distance + trailNoise(seed) * 4;
        if (z < -6) continue;
        const s = scale(z);
        const lane = 2.25 + layer * 1.21 + trailNoise(seed + 7) * .85;
        const x = center(s) + side * unit * s * lane;
        const y = horizon + depth * s;
        const height = unit * s * (1.65 + trailNoise(seed + 5) * 1.6);
        if (x + height * .27 < 0 || x - height * .27 > w) continue;
        c.globalAlpha = Math.min(1, s * 4.2);
        castLight(c, x, y, height * .42, height * .05, [[0, '#274b99bb'], [1, '#4562ab00']]);
        if (rideImages.fir.naturalWidth) {
          c.drawImage(rideImages.fir, x - height * .25, y - height, height * .5, height);
        }
      }
      if (row % 3) continue;
      const z = row * 6 + 4 - q.distance;
      if (z < -6) continue;
      const s = scale(z), size = s * unit;
      const x = center(s) + side * size * 1.63, y = horizon + depth * s;
      c.save();
      c.globalAlpha = Math.min(1, s * 5);
      c.translate(x, y);
      c.scale(side * size, size);
      shape(c, [[-.025, 0], [.03, 0], [.44, .065], [.32, .065]], '#344d9977');
      c.fillStyle = '#244478';
      c.fillRect(-.013, -.68, .026, .68);
      c.fillStyle = '#f4fcff';
      c.fillRect(-.013, -.27, .026, .13);
      shape(c, [[-.026, -.7], [.145, -.72], [.145, -.35], [-.026, -.33]], '#ff512e');
      for (const top of [-.61, -.48]) {
        shape(c, [[.001, top], [.061, top - .07], [.122, top - .02],
          [.122, top + .038], [.061, top - .012], [.001, top + .056]], '#fff7ce');
      }
      castLight(c, 0, -.7, .105, .105, [[0, '#fffabf'], [1, '#fa813500']]);
      c.restore();
    }
  }
  c.globalAlpha = 1;
}

function paintTrailItems(c, road, q, time) {
  const items = q.items.filter(o => !o.collected && !o.hit && o.at - q.distance < 100);
  items.sort((a, b) => b.at - a.at);
  for (const item of items) {
    const z = item.at - q.distance;
    const s = road.scale(z), unit = road.unit * s;
    const x = road.center(s) + item.lane * unit, y = road.horizon + road.depth * s;
    c.globalAlpha = clamp((100 - z) / 36, 0, 1);
    if (item.kind === 'coin') {
      const size = unit * .3;
      const cy = y - size * (.84 + Math.sin(time * 3 + item.at) * .07);
      castLight(c, x, y, size * .72, size * .145, [[0, '#244e9f8e'], [1, '#406db900']]);
      castLight(c, x, cy, size * .94, size * .94, [[0, '#fffed2'], [.45, '#ffca3077'], [1, '#ffc23a00']]);
      const frame = Math.floor(time * 10 + item.at * .38) % 24;
      if (rideImages.coin.naturalWidth) {
        c.drawImage(rideImages.coin, frame % 6 * 160, Math.floor(frame / 6) * 160, 160, 160,
          x - size / 2, cy - size / 2, size, size);
      }
    } else {
      const frame = Math.round(clamp(4 - (x - road.mid) / unit * 3, 0, 8));
      const width = unit * .93, height = width * 224 / 360;
      castLight(c, x, y, width * .78, height * .23, [[0, '#243b88b0'], [1, '#26427700']]);
      if (rideImages.barrier.naturalWidth) {
        c.drawImage(rideImages.barrier, frame % 3 * 360, Math.floor(frame / 3) * 224, 360, 224,
          x - width / 2, y - height * .925, width, height);
      }
      for (const side of [-1, 1]) {
        const glow = width * (.12 + .035 * Math.sin(time * 8));
        castLight(c, x + width * .33 * side, y - height * .77, glow, glow,
          [[0, '#fffedf'], [.25, '#ffb11bbf'], [1, '#ff5b1900']]);
      }
    }
  }
  c.globalAlpha = 1;
}

function paintRider(c, road, q, time) {
  const {unit, center, horizon, depth} = road;
  const x = center(1) + q.x * unit, y = horizon + depth;
  const size = Math.min(unit * .95, depth * .65);
  const jump = q.height * size * .93;
  castLight(c, x, y + size * .08, size * .68, size * .22, [[0, '#1a3274df'], [1, '#1d388900']]);
  const base = y + size * .27 - jump;
  c.save();
  c.translate(x, base - size * .25);
  c.rotate(q.lean * .15);
  if (q.immunity > 0 && Math.sin(q.immunity * 29) > 0) c.globalAlpha = .53;
  if (rideImages.rider.naturalWidth) {
    c.drawImage(rideImages.rider, -size * .5, -size * .75, size, size);
  }
  castLight(c, 0, -size * .087, size * .21, size * .1, [[0, '#ff8553a8'], [1, '#ff160000']]);
  c.restore();
  if (q.speed && !q.height && !reduced) {
    for (let i = 0; i < 82; i++) {
      const t = (time * 2.9 + trailNoise(i)) % 1;
      const dx = (i % 2 ? 1 : -1) * size * (.19 + t * trailNoise(i + 50) * .61);
      const dy = size * (t * .62 - Math.sin(t * Math.PI) * trailNoise(i + 17) * .3);
      c.globalAlpha = (1 - t) * .84;
      c.beginPath();
      c.arc(x + dx, y + size * .16 + dy, size * (.005 + t * .038), 0, Math.PI * 2);
      c.fillStyle = '#f3ffff';
      c.fill();
    }
  }
  for (const b of q.bursts) {
    const t = (q.clock - b.time) / .55;
    c.globalAlpha = 1 - t;
    const bx = center(1) + b.lane * unit;
    for (let i = 0; i < 12; i++) {
      const a = Math.PI * i / 6;
      const px = bx + Math.cos(a) * size * (.27 + t * .46);
      const py = y - size * (.45 + t * .43) + Math.sin(a) * size * t * .51;
      const r = size * .036;
      shape(c, [[px - r, py], [px, py - r * 1.5], [px + r, py], [px, py + r * 1.5]], '#ffdf46', '#fff9c7');
    }
  }
  c.globalAlpha = 1;
}

function drawRide(c, w, h, q, time, wide = false) {
  c.save();
  if (reduced) time = 0;
  const horizon = h * .414, depth = h * .37;
  const unit = Math.min(w * .304, h * .34);
  const sidePreview = wide && (w > 900 || (w >= 620 && h <= 560));
  const mid = w * (sidePreview ? .68 : .5);
  const bend = reduced ? 0 : Math.sin(q.distance * .012) * unit * .33;
  const road = {
    horizon, depth, unit, mid,
    scale: z => 14 / (14 + z),
    center: s => mid - q.x * unit * s * .34 + bend * Math.max(0, 1 - s) ** 2
  };
  c.lineWidth = 1;
  c.fillStyle = '#102555';
  c.fillRect(0, 0, w, h);
  const progress = reduced ? 0 : q.score / rideGoal;
  const skyWidth = Math.max(w * 1.05, h * 1.03);
  if (rideImages.sky.naturalWidth) {
    const pan = clamp(mid - w / 2 + bend, (w - skyWidth) / 2, (skyWidth - w) / 2);
    c.drawImage(rideImages.sky, (w - skyWidth) / 2 + pan, 0, skyWidth, horizon / .915);
  }
  if (progress) paintAurora(c, w, horizon, time, progress);
  paintTrail(c, w, h, road, q);
  paintTrailSide(c, w, road, q);
  castLight(c, mid + bend, horizon, w * .23, h * .08,
    [[0, '#c8fffada'], [.55, '#c4f4ff49'], [1, '#bcdfff00']]);
  const riderX = road.center(1) + q.x * unit;
  castLight(c, riderX, horizon + depth * .68, unit * .64, depth * .29,
    [[0, '#faffefad'], [1, '#efffff00']]);
  paintTrailItems(c, road, q, time);
  paintRider(c, road, q, time);
  if (!reduced) {
    const count = Math.min(320, Math.ceil(w * h / 3700));
    for (let i = 0; i < count; i++) {
      const speed = .055 + trailNoise(i + 5) * .23;
      const y = (trailNoise(i + 123) + time * speed + q.distance * speed * .018) % 1;
      const x = (trailNoise(i) + y * .045 + Math.sin(time + i) * .011 + 1) % 1;
      c.beginPath();
      c.ellipse(x * w, y * h, speed * 7, speed * (8 + q.speed * .4), -.28, 0, Math.PI * 2);
      c.fillStyle = i % 3 ? '#f6ffffa6' : '#ffffff';
      c.fill();
    }
  }
  if (q.immunity > 1.43) {
    c.globalAlpha = (q.immunity - 1.43) / .37;
    const flash = c.createRadialGradient(w / 2, h / 2, h * .24, w / 2, h / 2, Math.hypot(w, h) / 2);
    flash.addColorStop(0, '#ff382900');
    flash.addColorStop(1, '#fe3818c4');
    c.fillStyle = flash;
    c.fillRect(0, 0, w, h);
  }
  c.restore();
}
