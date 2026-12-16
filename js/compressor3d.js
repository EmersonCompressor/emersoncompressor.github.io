import * as THREE from './three.module.min.js';
import { OrbitControls } from './OrbitControls.js';
import { RoomEnvironment } from './RoomEnvironment.js';
import { RoundedBoxGeometry } from './RoundedBoxGeometry.js';

const box = document.getElementById('v3d');
const fallback = box && box.querySelector('svg');
const test = document.createElement('canvas');
const ok = box && !!(test.getContext('webgl2') || test.getContext('webgl'));

if (ok) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const small = matchMedia('(max-width: 600px)').matches;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const stage = box.querySelector('.stage');
  stage.prepend(renderer.domElement);
  if (fallback) fallback.style.display = 'none';
  box.classList.add('on');

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(renderer), 0.04).texture;

  const camera = new THREE.PerspectiveCamera(33, 1, 0.1, 200);
  camera.position.set(7.5, 4.6, 10.5);

  const key = new THREE.DirectionalLight(0xffffff, 1.6);
  key.position.set(6, 10, 7); key.castShadow = true;
  key.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048);
  Object.assign(key.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 40 });
  key.shadow.bias = -0.0004; key.shadow.radius = 4;
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x8fd3ef, 0.9); rim.position.set(-7, 4, -6); scene.add(rim);
  scene.add(new THREE.HemisphereLight(0xdff1f7, 0x0b2733, 0.35));

  // ---------- materials ----------
  const paint = c => new THREE.MeshPhysicalMaterial({ color: c, metalness: 0.35, roughness: 0.5, clearcoat: 0.55, clearcoatRoughness: 0.35 });
  const metal = (c, r = 0.28) => new THREE.MeshStandardMaterial({ color: c, metalness: 1, roughness: r });
  const M = {
    body: paint(0x2f5f70), body2: paint(0x3a7287), cover: paint(0x4a8aa0), dark: paint(0x15323e),
    steel: metal(0xc9d3d8, 0.22), cast: metal(0x8e9aa1, 0.45), bolt: metal(0xd7dde0, 0.25),
    copper: metal(0xd9874a, 0.25), brass: metal(0xc9a24f, 0.3), wire: metal(0xb9652b, 0.35),
    lam: metal(0x6f7b82, 0.4), orange: new THREE.MeshPhysicalMaterial({ color: 0xd9772b, roughness: 0.45, clearcoat: 0.4 }),
    gasket: new THREE.MeshStandardMaterial({ color: 0x1b1f21, roughness: 0.9 }),
    rubber: new THREE.MeshStandardMaterial({ color: 0x111518, roughness: 0.8 }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0x9fe3f7, roughness: 0.03, metalness: 0, emissive: 0x1d6f88, emissiveIntensity: 0.35 }),
    plate: new THREE.MeshStandardMaterial({ color: 0xe6ecef, metalness: 0.7, roughness: 0.35 }),
    oil: new THREE.MeshStandardMaterial({ color: 0xd9a03a, roughness: 0.2, metalness: 0.1, emissive: 0x3a2400, emissiveIntensity: 0.3 }),
    mesh: new THREE.MeshStandardMaterial({ color: 0xc9d3d8, metalness: 0.8, roughness: 0.4, wireframe: true })
  };

  // ---------- geometry helpers ----------
  const mesh = (geo, m) => { const o = new THREE.Mesh(geo, m); o.castShadow = true; o.receiveShadow = true; return o; };
  const at = (o, x, y, z) => { o.position.set(x, y, z); return o; };
  const cyl = (r, h, m, seg = 48, r2 = r) => mesh(new THREE.CylinderGeometry(r, r2, h, seg), m);
  const cX = (r, h, m, seg, r2) => { const o = cyl(r, h, m, seg, r2); o.rotation.z = Math.PI / 2; return o; };
  const cZ = (r, h, m, seg, r2) => { const o = cyl(r, h, m, seg, r2); o.rotation.x = Math.PI / 2; return o; };
  const rbox = (w, h, d, m, rad = 0.06) => mesh(new RoundedBoxGeometry(w, h, d, 3, rad), m);
  const bx = (w, h, d, m) => mesh(new THREE.BoxGeometry(w, h, d), m);
  const torusX = (R, r, m) => { const o = mesh(new THREE.TorusGeometry(R, r, 16, 56), m); o.rotation.y = Math.PI / 2; return o; };
  const tube = (pts, r, m) => mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), false, 'catmullrom', 0.1), 64, r, 20, false), m);
  const hexY = (r, h, m) => cyl(r, h, m, 6);
  const hexX = (r, h, m) => cX(r, h, m, 6);
  const hexZ = (r, h, m) => cZ(r, h, m, 6);

  // ---------- model ----------
  const root = new THREE.Group(); scene.add(root);
  const parts = [];
  let cur = null;
  const part = (name, desc, off, anchor, build) => {
    const g = new THREE.Group(); root.add(g);
    cur = { name, desc, g, off: new THREE.Vector3(...off), anchor: new THREE.Vector3(...anchor), subs: [], meshes: [] };
    parts.push(cur); build(); cur = null;
  };
  const sub = (name, off, anchor, build) => {
    const g = new THREE.Group(); cur.g.add(g);
    build(g);
    cur.subs.push({ name, g, off: new THREE.Vector3(...off), anchor: new THREE.Vector3(...anchor) });
  };

  // base frame (fixed, not clickable)
  const base = new THREE.Group(); root.add(base);
  base.add(at(rbox(6.8, 0.16, 1.7, M.dark, 0.04), -0.5, -1.42, 0));
  for (const x of [-2.9, -0.8, 0.3, 2.0]) {
    base.add(at(rbox(0.5, 0.32, 2.1, M.cast, 0.05), x, -1.22, 0));
    for (const z of [-0.85, 0.85]) base.add(at(hexY(0.07, 0.1, M.bolt), x, -1.02, z));
  }
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ opacity: 0.35 }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -1.51; ground.receiveShadow = true; scene.add(ground);

  part('بدنه کارتر', 'بدنه اصلی کمپرسور که سیلندرها، روغن و مکانیزم لنگ داخل آن قرار دارند؛ معمولاً از چدن ریختگی ساخته می‌شود.', [0, 0, 0], [0.9, -0.3, 1.0], () => {
    sub('بدنه چدنی', [0, 0, 0], [0.9, 0.3, 0.95], g => {
      g.add(at(rbox(2.6, 2.1, 1.8, M.body2, 0.14), 0.9, 0, 0));
      g.add(at(rbox(2.75, 0.14, 1.95, M.body, 0.05), 0.9, -0.95, 0));
      for (const x of [0.1, 0.9, 1.7]) g.add(at(rbox(0.12, 1.6, 0.06, M.body, 0.02), x, 0, 0.93));
      g.add(at(hexZ(0.09, 0.12, M.brass), 0.3, -0.75, 0.95));
    });
    sub('گرمکن کارتر', [0, -0.9, 1.4], [0.9, -0.98, 0.95], g => {
      g.add(at(cX(0.06, 2.2, M.rubber, 16), 0.9, -0.82, 0.97));
      g.add(at(rbox(0.3, 0.18, 0.12, M.rubber, 0.03), -0.25, -0.82, 0.97));
    });
  });

  part('پوسته موتور', 'محفظه الکتروموتور که استاتور و روتور داخل آن قرار می‌گیرند؛ پره‌های بیرونی به خنک‌کاری موتور کمک می‌کنند.', [0, 0.3, -3.6], [-1.8, -1.05, 0], () => {
    sub('پوسته چدنی', [0, 0, 0], [-1.8, 1.25, 0], g => {
      g.add(at(cX(1.08, 2.8, M.body, 64), -1.8, 0, 0));
      for (let i = 0; i < 13; i++) g.add(at(cX(1.2, 0.07, M.body, 64), -3.05 + i * 0.2, 0, 0));
      g.add(at(cX(1.18, 0.16, M.body2, 64), -0.42, 0, 0));
      for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; g.add(at(hexX(0.06, 0.12, M.bolt), -0.32, Math.sin(a) * 1.05, Math.cos(a) * 1.05)); }
    });
    sub('پلاک مشخصات', [0, 0, 1.0], [-1.8, -0.35, 1.25], g => {
      g.add(at(bx(0.9, 0.42, 0.02, M.plate), -1.8, -0.35, 1.215));
      for (let i = 0; i < 4; i++) g.add(at(bx(0.7 - (i % 2) * 0.2, 0.03, 0.025, M.dark), -1.8, -0.22 - i * 0.08, 1.23));
    });
  });

  part('درپوش و ساکشن', 'درپوش انتهای موتور که شیر سرویس ساکشن روی آن نصب است؛ گاز برگشتی از اواپراتور از این مسیر وارد کمپرسور می‌شود.', [-2.7, 0.4, -0.8], [-3.4, -0.9, 0], () => {
    sub('درپوش موتور', [0, 0, 0], [-3.35, -0.9, 0], g => {
      g.add(at(cX(1.16, 0.18, M.body2, 64), -3.3, 0, 0));
      g.add(at(cX(0.8, 0.1, M.body, 64), -3.43, 0, 0));
      for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; g.add(at(hexX(0.06, 0.1, M.bolt), -3.42, Math.sin(a) * 1.0, Math.cos(a) * 1.0)); }
    });
    sub('شیر سرویس ساکشن', [-0.6, 0.6, 0], [-3.65, 1.4, 0], g => {
      g.add(at(cX(0.24, 0.2, M.cast, 32), -3.5, 0.55, 0));
      g.add(at(rbox(0.36, 0.5, 0.36, M.brass, 0.05), -3.7, 0.65, 0));
      g.add(at(hexZ(0.1, 0.12, M.brass), -3.7, 0.75, 0.24));
      g.add(tube([[-3.7, 0.9, 0], [-3.7, 1.6, 0], [-3.9, 2.0, 0], [-4.3, 2.1, 0]], 0.12, M.copper));
    });
    sub('فیلتر ساکشن (توری)', [-1.1, -0.2, 0.8], [-3.25, 0.2, 0.3], g => {
      const s = mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.5, 24, 1, true), M.mesh);
      s.rotation.z = Math.PI / 2; g.add(at(s, -3.15, 0.55, 0));
    });
  });

  part('استاتور (سیم‌پیچ)', 'بخش ثابت الکتروموتور شامل هسته ورقه‌ای و سیم‌پیچ مسی؛ در سوختن موتور، بیشترین آسیب به این بخش وارد می‌شود.', [0.2, -0.35, 3.0], [-1.8, 1.05, 0.3], () => {
    sub('هسته ورقه‌ای', [0, 0, 0], [-1.8, 1.0, 0], g => {
      for (let i = 0; i < 18; i++) g.add(at(cX(0.97, 0.09, i % 2 ? M.lam : M.cast, 48), -2.68 + i * 0.104, 0, 0));
    });
    sub('سیم‌پیچ مسی', [0, 0, 1.1], [-0.6, 0.7, 0], g => {
      for (const x of [-2.86, -0.74]) { g.add(at(torusX(0.74, 0.19, M.wire), x, 0, 0)); g.add(at(torusX(0.74, 0.12, M.copper), x + (x < -2 ? -0.1 : 0.1), 0, 0)); }
    });
    sub('سرسیم‌ها', [0, 0.9, 1.4], [-0.6, 1.0, 0.3], g => {
      for (const [dz, c] of [[-0.15, M.orange], [0, M.wire], [0.15, M.dark]]) g.add(tube([[-0.7, 0.6, dz], [-0.6, 0.95, dz], [-1.2, 1.15, dz]], 0.035, c));
    });
  });

  part('روتور', 'بخش گردان الکتروموتور که روی میل‌لنگ سوار است و نیروی چرخشی موتور را به آن منتقل می‌کند.', [0, -2.4, 1.6], [-1.8, 0.6, 0], () => {
    sub('هسته روتور', [0, 0, 0], [-1.8, 0.6, 0], g => {
      g.add(at(cX(0.55, 1.8, M.lam, 48), -1.8, 0, 0));
      for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; g.add(at(bx(1.8, 0.04, 0.05, M.cast), -1.8, Math.sin(a) * 0.55, Math.cos(a) * 0.55)); }
    });
    sub('حلقه‌های انتهایی', [0, 0, 0.9], [-1.8, -0.55, 0.3], g => {
      for (const x of [-2.75, -0.85]) g.add(at(torusX(0.42, 0.08, M.cast), x, 0, 0));
    });
  });

  part('میل‌لنگ', 'حرکت دورانی موتور را به حرکت رفت‌وبرگشتی پیستون‌ها تبدیل می‌کند و روی یاتاقان‌ها داخل کارتر می‌چرخد.', [0, -3.6, 0], [2.0, -0.2, 0], () => {
    sub('محور اصلی', [0, 0, 0], [1.9, 0.0, 0], g => {
      g.add(at(cX(0.14, 5.0, M.steel, 32), -0.7, 0, 0));
      for (const x of [0.35, 1.45]) {
        for (const d of [-0.17, 0.17]) g.add(at(rbox(0.12, 0.62, 0.42, M.steel, 0.04), x + d, 0.12, 0));
        g.add(at(cX(0.12, 0.24, M.steel, 32), x, 0.3, 0));
      }
    });
    sub('وزنه تعادل', [0, -0.7, 0], [0.9, -0.9, 0], g => {
      for (const x of [0.35, 1.45]) g.add(at(rbox(0.36, 0.34, 0.5, M.cast, 0.06), x, -0.25, 0));
    });
    sub('بوش یاتاقان', [0, 0, 0.9], [0.9, 0.2, 0.4], g => {
      for (const x of [-0.2, 2.1]) g.add(at(cX(0.2, 0.22, M.brass, 32), x, 0, 0));
    });
  });

  part('پیستون و شاتون', 'قطعات متحرک داخل سیلندر که گاز را فشرده می‌کنند؛ سایش رینگ و شاتون از علت‌های رایج افت راندمان است.', [0, 1.8, 2.3], [0.9, 1.05, 0], () => {
    sub('پیستون', [0, 0.7, 0], [0.9, 1.25, 0], g => {
      for (const x of [0.35, 1.45]) g.add(at(cyl(0.34, 0.44, M.steel, 40), x, 0.78, 0));
    });
    sub('رینگ‌ها', [0, 1.25, 0.6], [0.9, 1.35, 0.4], g => {
      for (const x of [0.35, 1.45]) for (const y of [0.92, 0.84, 0.76]) { const t = mesh(new THREE.TorusGeometry(0.345, 0.018, 8, 48), M.dark); t.rotation.x = Math.PI / 2; g.add(at(t, x, y, 0)); }
    });
    sub('گژن‌پین', [0, 0.3, 0.9], [0.9, 0.7, 0.5], g => {
      for (const x of [0.35, 1.45]) g.add(at(cZ(0.07, 0.62, M.steel, 20), x, 0.68, 0));
    });
    sub('شاتون', [0, 0, 0], [0.9, 0.3, 0], g => {
      for (const x of [0.35, 1.45]) {
        g.add(at(rbox(0.11, 0.62, 0.16, M.steel, 0.03), x, 0.4, 0));
        g.add(at(cZ(0.16, 0.18, M.steel, 28), x, 0.1, 0));
      }
    });
  });

  part('والوپلیت', 'صفحه سوپاپ بین سیلندر و سرسیلندر که سوپاپ‌های مکش و رانش روی آن قرار دارند.', [0, 1.8, -1.6], [0.9, 1.15, -0.5], () => {
    sub('صفحه سوپاپ', [0, 0, 0], [0.9, 1.15, -0.5], g => {
      for (const x of [0.35, 1.45]) {
        g.add(at(rbox(0.98, 0.08, 1.05, M.steel, 0.02), x, 1.09, 0));
        for (const [dx, dz] of [[-0.18, -0.2], [0.18, -0.2], [-0.18, 0.2], [0.18, 0.2]]) g.add(at(cyl(0.07, 0.085, M.dark, 20), x + dx, 1.095, dz));
      }
    });
    sub('سوپاپ مکش', [0, -0.55, 0.3], [0.9, 0.85, 0], g => {
      for (const x of [0.35, 1.45]) g.add(at(bx(0.7, 0.015, 0.12, M.bolt), x, 1.03, -0.2));
    });
    sub('سوپاپ رانش', [0, 0.6, 0.3], [0.9, 1.5, 0], g => {
      for (const x of [0.35, 1.45]) g.add(at(bx(0.7, 0.015, 0.12, M.bolt), x, 1.14, 0.2));
    });
    sub('واشر', [0, 0.3, -0.5], [0.9, 1.3, -0.6], g => {
      for (const x of [0.35, 1.45]) g.add(at(bx(0.98, 0.02, 1.05, M.gasket), x, 1.14, 0));
    });
  });

  part('سرسیلندر و دیسشارژ', 'درپوش بالای سیلندرها که گاز فشرده از آن به خط دیسشارژ هدایت می‌شود.', [0, 2.9, 0.4], [0.9, 1.85, 0], () => {
    sub('سرسیلندر', [0, 0, 0], [0.4, 1.7, 0], g => {
      for (const x of [0.35, 1.45]) {
        g.add(at(rbox(0.98, 0.34, 1.05, M.cover, 0.05), x, 1.3, 0));
        for (let i = 0; i < 4; i++) g.add(at(rbox(0.08, 0.16, 0.95, M.cover, 0.02), x - 0.3 + i * 0.2, 1.54, 0));
      }
    });
    sub('پیچ‌های سرسیلندر', [0, 0.8, 0], [0.9, 2.1, 0.45], g => {
      for (const x of [0.35, 1.45]) for (const [dx, dz] of [[-0.4, -0.43], [0.4, -0.43], [-0.4, 0.43], [0.4, 0.43], [0, -0.43], [0, 0.43]]) {
        g.add(at(hexY(0.06, 0.08, M.bolt), x + dx, 1.51, dz)); g.add(at(cyl(0.025, 0.4, M.bolt, 10), x + dx, 1.32, dz));
      }
    });
    sub('واشر سرسیلندر', [0, -0.45, 0.6], [0.9, 1.0, 0.6], g => {
      for (const x of [0.35, 1.45]) g.add(at(bx(0.98, 0.02, 1.05, M.gasket), x, 1.13, 0));
    });
    sub('شیر سرویس دیسشارژ', [0.9, 0.6, 0], [2.5, 2.4, 0], g => {
      g.add(at(rbox(0.36, 0.5, 0.36, M.brass, 0.05), 1.45, 1.75, 0));
      g.add(at(hexZ(0.1, 0.12, M.brass), 1.45, 1.85, 0.24));
      g.add(tube([[1.45, 2.0, 0], [1.45, 2.4, 0], [1.8, 2.6, 0], [3.0, 2.6, 0]], 0.1, M.copper));
    });
  });

  part('ترمینال باکس', 'محل اتصال برق سه‌فاز به سیم‌پیچ موتور؛ ترمینال‌ها و گلند کابل داخل آن قرار دارند.', [0, 2.2, -1.5], [-1.8, 1.75, 0], () => {
    sub('بدنه ترمینال باکس', [0, 0, 0], [-1.8, 1.25, 0.5], g => g.add(at(rbox(1.15, 0.35, 0.8, M.orange, 0.05), -1.8, 1.2, 0)));
    sub('درپوش', [0, 0.8, 0], [-1.8, 1.9, 0], g => {
      g.add(at(rbox(1.2, 0.1, 0.85, M.orange, 0.04), -1.8, 1.42, 0));
      for (const [dx, dz] of [[-0.5, -0.34], [0.5, -0.34], [-0.5, 0.34], [0.5, 0.34]]) g.add(at(cyl(0.04, 0.04, M.bolt, 12), -1.8 + dx, 1.48, dz));
    });
    sub('ترمینال‌ها', [0, 0.4, 0.7], [-1.8, 1.5, 0.6], g => {
      for (const x of [-2.1, -1.8, -1.5]) { g.add(at(cyl(0.08, 0.1, M.rubber, 16), x, 1.36, 0)); g.add(at(cyl(0.035, 0.18, M.brass, 12), x, 1.45, 0)); g.add(at(hexY(0.06, 0.04, M.brass), x, 1.5, 0)); }
    });
    sub('گلند کابل', [-0.8, 0, 0.6], [-2.6, 1.2, 0.4], g => g.add(at(hexX(0.13, 0.22, M.rubber), -2.45, 1.2, 0)));
  });

  part('سایت گلاس', 'پنجره دید سطح روغن کارتر؛ سطح و رنگ روغن از همین‌جا کنترل می‌شود.', [0, -0.4, 2.0], [1.5, -0.4, 1.05], () => {
    sub('شیشه', [0, 0, 0.6], [1.5, -0.4, 1.1], g => {
      g.add(at(cZ(0.19, 0.06, M.glass, 32), 1.5, -0.4, 1.0));
      g.add(at(bx(0.3, 0.12, 0.02, M.oil), 1.5, -0.5, 0.97));
    });
    sub('رینگ نگه‌دارنده', [0, 0, 0], [1.5, -0.12, 1.0], g => {
      g.add(at(mesh(new THREE.TorusGeometry(0.23, 0.05, 12, 40), M.steel), 1.5, -0.4, 0.98));
      for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2 + 0.78; g.add(at(hexZ(0.04, 0.05, M.bolt), 1.5 + Math.cos(a) * 0.3, -0.4 + Math.sin(a) * 0.3, 0.96)); }
    });
  });

  part('پمپ روغن', 'روغن را از کارتر به یاتاقان‌ها و قطعات متحرک می‌رساند.', [2.0, 0, 0], [2.55, 0.4, 0], () => {
    sub('درپوش پمپ', [0, 0, 0], [2.5, 0.5, 0], g => {
      g.add(at(cX(0.52, 0.2, M.cover, 48), 2.3, -0.1, 0));
      for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; g.add(at(hexX(0.05, 0.08, M.bolt), 2.43, -0.1 + Math.sin(a) * 0.4, Math.cos(a) * 0.4)); }
      g.add(at(hexX(0.08, 0.1, M.brass), 2.45, 0.25, 0));
    });
    sub('چرخ‌دنده‌ها', [0.8, 0, 0], [2.9, 0.1, 0], g => {
      for (const [y, r] of [[-0.05, 0.22], [-0.25, 0.14]]) g.add(at(cX(r, 0.1, M.steel, 14), 2.2, y, 0));
    });
  });

  // per-part material clones (fading, hover) + picking
  const pickables = [];
  parts.forEach((p, i) => p.g.traverse(o => {
    if (o.isMesh) {
      o.material = o.material.clone(); o.material.transparent = true;
      if (!o.material.emissive) o.material.emissive = new THREE.Color(0);
      o.userData.e0 = o.material.emissive.getHex(); o.userData.part = i;
      p.meshes.push(o); pickables.push(o);
    }
  }));
  parts.forEach(p => p.subs.forEach(s => s.home = s.g.position.clone()));
  const baseMeshes = [];
  base.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.transparent = true; baseMeshes.push(o); } });

  // ---------- labels ----------
  const layer = box.querySelector('.labels');
  const mk = (txt, cls) => { const s = document.createElement('button'); s.type = 'button'; s.className = cls; s.textContent = txt; s.tabIndex = -1; layer.appendChild(s); return s; };
  parts.forEach((p, i) => { p.el = mk(p.name, 'pl'); p.el.addEventListener('click', e => { e.stopPropagation(); focusOn(i); }); p.subs.forEach(s => s.el = mk(s.name, 'sl')); });
  const info = box.querySelector('.pinfo');
  const infoT = info.querySelector('h4'), infoP = info.querySelector('p'), back = info.querySelector('.back');

  // ---------- controls / state ----------
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableZoom = false; controls.enablePan = false; controls.enableDamping = true;
  controls.minPolarAngle = 0.3; controls.maxPolarAngle = 1.7;
  controls.autoRotate = !reduce; controls.autoRotateSpeed = 0.55;
  controls.target.set(0, 0.3, 0);

  let open = 0, t = 0, focus = -1, f = 0;
  const btn = box.querySelector('.ctl button'), hint = box.querySelector('.ctl span');
  function setOpen(v) {
    open = v; if (!v) focusOn(-1);
    btn.textContent = v ? 'بستن کمپرسور' : 'باز کردن کمپرسور';
    hint.textContent = v ? 'روی هر قطعه بزنید تا جزئیاتش باز شود' : 'برای چرخاندن بکشید';
    box.classList.toggle('open', !!v);
    if (reduce) t = v;
  }
  function focusOn(i) {
    focus = i; if (i >= 0 && !open) setOpen(1);
    box.classList.toggle('focus', i >= 0);
    controls.autoRotate = !reduce && i < 0;
    if (i >= 0) { infoT.textContent = parts[i].name; infoP.textContent = parts[i].desc; }
    if (reduce) f = i >= 0 ? 1 : 0;
  }
  btn.addEventListener('click', () => setOpen(open ? 0 : 1));
  back.addEventListener('click', () => focusOn(-1));

  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const pick = e => {
    const r = renderer.domElement.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects(pickables, false).find(h => h.object.material.opacity > 0.5);
    return hit ? hit.object.userData.part : -1;
  };
  let down = null, hover = -1;
  renderer.domElement.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; });
  renderer.domElement.addEventListener('pointerup', e => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) { down = null; return; }
    down = null;
    if (!open) return setOpen(1);
    const i = pick(e);
    if (i >= 0 && i !== focus) focusOn(i); else if (i < 0 && focus >= 0) focusOn(-1);
  });
  renderer.domElement.addEventListener('pointermove', e => {
    if (!open || e.pointerType === 'touch') return;
    const i = focus < 0 ? pick(e) : -1;
    if (i !== hover) { hover = i; renderer.domElement.style.cursor = i >= 0 ? 'pointer' : ''; }
  });

  const size = () => { const w = stage.clientWidth, h = stage.clientHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); };
  const ro = new ResizeObserver(size); ro.observe(stage); size();

  // ---------- loop ----------
  const ease = x => x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2;
  const step = (a, b, s) => a + Math.sign(b - a) * Math.min(Math.abs(b - a), s);
  const v = new THREE.Vector3(), wantT = new THREE.Vector3(), tmp = new THREE.Vector3();
  const place = (el, p, vis) => {
    v.copy(p).project(camera);
    const w = stage.clientWidth, h = stage.clientHeight;
    el.style.transform = `translate(-50%,-50%) translate(${(v.x * 0.5 + 0.5) * w}px,${(-v.y * 0.5 + 0.5) * h}px)`;
    el.style.opacity = v.z < 1 ? vis : 0;
    el.style.pointerEvents = vis > 0.6 ? 'auto' : 'none';
  };
  let dist = 12.5;
  const tick = () => {
    t = step(t, open, 0.016);
    f = step(f, focus >= 0 ? 1 : 0, 0.03);
    const e = ease(t), ef = ease(f);
    parts.forEach((p, i) => {
      p.g.position.copy(p.off).multiplyScalar(e);
      const isF = i === focus;
      p.subs.forEach(s => s.g.position.copy(s.home).addScaledVector(s.off, isF ? ef : 0));
      const op = focus < 0 ? 1 : isF ? 1 : 1 - 0.9 * ef;
      const glow = hover === i && open && focus < 0;
      for (const m of p.meshes) {
        m.material.opacity = op; m.material.depthWrite = op > 0.5;
        m.material.emissive.setHex(glow ? 0x4a2408 : m.userData.e0);
        m.castShadow = op > 0.5;
      }
    });
    for (const m of baseMeshes) { m.material.opacity = 1 - 0.9 * ef; m.material.depthWrite = ef < 0.5; }
    ground.material.opacity = 0.35 * (1 - ef);
    const k = Math.max(1, 1.3 / camera.aspect);
    if (focus >= 0) {
      const p = parts[focus];
      wantT.copy(p.anchor).add(p.off); wantT.y -= 0.9;
      controls.target.lerp(wantT, 0.08);
      dist += ((9 * k) - dist) * 0.06;
    } else {
      wantT.set(0, 0.3 + e * 0.9, 0);
      controls.target.lerp(wantT, 0.08);
      dist += (((12.5 + e * 6) * k) - dist) * 0.06;
    }
    tmp.copy(camera.position).sub(controls.target).normalize();
    camera.position.copy(controls.target).addScaledVector(tmp, dist);
    controls.update();
    renderer.render(scene, camera);
    parts.forEach((p, i) => {
      v.copy(p.anchor).add(p.g.position); const pv = v.clone();
      place(p.el, pv, focus < 0 ? Math.max(0, (e - 0.6) / 0.4) : 0);
      p.subs.forEach(s => { place(s.el, s.anchor.clone().add(s.g.position).sub(s.home).add(p.g.position), i === focus ? Math.max(0, (ef - 0.5) / 0.5) : 0); });
    });
    requestAnimationFrame(tick);
  };
  tick();
}
