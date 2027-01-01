import { Script, Vec3, math } from 'playcanvas';

// Player controller for the vertical slice.
// WASD + pointer lock mouse look, tactical sprint with FOV widening,
// slide with slide cancel (crouch again) and jump cancel (space),
// ADS with sensitivity scaling, strafe tilt, light recoil kick.
// Everything is kinematic and collision is resolved against AABBs handed
// to the script by the arena builder, so the feel never depends on physics ticks.

const K = { W: 87, A: 65, S: 83, D: 68, SHIFT: 16, CTRL: 17, C: 67, X: 88, SPACE: 32, R: 82 };

export class PlayerMovement extends Script {
    static scriptName = 'playerMovement';

    /** @attribute */
    // pace pass: Call of Duty Mobile is quicker off the mark and carries more
    // speed through a slide than the old numbers did
    walkSpeed = 5.0;
    /** @attribute */
    sprintSpeed = 6.9;                 // measured spec: 6.9 against a 5.0 walk (ratio 1.38)
    /** @attribute */
    slideBurstSpeed = 10.6;
    /** @attribute */
    slideDuration = 0.80;
    /** @attribute */
    slideFriction = 1.55;
    /** @attribute */
    slideEndSpeed = 3.6;
    /** @attribute */
    // Two accelerations, because the reference measures two different things.
    // Stand to walk has to be immediate or the first press feels like treacle:
    // 33 reaches 95 percent of walk speed in about 90 ms.
    // Walk to sprint is the measured one: 12 reaches 95 percent in about 250 ms,
    // which is the 0.2 to 0.3 s the reference shows.
    // MEASURED AGAINST THE MOVEMENT SPEC, NOT AGAINST MY EAR. At 33 m/s^2 it took 90 ms to
    // reach walk speed; CoD takes about 50 ms, and that lag on every start and stop is the most
    // plausible reading of "stiff" - it is felt on every single input, where a wrong top speed
    // would only be felt at a sprint. 92 is the spec's number and it reaches 5 m/s in 54 ms.
    // sprintAccel goes to 90 for the same reason: the walk-to-sprint ramp was 250 ms.
    groundAccel = 92;
    sprintAccel = 90;
    /** @attribute */
    // THE STOP HAD NO WEIGHT: 62 is a brake that reaches 0.05 m/s in 0.083 s, which on
    // the filmstrip reads as the body halting on the frame the thumb lifts. 20 is a
    // quarter of a second of decel - measured 0.17 s to half speed and 0.25 s to rest -
    // which is the CoD stop, not a snap. Raise it to sharpen, lower it to slide.
    groundDecel = 52;      // the spec's stop: 52 reaches rest from 5 m/s in about 96 ms
    /** @attribute */
    // stick noise: below this the thumb is resting, not steering. 0.06, not 0.14 -
    // 14 percent of the stick doing nothing is most of a slow walk.
    stickDeadzone = 0.06;
    /** @attribute */
    // where the sprint ramp begins. Above this the stick adds sprint speed continuously
    // instead of switching at a threshold; 1.0 is full sprint.
    sprintBlendStart = 0.85;
    /** @attribute */
    // THE STEP THE MAP EXPECTS. The voxel grid is 0.5 m cells and the map's ledges and
    // container lips are one cell tall, but the allowance was 0.45 - five centimetres
    // short of the thing it had to climb. A player who dropped into a recessed pocket
    // was then walled in by ledges he should have stepped straight onto: measured at
    // (-24.2, 2.0, -16.9), 7 of 8 headings blocked, and 7 of 8 free once the allowance
    // reached 0.5. 0.62 clears a whole cell with a margin.
    stepUp = 0.62;
    /** @attribute */
    airControl = 14;
    /** @attribute */
    jumpVelocity = 6.1;
    /** @attribute */
    gravity = 19;
    /** @attribute */
    standEyeHeight = 1.68;
    /** @attribute */
    slideEyeHeight = 0.62;
    /** @attribute */
    // 1.19, not the old 1.06: the crouch is a kneel now (one knee down, front foot
    // planted), and on that pose the head bone measures 1.111 m with the eye about
    // 0.077 above it. The camera has to sit where the pose puts it or the view reads
    // as a squat while the body kneels.
    crouchEyeHeight = 1.19;
    /** @attribute */
    proneEyeHeight = 0.34;
    /** @attribute */
    crouchSpeedMul = 0.55;
    /** @attribute */
    proneSpeedMul = 0.22;
    /** @attribute */
    crouchSpreadMul = 0.75;
    /** @attribute */
    proneSpreadMul = 0.5;
    /** @attribute */
    crouchRecoilMul = 0.75;
    /** @attribute */
    proneRecoilMul = 0.45;
    /** @attribute */
    stanceLerp = 14;
    /** @attribute */
    baseFov = 78;
    /** @attribute */
    sprintFovAdd = 4.0;
    /** @attribute */
    slideFovAdd = 6.5;
    /** @attribute */
    adsFov = 52;
    /** @attribute */
    // 0.18 s to settle: current Call of Duty measures about 150 ms to aim, and
    // 10 here was a 2009-era 300 ms
    fovLerp = 25;   // about 120 ms to settle, eased, not a linear slide
    /** @attribute */
    mouseSensitivity = 0.0022;
    /** @attribute */
    adsSensitivityScale = 0.55;
    /** @attribute */
    slideLean = 0.11;
    /** @attribute */
    strafeTilt = 0.016;
    /** @attribute */
    tiltLerp = 6;
    /** @attribute */
    // THE KICK IS CLAMPED TO THIS, so it silently capped every weapon's recoil at
    // 0.012 rad (0.69 deg) no matter what gun.mjs asked for. Raised to match the 1.5 deg
    // a shot the weapon now uses; the weapon's own value still decides the feel.
    recoilPitch = 0.0262;
    /** @attribute */
    recoilRecovery = 9;

    initialize() {
        this.camera = this.camera || this.entity.findByName('Camera');
        this.vel = new Vec3();
        this.wish = new Vec3();
        this.keys = {};
        this.yaw = 0;
        this.pitch = 0;
        this.eye = this.standEyeHeight;
        this.slideT = 0;
        this.state = 'idle';
        this.ads = false;
        this.sprintHeld = false;
        this._noSprintT = 0;                 // firing drops the sprint for this long
        this.tilt = 0;
        // CAMERA BOB AND THE MOVEMENT SHAKES. Measured from the reference footage:
        // 0.97 deg peak to peak vertical at 3.53 Hz and 1.6 deg lateral at 1.76 Hz.
        // Amplitudes here are half those, because they are amplitudes, not peak to peak.
        this.bobPhase = 0;
        this.camBobP = 0;
        this.camBobY = 0;
        this._shakes = [];
        this.lean = 0;
        this.kick = 0;
        this.kickYaw = 0;
        this.kickVel = 0;
        this.kickYawVel = 0;
        this.locked = false;
        this.onGround = true;
        this.speed = 0;
        this.crouchLatch = false;
        this.stanceLevel = 0;          // 0 stand, 1 crouch, 2 prone
        this.crouchBlend = 0;
        this.proneBlend = 0;
        this.touchMode = false;
        this.touchMoveX = 0;
        this.touchMoveY = 0;
        this.touchSprint = false;
        this.groundY = 0;
        this.voxel = null;
        this.radius = 0.42;
        this.time = 0;

        const dom = this.app.graphicsDevice.canvas;

        this._onKeyDown = (e) => {
            this.keys[e.keyCode] = true;
            if (e.keyCode === K.C || e.keyCode === K.CTRL) this.toggleCrouch();
            if (e.keyCode === K.X) this.cycleStance();
            if (e.keyCode === K.SPACE) this.jump();
            if (e.keyCode === K.SPACE || e.keyCode === K.CTRL) e.preventDefault();
        };
        this._onKeyUp = (e) => { this.keys[e.keyCode] = false; };
        this._onMouseMove = (e) => {
            if (!this.locked) return;
            const scale = this.ads ? this.mouseSensitivity * this.adsSensitivityScale : this.mouseSensitivity;
            this.yaw += ((window.DUST_INVERT && window.DUST_INVERT.x) ? 1 : -1) * e.movementX * scale;
            this.pitch = math.clamp(this.pitch - e.movementY * scale, -1.45, 1.45);
        };
        this._onMouseDown = (e) => {
            if (!this.locked) { dom.requestPointerLock(); return; }
            if (e.button === 2) this.ads = true;
        };
        this._onMouseUp = (e) => { if (e.button === 2) this.ads = false; };
        this._onLockChange = () => { this.locked = document.pointerLockElement === dom; };
        this._onContext = (e) => e.preventDefault();

        window.addEventListener('keydown', this._onKeyDown);
        window.addEventListener('keyup', this._onKeyUp);
        window.addEventListener('mousemove', this._onMouseMove);
        window.addEventListener('mousedown', this._onMouseDown);
        window.addEventListener('mouseup', this._onMouseUp);
        window.addEventListener('contextmenu', this._onContext);
        document.addEventListener('pointerlockchange', this._onLockChange);

        this.entity.setPosition(0, this.groundY, 0);
        this._applyCamera(0);
    }

    setCamera(entity) { this.camera = entity; }

    setGroundY(y) { this.groundY = y; }
    // THE FLOOR IS NOT ALWAYS ONE HEIGHT. A blockout arena has no voxel grid, so without this the
    // player walked on a flat plane at groundY and floated over anything lower - the Pit's
    // terraces and floor. The owner of the world supplies the surface; the constant is only the
    // fallback when it does not answer.
    setGroundFn(fn) { this.groundFn = fn || null; }
    // HORIZONTAL COLLISION FOR ARENAS WITH NO VOXEL GRID. Without this the player walked straight
    // through the Pit's perimeter wall and out of the arena - measured on the served build: z went
    // -40.5, -41, -42, -43.25, -44.5, -45.75 through a wall whose face is at -41.4. The boxes the
    // arena is built from are already registered for the ground query, so they are the walls too.
    setSolids(list) { this.solids = list || null; }
    blockedAt(x, z, feetY) {
        const S = this.solids;
        if (!S || !S.length) return false;
        const r = 0.34;                        // half a player's width
        const lo = feetY + 0.05;               // anything at or below the feet is floor, not wall
        const hi = feetY + 1.75;               // head height
        const step = this.stepUp;              // a riser this low is walked up, not blocked
        for (let i = 0; i < S.length; i++) {
            const b = S[i];
            if (b.max.y <= lo + step) continue;   // floor or a climbable riser
            if (b.min.y >= hi) continue;          // overhead
            if (x + r < b.min.x || x - r > b.max.x || z + r < b.min.z || z - r > b.max.z) continue;
            return true;
        }
        return false;
    }

    setVoxelWorld(vw) { this.voxel = vw; }

    // capsule test against the voxel grid: a ring of points at knee, waist and chest
    blocked(x, y, z) {
        const vw = this.voxel;
        if (!vw) return false;
        const r = this.radius;
        const hs = [y + 0.18, y + 0.85, y + 1.55];
        for (let h = 0; h < hs.length; h++) {
            if (vw.blocks(x, hs[h], z, y, this.stepUp)) return true;
            for (let a = 0; a < 8; a++) {
                const ang = (a * Math.PI) / 4;
                if (vw.blocks(x + Math.cos(ang) * r, hs[h], z + Math.sin(ang) * r, y, this.stepUp)) return true;
            }
        }
        return false;
    }

    // touch input: x = strafe (-1..1), y = forward (1 = forward), mag = stick deflection
    setTouchMove(x, y, mag) {
        this.touchMoveX = Math.abs(x) < 0.06 ? 0 : x;
        this.touchMoveY = Math.abs(y) < 0.06 ? 0 : y;
        this.touchSprint = (mag || 0) > 0.84;
    }

    // touch look: pixels dragged, converted with the same sensitivity as the mouse
    // exact pixel sensitivity, used by the touch layer to match the old build
    lookPixels(dx, dy, s) {
        const k = (s === undefined ? 0.0032 : s) * (this.ads ? (this.adsSensMul || 1.25) : 1);
        this.yaw += ((window.DUST_INVERT && window.DUST_INVERT.x) ? 1 : -1) * dx * k;
        this.pitch = math.clamp(this.pitch - dy * k, -1.45, 1.45);
    }

    lookDelta(dx, dy) {
        const scale = (this.ads ? this.mouseSensitivity * this.adsSensitivityScale : this.mouseSensitivity) * 2.4;
        this.yaw += ((window.DUST_INVERT && window.DUST_INVERT.x) ? 1 : -1) * dx * scale;
        this.pitch = math.clamp(this.pitch - dy * scale, -1.45, 1.45);
    }


    // a one-shot camera shake: amp in degrees, dur in ms. PROPOSED values from the
    // movement spec for jump and landing; measured bob is separate and continuous.
    shake(amp, dur, ampY) {
        this._shakes = this._shakes || [];
        this._shakes.push({ amp: amp, dur: dur || 120, ampY: ampY || 0, t0: performance.now() });
    }

    // called by the weapon when the trigger is pulled mid-sprint
    cancelSprint(t) { this._noSprintT = t || 0.30; }

    get isSprinting() { return this.sprintHeld && this.state !== 'slide' && this.onGround && this.speed > this.walkSpeed * 1.05; }
    get isSliding() { return this.slideT > 0; }
    get stance() {
        if (this.slideT > 0) return 'slide';
        return this.stanceLevel === 2 ? 'prone' : (this.stanceLevel === 1 ? 'crouch' : 'stand');
    }
    // prone and crouch are slower on the ground and tighter with the weapon
    get speedMul() { return this.stanceLevel === 2 ? this.proneSpeedMul : (this.stanceLevel === 1 ? this.crouchSpeedMul : 1); }
    get spreadMul() { return this.stanceLevel === 2 ? this.proneSpreadMul : (this.stanceLevel === 1 ? this.crouchSpreadMul : 1); }
    // and the third thing a stance buys: the weapon kicks less the lower he is
    get recoilMul() { return this.stanceLevel === 2 ? this.proneRecoilMul : (this.stanceLevel === 1 ? this.crouchRecoilMul : 1); }

    setStance(level) {
        this.stanceLevel = Math.max(0, Math.min(2, level));
    }

    // stand -> crouch -> prone -> stand, for the touch button
    cycleStance() {
        if (this.slideT > 0) { this.endSlide(false); return; }
        if (!this.onGround) return;
        // THE STANCE BUTTON COULD NEVER SLIDE. toggleCrouch (the keyboard path) slides when he is
        // sprinting; cycleStance, which is the TOUCH button he actually presses, went straight to
        // crouch - so on his phone "pressing slide" left him standing. Same rule in both paths now.
        if (this.speed > this.walkSpeed * 1.25 && this.stanceLevel === 0) { this.startSlide(); return; }
        this.setStance(this.stanceLevel === 0 ? 1 : (this.stanceLevel === 1 ? 2 : 0));
    }

    toggleCrouch() {
        if (this.slideT > 0) { this.endSlide(false); return; }          // slide cancel
        if (!this.onGround) return;
        if (this.speed > this.walkSpeed * 1.25 && this.stanceLevel === 0) { this.startSlide(); return; }
        this.setStance(this.stanceLevel === 1 ? 0 : 1);
    }

    startSlide() {
        this.slideT = this.slideDuration;
        const dir = this._forwardFlat();
        this.vel.x = dir.x * this.slideBurstSpeed;
        this.vel.z = dir.z * this.slideBurstSpeed;
        this.state = 'slide';
    }

    endSlide(keepSpeed) {
        this.slideT = 0;
        this.state = this.onGround ? 'ground' : 'air';
        if (!keepSpeed) {
            const len = Math.hypot(this.vel.x, this.vel.z);
            const cap = this.walkSpeed;
            if (len > cap) { this.vel.x *= cap / len; this.vel.z *= cap / len; }
        }
    }

    jump() {
        if (!this.onGround) return;
        this.setStance(0);                                              // a jump stands him up
        if (this.slideT > 0) this.endSlide(true);                        // jump cancel
        this.vel.y = this.jumpVelocity;
        this.onGround = false;
        this.shake(-1.2, 80);            // PROPOSED: take-off kick, 1.2 deg down over 80 ms
        this.state = 'air';
    }

    addRecoil(pitch, yaw) {
        // an impulse, not a position: the barrel snaps up, a spring brings it
        // back down and overshoots a touch. That settle is the recoil feel.
        this.kickVel += pitch * 26;
        this.kickYawVel += yaw * 20;
    }

    _forwardFlat() {
        const s = Math.sin(this.yaw), c = Math.cos(this.yaw);
        return new Vec3(-s, 0, -c);
    }

    update(dt) {
        if (window.DUST && window.DUST.game && window.DUST.game.paused) return;
        dt = Math.min(dt, 0.05);
        this.time += dt;
        // you cannot sprint crouched or prone: the stance owns the speed
        // FIRING CANCELS SPRINT. Pulling the trigger drops the sprint for a moment, so a
        // player never has to stop moving to shoot - the standard phone-shooter behaviour.
        if (this._noSprintT > 0) this._noSprintT = Math.max(0, this._noSprintT - (typeof dt === 'number' ? dt : 0.016));
        const sprint = (!!(this.keys[K.SHIFT]) || this.touchSprint) && this.stanceLevel === 0 && !(this._noSprintT > 0);
        this.sprintHeld = sprint;

        // wish direction in yaw space
        let fx = 0, fz = 0;
        if (this.keys[K.W]) fz -= 1;
        if (this.keys[K.S]) fz += 1;
        if (this.keys[K.A]) fx -= 1;
        if (this.keys[K.D]) fx += 1;
        if (this.touchMode && (this.touchMoveX !== 0 || this.touchMoveY !== 0)) {
            fx = this.touchMoveX;
            fz = -this.touchMoveY;
        }
        const wl = Math.hypot(fx, fz);
        const s = Math.sin(this.yaw), c = Math.cos(this.yaw);
        if (wl > 0) {
            fx /= wl; fz /= wl;
            this.wish.x = fx * c + fz * s;
            this.wish.z = -fx * s + fz * c;
        } else { this.wish.x = 0; this.wish.z = 0; }

        const strafing = wl > 0 && Math.abs(fx) > 0.2;

        if (this.slideT > 0) {
            this.slideT -= dt;
            const decay = Math.exp(-this.slideFriction * dt);
            this.vel.x *= decay;
            this.vel.z *= decay;
            const sp = Math.hypot(this.vel.x, this.vel.z);
            if (this.slideT <= 0 || sp < this.slideEndSpeed) this.endSlide(false);
        } else {
            // ANALOG SPEED: the stick's own magnitude drives the gait. Pushing it a
            // little walks, pushing it fully runs, sprint is still the shift button.
            // Before this the magnitude was normalised away and he moved at exactly
            // walkSpeed for any deflection, which is why the character read as static.
            // THE STICK CURVE, rebuilt from the filmstrip. Two faults were measured on
            // the old one: it floored at 44 percent of walkSpeed, so every deflection
            // from 0 to 0.30 gave exactly 2.20 m/s and the first third of the stick did
            // nothing; and sprint switched on above 0.84, so the speed stepped 4.20 to
            // 6.48 with nothing between. Now the curve starts at zero and the sprint
            // ramps in over the top of the stick, so there is a speed for every
            // deflection and no step anywhere on it.
            const mag = Math.min(1, wl);
            this.gaitMag = mag;
            const m = Math.max(0, (mag - this.stickDeadzone) / Math.max(0.01, 1 - this.stickDeadzone));
            // smoothstep, not linear: the bottom of the stick is a slow walk (a third
            // of the stick is about a third of walk speed, not all of it), the middle
            // is close to linear, and the top eases into the run
            const eased = m * m * (3 - 2 * m);
            const analog = this.walkSpeed * eased;
            // sprint adds on top, smoothly: 0 at sprintBlendStart, 1 at full stick
            let sprintBlend = 0;
            if (sprint && wl > 0) {
                const b = Math.max(0, Math.min(1, (mag - this.sprintBlendStart) / Math.max(0.01, 1 - this.sprintBlendStart)));
                sprintBlend = b * b * (3 - 2 * b);
            }
            this.sprintBlend = sprintBlend;
            const target = (wl > 0 ? analog + (this.sprintSpeed - this.walkSpeed) * sprintBlend : 0) * this.speedMul;
            const wantX = this.wish.x * target, wantZ = this.wish.z * target;
            const rate = this.onGround ? (wl > 0 ? (sprint ? this.sprintAccel : this.groundAccel) : this.groundDecel) : this.airControl;
            const k = 1 - Math.exp(-rate * dt);
            this.vel.x += (wantX - this.vel.x) * (this.onGround ? k : k * 0.35);
            this.vel.z += (wantZ - this.vel.z) * (this.onGround ? k : k * 0.35);
            if (this.onGround) this.state = wl > 0 ? (sprintBlend > 0.5 ? 'sprint' : 'walk') : 'idle';
            else this.state = 'air';
        }

        // gravity + integration
        this.vel.y -= this.gravity * dt;
        const pos = this.entity.getPosition();

        if (this.voxel) {
            // voxel path: axis-separated moves so he slides along walls instead of sticking
            let nx = pos.x + this.vel.x * dt;
            let nz = pos.z + this.vel.z * dt;
            // STEP UP, don't stop dead. If the way is blocked, look for a floor within
            // the allowance and climb onto it. Without this a one-cell ledge is a wall
            // and a recessed pocket is a trap he cannot walk, back or jump out of.
            const tryStep = (tx, tz) => {
                if (!this.blocked(tx, pos.y, tz)) return 0;
                const up = this.voxel.floorAt(tx, pos.y + this.stepUp + 0.15, tz, 5);
                if (isFinite(up) && up > pos.y + 0.02 && up - pos.y <= this.stepUp && !this.blocked(tx, up + 0.05, tz)) return up - pos.y;
                return 0;
            };
            const stepX = this.blocked(nx, pos.y, pos.z) ? tryStep(nx, pos.z) : 0;
            if (this.blocked(nx, pos.y, pos.z) && !stepX) { nx = pos.x; this.vel.x *= 0.2; }
            const stepZ = this.blocked(nx, pos.y, nz) ? tryStep(nx, nz) : 0;
            if (this.blocked(nx, pos.y, nz) && !stepZ) { nz = pos.z; this.vel.z *= 0.2; }
            const stepLift = Math.max(stepX, stepZ);
            if (stepLift > 0) pos.y += stepLift;

            let ny = pos.y + this.vel.y * dt;
            const ground = this.voxel.floorAt(nx, pos.y + 0.6, nz, 4);
            if (this.vel.y <= 0 && isFinite(ground) && ny <= ground + 0.02) {
                ny = ground;
                if (!this.onGround && this.vel.y < -2.5) this.shake(-2.4, 150);   // PROPOSED: landing dip
                this.vel.y = 0;
                if (!this.onGround) this.state = 'ground';
                this.onGround = true;
            } else if (this.vel.y > 0 && this.blocked(nx, ny + 0.05, nz)) {
                ny = pos.y;
                this.vel.y = 0;
            } else {
                this.onGround = false;
            }

            this.entity.setPosition(nx, ny, nz);
            this.speed = Math.hypot(this.vel.x, this.vel.z);
            this._applyCamera(dt, strafing, fx);
            return;
        }

        // AXIS SEPARATED, the same shape as the voxel branch: try X, then Z, so he slides along a
        // wall instead of sticking to it.
        let nx = pos.x + this.vel.x * dt;
        let nz = pos.z + this.vel.z * dt;
        if (this.blockedAt(nx, pos.z, pos.y)) { nx = pos.x; this.vel.x = 0; }
        if (this.blockedAt(nx, nz, pos.y)) { nz = pos.z; this.vel.z = 0; }
        const next = new Vec3(nx, pos.y + this.vel.y * dt, nz);
        let gy = this.groundY;
        if (this.groundFn) {
            try {
                const f = this.groundFn(next.x, next.z, next.y);
                if (typeof f === 'number' && isFinite(f)) gy = f;
            } catch (e) { }
        }
        if (next.y <= gy) { next.y = gy; this.vel.y = 0; if (!this.onGround) this.state = 'ground'; this.onGround = true; }
        else if (next.y > gy + 0.02) this.onGround = false;


        const prev = this.entity.getPosition();
        this.entity.setPosition(next);
        this.speed = Math.hypot(this.vel.x, this.vel.z) || Math.hypot(next.x - prev.x, next.z - prev.z) / Math.max(dt, 1e-4);

        this._applyCamera(dt, strafing, fx);
    }

    // _resolve() was here: the AABB push-out pass. The player collides through the
    // voxel grid only (see the voxel branch above), and this pass was unreachable
    // whenever a voxel world was loaded, which is always. Removed with the list.

    _applyCamera(dt, strafing, strafeAxis) {
        const targetEye = this.slideT > 0 ? this.slideEyeHeight
            : (this.stanceLevel === 2 ? this.proneEyeHeight : (this.stanceLevel === 1 ? this.crouchEyeHeight : this.standEyeHeight));
        // blends for the body pose: the third-person model leans into a crouch and
        // tips over onto its front for prone
        const bl = dt > 0 ? 1 - Math.exp(-10 * dt) : 1;
        this.crouchBlend += ((this.stanceLevel === 1 ? 1 : 0) - this.crouchBlend) * bl;
        this.proneBlend += ((this.stanceLevel === 2 ? 1 : 0) - this.proneBlend) * bl;
        const eyeLerp = dt > 0 ? 1 - Math.exp(-this.stanceLerp * dt) : 1;
        this.eye += (targetEye - this.eye) * eyeLerp;

        const targetLean = this.slideT > 0 ? this.slideLean : 0;
        this.lean += (targetLean - this.lean) * (dt > 0 ? 1 - Math.exp(-8 * dt) : 1);

        // the walk cycle needs the same lateral input the tilt uses, to turn the hips
        // toward a strafe instead of pumping the legs straight ahead
        this._strafeAxis = strafing ? Math.sign(strafeAxis || 1) : 0;
        const targetTilt = strafing ? -this.strafeTilt * Math.sign(strafeAxis || 1) : 0;
        this.tilt += (targetTilt - this.tilt) * (dt > 0 ? 1 - Math.exp(-this.tiltLerp * dt) : 1);

        if (dt > 0) {
            // sub-stepped so the spring behaves the same at 60 fps and at 3 fps
            const KS = 300, KD = 24;
            const n = Math.max(1, Math.ceil(dt / 0.008));
            const h = dt / n;
            for (let i = 0; i < n; i++) {
                this.kickVel += (-KS * this.kick - KD * this.kickVel) * h;
                this.kick = Math.max(-0.015, Math.min(this.recoilPitch, this.kick + this.kickVel * h));
                this.kickYawVel += (-KS * this.kickYaw - KD * this.kickYawVel) * h;
                this.kickYaw = Math.max(-0.02, Math.min(0.02, this.kickYaw + this.kickYawVel * h));
            }
        }

        // THE CAMERA MOVES WITH THE LEGS. It did not before: the weapon bobbed and the
        // body bobbed, but nothing wrote a camera bob, which is why movement read as
        // dead. Two sines, two axes, and the cost is four multiplies a frame - it is
        // computed here, once, next to the one place the camera is turned.
        const spd = Math.min(1, (this.speed || 0) / 6.9);
        const groundedNow = this.onGround ? 1 : 0;
        const moveAmt = spd * groundedNow;
        const blendNow = this.sprintBlend || 0;
        this.bobPhase += (dt > 0 ? dt : 0.016) * Math.PI * 2 * 3.53;
        const bobScale = moveAmt * (0.35 + 0.65 * blendNow) * (this.ads ? 0.35 : 1);
        this.camBobP = Math.sin(this.bobPhase) * 0.485 * bobScale;
        this.camBobY = Math.sin(this.bobPhase * 0.5) * 0.80 * bobScale;
        // one-shot shakes: jump, landing, crouch, stand. A bump that starts and ends at
        // zero, so nothing can leave the view tilted when it expires.
        let shakeP = 0, shakeY = 0;
        if (this._shakes.length) {
            const nowS = performance.now();
            this._shakes = this._shakes.filter((k) => nowS - k.t0 < k.dur);
            for (const k of this._shakes) {
                const p = Math.min(1, Math.max(0, (nowS - k.t0) / k.dur));
                const bump = Math.sin(Math.PI * p);
                shakeP += k.amp * bump;
                shakeY += (k.ampY || 0) * bump;
            }
        }

        if (this.camera) {
            // THE FIRST-PERSON EYE HAS TO LEAVE THE BODY WHEN HE IS PRONE. At the prone eye height
            // (0.34 m) the camera sat inside his own chest, which is the "I am seeing my body inside
            // my body" report. In prone the eye moves forward of the chest and a little up, so it is
            // at his head end looking down the weapon instead of inside the torso.
            const proneFwd = (this.stanceLevel === 2) ? -(0.42 + 0.30 * (this.proneBlend || 0)) : 0;
            const proneUp = (this.stanceLevel === 2) ? 0.12 * (this.proneBlend || 0) : 0;
            this.camera.setLocalPosition(0, this.eye + proneUp, proneFwd);
            // setEulerAngles takes DEGREES in this build. We hold pitch, yaw and
            // tilt in radians, so feeding them straight in turned the camera by
            // 0.96 degrees instead of 55 - which reads as "the screen does not move".
            const R2D = 180 / Math.PI;
            // the world-euler write replaces the rig's own rotation, so carry the
            // rig's tilt (the third-person -6 deg down angle) across by hand; it is
            // 0 in first person, which leaves that path exactly as it was
            // setEulerAngles on the camera writes WORLD space on this build, so the
            // rig's own -6 never reaches the camera - the hand-added term was the ONLY
            // reason third person had a down tilt, and deleting it flattened the view.
            // It is back as an explicit constant: the rig's local euler is used only as
            // the signal that we are in third person, never as the angle itself.
            const rig = this.camera.parent;
            const rigLocal = (rig && rig !== this.entity) ? rig.getLocalEulerAngles().x : 0;
            const rigPitch = Math.abs(rigLocal) > 0.5 ? -6 : 0;
            // THE FINAL PITCH AND ROLL ARE BOUNDED HERE, at the one place the camera
            // is turned. Every term feeding them is already clamped or lerped, but the
            // view has been flipping upside down mid-match, and a view that passes
            // vertical inverts: at 90 degrees the camera's up vector has no horizontal
            // component, so anything that pushes past it snaps the picture over while
            // the DOM HUD stays exactly where it is. Bounding the sum makes that
            // impossible no matter which term misbehaves.
            const PITCH_LIMIT = 83 * Math.PI / 180;
            const pitchOut = Math.max(-PITCH_LIMIT, Math.min(PITCH_LIMIT, this.pitch + this.kick));
            const tiltOut = Math.max(-0.9, Math.min(0.9, this.tilt));
            // THE RIG'S OWN PITCH IS PART OF THE SUM and it is not a small number: in
            // third person it is -6, but getEulerAngles can represent the same rotation
            // as something near +/-180, and adding that to the pitch threw the camera
            // past vertical while the DOM HUD stayed level - the live flip, seen alive
            // at 56 HP. Bound the TOTAL, not just the controller's share.
            const totalPitch = Math.max(-88, Math.min(88, pitchOut * R2D + rigPitch));
            if (Math.abs(totalPitch) > 87 && !this._pitchWarn) {
                this._pitchWarn = true;
                console.warn('pitch guard: pitch=' + (pitchOut * R2D).toFixed(2) + ' rigPitch=' + rigPitch.toFixed(2) + ' total=' + totalPitch.toFixed(2));
            }
            if (Math.abs(totalPitch) < 80) this._pitchWarn = false;
            this.camera.setEulerAngles(totalPitch + this.camBobP + shakeP,
                (this.yaw + this.kickYaw) * R2D + this.camBobY + shakeY,
                tiltOut * R2D);
            const cam = this.camera.camera;
            if (cam) {
                // the FOV widen rides the same blend, so the picture opens as the speed
                // comes on instead of snapping at the moment the label changes
                const sprintAdd = this.sprintFovAdd * (this.sprintBlend || 0);
                const slideAdd = this.slideT > 0 ? this.slideFovAdd : 0;
                const targetFov = this.ads ? this.adsFov : this.baseFov + sprintAdd + slideAdd;
                const k = dt > 0 ? 1 - Math.exp(-this.fovLerp * dt) : 1;
                cam.fov += (targetFov - cam.fov) * k;
            }
        }
        this.entity.setEulerAngles(0, (this.yaw + this.kickYaw) * (180 / Math.PI), 0);
    }

    onDestroy() {
        window.removeEventListener('keydown', this._onKeyDown);
        window.removeEventListener('keyup', this._onKeyUp);
        window.removeEventListener('mousemove', this._onMouseMove);
        window.removeEventListener('mousedown', this._onMouseDown);
        window.removeEventListener('mouseup', this._onMouseUp);
        window.removeEventListener('contextmenu', this._onContext);
        document.removeEventListener('pointerlockchange', this._onLockChange);
    }
}
