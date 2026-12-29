# Reload: authored poses, not a solver

Decision 29 Dec, taken after the solver failed four ways. Read this before writing
any IK code on this rig.

## Why authored
- Analytic 2-bone solve: 12 sign/pole variants bottomed out at 0.4265 m wrist error.
- Applying a KNOWN 40 deg world rotation through our own code path missed the
  predicted elbow by 0.356 m (one composition order) and 0.423 m (the other), so
  world/local quaternion composition is unreliable here: no world-rotation getter,
  and the bone chain carries scale.
- Numeric climb on local Euler angles: flat (0.3675 -> 0.3670 over 12 iterations).
  Euler writes DO take effect (30 deg moved the wrist 0.151 m) but the read-back
  angles do not match what was written, so Euler is unusable as a parameterisation.
- Numeric climb on local quaternions with a halving line search: oscillates
  0.3675 -> 0.5889 -> 0.6096 -> 0.5665 -> 0.495 -> 0.7286 ... never below 0.3496.
  The per-joint sweep does not hold its gains.

## What to do instead
Six to eight key poses between the guard and the mag, each authored by turning
bones and checked in a still. Blend between them with the phase table below.
A still is the currency we have: one render per pose, and a wrong pose is visible
immediately.

## Fixed constants (measured on v289)
- Left arm: j_clavicle_le_028, j_shoulder_le_029, j_elbow_le_031, j_wrist_le_037
- Right arm: j_clavicle_ri_079, j_shoulder_ri_080, j_elbow_ri_082, j_wrist_ri_086
- Fingers, per side, each its own chain: j_index_1..4, j_thumb_1..4, j_ring_1..3,
  j_pinky_1..3, j_metaindex_1 (plus _proc_ / dq_ / twist helpers)
- Shoulder world position (-18.094, 3.880, -6.144); upper arm 0.319 m, forearm 0.305 m
- Left wrist at rest (-17.871, 3.954, -6.588); right wrist (-17.779, 3.130, -6.418)
- Magazine node Object_37 at (-17.887, 4.085, -6.245): 0.343 m behind and 0.131 m
  above the left wrist, 0.308 m from the shoulder, inside a 0.624 m reach
- Handguard (the hold position) at (-17.830, 4.019, -6.720)

## Instance rule (do not look bones up by name)
The tree holds TWO sets of 349 identically named bone nodes under one skeleton
root. Set A (10 mesh instances, bones ENABLED) is the live first-person rig; set B
(11 instances, bones DISABLED) is a duplicate that ships in the model. Rotating set
A's shoulder moved set A's wrist 0.1745 m and set B's wrist 0.000 m. Take the bone
out of the chosen skinInstance's own array. pickViewmodelSkin() in
viewmodel-ik.mjs implements this; mi.layer is null in this build so the
enabled-bone test is what actually separates the sets.

## Timing (his instruction: slow and readable, phases not frames)
TACTICAL 1.50 s - settle/cant 0.15 | hand travels to well 0.30 | mag leaves, crisp
0.18 | carries spent mag out 0.22 | fresh mag rises 0.28 | seats with a 2-frame
overshoot 0.12 | hand returns and gun uncants 0.25
EMPTY 1.95 s - same beats, plus charging handle: leave guard 0.25 | bolt back,
crisp 0.25 | bolt released, hand home 0.20
LOCKOUT: weapon locked 0.00 to 1.25 (the seat), free for the last 0.25 s. Empty
reload locked through the bolt release. Do not fire with no magazine in the well.

## Pushing to main (the method that works)
The GitHub upload page is a form with a cookie modal over the commit button. It has
cost two deliveries. What works, in order of reliability:

1. SMALL FILE, EDIT IN PLACE: navigate to
   https://github.com/mahmoudalrfay62-wq/dust/edit/main/<file>, find the editor
   textbox by ref, `form-input --value-file /workspace/dust/<file>`, click the
   "Commit changes..." button, then click the green "Commit changes" button in the
   dialog BY COORDINATES (about x 797, y 579 at 1280x720). Do not rely on the
   dialog's button ref: a stale ref lands on the cookie banner and opens the modal.
   Works for files up to about 10 KB.

2. LARGE FILE (core.mjs, 250 KB): the editor times out. Use the upload page instead:
   navigate to /upload/main, find "choose your files", `upload-file` ONCE for that
   file, then click the commit button. The page only accumulates uploads when each
   file is uploaded once; uploading the same name twice in one session produces
   "core (2).mjs" junk files, so remove those before committing. If a "Manage cookie
   preferences" modal covers the button, click its X at (936, 82) then the green
   button at (163, 590) at 1280x720.

3. VERIFY FROM THE SHELL, never from a web fetch: web_fetch truncates these files
   (play.html reads 3.4 KB, core.mjs exactly 50 KB), so a grep for a marker near the
   end silently returns 0 and looks like a failed push. `git fetch origin main` then
   `git show origin/main:<file> | grep <marker>` is the only honest check.
