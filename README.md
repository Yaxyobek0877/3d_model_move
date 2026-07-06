# 🎭 VKamera — 3D Avatar Virtual Camera

Turn your webcam into a **3D VTuber avatar** that mirrors your face, body and
hands in real time — then output it as a **virtual camera** for Zoom, Google
Meet, Discord, OBS and any other app.

Runs entirely in the browser. No install, no build step, no sign-up.

> Web-kamerangizni real vaqtda yuz, tana va qo'l harakatlaringizni takrorlaydigan
> **3D avatarga** aylantiradi va uni OBS orqali **virtual kamera** sifatida
> chiqaradi. (O'zbekcha qo'llanma pastda.)

---

## ✨ Features

- 🎥 **Real-time tracking** — face + body + hands (MediaPipe Holistic)
- 🧍 **VRM avatars** — the VTuber standard; load your own or use the built-in sample
- 😀 **Rich expressions** — blink (per-eye), mouth vowels, smile, surprise, sadness, anger
- 👋 **Partial visibility** — only what the camera sees drives the avatar:
  - Visible to the waist → only the upper body moves
  - Hand leaves the frame → that hand stays put
  - Palm visible → fingers animate
- 🪞 **Camera-matched framing** — move left/right, lean, or come closer and the
  avatar follows your position and scale
- 🖼️ **Backgrounds** — solid color, gradients, chroma green/blue, or your own image
- 💇 **Hair physics** — tunable spring bones (natural / locked / off) to avoid clipping
- 🎚️ **Accuracy control** — switch MediaPipe model complexity for speed vs precision
- 📷 **Virtual camera** — appears in every app via OBS Virtual Camera

## 🚀 Quick start

The camera only works over `http://localhost` (or `https`), so a tiny local
server is required.

### Easiest — `start.bat` (Windows)
Double-click **`start.bat`**. It launches a server and opens your browser at
`http://localhost:5500`. Requires [Python](https://www.python.org/downloads/).

### Manual
```bash
python -m http.server 5500
```
Then open **http://localhost:5500**.

> ⚠️ Opening `index.html` directly (`file://`) will **not** work — browsers block
> camera access. Always serve it over `localhost`.

## 🕹️ Usage

1. Click **Namuna avatar** (sample) or load your own `.vrm`.
2. Click **Kamerani yoqish** (start camera) → allow camera access.
3. Move around — the avatar mirrors you.
4. Pick a background, adjust expression strength / hair physics / accuracy.
5. Drag to orbit the camera; scroll to zoom.

| Shortcut | Action |
|----------|--------|
| `C` | Clean mode (hide all UI for OBS capture) |
| 🎬 button | Clean mode |
| ☰ button | Show / hide the side panel |
| ⛶ button | Fullscreen |

## 📷 Virtual camera with OBS

1. Install [OBS Studio](https://obsproject.com) (ships with OBS Virtual Camera).
2. `Sources → + → Window Capture` → select this browser window.
   Use clean mode (`C`) for a UI-free capture.
3. Optional chroma key: enable **Shaffof (OBS)** or a green background, then add
   `Filters → + → Chroma Key` in OBS.
4. `Controls → Start Virtual Camera`.
5. In Zoom / Meet / Discord, pick **OBS Virtual Camera** as your camera.

## 🧠 How it works

```
Webcam → MediaPipe Holistic → Kalidokit → three.js + three-vrm → <canvas> → OBS
        (face/pose/hand         (solve       (render VRM avatar)
         landmarks)              rig data)
```

Each body part is solved independently and guarded, so a missing part simply
freezes in place instead of breaking the rest — that is what makes partial
visibility (waist-up framing, off-screen hands) work smoothly.

## 🎯 Accuracy tips

Depth (Z axis) from a single webcam is inherently limited. To get the best
tracking (e.g. a hand reaching over the head):

- Keep the **Aniqlik** (accuracy) setting on **Aniq** (heavy model)
- Use **even lighting** on your face and hands
- Stand back so head + shoulders + hands all fit in frame
- Lower the accuracy setting if you see lag on a weaker machine

## 🧑‍🎨 Make your own avatar

Create a free `.vrm` avatar in a few minutes with
[VRoid Studio](https://vroid.com/en/studio), export it, and load it with the
**.vrm yuklash** button.

## 🗂️ Project structure

| File | Responsibility |
|------|----------------|
| `index.html` | Page layout + library includes |
| `style.css`  | UI styling |
| `scene.js`   | three.js scene, VRM loading, background, hair physics |
| `rig.js`     | Landmarks → VRM bones/expressions (partial-visibility logic) |
| `app.js`     | Camera, MediaPipe Holistic, UI wiring |
| `start.bat`  | One-click local server + browser (Windows) |

## 🛠️ Tech stack

[three.js](https://threejs.org) ·
[@pixiv/three-vrm](https://github.com/pixiv/three-vrm) ·
[MediaPipe Holistic](https://developers.google.com/mediapipe) ·
[Kalidokit](https://github.com/yeemachine/kalidokit)

All libraries load from CDN — nothing is bundled, so an internet connection is
needed on first load.

## 📜 Credits & licenses

- three.js, @pixiv/three-vrm, Kalidokit — MIT
- MediaPipe — Apache-2.0
- Sample avatar (`three-vrm-girl.vrm`) — from the
  [pixiv/three-vrm](https://github.com/pixiv/three-vrm) examples; used for demo
  purposes. Please provide your own model for production use.

This project's own code is released under the [MIT License](LICENSE).

---

## 🇺🇿 O'zbekcha qo'llanma

Web-kamerangizdagi yuz, tana va qo'l harakatlaringizni **3D avatar** takrorlaydi
va OBS orqali **virtual kamera** bo'lib Zoom, Meet, Discord va boshqa dasturlarda
ko'rinadi.

### Ishga tushirish
`start.bat` ni ikki marta bosing (Python kerak) — brauzer avtomatik ochiladi.
Yoki qo'lda: `python -m http.server 5500` → `http://localhost:5500`.

### Foydalanish
1. **Namuna avatar** yoki o'z `.vrm` faylingizni yuklang.
2. **Kamerani yoqish** → kameraga ruxsat bering.
3. Harakatlaning — avatar sizni takrorlaydi.
4. Orqa fon, yuz ifodasi kuchi, soch fizikasi, aniqlikni sozlang.

### Sozlamalar
- **Aniqlik** — sekin kompyuterda *Muvozanat*/*Tez* qiling
- **Soch fizikasi** — soch kiyimga kirsa *Qotirilgan*
- **Kameradagidek joylashuv** — avatar sizning kadrdagi o'rningizni takrorlaydi
- `C` tugma yoki 🎬 — toza rejim (OBS uchun)

### Maslahat
Bitta kamerada chuqurlik (qo'l bosh ortiga o'tishi) cheklangan — yaxshi yorug'lik
va biroz orqaroq turish aniqlikni oshiradi.
