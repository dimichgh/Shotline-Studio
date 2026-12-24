# Shotline Studio 3.1

## Start the live studio

On this Mac, open Launch.command or run the commands below in this folder. The studio requires Node 22+, Google Chrome, and FFmpeg on PATH. The client renders with WebGL 2. Text-to-speech uses macOS say, or espeak-ng on other systems. The example includes embedded audio.

```sh
npm install
node configure.js
npm start
```

Open http://127.0.0.1:8467/?live for the shared project. The project selector opens the Beacon performance demo, the original Arrival project, and JSON import. The browser-only hosted version has local autosave, editing, audio import, playback and export. It does not connect to the local machine. Export or import a project JSON to move work between them.

The local service stores the current project in studio/live.json and each render in a new studio/renders subfolder. Local processes belonging to this machine can reach the loopback API. Set SHOTLINE_PORT and SHOTLINE_HOME consistently for other instances. The studio checks revision numbers on every save. Conflicting browser edits can be downloaded separately. The editor receives agent changes while paused with controls unfocused. The dedicated renderer uses a snapshot and reuses its Chrome session. Restart the service after changing renderer source.

## Body actions

Open the project menu and select 100 m or Action studies. Export a copy of the current project first if you want to keep it. The race has three runners with different starts and finishes. The 16-shot reel includes both sides of a choreographed exchange. The editable sources are dist/race.json and dist/stunts.json. Running node action-examples.js regenerates both files.

Select an Actor under Acting and choose Body action. One action runs per actor per shot, from the opening position along the opening yaw. Pitch, twist and limb targets come from the action. Pose and path restores the normal motion path. Set parameters first. Fit shot sets the duration to the longest active action. Frame whole action uses a three-quarter view with tracking for Sprint and Parachute. It saves the first camera as a take, then replaces the active camera settings. Sync action sounds creates editable cues. Use a new shot to continue into another action.

### Agent control

Read project_read and action_catalog. Call actor_action with the current revision and fields like the following. All times use seconds. Heights, travel and stair dimensions use meters.

```json
{"shot":0,"actor":0,"kind":"Sprint","options":{"distance":100,"finish":10.8,"delay":0.16,"lane":0},"frame":true,"sound":true,"fit":true}
```

Fit extends a short shot and preserves a longer one. Set fit to false to trim the performance at the cut. Lane changes the uniform and track details. Place each runner separately, spaced 1.22 meters across the track at scale 1. Read action_sample at shot seconds for the root in world meters, local rig targets, timing and event list. The shot camera and sound use the same normalized scene time. The clock field is derived from shot duration when validating. actor_action with kind None returns to ordinary blocking. Hand-authored and imported audio stays separate from the generated cues.

| Action | Model and controls |
| --- | --- |
| Stairs up / Stairs down | Generated treads with alternating support and swing. Set steps, rise, tread and period. Position is the floor datum at the first tread. |
| Sprint | Exponential acceleration fitted to distance and finish. Delay is included in the finish time. Runner continues through the line. |
| Jump / Jump rope | Ballistic flight using 9.81 m/s². Jump height is above the launch plane. Skipping cadence sets the airborne time. |
| Water entry / 5 m platform | Feet-first launch, gravity to the waterline, procedural submersion and spray. Position is at water level. |
| Throw | A ball follows the throwing hand until release then follows a gravity arc. Height means rise above release. |
| Prop recoil | Staged flash, light spill, arm and torso response. Use count and period. No projectile or target simulation. |
| Bar hang / Rope traverse / Rope climb | Fixed bar, horizontal rope with alternating grips, or vertical ascent. |
| Fall / Crawl | Backward fall or alternating hand and foot movement on all fours. |
| Stage fight / Fight reaction / Kung fu | Paired strike and reaction or a solo turning kick sequence. For the pair, match period and cycles, face the actors toward one another and start about 1.01 meters apart at unit scale. |
| Parachute | Aircraft exit, gravity before deployment, eased deceleration toward a fixed descent speed and landing. Height is measured above the landing plane. |

These are procedural blocking references. The leg and arm solvers clamp targets outside reach. Use scale 1 for the example timings and contacts. Sets and attached props are generated for the chosen action and share the owning actor's ID in geometry exports. The solver has no general collision detection, ragdoll, fluid or canopy simulation. The parachute and stunt timing cannot be used for real-world safety planning.

## Camera lab

Press C or click Camera lab. Try Camera study in the project selector after saving your work. The selector replaces the timeline. Scrub a draft, save a take, compare with the original using the wipe, then apply or cancel. The project has 29 body profiles, 35 lenses, 9 stock looks, 30 framings and 66 moves. These are illustrative simulations. Named hardware profiles have no manufacturer calibration. Night vision and thermal use visible light. A larger shutter angle spreads temporal samples across more of the frame interval. Increase motionSamples for smoother motion blur. Readout approximates rolling shutter in bands.

### Agent workflow

1. Read project_read and camera_catalog. Save the current setup with camera_take. Pass the latest revision into each edit.
2. Use camera_direct with the example below. Framing recomposes around the selected item and clears prior path keys. Set keepFov to preserve angle of view across a gate change. For independent manual focus, set focusMode to Manual.
3. Use camera_curve for a path. Each key needs at in normalized shot time, pos and aim in world meters. Optional in, out, aimIn and aimOut are absolute Bézier control points. Lens, focus and roll are optional. Stack motion over the path using moves. In camera_direct, duration is a relative weight or use explicit start and end in shot seconds for overlapping moves. Stored JSON intervals are normalized.
4. Use camera_coverage for alternate framings without extending the edit. Use camera_sample at shot-local seconds and camera_review to inspect composition, eye focus, possible obstructions, speed and axis changes. Review uses sampled times and approximate object bounds. Check flagged shots visually.
5. Export animatic_export for editorial review, ai_reference_export for drawings and shot prompts, or passes_export for dense controls.

```json
{"shot":0,"actor":0,"body":"ARRI ALEXA 35","glass":"Anamorphic 50","framing":"Medium close","focusMode":"Eye","shutter":144,"motionSamples":3,"readout":0,"moves":[{"name":"Orbit right","amount":23,"duration":3},{"name":"Dolly in","amount":0.31,"duration":2}]}
```

Install the Python dependencies once for control passes and the full integration test. Run from the project directory with Python 3.12.

```sh
python3.12 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
node cli.js catalog
node cli.js review dist/camera-demo.json
node cli.js render dist/camera-demo.json study.mp4 960
node cli.js passes dist/camera-demo.json study-layers 640
npm test
```

Use a fresh output folder. manifest.json records intrinsics K in row-major order and OpenGL view, world and projection matrices in column-major order. RGB includes grading and effects. Geometry uses the center shutter pose. Depth is axial float32 meters in NPY and millimeters in 16-bit PNG, with zero for missing depth. Object IDs start at 1. The environment is 0. Motion is geometric forward displacement and flow is a Farnebäck estimate from the rendered images. Both use Middlebury .flo in pixels, right and down positive, zero at cuts and the last frame. The validity mask checks projection bounds and does not test next-frame visibility. Fast motion, transparent effects, blur and rolling shutter can cause differences between RGB and geometry.

## Connect an agent

On macOS, run Codex.command or Claude.command from this folder. The Codex launcher supplies the server explicitly for this session. Claude Code may request project approval. You can also open this folder as a trusted project in your client. The setup script writes project-local .codex/config.toml and .mcp.json launchers with absolute paths. Rerun it after moving the folder. Trust the project and enable Shotline if the client prompts. No account-wide client settings are changed. A first MCP call starts the local service if necessary. The stdio command is node followed by the absolute path to mcp.js. Use a long tool timeout for rendering.

[Codex MCP configuration](https://developers.openai.com/codex/mcp/) · [Claude Code project servers](https://code.claude.com/docs/en/mcp)

Example direction for an agent

> Read the current Shotline project. In the first shot, change actor zero from concern to joy over three seconds. Add a short line of dialogue, reduce the music under speech and add falling snow. Show me frames at 0 and 3 seconds. Run continuity checks, render a 1280-wide MP4, export stems and give me the reference pack. Preserve the other shots.

Use project_read first. Shot and actor indices start at zero. Each edit returns the new revision. Supply that number with the next edit to guard against concurrent changes. project_create requires it and replaces the current timeline. project_read omits large media unless includeMedia is true. Do not write the elided placeholders back. timeline_edit changes only the supplied shot fields. Replacing arrays replaces their contents. The tests in test.js exercise all 36 tools through a real stdio client in a temporary project.

| Task | MCP tools |
| --- | --- |
| Read, create and edit | project_read, project_create, scene_create, timeline_edit |
| Body actions | action_catalog, actor_action, action_sample |
| Blocking and acting | actor_add, actor_set_pose, actor_animate, face_keyframe |
| Optics and staging | camera_create, camera_set_lens, camera_rack_focus, camera_follow_actor, lighting_set |
| Camera lab | camera_catalog, camera_direct, camera_curve, camera_sample, camera_take, camera_review, camera_coverage, passes_export |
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
npm install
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
World units are meters, +Y is up, and the default camera faces −Z. from and to give position, aim and endAim give world targets. Smooth uses cubic smoothstep, Linear has constant interpolation, Hold locks the camera. Roll and yaw are degrees. Sensor is horizontal millimeters. Lens, endLens are millimeters. Focus, endFocus are axial meters. Stop is the f-number. Blur approximates a thin lens using a screen-space depth buffer. Distortion is a radial sampling coefficient from −0.8 to 0.8, with overscan compensation. Vignette is 0–1. The depth-of-field estimates in optics use a circle of confusion equal to sensor width divided by 1200. A null far limit means infinity. Test framing with stills. Legacy continuity_check warnings are advisory, sampled before distortion, and do not evaluate occlusion.

Each item uses pos, end and optional intermediate path points, all XYZ triples. Motion interpolates by segment with equal time per segment. endYaw enables facing changes. Scale stays fixed. Overhead dragging moves the selected object. The Camera view supports drag to aim, wheel to change lens and Pick focus on frame. Imported plates are fixed, center-cropped backdrops. Remove unwanted objects under Scene. Plates have no inferred geometry or depth.

## Directing with images
Choose a shot and time, select Draw, then use Pen, Arrow, Path or Mask. Path projects onto the ground and animates the selected 3D object for the shot. Draw below the horizon from the start view for predictable blocking. Set the action text under Direction. Markup stays visible across the paused shot. The clean movie omits it by default. The time of each stroke is retained for reference extraction. Use Undo to restore both movement and strokes after an edit.

Give a downstream agent references/manifest.json and its relative asset folders. Each shot contains the action prompt, camera, cast, timing, first and last images, depth images, combined white-on-black mask, and paired clean and marked images at annotation times. Screen points are normalized XY from top left. Multiply at by shot duration for local seconds. Depth is 8-bit grayscale, near white, black at 50 meters and beyond. Use marked frames as instructions and clean frames as image conditioning. Keep overlays out of the finished video. Adapt these fields to the chosen model's input format. No footage is sent to a model by Shotline.

## Browser API
Use window.shotline.get() to read a copy, await window.shotline.replace(project) to validate and apply, seek(seconds), inspect(), frame(seconds, marked, width), depth(seconds, width), pack(), or await video(width) for an MP4 Blob. The Agent dialog accepts the same editable JSON. Where navigator.modelContext is supported the app registers read_previs, replace_previs, preview_previs and inspect_previs. Projects autosave to one browser-local slot. Download project JSON before changing devices or clearing storage.

The actors and effects are stylized previs assets. Optics are approximations. Large embedded projects and long renders consume more memory. The live API accepts up to 100 MiB per request. There is no built-in video generation service.

## Streets, looks and glass (3.2)

- **Street** set: a city street along X with an asphalt road (`street.road`, default z −6 to 2), snowy pavements beyond 0.15 m curbs, facades with lit windows and street lamps that glow under Sunset and Moonlight. Set it under Scene or with `lighting_set {"set":"Street","light":"Moonlight","street":{...}}`.
- **Looks**: `actor_look` gives an Actor a preset (Mila, Nik, Default) and overrides for skin, hair, eyes, coat, trim, trousers, shoes, scarf, beret, gloves, hair style (Short, Long, Bun), build (Male, Female), freckles, earrings and coat length. The Scene panel has a Look selector. Label shots of one place and time with `scene`; `node skill/sl.mjs wardrobe` reports any named actor whose look changes within a scene.
- **press** face channel (0–1) flattens and spreads the front of the face against a plane. **Palms** pose raises both palms flat, fingers up.
- **Glass bump** action: walk to an unseen glass, one slow upright step (the toes stop 1 cm short of the glass; the pelvis comes over the front foot and the straight body tilts about 4° from the ankle, back heel rising, never bending at the waist), face pressed flat (or, with `bump` 1, a real bump: it arrives at walking speed, stops dead, the head snaps back and the body rocks back from the ankles), draw back (`stare` adds a pause looking at the empty air), palms flat on the glass with an optional slide, or with `touches` N a search: one hand reaches first, fingertips then palm, the other joins on its own side, then both hands land together in N new places along the glass toward `slide` (how far), a little higher or lower, always at one distance in front of the actor, sidestepping (each landing leaves a frost handprint unless `frost` is 0); `push` adds seconds of pushing (a foot braced back, the body leaning its weight in, twice); without touches, `spread` slides the palms apart to both sides, that far each, to see whether the glass ends anywhere (the eyes follow one hand, then the other; `glance` seconds in the pause look up toward `gaze` degrees, at someone beyond the glass); then optionally turn away head first and walk off. Frost grows only from palm contact as handprints. The glass is never drawn; the top view shows a guide line. **Turn** action: head first, then shoulders and hips with small steps, optional walk away. Both accept `skip` to continue one performance across several shots; their shots keep their cut length when options change (use Fit shot to extend).
- `skill/sl.mjs` drives the live studio from a shell (`status`, `call`, `load`, `save`, `frame`, `sheet`, `animatic`, `refs`, `review`, `wardrobe`, `restart`) and `skill/SKILL.md` is the agent guide (installed as the `shotline` skill).

## Grounded movement

Actor and Explorer steps follow horizontal distance, scale and yaw on the timed path. Preserve the authored facing for lateral or backward moves. Use Run for longer strides and higher foot lift. An actor can wave while walking. A stationary character stays planted. Linked procedural Footsteps clips follow foot contacts inside the clip window. Set interval explicitly for a fixed rhythm. Imported recordings keep their original timing.

Foot placement assumes a flat stage at the authored root elevation. Vertical motion moves the whole rig. The solver does not infer stairs or obstacles from a plate. Manual leg and knee rotations are applied after the automatic solve and can move a foot away from its contact. Use zero leg offsets for locked contacts. Run node gait-test.js to check planted sole drift.

## License

MIT, see `LICENSE`. Bundled libraries keep their own licenses: three.js, lucide and mp4-muxer (`dist/*-LICENSE.txt`).
