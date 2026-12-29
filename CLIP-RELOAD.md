# The reload comes from the model's own clips, not from poses

Measured 29 Dec on the live build. Read this before touching reload-anim.mjs.

## The clips
fennec.glb ships 13 animation assets, already in the asset registry as type
"animation" (AnimTrack). Names are animation/0..12; the file carries no clip names.
Durations: /12 0.583, /6 0.958, /5 1.083, /7 1.625, /8 1.625, /9 1.625, /0 1.750,
/1 1.917, /3 4.042, /10 4.042, /4 4.417, /11 4.417, /2 6.417.

ONLY FOUR ANIMATE THE MAGAZINE'S OWN BONES - j_mag1_0167, j_mag2_0196 and
j_magrelease_0206. Those are the reloads: /3, /10 (4.042 s) and /4, /11 (4.417 s),
two pairs, tactical and empty. The other nine animate j_mag2 alone (the mag riding
the gun) and never the release.

## The clips DO drive our bones
Driving clip /3 curve-by-curve, resolving each curve to a bone BY NAME in the skin
returned by pickViewmodelSkin(), 80 of 81 curves found their bone, 0 missing, and
the left wrist moves 0.452 m off rest. Same skeleton, no retargeting.

## What does NOT work: the anim component
The curve paths address the tree as
Sketchfab_model/001bbab...fbx/Object_2/RootNode/attachment_vm_sm_victor_receiver_skeleton/Object_16/_rootJoint/...
Our tree has _rootJoint ABOVE Object_16 and no Sketchfab_model node. An anim
component on the model root therefore binds nothing: the wrist moved 0.000 m over
the whole clip. Drive the curves by bone name instead of fixing the hierarchy.

## Curve data layout
Each curve: { _paths: [{ entityPath: [...], component: 'graph', propertyPath: ['localRotation'|'localPosition'] }], _input, _output, _interpolation }.
_input is the key times, _output the packed key values. NOTE: a first attempt that
assumed _output holds `stride = len/keys` floats per key applied a pose but never
changed it - the wrist read 0.452 m at every sampled time. Work out the real stride
from one curve before trusting the sampler (this is the open bug).

## Timing
/3 is 4.042 s. For his 1.5 s readable reload the time-scale is 4.042 / 1.5 = 2.69.
Check the clip's first and last frames sit at rest before claiming it loops; a
scaled clip that no longer starts and ends at rest pops on every reload.

## The pose system this replaces
reload-anim.mjs solves key poses by coordinate search and blends them. It works
(the three numbers proved it: glove 0.623 m, mag 0.334 m, cant 12.9% of frame) but
he rejected how it looks - "like a still picture". It stays only until the clip
plays end to end, then it should be deleted from the path, not layered under the clip.
