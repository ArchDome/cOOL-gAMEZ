# Aura Battle

**Play:** https://claude.ai/artifact/5V1C6mJqtJho1t2qMEHKzV

An expression battle. The game gives a prompt like "give your best smolder", and the camera scores your face live. Right now it's a **device test**: it checks that the camera and on-device face tracking work on your device and inside the artifact, and includes a working smolder meter.

## Controls
- **Start camera**, then pick a prompt (Best smolder, Villain glare, Totally shocked, Biggest grin).
- **Calibrate neutral:** hold a relaxed face for 2 seconds so scores fit your face.
- **Go!** gives a 3-2-1 countdown, then 3 seconds to hold the pose. Steadier poses score higher.
- **Use a selfie photo:** a fallback if the live camera is blocked. On phones and tablets it opens the camera app.
- **Copy report:** copies the device check, to paste back to Claude.

## How it works
- [MediaPipe Face Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/face_landmarker) (`@mediapipe/tasks-vision@0.10.14`, Apache-2.0) runs on the device: 478 landmarks plus 52 blendshape scores per frame. Nothing is uploaded.
- Each prompt is a recipe of blendshape targets and weights. The score is how close you get, measured from your calibrated neutral face.
- The WASM engine and the model ship with the artifact (`wasm/`, `models/`), with jsDelivr and Google storage as fallbacks. The model is `face_landmarker.task` renamed to `.wasm`, because artifacts only serve standard web file types.
- The binaries are gitignored. Fetch them with `npm run aura-assets` before testing or publishing.

## Publishing
Publish `index.html` with `files`: `wasm/vision_wasm_internal.js`, `wasm/vision_wasm_internal.wasm`, `models/face_landmarker.wasm`.

## Testing
`npm run test:aura` (also part of `npm test`) uses a fake camera. It checks that the bundled engine and model load, tracking runs, the recipes rank synthetic faces correctly, and the selfie fallback works. The fake camera has no face in it, so real expression scoring still needs a person in front of a device.
