# Plot 28 House App v2

Node 22, Fastify 5, `pg` and PostgreSQL 14+; JavaScript ES modules throughout. One Node process serves `/api` and `web/`. Browse projects at `/`, version histories at `/project.html?p=plot-28`, and the database-backed walkthrough at `/viewer.html?p=plot-28&v=2`. Version 1 is the approved concept without electrical points. No Docker, bundler or frontend framework is required.

## Start

```sh
npm ci
DATABASE_URL='postgresql://user:password@localhost:5432/house_app' npm start
```

Use an existing empty database owned by the application role. Startup creates the two tables and seeds Plot 28 in a transaction. Only `DATABASE_URL` is required; `PORT` defaults to `3000`, listening on `0.0.0.0`. Environment files are not automatically loaded. Connections to non-local hosts use TLS with `rejectUnauthorized: false`, as specified; this does not verify the server certificate.

For this sandbox, open the Preview tab. Its configuration creates a separate local database over a Unix socket; PostgreSQL has no TCP listener. It never connects the preview to an external database.

## Use the app

1. Open a project card, then **Walk through latest** or a version’s **Open** link. Start at the front door. Walk with WASD/arrows, drag to look, or use the phone joystick and arrow pad. Overview shows the floors; the room menu jumps to a viewpoint.
2. The version picker swaps the saved model without a page reload or moving the camera. **Copy link** copies that saved version’s URL; opening it starts in viewing mode. If clipboard access is blocked, copy the address shown on screen.
3. Choose **Edit → Colours** to change any palette entry live. In **Furniture**, tap/click a piece (not a drag), or select its name in the list. The outline marks the selection. Direction buttons or arrow keys move it **0.5 ft along the plan axes**; rotate turns it 90° about its centre; Delete removes it. Original primitive pieces such as separate table legs remain separate selectable entries.
4. Enter a label and choose **Save as new version**. A new immutable snapshot is stored and selected automatically. Previously opened versions are never overwritten. Until saved, the unsaved indicator and leaving warning protect the local draft; refreshing, discarding or closing loses that draft.
5. Share after saving to include edits. Copying while unsaved shares the last saved model, not your local draft. If a save loses its response, check Project versions before retrying: the server may already have stored it.

**No sign-in or permissions yet: anyone with a link can view and save new versions. A share link opens viewing mode, but is not an access-control boundary. Do not deploy private projects publicly.**

Not built: sign-in and access control, a 2D editor, adding furniture, comments, approvals, and exports.

## Extract and check

```sh
npm run extract
npm run check
npm test
TEST_DATABASE_URL='postgresql://user:password@localhost:5432/throwaway_database' npm test
```

Database tests run only when `TEST_DATABASE_URL` is explicitly set. Use a **new throwaway database**: the tests initialize the schema and create test projects and versions. Without that variable the database suite is skipped.

Against an already running app backed by a **throwaway database**, run `npm run smoke` (default `http://127.0.0.1:3000`) or `SMOKE_URL=http://127.0.0.1:3001 npm run smoke`. It checks health, project/version reads, a version POST and exact read-back, original-version immutability, and all three HTML routes. **It creates and retains a new “Smoke test” version of Plot 28; never point it at shared or production data.** There is no compilation/build step; `npm run check` checks module syntax.

`reference/prototype.html` is immutable source input. Extraction runs its script inside a Node VM with Three.js and DOM stubs; no WebGL or CDN downloads are needed. It generates `web/engine/builders.js` from the original helper source, plus both JSON seeds. The VM is for this trusted prototype, not arbitrary uploaded JavaScript.

The count report compares AST call sites to grep-equivalent `name(` text occurrences, excluding declarations. These must match. Separate columns show executed calls (loops and helper internals expanded) and recorded top-level calls; these naturally differ from static counts.

## Scene format

Both seed files contain a scene directly, with schema `ops-v1` and feet as units. Version 1 has empty electrical arrays; version 2 includes all points and links.

- `ops`: source-ordered `[builder, {group, args, ...}]` tuples. Floor groups are `0`, `1`, `2`; `site` is the exterior group. Ungrouped `solid` collision operations have `group: null`.
- `furniture`: all builder calls inside `FM=true`, including raw primitives, with deterministic IDs. `order` is the index in `ops` **before which** the furniture call occurred; entries with the same order retain array order. Explicit furniture collision calls remain `solid` ops with `furniture: true`.
- Edited furniture has `edit: {x, z, rotation}`: offsets in feet and yaw in radians around the original piece’s bounding-box centre. Only furniture meshes/collisions are rebuilt on move/rotate/delete; the house, stairs, electrical objects and lights retain their identities. Deletion removes the entry; matching explicit primitive collision ops are ignored when their owning piece is gone.
- Material arguments use `{$material: {type, color, ...}}`; palette-derived colors are `@key`. Literal colors remain hex strings. Texture and vector arguments use `{$texture: "oakT"}` and `{$vector: [x,y,z]}`.
- Returned primitive mutations are retained in `transform` and `material`. The direct site polygon is a `mesh` operation with a geometry descriptor, not silently omitted.
- `surface` operations retain direct walkable-surface declarations. Helper-generated surfaces and collisions remain generated by their original helper.
- Rooms, viewpoints, point lights and electrical points/links are object arrays.

`buildHouse(THREE, scene, groups)` remains the untouched assembly used as a fidelity oracle in tests. Extraction also exports `createBuilders(THREE, root, data)`: an empty toolkit with the original textures and geometry/electrical helpers, without any house assembly. The viewer uses only that toolkit and replays `scene.ops` and `scene.furniture`, including direct site meshes, returned-mesh transforms, collision flags and furniture order. Every furniture mesh carries `userData.furnitureId`.

## Viewer

`web/engine/viewer.js` exports `createViewer(container, scene)`. It provides `setScene`, `goTo`, `setMode('walk'|'overview')`, `setFloor(0|1|2)`, `setElectrical('off'|'pts'|'wire')`, `setFurnitureVisible`, `setSeeThrough`, `setPalette(key, hex)`, `on` and `dispose`. The UI additionally uses `setLabelsVisible`, `setInput`, `spin`, `setEditMode`, `selectFurniture` and `setFurniture`.

`on('roomchange', fn)` receives `{name, subtitle, level, room}` and returns an unsubscribe function. Other events are `modechange`, `floorchange`, `electricalchange`, `scenechange`, `spinchange`, `selectionchange`, `furnituremove`, `furniturechange`, `input` and `error`. `setScene` and palette changes rebuild resources without moving the camera. `dispose` releases the animation loop, listeners, observer, canvas and GPU resources. Edits are in memory until explicitly saved through the API.

Walking, stairs, collisions, gravity, drag/keyboard controls, left-side touch joystick, overview orbit/pinch/wheel, electrical halos, label filtering and fans follow the prototype. The camera uses **50° in both modes**, as requested; the reference changes walking to 80°, so the viewer's walking framing is intentionally tighter. Pixel ratio is capped at 2. Phone controls avoid title overlap and keep the palette accessible; electrical panels scroll when space is limited.

The page shows loading, friendly errors and Retry. Three.js comes from the same jsDelivr version as the reference (0.160.0, ES-module build), and the font is Hanken Grotesk. Both require network access. The renderer requires WebGL.

## API

| Method | Route | Result |
| --- | --- | --- |
| GET | `/api/health` | `{ok:true}` after `SELECT 1` |
| GET | `/api/projects` | Array of `{slug,name,latest_version,latest_label}` |
| GET | `/api/projects/:slug` | Project fields plus version summaries, without scenes |
| GET | `/api/projects/:slug/versions/:n` | Full version row, including `scene` |
| POST | `/api/projects/:slug/versions` | `{label,scene}`; returns the full created version with HTTP 201 |

POST requires a nonempty label and `scene.ops` array. Bodies above 2 MiB are rejected with 413. All errors use `{error}`. Version allocation locks the project row in a transaction, so concurrent saves get distinct sequential numbers. Seeds use conflict-safe inserts and never overwrite existing versions. There is no authentication in this milestone; do not expose write access to untrusted users.

`work.log` records UTC start times, milestone completion, startup/readiness, version creation and errors as `Timestamp | INFO or ERROR | statement`. No database credentials or scene payloads are logged. There is no destructive down migration: back up a real database before applying schema changes. Re-running startup is idempotent.
