# Shotline Studio 2

## Start the live studio

On this Mac, open Launch.command or run the commands below in this folder. The studio requires Node 22+, Google Chrome, and FFmpeg on PATH. The client renders with WebGL 2. Text-to-speech uses macOS say, or espeak-ng on other systems. The example includes embedded audio.

```sh
npm ci
node configure.js
npm start
```

Open http://127.0.0.1:8467/?live for the shared project. The project selector opens the Beacon performance demo, the original Arrival project, and JSON import. The browser-only hosted version has local autosave, editing, audio import, playback and export. It does not connect to the local machine. Export or import a project JSON to move work between them.

The local service stores the current project in studio/live.json and each render in a new studio/renders subfolder. Local processes belonging to this machine can reach the loopback API. Set SHOTLINE_PORT and SHOTLINE_HOME consistently for other instances. The studio checks revision numbers on every save. Conflicting browser edits can be downloaded separately. The editor receives agent changes while paused with controls unfocused. The dedicated renderer uses a snapshot and reuses its Chrome session. Restart the service after changing renderer source.

## Connect an agent

Open this folder as a project in Codex or Claude Code. The setup script writes project-local .codex/config.toml and .mcp.json launchers with absolute paths. Rerun it after moving the folder. Trust the project and enable Shotline if the client prompts. No account-wide client settings are changed. A first MCP call starts the local service if necessary. The stdio command is node followed by the absolute path to mcp.js. Use a long tool timeout for rendering.

[Codex MCP configuration](https://developers.openai.com/codex/mcp/) · [Claude Code project servers](https://code.claude.com/docs/en/mcp)

Example direction for an agent

> Read the current Shotline project. In the first shot, change actor zero from concern to joy over three seconds. Add a short line of dialogue, reduce the music under speech and add falling snow. Show me frames at 0 and 3 seconds. Run continuity checks, render a 1280-wide MP4, export stems and give me the reference pack. Preserve the other shots.

Use project_read first. Shot and actor indices start at zero. Each edit returns the new revision. Supply that number with the next edit to guard against concurrent changes. project_create requires it and replaces the current timeline. project_read omits large media unless includeMedia is true. Do not write the elided placeholders back. timeline_edit changes only the supplied shot fields. Replacing arrays replaces their contents. The tests in test.js exercise all 24 tools through a real stdio client in a temporary project.

| Task | MCP tools |
| --- | --- |
| Read, create and edit | project_read, project_create, scene_create, timeline_edit |
| Blocking and acting | actor_add, actor_set_pose, actor_animate, face_keyframe |
| Optics and staging | camera_create, camera_set_lens, camera_rack_focus, camera_follow_actor, lighting_set |
| Drawings | annotation_read, motion_path_apply |
| Sound and effects | dialogue_add, music_add, sound_place, effect_add |
| Review and output | frame_render, continuity_check, animatic_export, stems_export, ai_reference_export |

## Acting, sound and effects

Choose an Actor in Acting. Frame face positions the camera and enables subject tracking. Choose an expression, move the playhead, press Set key at playhead, then edit that key. Facial key times use fractions of shot duration. The 20 channels are smile, jaw, purse, brow, inner, asym, squint, wide, blink, lookX, lookY, tilt, turn, nod, cheek, flare, winkL, winkR, sneer and lipPress. Presets interpolate smoothly. The eight body poses accept joint offsets in degrees. Only the unhelmeted Actor has this facial rig.

Sound has Dialogue, Music, Ambience, Foley and Effects tracks. Select clips from the mixer or timeline. Generate dialogue with a system voice or import a recording. Assign an actor to drive mouth motion and spatial panning. Speech animation estimates mouth opening from short audio windows and rounding from the script. It does not perform phoneme alignment. Footsteps use the walk or run cadence when linked. Clip start is shot-relative seconds. Audio can cross cuts and is cropped at the end of the sequence. Gain and pan automation use clip-relative seconds. Duck is the fraction of music or ambience removed during dialogue. xyz is an optional fixed source. Use the loop flag to repeat imported files. Export gives a stereo master and five individual 48 kHz WAV files. The MP4 includes AAC when audio is active.

Effects offers rain, snow, smoke, embers, explosion, lightning, flare, flash, shake and grain. These are screen-space previs layers with shot-relative timing. Some include flashes. Depth maps describe the underlying 3D scene. Clean references exclude drawing overlays but retain effects.

```sh
node cli.js render dist/beacon.json beacon.mp4 1280
node cli.js stems dist/beacon.json stems
node cli.js pack dist/beacon.json pack.json
node unpack.js pack.json references
npm test
```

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

Each item uses pos, end and optional intermediate path points, all XYZ triples. Motion interpolates by segment with equal time per segment. endYaw enables facing changes. Scale stays fixed. Overhead dragging moves the selected object. The Camera view supports drag to aim, wheel to change lens and Pick focus on frame. Imported plates are fixed, center-cropped backdrops. Remove unwanted objects under Scene. Plates have no inferred geometry or depth.

## Directing with images
Choose a shot and time, select Draw, then use Pen, Arrow, Path or Mask. Path projects onto the ground and animates the selected 3D object for the shot. Draw below the horizon from the start view for predictable blocking. Set the action text under Direction. Markup stays visible across the paused shot. The clean movie omits it by default. The time of each stroke is retained for reference extraction. Use Undo to restore both movement and strokes after an edit.

Give a downstream agent references/manifest.json and its relative asset folders. Each shot contains the action prompt, camera, cast, timing, first and last images, depth images, combined white-on-black mask, and paired clean and marked images at annotation times. Screen points are normalized XY from top left. Multiply at by shot duration for local seconds. Depth is 8-bit grayscale, near white, black at 50 meters and beyond. Use marked frames as instructions and clean frames as image conditioning. Keep overlays out of the finished video. Adapt these fields to the chosen model's input format. No footage is sent to a model by Shotline.

## Browser API
Use window.shotline.get() to read a copy, await window.shotline.replace(project) to validate and apply, seek(seconds), inspect(), frame(seconds, marked, width), depth(seconds, width), pack(), or await video(width) for an MP4 Blob. The Agent dialog accepts the same editable JSON. Where navigator.modelContext is supported the app registers read_previs, replace_previs, preview_previs and inspect_previs. Projects autosave to one browser-local slot. Download project JSON before changing devices or clearing storage.

The actors and effects are stylized previs assets. Optics are approximations. Large embedded projects and long renders consume more memory. The live API accepts up to 100 MiB per request. There is no built-in video generation service.
