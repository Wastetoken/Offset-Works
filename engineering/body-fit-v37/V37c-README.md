# Body Lab V37c shared fit review (not production)

The adaptive rail solver evaluates candidate continuous host-surface paths with measured contacts, retains the older result when the new path is worse, and audits the retained final cut surface. The fascia mounting solver also queries generated fender structural surfaces at the corners, with continuous multi-direction contact selection and final retained-contact audit. Includes the independent canard workspace correction (vehicle-relative handles, stable drag, regularized fitted curve, centerline reachable, and no default canards).

## Exact candidate browser regression
- All 32 actual Sideways vehicles, V Wide, 128/128 fenders generated, 181 contact samples above 3 mm (V36: 3,163; V37b: 420). 94.3% reduction from V36. 144 fit warnings include newly measured post-fit mounts; 0 unchecked, 0 default canards, 0 browser errors.
- All 14 BMW benchmark presets: 56/56 fenders generated, 17 contact samples above 3 mm, 25 warnings, 4 warning-free presets; 0 browser errors.
- BMW, Datsun 620 and Strawberry actual perspective screenshots reviewed; remaining visible irregularities in molded surfaces and retained panel seams. Strawberry fender gap 2.91 mm, one fascia mounting warning. Infiniti G35 remains 43.38 mm maximum. All 32 V Wide cars still have at least one warning. No per-vehicle lookup or exception is introduced. No claim of universal collision-free fit or road safety. The exact combined build has not undergone a fresh full GLB export/reimport audit; that was done on V37b.
- Separate current-production-based canard hotfix tested in browser including saved 50 m coordinates repaired on editor open and direct snaps to lip/bumper/fender. See canard-vehicle-bounds-review.

Keep this revision in review; do not write it to production until the remaining geometric defects have been addressed and validated.
