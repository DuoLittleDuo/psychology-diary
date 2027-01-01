// Three.js r160. World units are metres. Rendering is deterministic for arbitrary timeline seeks.
window.makeAlpine = function makeAlpine(scene, camera, key) {
  const T = THREE, V = T.Vector3, C = T.Color
  const { sin, cos, PI, sqrt, max, min, abs } = Math, tau = PI * 2
  const snow = key === 'snow', night = key === 'aurora', jungle = key === 'forest'
  let seed = 743353
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const range = (a, b) => a + random() * (b - a)
  const choose = a => a[Math.floor(random() * a.length)]
  const mix = (x, y, a) => x + (y - x) * a
  const unit = a => max(0, min(1, a))
  const ease = a => unit(a) ** 2 * (3 - 2 * unit(a))
  const beats = []
  const group = (p, x = 0, y = 0, z = 0) => {
    const g = new T.Group()
    p.add(g)
    g.position.set(x, y, z)
    return g
  }
  const terrain = group(scene)
  // Batch by primitive, material and moving parent. There are no per-frame geometry builds.
  const matte = new T.MeshPhongMaterial({ specular: 0x13101a, shininess: 18 })
  const gloss = new T.MeshPhongMaterial({ specular: 0x787a88, shininess: 64 })
  const unlit = new T.MeshBasicMaterial()
  const geometries = {
    block: new T.BoxGeometry(), oval: new T.SphereGeometry(1, 14, 10),
    soft: new T.SphereGeometry(1, 8, 6), rock: new T.IcosahedronGeometry(1),
    hill: new T.IcosahedronGeometry(1, 1),
    pipe: new T.CylinderGeometry(1, 1, 1, 12), stick: new T.CylinderGeometry(1, 1, 1, 7),
    bell: new T.CylinderGeometry(.13, 1, 1, 10), disc: new T.CircleGeometry(1, 16),
    band: new T.TorusGeometry(1, .087, 6, 20), plane: new T.PlaneGeometry(2, 2)
  }
  const batches = new Map()
  function part(p, type, color, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0, material = matte) {
    const k = [p.id, type, material.id].join('/')
    if (!batches.has(k)) batches.set(k, { p, type, material, shapes: [] })
    const shape = new T.Object3D()
    shape.position.set(x, y, z)
    shape.scale.set(sx, sy, sz)
    shape.rotation.set(rx, ry, rz, 'YXZ')
    batches.get(k).shapes.push([shape, color])
    return shape
  }
  function finish() {
    for (const { p, type, material, shapes } of batches.values()) {
      const mesh = new T.InstancedMesh(geometries[type], material, shapes.length)
      shapes.forEach(([shape, color], i) => {
        shape.updateMatrix()
        mesh.setMatrixAt(i, shape.matrix)
        mesh.setColorAt(i, new C(color))
      })
      p.add(mesh)
    }
    batches.clear()
  }
  const box = (p, c, ...args) => part(p, 'block', c, ...args)
  const ball = (p, c, ...args) => part(p, 'oval', c, ...args)
  const pebble = (p, c, ...args) => part(p, 'soft', c, ...args)
  const pole = (p, c, x, y, z, r, h, ...args) => part(p, 'pipe', c, x, y, z, r, h, r, ...args)
  function bar(p, c, a, b, r, square = false) {
    const from = new V(...a), to = new V(...b)
    const center = from.clone().lerp(to, .5), delta = to.sub(from)
    const shape = part(p, square ? 'block' : 'stick', c, ...center, r, delta.length(), r)
    shape.quaternion.setFromUnitVectors(new V(0, 1, 0), delta.normalize())
    return shape
  }
  const dot = (p, c, x, y, z, r) => pebble(p, c, x, y, z, r, r, r, 0, 0, 0, unlit)
  function light(p, c, x, y, z, intensity, reach) {
    const lamp = new T.PointLight(c, intensity, reach, 1.55)
    lamp.position.set(x, y, z)
    p.add(lamp)
    return lamp
  }
  function radial(falloff) {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 128
    const g = canvas.getContext('2d'), ramp = g.createRadialGradient(64, 64, 0, 64, 64, 64)
    falloff.forEach((a, i) => ramp.addColorStop(i / (falloff.length - 1), 'rgba(255,255,255,' + a + ')'))
    g.fillStyle = ramp
    g.fillRect(0, 0, 128, 128)
    return new T.CanvasTexture(canvas)
  }
  const glowTexture = radial([1, .55, .25, .13, .06, .02, 0])
  const shadeTexture = radial([1, .94, .77, .53, .18, 0])
  const pools = new T.MeshBasicMaterial({ transparent: true, opacity: .58, map: shadeTexture,
    depthWrite: false, blending: T.AdditiveBlending })
  const occlusion = new T.MeshBasicMaterial({ transparent: true, opacity: night ? .67 : .48,
    map: shadeTexture, depthWrite: false })
  function shadow(p, x, y, z, w, d, angle = 0) {
    part(p, 'plane', night ? 0x090e34 : jungle ? 0x003938 : 0x476ba2, x, y, z,
      w, d, 1, -PI / 2, angle, 0, occlusion)
  }
  function halo(p, c, x, y, z, s, alpha = .7) {
    const obj = new T.Sprite(new T.SpriteMaterial({ map: glowTexture, color: c,
      blending: T.AdditiveBlending, depthWrite: false, opacity: alpha }))
    obj.position.set(x, y, z)
    obj.scale.setScalar(s)
    p.add(obj)
    return obj
  }
  const skyBase = night ? 0x7156be : jungle ? 0xffefba : 0xffc5af
  const sky = new T.Mesh(new T.SphereGeometry(140, 32, 24), new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false,
    uniforms: {
      horizon: { value: new C(skyBase) },
      upper: { value: new C(night ? 0x111349 : jungle ? 0x25bad7 : 0x457ce0) },
      middle: { value: new C(night ? 0x252576 : jungle ? 0x7be5d4 : 0xc4e8ff) }
    },
    vertexShader: `varying float altitude;
      void main(){altitude = position.y/140.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying float altitude;
      uniform vec3 horizon, middle, upper;
      void main(){
        vec3 col=mix(horizon,middle,smoothstep(-.04,.22,altitude));
        gl_FragColor=vec4(mix(col,upper,smoothstep(.15,.60,altitude)),1.);
        #include <colorspace_fragment>
      }`
  }))
  sky.renderOrder = -3
  scene.add(sky)
  scene.fog = new T.FogExp2(night ? 0x474b97 : jungle ? 0x89ded4 : 0xaccdfa,
    night ? .019 : jungle ? .039 : .029)
  scene.add(new T.HemisphereLight(night ? 0xb9e6ff : 0xffffff, night ? 0x8f78ca : jungle ? 0x85b498 : 0xb6bce5,
    night ? 1.28 : jungle ? 1.52 : 1.73))
  const sun = new T.DirectionalLight(night ? 0xa2d6ff : 0xffe1c4, night ? 1.85 : 2.07)
  sun.position.set(-7, 9, 4)
  scene.add(sun)
  const rim = new T.DirectionalLight(night ? 0x1cf6e6 : jungle ? 0xb2ff9c : 0xff9990, night ? 1.9 : 1.28)
  rim.position.set(5, 4, -10)
  scene.add(rim)
  const orb = new T.Mesh(new T.SphereGeometry(1, 24, 16), new T.MeshBasicMaterial({
    fog: false, color: night ? 0xc2ffff : 0xfff7ca }))
  orb.position.set(night ? 24 : -26, night ? 21 : 18, -76)
  orb.scale.setScalar(night ? 3.15 : 6)
  scene.add(orb)
  halo(scene, night ? 0x89eaff : 0xffac77, ...orb.position, night ? 22 : 42, .8).material.fog = false
  // Contiguous ridges with sloping snow lines in the distance.
  for (let i = 0; i < 23; i++) {
    const x = (i - 11) * 5, z = range(-46, -26), h = range(5, 16) * (abs(x) < 7 ? .53 : 1)
    const mountain = choose(jungle ? [0x209977, 0x258566, 0x287a6b] :
      night ? [0x1a2750, 0x232a48, 0x2b3460] : [0x6285af, 0x7496b9, 0x7f93c7])
    const r = range(5, 10)
    if (night && abs(x) < 6) continue
    if (jungle) part(terrain, 'hill', mountain, x, 0, z, r, h, r)
    else {
      part(terrain, 'bell', mountain, x, h / 2 - 1, z, r, h, r, .05, 0, .08)
      part(terrain, 'bell', night ? 0x7f9ccc : 0xf3fcff, x - .03 * h, h * .81 - .98,
        z, r * .47, h * .42, r * .47, .05, 0, .08)
    }
  }
  function dust(count, color, size, spread, height, depth, fixed = false) {
    const positions = new Float32Array(3 * count)
    for (let i = 0; i < count; i++) {
      positions[3 * i] = range(-spread, spread)
      positions[3 * i + 1] = range(0, height)
      positions[3 * i + 2] = fixed ? range(-90, -57) : range(-depth, depth * .52)
    }
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.BufferAttribute(positions.slice(), 3))
    const points = new T.Points(geometry, new T.PointsMaterial({
      size, color, map: shadeTexture, transparent: true, opacity: .92, fog: !fixed, depthWrite: false
    }))
    points.frustumCulled = false
    scene.add(points)
    if (!fixed) beats.push(t => {
      const a = geometry.attributes.position
      for (let i = 0; i < count; i++) {
        const y = positions[i * 3 + 1]
        a.setXYZ(i, positions[i * 3] + .53 * sin(t * .62 + i * 7),
          jungle ? y + .23 * cos(t + i) : (y + height * 3 - t * (.38 + .17 * sin(i))) % height,
          positions[i * 3 + 2] + .32 * cos(t * .4 + i))
      }
      a.needsUpdate = true
    })
  }
  if (night) dust(900, 0xc9efff, .27, 95, 65, 0, true)
  else dust(jungle ? 105 : 650, jungle ? 0xfffd9b : 0xffffff, jungle ? .046 : .065, 12, 11, 16)
  const ice = night ? 0xb1d8fa : 0xf1f8ff
  function pine(x, z, h, y = 0, sparse = false) {
    const scale = h / 4
    if (!sparse) {
      pole(terrain, 0x4f3031, x, y + h * .22, z, .17 * scale, .43 * h)
      shadow(terrain, x, y + .02, z, 1.9 * scale, 1.45 * scale)
    }
    for (let i = sparse ? 1 : 0; i < 3; i++) {
      const width = (1.22 - .22 * i) * scale, mid = y + (.36 + i * .21) * h
      const tint = night ? [0x123a51, 0x19435b, 0x205266] : [0x12546b, 0x19697a, 0x248589]
      part(terrain, 'bell', tint[i], x, mid, z, width, .425 * h, width)
      part(terrain, 'bell', ice, x, mid + .057 * h, z, width * .95, .39 * h, width * .95)
      if (!sparse && snow) for (let l = 0; l < 9; l++) {
        const a = (l + .25 * i) * tau / 9
        pebble(terrain, l % 2 ? 0xf4faff : 0xeff8ff, x + .718 * width * cos(a), mid - .118 * h,
          z + .718 * width * sin(a), width * .345, width * (.166 + .032 * cos(2 * a)), width * .378)
      }
    }
  }
  if (!jungle) {
    for (let i = 0; i < 60; i++) {
      const x = range(-28, 28), z = range(-24, -13)
      if (!night || abs(x) > 4) pine(x, z, range(2.4, 7), 0, true)
    }
    for (const side of [-1, 1]) for (let i = 0; i < 15; i++) {
      const x = side * range(night ? 11 : 7.7, 17), z = range(-11, 8)
      pine(x, z, range(2.5, 8), 0, true)
    }
  }
  // Cubic camera rails, with separate takes for inserts and establishing shots.
  function shot(t, start, end, a, b, lookA, lookB, arc = [0, 0, 0], fov = 43) {
    const u = unit((t - start) / (end - start)), s = mix(u, ease(u), .45)
    const pos = a.map((v, i) => mix(v, b[i], s) + arc[i] * sin(PI * s))
    camera.position.set(...pos)
    camera.lookAt(...lookA.map((v, i) => mix(v, lookB[i], s)))
    camera.fov = fov
    camera.updateProjectionMatrix()
  }

  if (snow) {
    box(terrain, 0xe2efff, 0, -.3, 0, 112, .6, 112)
    for (let i = 0; i < 54; i++) {
      const x = range(-16, 16), z = range(-16, 6)
      if (abs(x) > 5.4 || z < -6) {
        pebble(terrain, ice, x, -.3, z, range(1, 3.2), range(.55, 1.45), range(1, 3))
      }
    }
    for (const [x, z, h] of [[-5, -2, 6.3], [-6.3, 1, 4.2], [4.7, -2.8, 5.2], [6, 1, 3.6],
      [5.6, .1, 4.7], [-3, -7, 5], [1, -8, 4.8], [-2, -10, 6.1], [-5.9, 5, 3.5]]) pine(x, z, h)
    const lacquer = 0xa82a23, red = 0xda3622, dark = 0x50242e, jade = 0x085163, gold = 0xffb23e
    // Double-eave pavilion. Each roof is generated as four curved patches, with raised hips.
    const hut = group(scene, 0, 0, -1.1)
    shadow(hut, .4, .015, -.35, 5.6, 4.3)
    box(hut, 0x737d97, 0, .15, 0, 5.6, .3, 4.8)
    box(hut, dark, 0, .32, 0, 5.7, .13, 4.9)
    for (let i = -7; i <= 7; i++) box(hut, i % 2 ? 0xbe6842 : 0xcf754a, i * .37, .414, 0, .36, .075, 4.84)
    box(hut, 0x946953, 0, .098, 2.7, 2.8, .195, .6)
    box(hut, ice, 0, .202, 2.75, 2.82, .08, .56)
    for (const i of [-1, 1]) {
      for (const j of [-1, 1]) {
        const x = 2.27 * i, z = 1.92 * j
        pole(hut, lacquer, x, 2.04, z, .146, 3.22)
        pole(hut, 0x445570, x, .645, z, .227, .39)
        for (const y of [.86, 2.94, 3.25]) pole(hut, gold, x, y, z, .162, .08)
        for (let a = 0; a < 3; a++) box(hut, a === 1 ? jade : red, x, 3.12 + a * .14, z, .51 + a * .27, .13, .52 + a * .2)
        bar(hut, red, [x, 2.66, z], [x - .9 * i, 3.34, z], .132, true)
        bar(hut, red, [x, 2.66, z], [x, 3.34, z - .86 * j], .132, true)
        const lantern = group(hut, i * 2.57, 3.49, j * 2.56)
        bar(lantern, dark, [0, 0, 0], [0, -.6, 0], .023)
        ball(lantern, 0xff381d, 0, -.83, 0, .301, .373, .301, 0, 0, 0, unlit)
        for (let a = 0; a < 5; a++) {
          part(lantern, 'band', 0xff9a1a, 0, -.83, 0, .30, .38, .13, 0, a * PI / 5, 0, unlit)
        }
        for (const y of [-.47, -1.18]) pole(lantern, gold, 0, y, 0, .133, .085)
        part(lantern, 'bell', red, 0, -1.37, 0, .07, .32, .07)
        halo(lantern, 0xff491d, 0, -.8, 0, 1.7, .67)
        beats.push(t => { lantern.rotation.z = .068 * sin(2 * t + i + j) })
      }
      for (let k = -2; k <= 2; k++) {
        box(hut, red, i * 2.27, .93, .64 * k, .095, .82, .095)
        box(hut, red, i * (.49 + .62 * (k + 2) / 2), .93, -1.92, .095, .82, .095)
      }
      for (const y of [.69, 1.26, 3.44]) {
        box(hut, y === 3.44 ? jade : lacquer, i * 2.27, y, 0, .174, .17, 4.1)
        box(hut, y === 3.44 ? jade : lacquer, 0, y, -1.92, 4.6, .17, .174)
      }
      box(hut, ice, i * 2.27, 1.36, 0, .184, .08, 4.12)
    }
    box(hut, jade, 0, 3.47, 1.92, 5.14, .22, .24)
    function eaves(y, size, rise) {
      const pos = [], faces = []
      function roofPoint(side, s, u) {
        const a = side * PI / 2, w = u * size
        return [w * (cos(a) * s + sin(a)), y + rise * (1 - u) ** 1.72 + .18 * size * u ** 4 * s ** 4,
          w * (cos(a) - sin(a) * s)]
      }
      for (let side = 0; side < 4; side++) {
        const first = pos.length / 3
        for (let j = 0; j <= 8; j++) for (let i = 0; i <= 16; i++) {
          pos.push(...roofPoint(side, (i - 8) / 8, j / 8))
          const n = first + j * 17 + i
          if (i && j) faces.push(n - 18, n - 1, n, n - 18, n, n - 17)
        }
        for (let i = 0; i < 16; i++) {
          const a = roofPoint(side, (i - 8) / 8, 1), b = roofPoint(side, (i - 7) / 8, 1)
          bar(hut, ice, a, b, .123)
          a[1] -= .175
          b[1] -= .175
          bar(hut, jade, a, b, .128)
          dot(hut, 0xffc45a, ...a, .052)
        }
        for (let j = 0; j < 8; j++) bar(hut, 0xd6e8ff, roofPoint(side, 1, j / 8),
          roofPoint(side, 1, (j + 1) / 8), .1)
        ball(hut, gold, ...roofPoint(side, 1, 1), .15, .15, .15)
      }
      const geometry = new T.BufferGeometry()
      geometry.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
      geometry.setIndex(faces)
      geometry.computeVertexNormals()
      const mesh = new T.Mesh(geometry, new T.MeshPhongMaterial({ color: ice, side: T.DoubleSide }))
      hut.add(mesh)
    }
    eaves(3.77, 3.23, 1.42)
    box(hut, red, 0, 4.94, 0, 2.35, .66, 2.35)
    eaves(5.18, 1.85, 1.18)
    pole(hut, jade, 0, 6.36, 0, .142, .53)
    ball(hut, gold, 0, 6.73, 0, .16, .25, .16)
    light(hut, 0xffb057, 0, 2.74, 1.75, 3.3, 5)
    // Slatted bench and the first glove.
    const bench = group(hut, -.76, .45, 1.67)
    shadow(bench, .08, .009, 0, 1.64, .63)
    for (const i of [-1, 1]) for (const j of [-1, 1]) box(bench, dark, i * .94, .25, j * .23, .126, .5, .11)
    for (let j = -1; j <= 1; j++) box(bench, 0x914735, 0, .525, j * .24, 2.49, .127, .226)
    function mitten(p, side = -1) {
      const wool = 0xee152c
      ball(p, wool, 0, .19, 0, .36, .39, .247)
      ball(p, wool, 0, -.078, 0, .328, .395, .21)
      ball(p, wool, side * .354, -.023, 0, .14, .245, .137, 0, 0, -side * .53)
      for (let i = 0; i < 18; i++) {
        const a = tau * i / 18
        pebble(p, 0xffedc8, .3 * cos(a), .445, .215 * sin(a), .103, .123, .082)
      }
      for (let i = 0; i < 3; i++) {
        const a = PI * i / 3
        const u = .128 * cos(a), v = .128 * sin(a)
        bar(p, 0xffefbf, [-u, .028 - v, .237], [u, .028 + v, .237], .021)
      }
      for (const i of [-1, 1]) dot(p, gold, .207 * i, .028, .193, .029)
    }
    shadow(bench, -.07, .6, 0, .88, .535)
    const first = group(bench, -.07, .787, -.04)
    first.rotation.set(-PI / 2, 0, -1.13, 'YXZ')
    first.scale.setScalar(.83)
    mitten(first, 1)
    // Rabbit tracks, cast in pairs. The right glove serves as its nest.
    const path = [[-.42, 1.45], [-.38, 1.83], [-.14, 2.17], [.27, 2.47],
      [.75, 2.68], [1.22, 2.91], [1.57, 3.24], [1.79, 3.62]]
    for (let j = 0; j < path.length; j++) {
      const [x, z] = path[j], a = j < 2 ? 0 : j < 6 ? .99 : .53, y = j < 2 ? .248 : .008
      for (const i of [-1, 1]) {
        const X = x + i * .088 * cos(a), Z = z - i * .088 * sin(a)
        part(terrain, 'disc', 0x8398b9, X, y, Z, .05, .093, 1, -PI / 2, a)
        part(terrain, 'disc', 0xb2c7df, X + .008, y + .002, Z + .025, .041, .062, 1, -PI / 2, a)
      }
    }
    const nest = group(terrain, 2.3, .41, 3.9)
    shadow(terrain, 2.36, .015, 3.9, 1.11, .61)
    nest.rotation.z = .12
    nest.rotation.y = -.43
    mitten(nest)
    const bunny = group(nest, 0, .42, 0)
    const cream = 0xfffbeb
    ball(bunny, cream, 0, .125, 0, .268, .265, .196)
    const head = group(bunny, 0, .34, .06)
    ball(head, cream, 0, 0, 0, .31, .26, .235)
    for (const i of [-1, 1]) {
      const ear = group(head, i * .126, .136, -.024)
      ball(ear, cream, 0, .209, 0, .089, .247, .076)
      ball(ear, 0xff9b9d, 0, .213, .057, .048, .193, .025)
      beats.push(t => { ear.rotation.z = i * (-.158 + .088 * sin(t * 4 + i) - .24 * ease((t - 12) / .33)) })
      ball(bunny, cream, .181 * i, .03, .226, .083, .1, .079)
      const eye = group(head, i * .125, .01, .217)
      ball(eye, 0x321b29, 0, 0, 0, .035, .047, .022, 0, 0, 0, gloss)
      dot(eye, 0xffffff, -.006, .019, .019, .009)
      beats.push(t => { eye.scale.y = 1 - .97 * max(0, cos((t - 11.68) * 2)) ** 130 })
      ball(head, 0xffb0a8, .177 * i, -.072, .189, .047, .023, .014)
      ball(head, cream, i * .047, -.077, .225, .059, .051, .027)
    }
    ball(head, 0xe67568, 0, -.049, .254, .03, .02, .023)
    beats.push(t => {
      const emerge = ease((t - 9.75) / 1.18)
      bunny.position.y = .35 + .075 * emerge + .012 * sin(t * 5)
      bunny.scale.setScalar(.04 + .96 * emerge)
      head.rotation.z = .048 * sin(t * 2) - .23 * ease((t - 11.2) / .38)
      head.rotation.y = -.17 + .22 * sin(t * 1.6)
    })
    for (let i = 0; i < 80; i++) {
      const x = range(-6, 6), z = range(-3, 5)
      if (z > 1.45 && !(x > -.85 && x < 3.05 && z < 4.45)) {
        pebble(terrain, 0xfffcff, x, -.008, z, .16, .048, .094)
      }
    }
    for (const i of [-1, 1]) {
      const x = 2.36 + i * .73, z = 3.72
      pebble(terrain, ice, x, .03, z, .43, .17, .383)
      const branch = [x + .13 * i, .06, z]
      for (let k = 0; k < 4; k++) {
        const end = [x + range(-.24, .24), range(.32, .63), z + range(-.15, .07)]
        bar(terrain, 0x6c3436, branch, end, .012)
        pebble(terrain, 0xeb322d, ...end, .056, .054, .054)
      }
    }
    beats.push(t => {
      if (t < 4) shot(t, 0, 4, [-4.35, 4.73, 13], [-1.56, 3.29, 8.2], [0, 2.88, -.6], [0, 2.1, 0], [0, .34, 0])
      else if (t < 6.8) shot(t, 4, 6.8, [-1.54, 2.7, 2.4], [-.47, 2.54, 1.99], [-.86, 1.2, .58], [-.85, 1.17, .61])
      else if (t < 9.6) shot(t, 6.8, 9.6, [-.59, 2.82, 3.37], [1.34, 2.16, 4.87], [-.33, .105, 1.92], [1.49, .27, 3.24])
      else if (t < 13.4) shot(t, 9.6, 13.4, [1.2, 1.66, 6.52], [2.17, 1.23, 6.41], [2.28, .79, 3.85], [2.22, .915, 3.95], [0, .12, 0])
      else shot(t, 13.4, 16, [2.56, 1.29, 6.48], [3.62, 2.05, 8.53], [2.21, .89, 3.93], [1, 1.56, 2.45])
    })
  }

  if (night) {
    // A curved auroral curtain and its darker reflection in the lake ice.
    const skyTime = { value: 0 }
    function aurora(reflected) {
      const shader = new T.ShaderMaterial({
        transparent: !reflected, blending: reflected ? T.NormalBlending : T.AdditiveBlending,
        depthWrite: reflected, side: T.DoubleSide,
        uniforms: { seconds: skyTime, ice: { value: reflected ? 1 : 0 } },
        vertexShader: `varying vec3 world;
          void main(){
            vec4 p = modelMatrix*vec4(position,1.);
            world = p.xyz;
            gl_Position = projectionMatrix*viewMatrix*p;
          }`,
        fragmentShader: `uniform float seconds, ice; varying vec3 world;
          vec3 curtain(float x, float y, float k, vec3 col){
            float s = seconds*.32 + k;
            float base=.38+.093*sin(x*4.+s)+.061*sin(x*9.+.7*s)+.021*cos(x*17.+s*.91);
            float h = (y-base);
            float folds=.63+.16*sin(x*45.+cos(x*16.)*1.8+s)+.09*cos(x*29.+s)+.11*cos(x*220.+s*3.);
            float a=smoothstep(-.02,.025,h)*exp(-max(h,0.)*13.)*folds;
            float halo=exp(-abs(h)*15.)*.16;
            return mix(col,vec3(.21,.15,.92),smoothstep(.0,.23,h))*(a+halo);
          }
          void main(){
            vec3 v=normalize(world-cameraPosition);
            float x=atan(v.x,-v.z), y=abs(v.y);
            float wave=sin(world.z*21.)*.017+sin(world.z*8.+world.x*5.)*.011;
            if(ice>.5){ x+=wave; y=abs(v.y)*.78+.12+wave; }
            vec3 rays=curtain(x,y+.14,3.,vec3(.002,.98,.41)) + curtain(x-.66,y-.015,1.,vec3(.053,.38,.96))*.49;
            if(ice>.5){
              vec3 floorColor=mix(vec3(.044,.127,.264), vec3(.073,.073,.244), 1.-abs(v.y));
              rays=floorColor+rays*.12+wave*.35;
            }
            gl_FragColor=vec4(rays,1.);
            #include <colorspace_fragment>
          }`
      })
      const shape = new T.Mesh(reflected ? new T.PlaneGeometry(120, 120) :
        new T.SphereGeometry(110, 48, 32, 0, tau, 0, PI / 2), shader)
      if (reflected) shape.rotation.x = -PI / 2
      else shape.renderOrder = -1
      scene.add(shape)
    }
    aurora(false)
    aurora(true)
    beats.push(t => { skyTime.value = t })
    for (const i of [-1, 1]) {
      box(terrain, ice, 16 * i, -.15, 0, 15, .62, 58)
      for (let n = 0; n < 29; n++) {
        const x = i * range(7.95, 11.8), z = range(-24, 15)
        pebble(terrain, ice, x, -.15, z, range(1.1, 2.7), range(.4, .95), range(.8, 2.5))
      }
    }
    for (let i = 0; i < 125; i++) {
      const x = range(-8, 8), z = range(-24, 16)
      part(terrain, 'disc', choose([0x43719d, 0x617bab, 0x4e93aa]), x, .013, z,
        range(.06, .78), range(.013, .054), 1, -PI / 2, range(-.41, .41), 0, unlit)
    }
    function cottage(x, z, scale, yaw) {
      const hut = group(terrain, x, .18, z)
      hut.scale.setScalar(scale)
      hut.rotation.y = yaw
      const wall = 0x994f45, edge = 0x563942, gold = 0xffac44
      shadow(hut, .1, .004, 0, 4.3, 3.8)
      for (let k = 0; k < 11; k++) {
        box(hut, k % 2 ? wall : 0x723d3f, 0, .116 + .22 * k, 0, 4.02, .217, 3.6)
      }
      for (let j = 0; j < 9; j++) {
        box(hut, j % 2 ? wall : edge, 0, 2.475 + .17 * j, 0, 3.96 - .44 * j, .17, 3.58)
      }
      for (const k of [-1, 1]) {
        box(hut, edge, k * 1.2, 3.04, 0, 3.09, .22, 4.48, 0, 0, -k * .64)
        box(hut, ice, k * 1.2, 3.245, 0, 3.09, .22, 4.5, 0, 0, -k * .64)
        for (let i = 0; i < 14; i++) {
          const u = .4 + i * .121, v = 3.99 - u * .75
          dot(hut, i % 3 ? gold : 0xff6544, k * u, v, 2.264, .055)
        }
        for (const j of [-1, 1]) {
          box(hut, edge, k * 1.9, 1.22, j * 1.75, .164, 2.44, .178)
          box(hut, gold, k * 2.024, 1.33, j * .83, .04, .92, .8, 0, 0, 0, unlit)
          box(hut, edge, k * 2.05, 1.33, j * .83, .05, .074, .88)
          box(hut, edge, k * 2.05, 1.33, j * .83, .05, .97, .07)
          halo(hut, 0xff8329, k * 2.07, 1.33, j * .83, 2.23, .42)
        }
        const u = k * 1.157
        box(hut, 0xffc063, u, 1.25, 1.83, .86, .99, .08, 0, 0, 0, unlit)
        box(hut, edge, u, 1.25, 1.907, 1, .076, .087)
        box(hut, edge, u, 1.25, 1.907, .073, 1.02, .087)
        box(hut, ice, u, .74, 1.906, .99, .097, .188)
        halo(hut, 0xff7b19, u, 1.27, 1.96, 2.59, .53)
      }
      box(hut, edge, 0, .94, 1.834, .851, 1.87, .15)
      box(hut, gold, 0, 1.41, 1.918, .55, .52, .045, 0, 0, 0, unlit)
      box(hut, 0x8d5353, -.86, 3.89, -.68, .53, 1.18, .55)
      box(hut, edge, -.86, 4.53, -.68, .61, .23, .64)
      for (let k = 0; k < 6; k++) {
        const puff = halo(hut, 0xa2defb, -.86, 4.76, -.68, 1.28, .15)
        beats.push(t => {
          const age = (t * .26 + k / 6) % 1
          puff.position.set(-.86 + 1.23 * age ** 2, 4.75 + age * 2.63, -.68)
          puff.scale.setScalar(.6 + 1.84 * age)
          puff.material.opacity = .29 * (1 - age)
        })
      }
      part(hut, 'plane', 0xff812e, 0, .013, 2.7, 3, 2.32, 1, -PI / 2, 0, 0, pools)
    }
    for (let i = 0; i < 23; i++) {
      const x = i * 2.3 - 25
      pebble(terrain, ice, x, .048, -26, range(1.54, 2.72), range(.36, .95), 2.42)
    }
    cottage(-10.23, -3, 1.19, .84)
    cottage(-10.44, -11.45, .93, .78)
    cottage(10.6, -9.24, .83, -.78)
    cottage(11.6, 3.38, 1.12, -1.1)
    // Paired landing beacons, from the horizon to the near shore.
    const beaconRows = []
    for (let j = 0; j <= 13; j++) {
      const z = -18 + 2.45 * j
      const row = group(terrain)
      beaconRows.push(row)
      for (const i of [-1, 1]) {
        const x = 3.68 * i
        shadow(terrain, x, .011, z, .43, .36)
        pole(terrain, 0x192543, x, .125, z, .177, .243)
        pole(terrain, 0xb27a31, x, .241, z, .167, .086)
        pebble(terrain, 0x8499bd, x, .295, z, .128, .161, .128)
        pebble(row, 0xffdc70, x, .303, z, .147, .169, .147, 0, 0, 0, unlit)
        halo(row, 0xff8721, x, .374, z, 1.63, .94)
        part(row, 'plane', 0xff9c3e, x, .023, z + .22, .77, 1.38, 1, -PI / 2, 0, 0, pools)
      }
    }
    // Ski-equipped single-engine bush plane, arriving from the far end of the lake.
    const plane = group(scene), prop = group(plane, 0, .083, 1.634)
    const scarlet = 0xff3126, ruby = 0xb50d19, white = 0xffefd7, metal = 0x20283c
    ball(plane, scarlet, 0, 0, -.06, .565, .553, 1.632, 0, 0, 0, gloss)
    ball(plane, scarlet, 0, .161, -1.467, .287, .247, 1.25, .116)
    ball(plane, white, 0, .274, -2.27, 1.106, .072, .381)
    ball(plane, ruby, 0, .557, -2.292, .091, .562, .324, -.38)
    ball(plane, 0x18324b, 0, .479, .178, .442, .407, .65, 0, 0, 0, gloss)
    ball(plane, 0x93ddff, 0, .596, .145, .427, .322, .63, 0, 0, 0, gloss)
    ball(plane, scarlet, 0, .856, .137, .411, .13, .509)
    pole(plane, white, 0, .054, 1.133, .462, .275, PI / 2)
    pole(plane, ruby, 0, .064, 1.356, .458, .243, PI / 2)
    pole(plane, metal, 0, .066, 1.484, .364, .056, PI / 2)
    ball(plane, 0xffce48, 0, .071, 1.638, .169, .169, .208, 0, 0, 0, gloss)
    box(plane, scarlet, 0, .001, .258, 4.939, .15, .985)
    ball(plane, scarlet, 0, .002, .26, 2.94, .17, .624)
    for (const i of [-1, 1]) {
      ball(plane, scarlet, 2.43 * i, .014, .26, .572, .097, .491)
      box(plane, white, i * 2.22, .036, .26, .212, .194, 1.005)
      dot(plane, i < 0 ? 0x00ff98 : 0xff4535, i * 2.97, .036, .266, .076)
      halo(plane, i < 0 ? 0x00ff98 : 0xff4535, i * 2.97, .036, .266, .54)
      bar(plane, scarlet, [.404 * i, .422, .098], [.362 * i, .793, .098], .042)
      bar(plane, scarlet, [0, .381, .811], [0, .87, .557], .032)
      bar(plane, metal, [.218 * i, -.26, .724], [.628 * i, -.872, .396], .051)
      bar(plane, metal, [.33 * i, -.262, -.497], [.628 * i, -.872, -.05], .049)
      box(plane, metal, .628 * i, -.894, .049, .255, .089, 1.87)
      box(plane, white, .628 * i, -.817, 1.086, .246, .083, .282, -.51)
      ball(prop, metal, 0, i * .413, 0, .079, .402, .033)
      ball(prop, 0xffca31, 0, i * .746, 0, .058, .089, .034)
    }
    part(plane, 'disc', 0x172a46, 0, .071, 1.611, .813, .813, 1, 0, 0, 0,
      new T.MeshBasicMaterial({ transparent: true, opacity: .19, depthWrite: false }))
    const trail = group(terrain)
    shadow(trail, 0, .024, 0, 2.98, 1.382)
    part(trail, 'plane', 0xff3523, 0, .028, 0, 2.35, 1.15, 1, -PI / 2, 0, 0, pools)
    const planeLight = light(plane, 0xff8250, 2, 2.67, 2.17, 7, 6)
    const spray = []
    for (const i of [-1, 1]) for (let k = 0; k < 11; k++) {
      const mist = halo(plane, 0x94d7ff, i * .6, -.723, -.45, 1, .35)
      spray.push({ mist, i, k })
    }
    beats.push(t => {
      beaconRows.forEach((row, i) => { row.visible = t >= 4.38 + i * .208 })
      plane.visible = t >= 8
      const air = unit((12.34 - t) / 4.34), taxi = unit((t - 12.34) / 3.66)
      const z = -1.38 - 15.15 * air + 10.67 * taxi - 3 * taxi ** 2
      plane.position.set(.38 * sin(t * 2) * air, .948 + 4.56 * air ** 1.34, z)
      plane.rotation.set(-.034 * air, -.046 * air, .21 * air * cos(t * 1.5))
      prop.rotation.z = t * 17.64
      trail.visible = t >= 9.9
      trail.position.z = z
      trail.scale.setScalar(1 - .69 * air)
      planeLight.intensity = 6.7 + .6 * sin(t * 1.84)
      for (const { mist, i, k } of spray) {
        const u = ((t * 1.52 + k / 11) % 1 + 1) % 1
        mist.visible = t >= 12.34
        mist.position.set(i * (.63 + .51 * u), -.845 + u * .365, -.445 - 2.703 * u)
        mist.scale.setScalar(.38 + 1.14 * u)
        mist.material.opacity = (1 - u) * .54 * (1 - .58 * taxi) * ease((t - 12.34) / .34)
      }
      if (t < 4) shot(t, 0, 4, [-4.1, 2.14, 9.22], [-2.14, 1.12, 5.9],
        [-2.45, 4.23, -5.6], [-2.66, 3.44, -6.21], [.45, .13, 0], 53)
      else if (t < 8) shot(t, 4, 8, [-1.74, 5.4, 14.3], [1.49, 2.56, 9.44],
        [-.34, .47, -6.17], [.39, .56, -3.93], [.35, .04, .2], 48)
      else if (t < 12) shot(t, 8, 12, [-3.2, 2.18, -6.87], [1.21, 1.19, 4],
        [0, 4.97, -16.53], [0, 1.02, -2.56], [.25, -.39, .22], 49)
      else shot(t, 12, 16, [5.45, 1.2, 2.41], [4.98, 1.71, 11.9],
        [0, .976, -2.59], [0, .964, 6.25], [.47, .61, -.67], 46)
    })
  }

  if (jungle) {
    const moss = 0x7bbd33, lime = 0x9bc735, palm = 0x29854b, cane = 0xde9138
    const reed = 0x83ac27, yellow = 0xffda68, brown = 0x854529, clear = 0x75f9ff
    const stone = [0x456d66, 0x647878, 0x467674, 0x315b56], leaves = [0x39ab5a, 0x0f8e46, 0x27933e, 0x7ab62e]
    const water = new T.Mesh(new T.PlaneGeometry(110, 100), new T.ShaderMaterial({
      uniforms: { time: { value: 0 } },
      vertexShader: `varying vec2 pos;
        void main(){pos=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 pos; uniform float time;
        void main(){
          vec2 uv=pos;
          float ripple=sin(uv.y*16.+time*2.4+sin(uv.x*3.+time))*.27+
            sin(uv.y*25.-time+cos(uv.x*4.-time)*1.25)*.31;
          float pool=sin(uv.y*2.1+cos(uv.x*2.3)+time)*.5;
          vec3 a=mix(vec3(.002,.31,.29),vec3(.01,.75,.71),.45+pool*.43+ripple*.33);
          a+=.43*smoothstep(.461,.583,ripple);
          gl_FragColor=vec4(a,1.);
          #include <colorspace_fragment>
        }`
    }))
    water.rotation.x = -PI / 2
    scene.add(water)
    beats.push(t => { water.material.uniforms.time.value = t })
    function boulder(x, y, z, w, h, d, covered = false) {
      part(terrain, 'hill', choose(stone), x, y, z, w, h, d, .032, range(0, PI))
      if (covered) part(terrain, 'hill', choose([palm, moss, lime]), x, y + .79 * h, z,
        .79 * w, .32 * h, .81 * d)
    }
    // Bent leaf with a central fold, gently twisting away from its stem.
    const leafGeometry = new T.BufferGeometry(), blades = [], indices = []
    for (let i = 0; i <= 5; i++) {
      const u = i / 5, radius = sin(u * PI) ** .54
      for (let j = -1; j <= 1; j++) {
        blades.push(j * radius, (1 - u) * u * 1.26 - abs(j) * .069 * radius + .038 * j * u, u)
        const k = 3 * i + j + 1
        if (i && j !== -1) indices.push(k - 4, k - 1, k, k - 4, k, k - 3)
      }
    }
    leafGeometry.setAttribute('position', new T.Float32BufferAttribute(blades, 3))
    leafGeometry.setIndex(indices)
    leafGeometry.computeVertexNormals()
    geometries.frond = leafGeometry
    const leafy = new T.MeshPhongMaterial({ side: T.DoubleSide, specular: 0x25311a, shininess: 22 })
    function crown(x, y, z, size, n = 9) {
      for (let j = 0; j < n; j++) {
        const a = j * 2.4, h = range(.63, 1.24) * size, w = range(.15, .27) * size
        part(terrain, 'frond', choose(leaves), x, y, z, w, h, h, range(-.85, .34), a, .28, leafy)
      }
    }
    function tree(x, z, h) {
      const dx = range(-1.14, 1.14), dz = range(-.74, .74)
      const stem = u => [x + dx * sin(u * 2), h * u, z + dz * u]
      for (let j = 0; j < 5; j++) bar(terrain, j % 2 ? brown : 0x955431, stem(j / 5), stem((j + 1) / 5), (.033 - .002 * j) * h)
      crown(...stem(1), .478 * h, 17)
      for (let j = -1; j < 2; j++) pebble(terrain, 0xb77a2b, x + dx + j * .19, h - .12, z + dz + .14, .16, .23, .157)
    }
    function stalk(x, y, z, h, tilt) {
      const a = [x, y, z], b = [x + tilt, y + h, z]
      bar(terrain, choose([0x6a9226, 0x60902e, reed]), a, b, .096)
      for (let j = 1; j < 8; j++) {
        const u = j / 8
        bar(terrain, lime, [x + tilt * u, y + h * u, z], [x + tilt * u, y + h * u + .063, z], .11)
        if (j > 4) crown(x + tilt * u, y + h * u, z, .75, 4)
      }
    }
    for (let i = 0; i < 63; i++) {
      const x = range(-21, 21), y = range(.78, 6.2)
      const z = range(-23, -12)
      part(terrain, 'hill', choose(leaves), x, y, z, 3.9, 3.29, 3.92)
      part(terrain, 'hill', choose([0x40af4d, 0x62be34, 0x24983f]), x, y + 1.35, z, 3, 2.76, 3)
    }
    for (let i = 0; i < 30; i++) {
      const x = range(-15, 15), z = range(-13, -9.25)
      const h = x < .3 ? range(2.1, 5.43) : range(.41, 1.65)
      boulder(x, h * .31, z, range(1.44, 3.72), h, range(1.5, 3.3), true)
    }
    for (const [x, z, h] of [[-8, -3, 5.26], [-9, 1, 6.85], [-5.76, -5, 7.98],
      [.36, -7, 6.94], [2.47, -10, 8.78], [7, -5, 7.19], [9, 1, 5.78], [7, 2, 6.65]]) tree(x, z, h)
    for (const i of [-1, 1]) for (let j = 0; j < 8; j++) {
      const x = range(5.9, 9.55) * i, z = range(-6.2, 3)
      boulder(x, 0, z, 1.46, .853, 1.61, true)
      crown(x, .52, z, 1.76)
      stalk(x, .44, z, range(3.31, 6.98), range(-.77, .77))
    }
    // The falls are built in ribbons, with moving highlights and a bank of foam.
    boulder(-3.19, 1.91, -7.91, 3.29, 3.11, 1.83, true)
    const falls = group(scene, -3.1, .02, -5.678)
    for (let j = 0; j < 13; j++) {
      const x = (j - 6) * .208, z = .138 * cos(j * 1.33)
      box(falls, choose([0x7cf5ff, 0x4ad4ef, 0x9cedff]), x, 2.62, z, .22, 5.42, .33, -.096, 0, 0, unlit)
      pebble(falls, clear, x, 5.19, z - .36, .214, .286, .456, 0, 0, 0, unlit)
      const foam = group(falls, x, .162, z + .212)
      pebble(foam, 0xf5ffff, 0, 0, 0, .378, .34, .561)
      for (let i = 0; i < 2; i++) {
        const streak = group(falls)
        const length = range(.28, 1.45)
        box(streak, 0xceffff, 0, 0, 0, .068, length, .067, -.098, 0, 0, unlit)
        beats.push(t => {
          const s = (t * .79 + i * .5 + j * .34) % 1
          streak.position.set(x, 5.14 - 4.94 * s, z - .039 + .486 * s)
          streak.scale.y = sin(s * PI) ** .64
          foam.scale.y = 1 + .35 * sin(t * 5.23 + j)
        })
      }
    }
    for (let i = 0; i < 8; i++) halo(falls, 0xa4ffff, range(-1.28, 1.28), .47, .58, 2.31, .24)
    // Stilt house with bamboo rafters, gridded windows and tiered thatch.
    const hut = group(terrain, 3.62, .15, -5.45)
    hut.rotation.y = -.41
    for (const i of [-1, 1]) for (const j of [-1, 1]) {
      pole(hut, brown, i * 1.63, .47, j * 1.18, .111, 1.46)
      pole(hut, cane, i * 1.59, 2.12, j * 1.15, .105, 2.25)
      bar(hut, brown, [i * .96, .12, j * 1.18], [i * 1.57, .91, j * 1.18], .066)
    }
    box(hut, brown, 0, 1.06, 0, 3.93, .217, 3.45)
    box(hut, 0xe99335, 0, 2, -.14, 3.31, 1.74, 2.22)
    for (let k = -14; k <= 14; k++) pole(hut, cane, k * .114, 2, 1.02, .056, 1.65)
    box(hut, 0x7b4931, 0, 1.91, 1.04, .788, 1.52, .139)
    for (const i of [-1, 1]) {
      box(hut, yellow, i, 2.08, 1.1, .743, .71, .043, 0, 0, 0, unlit)
      box(hut, brown, i, 2.08, 1.15, .82, .049, .053)
      box(hut, brown, i, 2.08, 1.15, .049, .81, .053)
      for (let j = 0; j < 13; j++) {
        const u = 1.37 - j * .109
        box(hut, j % 2 ? 0xb45522 : 0xd76c22, i * u, 2.72 + j * .105, 0, 2.05, .168, 3.79, 0, 0, -i * .68)
      }
      for (let j = 0; j < 5; j++) box(hut, cane, i * (.44 + j * .31), 1.39, 1.61, .054, .59, .064)
      box(hut, brown, i * 1.136, 1.71, 1.61, 1.57, .066, .078)
    }
    for (let j = 0; j < 7; j++) box(hut, cane, 0, 1.18 - j * .156, 1.77 + j * .219, .896, .176, .244)
    // Mossy spring, the bamboo feeder and a pivot balanced above a stone anvil.
    const base = group(terrain)
    boulder(-.14, -.46, -.24, 3.651, .79, 2.66, true)
    for (let j = 0; j < 21; j++) {
      const a = tau * j / 21, x = 3.13 * cos(a), z = 1.92 * sin(a) - .23
      boulder(x, .005, z, .59, .45, .51, j % 4 !== 0)
      if (z < .58 || abs(x) > 2.46) crown(x, .265, z, range(.45, 1.32))
    }
    for (let i = 0; i < 13; i++) {
      const x = range(-2.78, 2.77), z = range(-1.35, -.72)
      if (abs(x) > 1.78) crown(x, .41, z, range(.87, 1.45))
    }
    for (let j = 0; j < 4; j++) stalk(-2.84 - .218 * j, .37, -1.45, range(2.27, 3.95), -.89)
    function blossom(x, y, z, r) {
      bar(terrain, palm, [x, .13, z], [x, y, z], .033)
      for (let i = 0; i < 5; i++) {
        const a = i * tau / 5
        pebble(terrain, 0xff4b50, x + r * .56 * cos(a), y + r * .47 * sin(a), z, .42 * r, .73 * r, .31 * r, -.34, 0, a - PI / 2)
      }
      pebble(terrain, yellow, x, y, z + .067, .36 * r, .34 * r, .23 * r)
    }
    for (const i of [-1, 1]) for (let j = 0; j < 5; j++) {
      blossom(i * range(2.27, 2.81), range(.69, 1.42), range(.13, .94), range(.14, .24))
    }
    part(base, 'pipe', moss, 0, .382, -.084, 2.598, .107, 1.389)
    shadow(base, .04, .438, .024, .773, .946)
    shadow(base, -1.262, .439, .022, .82, .664)
    shadow(base, 1.353, .439, .147, 1.173, 1.022)
    const baseY = 1.515
    for (const i of [-1, 1]) {
      pole(base, 0x91ac2a, 0, 1.093, i * .442, .122, 1.43)
      for (const y of [.742, 1.357, 1.70]) pole(base, yellow, 0, y, i * .442, .137, .049)
    }
    pole(base, brown, 0, baseY, 0, .104, 1.334, PI / 2)
    pole(base, 0xfbad3f, 0, baseY, .648, .142, .044, PI / 2)
    boulder(-1.26, .593, 0, .61, .349, .444)
    pole(base, reed, 2.34, 1.64, 0, .19, 2.94)
    for (let i = 0; i < 5; i++) pole(base, 0xcadc4b, 2.34, 1.06 + i * .482, 0, .206, .062)
    bar(base, reed, [1.068, 2.88, 0], [2.58, 3.181, 0], .173)
    bar(base, yellow, [1.041, 2.873, 0], [1.14, 2.895, 0], .192)
    bar(base, brown, [1.036, 2.871, 0], [1.074, 2.882, 0], .125)
    for (let i = 0; i < 4; i++) pole(base, brown, 2.33, 2.79 + i * .056, 0, .216, .043)
    const trough = group(scene, 0, baseY, 0)
    const radius = .31
    pole(trough, 0xe69a25, -.695, 0, 0, radius, 1.41, PI / 2, PI / 2)
    for (const x of [-1.38, -1.19, -.54, -.035]) pole(trough, yellow, x, 0, 0, .331, .069, PI / 2, PI / 2)
    // Radial bamboo walls with a real opening on the upward side.
    for (let i = 0; i <= 12; i++) {
      const a = (i - 6) * PI / 12
      box(trough, i % 3 ? 0xf0ae31 : 0xe7991e, .784, -.282 * cos(a), .282 * sin(a),
        1.61, .073, .085, -a)
      box(trough, yellow, 1.558, -.282 * cos(a), .282 * sin(a), .074, .085, .09, -a)
    }
    for (const i of [-1, 1]) bar(trough, yellow, [.019, .038, .278 * i], [1.58, .038, .278 * i], .035)
    const collected = group(trough)
    pebble(collected, 0x57ecfa, 0, 0, 0, .784, .126, .242, 0, 0, 0, unlit)
    const flow = group(terrain)
    const pour = group(terrain)
    const ripple = []
    for (const p of [flow, pour]) {
      pole(p, 0x43ddfb, 0, -.5, 0, .062, 1, 0, 0, 0, unlit)
      for (let i = 0; i < 5; i++) {
        const glint = group(p)
        pebble(glint, 0xb6ffff, 0, 0, 0, .039, .083, .037, 0, 0, 0, unlit)
        beats.push(t => {
          glint.position.set(.033 * cos(i * 2), -((t * 2.07 + i / 5) % 1), .044)
        })
      }
      for (let i = 0; i < 9; i++) {
        const spray = group(terrain)
        dot(spray, i % 2 ? clear : 0xe3ffff, 0, 0, 0, .043)
        ripple.push({ p, spray, i })
      }
    }
    flow.position.set(1.05, 2.877, 0)
    // Water basin under the open end. The tail lands on the exposed boulder.
    pole(base, 0x395c5c, 1.33, .401, .09, .695, .261)
    pole(base, 0x2bd7df, 1.33, .538, .09, .574, .043, 0, 0, 0, unlit)
    for (let i = 0; i < 13; i++) {
      const a = tau * i / 13
      pebble(base, choose(stone), 1.33 + .612 * cos(a), .522, .09 + .612 * sin(a), .168, .128, .178)
    }
    const butterfly = group(scene)
    const wings = []
    for (const i of [-1, 1]) {
      const wing = group(butterfly)
      wings.push({ wing, i })
      ball(wing, 0x002962, i * .099, 0, 0, .102, .024, .123)
      ball(wing, 0x17cfff, i * .099, .011, -.012, .086, .025, .093, 0, 0, 0, unlit)
      pebble(wing, 0x117afe, i * .061, 0, .129, .073, .018, .071)
    }
    beats.push(t => {
      const fall = ease((t - 8.68) / 1.32), lift = unit((t - 11.51) / .853)
      const hit = 12.363
      const bounce = t > hit ? .091 * abs(sin((t - hit) * 12)) * Math.exp(-(t - hit) * 5.5) : 0
      const angle = .225 - .573 * fall + .573 * lift ** 2 - bounce
      trough.rotation.z = angle
      const full = .12 + .88 * ease((t - 3.6) / 5.12) - .98 * ease((t - 9.02) / 2.26) + .27 * ease((t - 12.38) / 3.6)
      collected.position.set(.791, -.196 + .154 * full - .025 * fall, 0)
      collected.rotation.z = -.57 * angle
      collected.scale.set(1, .34 + .63 * full, .83 + .17 * full)
      flow.scale.y = 2.88 - (baseY + 1.053 * Math.tan(angle) + collected.position.y + .068)
      const output = ease((t - 9.31) / .46) * (1 - ease((t - 11.06) / .46))
      pour.visible = output > .005
      pour.position.set(1.611 * cos(angle), baseY + 1.611 * sin(angle) - .075, 0)
      pour.scale.set(2.22 * output, max(.049, pour.position.y - .557), 2.22 * output)
      for (const { p, spray, i } of ripple) {
        const u = (t * 2.44 + .237 * i) % 1
        const x = (p === pour ? .47 : .176) * u
        spray.position.set(p.position.x + x * cos(i * 2.36), p.position.y - p.scale.y + .73 * u * (1 - u),
          x * sin(i * 2.36))
        spray.visible = p.visible
        spray.scale.setScalar((1 - u) * p.scale.x)
      }
      const startled = unit((t - hit) / 3.4)
      butterfly.position.set(-1.74 - .792 * startled + .328 * startled * sin(t * 3), .927 + 1.63 * sqrt(startled), .063 + .363 * sin(startled * 6))
      for (const { wing, i } of wings) wing.rotation.z = i * (.477 + .594 * sin(t * (t < hit ? 8 : 36)))
      if (t < 4) shot(t, 0, 4, [-3.1, 4.277, 11.32], [.42, 2.826, 7.62], [0, 2.24, -2.16], [0, 1.748, -.51], [0, .21, .16], 47)
      else if (t < 8) shot(t, 4, 8, [3.57, 3.626, 3.546], [1.71, 3.123, 2.348], [1.19, 2.187, .02], [1.049, 2.137, 0])
      else if (t < 12) shot(t, 8, 12, [1.98, 2.344, 5.131], [1.19, 1.87, 3.84], [.23, 1.51, 0], [.367, 1.361, 0])
      else if (t < 14) shot(t, 12, 14, [-2.034, 1.624, 3.562], [-1.045, 1.377, 2.92], [-.801, 1.368, 0], [-.956, 1.121, 0])
      else shot(t, 14, 16, [-1.82, 2.092, 4.686], [-1.49, 2.87, 6.28], [-.38, 1.508, 0], [0, 1.692, -.53])
    })
  }

  finish()
  return t => {
    for (const update of beats) update(t)
  }
}
