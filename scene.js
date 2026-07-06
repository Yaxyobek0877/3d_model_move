/* =========================================================================
 * scene.js — Three.js sahnasi, VRM avatarni yuklash va orqa fon boshqaruvi
 * Global (UMD) kutubxonalar: THREE, THREE_VRM, THREE.GLTFLoader, THREE.OrbitControls
 * ========================================================================= */

const App = (window.App = {
  vrm: null,        // joriy VRM avatar
  scene: null,
  camera: null,
  renderer: null,
  clock: null,
});

(function initScene() {
  const canvas = document.getElementById("three-canvas");

  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,               // shaffoflik uchun (orqa fon CSS qatlamidan ko'rinadi)
    antialias: true,
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setClearColor(0x000000, 0); // to'liq shaffof

  const scene = new THREE.Scene();

  // Kamera: avatarga yuzma-yuz, ko'krak balandligida
  const camera = new THREE.PerspectiveCamera(
    30,
    window.innerWidth / window.innerHeight,
    0.1,
    100
  );
  camera.position.set(0, 1.28, 2.6);

  const controls = new THREE.OrbitControls(camera, renderer.domElement);
  controls.target.set(0, 1.2, 0);   // ko'krak/yuz balandligiga qaraydi
  controls.enableDamping = true;
  controls.enablePan = true;
  controls.minDistance = 0.6;
  controls.maxDistance = 6;
  controls.update();
  App.controls = controls;

  // Yoritish
  const key = new THREE.DirectionalLight(0xffffff, 0.9);
  key.position.set(1, 1.2, 1.4);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0xffffff, 0.35);
  fill.position.set(-1, 0.6, 0.5);
  scene.add(fill);
  scene.add(new THREE.AmbientLight(0xffffff, 0.55));

  const clock = new THREE.Clock();

  App.scene = scene;
  App.camera = camera;
  App.renderer = renderer;
  App.clock = clock;

  window.addEventListener("resize", () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  // Render tsikli
  function loop() {
    requestAnimationFrame(loop);
    controls.update();
    const dt = clock.getDelta();
    if (App.vrm) App.vrm.update(dt); // spring bone / blendshape yangilash
    renderer.render(scene, camera);
  }
  loop();
})();

/* ---------------------- VRM yuklash ---------------------- */
App.loadVRM = function (url, onDone) {
  const loader = new THREE.GLTFLoader();
  loader.crossOrigin = "anonymous";

  setStatus("Avatar yuklanmoqda…", "warn");

  loader.load(
    url,
    (gltf) => {
      // Eskisini o'chiramiz
      if (App.vrm) {
        App.scene.remove(App.vrm.scene);
        App.vrm.dispose && App.vrm.dispose();
        App.vrm = null;
      }
      THREE_VRM.VRMUtils.removeUnnecessaryJoints(gltf.scene);

      THREE_VRM.VRM.from(gltf).then((vrm) => {
        App.scene.add(vrm.scene);
        vrm.scene.rotation.y = Math.PI; // kameraga yuzlanish
        App.vrm = vrm;
        frameAvatar(vrm); // model balandligiga qarab kamerani moslash
        tuneSpringBones(vrm, App.hairMode || "natural"); // soch clipping'ini kamaytirish
        setStatus("Avatar tayyor", "ok");
        onDone && onDone(vrm);
      });
    },
    undefined,
    (err) => {
      console.error(err);
      setStatus("Avatar yuklanmadi", "err");
      const es = document.getElementById("empty-state");
      if (es) es.classList.remove("hidden");
      const msg =
        "Avatar yuklanmadi. Internet aloqasini tekshiring yoki '.vrm fayl yuklash' orqali o'z modelingizni tanlang.";
      if (window.toast) window.toast(msg, "err", 5000);
      else alert(msg);
    }
  );
};

/* Yuklangan modelning bosh balandligiga qarab kamerani moslash */
function frameAvatar(vrm) {
  let headY = 1.35;
  try {
    const head = vrm.humanoid.getBoneNode(THREE_VRM.VRMSchema.HumanoidBoneName.Head);
    if (head) {
      const p = new THREE.Vector3();
      head.getWorldPosition(p);
      headY = p.y;
    }
  } catch (e) {}
  const targetY = headY - 0.15; // yuz/ko'krak orasi
  App.controls.target.set(0, targetY, 0);
  App.camera.position.set(0, targetY + 0.05, headY * 1.75);
  App.controls.update();
}

/* Soch/kiyim fizikasini sozlash (spring bones).
 * Namuna modelda stiffness = 0.5 (juda bo'sh) -> harakatda soch kiyimga kiradi.
 * "natural" = qattiqroq (clipping kam), "locked" = qotirilgan (umuman clipping yo'q). */
function tuneSpringBones(vrm, mode) {
  const sm = vrm.springBoneManager;
  if (!sm || !sm.springBoneGroupList) return;
  sm.springBoneGroupList.forEach((group) =>
    group.forEach((sb) => {
      if (sb._origStiffness === undefined) {
        sb._origStiffness = sb.stiffnessForce;
        sb._origGravity = sb.gravityPower;
        sb._origDrag = sb.dragForce;
      }
      if (mode === "locked") {
        sb.stiffnessForce = 6.0;
        sb.gravityPower = 0.0;
        sb.dragForce = 1.0;
      } else if (mode === "off") {
        sb.stiffnessForce = 8.0;
        sb.gravityPower = 0.0;
        sb.dragForce = 1.0;
      } else {
        // natural — bo'sh sochni qattiqlashtiramiz, tortishishni kamaytiramiz
        sb.stiffnessForce = Math.max(sb._origStiffness * 3, 1.6);
        sb.gravityPower = sb._origGravity * 0.6;
        sb.dragForce = Math.max(sb._origDrag, 0.45);
      }
    })
  );
}
App.hairMode = "natural";
App.setHairPhysics = function (mode) {
  App.hairMode = mode;
  if (App.vrm) tuneSpringBones(App.vrm, mode);
};

/* ---------------------- Orqa fon boshqaruvi ---------------------- */
const bgLayer = document.getElementById("bg-layer");

App.setBackgroundColor = function (hex) {
  bgLayer.style.background = hex;
};
App.setBackgroundImage = function (src) {
  bgLayer.style.background = `url("${src}") center/cover no-repeat`;
};
App.setBackgroundGradient = function (css) {
  bgLayer.style.background = css;
};

/* ---------------------- Status yordamchi ---------------------- */
function setStatus(text, kind) {
  const el = document.getElementById("status");
  el.textContent = text;
  el.className = "badge" + (kind && kind !== "err" ? " " + kind : "");
}
window.setStatus = setStatus;
