// Five 80 × 72 sprites. Everything is drawn on integer scanlines so a pixel
// stays sharp at map scale as well as at the front of the planet.
(() => {
  'use strict';
  const canvas = document.createElement('canvas');
  canvas.width = 80;
  canvas.height = 72;
  const ctx = canvas.getContext('2d');
  const ink = '#322447', shade = '#504071', plum = '#743f64', wood = '#aa5354', cedar = '#d47952';
  const gold = '#ffb84f', butter = '#ffe78a', milk = '#fffbcd', peach = '#ffdaa1';
  const red = '#d73f52', coral = '#ff7050', rose = '#ffa594', ruby = '#962c53';
  const leaf = '#286164', jade = '#31946f', grass = '#70c86f', lime = '#c3e77a';
  const blue = '#4269a0', aqua = '#62ced8', ice = '#cbf7fc', lavender = '#ab94e9';
  const round = Math.round;
  function rect(color, x, y, w = 1, h = 1) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }
  function box(color, x, y, w, h) {
    rect(ink, x, y, w, h);
    rect(color, x + 1, y + 1, w - 2, h - 2);
  }
  function oval(color, x, y, rx, ry = rx) {
    for (let i = -ry; i <= ry; i++) {
      const span = round(rx * Math.sqrt(1 - (i / (ry + .28)) ** 2));
      rect(color, x - span, y + i, 2 * span + 1);
    }
  }
  function line(color, ...points) {
    for (let i = 2; i < points.length; i += 2) {
      const [x, y, X, Y] = points.slice(i - 2, i + 2);
      const n = Math.max(1, Math.abs(x - X), Math.abs(y - Y));
      for (let j = 0; j <= n; j++) {
        rect(color, x + round((X - x) * j / n), y + round((Y - y) * j / n));
      }
    }
  }
  function poly(color, ...p) {
    const ys = p.filter((_, i) => i % 2);
    for (let y = Math.min(...ys); y < Math.max(...ys); y++) {
      const cross = [];
      for (let i = 0; i < p.length; i += 2) {
        const j = (i + 2) % p.length;
        const y1 = p[i + 1], y2 = p[j + 1];
        if ((y1 > y) !== (y2 > y)) cross.push(round(p[i] + (p[j] - p[i]) * (y - y1) / (y2 - y1)));
      }
      cross.sort((a,b) => a-b);
      for (let i = 1; i < cross.length; i += 2) rect(color, cross[i-1], y, cross[i] - cross[i-1] + 1);
    }
    line(color, ...p, p[0], p[1]);
  }
  function glint(x, y, color = butter) {
    rect(color, x - 2, y, 5);
    rect(color, x, y - 3, 1, 7);
    rect(milk, x, y);
  }
  function plant(x, y, n = 4) {
    oval(ink, x, y, n + 1, n);
    oval(leaf, x, y, n, n - 1);
    oval(jade, x - 1, y - 1, n - 1, n - 2);
    rect(grass, x - 2, y - n + 1, 3);
    rect(lime, x - 3, y - n + 2, 2);
    rect(grass, x + 1, y, 2);
    rect(jade, x, y + 1, 1, 2);
  }
  function flower(x, y, color = rose) {
    rect(leaf, x, y + 1, 1, 3);
    rect(jade, x + 1, y + 2);
    rect(color, x - 1, y, 3);
    rect(color, x, y - 1, 1, 3);
    rect(butter, x, y);
  }
  function island() {
    oval(ink, 40, 59, 36, 11);
    oval(shade, 40, 59, 35, 10);
    oval(leaf, 40, 58, 35, 10);
    oval(jade, 39, 57, 34, 9);
    oval(grass, 37, 56, 32, 9);
    oval(lime, 32, 55, 24, 8);
    oval(jade, 41, 55, 28, 7);
    oval(leaf, 43, 54, 25, 6);
    for (let i = 0; i < 37; i++) {
      const x = 8 + i * 23 % 64;
      const y = 66 - round((x - 40) ** 2 / 149) - i % 4;
      rect([leaf, jade, lime, grass][i % 4], x, y, 1 + i % 3, 1 + i % 2);
    }
  }
  function foreground() {
    plant(11, 56, 5);
    plant(16, 58, 4);
    plant(69, 55, 6);
    plant(65, 58, 4);
    for (const [x,y,c] of [[8,56,lavender],[12,54],[16,57,milk],[19,60,rose],
      [23,61,milk],[59,62,lavender],[65,57,rose],[70,55,milk],[73,57]]) flower(x,y,c);
    rect(milk, 27, 63, 2);
    rect(butter, 53, 62, 2);
    rect(grass, 39, 65, 5);
  }
  function steps(x, y) {
    for (let i = 0; i < 3; i++) {
      const w = 15 - 2*i;
      const left = x - 8 + i * 3;
      box(shade, left, y + i*3, w, 4);
      rect(i === 0 ? cedar : '#c28783', left+1, y + i*3+1, w-2, 2);
      rect(peach, left+1, y + i*3+1, w-4);
    }
  }
  function pine(x, y) {
    box(wood, x-2, y-14, 5, 16);
    for (let j = 0; j < 3; j++) {
      const top = y - 22 - j * 8, w = 10 - 2 * j;
      poly(ink, x,top, x-w,top+15, x,top+17, x+w,top+15);
      poly(leaf, x,top+2, x-w+2,top+14, x,top+16, x+w-2,top+14);
      poly(jade, x,top+2, x-w+2,top+14, x-1,top+11, x+2,top+12);
      line(grass,x-1,top+4,x-w+2,top+14,x-2,top+12);
      rect(lime,x-2,top+7);
    }
  }
  function lamp(x,y) {
    box(plum,x-1,y,3,17);
    rect(cedar,x,y,1,16);
    box(wood,x-3,y+15,7,3);
    box(gold,x-3,y-6,7,8);
    rect(butter,x-2,y-5,4,5);
    rect(milk,x-1,y-4,2,4);
    poly(ink,x,y-11,x-4,y-6,x+4,y-6);
    poly(wood,x,y-9,x-2,y-7,x+2,y-7);
    rect(gold,x,y-10);
    rect(peach,x-2,y-7,2);
  }
  function tent() {
    pine(61,52);
    pine(17,52);
    // Flysheet, seam, angled guy ropes.
    line(ink,6,54,30,13,51,10,74,53);
    line(peach,6,55,30,14,51,11,74,54);
    box(cedar,5,50,3,6);
    box(cedar,73,50,3,6);
    poly(ink,27,14,50,10,64,49,47,58,12,55);
    poly(wood,29,15,50,11,62,49,47,56);
    poly('#ef7e37',29,15,49,12,61,46,47,53);
    poly(gold,29,15,50,11,54,21,34,25);
    poly('#d65536',29,15,40,14,55,49,47,54);
    line(cedar,41,14,57,49);
    line(butter,30,15,50,11,52,15);
    line(gold,49,54,61,48);
    poly(ink,29,12,50,57,11,56);
    poly(gold,29,15,48,56,13,55);
    poly(butter,29,15,30,20,17,54,13,55);
    poly(coral,30,22,48,56,36,53);
    poly(ink,29,25,43,55,17,55);
    poly(plum,29,28,41,54,19,54);
    poly(wood,29,29,36,49,21,49);
    poly(cedar,29,30,32,45,23,45);
    line(milk,13,53,29,15,45,49);
    // Bedroll, blanket and lantern.
    box(ruby,20,48,17,7);
    rect(rose,21,49,13,2);
    box(aqua,22,46,8,5);
    rect(ice,23,47,5);
    rect(milk,24,48,3);
    rect(coral,31,49,6,4);
    rect(gold,32,49,2,4);
    line(ink,29,26,29,34);
    box(gold,26,34,7,7);
    rect(milk,28,35,3,5);
    rect(butter,26,40,7);
    line(ink,12,55,25,56,49,56);
    rect(wood,16,54,24,2);
    rect(gold,18,54,17);
    line(ink,24,7,31,18,35,8);
    line(cedar,25,7,31,17,34,8);
    line(ink,28,16,35,7);
    rect(ink,49,4,2,8);
    poly(ink,49,2,61,5,49,9);
    poly(aqua,50,3,58,5,50,7);
    rect(ice,50,3,4);
    // Pitched string of lights.
    line(plum,30,17,36,21,42,22,50,14);
    for (const [x,y] of [[33,20],[37,22],[42,23],[46,19],[49,16]]) {
      rect(gold,x-1,y,3,3);
      rect(milk,x,y,2,2);
    }
    // Logs and three nested flame silhouettes.
    ctx.save();
    ctx.translate(6,2);
    oval(ink,54,58,9,3);
    box(wood,44,55,16,4);
    rect(cedar,45,56,12);
    line(peach,48,58,59,55);
    rect(gold,57,56,2,2);
    poly(ink,48,54,46,45,50,49,54,38,58,48,61,44,60,54,56,57,51,57);
    poly(coral,49,54,48,48,51,51,54,40,57,51,59,48,58,54,54,56);
    poly(gold,51,54,51,50,53,51,54,45,57,54,54,56);
    poly(milk,52,54,54,50,55,54);
    rect(butter,51,39,1,2);
    rect(gold,55,35);
    rect(gold,59,40,2);
    ctx.restore();
    glint(13,12);
  }
  function windowPane(x,y,w,h) {
    box(wood,x,y,w,h);
    rect(plum,x+1,y+1,w-2,h-3);
    rect(gold,x+2,y+2,w-4,h-4);
    rect(butter,x+2,y+3,w-4,h-6);
    rect(milk,x+3,y+3,2,h-7);
    rect(wood,x+(w>>1),y+1,1,h-2);
    rect(wood,x+1,y+(h>>1),w-2);
    rect(ink,x-1,y+h,w+2);
    rect(cedar,x-1,y+h-1,w+2);
  }
  function book() {
    plant(65,44,9);
    plant(13,45,7);
    box(plum,16,21,48,34);
    rect(wood,17,28,40,26);
    rect(cedar,18,33,38,19);
    rect(peach,19,34,36,17);
    for (const x of [18,30,44,54]) {
      rect(wood,x,31,2,23);
      rect(gold,x,34,1,18);
    }
    windowPane(57,32,7,15);
    for (const x of [19,45]) {
      box(shade,x,34,12,17);
      for (let j=0; j<2; j++) {
        const y = 41+7*j;
        rect(cedar,x,y+1,12);
        for (let k=0; k<5; k++) {
          const h = 4 + (j+k) % 3;
          rect([rose,grass,lavender,gold,aqua][(j+k)%5],x+1+2*k,y-h+1,2,h);
          rect(plum,x+1+2*k,y-h+1,1,h);
          rect(butter,x+2+2*k,y-1);
        }
      }
    }
    box(blue,32,34,12,21);
    windowPane(33,35,10,12);
    rect(gold,41,50,2,2);
    steps(37,54);
    // Bound book as a curling, gold-edged roof.
    poly(ink,10,25,15,11,36,14,64,10,70,26,39,34,10,29);
    poly(shade,11,25,16,13,36,16,63,11,69,26,39,32,11,28);
    poly(plum,14,20,20,8,42,11,63,7,68,23,39,29,12,26);
    poly(ink,10,23,23,19,39,23,54,18,68,21,70,26,51,25,39,32,25,27,10,28);
    poly(lavender,11,24,24,20,39,24,55,19,68,22,69,25,50,24,39,30,25,26,11,27);
    poly(wood,12,25,16,7,25,5,33,6,40,11,48,6,55,4,63,5,67,24,53,23,39,29,26,24);
    poly(gold,13,24,17,8,25,6,33,7,40,12,47,7,56,5,62,6,66,23,54,22,39,27,27,23);
    poly(milk,13,22,16,7,24,5,32,6,39,11,38,25,31,21,23,20);
    poly(peach,30,6,35,8,39,11,38,25,34,22);
    poly(butter,40,11,49,6,57,4,62,5,66,21,56,20,48,21,40,25);
    poly(milk,45,9,54,5,61,5,64,19,57,18,45,20);
    line(ink,13,22,16,7,24,5,32,6,39,11,49,6,57,4,62,5,66,21);
    for (let i=0; i<3; i++) {
      const y=10+i*3;
      line(peach,19,y+1,24,y,30,y,34,y+2);
      line(peach,46,y+1,53,y-1,60,y-1);
    }
    line(wood,38,25,39,12);
    line(peach,13,24,22,22,30,23,37,26);
    line(peach,41,26,53,22,65,22);
    poly(ink,49,13,54,12,58,29,54,27,51,31);
    poly(red,50,14,53,13,57,28,54,26,52,29);
    line(coral,50,14,52,26);
    oval(ink,39,30,4,3);
    oval(gold,39,30,3,2);
    rect(milk,38,29,2);
    lamp(12,38);
    for (let i=0; i<3; i++) {
      const x=50+i*2%3, y=54-i*4;
      box([red,grass,lavender][i],x,y,15-i,5);
      rect(peach,x+3,y+1,10-i,2);
      rect(milk,x+4,y+1,8-i);
    }
    glint(7,18);
    glint(68,10);
  }
  function capsule(x,y,base,light) {
    oval(ink,x,y,4);
    oval(base,x,y,3);
    oval(light,x,y+1,3,2);
    oval(ice,x,y-2,2,1);
    line(ink,x-3,y+1,x+3,y-1);
    rect(milk,x-2,y-2,2,2);
  }
  function gacha() {
    plant(17,49,9);
    plant(61,47,9);
    box(ruby,18,38,44,21);
    box(plum,17,56,46,5);
    rect(coral,19,41,39,15);
    rect(red,22,42,35,14);
    rect(rose,19,42,2,13);
    rect(wood,57,42,2,13);
    rect(gold,19,57,40);
    box(wood,39,44,17,12);
    rect(ink,41,46,13,9);
    capsule(48,52,blue,aqua);
    rect(plum,40,54,15,2);
    rect(cedar,41,54,12);
    oval(ink,29,49,7);
    oval(gold,29,49,6);
    oval(milk,28,48,5);
    oval(wood,29,49,4);
    poly(ink,22,50,34,45,36,48,24,53);
    line(ice,23,50,34,46);
    line(aqua,24,52,35,48);
    line(milk,24,51,34,47);
    oval(ink,40,24,22,20);
    oval(ice,40,24,21,19);
    oval(blue,41,24,19,18);
    oval(aqua,39,23,18,17);
    oval('#89daed',38,18,15,11);
    oval('#aaf5eb',35,15,10,6);
    capsule(38,17,ruby,rose);
    capsule(47,18,cedar,butter);
    capsule(29,24,shade,lavender);
    capsule(39,26,leaf,grass);
    capsule(52,25,ruby,coral);
    capsule(33,32,wood,gold);
    capsule(44,32,shade,lavender);
    capsule(52,34,leaf,aqua);
    capsule(25,32,red,rose);
    capsule(38,38,ruby,coral);
    line(milk,21,24,21,19,24,15,28,12);
    line(milk,22,23,22,20,25,16);
    rect(milk,23,25,2,2);
    line(ice,60,24,59,29,55,34);
    line(ice,57,28,56,30);
    box(ruby,18,38,44,5);
    rect(coral,19,39,39,2);
    rect(rose,21,39,17);
    rect(gold,29,41,21);
    // Brass finial and lacquered cap.
    oval(ink,40,5,5,4);
    oval(gold,40,5,4,3);
    rect(milk,38,3,3,2);
    oval(ink,40,9,15,4);
    oval(red,40,9,14,3);
    oval(coral,38,8,11,2);
    rect(butter,32,7,5);
    rect(rose,29,8,2);
    rect(gold,30,11,19);
    glint(15,17);
    glint(61,13);
    glint(55,18,milk);
    glint(66,32);
  }
  function tree() {
    // Several tiers of clustered leaves with warm light from the left.
    const clusters = [[19,28,12],[20,17,10],[30,13,10],[43,13,12],[56,16,10],[64,25,10],[55,29,10],[42,22,13]];
    for (const [x,y,n] of clusters) oval(ink,x,y,n+1,n);
    for (const [x,y,n] of clusters) oval(leaf,x,y,n,n-1);
    for (const [x,y,n] of clusters) {
      oval(jade,x-1,y-2,n-2,n-3);
      oval(grass,x-3,y-4,n-5,n-6);
      rect(lime,x-5,y-n+3,5,2);
      rect(butter,x-4,y-n+3,2);
      for (let i=0; i<9; i++) {
        const dx=((x+i*3)%13)-6, dy=((y+i*7)%12)-6;
        rect([grass,jade,leaf,lime][i%4],x+dx,y+dy,2,2);
      }
    }
    poly(ink,32,37,47,36,48,50,56,59,24,60,32,51);
    poly(wood,33,39,46,37,47,51,54,58,44,57,40,60,37,57,27,58,33,51);
    poly(cedar,34,42,42,42,37,54,29,57,34,51);
    line(plum,46,48,46,54,50,57);
    line(gold,35,42,34,52,31,55);
    for (let j=0; j<5; j++) line(j === 0 || j === 4 ? ink : wood,44,46+j,64,30+j);
    line(cedar,45,47,64,32);
    // Rope swing.
    line(ink,56,39,55,54,64,54,64,33);
    rect(peach,57,39,1,13);
    rect(cedar,63,35,1,18);
    box(cedar,54,52,13,4);
    rect(butter,55,53,8);
    box(wood,21,25,32,17);
    rect(cedar,22,27,24,13);
    for (let i=0; i<3; i++) rect(wood,22,30+i*4,23);
    poly(ink,15,29,29,13,47,11,60,26,44,30);
    poly(plum,30,14,47,12,58,25,44,28);
    poly(red,30,14,46,12,56,23,42,25);
    for (let i=0; i<4; i++) {
      const x=31+i*3, y=15+i*3;
      line(coral,x,y,x+16,y-2);
      rect(gold,x+4,y-1,4);
      rect(wood,x+9,y,1,2);
    }
    poly(ink,18,29,29,15,43,29);
    poly(peach,21,29,29,17,41,29);
    line(gold,17,28,29,15,44,29);
    line(wood,17,29,29,16,44,30);
    oval(ink,30,24,5);
    oval(gold,30,24,4);
    oval(milk,30,24,3);
    line(ink,30,21,30,24,32,25);
    windowPane(25,30,11,10);
    windowPane(39,30,7,10);
    box(plum,16,40,41,5);
    rect(cedar,17,41,38);
    for (const x of [17,22,39,44,49,54]) box(cedar,x,34,3,8);
    box(wood,16,34,10,3);
    rect(gold,17,35,8);
    box(wood,38,34,20,3);
    rect(gold,39,35,18);
    // A ladder leaning toward the viewer.
    for (let i=0; i<6; i++) {
      const x=28-i, y=44+3*i;
      rect(ink,x,y,11,2);
      rect(cedar,x+1,y,9);
    }
    for (const x of [27,37]) {
      for (let dx=-1; dx<=1; dx++) line(dx === 0 ? gold : ink,x+dx,42,x-6+dx,61);
    }
    plant(13,45,6);
    plant(49,56,4);
    for (const [x,y] of [[14,19],[37,8],[60,22],[68,28],[19,13],[52,11]]) flower(x,y);
    glint(7,12);
    glint(70,14);
  }
  function envelope(x,y,w,h) {
    box(peach,x,y,w,h);
    const right=x+w-1, bottom=y+h-1, mid=x+(w>>1), seal=y+round(h*.57);
    line(cedar,x+1,bottom-1,mid,seal-2,right-1,bottom-1);
    poly(milk,x+1,y+1,right-1,y+1,right-1,y+2,mid,seal,x+1,y+2);
    line(wood,x+1,y+2,mid,seal,right-1,y+2);
    oval(ruby,mid,seal,2);
    rect(coral,mid-1,seal-1,2,2);
  }
  function post() {
    plant(64,41,10);
    plant(16,44,8);
    // Signal pennant above the slate roof.
    box(wood,50,4,3,14);
    rect(butter,51,4,1,8);
    oval(ink,51,4,2);
    oval(gold,51,4,1);
    poly(ink,52,4,66,5,62,9,66,12,52,11);
    poly(red,53,5,64,6,60,9,63,11,53,10);
    rect(coral,53,5,6,4);
    box(ruby,15,26,49,30);
    rect(wood,16,30,45,23);
    rect(peach,17,34,36,18);
    rect(cedar,54,34,9,18);
    rect(red,16,47,47,6);
    rect(butter,17,48,36);
    for (const x of [16,29,43,52]) {
      rect(ruby,x,32,3,22);
      rect(coral,x,32,2,20);
      rect(rose,x,35,1,16);
    }
    windowPane(19,35,10,11);
    windowPane(44,35,9,11);
    box(red,30,33,14,22);
    windowPane(31,34,12,12);
    rect(butter,33,48,8);
    rect(wood,34,49,7);
    rect(gold,41,50,1,2);
    steps(37,54);
    poly(ink,8,30,19,13,56,11,70,29,68,32,53,34,10,34);
    poly(shade,11,30,20,14,55,12,68,29,54,32,12,32);
    poly(blue,12,29,21,14,54,13,54,29);
    poly('#4ea7b2',13,28,22,14,46,13,53,28);
    for(let i=0;i<4;i++) {
      const x=21-2*i, y=16+i*4;
      rect(aqua,x,y,25+4*i);
      for (let j=x+2; j<45+2*i; j+=5) rect(blue,j,y+1,1,3);
      line(blue,49+2*i,y,57+3*i,y-1);
    }
    line(ice,12,28,21,14,55,12);
    line(aqua,46,14,55,29,67,28);
    rect(plum,9,30,46,4);
    rect(red,10,30,44,3);
    for(let i=0;i<9;i++) rect(i%2 ? peach : coral,10+i*5,30,4,3);
    // Mail emblem and street box.
    box(plum,20,8,32,22);
    rect(gold,21,9,30,19);
    envelope(22,10,28,17);
    lamp(12,39);
    box(plum,54,52,12,7);
    oval(ink,60,42,7,6);
    oval(red,60,42,6,5);
    box(red,53,42,15,15);
    rect(coral,54,41,10,14);
    rect(red,61,41,4,14);
    rect(rose,55,40,2,15);
    rect(gold,53,42,14);
    box(ink,55,44,10,4);
    rect(butter,56,48,8);
    rect(milk,57,50,6,3);
    rect(wood,58,51,4);
    glint(13,12);
    glint(68,18);
  }
  function draw(place) {
    ctx.clearRect(0,0,80,72);
    island();
    place();
    foreground();
    return canvas.toDataURL();
  }
  window.pixelHouses = Object.freeze({
    tent: draw(tent), book: draw(book), gacha: draw(gacha), tree: draw(tree), post: draw(post)
  });
})();
