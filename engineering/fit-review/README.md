# Offset Body Lab — fit-engine review handoff

## Source of truth
- Production V34 (canards opt-in only): `live/body/index.html`. Combined Offset Works main `38d1ea75d43eb2dea2c0d41c002a22780bace510`; standalone Body Lab main `7dbb8dfb8d771ba47d663092bd3f7b98f2dd2ffd`. Both deployed response bodies verified against exact production files.
- Engineering review candidate V35: `review/body/index.html`. This is **not live**. It combines the shared exterior query and continuity logic, actual retained-surface contact query, and spatial source bumper/intake obstruction trimming. It does **not** include the failed fender surface reshaping experiment.
- Run either from its folder using a local static server (`python -m http.server 8080`), then open `/body/`. No install or external generator required. Manifold WASM/vendor and shared resources are included.
- Live site: https://offset-works.vercel.app/body/ and https://offset-body-lab.vercel.app/.

## What was wrong
The old fitting engine combines assorted source triangles into a mesh BVH without retaining which record/material owns each triangle; it relies on broad names and the first ray hit. Missing local support is sometimes filled from unrelated surfaces up to 130 mm away. Radial panel lofts transfer sudden changes in ray samples/stock creases into the visible shell. Source clipping trusts material/object labels, which are not reliable in arbitrary GLBs. Topology/manifold tests do not prove surface shape, collision-free contact, or aesthetic quality.

Confirmed reproduction: Toyota Chaser's opaque bumper and plate share source material `Meshesdoor1Mtl`; the old classifier treated them as door meshes despite their physical location ahead of the axle. That left the actual stock license plate and grille rails in the replacement intake. The spatial trim candidate removes the obstruction in the generated aperture while preserving protected glass/lights/wheels/exhaust. Mazda RX-7 FD and Infiniti G35 expose source skin, over-raise attachment crown or distort the visible arch; the earlier attempted radial/crown fixes still leave visible defects even when all numeric support tests pass. They are not included in the review build.

## Architecture changes to review
1. `v34SurfaceIndex`: build an indirect BVH from the structural exterior triangles with record/material owners. Filter material groups, transparency/lenses/wheels/trim, keep unknown opaque structural geometry where appropriate. No make/model table.
2. `v34ExteriorRay`, `v34TraceRay`, `v34ExteriorSample`: directional query returns actual point, normal, record, material, alignment and confidence; bounded behind-search, explicit predicates for retained-contact use only. Same index policy in synchronous engine and background worker.
3. `v34LocalFit`: direct hit first; recovery requires a coherent local cluster with multiple measured contacts and comparable normals; never fabricate a long attachment span from arbitrary distant rays.
4. `retained-contact-only.py`: separately search nearby retained structural body after a first arch hit lies in a cut region. Reject cut points and wrong-side/too-deep contact.
5. `patch-v4.py`: source clearance based on projected generated aperture and actual spatial bumper region, not assuming a source material name identifies the component.
6. `v34AuditHostExposure`: compares actual post-trim retained source rays against the generated shell exterior and records candidate poke-through points with the source record. This is a *review diagnostic*, not a certified absence-of-collision proof. It can flag intentional overlaps and must be reviewed visually.

## Release scope and known blockers
V34 live fixes the explicitly requested default behavior: no canards on import, kit selection, or entering editor, until a blade is deliberately enabled. Existing saved setups retain explicit configuration. 32 actual imports and all 14 kit options on the BMW benchmark checked; no browser errors. That is **not** a complete visual approval of 448 car/kit combinations.

The V35 candidate is deliberately withheld. The user requires the same engine on arbitrary cars, not individual car tuning. A dependable next step is a host-surface-constrained loft with a fair visible skin separate from its exact narrow mounting flange, coupled to a retained-surface ray/collision audit. Do not hide fit defects or use red annotations as a replacement for physical fit. Treat wheelhouse, source hood/lamp interfaces, chassis mounting passages and aperture walls as actual geometry, not cosmetic overlays. Review actual closeups at matching camera before/after across all parts and cars, not only manifold checks.

The Chaser spatial-trim proof is isolated and not proof that V35 resolves every bumper. G35 shelf and fender/lamp interface still require redesign. FD/G35 failed fender experiment images included as negative examples; numeric zero misses did not mean acceptable output.

## Test inputs
The 32 actual car GLBs are the user-owned source assets in `Wastetoken/Sideways-Final-Edition`, organized by make at repository root. Tests expect them in a sibling `qa-cars/` tree. They are not duplicated in this handoff. `tests/` contains actual execution scripts and opt-in check results. The matrix script targets all 14 presets when invoked with mode `all`, or default V Wide on every car in mode `default`. Run in Chromium with WebGL; provision a browser binary matching the environment (scripts default to /tmp/chromium). Source for visual-test instrumentation is in the review source with the exterior audit exposed; the matrix requires the QA-only camera capture helper (provided in the QA source when available). Do not claim an unexecuted matrix as tested.

Synthetic material-group test: a mixed anonymous GLB mesh has opaque paint at X=1 and glass at X=1.2, same object. The structural index returns the paint at X=1 with source attribution; the glass group is excluded. A retained-contact accept predicate rejects the cut-only surface; a wheel record is excluded. This verifies a small geometry invariant independently of the vehicle library.

An additional **experimental** projection-mask collision trim is in `patches/projective_trim.js` and `patches/apply_projective.py` (apply to review candidate, not live source). The intent is to form local clipping volumes from actual generated shell ray coverage against the actual retained original surface, erode the mask to leave mating lands, and protect material groups. It is not accepted for production absent visual, timing and retained-contact regression checks.
To run the visual matrix make a copy of `review/`, replace its `body/index.html` with `tests/qa-index.html`, and run `python tests/qa_matrix.py <copy> all` from the folder that has `qa-cars/`. Keep the QA-only capture helpers out of production.

## Git review branch
The runnable engineering candidate is at `body/index.html` in this branch, not the archive directory layout described above. The production branch remains V34. To add QA capture instrumentation, apply `engineering/fit-review/tests/qa.patch` to a COPY of the candidate using patch or equivalent. Completed default matrix: 32/32 actual cars, 29 with candidate exposure flags (3,063 flags total), 0 unchecked, 0 recorded errors. These flags are diagnostic and may include intended overlap; visual defects remain. All-14-preset matrix has not completed.
