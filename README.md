# OFFSET WORKS — Design to Track

A static, local-first workspace for the three original Offset apps. The app files remain independent and are never merged into one JavaScript namespace. Open the root URL and use the three tabs.

## Body Lab V16

Open the Body Lab tab and choose **Kit → V Wide** for a faceted widebody with twin canards. Select **Open blister** under Front wheel opening for an exposed tire, or start with **D Pro** for a chassis-mounted swan neck. Check lens relief under **Sculpt → Front overfenders**. Use **PBR** for woven or forged carbon. Verify landmarks and clearances on each imported car before transferring the modified assembly.

The recovered V16 also adds revised hood extractors, rear package geometry, countersunk hardware, body-contact reseating and scan refinements tested against BMW and Chevelle. Fit, fabrication and real aerodynamic performance remain unverified beyond visual and numerical checks.

## Workflow

1. **Wheels:** design a wheel. Select Front axle, Rear axle or Both axles in the workspace toolbar, then **Send to Body Lab**. The assembled wheel GLB is exported in meter scale and imported through Body Lab's native wheel-import path; the wheel's editable design stays in its original tab.
2. **Body Lab:** load your car, verify front/rear alignment, generate the bodykit and set wheel fitment. Click **Send to Wind Tunnel**. This makes three binary GLBs (stock host, cut/modified host, and complete kit including enabled wheel assemblies) in the same calibrated meter frame, +Y up and +Z forward. It does not download a ZIP or recenter parts independently.
3. **Wind Tunnel:** A contains the unmodified stock vehicle and B the modified host plus kit. Choose test conditions and run. Going back to Body Lab or Wheels preserves their state. Sending again replaces tunnel A/B but retains prior run-register history. This is a qualitative flow tool, not validated engineering CFD.

All handoffs occur locally through transferable ArrayBuffers over same-origin postMessage. No server-side model upload or API key is needed. Each destination loads on first use and remains mounted. Hidden rendering loops pause while the tab is inactive. Saving editable project JSON and downloading individual GLBs/ZIPs are still available; browser refresh/close is not a project save.

## Repository layout

```
index.html
shared/
  bridge.js
  shell.js
wheels/index.html
body/index.html
body/vendor/  # Manifold 4.0.0 JS, WebAssembly and Apache-2.0 license
tunnel/index.html
vercel.json
```

## Deploy on Vercel

Create a new repository (suggested: `Offset-Works`), extract this archive to its root, and commit every file with the folders intact. Import that repo in Vercel. Use Other framework, no build/install step, root output directory, no environment variables. The included `vercel.json` sets the static configuration. The three sub-app paths also work independently, but the root URL is what enables direct transfers. Do not open the root HTML using file://; the bridge needs an HTTP(S) same-origin website.

Local test: from the extracted folder run `python -m http.server 8000` and open `http://localhost:8000/`.

## Release synchronization

**Offset-Works main is the canonical production source.** Make and test app changes here, then merge to main. Each standalone repository has a GitHub Actions release workflow which pulls the canonical main every 15 minutes (and can be run manually with **Actions → Synchronize Offset Works release → Run workflow**). It copies the corresponding app, including application-local dependencies such as Body Lab’s Manifold JS/WASM, and shared resources, adjusting only relative shared asset paths for the standalone root. A manifest at `/offset-release.json` records the canonical commit and file SHA-256 hashes. Vercel deploys the resulting standalone main commit. Do not edit mirrored application code directly in standalone repositories; the sync refuses to overwrite any file that diverges from its last release manifest.

[Wheel Studio](https://offset-works-wheel-studio.vercel.app/) · [Body Lab](https://offset-body-lab.vercel.app/) · [Wind Tunnel](https://offset-wind-tunnel.vercel.app/) · [Combined workspace](https://offset-works.vercel.app/)

Standalone import/export continues to work independently; direct GLB handoffs remain exclusive to the shared-origin combined workspace.

## Original source snapshots

The apps were copied from the current `main` branch of the original public repositories and patched only for integration.

- Wheel Studio: [3b43725](https://github.com/Wastetoken/Offset-Works-Wheel-Studio/commit/3b43725dcfed78219693cee524a3971927a14a15)
- Body Lab V11: [d516a45](https://github.com/Wastetoken/Offset-Body-Lab/commit/d516a453d45f50838fda62210b0bc6e22693e76b)
- Wind Tunnel V2: [706219a](https://github.com/Wastetoken/Offset-Wind-Tunnel/commit/706219aeb382fbb65e77f19aa665d81f8776ac29)

## Browser integration check

- Renamed editable wheel to Bridge QA and selected front axle.
- Sent wheel; Body Lab showed Bridge-QA.glb selected in the front rim selector and Stock wheel in the rear.
- Switched back to Wheel Studio, verified the name persisted, and returned to Body Lab, verified the imported rim persisted.
- Sent Body Lab's BMW to Wind Tunnel; stock A and modified B plus kit loaded, rendered the assembled car, and switched A/B successfully.
- Syntax checks passed for each app and the shared bridge.

The test used the built-in BMW host and the browser desktop preview. This does not establish fit for every car, aerodynamic accuracy, or actual mobile GPU memory/performance. The combined workspace and standalone apps are deployed on Vercel.

## Assembly exports and wheel pivots

Body Lab groups the kit by physical assembly. The manifest maps each editable detail to its parent GLB. The fitted wheel files share the selected vehicle coordinate frame. The separate Game hubs ZIP uses metres and places each spin pivot at the origin. Set a stationary parent at `mountCanonical`, rotate the parent around Z by `staticRotationZRadians`, then rotate the child around local X. Keep these transforms separate when importing into a game.

Serve the entire body directory over HTTP, including the Manifold files in vendor. The solid fitting pass subtracts earlier shells from intersecting attachments, with primary skins first. Check `shellFit.unchecked` in kit-manifest.json for skipped solids. This pass covers generated panel shells. It does not certify clearances to the host, fasteners, wheel travel or moving components.

For a regression check, load the BMW benchmark with V Wide and export the kit. Expect 14 kit assemblies plus enabled wheels. Import a Wheel Studio GLB, set front offset to 65 mm and camber to −8°, then compare Fitted ZIP and Game hubs ZIP. Check the Wind Lab modified demo in Low view at 59 mm and f/14.6 with depth of field enabled.


## Edge-quality regression

- Aperture liners are continuous indexed rings driven by the same parameter stations as the actual fascia and fender apertures, instead of four plates that overlap at the corners. Hood vent rim and throat are closed sweeps; V Wide trim is offset in world-space millimetres along the measured opening.
- Fitting evaluates quarter-point and midpoint distances before triangulating both shell layers, retaining the existing 3 mm contact tolerance. Surface normals and UV edge charts are finished **after** solid fitting, with connected smoothing separated at sharp creases.
- Wheel holes and bevels use higher geometric resolution in normal design/export mode too; conforming dish subdivision avoids mismatched edge midpoints. Photo Studio uses progressive optical aperture sampling with a locked capture camera. Wind Lab's offscreen volumetric pass resolves supported MSAA color/depth before smoke compositing.
- Browser regression with the embedded BMW: 11 presets, 44 fender seams, 28,168 contact samples, zero above 3 mm (worst 2.74 mm). V Wide: 106 generated shells independently rebuilt with Manifold; 353 overlapping-bounds pairs, no invalid shell, largest residual intersection 0.07465 mm³. ZIP integrity and the GLB container lengths passed for all 18 exported GLBs.
- Contrasting stock Chevelle (game asset with upgrades excluded): S Touring, V Wide and R Time Attack all pass the same shoulder-contact limit; the original rear trailing terminal warnings remain, as does a maximum 1.111 mm³ residual intersection with the fascia upper mount. These are not silently treated as a universal fit pass. Body lab is an asset authoring tool, not fabrication validation.
- Run the included browser audit with Python Playwright installed and a Playwright Chromium browser (or set CHROMIUM_PATH). Start a local server with `python -m http.server 8000`; then run `python tests/body-edge-audit.py`. The optional `--vehicle path-to-car.glb` records contrasting-car warnings and exits nonzero if fit checks fail. Test results are local; no external model upload required.

## Evo X design study

In Body Lab → Kit, choose one of four complete setups. All use the loaded vehicle’s mounting rails, wheel openings and panel measurements. No donor meshes or textures are included.

- **Evo Club** widens the lower grille toward the chin and sets the brake ducts low. Open front arches, a shallow sill fold, rear gills and a high pedestal wing complete the package.
- **Evo Sprint** sets a short rectangular core below a broad painted brow. Its rear bumper has two horizontal outlets and a four-fin diffuser.
- **Evo Rally** narrows the grille toward the bottom and pairs it with slim arches, a raised rear sill end and a smaller wing. The bumper carries its own chin without a separate splitter.
- **Evo Track** sets the front extensions to 70 mm per side and the rear to 36 mm. It pairs louvered front panels with twin canards and a chassis-mounted wing.

Fascia style and Step shape remain editable independently. For a reference scene with multiple cars, isolate a single vehicle before importing. The generator expects one wheelbase per scan.

## Mobile editing

Choose a camera angle from the view selector. In Wheels, **Edit cut** converts the current pattern to editable points. **Fit** fills the drawing area with the selected cut. Drag points, pinch to zoom, drag empty space to pan, or use the arrow buttons to select close points. **Wheel** brings back the full face and controls. Use the Face panel to mirror, smooth, sweep, resize or nudge points. Turbine, Fork, Diamond and Twin slots replace the cutting pattern while retaining wheel dimensions. JSON stores the editable coordinates.

In Body Lab, choose **Scan map** to use the expanded tracing space. Choose another view to return to the panels. Wind Tunnel stacks its controls and results below the chamber on small screens.

Run `python tests/mobile-studios.py` with the repo served on port 8000 and Python Playwright installed. Set `OFFSET_URL` or `CHROMIUM_PATH` to override the defaults.

## Trunk-lid and canard fit

- Ducktail span is measured against the connected upper rear deck, not total vehicle width. Scan both sides and trace each rear-edge station; restrict chord to the connected mounting footprint and cap rise to the supported chord. The maximum span is 100% of the usable lid, with a small clearance at the seam. A traced deck outline can further limit the fit. Setback cannot select the lower bumper shelf. Unsupported decks are reported instead of extrapolated over lamps.
- All front and rear canard styles use a continuous aperture-free fascia attachment rail, a single formed blade and integrated mounting flange. The shape rises and sweeps rearward toward its tip. Reach and curvature are limited by measured chord, available solid fascia and conservative wheel clearance. No global fender-envelope displacement or separately overlapping rolled tip remains. Use Sculpt for fitted dimensions; these parts cannot be detached with arbitrary local translation.
- Browser checks on the BMW and a stock Chevelle cover V Wide ducktail (92% and 100% span), R Time Attack Original and maximum three-blade settings, including rear blades. At 100% span the measured usable width is 1.299 m and 1.569 m respectively. Independently reconstructed blade solids were valid; across the two-car tests and BMW preset sweep, 2,203 root samples on 64 blades were within 0.52 mm of the host fascia and 1.50 mm of the finished blade; minimum conservative wheel-plane clearance was 75.6 mm. The earlier rear-fender mounting warnings are separate, not part of this aero pass. No aerodynamic performance or moving-wheel clearance certification is implied.
- Run `python tests/aero-fit-audit.py --sweep` with the HTTP server and Playwright Chromium described above. Optionally supply `--vehicle path-to-car.glb`. The audit checks actual generated meshes, fascia and blade attachment distances, wheel-plane clearance, returned deck limits, and valid solids; it saves test-case views and numeric reports locally.

## Photo Studio V2.4: stable floor reflections

- Reflection rendering follows each jittered optical aperture sample via a reflected camera basis and world-space projection. The floor therefore no longer samples a frozen, offset screen-space reflection while the camera changes. The mirror target uses the supported RGBA16F MSAA level and resolves before a single-sample linear HDR filtering pass.
- Invalid half-float color samples from imported reflective materials are repaired from their finite local neighbors before forming a mip chain; valid highlights are retained. The floor's roughness selects a continuous filtered footprint rather than five widely displaced copies of a highlight. Bloom similarly uses a soft-knee HDR tent prefilter and continuous mip levels instead of sparse radial taps. The direct scene's materials and geometric details remain unchanged.
- Browser regression: R Time Attack BMW, Automotive setup, low front framing with floor visible, same camera/exposure. The old reflection contained cross-shaped repeated headlight/hardware highlights. The repaired 1116 × 744 preview retains the reflected grille, lamp rings and bumper geometry with no near-black outliers in the inspected lower-floor region (old: 85 near-black pixels in the corresponding region). Wheel Studio with floor enabled and Wind Tunnel with chamber retained both render the updated surface.
- Run `python tests/photo-reflection-audit.py --capture` after serving the repository root via HTTP. The test checks the actual canvas, reflection render targets, and optional 1600 × 1067 exported PNG. Software Chromium tests do not establish GPU throughput on real hardware.

## Wheel Studio: continuous CNC hub reflections

- The hub-to-spoke dish is a parametric radial surface, not a flat ring with arbitrarily averaged vertex normals. The editor and macro studio now use its exact per-fragment inverse-transpose normal, including the original machined bevel normals, before the PBR normal/clearcoat stages. The optical studio retains the same material roughness and machining detail.
- The underlying exported mesh now uses conforming, curvature-aware edge refinement and finer sampling at the hub/outer transition; the existing wheel recipe, disk thickness, bore, holes, offset and cutout shapes are preserved. On the deep-dish six-lug gold regression, centroid chord error on the front/back CNC face fell from 1.029 mm maximum / 0.112 mm mean to 0.149 mm maximum / 0.021 mm mean. The actual center cap is closed at its axis with axial normals and no zero-area cap triangles.
- Run `python tests/wheel-hub-audit.py --capture` against an HTTP-served repo for the gold six-lug and polished five-lug macro cases, geometric chord error, cap-axis normals, GLB export and optional 1600 px PNG. Inspect the rendered close-up as well as the numbers. Software Chromium results do not measure the performance of a user's GPU.

## Wheel Studio design controls

The first six tiles under **Face** load complete editable designs. Bronze twin, Circuit ten and Blade five use a smooth perimeter. Rally six, Split mesh and Deep five have drilled flanges and visible fasteners. The tiles retain the project name, nominal size, ET, lug pattern and requested bore. Use **Undo** to return to your previous build. The separate cut patterns below the tiles change the face without replacing the full finish recipe.

- **Face** controls the hub bowl, spoke arch and peak position, cut-wall shade, machined edge band, heel and tip flare, fork opening and marking. **Halves** controls the number of turned lip grooves. The smooth perimeter removes assembly drilling on the face and both flanges. Both options retain the three-component wheel model.
- **Hardware** adjusts the nut profile, diameter, height, pocket diameter, seat depth, lug rotation, relief holes and cap. Switch off **Install lug nuts** to inspect the counterbores. The seat depth measures inward from the hub deck. The counterbore leaves at least 4 mm under the seat. Check **Inspect** for the effective dimensions when the requested sizes conflict.
- The valve clock starts at six o’clock. Positive angles move toward three o’clock viewed from the front. The stem and seal follow the inner lip surface. The mount moves to the sloping outer shoulder when there is too little exposed ledge. The flush style has a fixed height.
- **Finish** selects a part. Choose a painted finish or switch **Surface texture** to Fine powder or Wrinkle powder to coat the current color. Adjust grain size, texture strength and coat roughness separately. The paint uses a dielectric base, tiled normal and roughness maps and a clearcoat normal. Editor, Photo Mode and GLB share the surface recipe. The material values are visual estimates.
- The GLB includes the editable design in its root metadata. The millimeter DXF separates lug through-bores, counterbores and relief drills. Neither output certifies a wheel for manufacture or vehicle use.

Run `python tests/wheel-design-audit.py --url http://127.0.0.1:8000/wheels/` with Python Playwright and Chromium. The same test accepts a standalone URL. The hub reflection check in `tests/wheel-hub-audit.py` includes the enlarged flat mounting pad.

## Wheel Studio macro finishing

- In **Face**, use **Inside radius** for the minimum tool radius on tight corners and **Window rounding** for the overall window shape. Both at zero give a pointed sketch. **Window chamfer** sets the width of the 45° edge on each side independently of **Hub & rim bevel**. The defaults are 3 mm inside radius and 1.2 mm chamfer. Short segments and narrow corners limit the cut. The DXF describes the face outline in 2D. Inspect the GLB for the edge profile.
- Existing designs pick up the finer powder relief at half the previous normal strength. The satin coat spreads reflections over a wider area. Bolt heads and washers use flat lands with a fine steel grain. The assembly circle moves inward if the lip would clip a washer. The lug PCD stays fixed.
- Photo Mode restores camera position before applying the focus distance. Wheel focus below one meter displays in millimeters. An imported metallic EPDM seal returns to a dielectric with roughness of at least 0.55. Look overrides stay local to Photo Mode.
- Studio and Ultra integrate the optical samples in linear HDR. A depth-aware filter fills gaps between aperture samples and bypasses the focal plane. Fast uses a pinhole preview. PNG capture has its own sample budget, including 64 rays on Ultra. The profiler reports one redraw.

Serve the repository over HTTP and run `python tests/wheel-macro-audit.py --capture --width 576` with Python Playwright, Chromium and Pillow for a reduced-size Ultra check. This size includes image checks for repeated edges and lettering sharpness. Omit `--width 576` for 3840 × 2560. The test reconstructs a custom three-spoke wheel from an older recipe and imports a 135 mm, f/16 macro look. Check the cap lettering and both defocused chrome rings in the resulting PNG. For the standalone app, pass its root URL with `--url`.

### Factory wheel accessories

Wheel Studio includes eight tire designs, twelve lug nut profiles, nine valve/TPMS profiles and a machined cap. All use original generated geometry and work in a fresh browser with no user asset files, uploads, IndexedDB library or source downloads. Catalog names describe visual styling; the parts are not manufacturer-certified scans or structural specifications. Legacy wheel recipes retain their catalog IDs and migrate to the built-in profile; recipe dimensions and finishes remain editable. Run `python tests/factory-hardware-audit.py` with a local web server and Chromium (set CHROMIUM_PATH if needed) to check all 30 choices, saved state, GLB export and mobile UI.

### Body Lab V17 — construction details

- Hood ventilation offers recessed louvers, twin slots, NACA ducts, open extractor and single/twin slash-cut titanium hood exits. Hood exits generate hollow fitted metal tubes, welded heat bands, surround plates and fasteners, cut the actual preview/export hood and suppress identifiable rear exhaust geometry. Changing to a vent restores the original host exhaust. Unidentified merged geometry is preserved rather than destructively guessed.
- A chassis-mounted wing supports an independent duckbill with its own span/chord/rise/curve/setback and two trunk-contact stays. The two aero assemblies export separately; blade height is adjusted when needed to clear the duckbill.
- Bolt-on fenders retain a flat 24 mm arch land, convex lower terminations, continuous wheelhouse returns and modeled 5 mm black T-profile attachment seals. Rocker upper seams and enabled door trim also have fitted rubber geometry. This is visual modeling, not structural or manufacturing certification.
- `tests/body-construction-audit.py` exercises all three features simultaneously, verifies actual generated solids and GLB nodes, and accepts an optional contrasting host GLB for local QA.

### Body Lab V18 — front aero construction

- Front canards now sample the actual generated bumper and front-fender solids (or stock surfaces when a kit panel is disabled), with continuous mounting stations across both panels, a rising rearward blade and tire clearance. The selected styling and dimensions remain adjustable. No donor geometry is used.
- Front intake liners use a continuous radiused return and coherent rear mounting plane. The lower OEM grille is clipped only where an identified interfering piece meets the generated fascia; the upper grille, lamps and source mesh remain intact. The wide surround defaults to satin graphite, with independent material controls.
- Hood exits use finer physical TIG weld puddle relief, narrower local oxidation, brushed satin titanium, thin slash-cut walls and flatter fastened surround plates.
- `tests/body-v18-audit.py` verifies these features together on BMW and an optional second host; `tests/hood-detail-audit.py` verifies hood solids and macro capture. `tests/hood-exhaust-assembly-audit.py` compares actual exported GLB host geometry before, during and after hood exits with other optional trim cuts disabled, so exhaust removal is isolated.

### Body Lab V19 — attachment hardware and intake finishing

- Exposed fender fasteners are independent, closed graphite socket-button geometry. The painted panel is no longer cut into rectangular pockets; switching fasteners on or off does not alter its mesh. Fasteners are positioned 18 mm along the measured skin from the attachment boundary and spaced by physical perimeter length, with 165 mm default spacing and adjustable 45–240 mm spacing. Narrow, slotted or unsuitable mounting regions are excluded.
- The fascia opening, surrounding trim and intake return share physically rounded corner stations instead of pinched diagonal approximations. The intercooler remains independently fitted.
- Titanium heat-affected zones restore visibly localized gold, violet and cobalt coloration around modeled TIG beads. The material and vertex colors are retained in GLB exports.
- Serve the repo with Python HTTP server and run `tests/fender-hardware-audit.py` and `tests/hood-heat-audit.py` with Chromium and Python Playwright. The fender test verifies actual panel mesh equality with and without fasteners, positive solid geometry, surface mounting and GLB hardware nodes.

### Body Lab V20 — rear wing fit and surface audit

- Endplates carry their own six-millimetre beveled laminate solid; the foil terminates 5.5 mm inboard of the exterior, so its cap can no longer share the visible carbon surface. A small internal seating overlap is fitted away by the existing solid solver; the plate and foil meet without an exposed gap.
- Both faces use a physical planar carbon UV projection with isolated bevel normals. Endplate sizing covers the actual tip section even at high chord and incidence. The default wing finish uses lower normal relief and anisotropic response.
- `tests/wing-endplate-audit.py` verifies actual generated wing solids, tip contact/coverage, flat face normals and GLB assemblies, with a same-camera V19 baseline.

### Body Lab V21 — shaped rear fender release

- Rear wheel-side lips now terminate on a raised, tangent circular arc. The lower trailing cut sweeps to the measured bumper rail instead of forming an upward scallop between two feet. Automatic guide ends follow a higher supported bumper station; explicitly traced outlines retain their attachment coordinates.
- Removed the redundant rear faceted overlay that crossed the new molded terminal; front air panels and functional vent/diffuser assemblies remain independent.
- `tests/fender-terminal-audit.py after BMW "V Wide" "Evo Track"` renders the rear quarter and checks actual solid and terminal support. To test a contrasting Chevelle, set `OFFSET_QA_VEHICLE` to its authorized local GLB and pass `Chevelle` instead of BMW.
