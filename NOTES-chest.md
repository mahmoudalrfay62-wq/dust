
## 13:06 — THE WEAPON IS SKINNED (the root cause of the whole weapon night)
- All 11 meshes under HeldWeapon have skinInstance with 349 bones. A skinned mesh IGNORES its entity transform:
  position, rotation and scale on HeldWeapon are no-ops. Proof: four different world rotations (lookAt + 0/90/180/270 roll)
  produced four pixel-identical frames (0 px at >16).
- That is why the carry quaternion, the -14 swing and the grip offset in makeHeldWeapon are decoration, and why every
  observation of the rifle tracked the ARM POSE and never the weapon settings.
- FIX THAT WORKS: mi.skinInstance = null on every mesh of the weapon clone. Then the node transform is real.
  Do it inside makeHeldWeapon so player, bots and the dead bot's rifle all get it, per clone (idempotent).
- Placement after unskin, measured on v281 third person: bind box 0.502 x 0.494 x 0.233 m at identity; scale 1.693 gives
  0.85 m long; set local scale = s, localRot = inv(Prot) * q * Prot, localPos = inv(Prot) * (T - Ppos - q*(c0-Ppos)*s).
  Frame PLACE-side.png shows a correctly sized rifle at his chest, muzzle up.
- STILL WRONG: muzzle not horizontal. The bind box is 0.502 x 0.494 so "longest axis" is a coin flip; stock->body centre
  gives a diagonal (0.69, 0.66, -0.30) and the muzzle still reads up. Take the barrel axis from the muzzle geometry (or
  from the flash/tracer node placed at the muzzle in v274/v275), not from a box and not from part centres.
- 11 j_* meshes = the FIRST-PERSON viewmodel (they carry tag_weapon_right_0117 and weapon_vm_* materials); third person
  renders ValveBiped (69 of 80 skins carry ValveBiped arms). The far "cluster" in the weapon prefab is the disabled FP
  arms/glove/kneepad (render.enabled false) — not a disassembled rifle.
- Character is 1.64 m tall (head y 4.14, feet 2.50).
- v281 live: third-person arm hold after the walk swing (R_UpperArm 0,-2,-100 / R_Forearm 212,82,10 / L_UpperArm -37,-45,-157 /
  L_Forearm 46,-37,56), left hand solved to 0.027 m of the foregrip. Rig has 40 finger bones; nothing writes them.
- Probes: gunbox2.js (per-mesh render.enabled + rifle-only box), look.js (the four-rotation proof), place3.js (unskin +
  placement solve), aim2.js/sweep2.js (orientation attempts, both failed on axis choice), camprobe.js/dbgcam2.js (debug camera).

## 13:15 — unskin placement: what failed and the recipe that will work
- setFromAxisAngle takes DEGREES (verified in-page: 90 about Y sends (1,0,0) to (0,0,-1)).
- The parent chain of HeldWeapon carries the character's 0.0254 scale, and mixing world-space offsets with
  local-space quantities is what broke every placement attempt (pm measured in world units was used as a local
  coordinate: 39x too big). place13.js overshoots to (-42,-20,-1).
- USED WORKING SOURCE OF TRUTH: tag_flash_0153 (the muzzle tag) and the stock mesh centre exist in the prefab, so
  the barrel axis = stock centre -> muzzle tag, both measured in WORLD at identity, then normalised.
- RECIPE FOR THE NEXT RUN (feedback loop, no unit algebra):
    1. unskin (mi.skinInstance = null on every mesh of the clone, inside makeHeldWeapon so bots get it too)
    2. hw.setLocalScale(k) until the world box is 0.85 m long
    3. loop 3x: measure the muzzle world position and the barrel world axis (stock centre -> muzzle), then
       hw.setRotation(smallCorrection * hw.getRotation()) and hw.setPosition(hw.getPosition() + (target - measured))
       with target = hand + forward*0.55 and axis target = camera forward horizontal. Both corrections are world-space,
       so no local/world conversion is needed and it converges in 2-3 passes.
    4. then verify: muzzle->stock dot forward > 0.98, |y| < 0.05, muzzle 0.55 m ahead of the hand.
- The frame P7-side.png (before the flip logic) is the closest so far: a correctly sized rifle in profile, muzzle
  forward-left, still about 0.4 m off the hand.

## 13:19 — rotation DOES reach the children; the stale aabb was the bug
- rottest.js: a 90 deg setRotation on HeldWeapon moved the muzzle tag 0.792 m. So the node transform DOES reach
  the meshes; "rotation does not apply" was wrong.
- THE REAL TRAP: meshInstance.aabb is only refreshed on render. Measuring the barrel as "stock mesh centre -> muzzle"
  therefore returned a constant for four passes (dot identical every time). Measure with ENTITIES, never with mesh aabbs.
- place16.js (entity measurement + correction applied in the PARENT's frame via inv(Prot)*q*Prot, then
  setLocalRotation(lc * currentLocal)) moved the barrel from dot 0.036 to 0.727 in one pass, then stopped improving -
  the later passes recompute the same correction, so the per-pass application is not compounding. Next: force a
  hierarchy/transform update between passes (or measure, apply once, re-measure in a NEW evaluate call) and iterate.
- State of the art: rifle scaled to 0.85 m, muzzle pinned to hand + forward*0.55 with error 0.000, barrel 43 deg off
  forward (dot 0.727). Frame P16-side.png.

## 13:20 — one-step correction applies only PART of the way
- place17.js: 5 passes, each in its own evaluate with a render between. Pass 0 moved the barrel from dot -0.036 to
  0.237 and then NOTHING changed for passes 1-4 (dot, y and err identical). place16 got 0.036 -> 0.727 the same way.
- So: the first setLocalRotation on HeldWeapon takes effect, later ones on the same node do not. Position keeps
  responding (err 0.000 every pass). Something resets or locks the local rotation after the first write.
- NEXT (parent's suggestion, one step, no loop): pc.Quat.setFromDirections(currentDir, targetDir) with
  currentDir = muzzleTag.world - slingTag.world (ENTITIES only), targetDir = facing with Y zeroed; convert once into
  the parent's frame and apply once. Verify once.
- IF THE ROTATION STILL REFUSES: plan B - a fresh world-space entity carrying the weapon's mesh instances, driven from
  the hand bone every frame (position + quaternion). Deterministic; stop fighting the prefab's node transform.

## 13:37 — SOLVED: the weapon placement
- THE BUG THAT ATE SIX ATTEMPTS: Vec3.cross in this build writes its result into `this`, not into the third argument.
  `axis.cross(fwd, ax)` therefore zeroed `axis`; the correction quaternion had a zero axis and every "rotation" was
  the identity. Compute the cross product by hand. (This also explains the "one write then frozen" signature.)
- Frame conversions tested from one starting axis: direct 0.796 | inv(P)*q*P 0.08 | P*q*inv(P) 0.402 |
  conjugate -0.983 (perfect but backwards) | CONJUGATE + 180 deg flip 0.977, y 0.033  <-- THE WINNER.
- Working recipe: unskin (mi.skinInstance=null), new entity WHolder under the hand bone, move hw's children onto it,
  scale 1.693, barrel axis = muzzle tag (tag_flash_0153) minus stock mesh aabb centre (fresh after a render),
  q = setFromAxisAngle(hand-computed cross, acos(dot) deg), local = conjugate(q) composed with conjugate(180 about Y),
  then pin the muzzle to hand + forward*0.55 by translating the holder.
- Verified: dot 0.977, |Y| 0.033, muzzle 0.55 m ahead of the hand. Frame PBF-side.png.
- NEXT: move this into makeHeldWeapon so player and bots both get it, verify the muzzle flash on a real shot, then hands.

## 13:38 — the rifle is UPSIDE DOWN: need two axes, not one
- dot 0.977 / |Y| 0.033 only constrains the BARREL. The frame shows the magazine UP and the sights DOWN: rolled 180
  about its own barrel. Every report from now on carries TWO numbers: barrel dot AND up dot.
- twoaxis.js builds a full basis (barrel stock->muzzle, up mag->receiver, orthonormalised; R = T * S^T, hand-made
  quaternion): direct 0.867 / up 0.088, conjugate -0.769 / 0.021. Neither right - full-basis frame conversion is off.
- NEXT: TWO single-axis corrections. (1) barrel with conjugate + 180 flip (gives 0.977). (2) measure the weapon up
  vector, rotate about the BARREL axis by the angle that brings up to +1. Each measured, each reported.
- Engine facts: Vec3.cross writes into `this` (hand-compute every cross); setFromAxisAngle takes degrees;
  meshInstance.aabb is only fresh after a render.
