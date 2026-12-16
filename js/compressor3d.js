import * as THREE from './three.module.min.js';
import { OrbitControls } from './OrbitControls.js';

const box = document.getElementById('v3d');
const fallback = box && box.querySelector('svg');
const test = document.createElement('canvas');
const ok = box && !!(test.getContext('webgl2') || test.getContext('webgl'));

if (ok) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const stage = box.querySelector('.stage');
  stage.prepend(renderer.domElement);
  if (fallback) fallback.style.display = 'none';
  box.classList.add('on');

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
  camera.position.set(6.5, 4.2, 9.5);

  scene.add(new THREE.HemisphereLight(0xdff1f7, 0x0b2733, 1.6));
  const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(5, 8, 6); scene.add(key);
  const rim = new THREE.DirectionalLight(0x8fd3ef, 1.2); rim.position.set(-6, 3, -5); scene.add(rim);

  const M = (c, m = 0.55, r = 0.42) => new THREE.MeshStandardMaterial({ color: c, metalness: m, roughness: r });
  const mat = {
    body: M(0x2d6377), body2: M(0x3f7f95), head: M(0x5a9ab0), dark: M(0x123544, 0.4, 0.6),
    copper: M(0xd9772b, 0.8, 0.3), steel: M(0xb8c7cd, 0.85, 0.25), orange: M(0xd9772b, 0.2, 0.55),
    glass: new THREE.MeshStandardMaterial({ color: 0x8fd3ef, metalness: 0.1, roughness: 0.05, emissive: 0x1d5f78, emissiveIntensity: 0.4 }),
    winding: M(0xc8692a, 0.7, 0.35)
  };
  const cylX = (r, len, m, seg = 40) => { const g = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, seg), m); g.rotation.z = Math.PI / 2; return g; };
  const cylY = (r, len, m, seg = 32) => new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, seg), m);
  const cylZ = (r, len, m, seg = 32) => { const g = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, seg), m); g.rotation.x = Math.PI / 2; return g; };
  const boxM = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const at = (m, x, y, z) => { m.position.set(x, y, z); return m; };
  const tube = (pts, r, m) => new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), 40, r, 16, false), m);

  const root = new THREE.Group(); root.position.set(0.3, -0.2, 0); scene.add(root);
  const parts = [];
  const part = (name, build, off, anchor) => {
    const g = new THREE.Group(); build(g); root.add(g);
    parts.push({ g, off: new THREE.Vector3(...off), anchor: new THREE.Vector3(...anchor), name });
    return g;
  };

  // base (fixed)
  const base = new THREE.Group();
  base.add(at(boxM(6.6, 0.18, 1.5, mat.dark), -0.5, -1.35, 0));
  for (const x of [-2.9, -0.7, 0.4, 2.0]) base.add(at(boxM(0.35, 0.25, 1.9, mat.dark), x, -1.2, 0));
  root.add(base);

  // crankcase (fixed reference)
  part('بدنه کارتر', g => {
    g.add(at(boxM(2.6, 2.1, 1.8, mat.body2), 0.9, 0, 0));
    g.add(at(boxM(2.7, 0.12, 1.9, mat.dark), 0.9, -0.55, 0));
  }, [0, 0, 0], [0.9, -0.2, 0.95]);

  // motor housing with fins
  part('پوسته موتور', g => {
    g.add(at(cylX(1.1, 2.8, mat.body), -1.8, 0, 0));
    for (let i = 0; i < 7; i++) g.add(at(cylX(1.17, 0.09, mat.dark), -3.0 + i * 0.4, 0, 0));
  }, [0, 0.3, -3.6], [-1.8, -1.0, 0]);

  // end cover + suction
  part('درپوش و ساکشن', g => {
    g.add(at(cylX(1.15, 0.16, mat.body2), -3.28, 0, 0));
    g.add(at(boxM(0.3, 0.35, 0.35, mat.head), -3.55, 0.55, 0));
    g.add(tube([[-3.55, 0.7, 0], [-3.55, 1.5, 0], [-3.75, 2.0, 0]], 0.11, mat.copper));
  }, [-1.9, 0, 0], [-3.6, 1.9, 0]);

  // stator
  part('استاتور (سیم‌پیچ)', g => {
    g.add(at(cylX(0.98, 2.1, mat.dark), -1.8, 0, 0));
    for (const x of [-2.92, -0.68]) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.17, 12, 40), mat.winding); t.rotation.y = Math.PI / 2; t.position.set(x, 0, 0); g.add(t); }
  }, [0, -0.2, 2.6], [-1.8, 0.95, 0.4]);

  // rotor
  part('روتور', g => {
    g.add(at(cylX(0.55, 1.9, mat.steel), -1.8, 0, 0));
    for (let i = 0; i < 6; i++) g.add(at(cylX(0.57, 0.05, mat.dark), -2.6 + i * 0.32, 0, 0));
  }, [0, -2.3, 1.2], [-1.8, 0.55, 0]);

  // crankshaft
  part('میل‌لنگ', g => {
    g.add(at(cylX(0.13, 5.2, mat.steel), -0.6, 0, 0));
    for (const x of [0.35, 1.45]) {
      g.add(at(boxM(0.12, 0.5, 0.35, mat.steel), x - 0.15, 0.15, 0));
      g.add(at(boxM(0.12, 0.5, 0.35, mat.steel), x + 0.15, 0.15, 0));
      g.add(at(cylX(0.1, 0.3, mat.steel), x, 0.32, 0));
    }
  }, [0, -3.4, 0], [1.8, 0.1, 0]);

  // pistons + connecting rods
  part('پیستون و شاتون', g => {
    for (const x of [0.35, 1.45]) {
      g.add(at(cylY(0.34, 0.42, mat.steel), x, 0.75, 0));
      for (const y of [0.85, 0.7]) g.add(at(cylY(0.345, 0.03, mat.dark), x, y, 0));
      g.add(at(boxM(0.12, 0.6, 0.12, mat.steel), x, 0.3, 0));
    }
  }, [0, 1.7, 2.1], [0.9, 1.0, 0]);

  // valve plates
  part('والوپلیت', g => {
    for (const x of [0.35, 1.45]) g.add(at(boxM(0.98, 0.07, 1.05, mat.steel), x, 1.09, 0));
  }, [0, 1.7, -1.5], [0.9, 1.13, -0.5]);

  // cylinder heads + discharge
  part('سرسیلندر و دیسشارژ', g => {
    for (const x of [0.35, 1.45]) {
      g.add(at(boxM(0.98, 0.4, 1.05, mat.head), x, 1.33, 0));
      for (const y of [1.26, 1.4]) g.add(at(boxM(1.0, 0.04, 1.07, mat.dark), x, y, 0));
      for (const [dx, dz] of [[-0.38, -0.42], [0.38, -0.42], [-0.38, 0.42], [0.38, 0.42]]) g.add(at(cylY(0.05, 0.08, mat.steel, 12), x + dx, 1.56, dz));
    }
    g.add(at(boxM(0.3, 0.3, 0.3, mat.head), 1.45, 1.68, 0));
    g.add(tube([[1.45, 1.8, 0], [1.45, 2.3, 0], [2.3, 2.45, 0], [2.9, 2.45, 0]], 0.09, mat.copper));
  }, [0, 2.7, 0.3], [0.9, 1.75, 0]);

  // terminal box
  part('ترمینال باکس', g => {
    g.add(at(boxM(1.1, 0.45, 0.75, mat.orange), -1.8, 1.25, 0));
    for (const x of [-2.1, -1.8, -1.5]) g.add(at(cylY(0.07, 0.12, mat.steel, 12), x, 1.52, 0));
  }, [0, 2.1, -1.4], [-1.8, 1.6, 0]);

  // sight glass
  part('سایت گلاس', g => {
    g.add(at(cylZ(0.27, 0.1, mat.dark), 1.5, -0.35, 0.92));
    g.add(at(cylZ(0.19, 0.12, mat.glass), 1.5, -0.35, 0.95));
  }, [0, -0.4, 1.9], [1.5, -0.35, 1.0]);

  // oil pump cover
  part('پمپ روغن', g => {
    g.add(at(cylX(0.5, 0.22, mat.head), 2.3, -0.1, 0));
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; g.add(at(cylX(0.05, 0.08, mat.steel, 10), 2.43, -0.1 + Math.sin(a) * 0.38, Math.cos(a) * 0.38)); }
  }, [1.9, 0, 0], [2.45, 0.35, 0]);

  // labels
  const layer = box.querySelector('.labels');
  for (const p of parts) { const s = document.createElement('span'); s.textContent = p.name; layer.appendChild(s); p.el = s; }

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableZoom = false; controls.enablePan = false; controls.enableDamping = true;
  controls.target.set(0, 0.4, 0); controls.minPolarAngle = 0.35; controls.maxPolarAngle = 1.75;
  controls.autoRotate = !reduce; controls.autoRotateSpeed = 0.6;

  let target = 0, t = 0;
  const btn = box.querySelector('button');
  const setState = v => { target = v; btn.textContent = v ? 'بستن کمپرسور' : 'باز کردن کمپرسور'; box.classList.toggle('open', !!v); if (reduce) t = v; };
  btn.addEventListener('click', () => setState(target ? 0 : 1));
  let down = null;
  renderer.domElement.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; });
  renderer.domElement.addEventListener('pointerup', e => { if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 6) setState(target ? 0 : 1); down = null; });

  const size = () => { const w = stage.clientWidth, h = stage.clientHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); };
  const ro = new ResizeObserver(size); ro.observe(stage); size();

  const ease = x => x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2;
  const v = new THREE.Vector3();
  const tick = () => {
    t += Math.sign(target - t) * Math.min(Math.abs(target - t), 0.018);
    const e = ease(t);
    for (const p of parts) p.g.position.copy(p.off).multiplyScalar(e);
    const dist = (11.5 + e * 6) * Math.max(1, 1.3 / camera.aspect);
    controls.target.y = 0.4 + e * 0.9;
    const dir = camera.position.clone().sub(controls.target).normalize();
    camera.position.copy(controls.target).addScaledVector(dir, dist);
    controls.update();
    renderer.render(scene, camera);
    const w = stage.clientWidth, h = stage.clientHeight;
    for (const p of parts) {
      v.copy(p.anchor).add(p.g.position).add(root.position).project(camera);
      p.el.style.transform = `translate(-50%,-50%) translate(${(v.x * 0.5 + 0.5) * w}px,${(-v.y * 0.5 + 0.5) * h}px)`;
      p.el.style.opacity = v.z < 1 ? Math.max(0, (e - 0.6) / 0.4) : 0;
    }
    requestAnimationFrame(tick);
  };
  tick();
}
