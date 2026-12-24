---
name: shotline
description: Drive Shotline Studio, the local three.js previs studio (http://127.0.0.1:8467/?live, code in ~/Views/Shotline-Studio) - block scenes with stylized actors, body actions, cameras, lenses, sound and effects; render stills, contact sheets and animatics in seconds; export AI reference packs (first/last frames, depth, masks) for video models; port a Blender or hand-made layout into it; add features to the studio itself. Use when the user mentions Shotline, the previs studio, blocking or camera design for a music video or film scene, a draft animatic before paid video generation, or wants a scene modeled, edited live in the browser, or exported as references.
---

# Shotline Studio

A browser previs studio the user built. The live project is shared: the user edits it in the browser at
`http://127.0.0.1:8467/?live` while agents edit it through MCP tools or `sl`. Every save bumps a revision;
writes with a stale revision are refused. All of it runs on this Mac: no account, no API key, no cost.

`STUDIO=~/Views/Shotline-Studio` (git, public: github.com/dimichgh/Shotline-Studio). Read `$STUDIO/README.md`
for the full tool list and the camera lab; this page is the working method.

## Drive it with sl

`sl` = `node $STUDIO/skill/sl.mjs` (prints JSON; starts the service if it is down).

| Need | Command |
|---|---|
| What is loaded | `sl status` (shots, timings, cast with actions) |
| Any MCP tool | `sl call <tool> '{json}'` (`sl tools` lists them) |
| Put a project file live | `sl load project.json` (backs up the live one to `studio/backups/`) |
| Keep the live edits | `sl save out.json` (do this before regenerating a project the user may have edited in the browser) |
| A still / a contact sheet | `sl frame 4.3 --out f.png`, `sl sheet 1.2,4.3,6.9 --cols 3 --out s.jpg` |
| The animatic with sound | `sl animatic --out film.mp4` (a 17.8 s, 1280 px cut renders in about 6 s) |
| References for a video model | `sl refs --out dir` (manifest.json + first/last/depth/mask per shot) |
| Camera risks | `sl review` (the axis check pairs each shot's first two actors: order items so the leads come first) |
| One wardrobe per scene | `sl wardrobe` (label shots with `scene`; reports a named actor whose look changes inside a scene) |
| After editing `dist/*.js` or the server | `sl restart`, then tell the user to reload the editor tab |

Add `--file project.json` to `frame`, `sheet`, `animatic`, `refs`, `review` to render a file in a private headless
session without touching the live project (use this while iterating; `sl load` when it is ready to show).

The MCP server (`node $STUDIO/mcp.js`, 36 tools) can also be registered in a project's `.mcp.json`; `sl` needs no
registration.

## The data model in one screen

- Meters, **+Y up, actors face +Z at yaw 0**, +X is the actor's left. Blender (Z up, figures facing -Y) maps as
  `(x, y, z) -> (x, z, -y)`. Check one overhead or wide frame after porting numbers.
- Project: `name, fps (24|25|30|60), aspect (16:9...), sensor (36), shots[]`. Shots are independent snapshots:
  `duration, from/to (camera), aim/endAim, lens/endLens (mm on a 36 mm gate), focus/endFocus, stop, ease
  (Smooth|Linear|Hold), set, light, items[], marks[], prompt, audio[], fx[]`, optional `cine` (camera lab: body,
  glass, stock, `temperature` white balance...), `street`.
- **World** set: any environment built from placed pieces. `world: {preset, pieces: [{kind, pos, yaw, scale, options}], base,
  fog, sky}`; a shot's own pieces are added to the preset's. Presets: `Winter city` (one map: square, market, rink, road and
  crossing, houses, quay, frozen river, footbridge, skyline; coordinates in `dist/env-presets.js`), `Christmas room`,
  `Empty lot`. Kits in `dist/env-*.js` (Basics, City, Winter, River, Rooms); list them with `sl call world_catalog`, place
  with `world_piece`. Every shot of a scene uses the same world, so backgrounds match across cuts. Only the 10 lights that
  matter most to the shot are lit. Look at a piece with `node skill/piece.mjs out.png "Market stall"`.
- **Play** tab: walk an actor with WASD, R records the walk as the shot's blocking (path and `turns`, facing at even times),
  Enter keeps it, F changes the view, G flies a free camera. **Cameras** tab: every camera of the shot live in one grid
  (`sl cameras` for a still of it); click one to make it the shot's camera.
- `stopAt` (0..1): an actor's body stops dead mid-move while the face plays on; `startAt` = `stopAt` holds that instant in a
  later cut. `jointKeys: [{at, values}]` moves arms over time (a raised hand, a wave), also after `stopAt`. `ice: {from, to, start, end}`: a clear coat of ice climbs the body (0 soles, 1 over the head).
- `lean: [{at, pitch, side}]` tips the whole body about its soles (degrees; pitch + forward, side + to the actor's right): a slip, a
  stumble, a skater's sway. `glide: true` carries an actor along the path without steps, as on skates (swing the legs with jointKeys).
  `hops: true`: a dancer who may leave the ground (up to 45 cm) without the check calling it a mistake; put the jumps in the path's y.
- Sets: Canyon, Studio, Plate, World, **Street** (a city street along X: road `street.road=[zNear,zFar]` default [-6, 2],
  snowy pavements `pavement` 4 m wide and `curb` 0.15 m high beyond each curb, facades with lit windows, street
  lamps that glow under Sunset and Moonlight). Lights: Sunset, Daylight, Moonlight. Night city: Street +
  Moonlight + `cine.temperature` about 4400 + a Snow fx.
- Items: Actor (face rig, hands with a wrist), Explorer, Lander, Rock, Wall, Crate. `pos/end/path` (equal time per
  segment), `yaw/endYaw`, `scale` (1 = eye at 1.64 m), `name`, `pose` (Idle, Walk, Run, Point, Wave, Reach, Crouch,
  Hands up, Palms), `mood` + `face` + `keys` (face keyframes at normalized time), `look`.
- **Looks** (`actor_look`): `{preset: "Mila"|"Nik"|"Default", ...overrides}`; fields skin, hair, eyes, coat, trim,
  trousers, shoes, scarf (or null), hat (beret, or null), gloves (or null = bare hands), hairStyle Short|Long|Bun,
  build Male|Female, freckles, earrings, coatLength 0.6 (jacket) to 1.25 (mid-calf). Colors are `#rrggbb`. Define a
  look once per scene in the generator and reuse it in every shot of the scene; label shots with `scene`.
- Face channels (-1..1): smile jaw purse brow inner asym squint wide blink lookX lookY tilt turn nod cheek flare winkL
  winkR sneer lipPress, and **press** (0..1: the front of the face flattens and spreads against a plane, as on glass).
- One **body action** per actor per shot (`actor_action`, `action_catalog` for defaults and bounds). Besides the
  stunt set (stairs, sprint, jump, throw, fights, parachute...):
  - **Glass bump**: walk `steps` toward an invisible glass `distance` m ahead, stop, `hesitate`, one slow upright
    step (`last`); the front toes stop 1 cm short of the glass (upright, toes reach further than the nose), the
    pelvis comes over the front foot and the straight body tilts about 4 degrees from the ankle, back heel rising,
    never a bend at the waist, until the face meets the glass and `press`es flat; then `back`
    (draw back), `palms` (both palms flat on the glass, fingers up), `hold` with `slide` (feel along it, meters,
    + = actor's left), then optionally `leave` (lower hands, turn `turn` degrees head first, walk `away`). Frost grows
    only from palm contact (handprints that frost outward); the glass is never drawn, only a guide line in the top view.
    For a real walk-into-glass, use `bump` 1 (arrives at walking speed, stops dead, the head snaps back, the body rocks
    back from the ankles), `press` about 0.2, `back` 1, `stare` (pause looking at the empty air), and `touches` N for
    the discovery: one hand first, fingertips then palm, the other joins on its own side, then both land together in
    N new places along the glass toward `slide` (|slide| = how far), always at one distance, never crossing the body;
    `hold` = the search time, about 0.5 s per touch; `push` seconds of pushing (foot braced back, leaning in, twice);
    `spread` (no touches): the palms slide apart to both sides, out and a little down, to see whether the glass ends;
    `glance` (s, with spread) lifts the eyes off the first hand in the pause toward `gaze` (degrees, + = actor's left),
    at someone far beyond the glass, then on to the other hand;
    `frost` 0 = nothing ever shows on the glass. A held slow press reads as leaning on the glass, not as bumping into
    it. Seen head-on, palms on glass read as "hands up": put the camera 25-30 degrees to the side. Missing settings
    in older projects take their defaults (frost on, the rest off).
  - **Turn**: head first, then shoulders and hips with `steps` small steps; optional `away`.
  - Both take `skip` (seconds into the action at the shot's start): give the same action to the actor in every shot
    of a sequence with `skip` = the shot's start, and the performance continues across the cuts. Set the shot's
    `duration` yourself and keep `fit` false, or the shot stretches to the whole action (the editor keeps their
    shots at the cut length when options change).
  - Use the camera lab's eye focus on close-ups of a moving face: `cine: {focusMode: "Eye", subject: <item>}`.
- Audio: Music/Dialogue/Ambience/Foley/Effects cues; a song window embeds as a Music `File` cue with a
  `data:audio/wav;base64,` source on shot 0 and plays across the cuts (crop the window with ffmpeg first).

## Method

1. **Port or block first, with existing features.** Write the project as a generator script in the film project
   (for example `tools/previs/scene.mjs` in the film's own folder): positions and cameras computed from the
   source, cut times as constants, validated with `dist/model.js` before writing. The gaps you hit are the feature
   list.
2. **Look before showing.** `sl sheet` at the beats, then a frame every 0.5 s of the animatic
   (`ffmpeg -vf fps=2,scale=320:-1,tile=6x6`). Check posture from the side for any walk or press, framing at each
   cut, continuity across cuts, the face at close-ups.
3. **Load it live** with `sl load` and give the user the URL: they can scrub, retime and edit in the browser.
   Before regenerating, `sl save` their version and diff it: browser edits are theirs.
4. **Hand off to video models** with `sl refs` (first/last frames per shot, depth, masks, the shot's prompt) or
   frames from `sl frame`. Turn stylized frames into photo first frames with an image model ("keep exactly its
   camera, framing and layout"), and name the stand-ins so they are not painted literally.

## Directing a scene (do this every time, in this order)

1. **Intent first.** For every shot write `intent` before placing anything: who looks at whom, who doesn't know, what each
   gesture reaches for, what must be seen, what is sharp, and the order of events through the scene. The list of claims is
   at the top of `dist/intent.js`.
2. **Never set a gaze by hand.** `gaze: [{at, target: "Name"}]` aims head and eyes. Someone who has left the frame stays in
   the scene (`hidden: true` if the camera would hit them), so there is something true to look at.
3. **One performance, several films.** Block the action once on one timeline, then cover it at least three ways with
   different ideas, not three lenses on one idea: whose moment is it, what does the other person not see, what is the
   smallest detail that tells it, what is the last image.
4. **`node cli.js check a.json[,b.json]`** measures the posed figures: gaze, reach, visibility, focus, order, distances, feet
   on the ground, overlaps, cuts. Nothing is shown to anyone while it says NOT READY. A mistake it misses becomes a new
   rule and a new planted mistake in `check-test.js`.
5. **Watch it at 3 to 4 frames a second yourself.** The check knows what was claimed, not whether it moves anyone.
6. **An independent reviewer** (a fresh agent, strongest model, high effort) gets the versions under neutral names with the
   story and the rules, not your preference. Fix what is right in the criticism, check again, then show the best one.

Effects in the scene itself: `shot.plastic` turns the world into glossy plastic from the ground up (`item.plastic` paces one
actor), `plastic.blink` makes a signal blink, `shot.steam` is 3D steam a moving camera can pass; fields at the top of
`dist/plastic.js`. Claims include `{shy: [a, b]}`: they never look at each other at the same moment. `shot.jump: true` marks a
cut where the set or light changes on purpose.

## Building a new environment

1. Reuse pieces; a preset is a list of them in `dist/env-presets.js` (a function is fine: `winterCity()`).
2. A missing piece goes in a kit: `{size, options: {defaults}, build(k, o)}`, drawn with `k.box/cyl/cone/ball/wedge/rod` in
   layers matte, satin, glow or glass, plus `k.light`, `k.walk` (surfaces to stand on) and `k.solid` (cannot walk through).
   No loose three.js meshes: the builder merges everything, which keeps an 830,000-triangle city at a few draw calls and
   the depth and motion passes correct.
3. Keep coplanar faces 5 mm apart, check each piece at eye level with an actor beside it, by night and by day.
4. Validation, the editor's pickers and the agent tools read the kits, so nothing else needs a change.

## Changing the studio

- Code is plain ES modules in `dist/` (served and hosted as the site: never put film files there). New lists
  live in `dist/world.js` (sets, lights, looks, street, frost); validation in `model.js` + `verifyWorld`;
  actions in `actions.js` (+ props in `stage.js`); the figure in `actor.js`; the scene in `scene.js`; UI in
  `app.js`; tools in `mcp.js`.
- Any new type, set or field must be added to validation, the MCP schema, the UI lists and the scene rebuild
  signature (`scene.js` rebuilds objects only when type, action, scale or look change).
- Overlays (frost, guides) must not write depth or IDs: transparent, `depthWrite:false`, `userData.overlay` (hidden
  in the geometry pass) or `userData.guide` (top view only).
- Iterate with `node cli.js frame|render file.json` (fresh server each run), then `npm test` (4 suites, every MCP
  tool through a real client, about 6 s). A new action must appear in `action-examples.js` (regenerates
  `dist/race.json` and `dist/stunts.json`) because the action test checks every action against the reels.
- Then `sl restart` for the live service. Commit with the GitHub no-reply identity
  (`git -c user.name=dimichgh -c user.email=1390164+dimichgh@users.noreply.github.com commit ...`), push only when
  the user asked, and remember the repo is public: no film files, names, emails or local paths.
