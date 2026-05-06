/**
 * 3D branch-and-bound search tree: liquid-glass nodes, dish labels (CSS2D),
 * synced with replay slider (`nutri-bnb-step`). Click orb → inspect panel.
 */
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { CSS2DRenderer, CSS2DObject } from "three/addons/renderers/CSS2DRenderer.js";

const MAX_NODES = 160;

/** Prevents initializing two THREE scenes after replay UI + module load race. */
let __bnb3dMounted = false;

function readComparisonData() {
  const el = document.getElementById("comparison-data");
  if (!el || !el.textContent.trim()) return null;
  try {
    return JSON.parse(el.textContent.trim());
  } catch {
    return null;
  }
}

function visibleIds(replay, nodesAll, stepIdx) {
  const S = +replay[stepIdx].step;
  const out = {};
  nodesAll.forEach((n) => {
    const va = n.visible_after != null ? +n.visible_after : -1;
    if (va <= S) out[n.id] = true;
  });
  return out;
}

function frontierIds(replay, stepIdx) {
  const rs = replay[stepIdx] || {};
  const o = {};
  (rs.branch_path || []).forEach((id) => {
    o[+id] = true;
  });
  (rs.heap_after || []).forEach((id) => {
    o[+id] = true;
  });
  return o;
}

function optimalAncestorIds(nodesAll, optimalSet) {
  const byId = {};
  nodesAll.forEach((n) => {
    byId[n.id] = n;
  });
  const keep = {};
  Object.keys(optimalSet).forEach((oid) => {
    let cur = +oid;
    while (cur != null && byId[cur]) {
      keep[cur] = true;
      const pid = byId[cur].parent_id;
      cur = pid == null ? null : +pid;
    }
  });
  return keep;
}

function filterNodes(nodesAll, replay, stepIdx, mode, optimalSet) {
  const vis = visibleIds(replay, nodesAll, stepIdx);
  const fr = frontierIds(replay, stepIdx);
  const optA = optimalAncestorIds(nodesAll, optimalSet);
  const out = [];
  nodesAll.forEach((n) => {
    if (!vis[n.id]) return;
    if (mode === "frontier" && !fr[n.id]) return;
    if (mode === "optimal" && !optA[n.id]) return;
    out.push(n);
  });
  return out;
}

function buildHierarchy(nodes) {
  const map = {};
  nodes.forEach((n) => {
    map[n.id] = Object.assign({}, n, { children: [] });
  });
  let rootNode = null;
  nodes.forEach((n) => {
    if (n.parent_id == null) rootNode = map[n.id];
    else if (map[n.parent_id]) map[n.parent_id].children.push(map[n.id]);
  });
  function sortCh(ch) {
    ch.sort((a, b) => {
      const ap = (a.decision || "").indexOf("+") === 0 ? 0 : 1;
      const bp = (b.decision || "").indexOf("+") === 0 ? 0 : 1;
      return ap - bp;
    });
    ch.forEach((c) => {
      if (c.children && c.children.length) sortCh(c.children);
    });
  }
  if (rootNode && rootNode.children) sortCh(rootNode.children);
  return rootNode;
}

function getFocusMode() {
  const r = document.querySelector('input[name="bnb-focus"]:checked');
  return (r && r.value) || "full";
}

function dishLabelText(data) {
  if (data.parent_id == null) return "Root";
  const dec = data.decision || "";
  if (!dec) return "·";
  const c = dec.charAt(0);
  const name = dec.slice(1).trim();
  if (!name) return c === "+" ? "include" : "exclude";
  const short = name.length > 26 ? `${name.slice(0, 24)}…` : name;
  return `${c === "+" ? "+ " : "− "}${short}`;
}

function glassMaterial(colorHex, opts = {}) {
  const { emissive = 0x000000, emissiveIntensity = 0 } = opts;
  return new THREE.MeshPhysicalMaterial({
    color: colorHex,
    metalness: 0.05,
    roughness: 0.08,
    transmission: 0.92,
    thickness: 0.85,
    ior: 1.48,
    clearcoat: 1,
    clearcoatRoughness: 0.12,
    transparent: true,
    opacity: 1,
    emissive: new THREE.Color(emissive),
    emissiveIntensity,
    attenuationColor: new THREE.Color(colorHex),
    attenuationDistance: 2,
  });
}

function nodeColor(n, activeId, pruneDissect, pickId) {
  const vs = n.viz_status || "";
  const isActive = +n.id === +activeId;
  const isPick = pickId != null && +n.id === +pickId;
  /** Node popped but not expanded — “dissected” at this replay step (bound ≤ incumbent). */
  if (isActive && pruneDissect) {
    return { base: 0xf43f5e, em: 0xfbbf24, ei: 0.5, pick: isPick };
  }
  if (isActive) return { base: 0xfbbf24, em: 0xf59e0b, ei: 0.45, pick: isPick };
  if (vs === "best") return { base: 0x4ade80, em: 0x16a34a, ei: 0.25, pick: isPick };
  if (vs === "pruned") return { base: 0xf87171, em: 0x7f1d1d, ei: 0.22, pick: isPick };
  if (vs === "queued") return { base: 0xcbd5e1, em: 0x475569, ei: 0.08, pick: isPick };
  return { base: 0x7dd3fc, em: 0x1d4ed8, ei: 0.12, pick: isPick };
}

/** Tear down node meshes + CSS2D labels so DOM labels are not left behind on each replay rebuild. */
function disposeNodeSubtree(root) {
  root.traverse((ch) => {
    if (ch.isCSS2DObject) {
      const el = ch.element;
      if (el && el.parentNode) el.parentNode.removeChild(el);
      return;
    }
    if (ch.isMesh && ch.material) {
      const m = ch.material;
      if (Array.isArray(m)) m.forEach((mat) => mat && mat.dispose());
      else m.dispose();
    }
  });
}

function tryBoot(attempt) {
  const mount = document.getElementById("bnb-tree-3d-mount");
  const DATA = readComparisonData();
  const d3 = typeof window !== "undefined" ? window.d3 : null;
  const slider = document.getElementById("bnb-step-slider");

  if (__bnb3dMounted) return;
  if (!mount || !DATA || !d3) return;
  if (!slider) {
    if (attempt < 100) setTimeout(() => tryBoot(attempt + 1), 40);
    return;
  }

  const et = DATA.bnb && DATA.bnb.execution_tree;
  let nodesAll = et && et.nodes ? et.nodes.slice() : [];
  const replay = et && et.replay_steps ? et.replay_steps : [];
  if (!nodesAll.length || !replay.length) return;

  nodesAll.sort((a, b) => a.id - b.id);
  if (nodesAll.length > MAX_NODES) nodesAll = nodesAll.slice(0, MAX_NODES);

  const optimalSet = {};
  (et.optimal_node_ids || []).forEach((id) => {
    optimalSet[+id] = true;
  });

  const maxStep = replay.length - 1;

  __bnb3dMounted = true;

  mount.innerHTML = "";
  const shell = document.createElement("div");
  shell.className = "bnb-tree-3d-shell liquid-glass-stage rounded-4 position-relative overflow-hidden";
  shell.innerHTML =
    '<div class="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2 px-1">' +
    '<div><h3 class="h6 fw-bold mb-0 text-slate">3D search tree — liquid glass</h3>' +
    '<p class="small text-muted-glass mb-0">Drag to orbit · scroll to zoom · <strong>Click an orb</strong> to select (violet highlight) and inspect details; click empty sky to clear. Rose + gold rim = dequeue-pruned. Muted red / coral = pruned branches.</p></div></div>' +
    '<div id="bnb-tree-3d-viewport" class="position-relative w-100">' +
    '<canvas id="bnb-tree-3d-canvas" class="d-block w-100" style="min-height:min(420px,55vh);touch-action:none" aria-label="3D branch and bound tree"></canvas>' +
    "</div>";

  mount.appendChild(shell);
  const viewport = shell.querySelector("#bnb-tree-3d-viewport");
  const canvas = shell.querySelector("#bnb-tree-3d-canvas");

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: "high-performance",
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const labelRenderer = new CSS2DRenderer();
  labelRenderer.domElement.style.position = "absolute";
  labelRenderer.domElement.style.inset = "0";
  labelRenderer.domElement.style.pointerEvents = "none";
  viewport.appendChild(labelRenderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(48, 2, 0.1, 800);
  camera.position.set(0, 9, 14);

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.maxPolarAngle = Math.PI * 0.49;
  controls.minDistance = 4;
  controls.maxDistance = 48;
  controls.target.set(0, 2, 0);

  scene.add(new THREE.AmbientLight(0xe8f4ff, 0.55));
  const key = new THREE.DirectionalLight(0xffffff, 1.1);
  key.position.set(8, 18, 10);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xa78bfa, 0.35);
  rim.position.set(-12, 8, -8);
  scene.add(rim);

  const nodesGroup = new THREE.Group();
  const edgesGroup = new THREE.Group();
  scene.add(edgesGroup);
  scene.add(nodesGroup);

  const sphereGeom = new THREE.SphereGeometry(1, 28, 28);
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  /** Clicked orb (persists across replay scrub until filtered out or cleared). */
  let selectedNodeId = null;

  function boundsRange(filt) {
    const arr = filt.map((n) => Math.max(0, +n.bound || 0));
    return Math.max(1, ...arr);
  }

  function rebuild3D() {
    while (nodesGroup.children.length) {
      const o = nodesGroup.children[0];
      disposeNodeSubtree(o);
      nodesGroup.remove(o);
    }
    while (edgesGroup.children.length) {
      const o = edgesGroup.children[0];
      edgesGroup.remove(o);
      if (o.geometry) o.geometry.dispose();
      if (o.material) o.material.dispose();
    }

    const stepIdx = Math.max(0, Math.min(maxStep, +slider.value));
    const mode = getFocusMode();
    const filt = filterNodes(nodesAll, replay, stepIdx, mode, optimalSet);
    if (selectedNodeId != null && !filt.some((n) => +n.id === +selectedNodeId)) {
      selectedNodeId = null;
    }
    const rs = replay[stepIdx] || {};
    const activeId = rs.active_node_id;
    const dequeuePrunedThisStep = Boolean(rs.dequeue_pruned);

    const root = buildHierarchy(filt);
    if (!root) return;

    const wLay = 18;
    const dLay = 11;
    const treeLayout = d3.tree().size([wLay, dLay]);
    const hRoot = d3.hierarchy(root);
    treeLayout(hRoot);

    const idToNode = new Map();
    hRoot.descendants().forEach((d) => {
      idToNode.set(d.data.id, d);
    });

    const bMax = boundsRange(filt);
    const rScale = d3.scaleSqrt().domain([0, bMax]).range([0.22, 1.05]);

    const xs = hRoot.descendants().map((x) => x.x);
    const midX = (d3.min(xs) + d3.max(xs)) / 2 || 0;
    const zs = hRoot.descendants().map((x) => x.y);
    const midZ = (d3.min(zs) + d3.max(zs)) / 2 || 0;

    hRoot.descendants().forEach((d) => {
      const pid = d.data.parent_id;
      if (pid == null || !idToNode.has(pid)) return;
      const parent = idToNode.get(pid);
      const ax = parent.x - midX;
      const ay = parent.depth * 0.35;
      const az = parent.y - midZ;
      const bx = d.x - midX;
      const by = d.depth * 0.35;
      const bz = d.y - midZ;

      const curve = new THREE.CatmullRomCurve3(
        [
          new THREE.Vector3(ax, ay, az),
          new THREE.Vector3((ax + bx) / 2, (ay + by) / 2 + 0.25, (az + bz) / 2),
          new THREE.Vector3(bx, by, bz),
        ],
        false
      );
      const childVs = d.data.viz_status || "";
      const pruneEdge = childVs === "pruned";
      const tubeRadius = pruneEdge ? 0.038 : 0.055;
      const tube = new THREE.TubeGeometry(curve, 12, tubeRadius, 6, false);
      const dec = (d.data.decision || "").charAt(0);
      const tubeMat = pruneEdge
        ? new THREE.MeshPhysicalMaterial({
            color: 0xfb923c,
            metalness: 0.06,
            roughness: 0.42,
            transmission: 0.35,
            thickness: 0.25,
            transparent: true,
            opacity: 0.72,
          })
        : new THREE.MeshPhysicalMaterial({
            color: dec === "-" ? 0xc4b5fd : 0x67e8f9,
            metalness: 0,
            roughness: 0.18,
            transmission: 0.55,
            thickness: 0.4,
            transparent: true,
            opacity: 0.88,
          });
      edgesGroup.add(new THREE.Mesh(tube, tubeMat));
    });

    hRoot.descendants().forEach((d) => {
      const col = nodeColor(d.data, activeId, dequeuePrunedThisStep, selectedNodeId);
      let em = col.em;
      let ei = col.ei;
      if (col.pick) {
        em = 0xc084fc;
        ei = Math.max(ei, 0.62);
      }
      const mat = glassMaterial(col.base, { emissive: em, emissiveIntensity: ei });
      const mesh = new THREE.Mesh(sphereGeom, mat);
      const r = rScale(Math.max(0, +d.data.bound || 0));
      mesh.scale.setScalar(r);
      mesh.position.set(d.x - midX, d.depth * 0.35, d.y - midZ);
      mesh.userData.nodeId = d.data.id;
      mesh.userData.nodePayload = d.data;

      const div = document.createElement("div");
      div.className = "bnb-tree-3d-label";
      let labelTxt = dishLabelText(d.data);
      const vst = d.data.viz_status || "";
      if (vst === "pruned") {
        labelTxt +=
          dequeuePrunedThisStep && +d.data.id === +activeId ? " · dequeue-pruned" : " · pruned";
      }
      div.textContent = labelTxt;
      if (selectedNodeId != null && +d.data.id === +selectedNodeId) {
        div.classList.add("is-selected");
      }
      div.title =
        vst === "pruned" && d.data.why_pruned
          ? `${d.data.decision || labelTxt} — ${d.data.why_pruned}`
          : (d.data.decision || "") || dishLabelText(d.data);
      const tag = new CSS2DObject(div);
      tag.position.set(0, r + 0.42, 0);
      mesh.add(tag);

      nodesGroup.add(mesh);
    });
  }

  function resizeRenderer() {
    const w = Math.max(320, Math.floor(viewport.clientWidth || 640));
    const h = Math.max(300, Math.min(520, Math.floor(w * 0.62)));
    renderer.setSize(w, h, false);
    labelRenderer.setSize(w, h);
    camera.aspect = w / Math.max(h, 1);
    camera.updateProjectionMatrix();
  }

  let ro = null;
  if (typeof ResizeObserver !== "undefined") {
    ro = new ResizeObserver(() => resizeRenderer());
    ro.observe(viewport);
  }
  resizeRenderer();

  canvas.addEventListener(
    "click",
    (e) => {
      const rect = canvas.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(nodesGroup.children, true);
      let picked = null;
      for (let i = 0; i < hits.length; i += 1) {
        let o = hits[i].object;
        while (o && !o.userData.nodePayload && o.parent) o = o.parent;
        if (o && o.userData.nodePayload) {
          picked = o;
          break;
        }
      }
      if (picked && picked.userData.nodeId != null) {
        selectedNodeId = picked.userData.nodeId;
        if (typeof window.__nutriBnbFillInspect === "function") {
          window.__nutriBnbFillInspect(picked.userData.nodePayload);
        }
      } else {
        selectedNodeId = null;
        const body = document.getElementById("bnb-inspect-body");
        const ph = document.getElementById("bnb-inspect-placeholder");
        if (body && ph) {
          body.classList.add("d-none");
          body.innerHTML = "";
          ph.classList.remove("d-none");
        }
      }
      rebuild3D();
    },
    false
  );

  rebuild3D();

  window.addEventListener(
    "nutri-bnb-step",
    () => {
      rebuild3D();
    },
    false
  );

  const onFocusChange = (e) => {
    const el = e.target;
    if (el && el.matches && el.matches('input[name="bnb-focus"]')) rebuild3D();
  };
  document.addEventListener("change", onFocusChange, false);

  let raf = 0;
  function tick() {
    raf = requestAnimationFrame(tick);
    controls.update();
    renderer.render(scene, camera);
    labelRenderer.render(scene, camera);
  }
  tick();

  window.addEventListener(
    "beforeunload",
    () => {
      cancelAnimationFrame(raf);
      document.removeEventListener("change", onFocusChange, false);
      if (ro) ro.disconnect();
      controls.dispose();
      renderer.dispose();
      sphereGeom.dispose();
    },
    { once: true }
  );
}

function startBnb3dViewer() {
  if (__bnb3dMounted) return;
  tryBoot(0);
}

window.addEventListener(
  "nutri-bnb-exec-ready",
  function () {
    startBnb3dViewer();
  },
  false
);
startBnb3dViewer();
