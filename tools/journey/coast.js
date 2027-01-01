// Off-line Three.js sets for the West Lake and Gulangyu short films.
// Positions and motion are deterministic, including when frames are rendered out of order.
window.makeCoast = function makeCoast(scene, camera, key) {
  const T = THREE, lake = key === 'lake', PI = Math.PI, {sin, cos} = Math
  let seed = lake ? 818 : 197
  const rand = (a = 0, b = 1) => a + (b - a) * ((seed = seed * 16807 % 2147483647) / 2147483647)
  const pick = arr => arr[Math.floor(rand(0, arr.length))]
  const mix = (a, b, v) => a + (b - a) * v
  function ease(t, a, b) {
    const x = Math.max(0, Math.min(1, (t - a) / (b - a)))
    return x * x * (3 - 2 * x)
  }
  const v = (...args) => new T.Vector3(...args)
  const group = (p, x = 0, y = 0, z = 0) => {
    const g = new T.Group()
    p.add(g)
    g.position.set(x, y, z)
    return g
  }
  function shot(pos, aim, fov = 42) {
    camera.position.set(...pos)
    camera.lookAt(...aim)
    camera.fov = fov
    camera.updateProjectionMatrix()
  }
  const earth = group(scene), tick = [], cache = {}, batches = new Map()
  const boxG = new T.BoxGeometry(), ballG = new T.SphereGeometry(1, 12, 8)
  const beanG = new T.SphereGeometry(1, 7, 5), stoneG = new T.DodecahedronGeometry()
  const ivory = 0xfff4d9, gold = 0xffb126, maroon = 0x933339, red = 0xe6322b
  const ink = 0x143052, wood = 0x8a4332, dark = 0x54293b, blue = 0x166283
  const matte = new T.MeshLambertMaterial()
  function piece(p, geometry, color, x, y, z, w = 1, h = 1, d = 1) {
    // Collect local parts by geometry and moving parent, including per-instance tint.
    if (!batches.has(p)) batches.set(p, new Map())
    const kit = batches.get(p)
    if (!kit.has(geometry)) kit.set(geometry, [])
    const obj = new T.Object3D()
    obj.position.set(x, y, z)
    obj.scale.set(w, h, d)
    obj.tint = color
    kit.get(geometry).push(obj)
    return obj
  }
  const box = (p, c, ...a) => piece(p, boxG, c, ...a)
  const ball = (p, c, ...a) => piece(p, ballG, c, ...a)
  const puff = (p, c, ...a) => piece(p, beanG, c, ...a)
  const stone = (p, c, ...a) => piece(p, stoneG, c, ...a)
  function cyl(p, c, x, y, z, r, h, top = 1, n = 16) {
    const k = 'c' + n + '/' + top
    cache[k] ||= new T.CylinderGeometry(top, 1, 1, n)
    return piece(p, cache[k], c, x, y, z, r, h, r)
  }
  function bar(p, c, a, b, r, r2 = 1, n = 7) {
    const A = v(...a), B = v(...b), center = A.clone().lerp(B, 0.5)
    const o = cyl(p, c, ...center.toArray(), r, A.distanceTo(B), r2, n)
    o.quaternion.setFromUnitVectors(v(0, 1, 0), B.sub(A).normalize())
    return o
  }
  function ring(p, c, x, y, z, r, t) {
    const k = 'r' + t
    cache[k] ||= new T.TorusGeometry(1, t, 6, 24)
    return piece(p, cache[k], c, x, y, z, r, r, r)
  }
  function mesh(parent, geom, mat, x, y, z) {
    const m = new T.Mesh(geom, mat)
    parent.add(m)
    m.position.set(x, y, z)
    return m
  }
  const glowCanvas = document.createElement('canvas')
  glowCanvas.width = glowCanvas.height = 64
  const ctx = glowCanvas.getContext('2d'), radial = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
  radial.addColorStop(0, '#fff')
  radial.addColorStop(0.45, '#ffffff8f')
  radial.addColorStop(1, '#ffffff00')
  ctx.fillStyle = radial
  ctx.fillRect(0, 0, 64, 64)
  const soft = new T.CanvasTexture(glowCanvas)
  const shade = new T.MeshBasicMaterial({map: soft, color: 0x032046, transparent: true, opacity: 0.58, depthWrite: false})
  const glow = new T.SpriteMaterial({map: soft, color: 0xff9732, opacity: 0.48, blending: T.AdditiveBlending, depthWrite: false})
  function shadow(p, x, y, z, w, d) {
    const m = mesh(p, new T.PlaneGeometry(w, d), shade, x, y, z)
    m.rotation.x = -PI / 2
    return m
  }
  function lamp(p, x, y, z, r) {
    const sprite = new T.Sprite(glow)
    p.add(sprite)
    sprite.scale.setScalar(r * 6)
    sprite.position.set(x, y, z)
    mesh(p, ballG, new T.MeshBasicMaterial({color: 0xffda68}), x, y, z).scale.setScalar(r)
  }
  // Sunlit haze, reflected light, and small, moving facets of water.
  const haze = lake ? 0xffdec2 : 0xc2faff
  scene.fog = new T.FogExp2(haze, lake ? 0.034 : 0.03)
  scene.add(new T.HemisphereLight(lake ? 0xffedff : 0xe2f7ff, 0xffc0a1, 1.63))
  function sun(x, y, z, color, intensity) {
    const light = new T.DirectionalLight(color, intensity)
    light.position.set(x, y, z)
    scene.add(light)
  }
  sun(-6, 9, 4, 0xfff0cd, 2.04)
  sun(3, 3, -6, lake ? 0xffc78a : 0x96f5ff, 1.65)
  const clock = {value: 0}
  function surface(geometry, shader, colors) {
    const uniforms = {time: clock, fogTint: {value: new T.Color(haze)}}
    for (let i = 0; i < colors.length; i++) uniforms['c' + i] = {value: new T.Color(colors[i])}
    const material = new T.ShaderMaterial({
      uniforms, side: T.DoubleSide,
      vertexShader: `
        varying vec3 world;
        void main() {
          world=(modelMatrix*vec4(position,1.)).xyz;
          gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
        }`,
      fragmentShader: `
        varying vec3 world;
        uniform float time;
        uniform vec3 c0,c1,c2,fogTint;
        void main() {
          vec3 dir=normalize(world-cameraPosition);
          ${shader}
          gl_FragColor=vec4(rgb,1.);
          #include <colorspace_fragment>
        }`
    })
    return mesh(scene, geometry, material, 0, 0, 0)
  }
  surface(new T.SphereGeometry(150, 24, 12), `
    vec3 rgb=mix(fogTint,c0,smoothstep(.0,.54,dir.y));
    float angle=distance(dir,normalize(vec3(-.45,.29,-1.)));
    rgb+=c1*(.6*exp(-6.*angle)+1.-smoothstep(.086,.09,angle));
  `, [lake ? 0x43abdc : 0x148bf5, 0xfff0a5])
  surface(new T.PlaneGeometry(175, 175), `
    vec2 uv=world.xz;
    float a=uv.x*2.4+time;
    float b=uv.y*12.+sin(a)+time*1.4;
    float s=sin(b*.97)+sin(a*1.3-uv.y*5.+time*.2)+sin(uv.y*26.+sin(a*3.2)-time*.9);
    float depth=length(world-cameraPosition);
    float pattern=cos(uv.x*.9-uv.y*.31+time*.3)+sin(uv.y*.7+time*.5);
    vec3 rgb=mix(c0,c1,clamp(.53+pattern*.12+s*.04+dir.y*.17,0.,1.));
    rgb+=c2*(smoothstep(2.28,2.83,s)+.12*smoothstep(1.5,1.8,s));
    rgb+=vec3(.8,.5,.18)*exp(-17.*abs(dir.x+.45))*smoothstep(.0,2.,s);
    rgb=mix(rgb,fogTint,smoothstep(5.,42.,depth));
  `, lake ? [0x0ebba8, 0x156b9f, 0x90f4e2] : [0x18ecce, 0x065ab8, 0x9afaff]).rotation.x = -PI / 2
  for (let j = 0; j < 19; j++) {
    const x = rand(-43, 55), h = rand(6, 15), z = rand(-42, -27)
    for (let k = -3; k <= 3; k++) {
      const r = 3 - Math.abs(k) * .6
      puff(earth, ivory, x + k * 1.45, h + r / 2, z, r, r * rand(.4, .9), 1.3)
    }
  }
  for (let i = 0; i < 26; i++) {
    const x = rand(-38, 40), h = rand(4, 11), z = rand(-40, -20)
    stone(earth, pick([0x11798b, 0x036f7a, 0x247fb7]), x, -1.2, z, rand(6, 14), lake ? h : h * .59, 6).rotation.y = i
  }
  function tree(x, y, z, r, pink) {
    cyl(earth, wood, x, y + r, z, r * .17, r * 2.1, .5, 6)
    const colors = pink ? [0xff6784, 0xff9db1, 0xffc9ca] : [0x088478, 0x32ab5f, 0x8acc40]
    for (let k = 0; k < 5; k++) {
      const a = k * 1.57, l = (k === 4 ? 0 : .6) * r
      puff(earth, colors[k === 4 ? 2 : k % 2], x + cos(a) * l, y + r * (k === 4 ? 2.63 : 2.04), z + sin(a) * l, r * .88, r * .85, r * .9)
    }
  }

  if (lake) westLake()
  else sea()
  for (const [parent, kit] of batches) {
    for (const [geometry, list] of kit) {
      const cluster = new T.InstancedMesh(geometry, matte, list.length)
      for (const [idx, obj] of list.entries()) {
        obj.updateMatrix()
        cluster.setMatrixAt(idx, obj.matrix)
        cluster.setColorAt(idx, new T.Color(obj.tint))
      }
      parent.add(cluster)
    }
  }
  return t => {
    clock.value = t
    for (const move of tick) move(t)
  }

  function westLake() {
    // Swept eaves, bridges, and a distant tiered pagoda.
    function roof(p, x, y, z, w, h, d) {
      for (let i = 0; i < 6; i++) {
        const b = i / 6
        box(p, i % 2 ? 0x147582 : 0x11536e, x, y + h * (b * b * .74 + b * .39), z, w * (1 - b * .7), h * .25, d * (1 - b * .87))
      }
      box(p, gold, x, y - h * .16, z, w, .076, d)
      for (const s of [-1, 1]) {
        for (const q of [-1, 1]) {
          const a = [x + s * w * .24, y + h * .27, z + q * d * .18]
          const b = [x + s * w * .54, y + h * .24, z + q * d * .56]
          const tip = [x + s * w * .58, y + h * .5, z + q * d * .6]
          bar(p, blue, a, b, h * .23, .68)
          bar(p, 0x139493, b, tip, h * .15, .28)
          puff(p, gold, ...tip, .065, .1, .065)
        }
      }
      box(p, gold, x, y + h, z, w * .44, .093, d * .095)
    }
    for (let i = 0; i < 6; i++) {
      const y = 1.4 + i * 1.35, w = 5 - i * .44
      cyl(earth, maroon, -8, y, -15, w * .38, 1.45, .92, 8)
      cyl(earth, 0xffc464, -8, y + .04, -15, w * .39, .46, 1, 8)
      roof(earth, -8, y + .54, -15, w, .78, w)
    }
    cyl(earth, gold, -8, 10, -15, .23, 2.5, .03)
    for (let i = 0; i < 28; i++) {
      const x = rand(-24, 29), z = rand(-17, -13)
      stone(earth, 0x297268, x, -.5, z, 5, 2, 3)
      tree(x, .6, z, rand(.65, 1.39), i % 3 === 0)
    }
    for (let i = 0; i < 3; i++) {
      const center = 2 + i * 6
      for (let k = -8; k <= 8; k++) {
        const a = k * PI / 17
        box(earth, k % 2 ? 0xffdabc : 0xe3b8a7, center + 2.74 * sin(a), 2.74 * cos(a), -8.8, .54, .62, 2.1).rotation.z = -a
        if (Math.abs(k) > 3) box(earth, 0xceaaa0, center + 2.92 * sin(a), (3.22 + 2.92 * cos(a)) / 2, -8.8, .43, 3.24 - 2.92 * cos(a), 1.97)
      }
      box(earth, 0xedb596, center, 3.21, -8.8, 6, .35, 2.25)
      box(earth, maroon, center, 3.99, -7.8, 6, .103, .145)
      box(earth, red, center, 3.64, -7.8, 6, .105, .13)
      for (let k = 0; k < 8; k++) {
        box(earth, maroon, center - 3 + k * .75, 3.7, -7.8, .142, .89, .17)
        puff(earth, gold, center - 3 + k * .75, 4.2, -7.8, .095, .124, .095)
      }
    }
    // Lotus beds sit in front of both abutments.
    for (let i = 0; i < 73; i++) {
      const x = rand(-15, 18), z = rand(-6.8, -3.5), r = rand(.18, .58)
      puff(earth, pick([0x46b969, 0x9bd84b, 0x1b9f71]), x, .045, z, r, .053, r * .84)
      if (i % 4 === 0) {
        for (let j = 0; j < 5; j++) {
          const a = PI * j * .4
          puff(earth, j % 2 ? 0xff669c : 0xffadc9, x + cos(a) * .105, .2, z + sin(a) * .105, .085, .177, .09).rotation.z = -.6 * cos(a)
        }
      }
    }
    const boat = group(scene)
    for (const [y, w, h, d, c] of [[.19, 6.32, .77, 2.3, 0x773136], [.42, 6.62, .18, 2.49, 0xca4635], [.53, 6.76, .074, 2.6, gold], [.62, 6.86, .127, 2.67, wood]]) {
      box(boat, c, 0, y, 0, w, h, d)
    }
    for (const s of [-1, 1]) {
      box(boat, red, 0, 1.13, 1.2 * s, 6.63, .095, .101)
      for (let k = -5; k <= 5; k++) {
        box(boat, maroon, k * .63, .924, 1.2 * s, .098, .548, .116)
        puff(boat, gold, k * .63, 1.24, 1.2 * s, .073, .104, .073)
        box(boat, gold, k * .63, .263, 1.16 * s, .187, .187, .033).rotation.z = .785
      }
      for (const x of [-2.4, -.68, 1.12]) {
        cyl(boat, red, x, 1.79, .95 * s, .102, 2.28)
        cyl(boat, gold, x, 2.65, .95 * s, .148, .105)
      }
      box(boat, dark, -.65, 2.73, .95 * s, 3.97, .221, .257)
      for (const x of [-2.53, -.68, 1.23]) {
        bar(boat, dark, [x, 2.82, 1.4 * s], [x, 2.38, 1.4 * s], .031)
        ball(boat, 0xff481f, x, 2.305, 1.4 * s, .221, .288, .221)
        cyl(boat, gold, x, 2.3, 1.4 * s, .226, .092)
        cyl(boat, gold, x, 2.005, 1.4 * s, .098, .062)
        cyl(boat, red, x, 1.876, 1.4 * s, .035, .209, 1.3)
        lamp(boat, x, 2.304, 1.56 * s, .109)
      }
    }
    box(boat, 0xffb95a, -.65, 1.75, 0, 3.38, 1.99, 1.63)
    for (let i = 0; i <= 18; i++) box(boat, wood, -2.32 + i * .18, 1.73, .842, .034, 1.928, .059)
    for (let i = 0; i < 4; i++) box(boat, wood, -.65, 1.39 + i * .34, .842, 3.42, .038, .061)
    roof(boat, -.65, 2.979, 0, 4.62, .915, 3.13)
    const bx = 3.236
    cyl(boat, maroon, bx, 1.222, .55, .124, 1.14)
    cyl(boat, gold, bx, 1.784, .55, .162, .135)
    ball(boat, gold, bx, 2.008, .55, .204, .223, .204)
    ring(boat, gold, bx, 2.049, .55, .329, .124)
    for (let i = 0; i < 3; i++) cyl(boat, 0xe4092c, bx, 1.61 - i * .058, .55, .145, .058)
    const hullShadow = shadow(scene, -4, .019, 0, 11, 5.42)
    // Willow extending out above the water. Its fork supports a woven nest.
    const nx = 11.5, ny = 3.93
    stone(earth, 0x447369, 14.53, .17, -.26, 2.12, 1.28, 2.14)
    shadow(scene, 14, .01, -.3, 6, 5)
    bar(earth, wood, [14.48, .1, -.36], [13.77, 4.54, -.21], .573, .61)
    bar(earth, wood, [13.77, 4.54, -.21], [14, 7.19, -.41], .367, .51)
    bar(earth, wood, [13.91, 3.11, -.21], [10.18, 3.95, -.17], .289, .35)
    bar(earth, wood, [11.6, 3.61, -.21], [10.37, 4.08, -.56], .157, .42)
    bar(earth, wood, [13.95, 6.4, -.25], [9.31, 7.46, -.36], .26, .51)
    for (let i = 0; i < 18; i++) {
      const x = rand(8, 16.6), z = rand(-2.1, .13), y = 7.56 + rand(-.5, .54)
      puff(earth, pick([0x8acc2b, 0x91d043, 0x239e54]), x, y, z, 1.73, 1.2, 1.56)
    }
    for (let i = 0; i < 36; i++) {
      const x = rand(7.8, 16), z = rand(-2.3, -.78), n = Math.floor(rand(5, 13))
      for (let j = 0; j < n; j++) {
        puff(earth, [0x42b423, 0x74be2c, 0xbdda20][j % 3], x + .13 * sin(j) - j * .044, 7.52 - j * .231, z, .094, .289, .083).rotation.z = (j % 2 ? 1 : -1) * .33
      }
    }
    const nest = group(scene, nx, ny, 0)
    cyl(nest, 0x88442c, 0, .054, 0, .458, .332, 1.81, 12)
    for (let i = 0; i < 46; i++) {
      const a = i * 2.4, b = a + .86, y = rand(.03, .391), r = .545 + y * .73
      bar(nest, pick([0x81402b, 0xce7932, 0xf0ae4e, 0xbb5f22]), [r * cos(a), y, r * sin(a)], [r * cos(b), y + rand(-.059, .16), r * sin(b)], .064, .6, 6)
    }
    for (const [x, z] of [[-.115, -.203], [.28, -.07], [.091, .264]]) {
      ball(nest, 0xd7ffef, x, .527, z, .185, .264, .186).rotation.z = x
      for (let i = 0; i < 5; i++) {
        const a = rand(-.82, .82), b = rand(0, .94)
        puff(nest, 0x55bca2, x + .183 * sin(a) * cos(b), .527 + .257 * sin(b), z + .183 * cos(a) * cos(b), .022, .024, .017)
      }
    }

    const bird = group(scene), neck = group(bird, .37, .092, 0)
    ball(bird, ivory, 0, 0, 0, .641, .284, .255)
    for (let i = -2; i <= 2; i++) puff(bird, ivory, -.536, .058, i * .054, .44, .08, .086).rotation.z = -.24
    bar(neck, ivory, [0, 0, 0], [-.064, .395, 0], .174, .62, 12)
    bar(neck, ivory, [-.064, .39, 0], [.274, .601, 0], .111, .965, 12)
    ball(neck, 0xfffff2, .29, .61, 0, .241, .211, .208)
    for (const s of [-1, 1]) {
      ball(neck, ink, .367, .639, s * .19, .055, .058, .035)
      ball(neck, ivory, .388, .656, s * .221, .015, .015, .011)
      puff(neck, ivory, .056, .739, s * .09, .239, .047, .06).rotation.z = -.22
      const wing = group(bird, .069, .095, .166 * s)
      ball(wing, 0xf9fafa, 0, 0, .413 * s, .457, .115, .63)
      for (let i = 0; i < 8; i++) {
        puff(wing, i % 2 ? 0xdceffa : ivory, -.57 + i * .119, -.067, (.684 + .052 * i) * s, .111, .063, .364 + i * .033).rotation.y = s * (-.758 + .088 * i)
      }
      const leg = group(bird, -.173, -.133, s * .119)
      bar(leg, ink, [0, 0, 0], [-.105, -.631, 0], .031)
      bar(leg, gold, [-.105, -.631, 0], [.081, -.666, 0], .034, .37)
      tick.push(t => {
        wing.rotation.x = -s * (.377 + .796 * sin(8.71 * t) + ease(t, 12.7, 13.69) * .42)
        leg.rotation.z = -1.17 + ease(t, 11, 13) * 1.11
      })
    }
    bar(neck, gold, [.447, .592, 0], [.947, .501, 0], .091, .063, 12)
    // Striped fabric uses a curved, changing mesh. Both bands travel with the same piece of silk.
    const cloth = group(scene)
    const silk = new T.PlaneGeometry(1, 1, 1, 40)
    const pos = silk.attributes.position
    const colors = []
    for (let i = 0; i < 41; i++) {
      const color = new T.Color([30, 31, 35, 36].includes(i) ? 0xffdc4e : 0xf5082e)
      for (let j = 0; j < 2; j++) colors.push(...color.toArray())
    }
    silk.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    const flag = mesh(cloth, silk, new T.MeshLambertMaterial({side: T.DoubleSide, vertexColors: true, emissive: 0x440003}), 0, 0, 0)
    flag.frustumCulled = false
    const petals = Array.from({length: 58}, () => {
      const petal = group(scene)
      puff(petal, pick([0xff859a, 0xffbecf, 0xfff3db]), 0, 0, 0, .128, .026, .061)
      return {petal, phase: rand(0, 13), y: rand(-.65, 3.59), z: rand(-2, 1.47)}
    })
    tick.push(t => {
      const wind = ease(t, 4.17, 5.4)
      for (const {petal, phase, y, z} of petals) {
        petal.position.set(phase - 19 + 3.27 * t + wind * 1.5, y + wind * 1.43 + .39 * sin(t * 3 + phase), z)
        petal.rotation.set(phase - t * 4, phase + t, t * 3.7)
      }
      const lift = ease(t, 5.02, 6.77), fly = ease(t, 6.49, 13.36)
      const land = ease(t, 12.42, 14.09), rest = ease(t, 14.09, 15.15)
      boat.position.set(-5.26 + .267 * t, .039 * sin(t * 2.08), 0)
      hullShadow.position.x = boat.position.x
      const ax = boat.position.x + bx, ay = boat.position.y + 1.66
      const start = mix(ax, 1.366, lift)
      const x = mix(start, nx - .364, fly)
      const y = mix(mix(ay, 3.78, lift), ny + .572, fly) + .624 * sin(fly * PI) + .078 * sin(t * 5) * lift * (1 - land)
      const z = mix(.62, .938, fly) - .509 * land
      const approach = 1 - ease(t, 5.19, 6.74)
      neck.rotation.z = -.32 - .71 * land + .79 * rest
      bird.position.set(0, 0, 0)
      const tip = neck.localToWorld(v(.936, .501, 0))
      bird.position.set(x - tip.x - 1.18 * approach - .22 * rest, y - tip.y + 5.69 * approach + .708 * rest, z + .52 * approach)
      bird.visible = t > 5.19
      cloth.position.set(x, y, z)
      for (let i = 0; i <= 40; i++) {
        const u = i / 40, f = u * u
        const a = mix(.65, 1.14, wind) - .372 * lift + .105 * sin(5 * t + u * 4) * (1 - land)
        const dx = mix(u * 1.634 * sin(a) + .099 * sin(u * 9 - 5 * t) * u, .085 * u + .184 * f, land)
        const dy = mix(-u * 1.634 * cos(a) + .099 * sin(u * 9 - 5 * t) * u, -.209 * u - .759 * f, land)
        for (let j = 0; j < 2; j++) {
          const w = (j - .5) * (.116 + .365 * Math.min(1, u * 6))
          pos.setXYZ(i * 2 + j, dx + w * mix(cos(a), 1, land), dy + w * sin(a) * (1 - land), .148 * sin(u * 11 - 4 * t) * u * (1 - land) + .441 * land * Math.min(1, u * 3.41))
        }
      }
      pos.needsUpdate = true
      silk.computeVertexNormals()
      if (t < 3.61) {
        shot([-1.43 + t * .472, 4.96 - t * .393, 12.44 - t * 1.12], [ax - 1.666, 2.74 - t * .169, -.631], 40)
      } else if (t < 7.28) {
        shot([x + 1.19 - lift * 1.73, y + .677, 4.821 + .52 * lift], [x + .498 - lift * .593, y - .433 + lift * .235, .431], 36)
      } else if (t < 12.3) {
        shot([x + .746 - 2.53 * fly, y + .565 - 1.29 * sin(fly * PI), 6.54 + sin(fly * PI)], [x - .517, y - .335, 0], 38)
      } else {
        const s = (t - 12.3) / 3.7
        shot([nx - 1.81 + 1.41 * s, ny + 1.519 + .64 * s, 6.276 - .64 * s], [nx - .991 + .423 * s, ny + .483, .1], 37)
      }
    })
  }

  function sea() {
    const chalk = 0xf7f5e6, foam = 0xbcf9fb, slate = 0x354672
    const orange = 0xff6015, sandstone = 0xf6ac59, amber = 0xffcc4d
    // Red-tile waterfront, scattered pines, and pink granite around the harbor.
    function rock(x, y, z, r, h = 1) {
      const c = pick([0xab6a58, 0xc87e5f, 0xffab71, 0xe59a6d])
      stone(earth, c, x, y, z, r * 1.13, r * h, r).rotation.y = rand(0, 6)
      if (y > 0) stone(earth, pick([0x46b640, 0x9fcb30]), x, y + r * h * .73, z, r * .933, r * .291, r * .887)
      else {
        shadow(scene, x, .014, z, 4.3 * r, 3.44 * r)
        ring(earth, foam, x, .027, z, r * .931, .048).rotation.x = PI / 2
      }
    }
    function house(x, y, z, r, angle) {
      // Build directly into the shared static geometry collection.
      const point = (dx, dy, dz) => [x + r * (cos(angle) * dx + sin(angle) * dz), y + dy * r, z + r * (-sin(angle) * dx + cos(angle) * dz)]
      function brick(c, a, b, d, w, h, l, roll = 0) {
        box(earth, c, ...point(a, b, d), w * r, h * r, l * r).rotation.set(0, angle, roll, 'YXZ')
      }
      brick(pick([chalk, 0xffd176, 0xff9170, 0xfcccaa]), 0, .99, 0, 2, 2, 1.71)
      brick(0xffbc84, 0, 2, 0, .917, .91, 1.69, .785)
      for (const s of [-1, 1]) {
        brick(s > 0 ? 0xdf3a2b : 0xff5934, .55 * s, 2.29, 0, 1.51, .232, 2.16, -.518 * s)
        for (const b of [.6, 1.527]) {
          brick(blue, .518 * s, b, .86, .442, .623, .071)
          brick(ivory, .518 * s, b, .917, .046, .621, .068)
          brick(ivory, .518 * s, b - .303, .914, .559, .07, .119)
        }
      }
      brick(red, .462, 2.581, -.361, .254, .751, .313)
    }
    for (let i = 0; i < 21; i++) {
      const x = -23 + i * 2.25, z = rand(-17, -10.03), h = rand(.315, 2.24)
      rock(x, h - 1.527, z, 3.12)
      if (i % 3 !== 1) house(x, h + .949, z, rand(.93, 1.44), rand(-.6, .64))
      tree(x + 1.619, h, z + 1.064, rand(.822, 1.4), false)
    }
    for (let i = 0; i < 8; i++) {
      const z = -8 + 3.634 * i
      rock(26, -.42, z, 4.26)
      if (i % 2 === 0) house(25.31, 2.34, z, 1.66, -1.471)
      tree(24.1, 1.28, z + 2.32, 1.24, false)
    }
    // Lighthouse and the wooden pier where the bottle is first seen.
    const lx = -5.86, lz = -5.34
    rock(lx, -.882, lz, 4.11, .79)
    rock(lx + 2.56, -.375, lz + .25, 1.656)
    tree(lx - 1.88, .97, lz, .963, false)
    tree(lx + 1.61, .87, lz - 1.6, .825, false)
    cyl(earth, slate, lx, 2.067, lz, 1.617, .314)
    for (let i = 0; i < 5; i++) {
      const r = 1.238 - i * .113, y = 2.754 + i * 1.073
      cyl(earth, i % 2 ? red : chalk, lx, y, lz, r, 1.083, 1 - .113 / r, 24)
      const x = lx + .282 * r, z = lz + .889 * r
      box(earth, ink, x, y, z, .397, .628, .224).rotation.y = .281
      box(earth, amber, x + .034, y, z + .098, .211, .475, .108).rotation.y = .281
    }
    cyl(earth, ink, lx, 7.61, lz, 1.036, .235)
    cyl(earth, red, lx, 7.736, lz, 1.147, .086)
    ring(earth, ink, lx, 8.221, lz, 1.02, .032).rotation.x = PI / 2
    for (let i = 0; i < 16; i++) {
      const a = i * PI / 8
      cyl(earth, ink, lx + 1.02 * cos(a), 8, lz + 1.02 * sin(a), .024, .5, 1, 6)
      if (i % 2 === 0) cyl(earth, ink, lx + .633 * cos(a), 8.49, lz + .633 * sin(a), .05, 1.469, 1, 6)
    }
    cyl(earth, gold, lx, 8.485, lz, .51, 1.398)
    lamp(earth, lx, 8.554, lz, .63)
    cyl(earth, red, lx, 9.443, lz, 1.098, .77, .087, 24)
    cyl(earth, ink, lx, 10.063, lz, .067, .561)
    ball(earth, gold, lx, 10.395, lz, .144, .156, .144)
    for (let j = 0; j < 15; j++) {
      const x = -4.73, z = -3.799 + j * .323
      box(earth, j % 2 ? 0xad6236 : 0xd7833e, x, .578, z, 2.092, .217, .307)
      for (const s of [-1, 1]) {
        if (j % 7 === 0) {
          cyl(earth, wood, x + s * .94, .478, z, .13, 1.562)
          cyl(earth, 0xeaa34d, x + s * .94, 1.258, z, .143, .058)
          for (let k = 0; k < 3; k++) cyl(earth, ivory, x + s * .94, 1.144 - k * .068, z, .147, .052)
        }
      }
    }
    for (const side of [-1, 1]) box(earth, wood, -4.73 + side * .8, .41, -1.55, .193, .216, 4.656)
    shadow(scene, -4.723, .018, -1.478, 4.6, 8.22)
    // Natural arch. The camera will follow the letter between these two outcrops.
    const arch = 5.748
    for (const s of [-1, 1]) {
      const az = 1.5 + s * 3.444
      rock(arch, -.129, az, 1.892, 1.422)
      rock(arch - .283, 2.139, az + .27 * s, 1.71, 1.196)
      rock(arch + .179, 3.581, az - .287 * s, 1.63, 1.143)
      rock(arch - .01, 4.451, az - 1.589 * s, 1.83, .827)
      rock(arch + 1.417, -.234, az + .855 * s, 1.22, .962)
      rock(arch - 1.644, -.186, az + .433 * s, .826)
      tree(arch + .344, 4.58, az, .64, false)
      for (let i = 0; i < 9; i++) {
        const x = arch + rand(-1.51, 1.51), z = az + rand(-1.436, 1.084)
        stone(earth, pick([slate, 0x633446, 0x753836]), x, .094, z, .463, rand(.107, .649), .43)
      }
    }
    rock(arch, 4.983, 1.5, 1.451, .99)
    // The final mooring and the orange life preserver, facing the arch.
    const px = 10.51
    function pole(x, z) {
      cyl(earth, wood, x, .994, z, .272, 2.441, .916, 12)
      cyl(earth, 0xd98639, x, 2.214, z, .248, .076, 1, 12)
      for (let i = 0; i < 3; i++) cyl(earth, 0xffd28b, x, 2.05 - .103 * i, z, .289, .086)
      ring(earth, ivory, x, .021, z, .389, .046).rotation.x = PI / 2
      shadow(scene, x, .023, z, 2.6, 1.594)
    }
    pole(px, 1.5)
    pole(px + .556, -.414)
    pole(px + .556, 3.414)
    for (const s of [-1, 1]) {
      for (let j = 0; j < 7; j++) {
        const pt = i => [px + .556 * i / 7, 1.858 - .565 * sin(i / 7 * PI), 1.5 + 1.914 * s * i / 7]
        bar(earth, 0xefaf61, pt(j), pt(j + 1), .037)
      }
    }
    const buoy = group(scene, px - .386, 1.433, 1.5)
    buoy.rotation.y = -1.394
    ring(buoy, orange, 0, 0, 0, .53, .326)
    for (let i = 0; i < 4; i++) {
      const a = i * PI / 2 + .785
      cyl(buoy, chalk, .531 * cos(a), .531 * sin(a), 0, .181, .222).rotation.z = a
    }
    ring(buoy, ivory, 0, 0, -.093, .72, .032)
    // The tug and its spreading prop wash are intentionally separate from the letter.
    const tug = group(scene)
    for (const [y, x, w, h, d, c] of [[.057, 0, 2.298, .541, .823, ink], [.342, 0, 2.442, .465, .903, red], [.56, 0, 2.469, .211, .932, ink], [.741, 0, 2.333, .201, .84, ivory]]) {
      ball(tug, c, x, y, 0, w, h, d)
    }
    box(tug, red, .39, 1.116, 0, 1.67, .979, 1.34)
    box(tug, chalk, .39, 1.82, 0, 1.36, .764, 1.16)
    box(tug, red, .39, 2.229, 0, 1.683, .158, 1.487)
    for (const s of [-1, 1]) {
      for (let i = -1; i <= 1; i++) {
        box(tug, blue, .39 + .394 * i, 1.846, s * .583, .31, .462, .078)
        ring(tug, ink, i * 1.263, .574, .843 * s, .244, .311)
      }
      box(tug, blue, 1.061, 1.846, s * .249, .072, .451, .391)
      ring(tug, ivory, .389, 1.208, .675 * s, .184, .221)
    }
    cyl(tug, ink, -.969, 1.449, 0, .286, 1.571)
    cyl(tug, amber, -.969, 1.966, 0, .291, .301)
    cyl(tug, ink, -.969, 2.249, 0, .341, .142)
    cyl(tug, ink, .285, 2.663, 0, .041, .858)
    box(tug, amber, -.011, 2.938, 0, .591, .272, .037)
    lamp(tug, 1.244, 1.262, 0, .144)
    const wake = group(scene)
    for (let i = 0; i < 92; i++) {
      const x = rand(-3.54, 1.62), z = (i % 2 === 0 ? 1 : -1) * (.911 - x * .268 + rand(-.296, .201))
      puff(wake, i % 3 === 0 ? foam : chalk, x, .032, z, rand(.128, .562), rand(.036, .193), rand(.079, .229))
    }
    const steam = []
    for (let k = 0; k < 6; k++) {
      const smoke = group(tug)
      puff(smoke, ivory, 0, 0, 0, 1, .749, .805)
      steam.push(smoke)
    }
    const hull = shadow(scene, 0, .012, 0, 6.582, 3.41)
    const bottle = group(scene), paper = group(bottle)
    const glass = new T.MeshPhongMaterial({
      color: 0x04d36c, specular: 0xe8ffe3, shininess: 42, transparent: true, opacity: .403, depthWrite: false
    })
    mesh(bottle, new T.CylinderGeometry(.274, .273, 1.011, 24), glass, 0, 0, 0)
    mesh(bottle, new T.CylinderGeometry(.112, .274, .207, 24), glass, 0, .609, 0)
    cyl(bottle, 0x03954b, 0, .817, 0, .114, .244)
    cyl(bottle, 0x035f37, 0, .951, 0, .148, .084)
    cyl(bottle, 0xc87534, 0, 1.053, 0, .112, .149, 1.187)
    cyl(bottle, 0x058949, 0, -.516, 0, .272, .077)
    ring(bottle, 0x1daa58, 0, .51, 0, .266, .054).rotation.x = PI / 2
    cyl(paper, 0xffefaf, 0, 0, 0, .169, .803)
    cyl(paper, 0xf90c19, 0, 0, 0, .18, .146)
    for (const s of [-1, 1]) {
      puff(paper, 0xe31828, .094 * s, 0, .15, .101, .074, .069).rotation.z = .397 * s
      ring(paper, 0xbe6a25, 0, .401 * s, 0, .11, .109).rotation.x = PI / 2
    }
    const glint = new T.MeshBasicMaterial({color: 0xe2fff5, transparent: true, opacity: .903})
    mesh(bottle, ballG, glint, -.184, .09, .207).scale.set(.018, .321, .015)
    mesh(bottle, ballG, glint, -.184, -.321, .207).scale.set(.026, .044, .026)
    const bob = group(scene)
    shadow(bob, 0, .018, 0, 2.728, 1.253)
    const ripple = ring(bob, foam, 0, .029, 0, .819, .015)
    ripple.rotation.x = PI / 2
    ripple.scale.y = .379

    tick.push(t => {
      // Pilot turns toward open water. Only the wake continues toward the arch.
      const distance = (t - 6.431) * 2.979
      const turn = Math.min(PI / 2, Math.max(0, distance / 2.246))
      const boatX = .018 + Math.min(0, distance) + 2.246 * sin(turn)
      const boatZ = 2.667 - 2.246 * (1 - cos(turn)) - Math.max(0, distance - 2.246 * PI / 2)
      tug.position.set(boatX, .037 * sin(5.02 * t), boatZ)
      tug.rotation.y = wake.rotation.y = hull.rotation.y = turn
      tug.rotation.z = .029 * cos(4.844 * t)
      wake.position.set(boatX, .013 + .027 * sin(t * 12), boatZ)
      wake.scale.z = 1.01 + .046 * sin(t * 9.84)
      hull.position.set(boatX, .012, boatZ)
      for (const [k, cloud] of steam.entries()) {
        const s = (t * .72 + k / 6) % 1
        cloud.position.set(-.96 - 2.72 * s, 2.333 + s * 2.472, .08 * sin(t + k))
        cloud.scale.setScalar((.12 + .219 * sin(PI * s)) * (1 - ease(t, 5.16, 5.67)))
      }
      const drift = ease(t, 6.066, 13.44), cross = ease(t, 6.17, 8.41)
      const splash = Math.exp(-Math.pow((t - 6.174) * 3.123, 2))
      const x = mix(-2.981, 10.037, drift) + .056 * sin(t * 2.318)
      const z = 1.404 + .118 * sin(t * 1.697) + .144 * cross - .058 * splash
      const bobble = .042 * sin(t * 4.604) + .073 * sin(t * 2.446) + .174 * splash
      bottle.position.set(x, .167 + bobble * .483, z)
      bob.position.set(x, 0, z)
      bottle.rotation.set(0, -.082 - cross * 1.261 + .167 * sin(t * 2.539), -1.318 + bobble, 'YXZ')
      bob.rotation.y = bottle.rotation.y
      if (t < 2.456) {
        shot([1.625 - .661 * t, 5.573 - .477 * t, 14.499 - 1.477 * t], [-4.392, 4.253 - .375 * t, -3.84], 43)
      } else if (t < 4.389) {
        const s = (t - 2.456) / 1.933
        shot([x + 1.344 + .836 * s, 1.224 + .451 * s, z + 3.088 - .333 * s], [x - .049, .359, z], 34)
      } else if (t < 8.27) {
        const s = (t - 4.389) / 3.881
        shot([x + 1.856 - 3.921 * s, 7.206 - 4.03 * s, 6.044 - 2.547 * s], [x + .586, .423, 1.467], 44)
      } else if (t < 12.29) {
        const s = (t - 8.27) / 4.02
        shot([x - 3.793 + .536 * s, 1.847 - .649 * s, 1.5 + .248 * cos(s * PI)], [x + .559, 1.138 - s * .563, 1.484], 55 - 8 * s)
      } else {
        const s = (t - 12.29) / 3.71
        shot([x - 3.815 + .467 * s, 1.113 + s * .468, 2.947 - s * 1.491], [x + .14, 1.011 - s * .142, 1.527], 43 - 3 * s)
      }
    })
  }
}
