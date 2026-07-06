/* =========================================================================
 * rig.js — MediaPipe Holistic natijalarini Kalidokit orqali VRM suyaklariga
 *          bog'lash. Faqat KO'RINIB TURGAN qismlar avatarni boshqaradi:
 *          - qo'l kadrdan chiqsa -> o'sha qo'l joyida qoladi (block skip)
 *          - qorningizgacha ko'rinsa -> yuqori tana ishlaydi, oyoqlar rest'da
 *          - kaft ko'rinsa -> barmoqlar ishlaydi
 * Global: THREE, THREE_VRM, Kalidokit, App.vrm
 * ========================================================================= */

const clamp = Kalidokit.Utils.clamp;
const lerp = Kalidokit.Vector.lerp;

let oldLookTarget = new THREE.Euler();

/* Bitta suyakni aylantirish (silliq slerp bilan) */
function rigRotation(name, rotation = { x: 0, y: 0, z: 0 }, dampener = 1, lerpAmount = 0.3) {
  const vrm = App.vrm;
  if (!vrm) return;
  const bone = vrm.humanoid.getBoneNode(THREE_VRM.VRMSchema.HumanoidBoneName[name]);
  if (!bone) return;

  const euler = new THREE.Euler(
    rotation.x * dampener,
    rotation.y * dampener,
    rotation.z * dampener,
    rotation.rotationOrder || "XYZ"
  );
  const q = new THREE.Quaternion().setFromEuler(euler);
  bone.quaternion.slerp(q, lerpAmount);
}

/* Hips (tana markazi) pozitsiyasi */
function rigPosition(name, position = { x: 0, y: 0, z: 0 }, dampener = 1, lerpAmount = 0.3) {
  const vrm = App.vrm;
  if (!vrm) return;
  const bone = vrm.humanoid.getBoneNode(THREE_VRM.VRMSchema.HumanoidBoneName[name]);
  if (!bone) return;
  const vector = new THREE.Vector3(
    position.x * dampener,
    position.y * dampener,
    position.z * dampener
  );
  bone.position.lerp(vector, lerpAmount);
}

/* Xom yuz nuqtalaridan tabassum va qosh ko'tarilishini hisoblash.
 * (Kalidokit bularni bermaydi, shuning uchun o'zimiz hisoblaymiz.) */
function faceMetrics(lm) {
  if (!lm || lm.length < 300) return { smile: 0, open: 0 };
  const d = (a, b) => Math.hypot(lm[a].x - lm[b].x, lm[a].y - lm[b].y);
  const faceW = d(234, 454) || 1;   // yuz kengligi (yonoqlar)
  const faceH = d(10, 152) || 1;    // yuz balandligi (peshona–iyak)
  const mouthW = d(61, 291);        // og'iz kengligi (chap–o'ng burchak)
  const mouthOpen = d(13, 14) / faceH;

  // Tabassum: og'iz kengayg.  neytral ~0.34, tabassum ~0.45
  let smile = (mouthW / faceW - 0.34) / 0.11;
  smile = clamp(smile, 0, 1);
  smile *= clamp(1 - mouthOpen * 3.5, 0, 1); // keng ochilganda tabassumni kamaytiramiz

  // Og'iz burchaklari markazga nisbatan: yuqorida -> tabassum, pastda -> tumshaygan
  const cornerY = (lm[61].y + lm[291].y) / 2;
  const lipCenterY = (lm[13].y + lm[14].y) / 2;
  const cornerLift = (lipCenterY - cornerY) / faceH; // + yuqoriga, - pastga
  const frown = clamp(-cornerLift * 6, 0, 1);
  smile = clamp(smile + clamp(cornerLift * 4, 0, 0.5), 0, 1); // burchak ko'tarilsa tabassumni oshiramiz

  return { smile, open: mouthOpen, frown };
}

/* Yuz: ko'z, og'iz, tabassum, boshning egilishi + qorachiqlar.
 * gain — App.expGain orqali ifodalarni kuchaytirish (default 1.3) */
function rigFace(riggedFace, faceLandmarks) {
  const vrm = App.vrm;
  if (!vrm) return;
  const gain = App.expGain || 1.3;

  rigRotation("Neck", riggedFace.head, 0.7, 0.35);

  const bs = vrm.blendShapeProxy;
  const P = THREE_VRM.VRMSchema.BlendShapePresetName;
  // Xavfsiz o'rnatuvchi: noma'lum guruhlar (Surprised) uchun ham ishlaydi
  const setV = (name, target, sm = 0.5) => {
    if (!name) return;
    let prev = bs.getValue(name);
    if (prev === undefined || prev === null || isNaN(prev)) prev = 0;
    try {
      bs.setValue(name, clamp(lerp(prev, target, sm), 0, 1));
    } catch (e) {}
  };

  // --- KO'Z pirpirashi (chap/o'ng alohida) ---
  const blinkL = clamp((1 - riggedFace.eye.l) * gain, 0, 1);
  const blinkR = clamp((1 - riggedFace.eye.r) * gain, 0, 1);
  if (bs.getValue(P.Blink_L) !== undefined) {
    setV(P.Blink_L, blinkL, 0.55);
    setV(P.Blink_R, blinkR, 0.55);
  } else {
    setV(P.Blink, Math.max(blinkL, blinkR), 0.55);
  }

  // --- OG'IZ (vokal shakllari), kuchaytirilgan ---
  const m = riggedFace.mouth.shape;
  setV(P.A, m.A * gain, 0.6);
  setV(P.I, m.I * gain, 0.6);
  setV(P.U, m.U * gain, 0.6);
  setV(P.E, m.E * gain, 0.6);
  setV(P.O, m.O * gain, 0.6);

  // --- TABASSUM / MIMIKALAR (xom nuqtalar + Kalidokit brow) ---
  const met = faceMetrics(faceLandmarks);
  setV(P.Fun, met.smile * gain, 0.4);              // tabassum
  setV(P.Sorrow, met.frown * gain, 0.4);           // tumshaygan / g'amgin

  // Qosh: Kalidokit brow (+ ko'tarilish -> Surprised, - qovoq solish -> Angry)
  const brow = (riggedFace.brow || 0) * gain;
  setV("Surprised", clamp(brow * 3.0, 0, 1), 0.4); // noma'lum guruh (modelda bor)
  setV(P.Angry, clamp(-brow * 3.0, 0, 1), 0.4);

  // --- Qorachiqlar (ko'z qarashi) ---
  const lookTarget = new THREE.Euler(
    lerp(oldLookTarget.x, riggedFace.pupil.y, 0.4),
    lerp(oldLookTarget.y, riggedFace.pupil.x, 0.4),
    0,
    "XYZ"
  );
  oldLookTarget.copy(lookTarget);
  try {
    vrm.lookAt.applyer && vrm.lookAt.applyer.lookAt(lookTarget);
  } catch (e) {
    /* ba'zi modellarda lookAt bo'lmasligi mumkin */
  }
}

/* =========================================================================
 * animateVRM — har kadrda chaqiriladi. Har bir qism ALOHIDA tekshiriladi,
 * shuning uchun ko'rinmayotgan qism umuman yangilanmaydi (joyida qoladi).
 * ========================================================================= */
/* =========================================================================
 * applyFraming — "kamerada odam qanday ko'rinsa, model ham shunday" :
 * odamning kadrdagi MARKAZI va O'LCHAMIni avatarga ko'chiradi.
 *  - chapga/o'ngga siljisangiz  -> avatar ham siljiydi
 *  - yaqinlashsangiz/uzoqlashsangiz -> avatar kattalashadi/kichrayadi
 *  - yuqoriga/pastga             -> avatar ham
 * Yelka kengligi birinchi kadrda "neytral" deb kalibrlanadi.
 * ========================================================================= */
function applyFraming(results) {
  if (!App.followFraming || !App.vrm) return;

  const lm = results.poseLandmarks;
  const face = results.faceLandmarks;
  let cx, cy, size;

  if (lm && lm[11] && lm[12] && lm[11].visibility > 0.5 && lm[12].visibility > 0.5) {
    // Yelkalar (11 = chap, 12 = o'ng)
    const ls = lm[11], rs = lm[12];
    cx = (ls.x + rs.x) / 2;
    cy = (ls.y + rs.y) / 2;
    size = Math.hypot(ls.x - rs.x, ls.y - rs.y);
  } else if (face && face.length) {
    // Tana ko'rinmasa — yuz qutisidan foydalanamiz
    let minx = 1, maxx = 0, miny = 1, maxy = 0;
    for (const p of face) {
      if (p.x < minx) minx = p.x; if (p.x > maxx) maxx = p.x;
      if (p.y < miny) miny = p.y; if (p.y > maxy) maxy = p.y;
    }
    cx = (minx + maxx) / 2;
    cy = (miny + maxy) / 2;
    size = (maxx - minx) * 1.9; // yuzni yelkaga taxminan tenglashtirish
  } else {
    return;
  }

  // Birinchi barqaror kadrda neytral o'lchamni eslab qolamiz
  if (!App.frameBaseSize && size > 0.05) App.frameBaseSize = size;
  const base = App.frameBaseSize || 0.32;

  // Kamera oyna (mirror) qilingani uchun x teskari emas — markaz 0.5
  const nx = 0.5 - cx;                       // -0.5..0.5
  const ny = 0.5 - cy;                       // yuqoriga musbat
  const targetX = nx * 1.4;                  // gorizontal siljish kuchi
  const targetY = ny * 0.8;                  // vertikal siljish kuchi
  const targetScale = clamp(size / base, 0.6, 1.9);

  const s = App.vrm.scene;
  s.position.x = lerp(s.position.x, targetX, 0.15);
  s.position.y = lerp(s.position.y, targetY, 0.15);
  const sc = lerp(s.scale.x, targetScale, 0.12);
  s.scale.set(sc, sc, sc);
}

/* Kadrga moslashuvni asl holatga qaytarish */
App.resetFraming = function () {
  App.frameBaseSize = null;
  if (App.vrm) {
    App.vrm.scene.position.set(0, 0, 0);
    App.vrm.scene.scale.set(1, 1, 1);
  }
};

function animateVRM(results) {
  const vrm = App.vrm;
  if (!vrm) return;

  applyFraming(results);

  const faceLandmarks = results.faceLandmarks;
  const pose2D = results.poseLandmarks;
  // Holistic versiyalarida "world landmarks" nomi turlicha (poseWorldLandmarks / za / ea).
  // Topilmasa 2D landmark'larga qaytamiz -> qo'llar baribir harakatlanadi.
  const pose3D =
    results.poseWorldLandmarks || results.za || results.ea || pose2D;
  // Kamera oyna (mirror) qilingani uchun chap/o'ng almashtiriladi
  const leftHand = results.rightHandLandmarks;
  const rightHand = results.leftHandLandmarks;

  // Debug paneli uchun aniqlash bayroqlari
  App.detect = {
    face: !!faceLandmarks,
    pose: !!pose2D,
    left: !!leftHand,
    right: !!rightHand,
  };

  let riggedFace, riggedPose, riggedLeft, riggedRight;

  /* ---- YUZ (ko'rinsa) ---- */
  if (faceLandmarks) {
    try {
      riggedFace = Kalidokit.Face.solve(faceLandmarks, {
        runtime: "mediapipe",
        video: App.video,
      });
      if (riggedFace) rigFace(riggedFace, faceLandmarks);
    } catch (e) {
      console.warn("Face rig xato:", e);
    }
  }

  /* ---- TANA / QO'LLAR (yelka, tirsak) ---- */
  if (pose2D && pose3D) {
    try {
      riggedPose = Kalidokit.Pose.solve(pose3D, pose2D, {
        runtime: "mediapipe",
        video: App.video,
      });
      if (riggedPose) {
        rigRotation("Hips", riggedPose.Hips.rotation, 0.7, 0.3);

        // Framing yoqilgan bo'lsa siljishni u boshqaradi -> hips'ni qo'shmaymiz
        if (!App.followFraming) {
          rigPosition(
            "Hips",
            {
              x: riggedPose.Hips.position.x,
              y: riggedPose.Hips.position.y + 1,
              z: -riggedPose.Hips.position.z,
            },
            1,
            0.07
          );
        }

        rigRotation("Chest", riggedPose.Spine, 0.25, 0.3);
        rigRotation("Spine", riggedPose.Spine, 0.45, 0.3);

        // Qo'llar — tezroq javob berishi uchun lerp 0.4
        rigRotation("RightUpperArm", riggedPose.RightUpperArm, 1, 0.4);
        rigRotation("RightLowerArm", riggedPose.RightLowerArm, 1, 0.4);
        rigRotation("LeftUpperArm", riggedPose.LeftUpperArm, 1, 0.4);
        rigRotation("LeftLowerArm", riggedPose.LeftLowerArm, 1, 0.4);
      }
    } catch (e) {
      console.warn("Pose rig xato:", e);
    }
  }

  /* ---- CHAP QO'L / KAFT ---- (tana ko'rinmasa ham ishlaydi) */
  if (leftHand) {
    try {
      riggedLeft = Kalidokit.Hand.solve(leftHand, "Left");
      if (riggedLeft) {
        rigRotation("LeftHand", {
          z: riggedPose ? riggedPose.LeftHand.z : riggedLeft.LeftWrist.z,
          y: riggedLeft.LeftWrist.y,
          x: riggedLeft.LeftWrist.x,
        }, 1, 0.4);
        rigFinger("Left", riggedLeft);
      }
    } catch (e) {
      console.warn("Left hand rig xato:", e);
    }
  }

  /* ---- O'NG QO'L / KAFT ---- */
  if (rightHand) {
    try {
      riggedRight = Kalidokit.Hand.solve(rightHand, "Right");
      if (riggedRight) {
        rigRotation("RightHand", {
          z: riggedPose ? riggedPose.RightHand.z : riggedRight.RightWrist.z,
          y: riggedRight.RightWrist.y,
          x: riggedRight.RightWrist.x,
        }, 1, 0.4);
        rigFinger("Right", riggedRight);
      }
    } catch (e) {
      console.warn("Right hand rig xato:", e);
    }
  }
}

/* Barmoqlarni bog'lash (kaft ko'rinsa) */
function rigFinger(side, hand) {
  const parts = [
    "RingProximal", "RingIntermediate", "RingDistal",
    "IndexProximal", "IndexIntermediate", "IndexDistal",
    "MiddleProximal", "MiddleIntermediate", "MiddleDistal",
    "ThumbProximal", "ThumbIntermediate", "ThumbDistal",
    "LittleProximal", "LittleIntermediate", "LittleDistal",
  ];
  for (const p of parts) {
    const key = side + p;
    if (hand[key]) rigRotation(side + p, hand[key], 1, 0.3);
  }
}

window.animateVRM = animateVRM;
window.rigFace = rigFace;         // debug/test uchun
window.faceMetrics = faceMetrics; // debug/test uchun
