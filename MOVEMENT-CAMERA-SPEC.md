# DUST — Movement and Camera-Feel Spec (Call of Duty reference)

Target: the DUST browser build (PlayCanvas). Character: rigged humanoid, 1.65 m.
Scope: two movement speeds, the weapon-ready run, camera shake. Nothing else.

## 0. How to read the numbers

Every number carries a provenance tag.

| Tag | Meaning |
|---|---|
| `[DOC]` | Taken from a published, inspectable source. URL given in §5. Not measured by me. |
| `[MEASURED]` | Measured by me frame by frame from downloaded footage. Clip and timestamp given inline. **There are none in this revision — see §6.** |
| `[BELIEF]` | My judgement, not measurement and not documented. A range is given. The single value in the table is the one to implement. |

Do not upgrade a `[BELIEF]` number to a measurement later without actually measuring it.

Units: metres, seconds, degrees. Angles are applied to the camera/viewmodel in local
space, after the view rotation, so pitch and yaw never mix.

Frame-rate: run all of this on a fixed 60 Hz step (`dt = 1/60`) with render interpolation.
Every rate below is expressed so that it stays correct if you later move to 120 Hz:
accelerations are m/s², springs are Hz + damping ratio, blends are time constants.

---

## 0.1 Where this lands in the code

The build already has `player-movement.mjs` with `walkSpeed = 5.0`, `sprintSpeed = 6.9`,
`groundAccel = 33`, `sprintAccel = 12`, `groundDecel = 20`, `sprintBlendStart = 0.84`.
Its own comments say those came from an earlier reference measurement. This spec
replaces the speed and rate block with the values below, and keeps the existing
structure (`sprintBlendStart`, `touchSprint`, `speedMul`, the `_shakes` queue).

Exact constant changes in the constructor of `player-movement.mjs`:

| Constant | Now | Set to |
|---|---|---|
| `walkSpeed` | 5.0 | **4.57** |
| `sprintSpeed` | 6.9 | **7.01** |
| `groundAccel` | 33 | **92** |
| `sprintAccel` | 12 | **90** |
| `groundDecel` | 20 | **52** |
| new `stopDecel` | — | **30** (applies under 1.5 m/s) |
| `sprintBlendStart` | 0.84 | **0.85** |
| `touchSprint` threshold | 0.84 | **0.85** |
| deadzone | 0.14 | **0.12** (keep, do not raise) |

If the earlier 5.0/6.9 pair was measured and is trusted, the one thing that must not
be carried over is the acceleration: 33 m/s² takes 90 ms to reach walk speed, which
is nearly twice CoD's 50 ms and is the most likely cause of the current walk feeling
stiff. Change the rates even if the two speeds are kept.

---

## 1. Two movement speeds

### 1.1 The speeds

| State | Speed (m/s) | Tag | Notes |
|---|---|---|---|
| Walk (slow) — weapon up, can fire | **4.57** | `[DOC]` | CoD's base run. This is the "slow" speed for DUST. |
| Run (fast) — sprint, weapon pulled in | **7.01** | `[DOC]` | CoD sprint. This is the "fast" speed. |
| Tactical sprint (optional, third tier) | 8.38 | `[DOC]` | Skip for v1 unless the stick has a double-tap. |
| Crouch walk | 2.44 | `[DOC]` | |
| Prone crawl | 1.01 | `[DOC]` | |
| ADS (aiming) | 2.29 | `[DOC]` | 50 % of walk speed. |

Directional scaling while at either speed: sideways **0.92×**, backwards **0.80×** `[DOC]`.
So strafing at walk speed is 4.20 m/s, and backpedalling is 3.66 m/s. Do not
normalise these back up to 1.0 — the asymmetry is a large part of the CoD read.

### 1.2 Touch-stick mapping (this is how the two speeds replace the current thresholds)

Let `m` = stick magnitude 0…1, `dir` = stick direction.

- `m < 0.12` → decelerate to 0 at the decel rates below. No movement input.
- `0.12 ≤ m < 0.85` → target speed = `4.57 * (m / 0.85)`. This is the walk band; the
  player can fire. `[BELIEF]` for the band edges, `[DOC]` for the 4.57 ceiling.
- `m ≥ 0.85` held for **50 ms** → sprint latches: target = 7.01 m/s.
- Sprint drops (back to walk) when `m < 0.55`, or when the stick's forward dot
  `< 0.55` (i.e. the player has pushed more than ~57° off dead ahead), or on fire/ADS. `[DOC]`

Keep the existing 0.12 deadzone. What must not survive is a *speed* cliff at the top
of the deadzone: the decel curve below makes the transition out of the deadzone a
brake, not a step. If the build currently snaps to a fixed walk speed the moment the
stick leaves the deadzone, that is the "stiff walk".

### 1.3 Acceleration curve

Constant-acceleration ramp, then a soft clamp in the last 15 % so the top of the
ramp does not snap.

```
accel = 92 m/s^2                      // ground, any direction  [DOC]
v_next = min(target, v + accel*dt)    // while |v| < target
if (target - |v|) < 0.15*target:      // soft clamp
    v_next = approach(v, target, 1 - exp(-dt/0.025))
```

Time to reach each speed from a standing start `[DOC]`, `[BELIEF]` for the soft-clamp tail:

Derive the constants from the times, not the other way round:
`accel = (target - v) / timeToTarget`.

| Transition | Time |
|---|---|
| 0 → 4.57 m/s (walk) | **50 ms** (3 frames at 60 Hz) |
| 0 → 7.01 m/s (sprint from rest) | 76 ms |
| 4.57 → 7.01 m/s (walk → sprint) | **27 ms** of acceleration, plus the 50 ms sprint latch = **77 ms** end to end |
| 7.01 → 4.57 m/s (sprint drop to walk) | 27 ms |

The 50 ms latch is what makes sprint feel deliberate; the 27 ms ramp is what makes
it feel instant once it triggers. Keep both. If the build currently eases speed over
200 ms or more, that is the single biggest cause of the "stiff walk".

### 1.4 Deceleration curve

```
decel      = 52 m/s^2     // stick released from a move, or target below current  [DOC]
stopDecel  = 30 m/s^2     // final brake under 1.5 m/s  [DOC]
```

| Transition | Time |
|---|---|
| 7.01 → 0 (sprint, stick released) | 135 ms to 1.5 m/s, then 50 ms to 0 = **185 ms** |
| 4.57 → 0 (walk, stick released) | 88 ms + 50 ms = **138 ms** |
| 7.01 → 4.57 (stick pulled back into the walk band) | 47 ms |

Do not use the same constant for acceleration and deceleration. CoD accelerates
harder than it brakes; that asymmetry is why stopping has a short slide-off tail
instead of a dead stop. If the build's current stop is a 0.25 s brake, keep the
0.25 s figure only for the final sub-1.5 m/s segment and use 52 m/s² above it.

---

## 2. The weapon-ready run (sprint pose and bob)

### 2.1 Pose

The weapon is pulled in to the shoulder and slightly across the body while
sprinting. Blend into this pose over **111 ms** (`damp` rate 9 /s, `[DOC]`), and out
of it over the same time.

| Offset | Value | Tag |
|---|---|---|
| Yaw (muzzle across the body, toward centre) | 12° | `[BELIEF]` (range 8–16°) |
| Pitch (muzzle up) | 7° | `[BELIEF]` (range 4–10°) |
| Roll (weapon canted) | 3° | `[BELIEF]` (range 2–5°) |
| Pull back toward the shoulder | 7 cm | `[BELIEF]` (range 4–10 cm) |
| Drop (down the body) | 3 cm | `[BELIEF]` (range 1–5 cm) |

### 2.2 Bob per step

Bob is a figure-eight (1:2 Lissajous) driven by a single phase `bp`. One **vertical**
bob per footfall; one **lateral** cycle per two footfalls (one stride).

Amplitudes below are the base (walk) values at 4.57 m/s. Sprint multiplies the
phase rate by 1.05 and the sway by 1.5. `[DOC]` for all amplitudes; `[BELIEF]` for
the sprint multipliers applied to the degrees columns (the source applies them to
position and sway, and the same factor is assumed here).

| Channel | Per step, metres | Per step, degrees | Tag |
|---|---|---|---|
| Lateral (X, `sin bp`) | ±0.0165 m = **±1.65 cm** | — | `[DOC]` |
| Vertical (Y, `|cos bp| - 0.6`) | **1.25 cm** peak-to-peak | — | `[DOC]` |
| Forward/back (Z, `sin 2bp`) | ±0.0055 m = ±0.55 cm | — | `[DOC]` |
| Roll (`sin bp`) | — | **±1.78°** (0.031 rad) | `[DOC]` |
| Pitch (`cos 2bp`) | — | **±0.80°** (0.014 rad) | `[DOC]` |
| Yaw (`sin(bp + 0.6)`) | — | **±1.09°** (0.019 rad) | `[DOC]` |

At sprint, multiply the metres columns by 1.5 and the degrees columns by 1.5:
lateral **±2.48 cm**, roll **±2.67°**, pitch ±1.20°, yaw ±1.64°. `[BELIEF]` for the
1.5 factor on rotation.

### 2.3 Cadence relative to footfalls

```
bp += dt * (3.1 + 0.72 * speed) * (sprinting ? 1.05 : 1)     // rad/s   [DOC]
```

| Speed | Phase rate | Vertical bob (footfalls) | Lateral (strides) |
|---|---|---|---|
| 4.57 m/s (walk) | 6.39 rad/s | **2.03 Hz** (122 steps/min) | 1.02 Hz |
| 7.01 m/s (sprint) | 8.15 rad/s | **2.60 Hz** (156 steps/min) | 1.30 Hz |

So: **one vertical bob per footstep**, at 2.6 Hz in a sprint, and the lateral sway
peaks once per stride. Footstep audio, footstep dust and the bob must all be driven
from the same `bp` so the eye and ear agree. If a footstep sound fires off-phase
with the bob, it reads as sliding no matter how good the amplitudes are.

Bob scales with speed as `clamp01(speed / 4.2)`, fades to 0.25× in the air, and
drops to 0.28× while aiming. `[DOC]`

### 2.4 What "per step" means for the rig

The 1.65 m character takes ~1.48 m per stride at walk (`[DOC]`), so at 4.57 m/s the
footfalls land every 0.49 s (2.03 Hz) — the same number the phase formula produces.
Do not drive the bob from the animation clip's own cycle; drive it from `bp` and
let the animation follow, otherwise the two drift apart at low frame rates.

---

## 3. Camera shake

Amplitudes are peak rotation of the camera in degrees; durations are the time from
the impulse to the camera being visually settled (within 5 % of rest). Each entry is
a spring or a damped blend, not a linear fade — a linear fade reads as a machine.

| Action | Pitch | Yaw | Roll | Duration | Shape | Tag |
|---|---|---|---|---|---|---|
| Strafe left | 0 | 0 | **-1.05°** | **110 ms** | exponential blend, τ = 110 ms | `[DOC]` (magnitude, τ) |
| Strafe right | 0 | 0 | **+1.05°** | **110 ms** | exponential blend, τ = 110 ms | `[DOC]` |
| Look up | **-0.35°** | 0 | 0 | **90 ms** | half-sine, one lobe | `[BELIEF]` (0.2–0.5°, 70–120 ms) |
| Look down | **+0.35°** | 0 | 0 | **90 ms** | half-sine, one lobe | `[BELIEF]` |
| Jump (take-off) | **+0.60°** | 0 | 0 | **140 ms** | half-sine out, slow return | `[BELIEF]` (0.4–0.9°, 110–180 ms) |
| Landing | **+3.40°** | 0 | **+0.90°** | **320 ms** | spring, 3.05 Hz, ζ = 0.52 | `[DOC]` (magnitudes, spring); 320 ms `[BELIEF]` (settle time of that spring) |
| Crouch down | **+0.50°** | 0 | 0 | **150 ms** | half-sine | `[BELIEF]` (0.3–0.8°, 120–200 ms) |
| Stand up | **-0.40°** | 0 | 0 | **150 ms** | half-sine | `[BELIEF]` (0.25–0.6°, 120–200 ms) |

Sign convention: positive pitch = camera looks down (nose-down), negative = up.
Positive roll = top of the screen tips right. If the build's rig has a different
handedness, flip both signs together, not one.

Landing details `[DOC]`:

```
fallSpeed < 2.2 m/s   -> no shake at all
fallSpeed 2.2..12.5   -> magnitude = (fallSpeed - 2.2) / (12.5 - 2.2)
camera dip impulse    = 2.35 m/s into a spring at 3.05 Hz, zeta 0.52
trauma                = 0.34  (feeds the shared shake channel)
```

Strafing roll must ramp in over ~110 ms and hold while the stick is held; it is a
lean, not a kick. Do not re-trigger it every frame or it turns into a buzz.

Look up/down shake should only fire on a **change** of pitch direction, not while
the player holds a steady look. Otherwise free-look on a mouse feels like a boat.

### 3.1 The shared shake channel (for explosions, heavy hits, hard landings)

```
trauma  0..1, decays at 1.85 /s
rotation amplitude = trauma^2 * 1.35 degrees          [DOC]
position amplitude = trauma^2 * 0.022 m               [DOC]
noise frequency    = 22 Hz                            [DOC]
```

Nothing in §3's table should exceed trauma 0.34, so that a nearby explosion (trauma
0.8+) is always the loudest thing the camera does.

---

## 4. Implementation order (so it can be judged in one pass)

1. Replace the walk/run thresholds with the stick mapping in §1.2 and the 92 m/s²
   ramp. This alone changes the feel more than everything else combined.
2. Add the sprint pose blend (§2.1) and drive the viewmodel bob from `bp` (§2.2–2.3).
3. Add the camera channels in §3, starting with strafe roll and landing, which are
   the two the player notices.
4. Only then tune. Change one number at a time and re-run the checks in §7.

## 5. Sources

- `[DOC]` values: `mshumer/Claude-of-Duty`, `src/player/tuning.js` and
  `src/weapons/viewmodel.js`, a MW2019/MWII-calibrated open-source replica.
  https://github.com/mshumer/Claude-of-Duty — read `CAMERA`, `MOVE`, `STANCE`,
  `FOOTSTEP` in `tuning.js` and the bob block in `viewmodel.js`. Its own calibration
  note states speeds are converted from CoD engine units (150 u/s base run,
  230 u/s sprint, 275 u/s tactical sprint) and that gravity/jump apex are matched to
  MW2019/MWII. This is a third-party reproduction, not decompiled game data; treat
  it as the best available documented baseline, not as ground truth.

## 6. Footage work performed, and why no number here is a measurement

I tried to measure this from real footage first. What happened:

1. **YouTube is not reachable from this environment.** Every `yt-dlp` attempt on
   Call of Duty Mobile and Modern Warfare footage returned
   `Sign in to confirm you're not a bot`, across `tv`, `android_vr`, `web_embedded`,
   `ios` and `mweb` player clients and with browser impersonation enabled. No
   YouTube clip could be downloaded.
2. **Fallback: Twitch clips.** I queried the Twitch clips API for *Call of Duty:
   Mobile*, *Modern Warfare II* and *Warzone*, probed 40 candidates, and downloaded
   eight at 1080p60 (clips `ColdbloodedSillyPoultryPhilosoraptor`,
   `VastEagerLardSaltBae`, `ModernPlayfulKathyWOOP`, `SleepyImportantBobaAMPEnergy`,
   `DreamyPlacidPeachHassaanChop`, `BombasticCovertCobbler4Head`,
   `PrettiestTubularTapirDansGame`, `PlayfulObservantSardineKappaWealth`).
3. **Frame analysis.** I extracted frames with ffmpeg and measured inter-frame
   vertical and horizontal camera displacement per frame (1-D profile
   cross-correlation with sub-pixel refinement, background band only, weapon and
   HUD masked), then scanned for windows with periodic motion at 1.2–4.5 Hz.
4. **Result: no usable segment.** The candidate windows were sniper ADS, menu and
   loading screens, a reaction-cam stream, or mouse-driven camera moves. Nothing
   sampled was clean sustained sprinting or strafing in first person, so there was
   no signal to measure a bob period or a shake amplitude from. An audio-onset pass
   on the one usable first-person clip found transients at ~0.27 s spacing, but they
   are dominated by gunfire, not footsteps, so I am not reporting that as a
   footstep cadence.

Consequence: **nothing in §1–§3 is a footage measurement.** The `[DOC]` numbers come
from the source in §5; the `[BELIEF]` numbers are judgement with ranges. If a future
pass gets real footage, the two things most worth measuring are the sprint footstep
cadence (audio onsets, 30 s of clean sprint) and the landing pitch amplitude (a
single jump-and-land at 120 fps), because those are the two that the build agent
currently has no external check on.

## 7. Acceptance checks for the build agent

Run these against the build itself, not against this document:

1. **Accel:** from standstill with stick at 1.0, speed should cross 4.5 m/s at
   50 ± 10 ms and 7.0 m/s by 80 ms. Log `speed` per frame and print the crossing
   times.
2. **Stop:** from 7.0 m/s, release the stick; speed should reach 0 in 185 ± 25 ms
   with no single frame dropping more than 0.9 m/s.
3. **Bob cadence:** while sprinting, count vertical bob peaks over 10 s; expect
   26 ± 2. Count footstep sounds over the same window; the two counts must match.
4. **Bob amplitude:** weapon lateral travel should be 4.9 ± 0.5 cm peak-to-peak in a
   sprint (2 × 2.48 cm), measured on the muzzle bone in screen space.
5. **Strafe roll:** hold strafe right; camera roll should settle at 1.05 ± 0.15°
   within 150 ms and hold. Release; it should return to 0 in 110 ± 30 ms.
6. **Landing:** from a 1.5 m drop, camera pitch should peak at 3.4 ± 0.8° within
   120 ms of touchdown and be visually settled by 350 ms.
