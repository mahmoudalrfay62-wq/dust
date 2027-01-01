# Credits

Third-party models and their licences. Anything that enters the build gets an entry
here before it goes in, with the author, the model, the licence and a link.

## fps pistol Animated

- Author: DJMaesen (@bumstrum) on Sketchfab
- Model: "fps pistol Animated"
- Licence: CC Attribution (Creative Commons Attribution)
- Source: https://sketchfab.com/3d-models/fps-pistol-animated-a8cdd6c2e936484aaf67e1786c8320d9
- Short link as sent: https://skfb.ly/6T9wN
- Published: 7 June 2019
- Notes: first-person pistol with a gloved right hand and forearm, 18.5k triangles,
 9.4k vertices, 2k maps, muzzle brake can be disabled. Animation ranges listed by the
 author: fireA 0-9, reloadA 9-64, reloadB 65-130, hide 131-142, wield 142-177,
 ambient 179-204, melee 205-224 (frame numbers, not seconds).

Attribution requirement: credit the author and the licence wherever this model ships,
and say if it was modified.

## MW 2019 Fennec Vipers GMOD MW Base

- Source: Sketchfab, sent to the project by the owner of this game
- Status: content ripped from Call of Duty: Modern Warfare 2019. It is NOT a licensed
 asset and there is no licence granting use. The title also references GMOD, so it may
 have passed through Garry's Mod before reaching Sketchfab; the chain of custody is not
 documented and is not claimed here.
- Use: private project between the owner and his friends, no commercial distribution.
 He was told this at the time and accepted that use.
- Consequence: if this project is ever published or sold, this entry is the first thing
 that has to be dealt with. It is recorded rather than omitted so that nobody
 discovers it later by accident.

## animation of fire shoot (flame VFX)

- Model: "animation of fire shoot (flame VFX)"
- Author: space88engineer
- Licence: CC Attribution (Creative Commons Attribution 4.0) - "Share & adapt with credit"
- Source: https://sketchfab.com/3d-models/animation-of-fire-shoot-flame-vfx-40af8e4b4f9f477da34ebe3cf1885039
- Short link as sent: https://skfb.ly/oUNON
- Sent to the project by the owner of this game as the replacement for our hand-drawn
 muzzle flash.

Attribution requirement: the author must be credited and the licence named wherever this
asset ships, and any modification stated. Commercial use is allowed by the licence, so
unlike the Fennec this one can go out with the game as it stands - provided the credit
above travels with it.

Intended use: the shot flash, placed at MUZZLE_FORWARD_M (0.161 m down the barrel from
tag_flash_0153), played once per shot for its own duration rather than restarted every
round. Not yet in the build.

## Lucide icons (touch control glyphs)

- Source: lucide-static 0.460.0, https://github.com/lucide-icons/lucide
- Licence: ISC (permissive; the copyright notice and this permission notice must be
 included in copies). Recorded here so the notice travels with the build.
- Used for: the glyphs on the touch discs only - flame (FIRE), crosshair (AIM),
 arrow-up (JUMP), person-standing (STANCE), move-down (SLIDE), refresh-cw (RELOAD),
 eye (VIEW), bomb (GRENADE). Each is the icon's own markup, embedded at build time
 and scaled from its 24x24 box into the layer's 48x48 one. No icon is modified
 beyond that scale.
- Downloaded: 30 December 2026, from cdn.jsdelivr.net/npm/lucide-static@0.460.0/icons/.
- Not used: any Call of Duty artwork. The look is a modern mobile shooter, the
 artwork is ours to ship.

## PeerJS 1.5.4 (MIT)
\`peerjs.min.js\` (repo root - the upload flow puts it there, and Pages serves the root) - the client library for the six-digit room path in ONLINE. MIT licence,
no account and no card needed: it is what lets two phones find each other by a room number
instead of copying a 2.6 kB invite link between them. Source: https://peerjs.com
(unpkg build of the \`peerjs\` npm package, version 1.5.4). The public broker it connects to is
\`0.peerjs.com\`, a free shared service we do not own - which is why the old link/code exchange
stays available behind "trouble connecting".

## Tank model (WAR mode)
- \`tank.glb\` - "Tank" by **Quaternius**, from Poly Pizza: https://poly.pizza/m/cW3zvvkMOM (part of the Animated Tank Pack, https://poly.pizza/bundle/Animated-Tank-Pack-0tfvbeAJkU)
- Licence: **Public Domain (CC0)** - free for personal and commercial use, no attribution required; credited here anyway.
- Used as the hull of the WAR-mode tanks, with its own \`Tank_Turret\` and \`Tank_Gun\` nodes so the turret turns and the barrel stays part of it. Two liveries (Egypt sand, Argentina light blue) by tinting the cloned materials at runtime.
- Loaded only with \`?tankart=1\` until a frame of it in a match has been seen; the box tanks remain the default.

- \`assets/bot-soldier.glb\` - "Soldier" by **KolosStudios**, from Poly Pizza: https://poly.pizza/m/XT8jgwSesV - **CC-BY 3.0**, credit required. Texture-mapped soldier with an M4 in hand. Used as the enemy body for the bots; the two team colourways are a diffuse tint on the model's own textured material (Egypt olive, Argentina pale blue-grey), not a repaint.

## Unrecorded assets, inventoried 2026-12-31

These files are in the tree with no licence record. They were sourced before this file existed and the
origin was not written down. Recorded here honestly rather than left blank, because an unrecorded asset
in a game that may be published is a real risk.

- \`kev-soldier.glb\` - the player's third-person body. Provenance unknown (sourced before CREDITS.md).
 ONE mesh, ONE material "Default-Material", no texture image. **Action: replace or identify before any
 public release.**
- \`kev-anims.glb\`, \`kev-prone.glb\`, \`kev-rifle.glb\` - the clip sets and the rifle authored for the Kevin
 rig. Provenance unknown; the prone set was retargeted offline onto Kevin's bone names.
- \`assets/anims-core.glb\` - the procedural body's clip set. Provenance unknown.
- \`coverfire_map.glb\`, \`fennec.glb\`, \`velikan.glb\` - map/vehicle models. Provenance unknown.
- \`assets/sky-4k.jpg\`, \`assets/sky-sunset-4k.jpg\` - sky panoramas. Provenance unknown.

- \`knight.glb\` - "Character Pack: Adventurers" by **Kay Lousberg (KayKit)**, **CC0**: https://github.com/KayKit-Game-Assets/KayKit-Character-Pack-Adventures-1.0 (Characters/gltf/Knight.glb). Textured, rigged, 76 authored clips on one skeleton (Idle, Walk, Run, Jump, Dodge, Lie_Down/Lie_Idle/Lie_StandUp, Ranged Aim/Reload/Shoot, Death). Used as the PLAYER's third-person body with the armour meshes switched off; the same pack carries Rogue / Mage / Barbarian on the same rig. \`?body=kev\` reverts to the previous body.


## Dunes dressing - Poly Haven (CC0)

The first arena to wear real environment assets instead of authored grey boxes. Every
model and texture below comes from Poly Haven and is released **CC0** (public domain), so
no attribution is required by the licence. It is recorded here anyway, and each
modification is stated, because the models were reduced for a phone.

- `assets/dunes-boulder.glb` - "Namaqualand Boulder 03", Poly Haven, **CC0**.
  Source: https://polyhaven.com/a/namaqualand_boulder_03
  Modified: decimated from 64,826 to 4,000 triangles, diffuse map resized to 512 px,
  normal and AO/roughness maps dropped.
- `assets/dunes-rocks.glb` - "Namaqualand Rocks 01", Poly Haven, **CC0**.
  Source: https://polyhaven.com/a/namaqualand_rocks_01
  Modified: each of its four rock meshes decimated to 4,000 triangles (16,000 total),
  diffuse resized to 512 px, normal and AO maps dropped.
- `assets/dunes-trunk.glb` - "Dead Quiver Trunk", Poly Haven, **CC0**.
  Source: https://polyhaven.com/a/dead_quiver_trunk
  Modified: decimated from 17,978 to 3,000 triangles, diffuse resized to 512 px.
- `assets/dunes-sand.jpg` - "Aerial Sand", diffuse map only, Poly Haven, **CC0**.
  Source: https://polyhaven.com/a/aerial_sand
  Modified: resized to 512 px, JPEG quality 84.

Used as dressing for the Dunes arena only. Nothing here is solid, nothing sits inside the
wall line, and the arena's ridges, bunker, crate line and sight lines are untouched.

## Pit dressing - Poly Haven (CC0)

Weathered stone for the Pit arena. Both from Poly Haven, **CC0**, recorded here with the
modification stated because the maps were downscaled for a phone.

- `assets/pit-stone.jpg` - "Cliff Side" (diffuse), Poly Haven, **CC0**.
  Source: https://polyhaven.com/a/cliff_side
  Modified: resized to 512 px, JPEG quality 84.
- `assets/pit-ground.jpg` - "Dirt Aerial 02" (diffuse), Poly Haven, **CC0**.
  Source: https://polyhaven.com/a/dirt_aerial_02
  Modified: resized to 512 px, JPEG quality 84.

Used as material on the Pit's terraces, stairs, blocks and ground slabs only. No geometry,
no position and no cover changes with them.

## Port dressing - Poly Haven props

All three are CC0 (public domain, no attribution required; credited anyway). Downloaded
from Poly Haven, scaled down and re-exported to a 512 diffuse map by the project.

- `assets/ind-drum-blue.glb` - "Barrel 03", Serhii Khromov, https://polyhaven.com/a/barrel_03 - CC0
- `assets/ind-drum-rust.glb` - "Barrel_01", Jorge Camacho, https://polyhaven.com/a/Barrel_01 - CC0
- `assets/ind-tyre.glb` - "Old Tyre", MP, https://polyhaven.com/a/old_tyre - CC0

## Port containers - 40 ft ISO shipping container

- Author: tevy.dev
- Model: "40 ft Shipping Container" (v1, 2026-11-08)
- Licence: CC0 1.0 (public domain dedication)
- Source: https://tevy.dev/models/shipping-container-40ft
- File used: `assets/cont40-lod1.glb`, 6,880 triangles, 837 KB. The LOD2 file (664 tris)
  is also downloaded but not used.
- Notes: 12.24 x 2.51 x 2.6 m natively, base at y = 0, long axis on Z, double doors on the
  +Z end, no text or codes on the paint. Instanced 61 times in the Port arena and scaled to
  the map owner's container size (12.2 x 2.44 x 2.59). Not modified beyond scale and
  placement.

## Weapons - Poly Pizza

All eight are CC-BY 3.0: attribution is REQUIRED. Credit the author and the licence
wherever these ship, and say if they were modified. They were converted to .glb and
their textures kept as delivered.

- `assets/wpn-ar-mk14.glb` - "MK14", austincford, https://poly.pizza/m/lNGPW2NGPZ - CC-BY 3.0
- `assets/wpn-ar-mdr.glb` - "MDR", austincford, https://poly.pizza/m/DdK4yHu7fi - CC-BY 3.0
- `assets/wpn-smg-mpx.glb` - "MPX", austincford, https://poly.pizza/m/p7sAqeuUWR - CC-BY 3.0
- `assets/wpn-smg-mpsd.glb` - "Mpsd", austincford, https://poly.pizza/m/Wj8MhwBVF5 - CC-BY 3.0
- `assets/wpn-sniper-srsa1.glb` - "SRSA1", austincford, https://poly.pizza/m/4FyY7r5sjB - CC-BY 3.0
- `assets/wpn-pistol-p226.glb` - "P226", austincford, https://poly.pizza/m/tsBFT7K4Ud - CC-BY 3.0
- `assets/wpn-ar-scarl.glb` - "ScarL", AdamKokrito, https://poly.pizza/m/ab1V8RlPDc - CC-BY 3.0
- `assets/wpn-shotgun-spas12.glb` - "Spas12 shotgun", AdamKokrito, https://poly.pizza/m/nG2RqClIj2 - CC-BY 3.0

## Character rigs for the player's body

- `assets/chr-swat.glb` - "SWAT", Quaternius, https://poly.pizza/m/Btfn3G5Xv4 - **CC0 1.0**
  86 nodes, 24 clips (Idle, Walk, Run, Run_Shoot, Gun_Shoot, Idle_Gun, Death, Roll, ...),
  textured: Swat, Swat_Black, Skin, Visor. Bones: CharacterArmature root, UpperArm/LowerArm/Wrist
  .L/.R. No reload clip and no prop bone - the rifle mounts on Wrist.R.
- `assets/chr-rifleman.glb` - "Soldier", KolosStudios, https://poly.pizza/m/p0wFrzSVLS - **CC-BY 3.0**
  59 nodes, 5 clips (Rifle@Aim, Rifle@AimShoot, Rifle@Reload, Rifle@Run, Rifle@Shoot), textured.
  Held as the alternative: it is the one with a RELOAD clip.
