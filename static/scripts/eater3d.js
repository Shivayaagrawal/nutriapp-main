import * as THREE from "three";

function hashHue(str) {
  let h = 0;
  const s = String(str || "x");
  for (let i = 0; i < s.length; i += 1) {
    h = s.charCodeAt(i) + ((h << 5) - h);
  }
  return Math.abs(h % 360) / 360;
}

const FOOD_CANVAS = 400;
/** World size of dish emoji sprites — large & readable, still fits the gobble arc. */
const FOOD_BASE_SCALE = 0.78;
const FOOD_SCALE_JITTER = 0.06;
/** Scale at mouth (relative) — small enough to feel “eaten” without vanishing too early. */
const FOOD_SWALLOW_END = 0.22;
/** Don’t shrink until this much of the flight is done (keeps dishes big mid-air). */
const FOOD_SHRINK_START_U = 0.58;

const FOOD_EMOJI_FALLBACK = ["🍛", "🥘", "🫓", "🍚", "🥗", "🍗", "🥚", "🧆", "🍲", "🥙", "🍕", "🌮", "🍱"];

function emojiForDish(label) {
  const s = String(label || "").toLowerCase();
  if (/(biryani|pulao)/.test(s)) return "🍛";
  if (/dosa/.test(s)) return "🫓";
  if (/(idli|vada|sambar)/.test(s)) return "🍚";
  if (/(chole|bhature|choole)/.test(s)) return "🥘";
  if (/paneer/.test(s)) return "🧈";
  if (/(dal\b|sambar|rasam|kadhi)/.test(s)) return "🥣";
  if (/(roti|naan|paratha|kulcha|phulka)/.test(s)) return "🫓";
  if (/egg/.test(s)) return "🍳";
  if (/(chicken|mutton|lamb|beef|meat|keema|grill)/.test(s)) return "🍗";
  if (/(fish|pomfret)/.test(s)) return "🐟";
  if (/(prawn|shrimp)/.test(s)) return "🦐";
  if (/(chai|tea)/.test(s)) return "🍵";
  if (/(lassi|shake|juice|soda)/.test(s)) return "🥤";
  if (/(thali|combo|meal)/.test(s)) return "🍱";
  const i = Math.abs((hashHue(s) * 9999) | 0) % FOOD_EMOJI_FALLBACK.length;
  return FOOD_EMOJI_FALLBACK[i];
}

function createEmojiSprite(emoji, worldScale) {
  const size = FOOD_CANVAS;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return null;
  }
  ctx.clearRect(0, 0, size, size);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const fontPx = Math.floor(size * 0.62);
  ctx.font = `${fontPx}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
  ctx.fillText(emoji, size / 2, size / 2 + 8);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    sizeAttenuation: true,
  });
  const sprite = new THREE.Sprite(mat);
  const sc = worldScale;
  sprite.scale.set(sc, sc, 1);

  return {
    sprite,
    dispose() {
      mat.dispose();
      tex.dispose();
    },
  };
}

function easeOutCubic(t) {
  return 1 - (1 - t) ** 3;
}

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
}

function readPayload() {
  try {
    const el = document.getElementById("eater-items");
    if (!el || !el.textContent) return [];
    const raw = JSON.parse(el.textContent.trim());
    return Array.isArray(raw) ? raw.slice(0, 40) : [];
  } catch {
    return [];
  }
}

function createEater(canvas) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: "high-performance",
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0xffffff, 0.045);

  const camera = new THREE.PerspectiveCamera(44, 2, 0.08, 120);
  camera.position.set(-0.06, 1.26, 3.62);
  camera.lookAt(0.09, 0.82, 0);

  scene.add(new THREE.HemisphereLight(0xf4fbff, 0xd8f0d0, 0.85));
  const key = new THREE.DirectionalLight(0xffffff, 1.15);
  key.position.set(4, 8, 5);
  scene.add(key);
  const fill = new THREE.PointLight(0xb8a8ff, 0.45, 24);
  fill.position.set(-4, 3.5, 3);
  scene.add(fill);

  const skin = new THREE.MeshPhysicalMaterial({
    color: 0xf0c9b2,
    roughness: 0.52,
    metalness: 0,
    clearcoat: 0.08,
    clearcoatRoughness: 0.45,
  });
  const hairMat = new THREE.MeshPhysicalMaterial({
    color: 0x35261c,
    roughness: 0.82,
    metalness: 0,
    sheen: 0.35,
    sheenColor: new THREE.Color(0x4a3828),
    sheenRoughness: 0.6,
  });
  const dressMat = new THREE.MeshPhysicalMaterial({
    color: 0xdb8faa,
    roughness: 0.54,
    metalness: 0,
    clearcoat: 0.06,
    sheen: 0.45,
    sheenColor: new THREE.Color(0xf5d5e8),
    sheenRoughness: 0.5,
  });
  const sashMat = new THREE.MeshPhysicalMaterial({
    color: 0xb86b88,
    roughness: 0.58,
    metalness: 0,
  });
  const sclera = new THREE.MeshPhysicalMaterial({
    color: 0xfff8f5,
    roughness: 0.28,
    metalness: 0,
    clearcoat: 0.06,
  });
  const irisMat = new THREE.MeshPhysicalMaterial({
    color: 0x4a392e,
    roughness: 0.4,
    metalness: 0,
  });

  const person = new THREE.Group();
  scene.add(person);

  const torso = new THREE.Mesh(
    new THREE.CylinderGeometry(0.27, 0.38, 0.5, 36, 1),
    dressMat
  );
  torso.position.y = 0.69;
  torso.rotation.y = 0.08;
  person.add(torso);

  const skirt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.41, 0.56, 0.46, 40, 1),
    dressMat
  );
  skirt.position.y = 0.34;
  person.add(skirt);

  const waist = new THREE.Mesh(
    new THREE.TorusGeometry(0.36, 0.026, 10, 40),
    sashMat
  );
  waist.rotation.x = Math.PI / 2;
  waist.position.y = 0.53;
  person.add(waist);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.36, 42, 42), skin);
  head.position.set(0.02, 1.2, 0.07);
  head.scale.set(0.9, 1.05, 0.88);
  person.add(head);

  const jaw = new THREE.Mesh(
    new THREE.SphereGeometry(0.14, 22, 22, 0, Math.PI * 2, 0, Math.PI * 0.5),
    skin
  );
  jaw.rotation.x = Math.PI;
  jaw.position.set(0, -0.13, 0.08);
  jaw.scale.set(1.12, 0.8, 1.04);
  head.add(jaw);

  const hairMain = new THREE.Mesh(new THREE.SphereGeometry(0.4, 32, 32), hairMat);
  hairMain.position.set(0, 0.14, -0.15);
  hairMain.scale.set(1.18, 0.88, 1.05);
  head.add(hairMain);

  const fringe = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.11, 0.055), hairMat);
  fringe.position.set(0.02, 0.1, 0.36);
  fringe.rotation.x = -0.22;
  head.add(fringe);

  const pony = new THREE.Mesh(new THREE.SphereGeometry(0.14, 20, 20), hairMat);
  pony.position.set(0.02, -0.02, -0.42);
  pony.scale.set(0.85, 1.15, 0.9);
  head.add(pony);

  const sideL = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.22, 4, 10), hairMat);
  sideL.position.set(-0.38, 0.02, 0.02);
  sideL.rotation.z = 0.35;
  head.add(sideL);
  const sideR = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.22, 4, 10), hairMat);
  sideR.position.set(0.38, 0.02, 0.02);
  sideR.rotation.z = -0.35;
  head.add(sideR);

  const eyeWhite = new THREE.SphereGeometry(0.064, 16, 16);
  const pupil = new THREE.SphereGeometry(0.027, 12, 12);
  [
    [-0.108, 0.075, 0.352],
    [0.098, 0.075, 0.358],
  ].forEach(([x, y, z]) => {
    const w = new THREE.Mesh(eyeWhite, sclera);
    w.position.set(x, y, z);
    head.add(w);
    const pMesh = new THREE.Mesh(pupil, irisMat);
    pMesh.position.set(x + 0.014, y, z + 0.026);
    head.add(pMesh);
  });

  const armGeom = new THREE.CapsuleGeometry(0.07, 0.45, 8, 16);
  const armL = new THREE.Mesh(armGeom, skin);
  armL.position.set(-0.42, 0.74, 0.06);
  armL.rotation.z = 0.44;
  armL.rotation.x = 0.15;
  person.add(armL);
  const armR = new THREE.Mesh(armGeom, skin);
  armR.position.set(0.43, 0.77, -0.01);
  armR.rotation.z = -0.54;
  armR.rotation.x = -0.1;
  person.add(armR);

  const seat = new THREE.Mesh(
    new THREE.CylinderGeometry(0.92, 0.98, 0.06, 40, 1),
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.85,
      metalness: 0,
      transparent: true,
      opacity: 0.42,
      transmission: 0.15,
      thickness: 0.3,
    })
  );
  seat.rotation.x = Math.PI / 2;
  seat.position.y = 0.02;
  scene.add(seat);

  const mouthAttach = new THREE.Object3D();
  mouthAttach.position.set(0.06, -0.04, 0.41);
  head.add(mouthAttach);

  const mouthWorld = new THREE.Vector3();

  function refreshMouth() {
    mouthAttach.updateWorldMatrix(true, false);
    mouthAttach.getWorldPosition(mouthWorld);
  }

  let items = [];

  let nextSpawnIdx = 0;

  /** @type {null | {obj:THREE.Sprite,t:number,start:THREE.Vector3,duration:number,midY:number,idx:number,baseScale:number,cleanup:null|(() => void)}} */
  let fly = null;

  let chewing = 0;
  let finishedCount = 0;

  function clearFlyingBite() {
    if (!fly) return;
    scene.remove(fly.obj);
    if (typeof fly.cleanup === "function") fly.cleanup();
    fly = null;
  }

  function resetItems(next) {
    clearFlyingBite();
    const list = next != null ? next : readPayload();
    items = Array.isArray(list) ? list.slice(0, 40).map((x) => (typeof x === "string" ? x : String(x))) : [];
    nextSpawnIdx = 0;
    finishedCount = 0;
    chewing = 0;
    trySpawn();
  }

  function spawnFlyingBite(idx) {
    const label = items[idx];
    const em = emojiForDish(typeof label === "string" ? label : String(idx));
    const worldScale = THREE.MathUtils.clamp(
      FOOD_BASE_SCALE + ((idx % 5) - 2) * (FOOD_SCALE_JITTER * 0.55),
      0.72,
      0.92
    );
    const built = createEmojiSprite(em, worldScale);
    if (!built || !built.sprite) return;

    built.sprite.position.set(2.38 + idx * 0.032, 0.9 + idx * 0.011, -0.1);
    scene.add(built.sprite);
    refreshMouth();

    fly = {
      obj: built.sprite,
      t: 0,
      start: built.sprite.position.clone(),
      duration: 0.9 + idx * 0.028,
      midY: built.sprite.position.y + 0.52 + idx * 0.03,
      idx,
      baseScale: worldScale,
      cleanup: built.dispose.bind(built),
    };
  }

  function trySpawn() {
    if (fly || nextSpawnIdx >= items.length) return;
    spawnFlyingBite(nextSpawnIdx);
    nextSpawnIdx += 1;
  }

  const clock = new THREE.Clock();

  function tick() {
    const dt = clock.getDelta();
    const tAll = clock.elapsedTime;

    refreshMouth();

    person.position.y = Math.sin(tAll * 1.85) * 0.038;
    person.rotation.y = 0.1 + Math.sin(tAll * 0.7) * 0.035;
    chewing *= 0.9;

    if (!items.length) {
      jaw.rotation.x = Math.sin(tAll * 2.85) * 0.06;
      head.rotation.x = 0.04;
      person.position.y *= 0.5;
      return;
    }

    head.rotation.x = 0.04 + chewing * -0.1;

    if (fly) {
      fly.t += dt / fly.duration;
      const u = Math.min(1, easeInOutCubic(fly.t));
      refreshMouth();
      const tgt = mouthWorld.clone().add(new THREE.Vector3(-0.05, -0.04, -0.01));

      fly.obj.position.x = THREE.MathUtils.lerp(fly.start.x, tgt.x, u);
      fly.obj.position.z = THREE.MathUtils.lerp(fly.start.z, tgt.z, u);
      const arc = Math.sin(u * Math.PI) * (fly.midY - (fly.start.y + tgt.y) / 2);
      fly.obj.position.y = THREE.MathUtils.lerp(fly.start.y, tgt.y, u) + Math.max(0, arc);

      const bs = fly.baseScale;
      const squeezeStart = FOOD_SHRINK_START_U;
      let k = 1;
      if (u >= squeezeStart) {
        const v = (u - squeezeStart) / Math.max(1e-6, 1 - squeezeStart);
        k = THREE.MathUtils.lerp(1, FOOD_SWALLOW_END, easeOutCubic(Math.min(1, v)));
      }
      fly.obj.scale.set(bs * k, bs * k, 1);

      if (u >= 1) {
        scene.remove(fly.obj);
        if (typeof fly.cleanup === "function") fly.cleanup();
        chewing = Math.min(1, chewing + 1);
        fly = null;
        finishedCount += 1;
        trySpawn();
      }
    }

    jaw.rotation.x = Math.sin((finishedCount || 1) + tAll * 4.2 + chewing * 3) * 0.12 - chewing * 0.45;

    if (!fly && nextSpawnIdx >= items.length && finishedCount >= items.length) {
      jaw.rotation.x = Math.sin(tAll * 3.5) * 0.08;
      chewing *= 0.96;
      head.rotation.x = 0.02;
    }
  }

  function resize(parentW) {
    const parent = canvas.parentElement || canvas;
    const w = Math.max(240, Math.floor(parentW || parent.clientWidth || 380));
    const h = Math.max(300, Math.min(460, Math.floor(w * 0.78)));
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(h, 1);
    camera.updateProjectionMatrix();
  }

  resize();

  resetItems(readPayload());

  let visObserver = null;
  let prevIoVisible = false;
  if (typeof IntersectionObserver !== "undefined") {
    visObserver = new IntersectionObserver(
      (entries) => {
        for (const en of entries) {
          const vis = en.isIntersecting && en.intersectionRatio >= 0.08;
          const parent = canvas.parentElement || canvas;
          resize(parent.clientWidth);
          if (vis && !prevIoVisible && !fly && items.length) {
            const complete = nextSpawnIdx >= items.length && finishedCount >= items.length;
            if (complete) resetItems(items.slice());
          }
          prevIoVisible = vis;
        }
      },
      { threshold: [0, 0.1, 0.15, 0.25] }
    );
    visObserver.observe(canvas);
  }

  return {
    scene,
    camera,
    renderer,
    resize,
    tick,
    resetItems,
    disconnectVisual() {
      if (visObserver) visObserver.disconnect();
    },
    animate() {
      renderer.render(scene, camera);
    },
  };
}

function run() {
  const canvas = document.getElementById("eater-canvas");
  if (!canvas || !canvas.parentElement) return;

  const ctx = createEater(canvas);
  let raf = 0;

  function syncSizeAndFeed() {
    const parent = canvas.parentElement || canvas;
    ctx.resize(parent.clientWidth);
    ctx.resetItems(readPayload());
  }

  const replayBtn = document.getElementById("nutri-replay-munch");
  if (replayBtn) {
    replayBtn.addEventListener("click", () => {
      syncSizeAndFeed();
    });
  }

  function frame() {
    raf = window.requestAnimationFrame(frame);
    ctx.tick();
    ctx.animate();
  }
  frame();

  let ro = null;
  if (typeof ResizeObserver !== "undefined") {
    ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect?.width || canvas.parentElement.clientWidth;
      ctx.resize(w);
    });
    ro.observe(canvas.parentElement);
  }

  window.addEventListener(
    "beforeunload",
    () => {
      window.cancelAnimationFrame(raf);
      if (ro) ro.disconnect();
      ctx.disconnectVisual();
    },
    { once: true }
  );
}

run();
