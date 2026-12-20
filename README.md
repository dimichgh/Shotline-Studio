# Shotline
An agent-first 3D animatic editor. Open the hosted app or serve dist over localhost with `python3 -m http.server 8371 --directory dist`. The editor requires WebGL 2. MP4 export needs WebCodecs with H.264 encoding. Current Chrome on macOS was used for the sample.

## Agent workflow
Install Node 22+ and Google Chrome, then run these commands in the extracted directory. The CLI starts its own loopback server and temporary headless Chrome session. Render operations work without a hosted login or model API key.

```sh
npm ci
node cli.js demo film.json
node cli.js validate film.json
node cli.js inspect film.json
node cli.js frame film.json first.png 1280 0
node cli.js marked film.json markup.png 1280 1.25
node cli.js depth film.json depth.png 1280 1.25
node cli.js render film.json draft.mp4 1280
node cli.js pack film.json pack.json
node unpack.js pack.json references
```

Start with arrival.json. Clone a shot for each camera setup, replace items and directions, set duration and endpoints, then validate and inspect. Use an even width. The final two still-image arguments are width in pixels and absolute seconds. The CLI exits nonzero for invalid projects. Render a shot in isolation by setting shots to a one-element array. See dist/model.js for bounds, enums and defaults. All shots are independent snapshots. The browser + button copies the preceding end state.

## Camera and stage
World units are meters, +Y is up, and the default camera faces −Z. from and to give position, aim and endAim give world targets. Smooth uses cubic smoothstep, Linear has constant interpolation, Hold locks the camera. Roll and yaw are degrees. Sensor is horizontal millimeters. Lens, endLens are millimeters. Focus, endFocus are axial meters. Stop is the f-number. Blur approximates a thin lens using a screen-space depth buffer. Distortion is a radial sampling coefficient from −0.8 to 0.8, with positive values cropping corners to black. Vignette is 0–1. The depth-of-field estimates in optics use a circle of confusion equal to sensor width divided by 1200. A null far limit means infinity. Test framing with stills. Camera-axis and object-center warnings are advisory, sampled before distortion, and do not evaluate occlusion.

Each item uses pos, end and optional intermediate path points, all XYZ triples. Motion interpolates by segment with equal time per segment. Yaw and scale remain fixed. Overhead dragging moves the selected object. The Camera view supports drag to aim, wheel to change lens and Pick focus on frame. Imported plates are fixed, center-cropped backdrops. Remove unwanted objects under Scene. Plates have no inferred geometry or depth.

## Directing with images
Choose a shot and time, select Draw, then use Pen, Arrow, Path or Mask. Path projects onto the ground and animates the selected 3D object for the shot. Draw below the horizon from the start view for predictable blocking. Set the action text under Direction. Markup stays visible across the paused shot. The clean movie omits it by default. The time of each stroke is retained for reference extraction. Use Undo to restore both movement and strokes after an edit.

Give a downstream agent references/manifest.json and its relative asset folders. Each shot contains the action prompt, camera, cast, timing, first and last images, depth images, combined white-on-black mask, and paired clean and marked images at annotation times. Screen points are normalized XY from top left. Multiply at by shot duration for local seconds. Depth is 8-bit grayscale, near white, black at 50 meters and beyond. Use marked frames as instructions and clean frames as image conditioning. Keep overlays out of the finished video. Adapt these fields to the chosen model's input format. No footage is sent to a model by Shotline.

## Browser API
Use window.shotline.get() to read a copy, await window.shotline.replace(project) to validate and apply, seek(seconds), inspect(), frame(seconds, marked, width), depth(seconds, width), pack(), or await video(width) for an MP4 Blob. The Agent dialog accepts the same editable JSON. Where navigator.modelContext is supported the app registers read_previs, replace_previs, preview_previs and inspect_previs. Projects autosave to one browser-local slot. Download project JSON before changing devices or clearing storage.

The demo is silent. This is a blocking and lens simulation with stylized assets. No physical lens calibration, audio mix, model inference or cloud project sync is included. Long exports and image-heavy projects require more memory.
