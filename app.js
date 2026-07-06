/* =========================================================================
 * app.js — Kamera + MediaPipe Holistic + UI boshqaruvi
 * Global: Holistic, Camera (camera_utils), App, animateVRM
 * ========================================================================= */

// Namuna avatar (VRM 0.x). Ishlamasa — "​.vrm fayl yuklash" tugmasidan foydalaning.
const SAMPLE_VRM =
  "https://raw.githubusercontent.com/pixiv/three-vrm/v0.6.11/packages/three-vrm/examples/models/three-vrm-girl.vrm";

const video = document.getElementById("video");
const previewWrap = document.getElementById("preview-wrap");
App.video = video;

let holistic = null;
let camera = null;
let running = false;

/* ---------------------- MediaPipe Holistic ---------------------- */
function createHolistic() {
  const h = new Holistic({
    locateFile: (file) =>
      `https://cdn.jsdelivr.net/npm/@mediapipe/holistic@0.5.1675471629/${file}`,
  });
  h.setOptions({
    modelComplexity: App.modelComplexity ?? 2, // 2 = eng aniq (og'ir model)
    smoothLandmarks: true,
    refineFaceLandmarks: true,   // aniqroq ko'z/og'iz
    minDetectionConfidence: 0.6,
    minTrackingConfidence: 0.6,
  });
  h.onResults(onResults);
  return h;
}

function onResults(results) {
  drawGuides(results);
  if (window.animateVRM) window.animateVRM(results);
  updateTracking();
}

/* ---------------------- Toast bildirishnoma ---------------------- */
function toast(msg, kind = "", ms = 3200) {
  const box = document.getElementById("toasts");
  const el = document.createElement("div");
  el.className = "toast " + kind;
  el.textContent = msg;
  box.appendChild(el);
  setTimeout(() => {
    el.style.transition = "opacity .3s, transform .3s";
    el.style.opacity = "0";
    el.style.transform = "translateY(-10px)";
    setTimeout(() => el.remove(), 300);
  }, ms);
}
window.toast = toast;

/* ---------------------- Kuzatuv holati (HUD + chiplar) ---------------------- */
const hud = document.getElementById("hud");
const chipEls = {
  face: document.getElementById("track-face"),
  pose: document.getElementById("track-pose"),
  left: document.getElementById("track-left"),
  right: document.getElementById("track-right"),
};
function updateTracking() {
  const d = App.detect || {};
  for (const k in chipEls) chipEls[k].classList.toggle("on", !!d[k]);
  if (!hud.classList.contains("hidden")) {
    const cell = (label, on) =>
      `${label} <span class="${on ? "ok" : "no"}">${on ? "✓" : "✗"}</span>`;
    hud.innerHTML = [
      cell("Yuz", d.face),
      cell("Tana", d.pose),
      cell("Chap qo'l", d.left),
      cell("O'ng qo'l", d.right),
    ].join(" · ");
  }
}

/* ---------------------- Kamerani boshlash ---------------------- */
async function startCamera() {
  if (running) return;
  setStatus("Kamera ochilmoqda…", "warn");

  if (!holistic) holistic = createHolistic();
  if (App.resetFraming) App.resetFraming(); // neytral o'lchamni qayta kalibrlash

  try {
    camera = new Camera(video, {
      onFrame: async () => {
        await holistic.send({ image: video });
      },
      width: 960,   // yuqori ruxsat -> qo'l/barmoq aniqroq
      height: 720,
    });
    await camera.start();
    running = true;
    setStatus("Kuzatuv ishlayapti", "ok");
    document.body.classList.add("tracking");
    document.getElementById("btn-stop").disabled = false;
    toast("Kamera yoqildi — harakatlaning! 🎬", "ok");
  } catch (err) {
    console.error(err);
    setStatus("Kameraga ruxsat berilmadi", "err");
    toast("Kameraga kirish rad etildi. Brauzer sozlamalaridan ruxsat bering.", "err", 5000);
  }
}

function stopCamera() {
  if (camera) camera.stop();
  running = false;
  setStatus("To'xtatildi", "warn");
  document.body.classList.remove("tracking");
  document.getElementById("btn-start").disabled = false;
  for (const k in chipEls) chipEls[k].classList.remove("on");
}

/* ---------------------- Kamera oynasidagi guide chiziqlar ---------------------- */
const guides = document.getElementById("guides");
const gctx = guides.getContext("2d");

function drawGuides(results) {
  if (previewWrap.classList.contains("hidden")) return;
  guides.width = video.videoWidth || 640;
  guides.height = video.videoHeight || 480;
  gctx.clearRect(0, 0, guides.width, guides.height);

  const dot = (pts, color) => {
    if (!pts) return;
    gctx.fillStyle = color;
    for (const p of pts) {
      gctx.beginPath();
      gctx.arc(p.x * guides.width, p.y * guides.height, 2.2, 0, Math.PI * 2);
      gctx.fill();
    }
  };
  dot(results.poseLandmarks, "#4c8bf5");
  dot(results.leftHandLandmarks, "#3ddc84");
  dot(results.rightHandLandmarks, "#ffb454");
}

/* ============================ UI ============================ */
function $(id) { return document.getElementById(id); }

// Kamera
$("btn-start").onclick = startCamera;
$("btn-stop").onclick = stopCamera;

$("chk-preview").onchange = (e) => {
  previewWrap.classList.toggle("hidden", !e.target.checked);
};
$("chk-mirror").onchange = (e) => {
  previewWrap.classList.toggle("mirror", e.target.checked);
};
previewWrap.classList.add("mirror"); // default: mirror yoqilgan

// VRM yuklash
function loadAvatar(url) {
  App.loadVRM(url, () => {
    $("empty-state").classList.add("hidden");
    toast("Avatar tayyor ✓", "ok");
  });
}
const pickVrm = () => $("file-vrm").click();
$("btn-load-vrm").onclick = pickVrm;
$("es-load").onclick = pickVrm;
$("file-vrm").onchange = (e) => {
  const f = e.target.files[0];
  if (f) loadAvatar(URL.createObjectURL(f));
};
$("btn-sample").onclick = () => loadAvatar(SAMPLE_VRM);
$("es-sample").onclick = () => loadAvatar(SAMPLE_VRM);

// Yuz ifodasi kuchi + soch fizikasi
App.expGain = 1.3;
$("rng-exp").oninput = (e) => {
  App.expGain = parseFloat(e.target.value);
  $("exp-val").textContent = App.expGain.toFixed(1);
};
$("sel-hair").onchange = (e) => App.setHairPhysics(e.target.value);

// Aniqlik (MediaPipe model murakkabligi) — jonli o'zgaradi
App.modelComplexity = 2;
$("sel-accuracy").onchange = (e) => {
  App.modelComplexity = parseInt(e.target.value, 10);
  if (holistic) {
    holistic.setOptions({ modelComplexity: App.modelComplexity });
    toast("Aniqlik o'zgartirildi", "ok", 1800);
  }
};

// Kameradagidek joylashuv (siljish + masshtab)
App.followFraming = true;
$("chk-follow").onchange = (e) => {
  App.followFraming = e.target.checked;
  if (!e.target.checked) App.resetFraming();
};

// Debug HUD toggle
$("chk-hud").onchange = (e) => hud.classList.toggle("hidden", !e.target.checked);

// Orqa fon — tayyor ranglar/gradientlar
const SWATCHES = [
  { label: "Yashil (chroma)", css: "#0f8a3c" },
  { label: "Ko'k (chroma)", css: "#1f5fd8" },
  { label: "Kunbotar", css: "linear-gradient(135deg,#ff7e5f,#feb47b)" },
  { label: "Tun", css: "linear-gradient(160deg,#0f2027,#203a43,#2c5364)" },
  { label: "Neon", css: "linear-gradient(135deg,#7b2ff7,#f107a3)" },
  { label: "Studiya", css: "radial-gradient(circle at 50% 30%,#3a3f4b,#12141a)" },
];
const swWrap = $("bg-swatches");
SWATCHES.forEach((s, i) => {
  const el = document.createElement("div");
  el.className = "sw";
  el.style.background = s.css;
  el.title = s.label;
  el.onclick = () => {
    document.querySelectorAll(".sw").forEach((x) => x.classList.remove("active"));
    el.classList.add("active");
    App.setBackgroundGradient(s.css);
    $("chk-transparent").checked = false;
  };
  if (i === 0) el.classList.add("active");
  swWrap.appendChild(el);
});

$("bg-color").oninput = (e) => {
  App.setBackgroundColor(e.target.value);
  document.querySelectorAll(".sw").forEach((x) => x.classList.remove("active"));
  $("chk-transparent").checked = false;
};
$("btn-bg-image").onclick = () => $("file-bg").click();
$("file-bg").onchange = (e) => {
  const f = e.target.files[0];
  if (f) {
    App.setBackgroundImage(URL.createObjectURL(f));
    document.querySelectorAll(".sw").forEach((x) => x.classList.remove("active"));
  }
};
$("chk-transparent").onchange = (e) => {
  if (e.target.checked) {
    document.getElementById("bg-layer").style.background = "transparent";
    document.body.style.background = "#00b140"; // OBS chroma key uchun toza yashil
  } else {
    document.body.style.background = "#000";
    App.setBackgroundGradient(SWATCHES[0].css);
  }
};

// To'liq ekran
function toggleFullscreen() {
  if (!document.fullscreenElement) document.documentElement.requestFullscreen?.();
  else document.exitFullscreen?.();
}
$("btn-fullscreen").onclick = toggleFullscreen;
$("qb-full").onclick = toggleFullscreen;

// Panelni yig'ish / ochish
$("panel-collapse").onclick = () => document.body.classList.add("panel-hidden");
$("panel-open").onclick = () => document.body.classList.remove("panel-hidden");
$("qb-panel").onclick = () => document.body.classList.toggle("panel-hidden");

// Toza rejim (OBS uchun barcha boshqaruvni yashirish)
const toggleClean = () => {
  const on = document.body.classList.toggle("clean");
  if (on) toast("Toza rejim — chiqish uchun C bosing", "", 2500);
};
$("qb-clean").onclick = toggleClean;

// Tezkor mirror tugmasi (yon paneldagi bilan sinxron)
$("qb-mirror").onclick = () => {
  const chk = $("chk-mirror");
  chk.checked = !chk.checked;
  chk.dispatchEvent(new Event("change"));
  $("qb-mirror").classList.toggle("active", chk.checked);
};

// "C" tugmasi bilan toza rejim
window.addEventListener("keydown", (e) => {
  if ((e.key === "c" || e.key === "C") && !/input|select|textarea/i.test(e.target.tagName))
    toggleClean();
});

setStatus("Tayyor — kamerani yoqing", "warn");
