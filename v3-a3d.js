// =======================================================================
// ARQUI STUDIO — v3 hero: a 3D version of the logo's "a" (three.js)
// The "a" outline (assets/3d/a-shape.json, traced from the logo PNG) is extruded into a rounded,
// bevelled solid in thick clear ARQUI lime glass, in soft even light, floating in the dark hero.
// One copy in the middle, above the statement words. It turns slowly and leans towards the pointer.
// Behind it, a light-grey tunnel of fine grid lines with ink streaks and photos set into random squares;
// you dive into it on scroll.
// Renders only while the hero is on screen; one still frame for reduced motion.
// If WebGL or the module can't load, the hero shows a flat fallback image instead (class "no-3d").
// =======================================================================
import * as THREE from 'three';
import { mergeVertices, mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-a3d]');
const motionOn = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
// phones and tablets: no hover, so no water ripples, and a lower resolution — their GPUs can't afford the extra passes
const touch = !window.matchMedia('(pointer: fine)').matches;

function fail() { hero && hero.classList.add('no-3d'); }

async function start() {
  if (!canvas) return;
  let renderer;
  try {
    // with motion on, the scene is drawn (with its own multisampling) into an off-screen image and only a
    // flat quad reaches the canvas, so the canvas itself needs no antialiasing
    renderer = new THREE.WebGLRenderer({ canvas, antialias: !motionOn || touch, alpha: true, powerPreference: 'high-performance' });
  } catch (e) { fail(); return; }
  // sharpness: full retina on computers, 2.5 on phones (their screens are 3, anything much lower looks pixelated),
  // and never more than about 3.6 million pixels in total, so very large screens stay smooth too.
  // Set in layout(); a phone that can't keep up is lowered once, to 2 (see draw()).
  let maxRatio = touch ? 2.5 : 2;
  const sharpness = (w, h) => Math.min(maxRatio, window.devicePixelRatio || 1, Math.max(1, Math.sqrt(3.6e6 / (w * h))));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  // no tone mapping: the brand lime and the hero grey come out exactly as specified (#D9FF65, #1C1C1C)
  renderer.toneMapping = THREE.NoToneMapping;

  const scene = new THREE.Scene();
  // an opaque background in the hero's light grey (same as the CSS), so the glass "a" has something to refract
  const HERO_GREY = 0xe9e9e6;
  scene.background = new THREE.Color(HERO_GREY);
  // the same grey as a real object: the glass only sees objects, not the scene background (it would see white)
  const back = new THREE.Mesh(new THREE.SphereGeometry(70, 16, 8), new THREE.MeshBasicMaterial({ color: HERO_GREY, side: THREE.BackSide, fog: false, depthWrite: false }));
  back.renderOrder = -10; back.frustumCulled = false; scene.add(back);

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  camera.position.set(0, 0, 12);

  // the "a": outline + counter hole → extruded, bevelled, centred
  const data = await (await fetch('assets/3d/a-shape.json')).json();
  const toPts = (arr) => arr.map(([x, y]) => new THREE.Vector2(x, y));
  const shape = new THREE.Shape(toPts(data.outer));
  // the hole has to run the opposite way round to the outline, or its inner walls come out inside out (invisible)
  const cw = THREE.ShapeUtils.isClockWise(toPts(data.outer));
  data.holes.forEach((h) => { const p = toPts(h); if (THREE.ShapeUtils.isClockWise(p) === cw) p.reverse(); shape.holes.push(new THREE.Path(p)); });
  // (the bevel is kept narrower than the thinnest notch of the letter, so it can't fold over itself)
  let geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.42, steps: 1, curveSegments: 4,
    bevelEnabled: true, bevelThickness: 0.16, bevelSize: 0.055, bevelSegments: 12
  });
  // ExtrudeGeometry gives every triangle its own flat normal. The flat front and back (group 0) keep
  // theirs; the sides and bevels (group 1) are welded and re-shaded, so they curve smoothly with no
  // facets — and the front face stays clean, without streaks from long thin triangles.
  {
    const part = (g) => {
      const idx = geo.index ? geo.index.array : null, pos = geo.attributes.position, nrm = geo.attributes.normal;
      const p = [], n = [];
      for (let i = g.start; i < g.start + g.count; i++) {
        const v = idx ? idx[i] : i;
        p.push(pos.getX(v), pos.getY(v), pos.getZ(v)); n.push(nrm.getX(v), nrm.getY(v), nrm.getZ(v));
      }
      const b = new THREE.BufferGeometry();
      b.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      b.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
      return b;
    };
    const caps = part(geo.groups[0]);
    let sides = part(geo.groups[1]);
    sides.deleteAttribute('normal');
    sides = mergeVertices(sides, 1e-4); sides.computeVertexNormals(); sides = sides.toNonIndexed();
    geo = mergeGeometries([caps, sides]);
  }
  geo.center();
  // Thick glass in the brand lime, in two layers that share the same shape:
  // 1. "walls": the back and inner sides. They tint whatever is behind them, deeper where a wall is seen at an angle.
  // 2. "mat": the front surface. It bends and tints a picture of what is behind it (the walls and the grid, not the
  //    photos: they turn muddy through green), then adds the lime inside the glass, darker edges and a soft light.
  // The picture (behindRT) is small, which is what leaves room to draw the "a" itself at a sharp resolution.
  const LIME = new THREE.Color(0xd9ff65);
  const walls = new THREE.ShaderMaterial({
    side: THREE.BackSide, transparent: false, blending: THREE.MultiplyBlending, depthWrite: false, fog: false,
    uniforms: { uFlat: { value: new THREE.Color(0.90, 0.97, 0.55) }, uEdge: { value: new THREE.Color(0.14, 0.42, 0) } },
    vertexShader: 'varying vec3 n, v; void main(){ vec4 p = modelViewMatrix * vec4(position, 1.); n = normalMatrix * normal; v = -p.xyz; gl_Position = projectionMatrix * p; }',
    fragmentShader: `uniform vec3 uFlat, uEdge; varying vec3 n, v;
      void main(){ float away = 1. - abs(dot(normalize(n), normalize(v))); gl_FragColor = vec4(mix(uFlat, uEdge, smoothstep(.1, .95, away)), 1.); }`
  });
  const mat = new THREE.ShaderMaterial({
    fog: false,
    uniforms: {
      uBehind: { value: null }, uLime: { value: LIME }, uTint: { value: new THREE.Color(0xeaff88) }, uRim: { value: new THREE.Color(0.22, 0.54, 0.02) },
      uBody: { value: 0 },   // 0 = clear glass, 1 = solid lime
      uLine: { value: 0.5 }     // strength of the light along the edges
    },
    vertexShader: `varying vec3 wp, n; varying float scale;
      void main(){ vec4 w = modelMatrix * vec4(position, 1.); wp = w.xyz; n = mat3(modelMatrix) * normal; scale = length(modelMatrix[0].xyz); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform sampler2D uBehind; uniform vec3 uLime, uTint, uRim; uniform float uBody, uLine; uniform mat4 projectionMatrix;
      varying vec3 wp, n; varying float scale;
      void main() {
        vec3 gn = normalize(n), v = normalize(cameraPosition - wp);
        float facing = abs(dot(gn, v)), away = 1. - facing;
        vec4 q = projectionMatrix * viewMatrix * vec4(wp + refract(-v, gn, 1. / 1.45) * .9 * scale, 1.);       // where the bent ray comes out
        vec3 c = texture2D(uBehind, q.xy / q.w * .5 + .5).rgb * uTint + uLime * .15;
        vec3 d = reflect(-v, gn);
        c += mix(.25, 1.25, smoothstep(-.7, 1., d.y - d.x * .25)) * .8 * mix(.024, .7, pow(away, 5.));          // reflects a plain soft sky, no lamps
        c = mix(c, uLime, uBody);
        c *= mix(vec3(1.), uRim, smoothstep(.15, 1., away));                                                    // thicker glass at the edges
        float up = (viewMatrix * vec4(gn, 0.)).y;
        c += vec3(.72, 1., .30) * uLine * smoothstep(.10, .30, away) * (1. - smoothstep(.30, .62, away)) * smoothstep(.0, .6, up);
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
      }`
  });
  let behindRT = null;
  function makeBehind() {
    if (behindRT) behindRT.dispose();
    const k = touch ? 1.75 : 1;
    behindRT = new THREE.WebGLRenderTarget(Math.round(W * k), Math.round(H * k), { type: THREE.HalfFloatType, samples: 2 });
    mat.uniforms.uBehind.value = behindRT.texture;
  }
  function renderBehind() {
    mat.visible = false; walls.visible = true; gallery.visible = false; dotMat.visible = false;
    // only the part of the picture around the "a" is drawn, the rest is never looked at
    const p = pieces[0].mesh, w = behindRT.width, h = behindRT.height, near = camera.position.z - p.position.z;
    if (near > p.scale.x * 2) {
      const f = h / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * near), rad = p.scale.x * 1.75 * f * near / (near - p.scale.x);
      const x = w / 2 + p.position.x * f - rad, y = h / 2 + p.position.y * f - rad;
      const x0 = Math.max(0, Math.floor(x)), y0 = Math.max(0, Math.floor(y));
      behindRT.scissor.set(x0, y0, Math.max(1, Math.min(w, Math.ceil(x + 2 * rad)) - x0), Math.max(1, Math.min(h, Math.ceil(y + 2 * rad)) - y0));
    } else behindRT.scissor.set(0, 0, w, h);
    behindRT.scissorTest = true;
    renderer.setRenderTarget(behindRT); renderer.clear(); renderer.render(scene, camera);
    mat.visible = true; walls.visible = false; gallery.visible = true; dotMat.visible = true;
  }

  // one copy, placed by screen position (fractions of the hero) and size (fraction of its height)
  const pieces = [
    { sx: 0.5, sy: 0.4, size: 0.46, spin: 0.16, tilt: [0.18, -0.35, 0.06], phase: 0 }        // centre, above the words
  ].map((p) => { const m = new THREE.Mesh(geo, mat), w = new THREE.Mesh(geo, walls); w.renderOrder = 10; m.add(w); scene.add(m); return Object.assign(p, { mesh: m }); });

  // ---------- the tunnel: a grey line grid running far into the screen ----------
  // Built at unit size (walls at x = ±1, y = ±1) from just behind the camera into the distance, then
  // stretched to the hero's shape in layout(). Fog fades it into the dark. Like a drawing: fine grey
  // lines, small dots where the lines cross, and now and then a thin lime streak of light racing away.
  scene.fog = new THREE.Fog(HERO_GREY, 10, 56);   // fades into the hero's light grey
  const Z_NEAR = 14, Z_LEN = 100;
  const tunnel = new THREE.Group(); scene.add(tunnel);
  // (opaque, pre-mixed with the background, so the glass picks them up in its refraction)
  const lineMat = new LineMaterial({ color: 0xb4b4b0, linewidth: 1, fog: true });

  // lines running the length of each wall (9 per wall)
  const STEPS = [];
  for (let i = 0; i <= 8; i++) STEPS.push(-1 + i * 0.25);
  const rails = [];   // [x, y] of every rail, also used by the light streaks
  STEPS.forEach((k) => { rails.push([k, -1], [k, 1]); if (Math.abs(k) < 1) rails.push([-1, k], [1, k]); });
  const runs = [];
  rails.forEach(([x, y]) => runs.push(x, y, Z_NEAR, x, y, Z_NEAR - Z_LEN));
  const runGeo = new LineSegmentsGeometry(); runGeo.setPositions(runs);
  tunnel.add(new LineSegments2(runGeo, lineMat));

  // square frames across the tunnel, with a dot at every crossing; together they flow towards you
  const FRAME_GAP = 2.5, frames = [], dots = [];
  for (let z = Z_NEAR; z > Z_NEAR - Z_LEN; z -= FRAME_GAP) {
    frames.push(-1, -1, z, 1, -1, z, 1, -1, z, 1, 1, z, 1, 1, z, -1, 1, z, -1, 1, z, -1, -1, z);
    rails.forEach(([x, y]) => dots.push(x, y, z));
  }
  const frameGeo = new LineSegmentsGeometry(); frameGeo.setPositions(frames);
  const frameGroup = new THREE.Group(); tunnel.add(frameGroup);
  frameGroup.add(new LineSegments2(frameGeo, lineMat));
  const dotGeo = new THREE.BufferGeometry(); dotGeo.setAttribute('position', new THREE.Float32BufferAttribute(dots, 3));
  const dotMat = new THREE.PointsMaterial({ color: 0x7a7a76, size: 3, sizeAttenuation: false, fog: true });
  frameGroup.add(new THREE.Points(dotGeo, dotMat));

  // light streaks: short lime dashes that run along random rails into the distance
  const streakMat = new LineMaterial({ color: 0x1c1c1c, linewidth: 2, transparent: true, opacity: 0.85, toneMapped: false, fog: true });   // thin ink streaks
  const streaks = Array.from({ length: 16 }, () => ({ rail: 0, z: 0, speed: 0, len: 0 }));
  const resetStreak = (st, anywhere) => {
    st.rail = Math.floor(Math.random() * rails.length);
    st.speed = 5 + Math.random() * 10;
    st.len = 4 + Math.random() * 9;
    st.z = anywhere ? Z_NEAR - Math.random() * 50 : Z_NEAR - 4 + Math.random() * 6;   // start near you, then shoot off
  };
  streaks.forEach((st) => resetStreak(st, true));
  const streakGeo = new LineSegmentsGeometry();
  const streakLines = new LineSegments2(streakGeo, streakMat); tunnel.add(streakLines);
  const streakPts = new Float32Array(streaks.length * 6);
  function moveStreaks(dt) {
    streaks.forEach((st, i) => {
      st.z -= st.speed * dt;
      if (st.z < Z_NEAR - 62) resetStreak(st, false);
      const [x, y] = rails[st.rail];
      streakPts.set([x, y, st.z, x, y, st.z - st.len], i * 6);
    });
    streakGeo.setPositions(streakPts);
  }
  moveStreaks(0);

  // ---------- gallery: photos set into random squares of the grid ----------
  // Each photo fills a block of grid cells exactly, edge to edge on the grid lines: a tall block (one frame
  // long, four rails high) on the side walls, a long one (two frames long, two rails wide) on the floor and
  // ceiling. Photos are cover-cropped to the block, never stretched. They flow towards you with the grid
  // frames; once one has passed you it is re-hung further down the tunnel, on the same wall at a new
  // random height. Photos ignore the fog, so their colours stay true, and fade in from the far end instead.
  // (Kept outside the stretched tunnel group, so the photos keep their proportions; TW/TH are the
  // tunnel's half-width and half-height, set in layout().)
  let TW = 5, TH = 3.4;
  const gallery = new THREE.Group(); scene.add(gallery);
  const PHOTOS = ['pink-portrait', 'woven-mule', 'red-disc', 'eo-vases', 'misty-forest', 'pinboard',
                  'white-liner', 'iced-coffee', 'sunglasses', 'polaroids'];
  const loader = new THREE.TextureLoader();
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const texReady = PHOTOS.map((n) => new Promise((res) => loader.load('assets/img/hero/' + n + '.jpg', (t) => {
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso;   // sharp even at steep angles down the walls
    res(t);
  }, undefined, () => res(null))));
  const WALLS = ['left', 'floor', 'right', 'ceiling'];
  const SLOTS = 16;   // the gallery spans 16 grid frames (40 units) of tunnel
  const isSide = (w) => w === 'left' || w === 'right';
  function hang(item, wall, k) {
    item.wall = wall;
    item.cells = isSide(wall) ? 1 : 2;                                          // frames it spans along the tunnel
    item.rail = Math.floor(Math.random() * (isSide(wall) ? 5 : 7));            // first rail of the block (stays inside the wall)
    if (k !== undefined) item.z0 = Z_NEAR - FRAME_GAP * (k + 1);               // block starts on a frame line
  }
  function placeItem(m) {
    const it = m.userData, side = isSide(it.wall);
    const along = it.cells * FRAME_GAP;                                         // length along the tunnel
    const across = side ? TH * 2 * 0.5 : TW * 2 * 0.25;                        // 4 rails up a side wall, 2 across the floor/ceiling
    const aMid = (-1 + it.rail * 0.25 + (side ? 0.25 : 0.125) * 2) * (side ? TH : TW);
    const inset = 0.015;                                                        // just in front of the wall, under nothing
    if (it.wall === 'left')    { m.position.set(-TW + inset, aMid, 0); m.rotation.set(0, Math.PI / 2, 0); m.scale.set(along, across, 1); }
    if (it.wall === 'right')   { m.position.set(TW - inset, aMid, 0); m.rotation.set(0, -Math.PI / 2, 0); m.scale.set(along, across, 1); }
    if (it.wall === 'floor')   { m.position.set(aMid, -TH + inset, 0); m.rotation.set(-Math.PI / 2, 0, 0); m.scale.set(across, along, 1); }
    if (it.wall === 'ceiling') { m.position.set(aMid, TH - inset, 0); m.rotation.set(Math.PI / 2, 0, 0); m.scale.set(across, along, 1); }
    // cover-crop: show the largest centred part of the photo with the block's proportions
    const t = m.material.map; if (t && t.image) {
      const pa = m.scale.x / m.scale.y, ia = t.image.width / t.image.height;
      if (pa > ia) { t.repeat.set(1, ia / pa); t.offset.set(0, (1 - ia / pa) / 2); }
      else { t.repeat.set(pa / ia, 1); t.offset.set((1 - pa / ia) / 2, 0); }
    }
    m.position.z = it.z0 + travelled - along / 2;
    // fade in over the far end of the tunnel (instead of fog, which would grey the colours)
    const dist = camera.position.z - m.position.z;
    m.material.opacity = Math.min(1, Math.max(0, (44 - dist) / 10));
  }
  let travelled = 0;
  Promise.all(texReady).then((texs) => {
    const ok = texs.filter(Boolean); if (!ok.length) return;
    // twenty blocks, each photo twice; walls take turns so neighbours never overlap
    const order = [];
    for (let r = 0; r < 2; r++) order.push(...ok.map((t, i) => i).sort(() => Math.random() - 0.5));
    order.forEach((ti, i) => {
      const tex = ok[ti].clone(); tex.needsUpdate = true;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1),
        new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide, fog: false, toneMapped: false, transparent: true }));
      hang(m.userData, WALLS[i % 4], Math.floor(i * 0.8));
      gallery.add(m); placeItem(m);
    });
  });
  function moveGallery(step) {
    travelled += step;
    gallery.children.forEach((m) => {
      const it = m.userData;
      if (it.z0 + travelled - it.cells * FRAME_GAP > camera.position.z + 1) {   // fully behind the camera
        it.z0 -= SLOTS * FRAME_GAP; hang(it, it.wall);                         // re-hang 16 frames further down, new height
      }
      placeItem(m);
    });
  }

  let W = 0, H = 0, phone = false, ratio = 0;
  function layout() {
    const w = canvas.clientWidth, h = canvas.clientHeight, q = sharpness(w, h);
    if (w === W && h === H && q === ratio) return;   // phones fire "resize" whenever the address bar moves
    W = w; H = h; ratio = q;
    phone = W < 760;
    renderer.setPixelRatio(ratio); renderer.setSize(W, H, false);
    camera.aspect = W / H; camera.updateProjectionMatrix();
    const vh = 2 * Math.tan(THREE.MathUtils.degToRad(15)) * 12, vw = vh * camera.aspect;   // at rest: 30° lens, 12 units away
    pieces.forEach((p, i) => {
      let sx = p.sx, sy = p.sy, size = p.size;
      if (phone) { sy = 0.32; size = 0.32; }   // on phones: higher and a little smaller, clear of the words
      p.mesh.visible = size > 0;
      p.mesh.position.set((sx - 0.5) * vw, (0.5 - sy) * vh, 0);
      p.mesh.scale.setScalar((size * vh) / 2);   // the shape is 2 units tall
    });
    // tunnel: a box shaped like the screen, so its walls frame the hero
    const hh = 3.4, hw = hh * Math.max(0.75, camera.aspect);
    tunnel.scale.set(hw, hh, 1);
    TW = hw; TH = hh; gallery.children.forEach(placeItem);
    const dpr = renderer.getPixelRatio();
    lineMat.resolution.set(W * dpr, H * dpr); lineMat.linewidth = 1 * dpr;
    streakMat.resolution.set(W * dpr, H * dpr); streakMat.linewidth = 1.6 * dpr;
    dotMat.size = 2.25;   // three.js scales it by the pixel ratio itself
    makeBehind();
  }
  layout();
  window.addEventListener('resize', layout);

  // ---------- water: the pointer drops ripples; the "a"s are seen through the rippling surface ----------
  // 1. The 3D scene is rendered into an off-screen image (sceneRT) instead of straight to the screen.
  // 2. A small height-field simulation (two textures, swapped every step) runs the wave equation:
  //    each point moves towards the average of its neighbours, with damping; the pointer pushes drops in.
  // 3. A final pass draws the scene image bent by the slope of the water (refraction), with a slight
  //    red/blue split, plus light and shade on the ripple rings so they also show on the empty background.
  // If the graphics card can't do float textures, it quietly falls back to the plain render.
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  const flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quadScene = new THREE.Scene(); quadScene.add(quad);
  let sceneRT = null, simA = null, simB = null, water = motionOn && !touch;
  const vert = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  const simMat = new THREE.ShaderMaterial({
    uniforms: { uPrev: { value: null }, uTexel: { value: new THREE.Vector2() }, uMouse: { value: new THREE.Vector2(-1, -1) }, uDrop: { value: 0 }, uAspect: { value: 1 } },
    vertexShader: vert,
    fragmentShader: `
      uniform sampler2D uPrev; uniform vec2 uTexel; uniform vec2 uMouse; uniform float uDrop; uniform float uAspect; varying vec2 vUv;
      void main() {
        vec4 s = texture2D(uPrev, vUv);
        float n = texture2D(uPrev, vUv + vec2(0.0, uTexel.y)).r + texture2D(uPrev, vUv - vec2(0.0, uTexel.y)).r
                + texture2D(uPrev, vUv + vec2(uTexel.x, 0.0)).r + texture2D(uPrev, vUv - vec2(uTexel.x, 0.0)).r;
        float next = (n * 0.5 - s.g) * 0.992;                       // wave step with damping
        float d = length((vUv - uMouse) * vec2(uAspect, 1.0));
        next += uDrop * smoothstep(0.03, 0.0, d);                   // the pointer's drop
        gl_FragColor = vec4(next, s.r, 0.0, 1.0);                   // r = now, g = previous
      }`
  });
  const compMat = new THREE.ShaderMaterial({
    transparent: true,
    uniforms: { uScene: { value: null }, uWater: { value: null }, uSimTexel: { value: new THREE.Vector2() }, uInk: { value: 0 } },
    vertexShader: vert,
    fragmentShader: `
      uniform sampler2D uScene; uniform sampler2D uWater; uniform vec2 uSimTexel; uniform float uInk; varying vec2 vUv;
      void main() {
        float l = texture2D(uWater, vUv - vec2(uSimTexel.x, 0.0)).r, r = texture2D(uWater, vUv + vec2(uSimTexel.x, 0.0)).r;
        float b = texture2D(uWater, vUv - vec2(0.0, uSimTexel.y)).r, t = texture2D(uWater, vUv + vec2(0.0, uSimTexel.y)).r;
        vec2 slope = vec2(r - l, t - b);
        vec2 off = slope * 0.05;                                    // refraction: the scene bends under the surface
        vec4 c = texture2D(uScene, vUv + off);
        c.r = texture2D(uScene, vUv + off * 1.12).r;                // a touch of red/blue split, like light through water
        c.b = texture2D(uScene, vUv + off * 0.88).b;
        float shade = clamp(dot(slope, vec2(-0.7, 0.7)) * 9.0, -1.0, 1.0);   // light on one side of each ring, shade on the other
        float ring = clamp(length(slope) * 10.0, 0.0, 1.0);
        vec3 tone = shade > 0.0 ? vec3(1.0) : vec3(uInk);
        float a = abs(shade) * ring * 0.05;
        c.rgb = mix(c.rgb, tone * max(c.a, a), a);                  // glints on the object and on the empty water
        c.a = max(c.a, a);
        gl_FragColor = c;
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  function makeTargets() {
    const dpr = renderer.getPixelRatio();
    if (sceneRT) { sceneRT.dispose(); simA.dispose(); simB.dispose(); }
    sceneRT = new THREE.WebGLRenderTarget(Math.round(W * dpr), Math.round(H * dpr), { type: THREE.HalfFloatType, samples: 4 });
    const sw = Math.max(64, Math.round(W / 4)), sh = Math.max(64, Math.round(H / 4));
    const opts = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false };
    simA = new THREE.WebGLRenderTarget(sw, sh, opts); simB = new THREE.WebGLRenderTarget(sw, sh, opts);
    simMat.uniforms.uTexel.value.set(1 / sw, 1 / sh);
    simMat.uniforms.uAspect.value = W / H;
    compMat.uniforms.uSimTexel.value.set(1 / sw, 1 / sh);
  }
  if (water) { try { makeTargets(); } catch (e) { water = false; } }
  window.addEventListener('resize', () => { if (water) makeTargets(); });

  // pointer: everything leans gently towards it, and over the hero it drops ripples (bigger when moving faster)
  const target = { x: 0, y: 0 }, lean = { x: 0, y: 0 };
  let drop = 0, lastX = null, lastY = null;
  window.addEventListener('pointermove', (e) => {
    target.x = (e.clientX / window.innerWidth - 0.5) * 2;
    target.y = (e.clientY / window.innerHeight - 0.5) * 2;
    const r = canvas.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) { lastX = null; return; }
    simMat.uniforms.uMouse.value.set((e.clientX - r.left) / r.width, 1 - (e.clientY - r.top) / r.height);
    if (lastX !== null) drop = Math.min(0.08, drop + Math.hypot(e.clientX - lastX, e.clientY - lastY) * 0.0012);
    lastX = e.clientX; lastY = e.clientY;
  }, { passive: true });

  function stepWater() {
    for (let i = 0; i < 2; i++) {
      quad.material = simMat;
      simMat.uniforms.uPrev.value = simA.texture;
      simMat.uniforms.uDrop.value = i === 0 ? drop : 0;
      renderer.setRenderTarget(simB);
      renderer.render(quadScene, flat);
      const tmp = simA; simA = simB; simB = tmp;
    }
    drop *= 0.6;
  }

  // scroll dive: over the first screen of scrolling the camera flies forward, past the "a" and in
  // down the tunnel, widening its lens as it goes, so you feel pulled into the screen
  let dive = 0, flow = 0, lastS = 0;
  const ease = (x) => x * x * (3 - 2 * x);
  function camDive() {
    const d = motionOn ? Math.min(1, Math.max(0, window.scrollY / (window.innerHeight * 0.85))) : 0;
    dive += (d - dive) * 0.12;
    const e = ease(dive);
    camera.position.set(0, 0, 12 - e * 18);
    camera.fov = 30 + e * 32;
    camera.updateProjectionMatrix();
    return e;
  }

  function render(t) {
    const s = t / 1000;
    lean.x += (target.x - lean.x) * 0.05; lean.y += (target.y - lean.y) * 0.05;
    const e = camDive();
    pieces.forEach((p) => {
      p.mesh.rotation.set(
        p.tilt[0] + Math.sin(s * 0.35 + p.phase) * 0.12 + lean.y * 0.25,
        p.tilt[1] + s * p.spin + lean.x * 0.35,
        p.tilt[2] + Math.cos(s * 0.28 + p.phase) * 0.06
      );
    });
    // the tunnel: streaks race away, frames flow towards you (faster while diving), and it leans with the pointer
    const dt = Math.min(0.05, Math.max(0, s - lastS)); lastS = s;
    const step = dt * (0.9 + e * 9);
    flow = (flow + step) % FRAME_GAP;
    frameGroup.position.z = flow;
    moveGallery(step);
    moveStreaks(dt * (1 + e * 2));
    tunnel.rotation.set(lean.y * 0.04, lean.x * 0.06, 0);
    gallery.rotation.copy(tunnel.rotation);
    renderBehind();
    if (!water) { renderer.setRenderTarget(null); renderer.render(scene, camera); return; }
    renderer.setClearColor(0x000000, 0);
    renderer.setRenderTarget(sceneRT); renderer.clear(); renderer.render(scene, camera);
    stepWater();
    quad.material = compMat;
    compMat.uniforms.uScene.value = sceneRT.texture;
    compMat.uniforms.uWater.value = simA.texture;
    compMat.uniforms.uInk.value = 0.0;   // dark hero: shade sides of the ripples go towards black
    renderer.setRenderTarget(null); renderer.clear(); renderer.render(quadScene, flat);
  }

  hero.classList.add('has-3d');
  render(0);
  if (!motionOn) return;
  // The hero is sticky for the whole page, so it never leaves the screen as far as the browser is concerned:
  // it sits under every later section. Render only while part of it can actually be seen, i.e. until the
  // intro that follows it has fully slid over it (and while the page tab is visible). Once covered it keeps
  // showing its last frame, which is what peeks out darkened around the later sections.
  const cover = hero.nextElementSibling;
  const visible = () => !document.hidden && (!cover || cover.getBoundingClientRect().top > 0);
  let running = false, raf = 0, checked = 0, late = 0, lastT = 0;
  // with smooth scrolling on, draw from its frame (after it has moved the page) so the 3D never lags a frame behind
  const draw = (t) => {
    if (!visible()) { running = false; lastT = 0; return; }
    // phones only: if more than half of the first 120 frames come late, draw a little less sharp from then on
    if (touch && checked < 120) {
      if (lastT) { checked++; if (t - lastT > 24) late++; }
      lastT = t;
      if (checked === 120 && late > 60) { maxRatio = 2; layout(); }
    }
    render(t); raf = requestAnimationFrame(loop);
  };
  const loop = (t) => {
    if (window.arquiLenis && !document.hidden) { window.arquiHeroTick = draw; return; }
    draw(t);
  };
  const wake = () => { if (!running && visible()) { running = true; raf = requestAnimationFrame(loop); } };
  window.addEventListener('scroll', wake, { passive: true });
  document.addEventListener('visibilitychange', wake);
  wake();
}

start().catch(fail);
