/* Smoked-Glass WebGL Hero for ClearPaycheck / Little Artist Press
 * Uses three.js 0.169.0 from jsDelivr (import map + RoomEnvironment).
 * Zero build step, zero external images — all shard content drawn in code.
 */
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

const hero = document.getElementById("glassHero");
const canvas = document.getElementById("glassHeroCanvas");
const domNav = document.getElementById("glassDomNav");
const domPanel = document.getElementById("glassDomPanel");
const btnOpen = document.getElementById("glassOpenBtn");
const btnPaper = document.getElementById("glassPaperBtn");
const termsView = document.getElementById("glassTermsView");
const backBtn = document.getElementById("glassBackBtn");

// Scroll-gated sticky header handled in inline safeguard script too
function enableFallback() {
  if (hero) hero.classList.add("is-fallback");
}

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
if (!hero || !canvas || reducedMotion) {
  enableFallback();
} else {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    hero.classList.remove("is-fallback");
  } catch {
    enableFallback();
  }
  if (renderer) initGlassHero(renderer);
}

// ---------------------------------------------------------------------------
// Geometry math helpers: polygon inset, rounded polygon THREE.Shape, homography
// ---------------------------------------------------------------------------
function signedArea(pts) {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], q = pts[(i + 1) % pts.length];
    a += p.x * q.y - q.x * p.y;
  }
  return a * 0.5;
}

function insetPolygon(pts, d) {
  const n = pts.length;
  const ccw = signedArea(pts) >= 0;
  const out = [];
  for (let i = 0; i < n; i++) {
    const pPrev = pts[(i - 1 + n) % n];
    const pCurr = pts[i];
    const pNext = pts[(i + 1) % n];

    const e1x = pCurr.x - pPrev.x, e1y = pCurr.y - pPrev.y;
    const e2x = pNext.x - pCurr.x, e2y = pNext.y - pCurr.y;
    const l1 = Math.hypot(e1x, e1y) || 1;
    const l2 = Math.hypot(e2x, e2y) || 1;

    // Inward unit normal for each edge (CCW left normal = (-dy, dx))
    const n1x = ccw ? -e1y / l1 : e1y / l1;
    const n1y = ccw ? e1x / l1 : -e1x / l1;
    const n2x = ccw ? -e2y / l2 : e2y / l2;
    const n2y = ccw ? e2x / l2 : -e2x / l2;

    const a1x = pCurr.x + n1x * d, a1y = pCurr.y + n1y * d;
    const a2x = pCurr.x + n2x * d, a2y = pCurr.y + n2y * d;

    const d1x = e1x / l1, d1y = e1y / l1;
    const d2x = e2x / l2, d2y = e2y / l2;
    const cross = d1x * d2y - d1y * d2x;

    if (Math.abs(cross) < 1e-4) {
      out.push({ x: (a1x + a2x) * 0.5, y: (a1y + a2y) * 0.5 });
    } else {
      const rx = a2x - a1x, ry = a2y - a1y;
      const t = (rx * d2y - ry * d2x) / cross;
      let ix = a1x + d1x * t;
      let iy = a1y + d1y * t;
      // Miter safety clamp
      const mx = ix - pCurr.x, my = iy - pCurr.y;
      const ml = Math.hypot(mx, my);
      if (ml > d * 3.5) {
        ix = pCurr.x + (mx / ml) * d * 3.5;
        iy = pCurr.y + (my / ml) * d * 3.5;
      }
      out.push({ x: ix, y: iy });
    }
  }
  return out;
}

function makeRoundedShape(pts, radius) {
  const shape = new THREE.Shape();
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const prev = pts[(i - 1 + n) % n];
    const curr = pts[i];
    const next = pts[(i + 1) % n];
    const v1x = prev.x - curr.x, v1y = prev.y - curr.y;
    const v2x = next.x - curr.x, v2y = next.y - curr.y;
    const l1 = Math.hypot(v1x, v1y) || 1;
    const l2 = Math.hypot(v2x, v2y) || 1;
    const r = Math.min(radius, l1 * 0.42, l2 * 0.42);
    const s = { x: curr.x + (v1x / l1) * r, y: curr.y + (v1y / l1) * r };
    const e = { x: curr.x + (v2x / l2) * r, y: curr.y + (v2y / l2) * r };
    if (i === 0) shape.moveTo(s.x, s.y);
    else shape.lineTo(s.x, s.y);
    shape.quadraticCurveTo(curr.x, curr.y, e.x, e.y);
  }
  shape.closePath();
  return shape;
}

function centroid(pts) {
  let cx = 0, cy = 0;
  for (const p of pts) { cx += p.x; cy += p.y; }
  return { x: cx / pts.length, y: cy / pts.length };
}

function solveLinear8(A, b) {
  const M = A.map((row, i) => [...row, b[i]]);
  const n = 8;
  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let r = col + 1; r < n; r++) {
      if (Math.abs(M[r][col]) > Math.abs(M[pivot][col])) pivot = r;
    }
    [M[col], M[pivot]] = [M[pivot], M[col]];
    const div = M[col][col] || 1e-12;
    for (let j = col; j <= n; j++) M[col][j] /= div;
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const f = M[r][col];
      for (let j = col; j <= n; j++) M[r][j] -= f * M[col][j];
    }
  }
  return M.map((row) => row[n]);
}

function homographyMatrix3d(w, h, dst) {
  // dst = [TL, TR, BR, BL] in px
  const src = [[0, 0], [w, 0], [w, h], [0, h]];
  const A = [];
  const b = [];
  for (let i = 0; i < 4; i++) {
    const [x, y] = src[i];
    const [u, v] = dst[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]);
    b.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]);
    b.push(v);
  }
  const [a, c, tx, d, e, ty, g, hf] = solveLinear8(A, b);
  // Column-major CSS matrix3d
  return `matrix3d(${a},${d},0,${g},${c},${e},0,${hf},0,0,1,0,${tx},${ty},0,1)`;
}

function easeInCubic(t) { return t * t * t; }
function easeOutBack(t) {
  const c1 = 1.70158, c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

// ---------------------------------------------------------------------------
// Main Three.js Scene
// ---------------------------------------------------------------------------
function initGlassHero(renderer) {
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.setClearColor(0x050507, 1);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x050507);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  scene.environmentIntensity = 0.42;

  const keyLight = new THREE.DirectionalLight(0xdce8ff, 1.35);
  keyLight.position.set(-600, 720, 950);
  scene.add(keyLight);

  const rootGroup = new THREE.Group();
  scene.add(rootGroup);

  let W = hero.clientWidth || window.innerWidth;
  let H = hero.clientHeight || window.innerHeight;
  let isPortrait = H > W;
  let S = 1, blockW = 1, blockH = 1, navH = 1, gap = 14, panelH = 1, panelCenterY = 0, navCenterY = 0;

  const fov = 30;
  const camera = new THREE.PerspectiveCamera(fov, W / H, 1, 8000);
  const updateCamera = () => {
    W = hero.clientWidth || window.innerWidth;
    H = hero.clientHeight || window.innerHeight;
    isPortrait = H > W;
    camera.aspect = W / H;
    camera.position.z = (H / 2) / Math.tan(THREE.MathUtils.degToRad(fov / 2));
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(W, H, false);

    const mx = W < 640 ? 16 : W * 0.055;
    const my = W < 640 ? 16 : H * 0.085;
    blockW = Math.max(260, W - mx * 2);
    blockH = Math.max(360, H - my * 2);
    navH = blockH * 0.108;
    gap = 14;
    panelH = blockH - navH - gap;
    S = blockW / 1730;
    navCenterY = blockH * 0.5 - navH * 0.5;
    panelCenterY = navCenterY - navH * 0.5 - gap - panelH * 0.5;
    cursorUniforms.uGlowRadius.value = 300 * S;
  };

  // Shared cursor-glow uniforms for onBeforeCompile shader injection
  const cursorUniforms = {
    uCursorPos: { value: new THREE.Vector3(0, 0, 0) },
    uGlowRadius: { value: 300 },
    uGlowStrength: { value: 0.0 },
  };

  function makeGlassMaterial(iridescenceVal, withCursorGlow = true) {
    const mat = new THREE.MeshPhysicalMaterial({
      color: 0x17171b,
      roughness: 0.36,
      metalness: 0.04,
      clearcoat: 0.7,
      clearcoatRoughness: 0.12,
      specularIntensity: 0.7,
      iridescence: iridescenceVal,
      iridescenceIOR: 1.3,
      iridescenceThicknessRange: [250, 650],
      envMapIntensity: 1.0,
    });
    if (withCursorGlow) {
      mat.onBeforeCompile = (shader) => {
        shader.uniforms.uCursorPos = cursorUniforms.uCursorPos;
        shader.uniforms.uGlowRadius = cursorUniforms.uGlowRadius;
        shader.uniforms.uGlowStrength = cursorUniforms.uGlowStrength;
        shader.vertexShader = shader.vertexShader
          .replace(
            "#include <common>",
            `#include <common>\nvarying vec3 vWorldPosGlow;`
          )
          .replace(
            "#include <begin_vertex>",
            `#include <begin_vertex>\nvWorldPosGlow = (modelMatrix * vec4(transformed, 1.0)).xyz;`
          );
        shader.fragmentShader = shader.fragmentShader
          .replace(
            "#include <common>",
            `#include <common>\nuniform vec3 uCursorPos;\nuniform float uGlowRadius;\nuniform float uGlowStrength;\nvarying vec3 vWorldPosGlow;`
          )
          .replace(
            "#include <emissivemap_fragment>",
            `#include <emissivemap_fragment>
             float dGlow = length(vWorldPosGlow.xy - uCursorPos.xy) / max(uGlowRadius, 1.0);
             totalEmissiveRadiance += vec3(0.42, 0.37, 0.62) * uGlowStrength * exp(-1.6 * dGlow * dGlow);`
          );
      };
    }
    return mat;
  }

  // Canvas textures for panel & nav slab
  let panelCanvas = document.createElement("canvas");
  let panelTex = new THREE.CanvasTexture(panelCanvas);
  panelTex.colorSpace = THREE.SRGBColorSpace;
  panelTex.anisotropy = 4;

  let navCanvas = document.createElement("canvas");
  let navTex = new THREE.CanvasTexture(navCanvas);
  navTex.colorSpace = THREE.SRGBColorSpace;
  navTex.anisotropy = 4;

  const panelPrintMat = new THREE.MeshBasicMaterial({ map: panelTex, transparent: true, depthWrite: false });
  const navPrintMat = new THREE.MeshBasicMaterial({ map: navTex, transparent: true, depthWrite: false });

  function layoutRects() {
    const padX = panelW_px() * 0.056;
    const h = panelH;
    const s = Math.max(S, 0.56);
    const hlSize = Math.min(panelW_px() * 0.072, h * 0.185);
    const eyebrowY = h * 0.14;
    const hlY = eyebrowY + Math.max(24, 36 * s);
    const subY = hlY + hlSize * 0.97 * 2 + Math.max(18, 28 * s);
    const btnY = subY + Math.max(58, 92 * s);
    const pillW = Math.max(112, 132 * S);
    const pillH = Math.max(34, 42 * S);
    return { padX, h, s, hlSize, eyebrowY, hlY, subY, btnY, pillW, pillH };
  }
  const panelW_px = () => blockW;

  function drawPanelCanvas() {
    const dpr = Math.max(1.5, Math.min(window.devicePixelRatio || 1, 2));
    const freshCanvas = document.createElement("canvas");
    freshCanvas.width = Math.round(blockW * dpr);
    freshCanvas.height = Math.round(panelH * dpr);
    const ctx = freshCanvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, blockW, panelH);

    const { padX, h, hlSize, eyebrowY, hlY, subY, btnY, pillW, pillH } = layoutRects();
    const eyeSize = Math.max(9.5, 11 * S);
    const subSize = Math.max(12, Math.min(18, 17 * S));
    const footSize = Math.max(9.5, 11 * S);

    // Eyebrow (kept short so it stays cleanly inside hero shard A)
    ctx.font = `500 ${eyeSize}px "Inter", "Segoe UI", system-ui, sans-serif`;
    ctx.fillStyle = "rgba(255,255,255,0.40)";
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    drawTrackedText(ctx, "PAYCHECK & DEBT KIT", padX, eyebrowY, eyeSize * 0.2);

    // Two-line headline with #dcdce0 -> #bdbdc3 vertical gradient
    ctx.font = `500 ${hlSize}px "Inter", "Segoe UI", system-ui, sans-serif`;
    const grad = ctx.createLinearGradient(0, hlY, 0, hlY + hlSize * 2.05);
    grad.addColorStop(0, "#dcdce0");
    grad.addColorStop(1, "#bdbdc3");
    ctx.fillStyle = grad;
    const ls = -hlSize * 0.045;
    drawTrackedText(ctx, "Clarity", padX, hlY, ls);
    drawTrackedText(ctx, "in every dollar.", padX, hlY + hlSize * 0.97, ls);

    // Clean short lines that sit cleanly inside shard A without clipping important numbers
    ctx.font = `400 ${subSize}px "Inter", "Segoe UI", system-ui, sans-serif`;
    ctx.fillStyle = "rgba(255,255,255,0.58)";
    const lh = subSize * 1.48;
    ctx.fillText("Split every paycheck and see your debt-free", padX, subY);
    ctx.fillText("date free. Keep the 6-tab sheet + 10-page", padX, subY + lh);
    ctx.fillText("binder once for $5.", padX, subY + lh * 2);

    // "Open calc" light pill button
    roundRectPath(ctx, padX, btnY, pillW, pillH, 6);
    ctx.fillStyle = "#ececef";
    ctx.fill();
    ctx.font = `500 ${Math.max(12, 14.5 * Math.max(S, 0.72))}px "Inter", system-ui, sans-serif`;
    ctx.fillStyle = "#09090d";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("Open calc", padX + pillW / 2, btnY + pillH / 2 + 0.5);

    // "What's inside →" link
    ctx.textAlign = "left";
    ctx.fillStyle = "rgba(240,240,244,0.88)";
    ctx.fillText("What\u2019s inside \u2192", padX + pillW + Math.max(18, 26 * S), btnY + pillH / 2 + 0.5);

    // Bottom corner captions (compact so neither gets sliced by cut lines!)
    ctx.font = `400 ${footSize}px "Inter", system-ui, sans-serif`;
    ctx.fillStyle = "rgba(255,255,255,0.36)";
    ctx.textBaseline = "bottom";
    ctx.fillText("\u00a9 Little Artist Press", padX, h - Math.max(18, 28 * S));
    ctx.textAlign = "right";
    ctx.fillText("Excel \u00b7 Sheets \u00b7 PDF", blockW - padX, h - Math.max(18, 28 * S));
    ctx.textAlign = "left";

    const oldTex = panelTex;
    panelCanvas = freshCanvas;
    panelTex = new THREE.CanvasTexture(freshCanvas);
    panelTex.colorSpace = THREE.SRGBColorSpace;
    panelTex.anisotropy = 4;
    panelPrintMat.map = panelTex;
    panelPrintMat.needsUpdate = true;
    oldTex.dispose();
    syncDomOverlayGeometry();
  }

  function drawNavCanvas() {
    const dpr = Math.max(1.5, Math.min(window.devicePixelRatio || 1, 2));
    const freshCanvas = document.createElement("canvas");
    freshCanvas.width = Math.round(blockW * dpr);
    freshCanvas.height = Math.round(navH * dpr);
    const ctx = freshCanvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, blockW, navH);

    const padX = blockW * 0.032;
    const cy = navH * 0.5;
    const markSize = Math.max(18, 24 * Math.max(S, 0.72));
    const fontSz = Math.max(12, 15.5 * Math.max(S, 0.72));

    // Square geometric mark (faceted diamond square)
    roundRectPath(ctx, padX, cy - markSize / 2, markSize, markSize, 5);
    const mg = ctx.createLinearGradient(padX, cy - markSize / 2, padX + markSize, cy + markSize / 2);
    mg.addColorStop(0, "#e2e2e8");
    mg.addColorStop(1, "#70707c");
    ctx.fillStyle = mg;
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(padX + markSize * 0.5, cy - markSize * 0.25);
    ctx.lineTo(padX + markSize * 0.75, cy);
    ctx.lineTo(padX + markSize * 0.5, cy + markSize * 0.25);
    ctx.lineTo(padX + markSize * 0.25, cy);
    ctx.closePath();
    ctx.fillStyle = "#17171b";
    ctx.fill();

    // Brand name
    ctx.font = `500 ${fontSz}px "Inter", system-ui, sans-serif`;
    ctx.fillStyle = "#f2f2f5";
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    ctx.fillText("ClearPaycheck", padX + markSize + 10, cy + 0.5);

    // Center links
    if (blockW >= 540) {
      const linkSz = Math.max(11.5, 14 * Math.max(S, 0.75));
      ctx.font = `400 ${linkSz}px "Inter", system-ui, sans-serif`;
      ctx.fillStyle = "rgba(255,255,255,0.6)";
      ctx.textAlign = "center";
      const items = ["Calculator", "Inside Kit", "ADHD $5", "Bundle $9"];
      const spread = Math.min(blockW * 0.34, 340);
      items.forEach((lbl, i) => {
        const x = blockW * 0.5 + ((i - 1.5) / 1.5) * (spread * 0.5);
        ctx.fillText(lbl, x, cy + 0.5);
      });
    }

    // Right action
    ctx.font = `500 ${Math.max(11.5, 14 * Math.max(S, 0.75))}px "Inter", system-ui, sans-serif`;
    ctx.fillStyle = "rgba(255,255,255,0.88)";
    ctx.textAlign = "right";
    ctx.fillText("Get Kit \u2014 $5", blockW - padX, cy + 0.5);

    const oldTex = navTex;
    navCanvas = freshCanvas;
    navTex = new THREE.CanvasTexture(freshCanvas);
    navTex.colorSpace = THREE.SRGBColorSpace;
    navTex.anisotropy = 4;
    navPrintMat.map = navTex;
    navPrintMat.needsUpdate = true;
    oldTex.dispose();
  }

  function drawTrackedText(ctx, str, x, y, track) {
    let cx = x;
    for (const ch of str) {
      ctx.fillText(ch, cx, y);
      cx += ctx.measureText(ch).width + track;
    }
  }

  function roundRectPath(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function syncDomOverlayGeometry() {
    if (!domPanel || !domNav) return;
    const { padX, h, hlSize, eyebrowY, subY, btnY, pillW, pillH } = layoutRects();
    const eyeSize = Math.max(9.5, 11 * S);
    const subSize = Math.max(12.5, Math.min(20, 18.5 * S));
    const footSize = Math.max(9.5, 11 * S);

    domNav.style.width = `${blockW}px`;
    domNav.style.height = `${navH}px`;
    domNav.style.paddingLeft = `${blockW * 0.032}px`;
    domNav.style.paddingRight = `${blockW * 0.032}px`;
    domNav.style.fontSize = `${Math.max(11.5, 14 * Math.max(S, 0.75))}px`;
    const navLinksWrap = domNav.querySelector(".glass-dom-nav-links");
    if (navLinksWrap) {
      navLinksWrap.style.display = blockW >= 540 ? "flex" : "none";
      navLinksWrap.style.gap = `${Math.max(14, Math.min(48, blockW * 0.036))}px`;
    }

    domPanel.style.width = `${blockW}px`;
    domPanel.style.height = `${h}px`;

    const eye = domPanel.querySelector(".glass-dom-eyebrow");
    if (eye) {
      eye.style.left = `${padX}px`;
      eye.style.top = `${eyebrowY}px`;
      eye.style.fontSize = `${eyeSize}px`;
      eye.style.letterSpacing = "0.2em";
    }
    const h1 = domPanel.querySelector(".glass-dom-h1");
    if (h1) {
      h1.style.left = `${padX}px`;
      h1.style.top = `${eyebrowY + Math.max(24, 36 * Math.max(S, 0.56))}px`;
      h1.style.fontSize = `${hlSize}px`;
      h1.style.lineHeight = "0.97";
      h1.style.letterSpacing = "-0.045em";
    }
    const sub = domPanel.querySelector(".glass-dom-sub");
    if (sub) {
      sub.style.left = `${padX}px`;
      sub.style.top = `${subY}px`;
      sub.style.fontSize = `${Math.max(12, Math.min(18, 17 * S))}px`;
      sub.style.lineHeight = "1.48";
    }
    const acts = domPanel.querySelector(".glass-dom-actions");
    if (acts) {
      acts.style.left = `${padX}px`;
      acts.style.top = `${btnY}px`;
      acts.style.gap = `${Math.max(18, 26 * S)}px`;
    }
    if (btnOpen) {
      btnOpen.style.width = `${pillW}px`;
      btnOpen.style.height = `${pillH}px`;
      btnOpen.style.fontSize = `${Math.max(12, 14.5 * Math.max(S, 0.72))}px`;
    }
    if (btnPaper) {
      btnPaper.style.fontSize = `${Math.max(12, 14.5 * Math.max(S, 0.72))}px`;
    }
    const fl = domPanel.querySelector(".glass-dom-foot-l");
    const fr = domPanel.querySelector(".glass-dom-foot-r");
    if (fl) {
      fl.style.left = `${padX}px`;
      fl.style.bottom = `${Math.max(18, 28 * S)}px`;
      fl.style.fontSize = `${footSize}px`;
    }
    if (fr) {
      fr.style.right = `${padX}px`;
      fr.style.bottom = `${Math.max(18, 28 * S)}px`;
      fr.style.fontSize = `${footSize}px`;
    }
  }

  // ---------------------------------------------------------------------------
  // Cut pattern definition (exact Facet coordinates, drifts + cursor push)
  // ---------------------------------------------------------------------------
  const BASE_PTS = {
    TL:  { x: 0,     y: 0,    mx: false, my: false },
    TR:  { x: 1,     y: 0,    mx: false, my: false },
    BR:  { x: 1,     y: 1,    mx: false, my: false },
    BL:  { x: 0,     y: 1,    mx: false, my: false },
    tAB: { x: 0.22,  y: 0,    mx: true,  my: false, px: 0.4, wx: 0.46 },
    tBC: { x: 0.515, y: 0,    mx: true,  my: false, px: 1.9, wx: 0.37 },
    tCE: { x: 0.84,  y: 0,    mx: true,  my: false, px: 3.1, wx: 0.53 },
    bAD: { x: 0.34,  y: 1,    mx: true,  my: false, px: 1.1, wx: 0.42 },
    bDE: { x: 0.865, y: 1,    mx: true,  my: false, px: 4.2, wx: 0.34 },
    J0:  { x: 0.385, y: 0.72, mx: true,  my: true,  px: 0.8, py: 2.1, wx: 0.44, wy: 0.36 },
    J1:  { x: 0.48,  y: 0.62, mx: true,  my: true,  px: 2.4, py: 0.5, wx: 0.39, wy: 0.49 },
    J2:  { x: 0.716, y: 0.49, mx: true,  my: true,  px: 4.0, py: 3.3, wx: 0.51, wy: 0.41 },
  };

  const CELLS_DEF = [
    { id: "A", verts: ["TL", "tAB", "J0", "bAD", "BL"], stagger: 0.03 },
    { id: "B", verts: ["tAB", "tBC", "J1", "J0"],       stagger: 0.06 },
    { id: "C", verts: ["tBC", "tCE", "J2", "J1"],       stagger: 0.09 },
    { id: "D", verts: ["J0", "J1", "J2", "bDE", "bAD"], stagger: 0.12 },
    { id: "E", verts: ["tCE", "TR", "BR", "bDE", "J2"], stagger: 0.15 },
  ];

  // Piece wrapper objects (nav + 5 shards)
  const pieces = [];
  function createPiece(id, isNav, stagger) {
    const group = new THREE.Group();
    const glassMat = makeGlassMaterial(0.55, true);
    const glassMesh = new THREE.Mesh(new THREE.BufferGeometry(), glassMat);
    const printMesh = new THREE.Mesh(new THREE.BufferGeometry(), isNav ? navPrintMat : panelPrintMat);
    glassMesh.userData.pieceId = id;
    printMesh.userData.pieceId = id;
    group.add(glassMesh, printMesh);
    rootGroup.add(group);
    return {
      id,
      isNav,
      stagger,
      group,
      glassMesh,
      printMesh,
      glassMat,
      // Hover spring state
      lift: 0, liftV: 0,
      tipX: 0, tipXV: 0,
      tipY: 0, tipYV: 0,
      irid: 0.55, envI: 1.0,
      // Shatter velocity & random tumble axis
      vel: new THREE.Vector3(),
      tumbleAxis: new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(),
      tumbleAngle: 2.0 + Math.random() * 1.6,
      center: new THREE.Vector2(),
    };
  }

  const navPiece = createPiece("NAV", true, 0.0);
  pieces.push(navPiece);
  CELLS_DEF.forEach((def) => pieces.push(createPiece(def.id, false, def.stagger)));

  function assignShatterVectors() {
    for (const p of pieces) {
      const dirX = p.isNav ? (Math.random() - 0.5) * 0.4 : (p.center.x / (blockW * 0.5 || 1));
      const dirY = p.isNav ? 0.85 : (p.center.y / (panelH * 0.5 || 1)) - 0.35;
      p.vel.set(
        dirX * (280 + Math.random() * 340) * S,
        dirY * (260 + Math.random() * 320) * S - 120 * S,
        (420 + Math.random() * 380) * S
      );
      p.tumbleAxis.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
      p.tumbleAngle = 2.0 + Math.random() * 1.6;
    }
  }

  // Normalized panel (0..1, y down) -> local panel 3D XY (y up, centered at 0,0)
  function panelNormToLocal(nx, ny) {
    const px = isPortrait ? ny : nx;
    const py = isPortrait ? nx : ny;
    return { x: (px - 0.5) * blockW, y: (0.5 - py) * panelH };
  }

  function rebuildNavGeometry() {
    const hw = blockW * 0.5;
    const hh = navH * 0.5;
    const r = 20 * S;
    const depth = 13 * S;
    const bevel = 2.6 * S;
    const pts = [
      { x: -hw, y: hh },
      { x: hw, y: hh },
      { x: hw, y: -hh },
      { x: -hw, y: -hh },
    ];
    const shape = makeRoundedShape(pts, r);
    const oldG = navPiece.glassMesh.geometry;
    const oldP = navPiece.printMesh.geometry;

    navPiece.glassMesh.geometry = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: true,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 3,
      curveSegments: 10,
    });
    const printGeo = new THREE.ShapeGeometry(shape, 10);
    const pos = printGeo.attributes.position;
    const uvs = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) {
      uvs[i * 2] = (pos.getX(i) + hw) / blockW;
      uvs[i * 2 + 1] = (pos.getY(i) + hh) / navH;
    }
    printGeo.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
    navPiece.printMesh.geometry = printGeo;
    navPiece.printMesh.position.z = depth + bevel + 0.35 * S;
    navPiece.center.set(0, 0);
    oldG.dispose();
    oldP.dispose();
  }

  function rebuildShards(elapsed, pointerNormPanel, pointerActive) {
    // Compute drifted + cursor-pushed points
    const P = {};
    for (const [k, def] of Object.entries(BASE_PTS)) {
      let x = def.x;
      let y = def.y;
      if (def.mx) x += Math.sin(elapsed * def.wx + def.px) * 0.03;
      if (def.my) y += Math.sin(elapsed * def.wy + def.py) * 0.05;
      if (pointerActive && (def.mx || def.my)) {
        const px = isPortrait ? pointerNormPanel.y : pointerNormPanel.x;
        const py = isPortrait ? pointerNormPanel.x : pointerNormPanel.y;
        const dx = x - px;
        const dy = y - py;
        const dist = Math.hypot(dx, dy);
        if (dist < 0.6 && dist > 1e-4) {
          const push = (1 - dist / 0.6) * 0.05;
          if (def.mx) x += (dx / dist) * push;
          if (def.my) y += (dy / dist) * push;
        }
      }
      if (def.mx && !def.my) x = Math.max(0.08, Math.min(0.92, x));
      if (def.mx && def.my) {
        x = Math.max(0.14, Math.min(0.88, x));
        y = Math.max(0.18, Math.min(0.86, y));
      }
      P[k] = panelNormToLocal(x, y);
    }

    const inset = 7 * S;
    const radius = 20 * S;
    const depth = 13 * S;
    const bevel = 2.6 * S;
    const hw = blockW * 0.5;
    const hh = panelH * 0.5;

    CELLS_DEF.forEach((def, idx) => {
      const piece = pieces[idx + 1];
      const rawPts = def.verts.map((name) => P[name]);
      const insetPts = insetPolygon(rawPts, inset);
      const c = centroid(insetPts);
      piece.center.set(c.x, c.y);

      const shape = makeRoundedShape(insetPts, radius);
      // Translate shape into shard-local coordinates around centroid c so hover tipping & tumble pivot naturally
      const localPts = insetPts.map((pt) => ({ x: pt.x - c.x, y: pt.y - c.y }));
      const localShape = makeRoundedShape(localPts, radius);
      const oldG = piece.glassMesh.geometry;
      const oldP = piece.printMesh.geometry;

      piece.glassMesh.geometry = new THREE.ExtrudeGeometry(localShape, {
        depth,
        bevelEnabled: true,
        bevelThickness: bevel,
        bevelSize: bevel,
        bevelSegments: 3,
        curveSegments: 8,
      });

      const printGeo = new THREE.ShapeGeometry(localShape, 8);
      const pos = printGeo.attributes.position;
      const uvs = new Float32Array(pos.count * 2);
      for (let i = 0; i < pos.count; i++) {
        const panelX = pos.getX(i) + c.x;
        const panelY = pos.getY(i) + c.y;
        uvs[i * 2] = (panelX + hw) / blockW;
        uvs[i * 2 + 1] = (panelY + hh) / panelH;
      }
      printGeo.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
      piece.printMesh.geometry = printGeo;
      piece.printMesh.position.z = depth + bevel + 0.35 * S;

      oldG.dispose();
      oldP.dispose();
    });
  }

  // ---------------------------------------------------------------------------
  // Floating "← Back" smoked-glass sliver (exact viewport fractions)
  // ---------------------------------------------------------------------------
  const sliverGroup = new THREE.Group();
  const sliverMat = makeGlassMaterial(0.35, false);
  sliverMat.envMapIntensity = 1.65;
  sliverMat.clearcoat = 0.92;
  sliverMat.color.setHex(0x22222a);
  const sliverMesh = new THREE.Mesh(new THREE.BufferGeometry(), sliverMat);
  sliverGroup.add(sliverMesh);
  scene.add(sliverGroup);

  let sliverScale = 0;
  let sliverTargetScale = 0;
  let sliverHovered = false;
  let sliverTipX = 0, sliverTipY = 0;

  function rebuildSliver() {
    const k = W / 1918;
    const cx = 0.212, cy = 0.242;
    const raw = [
      [0.145, 0.243],
      [0.252, 0.169],
      [0.285, 0.279],
      [0.151, 0.260],
    ].map(([fx, fy]) => ({
      x: (fx - cx) * W,
      y: -(fy - cy) * H,
    }));
    const shape = makeRoundedShape(raw, 16 * k);
    const oldG = sliverMesh.geometry;
    sliverMesh.geometry = new THREE.ExtrudeGeometry(shape, {
      depth: 11 * k,
      bevelEnabled: true,
      bevelThickness: 2.2 * k,
      bevelSize: 2.2 * k,
      bevelSegments: 3,
      curveSegments: 10,
    });
    sliverGroup.position.set((cx - 0.5) * W, (0.5 - cy) * H, 140 * k);
    oldG.dispose();
  }

  // ---------------------------------------------------------------------------
  // Pointer tracking, raycasting, tilt & shatter state machine
  // ---------------------------------------------------------------------------
  const pointer = { nx: 0, ny: 0, clientX: 0, clientY: 0, active: false, glowFade: 0 };
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const cursorPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  const cursorHit = new THREE.Vector3();
  let hoveredPiece = null;
  let rotX = THREE.MathUtils.degToRad(0.8);
  let rotY = THREE.MathUtils.degToRad(-1.2);

  // Mode: "assembling" (initial load or Back), "idle", "shattering", "shattered"
  let mode = "assembling";
  let modeClock = 0;

  function triggerShatter() {
    if (mode === "shattering" || mode === "shattered") return;
    mode = "shattering";
    modeClock = 0;
    assignShatterVectors();
    hero.classList.add("is-shattered");
    sliverTargetScale = 0;
    window.LittleArtistAnalytics?.track("hero_shatter_opened", { mode: "webgl" });
  }

  function triggerBack() {
    if (mode !== "shattered" && mode !== "shattering") return;
    termsView.classList.remove("is-visible");
    backBtn.classList.remove("is-visible");
    sliverTargetScale = 0;
    mode = "assembling";
    modeClock = 0;
  }

  if (btnPaper) btnPaper.addEventListener("click", triggerShatter);
  if (backBtn) {
    backBtn.addEventListener("click", triggerBack);
    backBtn.addEventListener("pointerenter", () => { sliverHovered = true; });
    backBtn.addEventListener("pointerleave", () => { sliverHovered = false; });
  }

  hero.addEventListener("pointermove", (e) => {
    const r = hero.getBoundingClientRect();
    pointer.clientX = e.clientX - r.left;
    pointer.clientY = e.clientY - r.top;
    pointer.nx = (pointer.clientX / r.width) * 2 - 1;
    pointer.ny = (pointer.clientY / r.height) * 2 - 1;
    pointer.active = true;
    ndc.set(pointer.nx, -pointer.ny);
  });

  hero.addEventListener("pointerleave", () => {
    pointer.active = false;
    hoveredPiece = null;
  });

  // Initial sizing & draw
  function handleResize() {
    updateCamera();
    drawPanelCanvas();
    drawNavCanvas();
    rebuildNavGeometry();
    rebuildSliver();
    rebuildShards(0, { x: 0.5, y: 0.5 }, false);
  }
  handleResize();
  window.addEventListener("resize", handleResize);
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      drawPanelCanvas();
      drawNavCanvas();
    });
  }

  // Project 4 panel/nav corners onto screen for exact CSS matrix3d homography
  const tmpCorner = new THREE.Vector3();
  function projectQuad(meshGroup, localW, localH, centerY, zOffset) {
    const hw = localW * 0.5;
    const hh = localH * 0.5;
    const corners = [
      [-hw, hh + centerY, zOffset],
      [hw, hh + centerY, zOffset],
      [hw, -hh + centerY, zOffset],
      [-hw, -hh + centerY, zOffset],
    ];
    return corners.map(([x, y, z]) => {
      tmpCorner.set(x, y, z);
      meshGroup.localToWorld(tmpCorner);
      tmpCorner.project(camera);
      return [(tmpCorner.x * 0.5 + 0.5) * W, (-tmpCorner.y * 0.5 + 0.5) * H];
    });
  }

  let lastTime = performance.now();
  let elapsed = 0;
  let rebuildAccum = 0;
  const REBUILD_STEP = 1 / 45;
  const qIdentity = new THREE.Quaternion();
  const qTumble = new THREE.Quaternion();

  function animate(now) {
    requestAnimationFrame(animate);
    const dt = Math.min(0.05, (now - lastTime) * 0.001);
    lastTime = now;
    elapsed += dt;
    modeClock += dt;

    // Smooth global tilt (0.3s exponential)
    const targetRotY = pointer.active ? THREE.MathUtils.degToRad(pointer.nx * 7 - 1.2) : THREE.MathUtils.degToRad(-1.2);
    const targetRotX = pointer.active ? THREE.MathUtils.degToRad(-pointer.ny * 5.5 + 0.8) : THREE.MathUtils.degToRad(0.8);
    const tiltLerp = 1 - Math.exp(-dt / 0.3);
    rotX += (targetRotX - rotX) * tiltLerp;
    rotY += (targetRotY - rotY) * tiltLerp;
    rootGroup.rotation.set(rotX, rotY, 0);

    // Cursor glow world position + fade
    cursorUniforms.uGlowStrength.value = 0.16 * pointer.glowFade;
    const targetFade = pointer.active && (mode === "idle" || mode === "assembling") ? 1 : 0;
    pointer.glowFade += (targetFade - pointer.glowFade) * (1 - Math.exp(-dt / 0.18));

    if (pointer.active) {
      raycaster.setFromCamera(ndc, camera);
      raycaster.ray.intersectPlane(cursorPlane, cursorHit);
      cursorUniforms.uCursorPos.value.copy(cursorHit);
    }

    // Raycast piece hover when idle
    if (pointer.active && mode === "idle") {
      raycaster.setFromCamera(ndc, camera);
      const targets = pieces.map((p) => p.glassMesh);
      const hits = raycaster.intersectObjects(targets, false);
      hoveredPiece = hits.length > 0 ? pieces.find((p) => p.id === hits[0].object.userData.pieceId) : null;
    } else if (mode !== "idle") {
      hoveredPiece = null;
    }

    // Rebuild drifting cut geometry ~45x/s while visible
    if (mode !== "shattered") {
      rebuildAccum += dt;
      if (rebuildAccum >= REBUILD_STEP) {
        rebuildAccum = 0;
        const pNorm = {
          x: Math.max(0, Math.min(1, pointer.clientX / W)),
          y: Math.max(0, Math.min(1, pointer.clientY / H)),
        };
        rebuildShards(elapsed, pNorm, pointer.active);
      }
    }

    // Shatter & assembly choreography
    if (mode === "shattering") {
      if (modeClock >= 0.28) termsView.classList.add("is-visible");
      if (modeClock >= 0.30) {
        backBtn.classList.add("is-visible");
        sliverTargetScale = 1;
      }
      if (modeClock >= 0.90) mode = "shattered";
    } else if (mode === "assembling") {
      if (modeClock >= 0.65) hero.classList.remove("is-shattered");
      if (modeClock >= 0.92) mode = "idle";
    }

    // Update each piece transform + spring hover (centered at each shard's true centroid!)
    const k = 170, c = 19;
    const baseZ = 0;
    for (const p of pieces) {
      const isHov = hoveredPiece === p;
      const targetLift = isHov ? (p.isNav ? 32 * S : 50 * S) : 0;

      // Tip edge nearest pointer away (max ±0.24 rad)
      let targetTipX = 0, targetTipY = 0;
      if (isHov && pointer.active) {
        const localHit = cursorHit.clone();
        rootGroup.worldToLocal(localHit);
        const cxWorld = p.isNav ? 0 : p.center.x;
        const cyWorld = p.isNav ? navCenterY : panelCenterY + p.center.y;
        const rx = (localHit.x - cxWorld) / (blockW * 0.22);
        const ry = (localHit.y - cyWorld) / (panelH * 0.25);
        targetTipY = THREE.MathUtils.clamp(rx, -1, 1) * 0.24;
        targetTipX = THREE.MathUtils.clamp(-ry, -1, 1) * 0.24;
      }

      // Semi-implicit spring integration
      p.liftV += ((targetLift - p.lift) * k - p.liftV * c) * dt;
      p.lift += p.liftV * dt;
      p.tipXV += ((targetTipX - p.tipX) * k - p.tipXV * c) * dt;
      p.tipX += p.tipXV * dt;
      p.tipYV += ((targetTipY - p.tipY) * k - p.tipYV * c) * dt;
      p.tipY += p.tipYV * dt;

      // Material sheen lerp
      const tIrid = isHov ? 1.0 : 0.55;
      const tEnv = isHov ? 1.9 : 1.0;
      p.irid += (tIrid - p.irid) * (1 - Math.exp(-dt / 0.14));
      p.envI += (tEnv - p.envI) * (1 - Math.exp(-dt / 0.14));
      p.glassMat.iridescence = p.irid;
      p.glassMat.envMapIntensity = p.envI;

      const restX = p.isNav ? 0 : p.center.x;
      const restY = p.isNav ? navCenterY : panelCenterY + p.center.y;

      if (mode === "shattering" || mode === "shattered") {
        const localT = Math.max(0, Math.min(1, (modeClock - p.stagger) / 0.72));
        const e = easeInCubic(localT);
        const gravity = -560 * S * localT * localT;
        p.group.position.set(restX + p.vel.x * e, restY + p.vel.y * e + gravity, baseZ + p.vel.z * e);
        qTumble.setFromAxisAngle(p.tumbleAxis, p.tumbleAngle * e);
        p.group.quaternion.copy(qTumble);
        p.group.visible = localT < 1.0;
      } else if (mode === "assembling") {
        const localT = Math.max(0, Math.min(1, (modeClock - p.stagger) / 0.72));
        const e = easeOutBack(localT);
        const inv = 1 - e;
        const gravity = -420 * S * inv * inv;
        p.group.visible = true;
        p.group.position.set(restX + p.vel.x * inv * 0.65, restY + p.vel.y * inv * 0.65 + gravity, baseZ + p.vel.z * inv);
        qTumble.setFromAxisAngle(p.tumbleAxis, p.tumbleAngle * inv * 0.7);
        p.group.quaternion.copy(qTumble);
      } else {
        p.group.visible = true;
        p.group.position.set(restX, restY, baseZ + p.lift);
        p.group.quaternion.copy(qIdentity);
        p.group.rotation.set(p.tipX, p.tipY, 0);
      }
    }

    // Floating "← Back" glass sliver wobble + hover tilt
    sliverScale += (sliverTargetScale - sliverScale) * (1 - Math.exp(-dt / 0.18));
    sliverGroup.visible = sliverScale > 0.01;
    sliverGroup.scale.setScalar(sliverScale);
    const wobY = Math.sin(elapsed * 1.05) * 0.036;
    const wobX = Math.cos(elapsed * 0.88) * 0.03;
    const tSTipY = sliverHovered && pointer.active ? THREE.MathUtils.clamp((pointer.nx + 0.56) * 0.3, -0.14, 0.14) : 0;
    const tSTipX = sliverHovered && pointer.active ? THREE.MathUtils.clamp((-pointer.ny + 0.52) * 0.3, -0.14, 0.14) : 0;
    sliverTipY += (tSTipY - sliverTipY) * (1 - Math.exp(-dt / 0.15));
    sliverTipX += (tSTipX - sliverTipX) * (1 - Math.exp(-dt / 0.15));
    sliverGroup.rotation.set(0.08 + wobX + sliverTipX, -0.16 + wobY + sliverTipY, 0);

    // Mathematically lock the "← Back" label straight onto the 3D sliver front centroid
    if (backBtn && sliverGroup.visible) {
      sliverGroup.updateMatrixWorld(true);
      tmpCorner.set(0, 0, 11 * (W / 1918) + 2.5 * (W / 1918));
      sliverGroup.localToWorld(tmpCorner);
      tmpCorner.project(camera);
      backBtn.style.left = `${(tmpCorner.x * 0.5 + 0.5) * W}px`;
      backBtn.style.top = `${(-tmpCorner.y * 0.5 + 0.5) * H}px`;
      backBtn.style.transform = `translate(-50%, -50%) scale(${sliverScale.toFixed(3)})`;
    }

    // Update homography DOM overlays when idle
    if (mode === "idle" || (mode === "assembling" && modeClock > 0.62)) {
      rootGroup.updateMatrixWorld(true);
      const zSurf = 13 * S + 2.6 * S + 0.5 * S;
      const navQuad = projectQuad(rootGroup, blockW, navH, navCenterY, zSurf);
      const panelQuad = projectQuad(rootGroup, blockW, panelH, panelCenterY, zSurf);
      domNav.style.transform = homographyMatrix3d(blockW, navH, navQuad);
      domPanel.style.transform = homographyMatrix3d(blockW, panelH, panelQuad);
      domNav.style.opacity = "1";
      domPanel.style.opacity = "1";
      domNav.style.pointerEvents = "none";
      domPanel.style.pointerEvents = "none";
    } else {
      domNav.style.opacity = "0";
      domPanel.style.opacity = "0";
    }

    renderer.render(scene, camera);
  }

  // Trigger initial fly-in assembly vectors
  assignShatterVectors();
  requestAnimationFrame(animate);
}
