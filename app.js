/* ============================================================
   William Hinkley — personal site
   Hero flight ambience, scroll reveals, and the Flight Lab:
   a live boundary-adaptive boustrophedon swath planner.
   ============================================================ */

// ---------- small utilities ----------
const $ = (sel) => document.querySelector(sel);
$("#year").textContent = new Date().getFullYear();

console.log(
  "%c🛩️  You opened the console — I like you already.\n" +
    "This site is hand-rolled HTML/CSS/JS; the Flight Lab runs a real\n" +
    "boustrophedon coverage-path algorithm (see planBoustrophedon in app.js).\n" +
    "Let's talk: wihi1131@colorado.edu",
  "color:#4ade80;font-family:monospace;font-size:12px"
);

// ---------- nav ----------
const navbar = $("#navbar");
addEventListener("scroll", () => navbar.classList.toggle("scrolled", scrollY > 30));
$("#nav-toggle").addEventListener("click", () => $("#nav-links").classList.toggle("open"));
$("#nav-links").addEventListener("click", (e) => {
  if (e.target.tagName === "A") $("#nav-links").classList.remove("open");
});

// ---------- rotating hero roles ----------
const roles = [
  "Software Engineer",
  "Data Scientist",
  "Full-Stack SaaS Builder",
  "ML Pipeline Engineer",
  "Drone-Routing Geometry Nerd",
  "Ecologist Turned Engineer",
];
const rotator = $("#role-rotator");
let roleIdx = 0;
function typeRole(text, i = 0) {
  rotator.textContent = text.slice(0, i);
  if (i <= text.length) setTimeout(() => typeRole(text, i + 1), 55);
  else setTimeout(eraseRole, 2200);
}
function eraseRole() {
  const t = rotator.textContent;
  if (t.length) {
    rotator.textContent = t.slice(0, -1);
    setTimeout(eraseRole, 25);
  } else {
    roleIdx = (roleIdx + 1) % roles.length;
    typeRole(roles[roleIdx]);
  }
}
typeRole(roles[0]);

// ---------- scroll reveal ----------
const io = new IntersectionObserver(
  (entries) => entries.forEach((e) => e.isIntersecting && e.target.classList.add("visible")),
  { threshold: 0.12 }
);
document
  .querySelectorAll(".tl-item, .proj-card, .fact-card, .stratum, .skill-group, .flightlab-frame")
  .forEach((el) => {
    el.classList.add("reveal");
    io.observe(el);
  });

// ---------- animated stat counters ----------
const counterIO = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (!entry.isIntersecting) return;
    const el = entry.target;
    counterIO.unobserve(el);
    const target = +el.dataset.count;
    const t0 = performance.now();
    const dur = 1200;
    (function tick(now) {
      const p = Math.min((now - t0) / dur, 1);
      el.textContent = Math.round(target * (1 - Math.pow(1 - p, 3)));
      if (p < 1) requestAnimationFrame(tick);
    })(t0);
  });
}, { threshold: 0.5 });
document.querySelectorAll(".fact-num").forEach((el) => counterIO.observe(el));

// ============================================================
// HERO BACKGROUND — drifting field grid + wandering drones
// ============================================================
(function heroAmbience() {
  const cv = $("#hero-canvas");
  const ctx = cv.getContext("2d");
  let W, H;
  function resize() {
    W = cv.width = cv.offsetWidth * devicePixelRatio;
    H = cv.height = cv.offsetHeight * devicePixelRatio;
  }
  resize();
  addEventListener("resize", resize);

  const drones = Array.from({ length: 4 }, () => ({
    x: Math.random(), y: Math.random(),
    a: Math.random() * Math.PI * 2,
    s: 0.00018 + Math.random() * 0.00012,
    trail: [],
  }));

  function frame() {
    ctx.clearRect(0, 0, W, H);
    const g = 64 * devicePixelRatio;
    ctx.strokeStyle = "rgba(74,222,128,0.06)";
    ctx.lineWidth = 1;
    for (let x = 0; x < W; x += g) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 0; y < H; y += g) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

    drones.forEach((d) => {
      d.a += (Math.random() - 0.5) * 0.06;
      d.x += Math.cos(d.a) * d.s; d.y += Math.sin(d.a) * d.s;
      if (d.x < 0 || d.x > 1) { d.a = Math.PI - d.a; d.x = Math.max(0, Math.min(1, d.x)); }
      if (d.y < 0 || d.y > 1) { d.a = -d.a; d.y = Math.max(0, Math.min(1, d.y)); }
      d.trail.push([d.x, d.y]);
      if (d.trail.length > 90) d.trail.shift();

      ctx.beginPath();
      d.trail.forEach(([tx, ty], i) => (i ? ctx.lineTo(tx * W, ty * H) : ctx.moveTo(tx * W, ty * H)));
      ctx.strokeStyle = "rgba(251,191,36,0.16)";
      ctx.lineWidth = 1.4 * devicePixelRatio;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(d.x * W, d.y * H, 2.4 * devicePixelRatio, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(251,191,36,0.85)";
      ctx.fill();
    });
    requestAnimationFrame(frame);
  }
  frame();
})();

// ============================================================
// FLIGHT LAB — boundary-adaptive boustrophedon coverage planner
// ============================================================
(function flightLab() {
  const cv = $("#fl-canvas");
  const ctx = cv.getContext("2d");
  const hint = $("#fl-hint");
  const DPR = devicePixelRatio || 1;
  const PX_PER_M = 0.9; // canvas px (CSS) per simulated meter
  const SPRAY_MPS = 7;  // simulated drone ground speed

  let pts = [];          // boundary vertices (CSS px)
  let path = [];         // planned waypoints
  let planned = false;
  let flying = false;
  let progress = 0;      // distance flown along path (CSS px)
  let pathLen = 0;
  let segLens = [];
  let coverage = null;   // offscreen canvas of sprayed area

  function resize() {
    cv.width = cv.offsetWidth * DPR;
    cv.height = cv.offsetHeight * DPR;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    draw();
  }
  addEventListener("resize", resize);

  // ----- geometry -----
  function polygonArea(p) {
    let a = 0;
    for (let i = 0; i < p.length; i++) {
      const q = p[(i + 1) % p.length];
      a += p[i].x * q.y - q.x * p[i].y;
    }
    return Math.abs(a) / 2;
  }

  // The core: slice the polygon into lawnmower passes, alternating direction.
  function planBoustrophedon(poly, spacing) {
    const ys = poly.map((p) => p.y);
    const minY = Math.min(...ys), maxY = Math.max(...ys);
    const wps = [];
    let dir = 1;
    for (let y = minY + spacing / 2; y < maxY; y += spacing) {
      const xs = [];
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i], b = poly[(i + 1) % poly.length];
        if ((a.y <= y && b.y > y) || (b.y <= y && a.y > y)) {
          xs.push(a.x + ((y - a.y) / (b.y - a.y)) * (b.x - a.x));
        }
      }
      xs.sort((p, q) => p - q);
      const spans = [];
      for (let i = 0; i + 1 < xs.length; i += 2) spans.push([xs[i], xs[i + 1]]);
      if (!spans.length) continue;
      if (dir < 0) spans.reverse();
      spans.forEach(([x1, x2]) => {
        wps.push({ x: dir > 0 ? x1 : x2, y }, { x: dir > 0 ? x2 : x1, y });
      });
      dir *= -1;
    }
    return wps;
  }

  // spray layer, clipped to the field boundary so swaths never spill outside
  function makeCoverage() {
    coverage = document.createElement("canvas");
    coverage.width = cv.offsetWidth;
    coverage.height = cv.offsetHeight;
    const cctx = coverage.getContext("2d");
    cctx.beginPath();
    pts.forEach((p, i) => (i ? cctx.lineTo(p.x, p.y) : cctx.moveTo(p.x, p.y)));
    cctx.closePath();
    cctx.clip();
  }

  function computeSegLens() {
    segLens = [];
    pathLen = 0;
    for (let i = 0; i + 1 < path.length; i++) {
      const L = Math.hypot(path[i + 1].x - path[i].x, path[i + 1].y - path[i].y);
      segLens.push(L);
      pathLen += L;
    }
  }

  function pointAt(dist) {
    let d = dist;
    for (let i = 0; i < segLens.length; i++) {
      if (d <= segLens[i]) {
        const t = segLens[i] ? d / segLens[i] : 0;
        return {
          x: path[i].x + (path[i + 1].x - path[i].x) * t,
          y: path[i].y + (path[i + 1].y - path[i].y) * t,
          ang: Math.atan2(path[i + 1].y - path[i].y, path[i + 1].x - path[i].x),
        };
      }
      d -= segLens[i];
    }
    const last = path[path.length - 1];
    return { x: last.x, y: last.y, ang: 0 };
  }

  // ----- stats -----
  function fmt(n, unit) { return n.toLocaleString(undefined, { maximumFractionDigits: 1 }) + unit; }
  function updateStats() {
    if (pts.length < 3) {
      ["st-area", "st-passes", "st-dist", "st-time"].forEach((id) => ($("#" + id).textContent = "—"));
      $("#st-cov").textContent = "0%";
      return;
    }
    const areaM2 = polygonArea(pts) / (PX_PER_M * PX_PER_M);
    $("#st-area").textContent = fmt(areaM2 / 4046.86, " ac");
    if (planned) {
      const passes = new Set(path.map((p) => Math.round(p.y))).size;
      const distM = pathLen / PX_PER_M;
      $("#st-passes").textContent = passes;
      $("#st-dist").textContent = distM > 1000 ? fmt(distM / 1000, " km") : fmt(distM, " m");
      $("#st-time").textContent = fmt(distM / SPRAY_MPS / 60, " min");
      $("#st-cov").textContent = Math.round((Math.min(progress, pathLen) / (pathLen || 1)) * 100) + "%";
    }
  }

  // ----- drawing -----
  function drawGrid() {
    const w = cv.offsetWidth, h = cv.offsetHeight;
    ctx.fillStyle = "#0d130f";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "rgba(74,222,128,0.07)";
    ctx.lineWidth = 1;
    for (let x = 0; x < w; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
    for (let y = 0; y < h; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
  }

  function draw(dronePos) {
    drawGrid();
    if (coverage) ctx.drawImage(coverage, 0, 0, cv.offsetWidth, cv.offsetHeight);

    // boundary
    if (pts.length) {
      ctx.beginPath();
      pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
      if (pts.length > 2) ctx.closePath();
      ctx.fillStyle = "rgba(74,222,128,0.05)";
      if (pts.length > 2) ctx.fill();
      ctx.strokeStyle = "#4ade80";
      ctx.lineWidth = 2;
      ctx.setLineDash(planned ? [] : [6, 6]);
      ctx.stroke();
      ctx.setLineDash([]);
      pts.forEach((p) => {
        ctx.beginPath();
        ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
        ctx.fillStyle = "#4ade80";
        ctx.fill();
      });
    }

    // planned route
    if (planned && path.length) {
      ctx.beginPath();
      path.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
      ctx.strokeStyle = "rgba(251,191,36,0.4)";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 5]);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // drone
    if (dronePos) {
      const { x, y, ang } = dronePos;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(ang + Math.PI / 2);
      ctx.fillStyle = "#fbbf24";
      ctx.beginPath();
      ctx.moveTo(0, -9); ctx.lineTo(6, 7); ctx.lineTo(0, 3.5); ctx.lineTo(-6, 7);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      ctx.beginPath();
      ctx.arc(x, y, 14, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(251,191,36,0.35)";
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  // ----- flight animation -----
  let lastT = 0;
  function fly(t) {
    if (!flying) return;
    if (!lastT) lastT = t;
    const dt = (t - lastT) / 1000;
    lastT = t;
    progress += SPRAY_MPS * PX_PER_M * dt * 14; // 14x time-lapse
    const spacing = +$("#fl-spacing").value;
    const pos = pointAt(Math.min(progress, pathLen));

    // paint spray swath onto coverage layer
    const cctx = coverage.getContext("2d");
    cctx.beginPath();
    cctx.arc(pos.x, pos.y, spacing / 2, 0, Math.PI * 2);
    cctx.fillStyle = "rgba(34,197,94,0.16)";
    cctx.fill();

    draw(pos);
    updateStats();
    if (progress < pathLen) requestAnimationFrame(fly);
    else {
      flying = false;
      hint.textContent = "field covered ✓ — reset to draw another";
      hint.classList.remove("hidden");
    }
  }

  // ----- controls -----
  function canvasPoint(e) {
    const r = cv.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  cv.addEventListener("click", (e) => {
    if (planned) return;
    pts.push(canvasPoint(e));
    if (pts.length >= 3) {
      hint.textContent = "nice field — hit ▶ Plan flight";
    } else {
      hint.textContent = `${3 - pts.length} more point${pts.length === 2 ? "" : "s"} to close a field`;
    }
    draw();
    updateStats();
  });

  $("#fl-plan").addEventListener("click", () => {
    if (pts.length < 3) {
      hint.textContent = "drop at least 3 points first (or load the demo field)";
      hint.classList.remove("hidden");
      return;
    }
    if (flying) return;
    const spacing = +$("#fl-spacing").value;
    path = planBoustrophedon(pts, spacing);
    if (path.length < 2) return;
    planned = true;
    computeSegLens();
    progress = 0;
    makeCoverage();
    hint.classList.add("hidden");
    flying = true;
    lastT = 0;
    requestAnimationFrame(fly);
  });

  $("#fl-demo").addEventListener("click", () => {
    if (flying) return;
    const w = cv.offsetWidth, h = cv.offsetHeight;
    // an irregular Colorado-style field
    pts = [
      { x: 0.16, y: 0.22 }, { x: 0.46, y: 0.12 }, { x: 0.78, y: 0.2 },
      { x: 0.9, y: 0.5 }, { x: 0.72, y: 0.86 }, { x: 0.42, y: 0.9 },
      { x: 0.18, y: 0.68 }, { x: 0.09, y: 0.42 },
    ].map((p) => ({ x: p.x * w, y: p.y * h }));
    planned = false;
    coverage = null;
    hint.textContent = "demo field loaded — hit ▶ Plan flight";
    hint.classList.remove("hidden");
    draw();
    updateStats();
  });

  $("#fl-reset").addEventListener("click", () => {
    pts = []; path = []; planned = false; flying = false; progress = 0; coverage = null;
    hint.textContent = "click to drop boundary points";
    hint.classList.remove("hidden");
    draw();
    updateStats();
  });

  $("#fl-spacing").addEventListener("input", () => {
    if (planned && !flying) {
      // re-plan instantly with new swath width
      path = planBoustrophedon(pts, +$("#fl-spacing").value);
      computeSegLens();
      progress = 0;
      makeCoverage();
      draw();
      updateStats();
    }
  });

  resize();
})();
