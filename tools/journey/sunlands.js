/* Three self-contained film sets. Time is absolute, in seconds, to allow offline rendering. */
(() => {
  'use strict';
  window.makeSunlands = function (scene, camera, key) {
    const T = THREE, PI = Math.PI, TAU = PI * 2, { sin, cos, pow, max, min } = Math;
    const V = (x, y, z) => new T.Vector3(x, y, z);
    const lerp = (a, b, k) => a + k * (b - a);
    function ease(t, a, b) {
      const k = min(1, max(0, (t - a) / (b - a)));
      return k * k * (3 - 2 * k);
    }
    let seed = 3179;
    const rng = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    const pick = a => a[Math.floor(rng() * a.length)];
    const shot = (t, a, b, eye, eyeEnd, focus, focusEnd) => {
      const u = (t - a) / (b - a), k = .45 * u + .55 * ease(t, a, b);
      camera.position.copy(V(...eye).lerp(V(...eyeEnd), k));
      camera.lookAt(V(...focus).lerp(V(...focusEnd), k));
    };
    const animations = [];
    const group = (p, x = 0, y = 0, z = 0, s = 1) => {
      const g = new T.Group();
      p.add(g);
      g.position.set(x, y, z);
      g.scale.setScalar(s);
      return g;
    };
    const set = group(scene);
    const cache = new Map(), materials = new Map();
    const geom = (k, make) => {
      if (!cache.has(k)) cache.set(k, make());
      return cache.get(k);
    };
    function mat(c) {
      if (c.isMaterial) return c;
      if (!materials.has(c)) {
        const m = typeof c === 'string' && c.startsWith('!')
          ? new T.MeshBasicMaterial({ color: c.slice(1) })
          : new T.MeshPhongMaterial({ color: c, specular: 0x13100b, shininess: 23 });
        materials.set(c, m);
      }
      return materials.get(c);
    }
    const shape = (p, geo, c, x = 0, y = 0, z = 0, w = 1, h = 1, d = 1) => {
      const m = new T.Mesh(geo, mat(c));
      m.position.set(x, y, z);
      m.scale.set(w, h, d);
      p.add(m);
      return m;
    };
    const box = (p, c, x, y, z, w, h, d) =>
      shape(p, geom('cube', () => new T.BoxGeometry()), c, x, y, z, w, h, d);
    const ball = (p, c, x, y, z, w, h = w, d = w, n = 10) =>
      shape(p, geom('ball' + n, () => new T.SphereGeometry(1, n, Math.ceil(n * .65))), c, x, y, z, w, h, d);
    const cone = (p, c, x, y, z, base, tip, h, n = 12) => {
      const k = tip / base;
      return shape(p, geom('cone' + n + ':' + k, () => new T.CylinderGeometry(k, 1, 1, n)), c, x, y, z, base, h, base);
    };
    const stick = (p, c, a, b, r, r2 = r, n = 7) => {
      const u = V(...a), v = V(...b), mid = u.clone().lerp(v, .5);
      const m = cone(p, c, mid.x, mid.y, mid.z, r, r2, u.distanceTo(v), n);
      m.quaternion.setFromUnitVectors(V(0, 1, 0), v.sub(u).normalize());
      return m;
    };
    const tube = (p, c, points, r, n = 14, sides = 5) => shape(p,
      new T.TubeGeometry(new T.CatmullRomCurve3(points.map(a => V(...a))), n, r, sides), c);
    const hoop = (p, c, x, y, z, r, tubeRadius, n = 24) => {
      const k = tubeRadius / r;
      const circle = geom('ring' + n + ':' + k, () => new T.TorusGeometry(1, k, 5, n));
      const m = shape(p, circle, c, x, y, z, r, r, r);
      m.rotation.x = PI / 2;
      return m;
    };
    // Indexed grids for the ridges, roof profiles and water surfaces.
    function grid(p, c, nx, nz, point) {
      const a = [], i = [];
      for (let j = 0; j <= nz; ++j) {
        for (let k = 0; k <= nx; ++k) {
          a.push(...point(k / nx, j / nz));
          if (k === nx || j === nz) continue;
          const u = k + j * (nx + 1);
          i.push(u, u + nx + 1, u + 1, u + 1, u + nx + 1, u + nx + 2);
        }
      }
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(a, 3));
      g.setIndex(i);
      g.computeVertexNormals();
      const m = shape(p, g, c);
      m.material.side = T.DoubleSide;
      return m;
    }
    // Bake each rigid assembly into a handful of draws, keeping the moving groups separate.
    function bake(root) {
      root.updateWorldMatrix(true, true);
      const inv = root.matrixWorld.clone().invert(), batch = new Map();
      const local = new T.Matrix4(), normal = new T.Matrix3(), vec = V(0, 0, 0);
      root.traverse(m => {
        if (!m.isMesh || m.material.transparent || m.material.map || m.material.vertexColors) return;
        const b = m.material.isMeshBasicMaterial ? 'flat' : 'lit';
        if (!batch.has(b)) batch.set(b, { pos: [], col: [], norm: [], idx: [], sources: [] });
        const { pos, col, norm, idx, sources } = batch.get(b);
        const { geometry, material } = m, { position, normal: n } = geometry.attributes;
        local.multiplyMatrices(inv, m.matrixWorld);
        normal.getNormalMatrix(local);
        const start = pos.length / 3;
        for (let i = 0; i < position.count; ++i) {
          vec.fromBufferAttribute(position, i).applyMatrix4(local);
          pos.push(vec.x, vec.y, vec.z);
          vec.fromBufferAttribute(n, i).applyNormalMatrix(normal);
          norm.push(vec.x, vec.y, vec.z);
          col.push(material.color.r, material.color.g, material.color.b);
        }
        if (geometry.index) {
          for (const i of geometry.index.array) idx.push(start + i);
        } else {
          for (let i = 0; i < position.count; ++i) idx.push(start + i);
        }
        sources.push(m);
      });
      batch.forEach(({ pos, col, norm, idx, sources }, b) => {
        const g = new T.BufferGeometry();
        g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
        g.setAttribute('normal', new T.Float32BufferAttribute(norm, 3));
        g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
        g.setIndex(idx);
        const options = { vertexColors: true, side: T.DoubleSide };
        const m = b === 'flat' ? new T.MeshBasicMaterial(options)
          : new T.MeshPhongMaterial({ ...options, specular: 0x0e0b08, shininess: 16 });
        sources.forEach(obj => obj.removeFromParent());
        shape(root, g, m);
      });
      return root;
    }
    const radial = document.createElement('canvas');
    radial.width = radial.height = 96;
    const ctx = radial.getContext('2d'), grad = ctx.createRadialGradient(48, 48, 0, 48, 48, 48);
    [1, .7, .27, .065, 0].forEach((v, i) => grad.addColorStop(i / 4, 'rgba(255,255,255,' + v + ')'));
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 96, 96);
    const texture = new T.CanvasTexture(radial);
    function haze(p, c, x, y, z, w, h, alpha, light = false) {
      const material = new T.SpriteMaterial({ color: c, map: texture, transparent: true,
        depthWrite: false, opacity: alpha, blending: light ? T.AdditiveBlending : T.NormalBlending });
      const s = new T.Sprite(material);
      p.add(s);
      s.position.set(x, y, z);
      s.scale.set(w, h, 1);
      return s;
    }
    function shade(p, x, y, z, w, d, strength = .53, c = 0x351a2a) {
      const m = new T.MeshBasicMaterial({ color: c, map: texture, depthWrite: false,
        transparent: true, opacity: strength });
      const s = shape(p, geom('plane', () => new T.PlaneGeometry()), m, x, y + .008, z, w, d, 1);
      s.rotation.x = -PI / 2;
      return s;
    }
    function sky(high, low, fogStart, fogEnd, upper, lower, sunlight, intensity, pos) {
      scene.background = new T.Color(low);
      scene.fog = new T.Fog(low, fogStart, fogEnd);
      const dome = new T.SphereGeometry(195, 40, 40);
      const a = dome.attributes.position, colors = [], c = new T.Color(low), top = new T.Color(high);
      for (let i = 0; i < a.count; ++i) {
        const v = Math.min(1, Math.max(0, (a.getY(i) / 195 + .015) * 1.85));
        const h = c.clone().lerp(top, pow(v, .6));
        colors.push(h.r, h.g, h.b);
      }
      dome.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
      const domeMesh = shape(scene, dome,
        new T.MeshBasicMaterial({ side: T.BackSide, vertexColors: true, fog: false }));
      animations.push(() => domeMesh.position.copy(camera.position));
      const hemi = new T.HemisphereLight(upper, lower, 1.64);
      const sun = new T.DirectionalLight(sunlight, intensity);
      sun.position.set(...pos);
      const rim = new T.DirectionalLight(0xffe2bc, .91);
      rim.position.set(-3, 3, -5);
      scene.add(hemi, sun, rim);
    }
    function sunDisk(x, y, z, r) {
      const m = new T.MeshBasicMaterial({ color: 0xfff3bb, fog: false, vertexColors: false });
      ball(scene, m, x, y, z, r, r, r, 32);
      const glow = haze(scene, 0xffb655, x, y, z, 10 * r, 10 * r, .64, true);
      glow.material.fog = false;
    }
    function clouds(c, farZ, height) {
      const cloud = group(scene);
      for (let i = 0; i < 11; ++i) {
        const g = group(cloud, (rng() - .5) * 135, height + rng() * 9, farZ + 6 * rng(), .7 + rng());
        for (let j = -2; j <= 2; ++j)
          ball(g, c, j * 1.5, -.25 * Math.abs(j), 0, 1.85, 1.3 - .47 * Math.abs(j), 1, 7);
      }
      bake(cloud);
      animations.push(t => { cloud.position.x = .18 * t; });
    }
    function flecks(count, color, size, alpha, move) {
      const g = new T.BufferGeometry(), data = new Float32Array(count * 3);
      g.setAttribute('position', new T.BufferAttribute(data, 3));
      const m = new T.PointsMaterial({ color, size, map: texture, transparent: true,
        opacity: alpha, depthWrite: false, blending: T.AdditiveBlending });
      const particles = new T.Points(g, m);
      particles.frustumCulled = false;
      scene.add(particles);
      animations.push(t => {
        for (let i = 0; i < count; ++i) data.set(move(i, t), i * 3);
        g.attributes.position.needsUpdate = true;
      });
    }
    function glints(x, z, w, d, y, count, c) {
      const g = group(scene, x, y, z);
      for (let i = 0; i < count; ++i) {
        const a = (rng() - .5) * w, b = (rng() - .5) * d;
        ball(g, c, a, .003, b, rng() * .4 + .05, .008, rng() * .034 + .008, 5);
      }
      bake(g);
      animations.push(t => {
        g.position.x = x + sin(t * 2.2) * .12;
        g.position.z = z + cos(t * 2.1) * .055;
        g.scale.x = 1 + .022 * sin(t * 3);
      });
    }
    function ripples(x, y, z, size, color) {
      const g = group(scene, x, y, z);
      for (let j = 0; j < 3; ++j) {
        const m = new T.MeshBasicMaterial({ color, transparent: true, depthWrite: false });
        const h = hoop(g, m, 0, .02, 0, 1, .011, 34);
        animations.push(t => {
          const k = (t * .6 + j / 3) % 1;
          m.opacity = .76 * (1 - k);
          h.scale.setScalar((.27 + k * .95) * size);
        });
      }
      return g;
    }
    function eyes(g, x, y, z, s) {
      ball(g, 0x38202d, x, y, z, s, s * 1.24, s * .56, 12);
      ball(g, '!#fff9f1', x - s * .27, y + s * .42, z + s * .51, s * .26, s * .26, s * .25, 8);
    }
    const gold = 0xffad39, wood = 0x883433;
    // Each upturned roof is one swept surface, with raised hip ridges and gold eaves.
    function roof(p, x, y, z, r, h, c, trim, detail = true) {
      const q = group(p, x, y, z);
      const profile = (u, v) => {
        const w = r * (.23 + .77 * v);
        return [w * (u * 2 - 1), h * (pow(1 - v, 1.8) + .28 * pow(2 * u - 1, 4) * v * v), w];
      };
      for (let j = 0; j < 4; ++j) {
        const side = group(q);
        side.rotation.y = j * PI / 2;
        grid(side, c, 8, 5, profile);
        const line = f => Array.from({ length: 6 }, (_, k) => f(k / 5));
        tube(side, trim, line(u => profile(u, 1)), r * .027, 8);
        tube(side, trim, line(v => profile(0, v)), r * .026, 7);
        if (detail) for (let k = 1; k < 9; ++k)
          tube(side, 0x365a6b, line(v => profile(k / 9, v)), r * .012, 5, 4);
        ball(side, trim, -r, h * .28 + .05, r, r * .052, r * .073, r * .052, 6);
      }
      box(q, c, 0, h * .98, 0, .48 * r, h * .08, .48 * r);
      return q;
    }
    function tower(p, x, y, z, size, levels, night) {
      const g = group(p, x, y, z, size);
      let r = 2.45, base = 0;
      for (let k = 0; k < levels; ++k) {
        box(g, night ? 0x922841 : 0xb34e30, 0, base + .74, 0, r * 1.43, 1.48, r * 1.43);
        box(g, night ? 0xff8b31 : 0xecd993, 0, base + .21, 0, r * 1.56, .13, r * 1.56);
        for (let j = 0; j < 4; ++j) {
          const side = group(g, 0, base, 0);
          side.rotation.y = PI * j / 2;
          box(side, night ? '!#ffb843' : 0x164749, 0, .77, .721 * r, 1.26 * r, .86, .062);
          for (let i = -4; i <= 4; ++i)
            box(side, wood, .157 * i * r, .74, .74 * r, i % 2 ? .055 : .13, 1.4, .12);
          box(side, night ? 0xeb6d43 : 0xfec662, 0, .98, .75 * r, 1.37 * r, .06, .074);
        }
        roof(g, 0, base + 1.4, 0, r, 1.18, night ? 0x172c58 : 0x116066, night ? gold : 0xec9835, false);
        base += 1.94;
        r *= .89;
      }
      cone(g, gold, 0, base + 1.04, 0, .22, .023, 1.5);
      ball(g, gold, 0, base + 1.02, 0, .29);
    }

    function nightMarket() {
      sky(0x0d1b55, 0xc3618e, 10, 52, 0xffd4f1, 0xb0688a, 0xffca76, 2.1, [5, 8, 4]);
      sunDisk(-13, 17, -43, 3);
      const fill = new T.PointLight(0xff7633, 12, 11), rim = new T.PointLight(0x6acbff, 28, 15);
      fill.position.set(-2, 3.85, 2);
      rim.position.set(2, 5, -3);
      scene.add(fill, rim);
      tower(set, 0, 0, -24, 1.53, 5, true);
      for (const side of [-1, 1]) {
        tower(set, 11 * side, 0, -29, 1.52, 4, true);
        for (let i = 0; i < 5; ++i) {
          const house = group(set, side * 8.15, 0, 4 - i * 5.53);
          house.rotation.y = -side * PI / 2;
          const high = i % 2 ? 6.9 : 5.2;
          box(house, 0x732940, 0, high / 2, 0, 5.58, high, 4.5);
          for (const level of [0, high - 2.65]) {
            box(house, i % 2 ? '!#ffaa43' : '!#ff7925', 0, level + 1.68, 2.26, 5, 1.78, .06);
            for (let k = -7; k <= 7; ++k)
              box(house, 0x541f36, k * .368, level + 1.59, 2.32, k % 3 ? .085 : .17, 2.7, .15);
            for (const y of [.78, 2.18, 2.54])
              box(house, 0x7e2738, 0, level + y, 2.34, 5.16, .094, .12);
            box(house, 0x193154, 0, level + 2.84, 2.46, 5.6, .25, 1.8).rotation.x = .28;
            box(house, gold, 0, level + 2.62, 3.3, 5.6, .13, .18);
          }
          roof(house, 0, high + .29, 0, 3, 1.51, 0x183759, gold, false);
        }
      }
      box(set, 0x271f40, 0, -.2, -6, 32, .32, 44);
      for (let i = -13; i < 23; ++i) {
        for (let j = -4; j < 5; ++j)
          box(set, pick([0x684154, 0x553752, 0x5a395a]), j * 1.62 + (i % 2) * .8, -.049, -i * .97, 1.59, .095, .94);
      }
      function lantern(p, x, y, z, r, glowing) {
        const g = group(p, x, y, z, r);
        ball(g, '!#ff4b2e', 0, 0, 0, .92, 1.14, .91, 10);
        for (const d of [-1, 1]) {
          cone(g, gold, 0, d * 1.04, 0, .51, .51, .21, 10);
          cone(g, '!#ffb32c', 0, d * .77, 0, .69, .69, .072, 10);
        }
        cone(g, 0xff6920, 0, -1.54, 0, .17, .104, .83, 6);
        ball(g, '!#ffdc65', 0, -1.34, 0, .17, .18, .17, 6);
        if (glowing) haze(g, 0xff8b25, 0, 0, .74, 5.4, 5.4, .67, true);
      }
      for (let row = 0; row < 5; ++row) {
        const z = -3.9 - 4.27 * row, y = row % 2 ? 6.53 : 4.43;
        const path = x => [x, y + .052 * x * x, z + x * .18];
        tube(set, wood, [-6, -3, 0, 3, 6].map(path), .04);
        for (let k = -4; k <= 4; ++k) {
          const [a, b, c] = path(k * 1.26);
          lantern(set, a, b - .45, c, .32, row <= 2);
        }
      }
      for (const side of [-1, 1]) {
        const x = side * 2.76;
        cone(set, wood, x, 2.04, -.92, .115, .115, 4.08);
        cone(set, gold, x, 3.98, -.92, .19, .19, .25);
        stick(set, wood, [x, 2.84, -.92], [x, 3.87, .05], .09);
        stick(set, wood, [x, 3.87, -.92], [x, 3.87, .22], .09);
        lantern(set, x, 3.25, .17, .48, true);
        for (let i = 0; i < 5; ++i) {
          const x = side * 4.23, z = 3 - 4.9 * i;
          box(set, 0x401834, x, 1.38, z, .23, 2.76, .23);
          box(set, '!#ffb938', x, 2.41, z, .61, .94, .61);
          cone(set, 0x17384c, x, 3.07, z, .73, .17, .52, 4).rotation.y = PI / 4;
          haze(set, 0xff6b30, x, 2.44, z + .25, 2.6, 2.6, .62, true);
          shade(set, x, 0, z, 3.6, 5.4, .42, 0xff5923);
        }
      }
      // A food counter and a bamboo steamer.
      shade(set, 0, 0, 0, 10, 5.6, .88);
      box(set, 0x8e282d, 0, .69, 0, 5.74, 1.38, 1.81);
      for (let i = -9; i <= 9; ++i)
        box(set, i % 2 ? 0xbb5130 : 0xb1402d, i * .29, .64, .91, .26, 1.23, .07);
      for (const y of [.14, 1.24]) box(set, gold, 0, y, .99, 5.77, .065, .05);
      box(set, 0x8e3825, 0, 1.36, .1, 6.02, .14, 2.87);
      for (let i = 0; i < 10; ++i)
        box(set, pick([0xc35630, 0xe3753d, 0xda693d]), 0, 1.447, -1.15 + i * .284, 6.06, .084, .28);
      const basket = group(set, -.79, 1.5, .22);
      shade(basket, .08, 0, .03, 3.75, 3.24, .97);
      cone(basket, 0xb56828, 0, .124, 0, 1.12, 1.15, .248, 36);
      cone(basket, 0xffce72, 0, .267, 0, 1.101, 1.101, .04, 36);
      for (let i = 0; i < 38; ++i) {
        const a = i * TAU / 38;
        box(basket, i % 2 ? 0xe6983c : 0xffae4e, 1.127 * sin(a), .238, 1.127 * cos(a), .188, .462, .077).rotation.y = a;
      }
      for (const y of [.07, .369, .466]) hoop(basket, y === .466 ? 0xffd889 : 0xc56222, 0, y, 0, 1.148, .039, 40);
      const bun = (p, x, z) => {
        const g = group(p, x, 2.057, z);
        ball(g, 0xffedcd, 0, 0, 0, .426, .314, .42, 22);
        for (let i = 0; i < 10; ++i) {
          const fold = group(g);
          fold.rotation.y = i * TAU / 10;
          ball(fold, 0xffeed3, 0, .19, .167, .079, .114, .178, 9).rotation.set(.47, -.19, 0);
        }
        hoop(g, 0xffe0aa, 0, .344, 0, .072, .037, 16);
        return g;
      };
      bun(set, -1.144, .737);
      bun(set, -1.14, -.274);
      for (const z of [.737, -.274]) shade(set, -1.14, 1.79, z, 1.23, 1.12, .75);
      const prize = bake(bun(scene, -.18, .212));
      const bunShade = shade(set, -.18, 1.79, .212, 1.23, 1.12, .76);
      for (let i = 0; i < 2; ++i) {
        const jar = group(set, i ? 2.64 : -2.5, 1.49, i ? -.14 : .616, i ? .87 : 1);
        shade(jar, 0, 0, 0, 1.15, .93);
        cone(jar, 0x09788c, 0, .26, 0, .219, .279, .52, 16);
        hoop(jar, gold, 0, .48, 0, .274, .032);
        for (let j = 0; j < 9; ++j) {
          const dx = (rng() - .5) * .36, dz = (rng() - .5) * .33;
          stick(jar, 0xffbd64, [dx, .45, dz], [dx * 2, 1.12 + rng() * .22, dz * 2], .021, .025, 5);
        }
      }
      // The tail is visible before its owner. The bun follows the moving paw.
      const orange = 0xff982f, stripe = 0xb74523, cream = 0xffeccc;
      const tail = group(scene, .63, 1.22, -1.58);
      const tailShape = [[0, 0, 0], [.12, .75, .08], [-.19, 1.3, .03], [-.14, 1.6, .04], [.12, 1.7, .08]];
      tube(tail, orange, tailShape, .132, 26, 9);
      ball(tail, cream, .108, 1.7, .088, .14);
      for (const [a, b, angle] of [[-.035, 1.04, .51], [-.172, 1.27, .23], [-.19, 1.51, -.27]])
        cone(tail, stripe, a, b, .04, .14, .14, .1).rotation.z = angle;
      bake(tail);
      const cat = group(scene, 1.27, 0, -.32), face = group(scene);
      ball(cat, orange, 0, 1.94, 0, .645, .82, .516, 16);
      ball(cat, cream, 0, 1.87, .24, .53, .69, .39, 16);
      ball(face, orange, 0, 0, 0, .828, .711, .687, 26);
      for (const side of [-1, 1]) {
        const ear = group(face, side * .536, .496, -.015);
        ear.rotation.z = -side * .28;
        cone(ear, orange, 0, 0, 0, .386, .054, .805, 6);
        cone(ear, 0xf88b7b, 0, .07, .106, .25, .029, .48, 6);
        ball(face, cream, side * .182, -.184, .531, .366, .278, .165, 15);
        eyes(face, side * .316, .038, .624, .087);
        ball(face, 0xf87655, side * .502, -.108, .533, .106, .043, .04);
        for (const k of [0, 1]) {
          stick(face, 0xffecd1, [side * .45, -.17, .66], [side * .91, -.13 - k * .176, .53], .011);
          ball(face, stripe, side * .755, .116 - .16 * k, .211, .063, .045, .19).rotation.y = side * .25;
        }
        tube(face, 0x6b3430, [[0, -.16, .721], [.076 * side, -.208, .714], [.141 * side, -.18, .707]], .014, 8);
      }
      for (let i = -1; i <= 1; ++i)
        ball(face, stripe, i * .16, .521, .397, .061, .19 - .043 * Math.abs(i), .088).rotation.x = -.78;
      ball(face, 0x9e4441, 0, -.117, .704, .071, .048, .052);
      bake(face);
      bake(cat);
      const arms = [-1, 1].map(d => ({
        g: ball(scene, orange, 0, 0, 0, .159, .162, .32, 14),
        paw: ball(scene, cream, 0, 0, .295, .174, .167, .164, 14), d
      }));
      const whisk = (g, a, b) => {
        const u = V(...a), v = V(...b);
        g.position.copy(u.lerp(v, .5));
        g.scale.z = V(...a).distanceTo(v) * .58;
        g.quaternion.setFromUnitVectors(V(0, 0, 1), v.sub(V(...a)).normalize());
      };
      const shadow = shade(set, 1.33, 1.491, .19, 2.41, 1.63, .73);
      const steam = [];
      for (let i = 0; i < 14; ++i) steam.push(haze(scene, 0xffe7ca, 0, 0, 0, .4, .56, .2));
      flecks(226, 0xffc055, .133, .89, (i, t) =>
        [8 * sin(i * 2.45) + .32 * sin(t + i), (i * 3.6 + .34 * t) % 10, 3.5 - i * 23.5 % 27]);
      return t => {
        if (t < 4) shot(t, 0, 4, [-2, 7.45, 14.3], [.68, 3.8, 7.62], [0, 4.74, -9], [0, 2.46, -.12]);
        else if (t < 7) shot(t, 4, 7, [-.94, 5.18, 3.4], [.32, 4.53, 3.15],
          [-.571, 2.05, .23], [-.297, 2.2, .07]);
        else if (t < 11) shot(t, 7, 11, [-.5, 3.92, 4.57], [.332, 3.29, 3.76],
          [.06, 2.51, .09], [.42, 2.55, .15]);
        else shot(t, 11, 16, [1.84, 3.47, 3.41], [1.08, 3.95, 5.34], [.94, 2.56, .23], [.07, 2.56, 0]);
        const rise = ease(t, 6.77, 7.88), reach = ease(t, 8.17, 9.1), take = ease(t, 9.28, 10.92);
        const sway = .04 * sin(3.42 * t), nibble = ease(t, 11, 12) * pow(.5 + .5 * sin(4.8 * t), 3);
        const leap = ease(t, 7.45, 8.18);
        cat.position.y = -2.65 * (1 - rise) + sway + .18 * sin(PI * leap);
        cat.position.z = -1.96 + 1.64 * leap;
        face.position.set(1.19 - .186 * (reach - take), 2.83 + cat.position.y - .074 * nibble, cat.position.z + .178);
        face.rotation.set(.49 - .43 * take + .13 * nibble, -.55 + .59 * take, .069 * sin(t * 3.1));
        tail.rotation.z = .36 * sin(3.42 * t);
        tail.position.y = 1.21 - rise * 1.22;
        shadow.material.opacity = rise * .72;
        prize.position.set(-.18 + take * 1.433, 2.057 + .41 * sin(PI * take) + take * (.123 + .16 * nibble + sway),
          .212 + take * .564);
        bunShade.material.opacity = .75 * (1 - take);
        arms.forEach(({ g, paw, d }) => {
          const k = d < 0 ? reach : ease(t, 9.19, 10.25);
          const dx = d < 0 ? .315 - .632 * ease(t, 9.72, 10.71) : .317;
          const x = lerp(1.245 + d * .508, prize.position.x + dx, k);
          const y = lerp(1.85 + cat.position.y, prize.position.y + .098 * (1 - take), k);
          const z = lerp(cat.position.z + .92, prize.position.z + .221, k);
          whisk(g, [1.24 + d * .42, 2.105 + cat.position.y, cat.position.z + .416], [x, y, z]);
          paw.position.set(x, y, z);
          g.visible = paw.visible = rise > .83;
        });
        steam.forEach((s, i) => {
          const k = (i * .166 + t * .68) % 1;
          s.position.set(-1.13 + .377 * sin(i * 7.17 + k * 4), 2.33 + 1.04 * k, .23 + .48 * cos(i));
          s.material.opacity = .212 * sin(PI * k);
          s.scale.set(.27 + k * .36, .46 + .47 * k, 1);
        });
      };
    }

    function oasis() {
      sky(0x258cfa, 0xffdf99, 14, 63, 0xfff4dd, 0xffaf83, 0xffedb1, 2.26, [-5, 9, 5]);
      sunDisk(-15, 17, -49, 4.3);
      clouds('!#fff7db', -37, 10.5);
      // Rippling dunes with a distinct crest on the lee side.
      box(set, 0xffaf49, 0, -.35, -8, 124, .7, 72);
      for (let i = 0; i < 5; ++i) {
        const z = -19.25 - i * 5.2;
        const point = (u, v) => {
          const x = 108 * (u - .5), d = v - .48;
          const ridge = .58 * sin(x * .206 + i * 2) + .38 * cos(x * .31 + i * .9);
          return [x, (4.52 + i * 1.59 + 2.34 * ridge) * (1 - pow(Math.abs(d) * 2.21, 1.41)),
            z + d * (13 + i * 4.42) + 1.41 * sin(.38 * x + .34 * i)];
        };
        grid(set, i % 2 ? 0xff9036 : 0xf47a31, 90, 15, point);
        tube(set, 0xffca66, Array.from({ length: 77 }, (_, j) => point(j / 76, .48)), .058, 88, 4);
      }
      for (const d of [-1, 1]) {
        grid(set, 0xff9833, 30, 28, (u, v) => {
          const z = -16 + v * 34;
          return [d * (10.52 + 19 * u + 1.61 * sin(z * .35)), 5 * sin(PI * u) * (1 + .34 * sin(z * .6)) - .35, z];
        });
      }
      function pool(c, x, y, z, w, d) {
        const m = cone(set, c, x, y, z, w, w, .04, 78);
        m.scale.z = d;
      }
      pool(0xffcf73, -.72, .011, -5.7, 10.2, 5.54);
      pool(0xb0f2c7, -.72, .03, -5.7, 9.77, 5.35);
      pool(0x20c5c9, -.72, .047, -5.7, 9.49, 5.16);
      pool(0x149bb7, -.72, .063, -5.7, 8.54, 4.65);
      pool(0xf9b355, -.7, .105, -9.4, 7.47, 4.96);
      pool(0xfc942c, -.7, .132, -9.7, 6.54, 4.94);
      glints(-.04, -2.89, 14.48, 2.8, .094, 100, '!#9dffff');
      for (const [x, z] of [[-1.4, -3.7], [2, -2.42], [-5.4, -2.92], [5.28, -4.15]]) ripples(x, .074, z, .72, 0xb4ffff);
      // The oasis compound sits on a spit of sand inside the crescent.
      tower(set, -1.43, .17, -7.85, .88, 4, false);
      for (let i = 0; i < 5; ++i) {
        const x = i * 2.33 - 5.68, z = -7.15 + .31 * cos(i);
        if (i === 2) continue;
        box(set, 0xffc579, x, .99, z, 2.31, 1.62, 1.82);
        roof(set, x, 1.72, z, 1.27, .91, 0x157177, 0xf3b63f, false);
        for (let k = -2; k < 3; ++k)
          box(set, k % 2 ? 0x12696a : 0xa34721, x + .43 * k, .91, z + .93, .29, 1.15, .081);
      }
      function palm(x, y, z, size, hero = false) {
        const g = group(set, x, y, z, size);
        shade(g, .34, .016, 0, 3.41, 1.48, .72);
        for (let i = 0; i < 14; ++i) {
          const k = i / 14;
          cone(g, i % 2 ? 0xad5834 : 0xc26a2b, .17 * sin(PI * k), .143 + k * 4.01, 0, .156, .222 - .052 * k, .32, 8);
        }
        for (let i = 0; i < 11; ++i) {
          const a = i * 2.4, b = i === 0 ? 1.96 : 1.64 + rng() * .72;
          const leaf = group(g, 0, 3.97, 0);
          leaf.rotation.y = .38 + a;
          if (hero && i === 8) leaf.rotation.y += 1.36;
          const height = i === 0 ? .37 : .37 + rng() * .72;
          const point = (u, v) => [-b * u, height * sin(PI * u) - .44 * u * u - .17 * Math.abs(2 * v - 1),
            .38 * pow(sin(PI * u), .58) * (2 * v - 1)];
          grid(leaf, pick([0x078454, 0x1aa55a, 0x7db731, 0x379b36]), 8, 2, point);
          if (hero) {
            tube(leaf, 0xccdc54, [0, .2, .4, .63, .84, 1].map(k => point(k, .5)), .021, 8);
            for (let j = 1; j < 7; ++j) for (const d of [0, 1])
              stick(leaf, 0xa1c340, point(j / 8, .5), point(j / 8 + .09, d), .012, .004, 4);
          }
        }
        for (const d of [-1, 0, 1]) ball(g, 0xd16b23, d * .215, 3.84, .15, .142, .184, .142);
      }
      pool(0xffcf73, 7.9, .123, -3.24, 2.23, 1.94);
      palm(6.48, .143, -3.36, 1, true);
      for (const [x, z, s] of [[8.4, -4.1, .68], [-7.21, -8.04, .81], [-5.68, -5.9, .61], [2.95, -5.98, .56], [4.58, -6.87, .91],
        [-8.14, .62, 1.08], [-9.7, -1.1, .73], [10.04, -.92, .81]]) palm(x, .15, z, s);
      for (let i = 0; i < 121; ++i) {
        const x = rng() * 24 - 12, z = rng() * 9.8;
        ball(set, pick([0xe77929, 0xffce68, 0xd88141]), x, 0, z, rng() * .22 + .05, rng() * .12 + .012, .12, 6);
      }
      // A small caravan, with the nearest rider's folded pack and woven sash.
      function camel(x, z, s, featured) {
        const g = group(set, x, 0, z, s), hide = 0xdd8636, light = 0xffbd65, dark = 0x743623;
        shade(g, .28, .012, .01, 5.04, 2.03, .84);
        const n = featured ? 16 : 8;
        ball(g, hide, 0, 1.82, 0, 1.32, .829, .63, n);
        for (const d of [-1, 1]) {
          ball(g, hide, d * .53, 2.38, 0, .531, .663, .51, n);
          for (const f of [-1, 1]) {
            const leg = group(g, d * .774, 0, f * .33);
            const dx = f * d * .096;
            stick(leg, hide, [0, 1.78, 0], [dx, .79, 0], .266, .102, 8);
            ball(leg, hide, dx, .79, 0, .147, .152, .139, 8);
            stick(leg, light, [dx, .79, 0], [dx * 1.5, .17, 0], .105, .109, 8);
            ball(leg, dark, dx * 1.5 - .061, .137, 0, .189, .142, .139, 8);
          }
        }
        tube(g, hide, [[-.77, 1.7, 0], [-1.21, 1.98, 0], [-1.43, 2.56, 0], [-1.58, 3.21, .04]], .297, 13, 10);
        const head = group(g, -1.69, 3.283, .077);
        head.rotation.y = .39;
        ball(head, hide, 0, 0, 0, .48, .433, .409, n);
        ball(head, light, -.391, -.146, 0, .388, .258, .37, n);
        for (const d of [-1, 1]) {
          ball(head, hide, .19, .293, .273 * d, .11, .286, .106).rotation.z = -.435;
          ball(head, dark, -.673, -.082, d * .218, .059, .047, .052);
          if (d === 1) eyes(head, -.118, .096, .39, .073);
          tube(head, dark, [[-.723, -.24, d * .17], [-.57, -.237, d * .311], [-.41, -.208, d * .359]],
            .014, 7);
        }
        tube(g, dark, [[1.13, 2, 0], [1.39, 1.6, .12], [1.5, 1.22, .165]], .064, 9);
        ball(g, dark, 1.52, 1.1, .164, .094, .2, .099);
        for (const d of [-1, 1]) {
          const cloth = group(g, 0, 2.2, .588 * d);
          box(cloth, 0x067789, 0, 0, 0, 1.56, .99, .107);
          box(cloth, gold, 0, -.396, .067 * d, 1.53, .063, .047);
          box(cloth, gold, 0, .407, .067 * d, 1.53, .063, .047);
          for (let k = -2; k <= 2; ++k) {
            box(cloth, 0xffc25e, k * .297, 0, .071 * d, .183, .183, .027).rotation.z = .785;
            box(cloth, 0xbd4822, k * .297, 0, .091 * d, .1, .1, .02).rotation.z = .785;
            cone(cloth, 0xff9f25, k * .32, -.567, 0, .071, .023, .226, 6);
          }
        }
        stick(g, 0x70412a, [-.69, 2.91, .164], [.624, 2.91, .164], .24, .24, 12);
        for (const d of [-1, 1]) stick(g, 0xffd486, [.45 * d, 2.91, .164], [.532 * d, 2.91, .164], .269, .269, 12);
        if (featured) {
          tube(g, 0x007883, [[-1.68, 3.16, .414], [-1.49, 2.38, .472], [-.971, 2.24, .56], [-.682, 2.82, .37]], .032);
          hoop(g, dark, -1.48, 2.74, 0, .326, .054).rotation.z = -.217;
          ball(g, gold, -1.61, 2.536, .305, .092);
        }
      }
      camel(-3.72, .721, 1, true);
      camel(.28, .36, .779, false);
      camel(3.26, .426, .671, false);
      flecks(275, 0xffe268, .109, .92, (i, t) =>
        [(i * 9.07 + t * (2.17 + .71 * cos(i))) % 23 - 12, 1.873 + 1.85 * sin(.612 * t + i * 1.13) + .008 * i, 3.68 * cos(i * 1.7)]);
      // A striped silk scarf. The free end flutters, then catches across a palm frond.
      const rows = 6, cols = 52, ribbon = grid(scene, 0xe71531, cols, rows, (u, v) => [u, 0, v]);
      const colors = [];
      for (let i = 0; i <= rows; ++i) for (let j = 0; j <= cols; ++j) {
        const border = i === 0 || i === rows || [2, 5, 47, 50].includes(j);
        const col = new T.Color(border ? 0xffce54 : 0xf00831);
        colors.push(col.r, col.g, col.b);
      }
      ribbon.geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
      ribbon.material = new T.MeshPhongMaterial({ vertexColors: true, side: T.DoubleSide, shininess: 57, specular: 0x341c17 });
      ribbon.frustumCulled = false;
      return t => {
        const lift = ease(t, 5.27, 7.39), travel = ease(t, 5.97, 12.08), hook = ease(t, 11.41, 12.92);
        const x = -3.54 + 7.78 * travel, y = 3.062 + .775 * lift + .93 * sin(travel * PI), z = 1.046 - 3.964 * travel;
        const attr = ribbon.geometry.attributes.position;
        for (let i = 0; i <= rows; ++i) for (let j = 0; j <= cols; ++j) {
          const u = j / cols, v = i / rows - .5, edge = (2 * u - 1);
          const wave = sin(8 * u - 5.73 * t) * .179 + .08 * sin(15 * u - 6.2 * t);
          const free = min(1, u * 1.5 + travel * 2.5);
          const ax = x + 2.53 * u + .101 * wave;
          const ay = y + free * (wave + .14 * sin(t * 3.7)) - (1 - lift) * .42 * u + .38 * v + .834 * ease(t, 9.78, 11.38);
          const az = z + .19 * cos(5 * u + 2.7 * t) * free + .25 * v;
          const bx = 5.27 + .304 * edge + .376 * v + .285 * edge * sin(4 * t - u * 4);
          const by = 4.51 - 1.42 * pow(Math.abs(edge), 1.29) + wave * edge * .26;
          const bz = -2.861 + .31 * Math.tanh(edge * 6) - .204 * v + .067 * sin(t * 5 - 6 * edge);
          attr.setXYZ(i * (cols + 1) + j, lerp(ax, bx, hook), lerp(ay, by, hook), lerp(az, bz, hook));
        }
        attr.needsUpdate = true;
        ribbon.geometry.computeVertexNormals();
        if (t < 4) shot(t, 0, 4, [-6.3, 10.89, 17.62], [1.05, 6.7, 11.23], [.23, 3.65, -5.14], [-1.64, 2.33, -2.4]);
        else if (t < 7.66) shot(t, 4, 7.66, [-5.36, 3.81, 6.1], [-2.02, 3.96, 6.22], [-3.68, 2.77, .972], [-2.16, 3.7, .85]);
        else if (t < 12.1) {
          camera.position.set(x + .86, y + 1.307, z + 6.64);
          camera.lookAt(x + 1.696, y - .435 + .511 * ease(t, 9.78, 11.38), z);
        } else shot(t, 12.1, 16, [3.71, 4.04, 1.54], [5.723, 3.63, 1.12], [5.65, 4.038, -2.79], [5.62, 3.9, -2.84]);
      };
    }

    function riceFields() {
      sky(0x62abf4, 0xffc986, 11, 69, 0xffe5d7, 0x8ab6a4, 0xffefc6, 2.02, [-1, 4, 3]);
      sunDisk(11.5, 18.3, -48, 3.42);
      clouds('!#fff0d5', -34, 11.9);
      for (let j = 0; j < 4; ++j) {
        const mat = [0x117872, 0x116572, 0x2f7375, 0x3684a2][j];
        grid(set, mat, 91, 8, (u, v) => {
          const x = 102 * (u - .5), rise = 3.72 * sin(x * .216 + j * 2.2) + 1.64 * cos(.42 * x - .86 * j) + .58 * sin(.86 * x);
          return [x, (7.96 + rise + 2.29 * j) * pow(1 - v, .79) - .5, -30 - 6.8 * j + v * 8.8 + .7 * cos(.46 * x)];
        });
        for (let i = 0; i < 8; ++i) {
          const layer = haze(scene, 0xffebde, -32 + 9 * i, 6.57 + rng() * 3 + j * 1.1, -24 - j * 5.2, 24, 5.2, .46);
          const start = layer.position.x;
          animations.push(t => { layer.position.x = start + .24 * t; });
        }
      }
      // Curved terrace rims retain the water. Each successive field has its own water level.
      const water = new T.ShaderMaterial({
        side: T.DoubleSide, uniforms: { time: { value: 0 } },
        vertexShader: `
          varying vec3 p;
          void main() {
            vec4 world = modelMatrix * vec4(position, 1.0);
            p = world.xyz;
            gl_Position = projectionMatrix * viewMatrix * world;
          }`,
        fragmentShader: `
          varying vec3 p;
          uniform float time;
          void main() {
            float ripple = .03 * sin(26.0 * p.z + 1.4 * sin(4.0 * p.x + time) + time * 2.4)
                         + .018 * sin(50.0 * p.z + p.x * 2.6 + time * 1.8);
            float depth = smoothstep(-.4, 18.0, -p.z);
            float warmth = smoothstep(.0, 1.0, 1.0 - .086 * abs(p.x - 5.5) + ripple);
            float facets = .50 + .22 * sin(p.y * 24.0) + .15 * sin(.53 * p.z + p.x * .43) + ripple;
            vec3 turquoise = mix(vec3(.008,.247,.35),vec3(.066,.803,.73),facets);
            vec3 dawn = mix(vec3(.08,.412,.778),vec3(1.,.576,.455),warmth + ripple * 2.);
            vec3 c = mix(turquoise,dawn,smoothstep(.06, 1., depth + .28 * warmth));
            c += vec3(1., .81, .27) * pow(warmth,4.) * (.25 + depth) * (.5 + ripple * 6.5);
            c += vec3(.69,.93,.83) * smoothstep(.038, .048, ripple) * (.13 + .44 * warmth);
            gl_FragColor = vec4(mix(c, vec3(1.,.58,.24), smoothstep(13.,58.,length(cameraPosition-p))),1.);
            #include <colorspace_fragment>
          }`
      });
      animations.push(t => { water.uniforms.time.value = t; });
      function ridge(i, x) {
        if (i < 0) return 3.35 + .43 * sin(x * .76) - 2.47 * (i + 1);
        if (i === 0) return -1.942 + .263 * sin(.626 * x);
        const a = min(1, i * .37);
        return -2.02 - 2.38 * i + a * (2.96 * sin(.23 * x + .24 * i) + 1.24 * sin(.42 * x + .406 * i));
      }
      function bank(i, x) { return .323 + .417 * i + .049 * sin(1.59 * x + i * .63); }
      grid(set, 0x538c37, 100, 6, (u, v) => {
        const x = 65 * (u - .5);
        return [x, 4.822 + 2.15 * v * (1.3 + sin(x * .383)), ridge(12, x) - 9 * v];
      });
      for (let i = -4; i < 12; ++i) {
        const x = u => (u - .5) * 65;
        const band = (color, y0, y1, offset1, offset2) =>
          grid(set, color, 113, 1, (u, v) =>
            [x(u), bank(i, x(u)) + lerp(y0, y1, v), ridge(i, x(u)) + lerp(offset1, offset2, v)]);
        band(0x735124, -.798, -.09, .4, .287);
        band(0x4f962a, -.15, -.005, .334, .216);
        band(i % 2 ? 0xb4d232 : 0xc0dc38, -.005, .042, .216, -.03);
        band(i % 2 ? 0xf2cb4e : 0xe4bd49, .042, 0, -.03, -.38);
        band(0x4d8525, 0, -.78, -.38, -.48);
        grid(scene, water, 116, 1, (u, v) => [x(u), (i + 1) * .417, lerp(ridge(i + 1, x(u)), ridge(i, x(u)), v)]);
      }
      function grass(x, y, z, s, n = 4) {
        for (let i = 0; i < n; ++i) {
          const dx = (rng() - .5) * s, dz = (rng() - .5) * s;
          const tip = [x + dx, y + (.49 + rng() * .63) * s, z + dz];
          stick(set, pick([0x61971d, 0x93ba20, 0xc5d42b]), [x + dx * .32, y, z + dz * .32], tip, .084 * s, .02 * s, 4);
          if (i % 2 === 0) ball(set, 0xffbe21, ...tip, .06 * s, .144 * s, .061 * s, 5).rotation.z = .4;
        }
      }
      for (let i = -1; i < 9; ++i) for (let j = 0; j < 59; ++j) {
        const x = rng() * 34 - 17, s = (.116 + .22 * rng()) * (i < 1 ? 1.54 : 1);
        grass(x, bank(i, x) - .061, ridge(i, x) + .036, s, i < 1 ? 5 : 2);
      }
      function tree(x, i, s) {
        const g = group(set, x, bank(i, x) - .11, ridge(i, x) + .064, s);
        cone(g, 0x76452f, 0, .73, 0, .148, .08, 1.46, 7);
        for (const d of [-1, 1]) {
          stick(g, 0x71492f, [0, .61, 0], [d * .513, 1.26, .05], .08, .04, 6);
          ball(g, d < 0 ? 0x70b732 : 0x319351, d * .41, 1.52, .034, .62, .69, .67, 8);
        }
        ball(g, pick([0x98c538, 0x319747, 0xb1c433]), -.04, 1.97, -.117, .76, .851, .764, 8);
      }
      for (let i = 0; i < 32; ++i) {
        const x = (i % 2 ? -1 : 1) * (6.42 + 11 * rng());
        tree(x, Math.floor(rng() * 9), .61 + rng() * 1.02);
      }
      for (let i = 0; i < 10; ++i) {
        const x = (i - 5) * 1.99, j = 6 + i % 3;
        const hut = group(set, x, bank(j, x) - .079, ridge(j, x), .61 + .23 * rng());
        box(hut, 0xffd796, 0, .831, 0, 2.52, 1.737, 1.72);
        for (const d of [-1, 1]) {
          box(hut, 0x854629, d * .88, 1.023, .87, .47, .513, .058);
          box(hut, 0xffb951, d * .88, 1.023, .906, .378, .41, .058);
          box(hut, 0x843d26, d * .88, 1.023, .948, .06, .43, .04);
        }
        box(hut, 0x602f22, 0, .614, .87, .624, 1.224, .071);
        cone(hut, 0x674639, 0, 1.908, 0, 2.184, .97, .758, 4).rotation.y = .785;
        cone(hut, 0x8d5b2f, 0, 2.57, 0, 1.29, .45, .657, 4).rotation.y = .785;
      }
      // A straw scarecrow wearing a stitched hat with a red band.
      const sx = -3.14, sz = ridge(0, sx), straw = 0xfbb540;
      const scarecrow = group(set, sx, .311, sz);
      stick(scarecrow, 0x754423, [0, -.215, 0], [0, 2.91, 0], .102);
      cone(scarecrow, 0x2355a3, 0, 1.639, 0, .613, .434, 1.164, 12);
      for (const d of [-1, 1]) {
        stick(scarecrow, 0x2656a9, [.238 * d, 1.981, 0], [d * 1.168, 1.823, 0], .217, .204, 12);
        stick(scarecrow, 0xffb732, [.99 * d, 1.858, 0], [d * 1.061, 1.853, 0], .216, .214, 12);
        for (let j = -4; j <= 4; ++j)
          stick(scarecrow, straw, [1.093 * d, 1.822, 0], [(1.412 + .216 * rng()) * d, 1.781 + j * .05, rng() * .2], .045, .024, 5);
      }
      for (let k = 0; k < 16; ++k)
        stick(scarecrow, straw, [(rng() - .5) * .942, 1.398, 0], [(rng() - .5) * 1.227, .76 + .19 * rng(), .084], .032);
      for (let i = 0; i < 3; ++i) ball(scarecrow, 0xffc537, 0, 1.828 - .246 * i, .513 + i * .034, .051);
      const head = group(scarecrow, 0, 2.732, 0);
      ball(head, 0xffd08e, 0, 0, 0, .626, .578, .586, 24);
      for (const d of [-1, 1]) {
        eyes(head, d * .224, .008, .553, .056);
        ball(head, 0xf27543, d * .343, -.122, .478, .083, .048, .029).rotation.y = d * .42;
      }
      tube(head, 0x6e3925, [[-.196, -.18, .522], [0, -.269, .536], [.196, -.18, .522]], .016);
      for (let i = -2; i <= 2; ++i)
        stick(head, 0x6e3925, [i * .067, -.223 + .01 * i * i, .545], [i * .067, -.294 + .01 * i * i, .545], .011);
      for (let i = 0; i < 26; ++i) {
        const a = i * TAU / 26;
        stick(head, 0xa8752a, [sin(a) * .279, .56, cos(a) * .279],
          [sin(a) * .624, .09 + .22 * rng(), cos(a) * .624], .073, .036);
      }
      hoop(scarecrow, 0xe53936, 0, 2.22, 0, .414, .122);
      tube(scarecrow, 0xe53936, [[.284, 2.21, .264], [.61, 2.112, .309], [.966, 2.208, .27]], .079);
      const hat = group(scene), brim = 0xd77b20;
      cone(hat, straw, 0, .226, 0, .92, .126, .451, 38);
      hoop(hat, brim, 0, .014, 0, .907, .043, 44);
      cone(hat, 0xe72d31, 0, .209, 0, .673, .464, .126, 36);
      for (let j = 0; j < 32; ++j) {
        const a = TAU * j / 32;
        stick(hat, 0xe49223, [.885 * sin(a), .026, .885 * cos(a)], [.133 * sin(a), .457, .133 * cos(a)], .009, .009, 4);
      }
      for (let j = 0; j < 4; ++j)
        hoop(hat, 0xffdf6e, 0, .058 + j * .109, 0, .833 - j * .192, .012, 36);
      ball(hat, 0xe83e21, 0, .466, 0, .112, .091, .112);
      bake(hat);
      const duck = group(scene), ivory = 0xfffbea;
      ball(duck, ivory, -.227, .146, 0, .695, .447, .54, 22);
      ball(duck, ivory, .086, .751, 0, .49, .489, .492, 24);
      for (const d of [-1, 1]) {
        ball(duck, ivory, -.397, .257, d * .36, .49, .236, .193, 16).rotation.z = -.223;
        eyes(duck, .282, .784, d * .423, .057);
        ball(duck, 0xffb284, .181, .656, d * .47, .094, .047, .024, 12);
      }
      ball(duck, ivory, -.758, .357, 0, .317, .162, .246).rotation.z = -.579;
      ball(duck, 0xf78119, .584, .621, 0, .244, .074, .252, 16);
      ball(duck, 0xffab1f, .586, .681, 0, .253, .103, .26, 16);
      bake(duck);
      const wake = ripples(0, 0, 0, 1.28, 0xb8fffc);
      const dark = shade(scene, 0, .005, 0, 2.58, 1.852, .59, 0x075462);
      const leaves = [];
      for (let i = 0; i < 23; ++i) {
        const g = group(scene), size = .14 + rng() * .093;
        ball(g, i % 2 ? 0xfe6324 : 0xffbc17, 0, .032, 0, size, .032, size * .544, 9);
        stick(g, 0x9a4d1e, [-size, .059, 0], [size * 1.418, .052, 0], .009);
        bake(g);
        leaves.push({ g, x: 12.1 - .817 * i, z: (i % 2 ? 1.46 : -.378) + (rng() - .5) * 1.04 });
      }
      glints(0, .21, 24, 4.7, .019, 85, '!#adffff');
      flecks(120, 0xffee6c, .107, .72, (i, t) => [((i * 9.47 + t * .464) % 24) - 12,
        3.826 + 3.324 * sin(i * 8.32 + t * .63), 2.1 - i * 1.71 % 11]);
      return t => {
        const launch = ease(t, 4.72, 7.29), land = ease(t, 6.841, 7.45), reveal = ease(t, 9.026, 10.681);
        const swim = ease(t, 9.01, 16.935), drift = ease(t, 7.534, 9.26);
        const x = lerp(sx, .217, launch) - .586 * drift + 4.248 * swim;
        const z = lerp(sz, .573, launch) + swim * .17;
        const bob = .043 * sin(t * 4.754);
        duck.position.set(x - .044, -1.29 * (1 - reveal) + bob, z);
        duck.rotation.set(.027 * sin(3.45 * t), -.434 + .117 * sin(t * 3.14), .039 * sin(5 * t));
        hat.position.set(x, 3.454 * (1 - launch) + .061 + 1.459 * sin(launch * PI) + land * bob * .662 + 1.032 * reveal, z);
        hat.rotation.set(.098 + .117 * sin(PI * launch) + .026 * sin(4 * t), 4.6 * launch,
          -.034 + launch * .097 + .626 * sin(launch * PI * 2) + .055 * sin(4 * t));
        wake.position.set(x, .011, z);
        wake.visible = t > 7.159;
        dark.position.set(x, .01, z);
        dark.material.opacity = .633 * land;
        leaves.forEach(({ g, x: start, z: waterline }, i) => {
          g.position.set(start - t * .465, 0, waterline + .112 * sin(t + i));
          g.rotation.y = .924 * sin(t * .972 + i * 1.644);
        });
        if (t < 4) shot(t, 0, 4, [-6.73, 12.17, 16.79], [-.449, 6.336, 9.381], [.294, 3.87, -8.21], [-1.81, 2.324, -2.82]);
        else if (t < 7.89) {
          const f = ease(t, 4.7, 7.46);
          camera.position.set(-3.819 + 4.38 * f, 4.24 - 1.247 * f + 1.317 * sin(PI * f), 3.332 + 2.179 * f);
          camera.lookAt(-2.63 + 2.506 * f, 2.984 - 2.467 * f + 1.452 * sin(PI * f), -2.13 + 2.516 * f);
        } else if (t < 11.624) shot(t, 7.89, 11.624, [-.953, 2.107, 4.236], [1.937, 1.652, 4.03], [.075, .34, .569], [.817, .832, .58]);
        else {
          const k = (t - 11.624) / 4.376;
          camera.position.set(x + 2.147 - k * 1.928, 1.501 + .719 * k, 4.087 + 1.767 * k);
          camera.lookAt(x + .382 - .987 * k, .699, z);
        }
      };
    }

    const update = key === 'city' ? nightMarket() : key === 'desert' ? oasis() : riceFields();
    bake(set);
    return t => {
      update(t);
      for (const animate of animations) animate(t);
    };
  };
})();
