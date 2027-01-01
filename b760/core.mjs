import { Script, Vec3, Vec2, Mat4, Quat, Color, Entity, Layer, StandardMaterial, BoundingBox, ShaderMaterial, Texture, MeshInstance, createMesh, PRIMITIVE_TRIANGLES, SEMANTIC_POSITION, SEMANTIC_TEXCOORD0, PIXELFORMAT_RGBA8, ADDRESS_REPEAT, FILTER_LINEAR_MIPMAP_LINEAR, FILTER_LINEAR, TONEMAP_ACES, CULLFACE_FRONT, CULLFACE_NONE, BLEND_ADDITIVE, BLEND_NORMAL, DefaultAnimBinder, AnimEvaluator, AnimClip, LAYERID_WORLD } from 'playcanvas';
import { PlayerMovement } from './player-movement.mjs?v753';
import { ASSET_SLOTS, loadSlots, loadModel } from './asset-loader.mjs?v753';
import { isTouchDevice, initTouchControls } from 'dust-touch';
import { VoxelWorld } from './voxel.mjs?v753';
import { Weapon } from './gun.mjs?v753';
import { pickViewmodelSkin, armBones, restPose } from './viewmodel-ik.mjs?v753';
import { buildReloadPoses, poseAt } from './reload-anim.mjs?v753';
import { Fx } from './fx.mjs?v753';
import { carryQuat, RIFLE_GRIP_LOCAL, RIFLE_FORE_LOCAL, dressRifle } from './carry.mjs?v753';
import { solveTwoBoneIK } from './arm-ik.mjs?v753';
// plog WAS NEVER DEFINED IN THIS MODULE, AND THAT IS WHY THE TANK NEVER DREW. rooms.mjs has its own
// plog; core.mjs called it in four places anyway. The tank fit computed its bounds and then died on
// `plog('tank-model', ...)` - a ReferenceError thrown INSIDE the try, whose catch called plog again
// and threw again, so execution never reached addChild and every tank was marked dressed with no
// model. One ring buffer, and nothing here may throw.
function plog(ev, extra) {
    try {
        const log = (window.__dustLog = window.__dustLog || []);
        log.push({ t: Date.now(), ev: String(ev), extra: extra === undefined ? null : extra });
        if (log.length > 200) log.shift();
        if (window.__dustVerbose) console.debug('[dust]', ev, extra);
    } catch (e) { }
}
import { fitCrouchLegs, fitProneLegs, liftProneHead, proneForward, fitSlideLegs, leanBody, levelHead, plantFoot, levelProneTorso } from './stance.mjs?v753';
import { applyPhotoSky } from './dust-sky.mjs?v753';
import { DeathRagdoll } from './ragdoll-bots.mjs?v753';

// contact-shadow sprite: a real PNG with a 256-step alpha ramp, not a canvas gradient
const SHADOW_B64 = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAQAAAAEACAYAAABccqhmAAA/FElEQVR42u196ZIbPc8rJD/3f8cWz4/zpsqfQgKg2pPZuqtSmbHbHi9NEAQ34D7u4z7u4z7u4z7u4z7u4z7u4z7u4z7u4z7u4z7u4z7u4z7u4z7u4z5+2DHuj+DXfJ8DQBjf+X5OJPffxw0A9/FFvrNRGPokRs0MP4rnY+fFDRA3ANzHx31Ho/jORuM7db/rV7BwvD+7LW5QuAHgPvrfRWX0jvc/of0OKFS3M5CI4rYbEG4AuI/C0NnvIMAQTUbQMfwhPDoLC9bLfRkQVKHHfdwA8KONvjJk5fkzo98BYBSx/9gMbmxGHpuxZuepMED9nP0fd7hwA8Bv8fTD9PxIjNvVAkbivavXFQcMoEP3HeMf/2MKKEDhPm4A+FFGPxohQBUKoHi+aHy/jBEoHYAxgyrmr8CBsYI7w3ADwLel97vhzgIcHABgMf8gBp1912Hc5ub/XaGPnReEJSwCGPdxA8CX+QzHgdevgGASA2f6AAhTUCEBS//BiP8zg2cefxDjViCxkrDhPm4A+HRvn90+G2wARCdwAGA0XnuWNVAg4AqArh5QefWV/FyFBetmBDcA/OtjFgafGX3l6XcACAIoEGChDPtddQDdMMAJERjVZ2HC68/rDg9uAPhXn9csjD4DAKULZD/H9jwhDN9hCZmHZ7ddif1dIAj0UoMhGEHcjOAGgI+m+oN4ficEqOg90wKY0Xc8/TsKglwA6DIA9rPDBBgbuMHgBoC3efzK8CtjZ6q/ox8oo8/ofycsCNP4BzHu7HmiQf27YLAb+3jx+oop3McNAG3DfzXkCV/sU1RfMYBOVSD7Pt0W4UoA7FT+VXE4E/z2kuAlNADFApYID+7jBoAW3R/gop9K/f2J4xUbcMBBGb7j+RljUK2+CgD2x6/t9oW/i4ecOoAKIJYBEhkA3EBwA8BfxyTGPYSHZwwB0LUCDtV3QwBWNRjE2BkLYEDgagBOCIADT+8CAAOGGwB++fufB4Y/kser+H8StgGcVQW61L8y7Kx8uDLqgXPR71QDCAEM6xAEbjbwywEgM3DFAqqYf5rx/tX+gG4zEAsdqpJh1hMQhz9fAQDHyGEa+37br2cD4xe/51nE+crLKzBwAIBVBSphMBq3Q9D86mDqPkyvD/Sq/04Kfk6Nf7/v+VvZwPiF77cy+Fkwg8rTT0HtZ2HQLO6fTbrvzAJgDUK7oSomwHSArKWXxf4wDL5iALs4iMSzI/l9FSBQnX8DwA97rzMx7goUKnrvaALqvk44UDECJfhV37E7IsyZ+uPE/E4IABHbg3j/VYiCKzFqRxf4VWHB+EWGD+L5lQDopgFV0RAaP6MhAu6PD3Kee4QJCsrjoxHru7G90gPWobH/OhAYv8T4HYO/kgm4Uirs1AXAMH72naq0oOvtWbyv6H0XBEAMGugV/7ggsLOJ9dNBYPzg96UMXAEBSKjgpAK7FYFuufCpFtD1/pl46OgCAT3qS2kATs1/R+xTXj+7vwKHGwC+ifFnxjvhCYETXo1ABhS7KFhlCGbh2asOwJMKwez5I/n5RA+AGfvHBQDIGEFVALQSMRBE5FNMIIiIeAPAFz0ccc8NAaYw8go4mLF3awIYUMD4OQQAsHifUf9hGvYA7/1XIJCJgcr7r4YQeAoGcQPA1zR+ZuTTjPWVBuCkC7NMQnbf/rjs9041YMCfEOQMAkURBihd4KQF2BkOqvr/mdfu3Md+/1EgMH4QkE1B+zsswKH+J+XCwLVsgDsbkM0AzHL9lVbgCH5uJoAN93QpPxIDXLiWAVjgZcIVKKwGe7oB4B+JfVPQ+R0gnJDhSoegMwqsMyeAGTQrB3YEwS4LGPDm/TPar9iAW+3nKP8u3Udi5MsAjhsAPon2K6PfDX0S+j6bINBNBzI9gImHjtfPYn13YQjz/hlT6Hh+lQ5Uk4GvdPot1AVDyvhDeP8fAQL//RDjzyr3BgkFIGL8To0Aawtm8wLdqcKuFrCX/mbiIase3I1/4mwM+BBUfzfqP5/VKpjFaZff2J5jFu8rU/bX9l2sl8eu7TlWU0y9GcCb4v3KyDOa74QKVfyvegFUOlBVBQJ6hLhTBpxpAPPC5+zSfkcEdBZ/qBDAaepRuX7X6yva/2OYwPhhxu+CgpMVUEwAqBuGgPMKwSr2Z1rAyajwKjRguoAT+ztZACUIsrr/7LxlCoCL/Axi1Oznb50m/O8HGP80hD6mC3TrBRxRsAMCDu13Q4IdKDqGzyh/dxBIdltVWZhtJB7wRoXN4vXuRv+Hxj+Qpw2RaCPz5fH7z2v7nvf74jsZ1Xc1fifWd4p83PQgcH1ykHMfCL13xoR3GoGGkQmIAwYA6Jz+QL3UQzEAlfJzW4CZwNcRAVmYcDOANxg/y807xq9YgFtEdCUb0J0anDGDTlaAMQBnMlAlBrLpwaz6L1P2K29fefOZMAAm/mHz0KMIIfbPPfP2lWaTsYIFvWfxZgAN45/N/11gANEI3BJhJg4qw3eqAKuloSwEmOAjwUJcD6oAyKkBcDQAEEpejfEC6rl+qrDnNW53Yv7ObVntwJfXBMY3M/7ZAIXMeB8iQ+B6fyckAK61DLsaQHcgSAUErC2YgUJHEOwM/+iO/HLVfyckeG6vpZMRyABh3QDQPx5NBuDm/x+F8V7VBWBmDJw5gUrtrxhCJzugxoM5Xr9r8Ow8Z97fgtcD0KkAXKhTf6oXoGIAGZisGwD8YwqPPg3PPwsggfFY4Lx92AGHDhB0sgCqMlB975Xir0aBsbDg6sJP1hug6vhVqrALBJ2agFXcdouAhvFXHnVCd+qxHgDX20+cVQoq2t/x/p1wAAIUsgGhFRN4LSAKcs4wFP8dfMaLgQ1D9NsNtqruy4aQzOJ3J6VXiXzZY9m52WfzpUDgqzEA5t2Vwt+tC3C7BJ0QQOkBzvSg02yAYgCO0e+G7GwHioP/r7KA0yk/ELTeFfzY78zrV0LhzQCSi1XR/V29d+f1nbQFj4KFANdShJ2QYL8voBuFsrkAp2PBugAA5Pn+IYS9B85q/1FQ+8zzZ6k9lsqb2/O9njOQpwl3ZlAxsLgB4O8PzjEoGAbqpganoQ8M85zds0+clQJX50URzoQQBTuZAAhR0OkAZMY+hCbwarjD8Op/NJ69JmAkBgz83zqCEAZfGf/jf8JeBhwVeO9hwZeZJfCVAAAi3ncM21H23ZoBt3BIKf+qYchlARN+ObCzTdgpAUaDBXQWfmQ6wGup7gN5OW/FIGZyfgYIOxAM5P0FlTaAQhOAEf9HAgg3AKBO5eGiEc83AcdJfQDbLATkBUDdWYFuXQCbDcDoqdMINMB7BbKCn5FQfpaNWAlITfCa/6xCcG7GuIjgt7/+yptXz52JsDMRD+dn6wGfDQAntfyOaOcYvzMX8IQNdLcLAbxKcP95NP53moGymH8Io3dDgFfDeIDn+Of2mPVC8SvxbmznZcafxfav39vaYvZVgG9Wgvzn9uf2nrOGpd34R/KaflUWwDHW/edMDHyA5/9PugU7zIDF/qdjw7rVgU5YAMIM2KhwxQo69f87I3BSf0Bvi49S6Z1WX7e670T9fy0O2n/+VQyAxcrV7+xxipJ35gcq/QEGGHxEVqADAG4nYBSebuDvPPdu0BN1S2+mBcztsSgEv5n8vrawIPsbK2FNUYQSUcT+GYi9UvaqyWgm+kYVNmSs5FcBQLebbwgm0O0Q7IqEXfrfTRMC/txANkdQrQnPaPwkAuAjAYUwbstAoRICH0Tsq9qHZwIMleq/CgBbyedYdfRlYDtFejCS59qB8FnoBz8aADLjZR5QGfvruQ/w6b9MJ3DCBXfDMAxWAJzNDFDefhrqfwUGrC0YhfoP9PoAMk8/SBqxSvtVKb9INISsRoBV9yEx4le9YBLPX6UHB/6uNsyeZ/1kAKgu8gld9dcd0V1V6l3dGdBJCzIdQIGfMx/Q1QKQiFSd8eCV1x/C8wP15J/Mw7M04X7uSIy1UuVfafYsKP4kIBCFeIcCVAbq/H92nS58UpHQZwCAq7o7xT7daT9uHp8xgc5mIbUuvDsjYBSfJUQGoDsklNF7FJQ1i5lBqDzwd2PP3Iw2uz1Ium8KUMh0jUznQPIadw/+BE/dZoadgfyz+C7jpwGAaxiq+8+dDtQtC65mBXS8vLNaTN0O9CcGhQAIZvxK+a+8/SBe/0EEvkjYSJb+W6iLfCoDZ1V+SGL0in5n+spKwHQJTWAkQFaFCj8aAJTRKK8+miChSoJZmDBxXh/wUctEGCBkrMFNBWbnVGGCMxR0F/seRVzOxL6sa28k3j/w96DP19+zKr+M9o//eeFMEIztO957D1hxz077WZlwBoD4aQAwhTesUnzzUBdwjFgZ/cMQAzuVgadtwoPoKCo1yOL9zlBQ1fPvxP0P8Fl9Sv2vUpO7oJd9HlndP2MPwxD0FvH87BrPQo9nwtjWTwCAk848RY1PG35OPHl31XgVOgB+oxMEALjlwRkoAF4RUCXysc0/mXeHEPseRPGvUn87CwDyRh4U3rWqbWBGOgqBUYVlM2ENu7GDAEn8RABwBEFmlCql19ELpgEaHbBwUoNVxqJTJdjNACCJ3UcRk6MAAiSGvItxVcnva1xftf6uRF1HkSJjMX8Unjt7DJs2nNF91T8wt8/qWegxmUaQZRK+NQBM5AUUbu+9ygC4LcKAN2zE+XudaUIAHzemUoOAVy5cAUA1G4AVAGXeky3/rLxYxgD2i30V6bwo0nCTiIE7K8jEtZWwnseLBpAxBZavHwl4PsFbtZ0sQNYK/u0AIDOkd4pkM6FYzhShbnag4/GvZiZgMIBJjL3y/l1RkPX2D/DBINg8Z5b/fyAf09Xp8KvAYBV0fUC38UbhhVkadhYawyiEwElSkUw7iO8IAJWnmmZo0NnEc6IDzIPbqulAnUEi714kouJ9Zvws5Vep/iHCCID3CuxsQAmAuzjHUn1D6AEowo0s3ZcVFIWh7LPrmRUN7YVOHz474L9/YPxOd9zVLjxl+MC1HoFZZCbcIqDu/MBML1Denw0Hcct9u2k/lgYc8Ob9TfA2X4iwJISBB0nZgWQUqi1AMJT90YzzRxEifbge8JEAwFBwCoUf0BN+O002HeX+HVkCJQZ2JgeNQk+ZxecdRAvoVAIOUwR0SncfguLv3n3/Wxm9ZnP82KgugA/2eA113Go/ZvwZGEfyPFF8lyhCry8LAIq+QyjerncGerMDnIGjnS5BdxEJAwHH+DurxAG+QNQZElLF/gwM9hx/tflnF/4eqMt7X713ttVX5fhZg07l5Uei8oOECzvjqWL+Z/LaVA9AZTffAgCUuu2KZWiKZmxIpxob5gh/jgDoth1DpAhnYtDTSP+5+wAqjxKFB6qo/0woPtsdOBIjVaO8WOqtWtHNmFFm0MvMAgSh7ZUXV4U/IwHuPXx44gOKgx4flPqbhpE9ktsfpief5P4r5w/yGFZ+rIBFlS4/oCcWq/c5RdZlNgTUCT3fwClwqsKVLAxytya7W5JgAl4mdmaj0dwsSjfjol7bt6oDqHLuI7ndUfyzrIEroLklwVX5sTtKvNOpqERNV884EQKrC44tAak8eTZANFPnB/LV3vvfyyb+sM6+jAnsJcFIsgZVCFA1/QC8xPfVk1e1/yhCMKbbVHUAbxcD3wkAKg89CyBgue4JvyDIKezpCHlo3u+2CZ/0B3TSTUF0ABTpOhUOqC3BiwCKo/wH8oKgP3/7WQDBIJmBgXo9V5X2YyFU1ehThRxV6XBG/50K2Q8RBN/NADojsKqMwclsPTW5x5kXOBtpS9e7O1T6tC5gN5RheH0UcXWV7svSbZkI+EBe6APocV+ZMVdlv1GIfH/+niMAsr79kTCKKOJ4CAW/AuYnyXw98Y8HhrwTANTADRj02yl+YUYIeENDZ8N7d+Pi09VjJ6FNBQwqDq0Kgibq7j+AL/9khT7YQGEgHxqiZvhlo7tVyo2l/ypBcJ8iVBlzVXbMmFoWKgQJ66IAi7cUB/33Rs8PEZt22l0dyg9Bw2fTcztiWAdAHAFuirAAxeMAvyTYnRKcbQKKxBCBPN+f0f1d1X4g7+6rSnyzoR1sym41TZilAbM6/zBYQmaAgzymMvSqFoDpAW/TAv57k/E7qbppGjgz9lOBrWP87rQit5NQFQZ1Zx2eDAqtLkAGAo6XVwCw1/1DGDlQb/TZzxkvqbHX3/ewASIECJK2Y3n9UXjlSrhTxUORpAkdUTC+CgM4TeM45094QzmAXuVdtWF4CmM/2SXQ6Rqsiobc3QEVEKiBoAAvAup4f9Zeuxv/3hyU/ZxR82osGDOw3biBeg7hszDyrODIyd5EkQXIjHsSkfLbMABA1/8P83lwyAocrwv0WoKH0Cw6xq9CArdRCAYQOOXAqutvFwTVxN9Jfs8q44C8jLfaxaco/kA+wbfaiehM7KmKfEYBVqwoq7rmniIjMb4KA1DGCsNbT9Njs317jtjYLT92Zwu+c4sxDAG1Ev8AXvo7ST1AdizBBjKPz8Z7VZQ/+30WCn8FDJWxZbfv1XVZRV/WROVc7yrOz1KCKOL8bIz5W0HgKgBMQ4xzq7mqhZmqSOZ0JZg7ehxNz/7ujcNuMdBAf1EIwKcADZFHd1Z3V6FBNXwko9hsmm6I1BkK9Xwgr8uv5gaEyMSoLAAKsFCzBCtG9pYegXcwgN1YYMT8MOJ3FWIA/uAOx+CBa9N+GbA8ks/KaXUG9Agxpp2EeaEMEQbMxEtXekHV5af6+av+/VWk8LJinqp/P0RuHUTkC0LDp4jRQdKV7LyncGBBQLp1XOkFYGJYNXe/MpQH6pr96vaH4X3Z87q9AQ/yOlTn4Xx5/MNgDu7fZpmTR4N1VJ93BUiMpbGBL0BdmOQON3FKnpFQdhSZjCqFHc3aCWYfYZzvvv5Kizk2/qsMQH2x06Ss7EJQuXTl5Z0wgBXwVL0NaD7nyVwB1fXIPrMg4mB28YdgAtWG3yDKdVbaOw3V/3UHH4rUWcCbu1+1/T5evHwYdL7y3qysNwpl/wne889EP3ylEMAtX53m+apLDPBbjN3sAA7BQomGgD8/oLtU1AHTzqIQNRochQiYVellyz1e4+4s3t9DgKy0OUu5PQtxDUTMywCkSvsN8AYeVd7LwKJaFRZC3GOdlkeVgacA4IhQLn1j56niF4isghJjTub/O7UIE7qJ6B0zBIF88rLK/Wepr6zpJ6sCzEQ/pfzvr+fVmy7kRT8T9cozFILhE17RDevqc+L5YTCN6ryqIci9/vchI8+vygCctd9KMFTGPgtqDpEOVAIkM/RpGrQLLq7Xd2osVEagyuCwOHX33A/U8//CyAy8hgAoxLRsd181dbeasMuMMhP6HKEuyxY8TaGP1ftXr2cIRrKupgP/e4Px48CDzyZ4TPBhmSCCoEvz3RDgZFmIs3lYPSdEHYBTHuwIWqwhSI38Av5e3Y1EuV4i1RYJ3T+dyJsp9TCyJk6sHyTj4hhwFOAxi880S/E+r4DAf4fGX9FoFm+6dMoZu+0ykE71ngNYnRmCndXm7vrxCjAAvTDUUZ8h0mhVnj9b75X1/Fez+9Qwz4whvIYKAN8zsDfbLOiW3BN6HoWuooAhiCbDUpGX24PfxQBOSnhhCFyK5ipvp8RJZZxosogJvbEYqLv/XDagWk1POwIzEGDTf6uhn7swxSr9sgxGxgIqSg/kwzezTEEQOh+inmKn+04oXLEPZhMn4TU+gwE4Hn2ab9zddOtQ8VN9gjUhdcaCsZBAxfidcMPdIwhykbMxYKNI902SGUBi5BXtX4VXfuLvnntFlSsN4Eli7V1vUFV92TDQEE4iS/9lm3+rFeFqqMsiNQcfAgAnOcmTZh+YF/fJWrFpin5XdIyT5aKs2xEHAFDVqWcZAqCe3+eEANkUnYG89n+K9OIOCgGvlbfy2kvoAEGouJPSA+pNvyq9x6h89TjVbtwCg6ulwM7m2tHw8Cx+7Xi6rtingMExeGXQOGAMp2lBGGlXNTacrf+uUn/ZVp9IlP09J8+m9yDx+FMAQ1YkNArQQ1JLoJT4aKRbnTqMU5Z6+bjCAEbzTbILmC3JcLw/GmDj/P1pCIfA2aZjdx9hBwggBEHWHlx9Z5XXn/DWgWV9/SApPrasg503iUcdRCDd/z6rdHSae4KkFYF6lmOIbFoQpjH+NQM4HcOdXYRZw8kpxUfTIyp2AHhzBwDdlnwycqy7IJVVNToXbRbDDyP1N5AP8Rwk/VcV/fx5vscm5rHuvkU8dmVMrOIvMy6QdKCa8IsiNFHpx6odmU0wRmFfbwOAIeg/oDfVAnWvQLcTkFEtt5zY3UCkphR1F5x2NxFV+kCXNWXfkxr5zVJ/1fpubDF8Ntknm8NXtedmAmC2TacSLKvRW51MFohXDiMDgAP27NQcOCXEH8IAAn7JrfPGlajolAzD/EJP4i226KQ7EagzV7A7R9Atyc4o70Rd95/F/Y8i5w/UU36yz/q10OdJmNwTeugm0wDYd7uMeP9kQGe1er3qDXCEPsde8K8YgGOgThihELAjBCqV39U2WBpzwgtX3B4DBSSsfqGjgah6AFaV5673zgqI2CjuWSj+08wGdGg825XosFs3fV3dvgSwgIQd1XepNgtfBoAuzVeGmJ27x9VKzQZ0IUxHiDxJNaLplava/5PNw+PgfQB6QzBL+bGmn5Vc6NU6Lmettlq5HULUjSQtpyYmVynErBIvqznIhnlkRURhePMQLCIMMHobAChVtWMMjlgVZhqrE8udnK9YiysAqvgfJA3mTB6ugK0C6Sm+ZwYElfj32utfCYpZSe7eypup+qofvwpPmZrvTOipVP6sC69L5cN0qkp7y/7GejcATNOLO6OnHMFjmjRdUX/1dyv13FXnAb8pyPHozsiw0QACkM+kUoyrVWC7981m+Y8tjp8kJFBNO0A90muQTIMqtlEjtxg4AH7jD5A37mS29YReBMqKlbLnDCcM6DIA5YlVliDgjYsCdI/AgJcOcTvHMo/uMAo3J+8q/yeThadRDzBEjjkDgZUIhHs76izYQLXld0EPwdxTfKywB3jPlt0hDDWLt6uUG5st6DBbBdxKV3s7A6heBJtPH+R+NLwTzMzBFeXf0SzcsdCnNQtu599sipAMIGdCvaO4uFcCDFWRD4ShA/VaLqbuD6H6ZzsG3c/aqQBU+fxd/3CuGZZSdDYAuTrCMQAM4s2zve8dZlCxAxg57U7xhWIC0xQnuwzjZO7BKSNQmQEGomwbEKv3r6r92Iw+EFBwCmsqzYhNzFXMD0bmBOT1MgPs0nonPc5mCbbSgg4AZBV7TlGOMmpAr/Tax1Oh6d1PMhrOxCLHW7uPraYadZX/2QAAJJ8vSEzPlP9qo2+2Xw/gxT4s/g4Rf7MGG1b+XMX3ahPPQF6s5LBb1Xy0DNtiswKs+L/DANAwYMDbV58BRBCDV9THqRnoGPRJRqG7atxdc6ZYgbtZaCSG7sz6H6gHe2Qz/FkbLyvdZVtzq6Ufzne/GjE3y34xBqAq8hx7UECUgc+lMOAUAKp+aCeEcPv9FYIqZK9exzSzFY4G0fX6HVbQ7RisOhBVg1AUmYBMCIxC+JuN/6v5e2FeG1FcAwBvBmLiXDaeC0UGIoQg6DDNaIp8EOyGrSO7DABhxHROn4AjKroCnxPfnm4cUvMIO7oETEahMgSdLURVetL5XjLqPw3hz+niY0ZYxe8sV8926QURNxUDcecCqHBDzRlwDJvteQRxivHONKBTHBHwllAMoid0waA6b5/5PhuefZDYuLPJptNYlKWh3rGfQNU6gAiB2Gh9EK+/i3tVI0+1ZmwUxnuS/hrisU5IV6X9svsW8fK7QMjAYJmMgYUlHxYCMLSZ4kOcAvVc6u1QcaU7OF4c8OoElGDIGMEUoIAm7T8RJytvwjYBPROhjvX2Vyk9BpYhhOE9ZeiGr05KzNEllCrvVPGNRFdxG4uq0MMJHy4BgJNTZiAR5EWPIh6dDVYQTQFSpXeqrkeHjZxMSJ7Q8wbc9OBsCJvVOC6n6QcFA1BKOsttj8S7KrVbsa5lhI1oePlhOpuq/DcMLx2mSKk+Rwl+HREwjLxpRulcBuBO/HU6sJSxh8kaYBr+aQiQhShZDI8EDLrlw9VntS+Z2P/fB3pknX2B9xQ+7Z+LMt5hxMfOzD3H+UVxHTGtzNXXVBbA9fwjCaEuhQBOimQ3dDcz4Nw+ig8qoOfeO5mIzvvtiHuO4OkKh47u4I4Q2w3s9XP908Tz2L7bJS7QrEx337vHOvbYwgzGnoKIaOo7UZ+jYmwgIBRFXM8e44TBCgiq89+SBXAM1GUGjqgD1KPCXGbgVHupkKFKHV4dAXXqId0dBEo3qAx6z+lXs/yzvD7g9ePD/FxYfbsCWWexpmrJzbyoqzswcZw5qGXaXfYal6EZvCUL4Lb2sr5lFmZU8T8TXroiCIvr3d2ETm02GyrixJSnBUuMCVQGVA3zzEZeA3UVXHdFtlvjrtp/XUEZApxd7aarJ4SZ3coAdUEPcTkSBLvdgGGcp2YHKCBxqgcdYVAJdDA9hBNSqNsDdVk0kszJSdOQIxqqhpR4CQcW/q7MzGb5dRZqOKW2zIijQeWjEec7HtMxcHX9hfm+M5a0zNfestvZTKW8ZRZ5g04xwwoDUKp21ym8egcs3PSPG0a43WiV51di4Z9/j+S2E0GxOw1JhXBsx2Ennnf0HXfO3miAjyNkZ06zCypOKC2d9rxgwEoQgfHBRuP5FcUL+PnRKMDE/ZthsgEciKNuuFTV/2cGWRk7A4EHvBVorrjLxq872SCVyqy+X2cwqkvPnb9daQZhfueVNqMmCbHr/BgA2JM5SyWceMqNa1S8f9Iw5D5WhTSqhBOFV1NxpQLWk2Gk0/x3snfREUjD+O6G8IRuERcEwHd6SYBrKeITrU05hW540waAgD/AMIwXGSbguFN/HRYxCM3vCEed8ES9N+eLc0p4O8YIIxxw9yHCEM8c0HeqPFEIy2GARpjMLdCrGgzUcyuVAOgW0MEEwWiCVpsBqOaDQE8giYu6QEDnQndgclKZSKibk6c92crqGEwYFLQjfDIGMIgGkBn+RJ2pGSZNPhGZ3c+gck6DgEE0rv3KyTlsR8X7Ib7/6ho52g48Dy7c6ot1OwLdOLsjIA4BDqMhtLglnhkQovFZnG5WcoyhExY4MwxawpLwVBAsz9ntp9gpYxBsYvGJ/tVhJY5I2S1VPtFkWiFAdqGrPfM4QNQujakMr1pocVL9p5gMizmHoaGw/nylY3RiVFZOXI0hc2Pb0QSCyjN32eWAN/1GpYKVY1A9KM612vXU3dg+TBt8uwioGnxGUwPoGIv7IXUEGLfia5ixmdoAG8h7yFn86KrATq9CNo7sqmDqAqkr8LqDXgBeIBbCWDoipMMWYYA7RMgQpp2oMP0tDKAjekWBeuOCoQZhJsrTOLG2qlx0Q5owVeZAPoOPfZ6dllbXMzoXpuNt3XCrCtPC+Luu93RiaDfUdLcoKdaiHGHnemDXcIvVntQBBPj+OBY7h4jfA15DSPf1VaxCXTSK+XQoXCs/2wBI9T6q179e/mWLPeOAuqr6dzW0g70nJ23MKHiY32Hn7ym20Q1rAK8moXofbWF6Ni+67lagMD7UMAW3MChi9UHGmw3N3QiLwrA6jOsqgGEz8gwEXrv+lgF4IV6TC6gVWA9xbqXHBPGCbnPOMD9Xh126TsXRDhxNpn10Q4COEbKcq6qbjoM35iD6yQd5JK4QEBomeseBAQ4COLvBP19+fzbYAFse6npyNM7v0l+YRhvkebqhhmJLgV4Pi7pms9DjiFk6DEDR+66wN0zBx0HLgLfiajS+TDQvAMc7BRGDQng0V8jajTeb4b//vIrb2e9u6BXG6w5T9HXo7ymALyKWOsDeSde6YeQ4vA6dz6itAbjU3o2Jg8Rkbvtwlf5T4lOYoMKopfI0ynMrT+PSa/W+mPHvXl8BgQM0MF93JYYOA4TDENq62s1oXCOV5w8TFJWBdxZ7dNrsL4uAR2WGgtZ0JtPC/JC73p55tyA0XukOXSrGaLdDvbP3ssjt+z8GBvvjGO13BckwwNAFypPQFQ1WG9Ap7654qTYxqefOytrjxB5mw3DZF6Mo3qkHDEMMVMbUAbcQngeGlqEKkxwjd+NNRfUzur8Lf0/kWYGnAURBBMbXc5cBEqcGr1iQCm/V31T6FROxXW8+DHs51dvo8Z9hTBN5RR2bx9/JY7peNXvMVYEw+5KHAYBVzjtICKFyvM4uviBCX6Xy74M6JvQ+uSwzEIZIGCQ8cOJ/xSiy51QeGA3QVeGfK8y5zqSjewWxCTcsPGYAThyeGUd3ikonpnLerFqv7NDT0aDsnfsdzwbDsJCEMZXQ90r3XzMBWUaArQZbJggoI3bek9s8c0VIy3SqYV6jYYi2XQc1DP3EabmXR2ck2B4LTxEzd4WiCd1DzsCm8t7VptsuIIXw3uxCH0QMrfSIh6DIbDff3slXrbpiHmoHk9XQG7LXvExlehmsKg7vc0BEpTerMV0hzonkdqdewuldOE4D/neAUFFQx2nG2K5XBaG9MA11GogfJNxxLqBAPfMNhhFPAlZre037Si4g39Kz7/Mb+HsXX+dzzPSESC7iKEKHMD+L6rtfhQG5tNqpa3DZWFeLckVJwMv0VOBx8hrtQqArU0e6KRKnZNjxJMNE9TA+RMVqMmNYhQi2EoHsiipe0f7KQ1dioPLybqahS/MV81pEVDwJQWAan6tjdTxxdZ0NI4xQuxE6uleLAbAv0I2LK4NCwSQqo1SbV6uLIgtbOoJUp8kjBPgM6NTeTpsz0P4Twz+Q7+bLdvKpZSoVYK0CrBhABGEBYegIrvF09CLHGSAB2IBOwzpCZjaHcDWEQ9cOUTClIwBg88icSq4TFB1JZkGFI/uHHIYRMyAahvd3avurx4+E2mcz+asL9nWFF9vO+/rviXo2vkPTT4AgA5aMtUTjM3YyC0MYLxpGm4UkmXZxoglBGH+3rqXFAhwA+CNIZfE/4FcvnSi9MNIw2TabIRhHh63AfH2vwt2fi+FhCExVPnoVYU+mCwD5wo5sBZfbNRckTKnKiiFCDyeVWBnkIsLZEuGBw2xdEXCREHXBm3+xCqAZCXC5LeAn2Yc2A1DnuVOEgbrIIkwUrTw1hNd8oM6pVp5/CDRnr2NsgLC2MCdT/FfBECqxbwe/iXoBR+bZBrw05jIEwUz/cGsHQEIHFZIqQHFTlA7DVXH/MhT7d4fY0XzdrSyAEzdX66RZ+gvgRTEnqQ1muE4RR4gLb6BfCNOp/d6pZhYa7IDwxP8d1Pl8OXcW73+YlBWm96/ShzD1gq5RA17DkatPVQNkl+HUqu+OeXOVqXBClqowyt0k1BYBR0O5VOFCp6LPvRC6VD3Ea9q9MUvTuYAwCoNGwgxmERZUQ0//GP5+AWYMDdDVZAAvMoqCemcZBkccdLSFKjyB8fxVrF5dTwu6nDljwatxPVYOUT1HmGD+NgCAIai5ntZROJUB7fGuEuuGKSJN8AIilhHIwCW7mIfQJypwePXuK3mtlfpfrU2DAHCQ91BpAwDvLHTERMcoK4bBtJaVKO+jeB63Z6HTVNadNeAIhSeTm9ohgDslRcXh03xD7gej9AP2Je7i5jJFOwZcw4jxQFJ9s2AJr158Fl5pIt/qW63rBklPZd/NamoCjDVUhuzG792aiRAMACYTckMMl9J3qL3bLGXT/w4AKNGLXegq7ba/8Wl8OCy2r7w2hKA3yHscSVgwyXuvQoSqtiHzIDPxfFW139jCg1kIrRV1XI2YeZmhwTJuY1kDp8zYqUJUGQ5W2MUYwCLGuEy9h6UqmTNeDc3kbQCg7p/Co6gYZafPw0yXhSksjibCVvH/DlyZke+hSeaFZnHRzQ0EMrX/leq/evzXMEFt5nVVbUcMdKoQl2AOrPpvGeFIFEbpsIdO85J7jvosF/wCtO7wETsU6GQBVJVWFMY8ijBgmLE2YwCVd35sr2UUynoWbz/QKwCqQoFM2Nufcz9n/+yyRp/d+J9JaDVRb9fphFiduFcZsasZBAkNFrwy7Dj83pQ3DiISumm9rMfByWSoVOKHagDqTTrjmZxKKAY8rjEqYBkCMXeP2y1Xrby/auAZCWhN5IU/e1fmSsQstqPPTYmyzyDz0pUIuBrgsYq/swQN73QChqDwnaGornNU7GCZttYdxvpWEVAJWs7wC3eAZpjnRuH5lTeYBcBUTIIpy9ji9mWECSjCggyM1kbzZwIWbO3VhLcB9+Tiy8Ibp2BoibBAhQyriLtVB6NbXNQtvImDz+vqpGU0weiyCKhU/zARM7vgh5FOQyKCZa9zwR+9rOJ7ph8wL/FqvA/UPfxIlH5sDGAkOsCfx6mFnkiyAOy7dKbwdLy5Kv5ZTXHONSQnNHCyCIDu+4dhzCqL1h1+4ryPt2oAELRxCOVTUfEuk1BGHETQq+JzVv+NApSckKMq6pkbW1gF7UcSArC0X7Ur77RGA6hz7q6gVzEAoF5SctKSvIwUXohQRXllpfu4qrybXmZM+dJxKgIyWu12l1Ws4GE+JgRbcHoGFG1y0nqK3ldz+oC/C1Qm8p6AV7Fv//1JWICzadgFgDDibze2X0nIsAzWsKBbjl1h77TXoGILy2ACIGDqDtl1R6xZx+OAAey75hkVfY2LhzgvmyU4i/uycybq6rdJHo/k/WTGMpPXxyrtqnMrJsXurxaLqImxTGhS49GVYs9ae5ch1Kn0oPt8S6QG3UlFQdJ0K/nf6W9YpvNch6DKhNMPB4AhYtDsvEmAhN0P42+AAAPMx4LcD/xd6wDoslsID9zZVacUXieu7DbehKHIu0q/EupYOODU/HeMRn0Oq2mcqtdhNV6zKjjqlFC/FQBgGn9mgLunzgQvp4bd/cf+ZgcA1GtmrECxgez/agnpMI3bTcU6/f4qzdaZH1gBRqUDQJyzGp61CjdYTQGreHTChGWkNgHeWFVVRoIwCHw0AEzTa44Dg+0YdRWOKBCZRjihAIKFBIOwBOXhqy1EndXoSqFW3kTF3qsBAJnBPA1PvYqLfqGXkYAwklOm0GUa6wP+ntuM9PYQYPd+s+F5Z/F4vAE8YIQMEAZeaQ+TxPLDAAIYAKEyLV0AULlrpux3J/m6jMLNELhZBUWrV+GJrxofDp8TpvfvzFVkguaHhQAs1p3Qwyiz2FoJh0Cf+juipAMIKARBGKCgDH2YwiCKMEHljN1sTFd0cozfKeZx0oUn3lep7e55p/F7VfN/wmZOpy5/CAC8y2sPEW87MbcKI9yYfgjFvntf9b+ax5c9v7uINJoAcEU0q7yUmgAM6FFiTPR7R/GRuxrdLSZSDESp/jg08HXV+K8AQKXUOym5d+gDeAMT6IYCTvrPEQFDhADVhhl3N5xD2x0xS6XSKoNmnk4ZK+slgDDe1fDY681e16HoJ8wBBSAukWL9cADopNRAageupvxmw1A7eXsHJEDShNX0nTAyAGxwJxqZANWKCug++m7RjWsk3epBVQlYqfUdvcD1tgv+KDSgH3Z0Qp8vwwCuevZZgAWIzgDDGCuvrlhFplso4c7J5zvPlYUMp8q/s8yio5B3YuoTJdzZG+B405OKQRieOIgn7mxSvmrkTrnwhzMAN3/fUfAdVjEb8fxosIBJcvLu82WevFpcwoCi80U6G45Y6TUKSn+avnJUcSX+ObSZAQOgewRUB6JTpeikEwFe2OQKj5VwuJLv8tMYgKL7jogH6DLcUTCBE/2ApeGUhx6Ft1ZswD2vM4VZxf8wle1upuA0TLiaFWAee6EXhqgUXFVCrTw5GsCpWIajq/xTAICh5FfCICummWZ+XVX5sdz7EH8DhFWEeF0qRDhJ6w14q6RRCH5AbxPOIkp4d+KvCgmWkR1Q1HkdqPpXaPmCrpZcJkAs8rq6acx/DgCV+t+pqDtV8lllnhtSqOq+YQBf5dHDUP8rgY81A1V9+/uFMkwvDjNeZa22nUo8t9oQF+sEYGgGrpbQKYl2ww9nQapj+OvU+7+TAVSe1s3bz4Z37jYDqfy9UvY7qT/gWtcf4M1VULF/J/0HnNUCwLzdEchODfGkbBkX/rYz6mwVabyrn7dKu34KAEAIda4g6Kb+pgAFGPc73hsmODB6z4Cnaud1RT82vWe/IFby80kNf8d7LdP7Af7UYPd/VnikQogTfaDTNVltTXK9P0vffioAqNz6NGh6lgLseGGV1uuCQad2QImHwzRqRyNwthgzkbDT1eau8e4WuiitoeudndhciWcLvZCkW4bspFwBXmvwluq/dwMAE+66cT8Em1BhglOU475GGNmJk/ZelQ5kW3uVMMgM3VX0lxkquOHFMo3QqZ5zvHm3PVmV+nb6GdzxZYqJwPxe8FUAAPBmBMA0/Nkw9mk+HoZh788RgkkoMGD1AFlVoFozVqn/bGxUdwoQ4NW/LxESqLx6p20WF7IDjOI7oYBiQAu63+Gk8ahTc/HpAPAuZV+JcZ2+e7fc103lOazA6fnPWIBr6CreP5lcDEEvXcENRgwNI5fd2SS0cFasxIS4jmC3RFoT6JVAd7su8VUAwFHr3RjdTcV1wgH1d6cp3jn03wWCLL3HjL4ydsUAlPGzddmqO24Jqq8U965u0GEBzqoyhyFcAZNTDcKtG/hyALCHAsr4nFZg1drbaddVBtkRBNEw+Kpa8LSrT7EBtwcgBMVVJahuscxV2l+NEXeag7qGvIzbV9PYldbgFBXhneLfRwBAHMb7ynhVqq3z3B3q79YFOFSfqfqdz5d5dQUY1cWzDIEQDdrvphs7k4i7Y8S64lwIkDvJRjj9Bd2U4nqn8b8bAFwa71T2qR6BKQxuNkS/KzF9p28gE/+6hq+m/nZr+dFMb51M1Ol2CzrG0B0K4mQNqqakTvPQKRCuw8/9ywFAJ903NxrsDuGYDeMdxs8QIYNj2E5IoG6rqvyU8n9SERhC7e8Y4Goa/Goa+TowdtcLqzbnjkZRhSid2gFVA4B3Gv9HMQBXEHSEPPec15TdbGQG0LwvCsEQ0Ft2shCgathRiz46hn9Cybt1/l2P5vT9dxp2lJgH6Fz8SSETLt7vZFAuT/35jBDAKQSaTWNnRh3w5vQ76r+K87tpvkorCXG70/qbqfgAX+cFnNP0jnDIpuZ0qvqcHv1OVgA4qyhkomO26qxiHx2mUTGVb8MATnLypyO5ppmi66j4TryvKv0YQ3D0gUjYgbt59nWtuFvco9JVJ9T4pGLvHYLeaty/Ds7rMCOXcThry748ALhhwNWRXKz5KIRw6OzvG8RDK02gSvGFYAYs5ncagE4Hgi7wBSKuF4WZSrsyR/BdE32uTEVeqLcenQxAcf/OtwKAE+OvVH+nMw8N9d9JLzoMwfkc4iAdGGaY4O6oRyH2qdCh27PupBW76UFn4UdnS886ABHVvLPglRQ7+sbbm34+AwBcqt/ZBKw8t8su3Co+1bDjqv0wtADW+IPCgB3DV1RSGTpEGvH0YnZGeHc2CMeFx3bGlXcr9k6LoD7c+P8FAHT0ABiUHKahd4S9LHTo5P+7YuCr4e8/O4Kh0gKiabyqFLi78w6GIQB5sw0aYl1HHOxOFlJgpkDgibOKwUVCqB8BAO4GHcDP44+GoboKfaef3wkVQqTxgLxMGAQk3AnA1eSYKwUryzAUCO9c5cwBv8lHgUDH4ysK3235dWJ6Z3nKtwcAZfDdBZwsdegwjE44UBlrFiJEYciO0McMmQHHSsCBeeIqjeiUAbvqdEcQ7LbeOsM62K6B7iTiLiB2QaETgv0IAFDG2kkZKkN2/74j1rm0fr/vXTX/DpNgF8/pkA9XAAT07HzAy8mfpAadycKqsejqEA+VzqtYk7MN+NsDQKA3nisr/w2i0jvqvbOF52Syz9UsQWbsbAy4S/1P5/qfzvFX6URnFJmzTNMZL97pMHRah7slxFXrbtXUswho/ggAUPS/M7q70yXY1Qa6E30DZ1N+3VFfmdEPeKq/ygK8YzAoyMXc7RtwF3qezBFUy0WvjvNyi5JcnWH9RAAI09szhd657UR/cIEiClbjxPYnQz/YOY6nPwGBJbySswiETQZympLW4Ws8XUR62nDk1Bm4YRX+lfD3WQCwG013jLfy1Oo+ZqinKUTmtUH0Avb4vRkoe97VEAw722YWdDrP7ewDejXvMDMIV5aJqOnBCghY1qNbMqz6FX4kAIAIeo7xu81B7L4wYvduFWA1/HOIxzhbfobIBDgrwDpdahBe66SlOBMiAb1DwF3p7Xr8bvnuycjx/b7ngcj5KwDANWTH45+WCYfJJBQLyMTEECFB5zwnRego+0gMr6sPoKEVOP32gK87dDoJgX7+PzNYt+MQ6BUuse7JHw8AgV4RkAoTYIKF83eUyh9m7O6+fzcsqM5TW4DVNFl3ffZJEw2gR5GfdBcCvXVjy2AcC95ugu7UIcDvPsRvAQAYin5nPqAqLQb6K73ccKDLNGAKf6zv3xX/duoNYaTLCAcAv8+eCWPu/sGTmvqT2fodrcFR+E8alX4lAFTGHobRd7z4icjnbOnNjJ2JeAO8JFhR+w71BzkHRhzs5PmdEMD19BDCXkfk69YxuKXHnXmDna5D/EYAcI28q8yfxPNqmEdApw4r0U6NC3N3ADhFQJ2QwB08edo336mtZ4VEy8g6VDF5ZxHo6cCQK+99faYBfjYAAHlq8LR19x3G77xeJwxwR3o5ocBAb+4fmqr/OyfzuHnujqoPnBUTndYLdFqLnfmEIO8Fvx0AOjF1Z0NPd0Pvu2L+KECgyvN3DN0p/83EvsB7SoEB3ToL9ApgVI4dpsJ/0izkpgzd6sHu+nHcAMCNeTaEvqrktqsDuKDk0HoXLJytP0Cv9LfDAqJpZEpRd4po3Kaak1Vl3elCTP3vdvh1QOUGAMPLdz37yYivzn2dyr/RMGrAWwLiaANqfNWJFuAu0nQN8oo24TCTE2HuXZSfjSPHVzH+rx4CnBqyI9iFyQii4dV3cHBXgKn235MQwBUF1az+kz0AzmMAf2Com0FwuwZP0oZKHKxAmLGMGwDMzEA39s8M2BEE1dAPFSZ0xD4Iw63YgvLuTlaAefAKBACvgEV5e5gGByOuBrx5gu7knW787oQGC/94wMdPAACHDbi3V8brDgF18v0hgEyN+upoA87uPwcMnMWeznZb93lPlH9VF+CW5qopv90wwB3jxQTQGwAa3tGtCBwHQALTu2fPlSn3bKVXt+7f3QHYbQdehbdHoZg7F/sS8W63y8+l/lcKesIEiI5eoAAENwC8Rxzs5Padnv/O3P4wFX4nRHAXfDrMQJUBu2JbJ3vgNhTByAxk9P60jNdNDZ5W7XXV/viqRvXdAKB7nlrnpeb+V7/HBeMfxPgdTw9CvQGv9t8RG7u9/ath2O9YqPmuNdvd4SEnmRTcAPB+TcAt2MmMdyaeXKn7VSZgFKHESapPeXwUhqZYAOsMVAYL6IEf3Qk6FW12mITTVMS68d7VJ+AWDOEGgI9lAor2R3Hb1fLfzEhH4/xOaOAWBJ2sDFO9/ieLQJn6r6oF3SKb7mtdpgGfjgH/p/P8fzMAuCDAgMCpGHRYwSCeujJoNQEITQ2gGvYB6Hbfk731MOJwHFB8l5FczTB014KpVOS3Efx+KgCMBgi8GuFogowy/gFvA5B7vyr6YfE+0CsC6gCCM/iju2CjIygueCk9oD/51+1FYNmPb3V8VwAIExDUlp6OwbPMgBu/V15ejfp2dISOkHfqzavncDbfOH/nymQgpx9BtRVfLQ3GDQBfjw1UxsaAIjv3VPnvjAJn8/+dIp+d7kPEpe4Az279/WkbsSM4vmvFuDJ4wCssihsAvo8+oG5XHX6MHXQo/0AvS7CEZqD6BVRREOCV7X5UUw9wLS3oCIDudqEu+1jf2Vh+IgC4QBDE87Pn6wwE7QwQPW0NZkbMDATQ8wS6k4WcZSIs/Kg2FndKbd1wQhm9W1aMGwC+ji5QNQ05mkGIx1Zz+h1NQK37cgt0XAag5gR26gq6K74ctZ/V/js0e114ne6Ck1fjfv5E4//pDCCL950woNICmKDXFQdd+t+t/wf6FBoFGIQBRt0S2awWoCr9VQKiAyDd+oBOHwFuAPi6TMCJ8R2q7xb2VHP+T9J9MH4/aQFmcfvVSTpXuwVXAizZfWzhB+Cn67pbh7+92PfbGIAaxT2M8+IQbE5i/kE87oBWxlEYSEdcA3oKurv8w22RdWPy00UiJxuFP21p5w0A79MEXBYw3vg3nTXfFYvo7gRkC0RcA2YsANCTcDoMwo3fAX+kGeBPA3Je+8InLuz81zHyTz8G/n/zzyD/prgPyc/7KPO5/b+fD/Dx56+Pzc5F8lyAPxPR7X9Qa8sUkKkQpdIxnJJiNJjJlWGi36KV9waA/vucL8aegcOrEQ9yngKEyuAnMeJsEjKQbzee+L9ZD5UB6TY+DZOFVOwFplZRAYArZla6AFDvEOzOM8QNAD/r/VZeP/PgjCHAZAQKDPBi0IoBuINQYnuOQL69mA0yHdCbjE+2F1Xhizs4FNAtwhXNV4Lnj0rx/XYN4B0gyCis6hFwO/9OdwACuhqQLQpRj1fpQNU849J5dwy52jMA9BuOfnSK72YA+n07GoD6VzEBdruabch+B/oDUdhMhBC3s3qHbqOSqwssQx9gYAF49QP4rYb/2wEAJHbvGn/nvo7xq52IrJrRmYYMg7F06T/gbSeGwTog6P8JA2BAcdPfGwhK5b9r8Cfe392IpG5j37FaXtJZZtpdY6ZEwE6ogIbRq7j/jn/vgxrvNNgCDkGhMvTOlGNnOpKTCRhNY1cDUJSnV/eF0DCyZiUV4+M2/hsATsOCnRFA6AHM4B2j3+8LEftncw4c42fjz92RZzCA4GonIzN0t1kIt+HfANA55mbYozDWaTABkMcP9JeiKgCobnNYQJDbWWNUtQp9gZc7d7caZ6DgTAm6jxsAjoEAhUbgFABVQIEmE1Bx/zvLnKtOyNPmpY4msAhIxOHt93EDwFtDAxUCqPJfxgyYwVcjzSb4kpMwvveA1w3pLDHt7jVEQt+BejCJ0/h0HzcAfNhnptgATADo1ACcsAC13dgpamLnd2oAKmMfRA9wtyHfhn8DwKd8di4AMBahjPt0S3Jm0GxBiupmZB4fOEv9Zf93wOA2+hsAvhQjgBkSuLH/rkNAsABnS3JVBVhR/G7Mzzw/m204iMe/Df8GgG+jEygNIAMGBQRd9Z9912o5amXc1Z5EZ64hDC2AxfELvWEt93EDwJcAA9fbO5oAu019pyoUYOdCxPks/r/CAIA7jXcDwA8NEQAu8jkU3xEDQ2gCjsGzPQaANy+g0gTc++7jBoAfFSI4TIEZtrPW/OpxsuXY3UrshAP3cQPAr/jsVf2/owXs54TxHTuev4r13e1Gazt3EcC4jxsA7u8Dfkpw7w+I4v7TsWCOx9+NeS8bVoNO7uMGgPsQIUNAi4OAPxDUAQS3GKgz+fg+bgC4jzd8Z6wzMEgoUJX67gZaNfwMwgBOtyjfxw0A9/GB3+duzO537sT693Ef93Ef93Ef93Ef93Ef93Ef93Ef93Ef93Ef93Ef93Ef93Ef93Ef93Ef9/G1jv8Hs/HZC/xXYHsAAAAASUVORK5CYII=';

// One cadence for every pair of legs in the game. A full cycle is 2*pi radians of
// phase, so this is 1.50 m of ground per step at any speed: the reference strip
// shows 1.3 to 1.6 m steps at four steps a second. The player used 2.5 and the bots
// used 4.4, which put the bots' legs at 11.8 steps a second - three times the
// reference - and that is the scurry he complained about.
// THE PHASE COMES FROM THE GROUND, NOT THE CLOCK. w.phase advances by the distance
// travelled divided by the stride the pose actually produces, so the planted foot
// travels backwards at exactly the ground speed at any speed. The stride is measured,
// not tuned: see WALK_STRIDE_M.
// ONE set of walk numbers, used by the player's body and by the bots. They used to be
// duplicated: the bots bobbed 0.045 m and swung the thigh 30, the knee 40 and the arm
// 14, while the player bobbed 0.126 and swung 34, 95 and 26. The enemies are the bodies
// he looks at all match, so they glided while his own body bounced. Two places for one
// value always drift; this is the same fault as the two opacity controls.
const WALK_THIGH_SWING = 42;   // degrees, front to back (was 34: the foot never reached in front of the hips)
const WALK_KNEE_BEND = 78;     // degrees, trailing heel toward the seat (was 95: it pulled the foot back under the body)
const WALK_ARM_SWING_L = 26;   // degrees, the free arm
const WALK_ARM_SWING_R = 8;    // degrees, the arm carrying the rifle
// measured on the rig in the placed pose: the foot travels this far fore-aft over a
// half cycle at full amplitude, so one full cycle covers twice this. It is the number
// the phase divides by, which is what makes the feet stop skating.
// MEASURED ON THIS RIG: at full amplitude the planted foot travels 0.926 m fore-aft, so
// one cycle of the pose covers 1.85 m of stride. His walk speed is 5.0 m/s, which at that
// stride would need 5.4 steps a second - 320 a minute, against a real running cadence of
// about 180. No pose makes that look like a person, so the difference is covered by a
// FLIGHT PHASE: the ground moves 0.43 m per step with both feet off the ground at 5 m/s
// and 0.69 m at 6.9, which is what makes a run read as a run rather than a fast walk, and
// it is also why the feet cannot skate: during flight nothing is planted to slide.
// the bot's body radius for collision: under the player's 0.42 m, so a bot fits anywhere
// he fits, and wide enough that it cannot overlap a wall by half its width
const BOT_RADIUS = 0.35;
const WALK_STRIDE_M = 1.85;
const RUN_FLIGHT_M = 0.43;
const WALK_BOB = 0.126;        // metres, 7 percent of a 1.8 m body
const WALK_SHOULDER_ROLL = 2.6; // degrees, the sway that stops a walk reading as a glide
// The kneel, measured on the rig rather than guessed: right knee down with the shin
// folded back, left foot planted with the shin 5.9 degrees off vertical, rear knee on
// the floor and the front foot at zero. The rear foot is lifted out of the ground by
// 2 degrees of extra calf bend so the boot does not clip through the snow.
const KNEEL_THIGH_R = 14;    // local Y, knee back and down
const KNEEL_CALF_R = 87;     // local Z, shin folded under the seat
const KNEEL_FOOT_R = 14;     // local Y, boot flat
const KNEEL_THIGH_L = -105;  // local Y, thigh forward so the hip sits over the front foot
const KNEEL_CALF_L = 90;     // local Z, front shin vertical

// Vertical slice bootstrap. Attach this one script to a single entity and it builds
// the world, the player rig, the weapon and the HUD at runtime.
//
// If ASSET_SLOTS.map has a url, the real map replaces the blockout: it is loaded,
// its mesh bounds become solid cover for the player and for bullets, the floor
// height comes from its own bounds, and the spawn is chosen on clear ground.
// Without a map the blockout arena below is built instead.

// THE SETTING SUN. One place for the elevation and azimuth so the light, the sky's glow,
// the haze and the painted shadows all agree: elevation 13 degrees is low enough to rake
// across the yard and throw long shadows, azimuth 236 puts the sun behind the yard's
// south-west so the front faces catch it.
// TWO SKIES, PICKED PER MATCH. He asked to walk into the map sometimes in the morning and
// sometimes at sunset, with the shadows following whichever sky came up. Everything the sun
// drives - the light's direction, the shadow direction, the fog, the ambient and the
// environment atlas - comes out of the set, so nothing stays pinned to one time of day.
// HOW MANY STATIC MESHES MAY CAST. A phone has a shadow budget, and a player only reads
// the shadow of things with mass. The map's largest 26 meshes cast; the rest only receive.
const SHADOW_CASTERS = 26;

// THE CHARACTER SWITCH. ONE PLACE DECIDES WHICH BODY THE THIRD PERSON SHOWS, WHERE THE RIFLE
// HANGS AND WHICH CLIP SET DRIVES IT. Swapping in an authored soldier is a config change here,
// not a code change: the bone is named, the grip offset belongs to the bone, and the model and
// clip paths are data. If the new rig needs a scale or an axis fixed on import, this is also the
// one place that does it.
//
// procedural: the ValveBiped soldier posed by the euler animator. It has no prop bone, so the
// rifle hangs off the hand ATTACHMENT bone and is shifted by a measured grip offset - the lever
// arm that produced every weapon complaint today.
// rigged: an authored soldier with its own skeleton and clip set. Its prop bone is in the palm,
// so the rifle needs no offset at all.
// THE KEVIN CLIP MAP, by container index (the engine names a track after its resource path,
// not after the glTF animation, so the manifest's order is the only key). Idle, the two
// locomotion loops and the assault-rifle hold/aim are enough to stand him up in the match.
// THE CARRIED RIFLE POSE IS THE AIM CLIP. This container has no WeaponHold_* clips in it -
// the 60 names are idles, eight-direction walks and runs, the aim/fire/reload sets per weapon,
// grenade, hits and deaths. AssaultRifle_Aim01 is the two-handed rifle carry, so it is the
// idle: the arms are up and the hands are on the weapon, which is what he is asking for.
// Armed WALK and RUN do not exist here - that is the ZenX aim-walk set, and until it is
// retargeted the locomotion clips swing unarmed arms.
const KEV_CLIP = { idle: 36, militaryIdle: 36, walk: 26, run: 10, aim: 36, shoot: 42 };

// KAYKIT'S OWN CLIP INDEXES. The container renames every animation to "knight.glb/animation/N", so the
// index IS the name. These came from the glTF's own animation list, in order:
// 4 1H_Ranged_Aiming, 5 1H_Ranged_Reload, 6 1H_Ranged_Shoot, 23 Death_A, 28 Dodge_Forward,
// 36 Idle, 39 Jump_Full_Short, 43 Lie_Down, 44 Lie_Idle, 46 Lie_StandUp, 48 Running_A,
// 50 Running_Strafe_Left, 72 Walking_A.
const KAYKIT_CLIP = {
    idle: 36, walk: 72, run: 48, jump: 39, slide: 28, proneDown: 43, prone: 44, proneUp: 46,
    aim: 4, reload: 5, shoot: 6, death: 23
};
// THE ARMOUR IS SEPARATE MESHES ON THE SAME SKIN, so it can be switched off and leave a plain textured
// body: helmet, cape and every shield and sword in the pack are their own nodes.
const KAYKIT_HIDE = /Knight_Helmet|Knight_Cape|Shield|Sword/i;
// THE SKIN PROBE EXISTS FROM THE MOMENT THE MODULE LOADS, so a read can tell the difference between
// "the probe is alive and no body was built" and "the probe is not in this build". An undefined
// window.__dustSkin means absent; {rows:[]} means present and empty. Rows are also mirrored to
// localStorage on every write, so a read survives a page that has stopped answering: after a
// reload, JSON.parse(localStorage.getItem('dust.skin')).
try { window.__dustSkin = window.__dustSkin || { rows: [], since: Date.now() }; } catch (e) { }

const CHARACTER = {
    // THE RIGGED BODY IS THE DEFAULT AS OF v439. It used to be behind ?rig=1, and a flag that
    // has to be typed is a flag that gets forgotten: the fallback wins by default, which is
    // exactly what happened all evening. Now the plain url gets the authored soldier and
    // ?rig=0 is the only way back to the old procedural body. That branch is still in the file
    // for one push only - it comes out next, once this default has been seen working in a match.
    mode: /[?&]rig=0/.test(location.search) ? 'procedural' : 'rigged',
    // THE SWAT BODY, AND ITS OWN CLIPS IN THE SAME FILE. kev-soldier.glb is 60 nodes with ONE
    // material called Default-Material and no textures - that grey mannequin is the whole reason
    // his own body never looked like a soldier. The SWAT is 86 nodes, four textured materials and
    // 24 authored clips (Idle, Walk, Run, Run_Shoot, Gun_Shoot, Death, ...). Its clips address its
    // own nodes, so the model and the clip source are the same file and the binder resolves them
    // without retargeting anything. ?body=kev goes back to the old rig for one build.
    model: { procedural: null, rigged: /[?&]body=kev/.test(location.search) ? './kev-soldier.glb' : './assets/chr-swat.glb' },
    clips: { procedural: './assets/anims-core.glb', rigged: /[?&]body=kev/.test(location.search) ? './kev-anims.glb' : './assets/chr-swat.glb' },
    weaponBone: { procedural: 'Anim_Attachment_RH_012', rigged: 'B-handProp.R' },
    gripOffset: { procedural: [-2.47, -17.33, -12.36], rigged: [0, 0, 0] },
    scale: { procedural: 1, rigged: 1 },
    // degrees added to the model's own rotation on import, for a rig authored with a different
    // up axis. Zero until a rig proves it needs one.
    axisFix: { procedural: [0, 0, 0], rigged: [0, 0, 0] }
};

const SKY_SETS = [
    // AMBIENT IS WHAT SHADE IS MADE OF. It was 0.03, so anything the sun did not reach got
    // three percent of full brightness: measured on the live build, a shaded container wall
    // came out at 10/255 while the sunlit snow beside it was 170-180, and the operator body
    // read as a flat silhouette. CoD Mobile keeps about a fifth of full brightness in shade,
    // which is why its interiors stay readable. The sun is pulled down a little as the
    // ambient comes up, so the ratio moves without the whole scene going flat.
    // MORNING IS A DESERT MORNING NOW, NOT A FROSTY ONE. This set had a pale blue-grey fog
    // (0.80, 0.85, 0.90) and a white sun, and against the map's own pale surfaces that read as SNOW
    // over the yard, the rooftops and the mountains while the sand floor stayed tan - one frame, half
    // snow, half sand, which looks like a broken texture rather than weather. Every set now carries
    // warm sand in its fog and its sun, so whichever one is rolled the ground, the roofs and the
    // horizon are the same desert. Variety stays in the light and the sky picture, not in the ground.
    { name: 'morning', url: './assets/sky-4k.jpg', elev: 51.3, az: 34.8,
      fog: [0.88, 0.81, 0.68], ambient: [0.115, 0.100, 0.080], sun: [1.0, 0.92, 0.78], sunI: 2.25 },
    // THE SUNSET NO LONGER PAINTS THE FLOOR ORANGE. Its sun was [1.0, 0.66, 0.42] and its fog
    // [0.86, 0.72, 0.62]: an orange light through an orange haze over sand, which is the red-brown
    // plane he called ugly. The sky picture stays a sunset and the sun still sits low at 10.5
    // degrees, so the shadows are long and the direction is different - but the light on the
    // ground is near-white warm and the haze is the same sand as the morning set, so the floor
    // does not tell him which set rolled. That is the goal, not a side effect.
    { name: 'sunset', url: './assets/sky-sunset-4k.jpg', elev: 10.5, az: 26.7,
      fog: [0.88, 0.81, 0.70], ambient: [0.115, 0.100, 0.090], sun: [1.0, 0.88, 0.76], sunI: 2.60,
      // THE LIGHT COMES FROM THE DAYLIGHT PANORAMA, THE SKY FROM THE SUNSET ONE. The atlas built
      // from the sunset picture was what turned the floor amber (hue 43, measured twice), and no
      // sun or fog value could undo it. This is the one line that does.
      light: './assets/sky-4k.jpg' }
];
// ?sky=sunset or ?sky=day forces one, which is what a capture needs: a random roll can come
// up morning twice and then a run is spent with nothing to show.
const forcedSky = () => {
    try {
        const q = new URLSearchParams(location.search).get('sky');
        if (q === 'sunset') return SKY_SETS[1];
        if (q === 'day' || q === 'morning') return SKY_SETS[0];
    } catch (e) { }
    return null;
};
const pickSky = () => forcedSky() || SKY_SETS[(Math.random() * SKY_SETS.length) | 0];
const SUNSET = { elev: 51.3, az: 34.8 };   // fallback before a set is chosen

// A team deathmatch needs a number to reach and a clock to run out.
const MATCH_SCORE_LIMIT = 30;
const MATCH_TIME_MS = 5 * 60 * 1000;
// ?roundtime=0 STOPS THE MATCH CLOCK. The audit's harness cannot photograph a 5-minute round: it was
// unresponsive for about four minutes with tanks in the scene and by the time it answered, the round
// had ended on a 0-0 DRAW card. This does not fake the HUD - the clock is re-armed to the full time
// every frame, so it reads 5:00 and never advances, and neither end condition is reachable.
const ROUND_FREEZE = /[?&]roundtime=0/.test(location.search);

export class Game extends Script {
    static scriptName = 'game';

    /** @attribute */
    arenaSize = 56;
    /** @attribute */
    targetCount = 8;
    /** @attribute */
    targetRespawn = 2.4;

    // ?fps=1 puts a frame-time overlay on screen. It exists so a number can come
    // from the phone he is actually holding instead of from a headless renderer.
    _initFpsOverlay() {
        let on = false;
        try { on = new URLSearchParams(location.search).get('fps') === '1'; } catch (e) { on = false; }
        // THE HOOKS ALWAYS RUN; ONLY THE VISIBLE OVERLAY IS FLAGGED. The draw-call and render-time
        // counters feed `__dustFps`/`__dustFpsLog`, which have to work on a page loaded without
        // ?fps=1 - that is the whole point of a meter that can be read after the fact.
        this._fpsShow = on;
        const d = document.createElement('div');
        d.id = 'dust-fps';
        // bottom-left is the joystick and the health bar, top-left is the score and
        // the killfeed, top-right the minimap: this sits in the clear band down the
        // left edge, below the score block and above the stick
        d.style.cssText = 'position:fixed;left:10px;top:116px;z-index:9999;pointer-events:none;' +
            'font:600 15px/1.45 ui-monospace,SFMono-Regular,Menlo,monospace;color:#eaf3fa;' +
            'text-shadow:0 1px 3px rgba(0,0,0,.95);background:rgba(8,12,16,.55);' +
            'padding:6px 9px;border-radius:6px;white-space:pre;letter-spacing:.02em;';
        d.textContent = 'fps --\nframe -- ms\ndraw --';
        if (!on) d.style.display = 'none';
        document.body.appendChild(d);
        this._fpsEl = d;
        this._fpsLast = 0;
        this._fpsFrames = [];
        this._fpsT = 0;
        this._fpsStats = null;
        // count the draw calls at the device itself. app.stats.drawCalls resets on
        // its own schedule, so reading it from a timer gives 0 as often as a number.
        this._fpsDraws = 0;
        this._fpsLastDraws = null;
        try {
            const dev = this.app.graphicsDevice;
            const self = this;
            for (const m of ['draw', 'drawIndexed', 'drawInstanced', 'drawIndexedInstanced']) {
                if (typeof dev[m] !== 'function') continue;
                const orig = dev[m].bind(dev);
                dev[m] = function () { self._fpsDraws++; return orig.apply(null, arguments); };
            }
            this._fpsDrawHist = [];
            this.app.on('postrender', () => {
                // a complete frame only: the counter is reset here, so a read from a
                // timer can catch a half-drawn frame and show a nonsense number
                self._fpsDrawHist.push(self._fpsDraws);
                if (self._fpsDrawHist.length > 10) self._fpsDrawHist.shift();
                // median of the frames that actually drew something: a throttled or
                // half-drawn frame must not drag the number the player reads
                // the PEAK of the last ten complete frames. A median still dropped to a
                // single throttled frame's number; the peak never understates the cost,
                // which is what this number is for.
                let peak = 0;
                for (const v of self._fpsDrawHist) if (v > peak) peak = v;
                self._fpsLastDraws = peak;
                self._fpsDraws = 0;
            });
        } catch (e) { }
        // the counters are reset at the start of a frame, so the split has to be
        // read at the END of the frame that produced it
        try {
            // HOW MUCH OF THE FRAME IS THE RENDERER AND HOW MUCH IS US. A frame total alone cannot
            // say whether a slow frame is our update work or the draw, and that split decides the fix.
            this.app.on('prerender', () => { self._renderT0 = performance.now(); });
            this.app.on('postrender', () => {
                const now2 = performance.now();
                if (self._renderT0) self._lastRenderMs = now2 - self._renderT0;
                try { const st = self.app.stats; if (st) { self._lastTris = st.triangles ? (st.triangles.total || st.triangles) : null; } } catch (e) { }
            });
            this.app.on('postrender', () => {
                const dc = this.app.stats && this.app.stats.drawCalls;
                if (!dc) return;
                this._fpsStats = {
                    total: dc.total, forward: dc.forward, depth: dc.depth, shadow: dc.shadow,
                    immediate: dc.immediate, misc: dc.misc
                };
            });
        } catch (e) { }
    }

    _updateFpsOverlay() {
        if (!this._fpsTried) { this._fpsTried = true; this._initFpsOverlay(); }
        const el = this._fpsEl;
        if (!el) return;
        // out of the way of the settings panel, which is full screen
        const want = (this._fpsShow && !this._menuOpen) ? 'block' : 'none';
        if (el.style.display !== want) el.style.display = want;
        const now = performance.now();
        if (this._fpsLast) {
            const dt = now - this._fpsLast;
            this._fpsFrames.push(dt);
            if (this._fpsFrames.length > 40) this._fpsFrames.shift();
        }
        this._fpsLast = now;
        // four times a second is enough to read and cheap enough not to be the
        // thing it is measuring
        if (now - this._fpsT < 250) return;
        this._fpsT = now;
        const f = this._fpsFrames;
        const avg = f.length ? f.reduce((a, b) => a + b, 0) / f.length : 0;
        const fps = avg > 0 ? 1000 / avg : 0;
        let total = this._fpsLastDraws;
        if (total == null) { try { total = this.app.stats.drawCalls.total; } catch (e) { total = null; } }
        // this engine build never fills the forward/depth/shadow counters, so the
        // split is counted from the layers themselves: the world layer is drawn
        // twice (forward pass plus the depth/shadow pass), which is where the big
        // half of the calls comes from
        let split = '';
        try {
            const parts = [];
            for (const l of this.app.scene.layers.layerList) {
                const n = l.meshInstances ? l.meshInstances.length : 0;
                if (n) parts.push(l.name.toLowerCase() + ' ' + n);
            }
            if (parts.length) split = '\ninst ' + parts.join(' / ');
        } catch (e) { }
        const scale = Math.round((this._resScale || 1) * 100);
        el.textContent = 'fps ' + fps.toFixed(0) + '\nframe ' + avg.toFixed(1) + ' ms' +
            '\ndraw ' + (total == null ? '--' : total) + '\nscale ' + scale + '%' + split;
    }

    initialize() {
        // ?slowdeath=1 runs the death clock at a tenth speed so the fall can be
        // looked at frame by frame; __dustDeathClock pins it to one value
        this.deathClockScale = /[?&]slowdeath=1/.test(location.search) ? 0.1 : 1;
        // ?ragdoll=1 hands a dying body to real physics instead of the canned tip.
        // Off by default: the canned death is what ships until he has looked at this.
        // THE PROCEDURAL BODY IS THE DEFAULT AGAIN, AND THE CLIP BODY IS BEHIND THE FLAG.
        // v417 fixed the torso roll but put the feet at pelvis height, and a working body that
        // does not animate beats an animating body with its legs in the wrong place - he is
        // testing continuously. The clip body goes back on when the torso roll AND the limbs
        // are both measured right against the control body: feet 0.77 m below the pelvis and
        // hands level with it.
        this._clipsOn = /[?&]clips=1/.test(location.search);
        // ?spd=6.9 pins the movement script to sprint speed and holds sprint, so a capture
        // harness can photograph the slide: with the stick alone it tops out at the 5.0 walk
        // and startSlide never fires.
        this._spdForce = parseFloat(new URLSearchParams(location.search).get('spd') || '0') || 0;
        this.ragdoll = /[?&]ragdoll=1/.test(location.search) ? new DeathRagdoll(this) : null;
        this._ragdoll = null;      // null = not built yet, false = not available
        this._ragdollMs = 0;       // measured physics cost of the last frame that ran it
        this._ragdollGated = false;
        // a probe handle for the numbers, only in the two modes that exist to be
        // measured: ?ragdoll=1 and ?diag=1
        if (this.ragdollOn || /[?&]diag=1/.test(location.search)) window.__dustGame = this;
        // ?newanim=1 LOADS THE CLIP ANIMATOR AND NOTHING ELSE. The clip set is authored for
        // a different rig from the soldier's, so putting it on a body is a swap of what the
        // other player sees and it waits for a decision. Until then this flag proves the
        // module on the served build - how many clips it found, whether the names mapped -
        // without changing a single pixel of the match.
        if (/[?&]newanim=1/.test(location.search)) {
            import('./animator.mjs?v753')
                .then((m) => m.ClipSet.load(this.app, './assets/anims-core.glb').then((set) => {
                    this._clipSet = set;
                    window.__animSet = { count: set.names.length, names: set.names };
                    console.log('anim set ready', set.names.length, 'clips');
                }))
                .catch((e) => {
                    window.__animSet = { error: String((e && e.message) || e) };
                    console.warn('anim set failed', e && e.message);
                });
        }
        this.solids = [];
        this.targets = [];
        this._nades = [];
        this._nadeCd = 0;
        this.nadeCount = 2;
        this.score = 0;
        // health starts full and is the only health there is: the HUD used to read
        // a property on the movement script that never existed
        this.health = 100;
        // his record: deaths and the best score he has reached, for the profile card
        this.deaths = 0;
        this.bestScore = 0;
        // paused: the match stops simulating while the phone is upright behind the
        // turn gate. Nothing is torn down, the state he returns to is the one he left.
        this.paused = false;
        this._pausedAt = 0;
        this.kills = 0;
        this.lastShotAt = 0;
        this.groundY = 0;
        this.mapSlot = ASSET_SLOTS.map || null;
        // the loader's READY test reads this: a slot that is not configured must not be waited on
        this.assetSlots = ASSET_SLOTS;
        // A SECOND LAYOUT WITH NO NEW ASSETS. `?map=blockout` drops the Industry model and lets
        // the procedural arena build instead - a different, tighter layout with its own cover,
        // already written as the fallback world. It is the first of the map set he asked for and
        // it costs nothing to load; more variants hang off this same switch.
        this.mapName = 'industry';
        this.mapVariant = 0;
        if (/[?&]map=blockout/.test(location.search)) { this.mapSlot = null; this.mapName = 'blockout'; }
        // FIVE PROCEDURAL LAYOUTS, NOT ONE. `?map=blockout&mv=1..4` picks a variant: a different
        // arena size, a different crate field (deterministic, so the same variant is the same
        // map every time), and different pillars and barriers. Together with the Industry map
        // that is six layouts, and the only asset cost is the code below.
        // ?fastload=1 - A CHEAP MATCH FOR AUTOMATED CHECKING. The audit's browser stalls while the
        // Industry map streams (three times today), which blocks every in-match check. This drops
        // the streamed map for the procedural arena so a match reaches playable frames fast; it is
        // for checking, not for playing, and it changes nothing unless the flag is present.
        if (/[?&]fastload=1/.test(location.search)) { this.mapSlot = null; this.mapName = 'fastload'; }
        const mv = /[?&]mv=(\d)/.exec(location.search);
        if (mv) { this.mapVariant = Math.max(0, Math.min(9, parseInt(mv[1], 10) || 0)); this.mapSlot = null; this.mapName = 'blockout' + (this.mapVariant || ''); }
        else {
            // THE MAP HE PICKED ON THE MENU. The picker saves the choice and reloads with ?mv=, so
            // this is the path a plain open of the link takes: honour what he chose last.
            let stored = 0;
            // THE CHOICE THE MENU SAVED, AND ONLY THAT. The key used to be written from the URL as
            // well, so a test link pinned a browser to the blockout arena permanently. The old key
            // is deleted here so any pin already out there cannot survive this build.
            try { localStorage.removeItem('dust-map'); stored = parseInt(localStorage.getItem('dust-map-choice') || '0', 10) || 0; } catch (e) { stored = 0; }
            if (stored > 0 && stored < 10) { this.mapVariant = stored; this.mapSlot = null; this.mapName = 'blockout' + stored; }
        }
        // A MAP BY NAME. The menu stores a variant number, so the audit had no way to ask for a
        // place: ?map=dunes is the same thing as ?mv=6 without having to know that Dunes is 6.
        const mn = /[?&]map=([a-z]+)/i.exec(location.search);
        if (mn) {
            const byName = { yard: 0, open: 1, tight: 2, raised: 3, long: 4, pit: 5, dunes: 6, port: 7, village: 8, routes: 9 };
            const nv = byName[mn[1].toLowerCase()];
            if (nv !== undefined) { this.mapVariant = nv; this.mapSlot = null; this.mapName = 'blockout' + (nv || ''); }
        }
        this.mapLabel = (['Yard', 'Open', 'Tight', 'Raised', 'Long', 'Pit', 'Dunes', 'Port', 'Village', 'Three Routes'][this.mapVariant || 0]) || this.mapName;
        this.usingMap = !!(this.mapSlot && this.mapSlot.url);

        // THE PRESET OWNS THE AMBIENT. This line was a fourth writer of the same value -
        // the constructor default, buildLights' dark fallback and the sky module's tuneScene
        // all wrote it too, and whichever ran last won. tuneScene ran last, after the photo
        // sky resolved, so a match that loaded its sky late settled at 0.07 and was half
        // black. Now the boot value is the preset's own, and applySkySet is the only writer.
        // THE REAL FILL KNOB IS EXPOSURE. The audit proved scene.ambientLight reaches no
        // shader at all - forcing it to 0 and to full white produced identical frames - so the
        // shade is made by the sky environment atlas, which exposure does scale. 0.78 takes a
        // shaded wall measured at 80.5/255 to about 63, and the sun is raised by the same
        // factor so the sunlit side stays where it was measured.
        // ONE SET IS CHOSEN HERE, BEFORE A SINGLE LIGHT EXISTS. buildLights reads it, the
        // boot fog and ambient read it, and applySkySet re-applies that same set when the
        // picture arrives. There is no SKY_SETS[0] fallback left in this file, so the set
        // that lights frame one is the set the sky picture shows.
        this.skySet = this.skySet || pickSky();
        this.app.scene.ambientLight = new Color(this.skySet.ambient[0], this.skySet.ambient[1], this.skySet.ambient[2]);
        this.app.scene.fog.type = 'linear';
        // The map is about 115 m across, so 120 to 420 meant nothing in it was ever
        // fogged and the mountains at the back read as sharp as the wall beside you.
        // 30 to 160 puts the far half of the compound in haze and makes the range
        // recede, which is the difference between a place and a model on a table.
        // THE HAZE IS THE CHOSEN SET'S OWN COLOUR. This was a fixed pale blue sampled off
        // an old frame, and buildLights then overwrote it with a fixed orange: two writers,
        // and neither of them the sky the player was actually standing under. Whichever set
        // wins, its fog is the haze.
        this.app.scene.fog.color = new Color(this.skySet.fog[0], this.skySet.fog[1], this.skySet.fog[2]);
        this.app.scene.fog.start = 22;
        this.app.scene.fog.end = 150;

        this.world = new Entity('World');
        this.app.root.addChild(this.world);

        this.buildLights();
        // THE BLAST'S PHOTOGRAPHS ARE FETCHED AT BOOT, not on the first grenade: the loader is
        // asynchronous, so a blast fired before the images arrive would draw nothing at all.
        try { this._blastTextures(); } catch (e) { }
        if (!this.usingMap) this.buildBlockout();
        this.buildTargets();
        this.buildPlayer();
        this.buildHud();
        this.initTouch();
        this.applyAssetSlots();
        if (this.usingMap) this.loadMap();
    }

    // ------------------------------------------------------------- helpers
    mat(color, opts) {
        const m = new StandardMaterial();
        m.diffuse = color;
        m.useMetalness = true;
        m.metalness = (opts && opts.metalness) !== undefined ? opts.metalness : 0.15;
        m.gloss = (opts && opts.gloss) !== undefined ? opts.gloss : 0.35;
        if (opts && opts.map) { m.diffuseMap = opts.map; m.diffuseMapTiling = new Vec2(opts.tile || 1, opts.tile || 1); }
        if (opts && opts.emissive) { m.emissive = opts.emissive; m.emissiveIntensity = opts.emissiveIntensity || 1; }
        return m;
    }

    box(parent, name, pos, scale, material, opts) {
        const e = new Entity(name);
        e.addComponent('render', { type: 'box', material, castShadows: false, receiveShadows: false });
        e.setPosition(pos[0], pos[1], pos[2]);
        e.setLocalScale(scale[0], scale[1], scale[2]);
        if (opts && opts.rotY) e.setEulerAngles(0, opts.rotY, 0);
        parent.addChild(e);
        const b = {
            min: new Vec3(pos[0] - scale[0] / 2, pos[1] - scale[1] / 2, pos[2] - scale[2] / 2),
            max: new Vec3(pos[0] + scale[0] / 2, pos[1] + scale[1] / 2, pos[2] + scale[2] / 2)
        };
        // THE SAME ONE-WORD BUG v724 FIXED FOR THE GROUND, STILL LIVE FOR THE BULLETS. This
        // reads `opts && ...`, which is FALSE whenever a box is built with no options - and
        // nearly every box in the Pit, the Port and the blockouts is. So this.solids, the list
        // the weapon raycasts against (wp.setWorld), was EMPTY on every one of those arenas and
        // a bullet passed straight through a container. Measured on v739 on the Port: 0 solids,
        // 78 surfaces. Only Industry was right, because its solids come from the loaded map.
        if (!opts || opts.solid !== false) { this.solids.push(b); }
        // AND A SURFACE LIST FOR EVERY BOX. Note the condition above: `opts && ...` is FALSE when
        // no opts are passed, so every arena box built without opts - which is nearly all of them,
        // the whole Pit included - never entered this.solids at all. That is why the ground query
        // had nothing to read. Surfaces take every box that is not explicitly marked solid:false.
        if (!opts || opts.solid !== false) {
            if (!this._surf) this._surf = [];
            this._surf.push(b);
        }
        return { entity: e, box: b };
    }

    concreteTexture() {
        const size = 256;
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = size;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#6f7378';
        ctx.fillRect(0, 0, size, size);
        for (let i = 0; i < 2600; i++) {
            const g = 90 + Math.random() * 70;
            ctx.fillStyle = `rgba(${g},${g},${g + 4},${0.06 + Math.random() * 0.12})`;
            const r = 1 + Math.random() * 3;
            ctx.fillRect(Math.random() * size, Math.random() * size, r, r);
        }
        ctx.strokeStyle = 'rgba(40,44,48,0.55)';
        ctx.lineWidth = 2;
        ctx.strokeRect(1, 1, size - 2, size - 2);
        const tex = new Texture(this.app.graphicsDevice, {
            width: size, height: size, format: PIXELFORMAT_RGBA8,
            mipmaps: true, minFilter: FILTER_LINEAR_MIPMAP_LINEAR, magFilter: FILTER_LINEAR,
            addressU: ADDRESS_REPEAT, addressV: ADDRESS_REPEAT, name: 'concrete'
        });
        tex.setSource(canvas);
        return tex;
    }


    // ------------------------------------------------------- ground surface
    // The map's floor ships as one 1024 texture stretched over ~88 x 115 m of
    // ground, so a texel covers a hand's width and the snow reads as smeared
    // blotches. This gives the floor its own material with a tileable snow
    // texture: two tones with a real luminance gap, low-frequency patches at
    // ground scale, and fine grain, tiled so a texel is about 3 cm.
    sandTexture() {
        const size = 512;
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = size;
        const ctx = canvas.getContext('2d');
        const img = ctx.createImageData(size, size);
        const d = img.data;
        // Tileable value noise: a lattice of random values that wraps, bilinearly
        // interpolated with a smoothstep. Sums of sines were tried first and read
        // as diagonal ripples - regular waves, not snow. This is irregular.
        const hash = (x, y) => {
            const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
            return n - Math.floor(n);
        };
        const octave = (px, py, cells) => {
            const fx = (px / size) * cells, fy = (py / size) * cells;
            const x0 = Math.floor(fx), y0 = Math.floor(fy);
            const tx = fx - x0, ty = fy - y0;
            const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
            const w = (a, b) => hash(((a % cells) + cells) % cells, ((b % cells) + cells) % cells);
            const v00 = w(x0, y0), v10 = w(x0 + 1, y0), v01 = w(x0, y0 + 1), v11 = w(x0 + 1, y0 + 1);
            return (v00 * (1 - sx) + v10 * sx) * (1 - sy) + (v01 * (1 - sx) + v11 * sx) * sy;
        };
        for (let y = 0; y < size; y++) {
            for (let x = 0; x < size; x++) {
                // patches at ~1 m, mid mottling, and a light broad drift
                const n = 0.55 * octave(x, y, 9) + 0.30 * octave(x, y, 27) + 0.15 * octave(x, y, 54);
                const t = Math.min(1, Math.max(0, (n - 0.25) / 0.5));   // spread the middle of the range
                // SAND, NOT SNOW. These were the snowfield's tones: a neutral ramp 158..250 with a
                // blue lift, which drew a white field under a desert sky. The ramp now runs warm and
                // the channels keep the sand's ratio (r 1.00, g 0.88, b 0.66), so a texel reads as
                // dry sand at any brightness instead of as a grey sheet.
                const base = 196 + t * 46;                               // 196 .. 242
                const g = (Math.random() - 0.5) * 11;                    // grain
                const i = (y * size + x) * 4;
                d[i] = Math.min(255, Math.max(0, base + g));
                d[i + 1] = Math.min(255, Math.max(0, base * 0.88 + g));
                d[i + 2] = Math.min(255, Math.max(0, base * 0.66 + g));
                d[i + 3] = 255;
            }
        }
        ctx.putImageData(img, 0, 0);
        const tex = new Texture(this.app.graphicsDevice, {
            width: size, height: size, format: PIXELFORMAT_RGBA8,
            mipmaps: true, minFilter: FILTER_LINEAR_MIPMAP_LINEAR, magFilter: FILTER_LINEAR,
            anisotropy: 4, addressU: ADDRESS_REPEAT, addressV: ADDRESS_REPEAT, name: 'sand'
        });
        tex.setSource(canvas);
        return tex;
    }

    // THE FLOATING PLANKS GO. `plank_mesh*_firingIndustry` are the map's own decorative planks and they
    // hang at chest height at odd angles in the spawn view, casting thin shadows onto sand with nothing
    // holding them up - which reads as debris from a broken model to anyone who has not read our notes.
    // Hidden, not deleted: `?planks=1` brings them back. The red target plates and the spawn pads stay,
    // because those read as a firing range and they belong there.
    // ONE GROUND COLOUR, ALL THE WAY TO THE HORIZON. The yard's own surfaces - the raised platform,
    // the rooftops, the far terrain - are painted near-white in the asset, so on a cool sky they read
    // as SNOW while the sand floor stays tan: half a frame of snow, half of sand, which looks like a
    // broken texture. This warms the map's pale materials once, by material (not per mesh), so every
    // surface in the yard sits in the same desert light as the floor. Materials already darker than
    // the threshold are left alone, so the containers and the steel keep their own colours.
    warmMapSurfaces() {
        if (/[?&]warmmap=0/.test(location.search)) return 0;
        let n = 0;
        const done = new Set();
        for (const rc of this.app.root.findComponents('render')) {
            for (const mi of rc.meshInstances) {
                const m = mi.material;
                if (!m || done.has(m) || !m.diffuse) continue;
                if (!/firingIndustry|firingindustry/i.test(m.name || '')) continue;
                done.add(m);
                const d = m.diffuse;
                if (d.r > 0.72 && d.g > 0.72 && d.b > 0.70) {
                    // A WHISPER OF WARMTH, NOT A SAND CAST. This was (0.90, 0.83, 0.68) -
                    // 24% saturation baked into the material - and a tint that saturated
                    // multiplies whatever light lands on it, which is why the sunset floor
                    // measured 49-54% saturation against 27-29% under morning while the hue
                    // never moved off 43. The hue was never the problem; the tint's saturation
                    // was the amplifier. Same warmth to the eye, a third of the saturation.
                    m.diffuse = new Color(0.87, 0.84, 0.77);
                    try { m.update(); } catch (e) { }
                    n++;
                }
            }
        }
        // AND THE PALE CONCRETE SLAB. The `Ground` mesh carries its own material (`Untitled`) with a
        // concrete texture and reads as a white platform beside the sand - the same half-snow look by a
        // different route. It is warmed here too, by entity name, so the one slab that is neither the
        // floor nor the map's atlas does not stay the only white thing in the yard.
        try {
            for (const rc of this.app.root.findComponents('render')) {
                if (!/^Ground$/i.test(rc.entity.name)) continue;
                for (const mi of rc.meshInstances) {
                    const m = mi.material;
                    if (!m || !m.diffuse) continue;
                    // THE SLAB WAS THE AMBER ONE. (0.86, 0.78, 0.63) is 27% saturation, the
                    // strongest tint on the map, and it is the surface he stands on. Pulled to a
                    // neutral concrete with the same warmth in the red channel only.
                    m.diffuse = new Color(0.81, 0.78, 0.72);
                    try { m.update(); } catch (e) { }
                    n++;
                }
            }
        } catch (e) { }
        window.__dustWarmMap = n;
        return n;
    }

    hidePlanks() {
        if (/[?&]planks=1/.test(location.search)) return 0;
        let n = 0;
        for (const rc of this.app.root.findComponents('render')) {
            if (!/^plank_mesh/i.test(rc.entity.name)) continue;
            rc.enabled = false;
            n++;
        }
        this._planksHidden = n;
        return n;
    }

    tuneFloor() {
        const app = this.app;
        // THE FLOOR KEEPS THE MAP'S OWN GROUND TEXTURE. This used to swap in a procedural SNOW
        // texture (snowTexture() above) tiled 8x8, which was right when the world was a snowfield
        // and is wrong now: the desert yard was drawing a white snow floor with sand dunes behind
        // it. The tiling problem the swap was solving is real - one 1024 texture over ~88 x 115 m -
        // so the map's own texture is cloned and tiled instead of being replaced.
        const tex = this.sandTexture();
        let done = 0;
        const all = app.root.findComponents('render');
        for (const rc of all) {
            for (const mi of rc.meshInstances) {
                if (!/^mainFloor/i.test(rc.entity.name)) continue;
                const m = mi.material.clone();
                m.diffuseMap = tex;
                m.diffuse = new Color(1, 1, 1);
                m.diffuseMapTiling = new Vec2(8, 8);
                m.diffuseMapOffset = new Vec2(0, 0);
                m.update();
                mi.material = m;
                done++;
            }
        }
        console.log('floor retuned', done, 'mesh instances');
    }


    // The sun reports castShadows false, so nothing on the map throws a shadow
    // onto the snow and the open ground has no luminance range at all. Real-time
    // casting would re-render the whole map into a shadow map every frame, which
    // is the wrong bet on an S8. These are painted: one soft-edged quad under
    // every structure that stands on the yard, merged into a single mesh, one
    // draw call, no shadow map.
    _blobTex() {
        if (this._blobTexture) return this._blobTexture;
        const size = 128;
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = size;
        const ctx = canvas.getContext('2d');
        const img = ctx.createImageData(size, size);
        const d = img.data;
        for (let y = 0; y < size; y++) {
            for (let x = 0; x < size; x++) {
                const u = (x + 0.5) / size * 2 - 1, v = (y + 0.5) / size * 2 - 1;
                // soft-edged rectangle: plateau in the middle, fade over the
                // outer 45%, corners rounded by the same max() metric
                const r = Math.max(Math.abs(u), Math.abs(v));
                let a = (1 - r) / 0.45;
                a = Math.min(1, Math.max(0, a));
                a = a * a * (3 - 2 * a);                 // smoothstep
                const i = (y * size + x) * 4;
                d[i] = 255; d[i + 1] = 255; d[i + 2] = 255;
                d[i + 3] = Math.round(a * 255);
            }
        }
        ctx.putImageData(img, 0, 0);
        const tex = new Texture(this.app.graphicsDevice, {
            width: size, height: size, format: PIXELFORMAT_RGBA8,
            mipmaps: true, minFilter: FILTER_LINEAR_MIPMAP_LINEAR, magFilter: FILTER_LINEAR,
            addressU: ADDRESS_REPEAT, addressV: ADDRESS_REPEAT, name: 'structShadow'
        });
        tex.setSource(canvas);
        this._blobTexture = tex;
        return tex;
    }

    buildStructureShadows() {
        const floorY = this.groundY;
        if (floorY == null) return;
        const quads = [];
        const seen = new Set();
        const renders = this.app.root.findComponents('render');
        for (const rc of renders) {
            const n = rc.entity.name || '';
            if (!/cargo|container|truck|van|vehicle|trailer|silo|tank|shed|warehouse|building|hut|tower/i.test(n)) continue;
            if (/Floor|Sky|Mountain|Target|ContactShadow|StructShadow/i.test(n)) continue;
            for (const mi of rc.meshInstances) {
                const a = mi.aabb;
                if (!a) continue;
                const hx = a.halfExtents.x, hy = a.halfExtents.y, hz = a.halfExtents.z;
                if (hx < 1.4 || hz < 1.4) continue;        // small clutter keeps the contact quad
                if (hx > 9 || hz > 9) continue;            // only things with a footprint, not whole shells
                if (a.center.y - hy > floorY + 7) continue; // must stand on the yard
                if (a.center.y + hy < floorY + 0.15) continue;
                const key = Math.round(a.center.x * 0.5) + ':' + Math.round(a.center.z * 0.5);
                if (seen.has(key)) continue;
                seen.add(key);
                // the height that casts: from the yard floor to the top of the box
                const hgt = Math.max(0.5, (a.center.y + hy) - floorY);
                quads.push({ x: a.center.x, z: a.center.z, hx: Math.min(hx * 1.12, 10), hz: Math.min(hz * 1.12, 10), h: hgt });
            }
        }
        // REAL SHADOWS REPLACE THE PAINTED ONES. The sun casts for real since v303, so
        // these quads are a second shadow system on the same ground - exactly the kind
        // of doubling that makes a floor read wrong. Built only behind ?paintedshadow=1
        // so the old look can still be compared, never on the shipped path.
        if (!/[?&]paintedshadow=1/.test(location.search)) { console.log('structure shadows off: the sun casts for real'); return; }
        if (!quads.length) { console.log('structure shadows none'); return; }
        const pos = [], nrm = [], uvs = [], idx = [];
        const y = floorY + 0.02;
        // SHADOWS COME FROM THE SUN'S DIRECTION, NOT FROM STRAIGHT DOWN. A blob under
        // every crate reads as ambient occlusion; a low sun throws its shadow across the
        // yard, and that long shape is the whole reason a sunset reads as a sunset. The
        // shadow starts at the structure and runs along the light's travel by
        // height / tan(elevation), so it lengthens as the sun drops.
        const azr = (SUNSET.az * Math.PI) / 180;
        const sx = -Math.sin(azr), sz = -Math.cos(azr);        // horizontal travel of the light
        const stretch = 1 / Math.tan((SUNSET.elev * Math.PI) / 180);
        for (const q of quads) {
            const b = pos.length / 3;
            const ha = Math.abs(q.hx * sx) + Math.abs(q.hz * sz);
            const hp = Math.abs(q.hx * sz) + Math.abs(q.hz * sx);
            const len = Math.min(q.h * stretch, 34);
            const ca = ha + len / 2, cp = hp * 1.04;
            const cx = q.x + sx * len / 2, cz = q.z + sz * len / 2;
            const ax = sx, az = sz, px = -sz, pz = sx;         // along-shadow and across-shadow axes
            const corner = (u, v) => [cx + ax * u + px * v, y, cz + az * u + pz * v];
            const c0 = corner(-ca, -cp), c1 = corner(ca, -cp), c2 = corner(ca, cp), c3 = corner(-ca, cp);
            pos.push(c0[0], c0[1], c0[2], c1[0], c1[1], c1[2], c2[0], c2[1], c2[2], c3[0], c3[1], c3[2]);
            for (let i = 0; i < 4; i++) nrm.push(0, 1, 0);
            uvs.push(0, 1, 1, 1, 1, 0, 0, 0);
            idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
        }
        const mesh = createMesh(this.app.graphicsDevice, pos, { indices: idx, normals: nrm, uvs });
        const mat = new StandardMaterial();
        mat.useLighting = false;
        mat.diffuse = new Color(0, 0, 0);
        mat.emissive = new Color(0, 0, 0);
        mat.opacityMap = this._blobTex();
        mat.opacity = 0.46;
        mat.blendType = BLEND_NORMAL;
        mat.depthWrite = false;
        mat.cull = CULLFACE_NONE;
        mat.update();
        const e = new Entity('StructShadow');
        e.addComponent('render', { meshInstances: [new MeshInstance(mesh, mat)], castShadows: false, receiveShadows: false });
        this.world.addChild(e);
        console.log('structure shadows', quads.length, 'quads 1 draw call');
    }

    // THE RIGGED CHARACTER. A body authored with its own clips and its own prop bone, so
    // nothing here retargets, remaps or recomputes anything: the clips were authored on this
    // skeleton and the rifle hangs off the bone the animator put in the palm. Behind ?rig=1
    // until a frame from the match proves it, then this becomes the only body.
    _startRiggedCharacter() {
        const app = this.app;
        const load = (url) => new Promise((res, rej) => app.assets.loadFromUrl(url, 'container', (e, a) => (a && a.resource) ? res(a) : rej(e || new Error('load ' + url))));
        Promise.all([
            load(CHARACTER.model.rigged),
            load(CHARACTER.clips.rigged),
            load('./kev-rifle.glb').catch(() => null),
            // THE PRONE SET. 24 clips authored on a Mixamo skeleton, retargeted offline onto the
            // Kevin bone names (Hips->B-hips, Spine1/2->B-spine/B-chest, LeftLeg->B-thigh.L, ...)
            // and shipped as a clip-only container: same 58-node tree as kev-anims, so the binder
            // resolves the tracks exactly the way it resolves the standing clips. It is a separate
            // file because the Kevin container has no prone clip at all - it was never authored.
            load('./kev-prone.glb').catch(() => null),
            // THE BOTS GET A BODY OF THEIR OWN, AND IT IS TEXTURED. They were clones of the player's
            // rig, and that rig is ONE mesh with ONE material called Default-Material and no image at
            // all - a blank grey body. That is the white mannequin, and no amount of colouring it
            // would have made it a soldier. This is "Soldier" by KolosStudios (CC-BY 3.0, CREDITS.md):
            // a texture-mapped body with its M4 in hand.
            load('./bot-vanguard.glb').catch(() => null)
        ]).then(([bodyAsset, clipAsset, rifleAsset, proneAsset, botAsset]) => {
            this._botAsset = botAsset || null;
            // THE BOTS' RIFLE. kev-rifle.glb is a STATIC mesh (no skin, 0.76 m long), so it can hang
            // off any hand bone at the body's inverse scale - unlike the first-person viewmodel, which
            // is skinned to its own skeleton and follows that skeleton wherever it is put.
            this._kevRifleAsset = rifleAsset || null;
            // THE PLAYER'S THIRD-PERSON BODY. Kevin is one mesh with one material and no image, so what
            // the friend sees of him is a grey mannequin. The KayKit rig is textured and carries 76
            // authored clips on one skeleton; the armour is separate meshes on that same skin, so it
            // can be switched off and leave a plain textured body. ?body=kev goes back to Kevin.
            try { this._startKnightBody(); } catch (e) { console.warn('knight body', e && e.message); }
            const body = bodyAsset.resource.instantiateRenderEntity();
            body.name = 'RiggedSoldier';
            this._riggedBody = body;      // the slide leans the model root; see _fitSlide below
            // AND RUN THE VIEW STATE NOW. viewMode starts as 'first' and setView only ran on a
            // toggle, so in a normal first-person match the hide never executed even once - which
            // is why the arms were there in every frame, in every state, with nothing touched.
            try { this.setView(this.viewMode || 'first'); } catch (e) { }
            // the procedural body is hidden, not deleted: it is still the default path and the
            // bones other systems read must keep existing until the swap is complete
            if (this.character) this.character.enabled = false;
            this.player.addChild(body);
            // THE MODEL IS AUTHORED 180 DEGREES FROM THE ENTITY'S FORWARD, so this is the one
            // correction the whole carry needed. The engine's forward for the player entity is -Z;
            // the audit measured his travel, his chest and the rifle hand all along +Z, and the
            // camera at +2.9 on +Z. So the camera was behind the ENTITY all along and only looked
            // in front because the body faced the other way. That is the walking-backwards report,
            // the weapon reading reversed, and the drag inverting both axes.
            // This went on in v446, was pulled in v449 on a retracted reading, and is back: the
            // camera stays at +2.9 and the MODEL turns to face the entity's forward.
            body.setLocalEulerAngles(0, 180, 0);
            this.character = body;
            const bones = {};
            const index = (e) => { if (e.name) bones[e.name] = e; e.children.forEach(index); };
            index(body);
            this.playerBones = bones;
            // THE REST POSE, CAPTURED BEFORE ANY CLIP RUNS. The bots are clones of `this.character`,
            // which carries the PLAYER'S LIVE BONE POSES - so spawning while he lay prone gave every
            // bot a lying body (measured on v491: a live bot's hips 2.53, head 2.60, head 7 cm above
            // the hips, i.e. flat on the floor) and made a killed bot appear to STAND UP when the
            // canned death tip rotated an already-prone body. This snapshot is the neutral pose the
            // clones are put back on at spawn.
            this._rigRest = {};
            for (const n in bones) {
                const b = bones[n];
                if (b) this._rigRest[n] = { q: b.getLocalRotation().clone(), p: b.getLocalPosition().clone() };
            }
            this.charBones = bones;
            // THE CLIPS. One evaluator on this body's own binder; tracks are absolute local
            // rotations authored for these bone names, so they are played, not translated.
            const clips = (clipAsset.resource.animations || []).map((a) => (a && a.resource) ? a.resource : a);
            // the prone container's clips, indexed by what they are for. Names carry the
            // meaning, so they are matched on substrings rather than on a hand-typed order.
            const prone = proneAsset && proneAsset.resource && proneAsset.resource.animations
                ? proneAsset.resource.animations.map((a) => (a && a.resource) ? a.resource : a) : [];
            const find = (re) => { const i = prone.findIndex((c) => re.test(c && c.name || '')); return i >= 0 ? prone[i] : null; };
            const proneClips = {
                still: find(/aims_rifle_in_prone|prone_firing_stance$/i) || find(/prone/i),
                crawl: find(/moves_across_open_ground_prone|crawl/i),
                count: prone.length
            };
            // CLIPS BY NAME, NOT BY A HAND-TYPED INDEX. The Kev set was addressed by index (36 is
            // idle, 26 walk, 10 run) and those numbers mean nothing in a different container - the
            // SWAT's list starts at Death. Every clip is indexed by its own name here, with the
            // part after the last "|" as the key, so "CharacterArmature|Walk" answers to "Walk".
            const byName = {};
            clips.forEach((c) => { if (c && c.name) byName[String(c.name).split('|').pop()] = c; });
            this._kev = { ev: new AnimEvaluator(new DefaultAnimBinder(body)), clips, byName, cur: null, prone, proneClips };
            // THE AIM CLIP'S ARMS, SNAPSHOTTED ONCE. The walk and run clips in this container are
            // unarmed: their arms swing, which takes both hands off the weapon. The fix is not a
            // hand-authored pose - he ruled that out - it is to take the arms from the clip that
            // already holds the rifle and keep the legs from the locomotion clip. So the aim clip
            // is evaluated once here and the arm bones' local rotations are kept; the per-frame
            // step writes them back over the locomotion pose.
            (() => {
                // THE ARM NAMES ARE THE RIG'S, NOT KEV'S. This list was the Kevin rig's names
                // (B-shoulder, B-upperArm, B-forearm, B-hand) and the SWAT rig answers to none of
                // them: its arms are Shoulder / UpperArm / LowerArm / Wrist. So the snapshot found
                // no bones at all, kept nothing, and the arms hung at his sides in third person -
                // a soldier holding nothing, which is the picture Main and Hauksha both saw.
                // Resolve each arm bone by trying the SWAT names and the Kev names, so the same
                // code serves both rigs and a third rig only needs its names added here.
                const ARMS = [];
                const armBone = (cands) => { for (const n of cands) { if (bones[n]) { ARMS.push(n); return; } } };
                armBone(['B-shoulder.L', 'Shoulder.L']);
                armBone(['B-upperArm.L', 'UpperArm.L']);
                armBone(['B-forearm.L', 'LowerArm.L', 'Forearm.L']);
                armBone(['B-hand.L', 'Wrist.L', 'Hand.L']);
                armBone(['B-shoulder.R', 'Shoulder.R']);
                armBone(['B-upperArm.R', 'UpperArm.R']);
                armBone(['B-forearm.R', 'LowerArm.R', 'Forearm.R']);
                armBone(['B-hand.R', 'Wrist.R', 'Hand.R']);
                try {
                    this._kev.ev.removeClips();
                    // THE SWAT'S Idle_Gun IS AN UNARMED IDLE. Measured on the served 755: the current
                    // pose matched Idle_Gun on all eight arm bones (dot 1.000) and the right wrist sat
                    // 0.338 m BELOW the chest - arms hanging at his sides. The clip is named for a
                    // gun but holds none, so copying its arms copies the hang. The pose that does
                    // hold a weapon is the pointing/shoot set; take the arms from there, and fall
                    // back in that order so the Kev rig (which has a real Idle_Gun) is unchanged.
                    const aimClip = byName['Idle_Gun_Pointing'] || byName['Idle_Gun_Shoot'] ||
                                    byName['Gun_Shoot'] || byName['Idle_Gun'] || byName['Idle'] || clips[KEV_CLIP.aim];
                    this._kev.ev.addClip(new AnimClip(aimClip, 0, 1, true, true));
                    this._kev.ev.update(0.001);
                    const snap = {};
                    ARMS.forEach((n) => { const b = bones[n]; if (b) snap[n] = b.getLocalRotation().clone(); });
                    this._kev.armSnap = snap;
                    this._kev.ev.removeClips();
                    this._kev.cur = null;
                    console.log('aim arm snapshot', Object.keys(snap).length, 'bones');
                } catch (e) { console.warn('aim arm snapshot failed', e && e.message); }
            })();
            console.log('prone clips', proneClips.count, 'still', !!(proneClips.still), 'crawl', !!(proneClips.crawl));
            // THE RIFLE, on the prop bone at the identity. No offset, no lever arm.
            // THE RIFLE MOUNTS ON WHATEVER HAND BONE THIS RIG HAS. The Kev rig has a dedicated
            // prop bone; the SWAT has none, so its right wrist is the mount. Without this the
            // player held nothing in third person - the rifle was simply never parented.
            const prop = bones['B-handProp.R'] || bones['Wrist.R'] || bones['Wrist_R'] || bones['mixamorig:RightHand'] || null;
            if (!bones['B-handProp.R'] && prop) console.log('player rifle mounted on ' + (prop.name || 'the wrist bone') + ' (no prop bone on this rig)');
            if (prop && rifleAsset) {
                const rifle = rifleAsset.resource.instantiateRenderEntity();
                rifle.name = 'KevRifle';
                prop.addChild(rifle);
                rifle.setLocalPosition(0, 0, 0);
                // THE MOUNT BONE'S WORLD SCALE IS NOT 1, SO THE RIFLE MUST DIVIDE IT OUT. The Kev
                // prop bone carried a 1:1 world scale and the rifle needed nothing; the SWAT's
                // Wrist.R carries about 0.010, so the 0.76 m rifle came out at 99.8x - a 76 metre
                // weapon that filled the whole third-person frame with a dark slab. Measured on
                // the served v750: rifle world scale 99.792, camera 2.7 m behind the body. Undo
                // the mount's scale once, here, so the weapon is its authored size in the hand.
                try {
                    this.app.root.syncHierarchy();
                    const ws = prop.getWorldTransform().getScale();
                    if (ws && ws.x > 1e-6) rifle.setLocalScale(1 / ws.x, 1 / ws.y, 1 / ws.z);
                    console.log('player rifle scaled by 1/' + ws.x.toFixed(4) + ' to undo the mount bone');
                } catch (e) { console.warn('rifle scale fix', e && e.message); }
                // A MESH INSTANCE WITH NO LAYER IS NEVER DRAWN. Measured on v472: the rifle entity
                // enabled, its child enabled, one mesh instance, and its LAYER UNDEFINED with the
                // material left at DefaultMaterial - the weapon existed, sat 0.15 m from the right
                // palm where it belongs, and no camera ever drew it. That is why he was holding an
                // empty pair of hands in third person while the weld still measured 0.000. Assign
                // the world layer to every mesh instance under the weapon, and to the body's too,
                // because the body only draws by luck of its own component init.
                const wl = this.app && this.app.scene.layers.getLayerByName('World');
                const fixLayers = (e) => {
                    const mi = e.render && e.render.meshInstances;
                    if (mi && wl) { for (let i = 0; i < mi.length; i++) { mi[i].layer = wl; mi[i].visible = true; } }
                    for (let i = 0; i < e.children.length; i++) fixLayers(e.children[i]);
                };
                fixLayers(rifle);
                // the asset is authored grey - see rifleMaterial() in carry.mjs for the proof
                dressRifle(rifle);
                // THE FIXED ROTATION ON THE PROP BONE, measured on the served page rather than
                // guessed: under the rifle-carry clip the weapon's long axis came out at
                // (1.000, 0.011, -0.008) - straight across his body - against a body forward of
                // (0.128, 0, 0.992). The rotation that takes one onto the other, expressed in the
                // prop bone's frame, is this. After it the barrel's dot with forward is 1.000.
                // THE REFERENCE IS THE HAND-TO-HAND AXIS: B-hand.R's grip to B-hand.L's foregrip.
                // Do not replace it with anything derived from the body's facing. A toe-based
                // forward was 90 degrees off this axis and produced two wrong "fixes" in a row.
                // THE CONSTANT IS A QUATERNION, AND IT IS SOLVED AGAINST THE HANDS.
                // Two things were wrong before. First the reference: the barrel points from the
                // GRIP hand to the FOREGRIP hand in a two-handed hold, and that needs no
                // assumption about which way the model faces - the toe direction was 90 degrees
                // off it. Second the units: routing a solved rotation through an euler call
                // collapsed an 83 degree correction into 7 degrees, because the axis that
                // matters is not one of the euler components. So the quaternion is stored and
                // set directly, exactly as measured: the long edge of the mesh (local Z, 0.76 m)
                // against the hand-to-hand axis was 68.4 degrees out, and this is the rotation
                // that closes it - after which the barrel's dot with that axis is 1.000.
                // AND THEN A HALF TURN, WHICH IS THE PART THAT WAS WRONG. The solve above closed
                // the 68 degree error in the direction that leaves the barrel pointing BACK at
                // him - measured at -0.92 against his facing, with the muzzle face looking at
                // the camera. Nothing about the reference was wrong; only the sign. So the same
                // constant gets one 180 degree turn about the rifle's own up axis, which
                // reverses the barrel and keeps the weapon the right way up. It is a stored
                // quaternion for the same reason as before: an euler round trip collapses it.
                const fix = new Quat();
                fix.set(-0.04854, -0.56022, 0, 0.82692);
                const half = new Quat();
                half.set(0, 1, 0, 0);          // 180 degrees about local +Y
                fix.mul(half);                  // (0, 0.82692, -0.04854, 0.56022), unit
                rifle.setLocalRotation(fix);
                this.riggedRifle = rifle;
                if (this.heldWeapon) this.heldWeapon.enabled = false;
            } else {
                console.warn('rigged soldier: prop bone or rifle missing', !!prop, !!rifleAsset);
            }
            window.__rigged = { clips: clips.length, prop: !!prop, bones: Object.keys(bones).length };
            console.log('rigged soldier in', JSON.stringify(window.__rigged));
        }).catch((e) => {
            window.__rigged = { error: String((e && e.message) || e) };
            console.warn('rigged soldier failed', e && e.message);
        });
    }

    // PRONE LEGS, FITTED TO THE SOURCE'S OWN HEIGHTS. The retargeted clip gets the torso and the
    // arms right but leaves the shins vertical with the feet in the air. So the legs are driven to a
    // measured target instead: the source animation has the knee just BELOW hip height and the foot
    // just ABOVE it, which is a body lying flat. Targets are relative to the hips, never to the
    // world - the map stands him about 2.6 m up, so a world target dragged the legs through the
    // floor. Called from _kevStep AFTER the animation evaluator has written the clip.
    _fitProneLegs() {
        // the pose lives in stance.mjs so the capture page draws the same thing the game does
        const pb = this.playerBones;
        if (!pb) return;
        const pm2 = this.player ? this.player.getWorldTransform().data : null;
        const fx = pm2 ? -pm2[8] : 0, fz = pm2 ? -pm2[10] : -1;
        // THE DECK IS SAMPLED FROM THE MAP, not assumed. The voxel floor under him is the surface he
        // lies on, and his standing feet read 0.13 above the player origin, so the bone-space deck is
        // the floor plus that rig offset. No map height is hard-coded: the map kit moves the ground.
        const pt = this.player ? this.player.getWorldTransform().getTranslation() : null;
        const deckY = this.groundHeightAt(pt ? pt.x : 0, pt ? pt.z : 0, pt ? pt.y : 0) + 0.13;
        // RECORD WHAT THE FIT DID, so a probe can tell a thrown solve from a solve that never ran
        try {
            fitProneLegs(pb, new Vec3(fx, 0, fz), { deck: deckY });
            const torso = levelProneTorso(pb);
            const hy = pb['B-hips'].getWorldTransform().getTranslation().y;
            const fy = pb['B-foot.L'].getWorldTransform().getTranslation().y;
            this._proneFit = { ok: true, hipsY: +hy.toFixed(2), footY: +fy.toFixed(2), deck: +deckY.toFixed(2), torso };
        } catch (e) {
            this._proneFit = { ok: false, err: String((e && e.message) || e) };
        }
        liftProneHead(pb);
    }

    // CROUCH, BUILT ON TOP OF THE LOCOMOTION CLIP. No crouch clip exists in either container, so the
    // hips are lowered by a measured amount and each leg is solved back onto the foot position the
    // clip had already planted - feet stay where they are, knees break forward. Runs after the
    // evaluator, like the prone fit, because the evaluator rewrites every bone it touches.
    // SLIDE. There is no slide clip either, so the pose is built the way the crouch and prone poses
    // are: lean the model root back, drop the hips over the trailing leg, put the lead foot out in
    // front on the deck, level the head and lay the lead foot flat. The root is reset to its rest
    // rotation every frame first, because leanBody() multiplies into whatever is already there.
    _fitSlide() {
        const pb = this.playerBones;
        if (!pb) return;
        const body = this._riggedBody;
        const pm2 = this.player ? this.player.getWorldTransform().data : null;
        const fwd = new Vec3(pm2 ? -pm2[8] : 0, 0, pm2 ? -pm2[10] : -1);
        if (body) {
            if (!this._rootRest) this._rootRest = body.getLocalRotation().clone();
            body.setLocalRotation(this._rootRest);
            leanBody(body, -45, fwd);   // negative: the game's facing runs the other way round
        }
        // THE DECK IS WHERE HE STANDS, NOT y=0. The page's ground plane is at zero; the map stands
        // him at about 2.6, so absolute targets put the lead foot 0.56 m THROUGH the floor. Measured
        // on v490: foot 2.04 against a deck of about 2.60. Standing feet read 0.13 above the player
        // origin, so the deck in bone space is the player's y plus that.
        const deck = (this.player ? this.player.getWorldTransform().getTranslation().y : 0) + 0.13;
        fitSlideLegs(pb, 1, fwd, { back: 0.30, deck });
        levelHead(pb);
        // THE FOOT IS THE ONLY LEVER. The toe sits a fixed 0.16 m above the ankle at every target
        // height (swept -0.06..+0.10), so the foot bone has to be aimed at the deck directly.
        plantFoot(pb, 'L', deck + 0.02);
        plantFoot(pb, 'R', deck + 0.02);
    }

    _fitCrouchLegs(blend) {
        const pb = this.playerBones;
        if (!pb) return;
        const pm2 = this.player ? this.player.getWorldTransform().data : null;
        const fx = pm2 ? -pm2[8] : 0, fz = pm2 ? -pm2[10] : -1;
        fitCrouchLegs(pb, blend, new Vec3(fx, 0, fz));
    }

    // the state -> clip step for the rigged body, run from the same place the procedural
    // walk cycle runs so the two paths cannot drift apart in when they are called
    _kevStep(dt) {
        const k = this._kev;
        if (!k || !k.clips.length) return;
        const mv = this.mv || {};
        const speed = mv.speed || 0;
        // PRONE IS ITS OWN CLIP SET, not a tilt on a standing clip. stanceLevel 2 is prone.
        const pr = k.proneClips;
        // PRONE IS DARK UNTIL IT HAS BEEN SEEN. The set is retargeted and it plays, but no eye has
        // looked at it and prone has failed five times; ?prone=1 is the only way to reach it.
        const PRONE_ON = /[?&]prone=1/.test(location.search);
        // ?prone=1 MUST PUT HIM IN PRONE. Until v474 the flag only unlocked the prone CLIP and never
        // set the stance, so it did nothing visible and anyone who tried it saw a standing man -
        // the audit loaded it on v470 and reported exactly that. Seed the stance once, on the first
        // frame the rig is stepped, and let the normal blend ramp carry him down.
        if (PRONE_ON && !this._proneSeeded) { this._proneSeeded = true; if (this.mv && this.mv.setStance) this.mv.setStance(2); }
        const proneClip = (PRONE_ON && mv.stanceLevel === 2 && (mv.proneBlend || 0) > 0.5)
            ? ((speed > 0.25 && pr.crawl) ? pr.crawl : pr.still) : null;
        if (proneClip) {
            // THE LEGS, FITTED TO THE SOURCE'S OWN HEIGHTS. The retargeted clip gets the torso and
            // arms right but leaves the shins vertical with the feet in the air; no frame theory
            // fixed it (a global rest rotation curled the whole body instead). So the legs are
            // driven to a measured target instead: the source animation has the knee at or below
            // hip height and the toe at hip height, which is a body lying flat. Each foot is put
            // 1.05 m behind the hips on the ground, and the two-bone solve bends the knee to suit.
            // THE LEG FIT ITSELF RUNS AFTER THE EVALUATOR - see the call below k.ev.update().
            // prone owns the body: do NOT fall through to the standing clips below, which would
            // swap a standing clip back in on the very next line and leave the body upright
            if (k.curObj !== proneClip) {
                k.ev.removeClips();
                k.ev.addClip(new AnimClip(proneClip, 0, 1, true, true));
                k.curObj = proneClip; k.cur = 'prone';
            }
        } else {
            if (k.cur === 'prone') { k.cur = null; k.curObj = null; }
            // the slide leans the model root; put it back the moment the slide is over
            if ((mv.slideT || 0) <= 0 && this._riggedBody && this._rootRest) { this._riggedBody.setLocalRotation(this._rootRest); }
            // BY NAME FIRST, INDEX AS THE FALLBACK. This is the one place the body's state becomes
            // a clip, so the SWAT's own names live here and the Kev numbers stay as the fallback
            // for ?body=kev. A name that is not in the container falls through to the index, and a
            // missing clip never leaves the body in a bind pose without saying so.
            const named = (n) => (k.byName && k.byName[n]) || null;
            const want = (mv.slideT || 0) > 0 ? null
                : mv.state === 'sprint' ? (named('Run') || named('Run_Shoot') || k.clips[KEV_CLIP.run])
                : mv.state === 'walk' ? ((speed > 3.4 ? (named('Run') || k.clips[KEV_CLIP.run]) : (named('Walk') || k.clips[KEV_CLIP.walk])))
                : mv.ads ? (named('Idle_Gun') || named('Idle') || k.clips[KEV_CLIP.aim])
                : (named('Idle_Gun') || named('Idle') || k.clips[KEV_CLIP.idle]);
            if (want != null && want !== k.cur) {
                k.ev.removeClips();
                const c = new AnimClip(want, 0, 1, true, true);
                k.ev.addClip(c);
                k.cur = want;
                k.curObj = null;
            }
        }
        k.ev.update(dt > 0 ? dt : 0.016);

        // THE LEG FIT RUNS AFTER THE EVALUATOR, AND THAT WAS THE WHOLE BUG. It used to sit inside the
        // clip branch above, before k.ev.update(), and the evaluator then wrote the clip's own leg
        // rotations straight over the solve on the same frame. So every leg fit from v465 to v469
        // measured the CLIP and not the fit: v468 and v469 read identical numbers to the centimetre,
        // which is the tell. Nothing about the targets was wrong; they were simply being erased.
        if (proneClip) { try { this._fitProneLegs(); } catch (e) { } }
        // CROUCH HAS NO CLIP. The container holds 60 clips and not one of them is crouched, so
        // crouch was a camera height and a speed multiplier over a body that stayed standing - the
        // eye dropped and the soldier did not. The pose is built the same way the prone legs are:
        // keep the feet where the clip planted them, drop the hips, and let the two-bone solve bend
        // the knees forward. Same place in the frame as the prone fit, for the same reason.
        else if ((mv.slideT || 0) > 0) { try { this._fitSlide(); } catch (e) { } }
        else if ((mv.crouchBlend || 0) > 0.02) { try { this._fitCrouchLegs(mv.crouchBlend); } catch (e) { } }

        // THE RIFLE STOPS FOLLOWING THE WRIST. Until now the weapon inherited whatever
        // rotation the hand bone had, so on the unarmed run clip - the only run clip the
        // container has - the swinging wrist carried the rifle up beside his shoulder at
        // about 48 degrees, measured on v438: long edge 0.66 backward, 0.74 up. A rifle
        // carried low and forward in a swinging hand reads fine; one aimed at the sky does
        // not. So the prop bone's rotation is overwritten every frame with a world-space
        // carry orientation built from the body's own facing: barrel along his facing,
        // tilted 5 degrees down, up axis kept upright. Same orientation in idle, walk, run
        // and aim, which is what "fixed in every state" means. The rifle's POSITION still
        // comes from the prop bone, so it stays in the hand; only the rotation is ours.
        const R = this.riggedRifle;
        if (R) {
            // The barrel does NOT come from the hand axis: that was tried in v445 and it swung the
            // weapon with the arms (-0.90 against his facing in idle). The facing is the axis; the
            // hands are satisfied by placing the grip in the right palm and solving the left arm.
            // ARMS FIRST, THEN THE WEAPON, THEN THE LEFT-HAND IK. The override used to run after
            // the weapon was positioned, so in walk and run the rifle was placed from the SWINGING
            // locomotion hand and then the arm snapped to the aim pose somewhere else - measured
            // 0.35 m in walk and 0.72 m in sprint, worse than before the IK existed. Order:
            // override the arms, place the weapon from the (now correct) right hand, solve the
            // left arm onto the foregrip.
            // THE LEFT HAND STAYS ON THE FOREGRIP. The unarmed run clip swings both arms; the
            // arms from the aim clip are written back over it, blended in over about 0.17 s so
            // the change of clip does not snap. Legs keep coming from the locomotion clip.
            const snap = k.armSnap;
            // AND IT HOLDS WHILE HE STANDS STILL. The snap used to be written back only in walk and
            // sprint, so an idle player fell back to the clip's own hanging arms. He carries the
            // rifle at all times, so the arms are overridden in every state that is not aiming.
            if (snap && mv.state !== 'aim' && !mv.ads && (mv.state === 'idle' || mv.state === 'walk' || mv.state === 'sprint')) {
                this._armW = Math.min(1, (this._armW || 0) + (dt > 0 ? dt : 0.016) * 6);
                const w = this._armW;
                for (const n in snap) {
                    const b = this.playerBones[n];
                    if (!b) continue;
                    const cur = b.getLocalRotation();
                    const tgt = snap[n];
                    if (!this._armTmp) this._armTmp = new Quat();
                    this._armTmp.slerp(cur, tgt, w);
                    b.setLocalRotation(this._armTmp);
                }
            } else {
                this._armW = 0;
            }

            // THE BASIS COMES FROM carry.mjs, shared with the check page so a still from one is
            // evidence about the other. Barrel along the body's facing 5 degrees down, the
            // weapon's own +Y (its sights) up against world up.
            const pm = this.player ? this.player.getWorldTransform().data : null;
            // The body carries a 180 at its root, so the model's authored front (+Z in its own
            // space) lands on the player entity's -Z. Measured on v459, where this was flipped the
            // other way: the barrel turned to +Z and the left hand fell 0.61 m off the foregrip.
            const fwd0 = new Vec3(pm ? -pm[8] : 0, 0, pm ? -pm[10] : -1);
            // in prone he lies head-first along +Z, so the carry basis turns round with the stance
            const fwd = (k.cur === 'prone') ? proneForward(fwd0) : fwd0;
            if (!this._carryQ) this._carryQ = new Quat();
            this._carryQ.copy(carryQuat(fwd, 5));
            R.setRotation(this._carryQ);                           // world rotation

            // THE PISTOL GRIP GOES IN THE HAND, not the receiver's belly. The rifle's origin is
            // 0.22 m from its butt and mid-height, so leaving it at the prop bone put the palm
            // around the middle of the weapon - "ممسوك باغلط", held wrong, and he is right.
            // The grip point is the lowest cluster at the rear of the mesh, measured off the
            // vertices: (0, -0.055, -0.01). Placing THAT at the palm also pulls the weapon back
            // and up, because the grip sits below and behind the origin.
            const GRIP = this._gripLocal || (this._gripLocal = new Vec3(RIFLE_GRIP_LOCAL[0], RIFLE_GRIP_LOCAL[1], RIFLE_GRIP_LOCAL[2]));
            // THE FOREGRIP IS MEASURED, NOT GUESSED. Forward of the magazine the mesh's cross
            // section is y 0.036..0.123 at z 0.30-0.42, so the handguard's underside - where the
            // left palm wraps - is (0, 0.045, 0.36) in mesh space. The container's Y is inverted
            // against the mesh (that is the roll), so in this frame it is (0, -0.045, 0.36).
            const FORE = this._foreLocal || (this._foreLocal = new Vec3(RIFLE_FORE_LOCAL[0], RIFLE_FORE_LOCAL[1], RIFLE_FORE_LOCAL[2]));
            const prop = this.playerBones && this.playerBones['B-handProp.R'];
            if (prop) {
                const hp = prop.getPosition();
                const g = new Vec3();
                this._carryQ.transformVector(GRIP, g);
                // PULL IT IN TO THE CHEST. With the grip glued to the palm the weapon hangs out
                // where the aim clip put the right hand, and the foregrip then sits past the left
                // arm's extension - measured 0.191 m short in idle after the yaw. Pulling the
                // whole weapon back along his facing shortens shoulder-to-foregrip, and it is what
                // he asked for twice: the rifle hung clear of his body and read as unheld. The
                // grip moves this far out of the palm's centre, which is inside a closed fist.
                // PER STATE, because the walk pose puts the right hand furthest forward and left the
                // elbow locked at 172 degrees - a hand 6 mm off on a straight arm reads stiffer than
                // one 3 cm off with a bent elbow. Walk pulls in furthest; idle and run measured
                // clean at 0.24.
                const PULL = (mv.state === 'walk') ? 0.30 : 0.24;
                const bwd = new Vec3(); this._carryQ.transformVector(new Vec3(0, 0, -1), bwd);
                R.setPosition(hp.x - g.x + bwd.x * PULL, hp.y - g.y + bwd.y * PULL + 0.02, hp.z - g.z + bwd.z * PULL);
                // A LIVE READOUT, so nobody has to trust a description: the grip-to-palm and
                // left-hand-to-foregrip distances in metres, on window.__carry.
                try {
                    // ASSERTIONS THAT CANNOT AGREE WITH A WRONG FACING: the barrel against the
                    // velocity he is actually moving with, the mesh's up against world up, and the
                    // body's own forward bone against the entity's forward.
                    const vel = this.mv && this.mv.vel ? this.mv.vel : null;
                    const sp = vel ? Math.hypot(vel.x, vel.z) : 0;
                    const mW = R.getWorldTransform().data;
                    const bl = Math.hypot(mW[8], mW[9], mW[10]) || 1;
                    const barrelDotVel = sp > 0.3 ? +(((mW[8] * vel.x) + (mW[10] * vel.z)) / (bl * sp)).toFixed(3) : null;
                    const findMesh = (e) => { if (!e) return null; const rc = e.render; if (rc && rc.meshInstances && rc.meshInstances.length) return e; const ch = e.children || []; for (let i = 0; i < ch.length; i++) { const x = findMesh(ch[i]); if (x) return x; } return null; };
                    const me = findMesh(R);
                    const mm = me ? me.getWorldTransform().data : null;
                    const chest = this.playerBones && (this.playerBones['B-chest'] || this.playerBones['B-hips']);
                    const cm2 = chest ? chest.getWorldTransform().data : null;
                    window.__aim = {
                        barrelDotVel,
                        meshUpDotUp: mm ? +mm[5].toFixed(3) : null,
                        chestFwdDotEntity: cm2 ? +(((-cm2[8]) * (pm ? -pm[8] : 0)) + ((-cm2[10]) * (pm ? -pm[10] : -1))).toFixed(3) : null,
                        barrel: [+mW[8].toFixed(3), +mW[9].toFixed(3), +mW[10].toFixed(3)],
                        state: mv.state
                    };
                    const fw = new Vec3();
                    this._carryQ.transformVector(FORE, fw);
                    const rp = R.getPosition();
                    const fx = rp.x + fw.x, fy = rp.y + fw.y, fz = rp.z + fw.z;
                    const lh = this.playerBones['B-hand.L'];
                    const lp = lh ? lh.getPosition() : null;
                    // remember the foregrip point; the IK runs at the very END of this step, after
                    // the arm override, because anything that writes the arm afterwards wins.
                    this._foreW = this._foreW || new Vec3();
                    this._foreW.set(rp.x + fw.x, rp.y + fw.y, rp.z + fw.z);
                    window.__carry = {
                        gripToPalm: +Math.hypot(rp.x + g.x - hp.x, rp.y + g.y - hp.y, rp.z + g.z - hp.z).toFixed(3),
                        leftToForegrip: lp ? +Math.hypot(fx - lp.x, fy - lp.y, fz - lp.z).toFixed(3) : null,
                        state: mv.state
                    };
                } catch (e) { }
            }

            // WELD THE LEFT HAND ONTO THE FOREGRIP - LAST, so nothing overwrites it. The clip
            // cannot do this: its two hands measure 0.25 m apart against a 0.37 m grip-to-foregrip
            // span, so a clip-derived pose can never hold both. The first version of this ran
            // before the arm override and measured 0.55 m in walk and 0.51 m in sprint - the
            // override was writing the old arm straight back over the solve. Order is the fix.
            if (this._foreW && this.playerBones && (mv.stanceLevel !== 2 || PRONE_ON)) {
                const lh = this.playerBones['B-hand.L'];
                const ua = this.playerBones['B-upperArm.L'];
                const fa = this.playerBones['B-forearm.L'];
                if (lh && ua && fa) {
                    try { solveTwoBoneIK(ua, fa, lh, this._foreW); } catch (e) { }
                }
            }
        }
    }

    // ------------------------------------------------------ character pose
    // A bind-pose soldier reads as a statue. These are fixed rotations on the
    // shoulder and elbow bones: arms down, slight bend, so the silhouette is a
    // man standing with a rifle rather than a man with his arms out.
    // `isPlayer` decides which bones become the game's reference set. poseCharacter is
    // called for the player AND for every bot, and it used to overwrite this.charBones
    // each time - so after the bots were built, charBones pointed at the LAST BOT, and
    // every consumer of it (the walk cycle, the spine counter-yaw, the weapon mount)
    // was posing a bot. That is the mechanism behind "the value is right and the render
    // ignores it". The player's bones now live in this.playerBones and never move.
    poseCharacter(entity, isPlayer) {
        const bones = {};
        const index = (e) => { bones[e.name] = e; e.children.forEach(index); };
        index(entity);
        const bone = (re) => bones[Object.keys(bones).find((n) => re.test(n))];
        const set = (re, x, y, z) => { const b = bone(re); if (b) b.setLocalEulerAngles(x, y, z); };
        // tested on the live rig: Z on the upper arm swings it down against the
        // torso, X on the forearm is the elbow hinge (Z and Y send the arm out)
        // Z on the upper arm is the only axis that brings the arm in against the
        // torso: -60 hangs it down, anything toward 0 splays it out sideways, so
        // this stays at -60 and the carry height comes from the elbow bend
        // THE CHEST CARRY IS BEHIND ?carry=1, OFF BY DEFAULT.
        // It was solved numerically (right hand 1.160 m up, 0.277 m forward, 0.061 m
        // right of the spine) and it lifts the rifle to the chest, but our test rig
        // cannot render a posed skinned body - every still tonight showed an unmoving
        // mannequin - so this has NOT been checked by eye. Measured distance between the
        // drawn right hand and the rifle's grip point with this pose: 0.206 m, which is
        // not close enough to call it "held". Default stays the old hold so nobody gets
        // a regression; ?carry=1 shows the new one.
        const CARRY = new URLSearchParams(location.search).get('carry') === '1';
        if (CARRY) {
            set(/Bip01_R_UpperArm/, 0, -2, -100);
            set(/Bip01_R_Forearm/, 212, 82, 10);
        } else {
            set(/Bip01_R_UpperArm/, 0, 0, -60);
            set(/Bip01_R_Forearm/, 90, 0, 0);
        }
        // left hand up on the foregrip: the arm comes forward and across with
        // the elbow bent, so he reads as carrying the rifle two-handed at
        // low-ready instead of dangling it one-handed at his side
        // left hand to the foregrip (1.185 m up, 0.442 m forward, 0.100 m left of the
        // spine) - same ?carry=1 gate as the right arm
        if (CARRY) {
            set(/Bip01_L_UpperArm/, 0, -40, -132);
            set(/Bip01_L_Forearm/, 46, -42, 40);
        } else {
            set(/Bip01_L_UpperArm/, 0, 0, -58);
            set(/Bip01_L_Forearm/, 22, 0, 0);
        }
        if (isPlayer) {
            this.charBones = bones;
            this.playerBones = bones;
            this.playerModel = entity;
        }
        this.handBone = bone(/Anim_Attachment_RH_012$/);
    }

    // ------------------------------------------------------- held weapon
    // Third person needs a rifle in his hands. The Fennec rig is parented to the
    // right hand attachment bone. Two facts about the rig were measured on the
    // live model rather than guessed: the barrel runs along the rig's own +Y,
    // and the grip sits at (-2.47, -17.33, -12.36) in the rig's own units
    // (0.0254 m each, so 0.06 m left, 0.44 m back, 0.31 m below its origin).
    // Mounting the rig's origin at the bone is what left the rifle floating
    // beside the hand with its muzzle in the floor.
    // ONE SOURCE FOR THE BUILD NUMBER: the cache tag on this module's own URL.
    // The label used to be a hardcoded 'v260' and printed that for hours after the
    // build moved, which is worse than no label because it looks like evidence.
    get _build() {
        try {
            const m = /v=?(\d+)/.exec(String(import.meta.url).split('?')[1] || '');
            return m ? m[1] : 'dev';
        } catch (e) { return 'dev'; }
    }

    mountHeldWeapon() {
        // THE MOUNT NEVER RAN ON THE DRAWN BODY. handBone is set from /Anim_Attachment_RH_012$/, which
        // does not exist on the SWAT rig - measured on the served 756, handBone was undefined and this
        // returned on its first line every frame, which is why his hands were empty. The host bone is
        // resolved below from the rig's own bones instead.
        if (this.heldWeapon || !this.viewmodelEntity || !this.character) return;
        // BY NAME, FROM THE SWITCH. On the procedural body this resolves to the hand attachment;
        // on a rigged soldier it resolves to the animator's own prop bone, which needs no offset.
        const wantName = CHARACTER.weaponBone[CHARACTER.mode];
        const bones = this.playerBones || this.charBones || {};
        let host = this.handBone || null;
        // MEASURED ON THE SERVED 756: the SWAT rig's bones are Wrist.L and Wrist.R, there is no
        // Anim_Attachment bone and CHARACTER.weaponBone names nothing on it. Wrist.R is where the
        // rifle was proved to draw (frame 181446: two-handed hold, correct size, barrel forward).
        if (!host) {
            const names = Object.keys(bones);
            const hit = names.find((n) => n === 'Wrist.R') || names.find((n) => /Wrist[._]?R$/i.test(n)) || names.find((n) => /hand[._]?r$/i.test(n));
            if (hit) host = bones[hit];
        }
        if (!host) { console.warn('held weapon: no host bone on this rig'); return; }
        if (wantName) {
            const hit = Object.keys(bones).find((n) => n === wantName) || Object.keys(bones).find((n) => n.indexOf(wantName) === 0);
            if (hit) host = bones[hit];
            else if (CHARACTER.mode === 'rigged') console.warn('weapon bone not found on this rig:', wantName);
        }
        this._weaponHost = host;
        this.heldWeapon = this.makeHeldWeapon(this.character, host);
        try { this._fixHeldWeapon(); } catch (e) { console.warn('held weapon fix failed', e && e.message); }
        // AND PUT IT IN THE WORLD LAYER'S RENDER LIST, by hand (see _submitTpRifle)
        try { this._submitTpRifle(this.viewMode === 'third'); } catch (e) { console.warn('tp submit failed', e && e.message); }
        try {
            const jp = new URLSearchParams(location.search).get('jtest');
            if (jp) {
                const pose = {};
                for (const part of jp.split(';')) {
                    const [nm, vals] = part.split(':');
                    if (nm && vals) pose[nm] = vals.split(',').map(Number);
                }
                const cnt = this.poseDrawnBones(pose);
                console.log('jtest wrote', cnt, 'bones');
            }
        } catch (e) { }
        try {
            const bones = {}; const index = (e) => { bones[e.name] = e; e.children.forEach(index); }; index(this.character);
            const chestKey = Object.keys(bones).find((n) => /Bip01_Spine2|Bip01_Spine1/.test(n));
            // the chest mount is built from the hand-mounted rifle instead: see mountTpRifle
            if (false && chestKey) this.chestWeapon = this.makeChestWeapon(this.character, bones[chestKey]);
            // REVERTED: the chest mount never rendered correctly on this rig - three
            // attempts, all of which passed the numeric checks and failed the eye. The
            // hand mount is the carry, low and all, until someone builds it properly.
        } catch (e) { }
    }

    // ------------------------------------------------- third-person rifle mount
    // The rifle for the body he sees is built from the hand-mounted clone, which
    // is the only copy in this project that is known to render at the right size,
    // and then hung in the body's own space at a chest carry: horizontal across
    // the front of the torso, muzzle forward and 14 degrees down, buttstock at the
    // right shoulder, 0.28 m forward of the spine so it clears the vest.
    mountTpRifle() {
        if (this.tpRifle || !this.character || !this.heldWeapon) return;
        const src = this.heldWeapon;
        const clone = src.clone();
        clone.name = 'TpRifle';
        // The rig's meshes are skinned, and a skinned mesh instance ignores its
        // node transform entirely - it follows the skeleton it was bound to. That
        // is why moving the clone did nothing visible on the body. Dropping the
        // skin binding makes it a static mesh that sits where the node says.
        let unskinned = 0;
        // A skinned mesh instance ignores its node transform and follows the skeleton,
        // so the chest mount draws on the hand no matter where its node sits. Clearing
        // `skinInstance` on the instance did not take - the render still reported one on
        // all 11 - so the instances are REBUILT instead: a fresh MeshInstance built from
        // the same mesh and material, bound to this node, with no skin at all.
        const unskin = (e) => {
            if (e.render) {
                const mis = e.render.meshInstances || [];
                if (mis.length) {
                    const fresh = [];
                    for (let i = 0; i < mis.length; i++) {
                        const mi = mis[i];
                        if (mi.skinInstance) { try { mi.skinInstance = null; } catch (err) { } }
                        if (mi.mesh && mi.material) {
                            const nm = new MeshInstance(mi.mesh, mi.material, e);
                            nm.castShadow = mi.castShadow;
                            nm.receiveShadow = mi.receiveShadow;
                            nm.visible = mi.visible;
                            fresh.push(nm);
                            unskinned++;
                        } else { fresh.push(mi); }
                    }
                    e.render.meshInstances = fresh;
                }
                e.render.enabled = true;
            }
            e.children.forEach(unskin);
        };
        unskin(clone);
        // a clone of the viewmodel copy carries that copy's disabled state, and its
        // mesh instances keep the layers they were added to. force both live here and
        // put them on the layers the body itself renders on.
        let bodyLayer = null;
        try {
            const rcs = this.character.findComponents('render');
            for (const rc of rcs) {
                const mi = rc.meshInstances && rc.meshInstances[0];
                if (mi && mi.visible && mi.mesh) { bodyLayer = mi.layer || null; break; }
            }
        } catch (e) { }
        const dump = [];
        const fix = (e) => {
            if (e.render) {
                const mis = e.render.meshInstances || [];
                dump.push({ n: e.name, en: e.render.enabled, m: mis.length,
                    vis: mis.map((x) => (x.visible ? 1 : 0)).join(''),
                    lay: mis.map((x) => (x.layer && x.layer.name) || '-').join('|'),
                    mat: mis.map((x) => (x.material && x.material.name) || '-').join('|') });
                e.render.enabled = true;
                for (const mi of mis) {
                    mi.visible = true;
                    if (bodyLayer) mi.layer = bodyLayer;
                }
            }
            e.enabled = true;
            e.children.forEach(fix);
        };
        try { fix(clone); } catch (e) { console.warn('tp fix failed', e && e.message); }
        console.log('TPDUMP ' + JSON.stringify(dump).slice(0, 1400));
        console.log('TPBODYLAYER ' + ((bodyLayer && bodyLayer.name) || 'none'));
        const ws = src.getWorldTransform().getScale();
        const pw = this.character.getWorldTransform().getScale();
        this.character.addChild(clone);
        // set the local scale so the WORLD scale matches the rifle that renders
        clone.setLocalScale(ws.x / (pw.x || 1), ws.y / (pw.y || 1), ws.z / (pw.z || 1));
        const ov = parseFloat(new URLSearchParams(location.search).get('tpscale') || '0');
        if (ov) clone.setLocalScale(ov / (pw.x || 1), ov / (pw.y || 1), ov / (pw.z || 1));
        this.tpRifle = clone;
        this.tpCarryEuler = this.tpCarryEuler || [90, -90, -14];
        // NOTE: the clone path is a dead end - it renders nothing at any scale (see
        // /workspace/pc-fps/NOTES-chest.md). It must not disable the hand-mounted
        // copy, which is the only rifle that actually draws on the body.
        console.log('tp rifle mounted, scale', ws.x.toFixed(3), ws.y.toFixed(3), ws.z.toFixed(3), 'unskinned', unskinned);
    }

    // THE THIRD-PERSON RIFLE WAS ON NO LAYER AT ALL - the same shape as the bots in v687.
    // A clone's mesh instances are new objects: they sit on the World layer object, report
    // visible, and the World layer's own render list does not contain them, so nothing is
    // ever submitted and the body has empty hands. The render component registers its own
    // instances when it enables, and these clones never enable. So it is done here, by hand.
    // THE CLONE'S MESH INSTANCES ARE SKINNED, so they follow the skeleton they were bound to and
    // draw at the viewmodel's own hand, not at the body's. Rebuilt fresh and unskinned, and scaled
    // so its WORLD size matches the viewmodel's - the wrist bone carries the rig's 99.8 scale, so a
    // local scale of 1 gave a 12.9 m rifle. Proved live on the served 756: scale 0.028 put it in
    // his hands at the right size, barrel forward, two-handed (frame 181446).
    _fixHeldWeapon() {
        const w = this.heldWeapon, vm = this.viewmodelEntity;
        if (!w || !vm) return 0;
        let n = 0;
        try {
            const probe = vm.findComponents('render')[0];
            const MI = probe && probe.meshInstances[0] && probe.meshInstances[0].constructor;
            if (MI) {
                const rebuild = (e) => {
                    const r = e.render;
                    if (r && r.meshInstances && r.meshInstances.length) {
                        const fresh = [];
                        for (const mi of r.meshInstances) {
                            if (mi.mesh && mi.material) {
                                const nm = new MI(mi.mesh, mi.material, e);
                                nm.castShadow = mi.castShadow; nm.receiveShadow = mi.receiveShadow;
                                nm.visible = true;
                                fresh.push(nm); n++;
                            } else { fresh.push(mi); }
                        }
                        r.meshInstances = fresh;
                        r.enabled = true;
                    }
                    e.children.forEach(rebuild);
                };
                rebuild(w);
            }
        } catch (e) { console.warn('held weapon unskin failed', e && e.message); }
        // THE SCALE WAS DIVIDED BY THE WRONG THING. It used the CHARACTER's world scale (1.0) while the
        // rifle hangs off a BONE whose world scale is 99.79, so a local scale of 0.0277 came out as a
        // 2.77 world scale - a rifle 113 m long. Measured on the served 759 by calling mountHeldWeapon
        // live: host scale 99.79, world 2.77, rifle 113.5 m. The divisor is the host bone.
        // AND THE SIZE IS MEASURED, NOT GUESSED: the rifle is set to 0.43 of the body's own height,
        // both read off the served page (body 1.80 m from the rig's bone span, rifle 41.0 model units).
        try { this._fitHeldWeapon(); } catch (e) { console.warn('held weapon fit failed', e && e.message); }
        window.DUST_DIAG = window.DUST_DIAG || {};
        window.DUST_DIAG.heldWeapon = { meshes: n, host: (this._weaponHost && this._weaponHost.name) || 'none' };
        console.log('held weapon prepared: ' + n + ' meshes, host ' + window.DUST_DIAG.heldWeapon.host);
        try { this._submitTpRifle(this.viewMode === 'third'); } catch (e) { }
        return n;
    }

    // the world-space size of an entity's meshes, as [x, y, z]
    _worldBoxOf(e) {
        const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
        const walk = (n) => {
            const r = n.render;
            if (r && r.meshInstances) {
                for (const mi of r.meshInstances) {
                    const a = (mi.mesh && mi.mesh.aabb) || mi.aabb;
                    if (!a) continue;
                    const t = (mi.node && mi.node.getWorldTransform()) || n.getWorldTransform();
                    const sc = t.getScale(), c = t.getTranslation();
                    const h = [a.halfExtents.x * Math.abs(sc.x), a.halfExtents.y * Math.abs(sc.y), a.halfExtents.z * Math.abs(sc.z)];
                    const p = [c.x, c.y, c.z];
                    for (let i = 0; i < 3; i++) { if (p[i] - h[i] < mn[i]) mn[i] = p[i] - h[i]; if (p[i] + h[i] > mx[i]) mx[i] = p[i] + h[i]; }
                }
            }
            n.children.forEach(walk);
        };
        walk(e);
        return [mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]];
    }

    _fitHeldWeapon() {
        const w = this.heldWeapon;
        if (!w || !w.parent) return 0;
        const hostS = w.parent.getWorldTransform().getScale().x || 1;
        w.setLocalScale(1 / hostS, 1 / hostS, 1 / hostS);
        try { this.app.root.syncHierarchy(); } catch (e) { }
        const box = this._worldBoxOf(w);
        const len = Math.max(box[0], box[1], box[2]) || 0.7;
        let h = 1.8;
        try {
            const pb = this.playerBones || {};
            let lo = 1e9, hi = -1e9;
            for (const k in pb) {
                const t = pb[k].getWorldTransform && pb[k].getWorldTransform();
                if (!t) continue;
                const p = t.getTranslation();
                if (p.y < lo) lo = p.y;
                if (p.y > hi) hi = p.y;
            }
            if (hi - lo > 0.5) h = hi - lo;
        } catch (e) { }
        const target = 0.43 * h;
        const world = target / len;
        const loc = world / hostS;
        w.setLocalScale(loc, loc, loc);
        window.DUST_DIAG = window.DUST_DIAG || {};
        window.DUST_DIAG.heldFit = { bodyH: +h.toFixed(2), modelLen: +len.toFixed(2), target: +target.toFixed(2), world: +world.toFixed(4), host: +hostS.toFixed(2) };
        console.log('held weapon fit: body ' + h.toFixed(2) + ' m, model ' + len.toFixed(2) + ', target ' + target.toFixed(2) + ' m, world scale ' + world.toFixed(4));
        return world;
    }

    // THE TWO-HANDED CARRY. _applyArmHold poses bones called Bip01_R_UpperArm, which do not exist on
    // the SWAT rig (its arms are UpperArm.L/R, LowerArm.L/R, Wrist.L/R), so it has never done anything
    // on the body he sees and the rifle hung one-handed. These angles were solved numerically on the
    // served page against the drawn rifle: the left wrist lands 0.091 m from the foregrip.
    _applySwatHold() {
        const pb = this.playerBones;
        if (!pb || !pb['UpperArm.L']) return false;
        if (!this._swatHold) this._swatHold = { ua: pb['UpperArm.L'], la: pb['LowerArm.L'] };
        if (this._swatHold.ua) this._swatHold.ua.setLocalEulerAngles(-86, -57, -54);
        if (this._swatHold.la) this._swatHold.la.setLocalEulerAngles(39, 63, 29);
        return true;
    }

    // THE FIRST-PERSON RIFLE KEEPS DRAWING IN THIRD PERSON. Hiding its entities does nothing: gun.mjs
    // registers its mesh instances on the World layer by hand, so a disabled entity's instances keep
    // being submitted. Measured on the served 756 in third person: vmGroup, vmCamera and wp.vm all
    // disabled, and the gun still filled the lower right of the frame. Touch the instances.
    _hideFpGun(on) {
        const targets = [];
        try { if (this.wp && this.wp.modelEntity) targets.push(this.wp.modelEntity); } catch (e) { }
        try { if (this.viewmodelEntity) targets.push(this.viewmodelEntity); } catch (e) { }
        let n = 0;
        const walk = (e) => {
            const r = e.render;
            if (r && r.meshInstances) for (const mi of r.meshInstances) { mi.visible = !on; n++; }
            e.children.forEach(walk);
        };
        for (const t of targets) { try { walk(t); } catch (e) { } }
        console.log('fp gun hidden ' + on + ': ' + n + ' meshes');
        return n;
    }

    _submitTpRifle(on) {
        const w = this.heldWeapon;
        if (!w) return 0;
        let world = null;
        try { world = this.app.scene.layers.getLayerByName('World') || this.app.scene.layers.getLayerById(LAYERID_WORLD); } catch (e) { }
        if (!world) return 0;
        const mis = [];
        const walk = (e) => {
            const r = e.render;
            if (r && r.meshInstances && r.meshInstances.length) {
                try { r.layers = [world]; } catch (err) { }
                for (const mi of r.meshInstances) { mi.layer = world; mis.push(mi); }
            }
            e.children.forEach(walk);
        };
        try { walk(w); } catch (e) { }
        if (on) {
            const missing = mis.filter((mi) => world.meshInstances.indexOf(mi) < 0);
            if (missing.length) world.addMeshInstances(missing, false);
        } else {
            const there = mis.filter((mi) => world.meshInstances.indexOf(mi) >= 0);
            if (there.length && world.removeMeshInstances) { try { world.removeMeshInstances(there); } catch (e) { } }
        }
        // a hand-registered mesh instance no longer follows its entity's enabled flag, so the
        // visible flag is kept in step with the view by hand
        for (const mi of mis) mi.visible = !!on;
        window.DUST_DIAG = window.DUST_DIAG || {};
        window.DUST_DIAG.tpRifle = { meshes: mis.length, submitted: mis.filter((mi) => world.meshInstances.indexOf(mi) >= 0).length, worldTotal: world.meshInstances.length, on: !!on };
        console.log('tp rifle submit ' + !!on + ': ' + mis.length + ' meshes, in World ' + window.DUST_DIAG.tpRifle.submitted + ', world total ' + world.meshInstances.length);
        return mis.length;
    }

    _tpCarryQuat() {
        const e = this.tpCarryEuler || [90, -90, -14];
        const q = new Quat();
        q.setFromEulerAngles(e[0], e[1], e[2]);
        return q;
    }

    // body-space placement, re-read every frame: no bone maths touches the rifle
    _updateTpRifle() {
        const w = this.tpRifle;
        if (!w || !this.character) return;
        const body = this.character;
        const B = body.getPosition();
        // body.forward comes back as a zero vector on this rig, which is why the
        // rifle had no forward offset at all and sat inside the vest: build the
        // facing from the body's own rotation instead
        // this rig is Z-up: local -Y is the body's forward (measured: localY maps
        // to world +Y-up, localNegY to world forward, localZ to world up)
        const q0 = body.getRotation();
        const f = new Vec3(0, -1, 0);
        q0.transformVector(f, f);
        const up = new Vec3(0, 1, 0);
        const right = new Vec3();
        right.cross(f, up).normalize();
        const FWD = 0.28, RIGHT = -0.10, UP = 1.26;
        // THE MOUNT TRAVELS WITH THE BODY, NOT WITH THE WORLD. UP was added to the body's
        // world Y, so a body lying prone still carried its rifle 1.26 m in the air above
        // it - the same "rifle standing straight up out of a body on the floor" that the
        // bot corpses had to hide their weapon to avoid. The chest offset now goes along
        // the body's own up axis and shrinks as he goes down, so in prone the rifle lies
        // beside his chest on the ground with the barrel along his forward.
        const upBody = new Vec3(0, 1, 0);
        q0.transformVector(upBody, upBody);
        const downB = Math.min(1, (this.mv ? (this.mv.proneBlend || 0) : 0)
            + 0.55 * (this.mv ? (this.mv.crouchBlend || 0) : 0));
        const chestUp = UP * (1 - 0.78 * downB);
        const tx = B.x + f.x * FWD + right.x * RIGHT + upBody.x * chestUp;
        const ty = B.y + upBody.y * chestUp;
        const tz = B.z + f.z * FWD + right.z * RIGHT + upBody.z * chestUp;
        const q = body.getRotation();
        const inv = new Quat(q.x, q.y, q.z, q.w).invert();
        const d = new Vec3(tx - B.x, ty - B.y, tz - B.z);
        const local = new Vec3();
        inv.transformVector(d, local);
        // the body carries its own scale, so a metre in body space is not a metre
        const bw = body.getWorldTransform().getScale();
        w.setLocalPosition(local.x / (bw.x || 1), local.y / (bw.y || 1), local.z / (bw.z || 1));
        w.setLocalRotation(this._tpCarryQuat());
    }

    // The rifle carried ACROSS THE CHEST, parented to the spine rather than the hand.
    // The hand bone is where the hand is: with the arm hanging at his side, no mount
    // offset on the hand can put a rifle across his chest, because the mount controls
    // orientation and the hand controls position. Parenting to the spine fixes the
    // position on the body, which is the part that has to be right at the distance he
    // sees another player, and the arms are then posed roughly toward it.
    // The rifle carried across the chest, as a normal scene node under the body root.
    // It is NOT parented to a bone: bones on this rig carry their own scale and roll,
    // and a clone inside one renders at a fraction of its size and vanishes inside the
    // torso - which is exactly what the first two attempts did while the numbers said
    // the mount was correct. The chest bone's world transform is read every frame and
    // the rifle is placed in the body's own space from it, so no bone maths touches it.
    makeChestWeapon(bodyEntity, chestBone) {
        if (!chestBone || !this.viewmodelEntity || !bodyEntity) return null;
        const clone = this.viewmodelEntity.clone();
        clone.name = 'ChestWeapon';
        clone.setLocalScale(1, 1, 1);
        // The material-name filter below used to disable every render in the clone,
        // because none of the rig's materials is called "weapon" - which is why the
        // chest mount never appeared in any of the three earlier attempts. The
        // clone is the viewmodel rig and nothing else, so all of it renders.
        const fix = (e) => {
            if (e.render) { e.render.layers = [0]; e.render.enabled = true; }
            e.children.forEach(fix);
        };
        fix(clone);
        bodyEntity.addChild(clone);
        // the clone comes in at the rig's own 0.025 scale and renders as a speck:
        // take the scale the hand-mounted rifle actually renders at
        try {
            const ws = this.heldWeapon ? this.heldWeapon.getWorldTransform().getScale() : null;
            if (ws) clone.setLocalScale(ws.x, ws.y, ws.z);
        } catch (e) {}
        clone.chestBone = chestBone;
        clone.bodyRoot = bodyEntity;
        // the rig's barrel runs along its own +Y; this lays it along the body's forward
        const d1 = new Quat(); d1.setFromEulerAngles(90, 0, 0);
        const d2 = new Quat(); d2.setFromEulerAngles(0, 0, -14);
        const d3 = new Quat(); d3.setFromEulerAngles(0, -90, 0);
        d1.mul(d2); d1.mul(d3);
        clone.carryQ = d1;
        return clone;
    }

    // One transform per frame per body: read where the chest bone is, put the rifle a
    // little in front of it, and copy the body's rotation with the carry offset.
    _updateChestWeapon(w, bodyEntity) {
        if (!w || !w.chestBone) return;
        const bone = w.chestBone;
        const bp = bone.getPosition();
        const bf = bodyEntity.forward;
        const body = bodyEntity.getRotation();
        const parentInv = new Quat(body.x, body.y, body.z, body.w).invert();
        const world = new Quat(body.x, body.y, body.z, body.w);
        world.mul(w.carryQ);
        const local = new Quat();
        local.mul2(parentInv, world);
        w.setLocalRotation(local);
        // world target in front of the chest, converted into the body's own space
        const tx = bp.x + bf.x * 0.30, ty = bp.y + 0.02, tz = bp.z + bf.z * 0.30;
        const op = bodyEntity.getPosition();
        const delta = new Vec3(tx - op.x, ty - op.y, tz - op.z);
        const out = new Vec3();
        parentInv.transformVector(delta, out);
        const sc = bodyEntity.getLocalScale();
        w.setLocalPosition(out.x / (sc.x || 1), out.y / (sc.y || 1), out.z / (sc.z || 1));
    }

    // The same rifle, mounted the same way, on any body: the player and every bot.
    // It used to exist only on the player, so the bots walked around holding
    // nothing at all while their arms were posed around a rifle that was not there.
    // The body he sees is skinned to a SECOND skeleton with j_* bone names
    // (j_shoulder_ri_080, j_elbow_ri_082, j_wrist_ri_086, and the left equivalents).
    // Those bones are not in charBones - they only exist inside each skinned mesh's
    // skinInstance - so writing the ValveBiped chain moves the rifle but not the arm.
    // This finds them by name across every skin on the body and writes them all.
    poseDrawnBones(pose) {
        if (!this.character || !pose) return 0;
        let n = 0;
        const want = Object.keys(pose);
        const seen = new Set();
        this.character.findComponents('render').forEach((rc) => {
            for (const mi of rc.meshInstances) {
                const si = mi.skinInstance;
                if (!si || !si.bones) continue;
                for (const bn of si.bones) {
                    if (!bn || !bn.name || !want.includes(bn.name) || seen.has(bn)) continue;
                    seen.add(bn);
                    const v = pose[bn.name];
                    bn.setLocalEulerAngles(v[0], v[1], v[2]);
                    n++;
                }
            }
        });
        return n;
    }

    makeHeldWeapon(bodyEntity, bone) {
        if (!bone || !this.viewmodelEntity || !bodyEntity) return null;
        const clone = this.viewmodelEntity.clone();
        clone.name = 'HeldWeapon';
        clone.setLocalPosition(0, 0, 0);
        clone.setLocalScale(1, 1, 1);
        const fix = (e) => {
            if (e.render) {
                e.render.layers = [0];
                // THE CLONE CAME IN WITH EVERY RENDER OFF. The rig's materials are not called
                // "weapon", so this filter disabled all of them and the hand-mounted rifle drew
                // nothing at all. The clone is the viewmodel rig and nothing else, so all of it renders.
                e.render.enabled = true;
            }
            e.children.forEach(fix);
        };
        fix(clone);
        // ?wmount=1 hangs the rifle off the DRAWN right hand's weapon tag
        // (tag_weapon_right_0117 under j_wrist_ri_086) instead of the ValveBiped
        // attachment, because the drawn body is a second skeleton
        let host = bone;
        try {
            if (new URLSearchParams(location.search).get('wmount') === '1') {
                let tag = null;
                const findTag = (e) => { if (!tag && e.name === 'tag_weapon_right_0117') tag = e; e.children.forEach(findTag); };
                findTag(bodyEntity);
                if (tag) host = tag;
            }
        } catch (e) { }
        host.addChild(clone);
        const Quat = clone.getRotation().constructor;
        const Vec3 = clone.getPosition().constructor;
        // muzzle up and across the chest: this is the carry the reference footage
        // shows, a one-handed hold at the hip with the barrel rising past the
        // shoulder, not the old muzzle-down hang that read as walking with a rifle
        const desired = new Quat();
        desired.setFromEulerAngles(90, 0, 0);
        const swing = new Quat();
        swing.setFromEulerAngles(0, 0, -14);
        desired.mul(swing);
        const body = bodyEntity.getRotation();
        const world = new Quat(body.x, body.y, body.z, body.w);
        world.mul(desired);
        const chain = [];
        let e = host;
        while (e) { chain.push(e); e = e.parent; }
        const total = new Quat();
        total.set(0, 0, 0, 1);
        for (let i = chain.length - 1; i >= 0; i--) total.mul(chain[i].getRotation());
        const local = new Quat(total.x, total.y, total.z, total.w).invert();
        local.mul(world);
        clone.setLocalRotation(local);
        // slide the rig so the grip point lands in the palm. ZERO on a rig whose own prop bone
        // already sits in the palm - there is no lever arm to compensate for.
        const g0 = CHARACTER.gripOffset[CHARACTER.mode] || [0, 0, 0];
        const grip = new Vec3(g0[0], g0[1], g0[2]);
        const off = new Vec3();
        local.transformVector(grip, off);
        clone.setLocalPosition(-off.x, -off.y, -off.z);
        return clone;
    }

    // ------------------------------------------------------- viewmodel fit
    // Measure the loaded weapon in the viewmodel camera's own space, scale it to
    // a rifle's length and set it low and to the right, the way a first-person
    // weapon sits. Numbers come from the model, never from a guess.
    fitViewmodel(entity) {
        const apply = () => {
            if (!this.vmGroup || !this.vmCamera) return false;
            const inv = this.vmCamera.getWorldTransform().clone().invert();
            const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
            const p = new Vec3();
            const walk = (n) => {
                if (n.render && n.render.enabled) {
                    for (const mi of n.render.meshInstances) {
                        // FIT ON THE RIFLE ALONE. The arms are part of the same prefab
                        // and are now drawn, and an arm reaches much further than a
                        // rifle: measuring them with it shrank the whole viewmodel and
                        // pushed the gun to the bottom of the screen.
                        if (!/weapon/i.test((mi.material && mi.material.name) || '')) continue;
                        const a = mi.aabb;
                        if (!a || !a.center || !a.halfExtents) continue;
                        for (let k = 0; k < 8; k++) {
                            p.set(a.center.x + ((k & 1) ? a.halfExtents.x : -a.halfExtents.x),
                                  a.center.y + ((k & 2) ? a.halfExtents.y : -a.halfExtents.y),
                                  a.center.z + ((k & 4) ? a.halfExtents.z : -a.halfExtents.z));
                            inv.transformPoint(p, p);
                            mn[0] = Math.min(mn[0], p.x); mx[0] = Math.max(mx[0], p.x);
                            mn[1] = Math.min(mn[1], p.y); mx[1] = Math.max(mx[1], p.y);
                            mn[2] = Math.min(mn[2], p.z); mx[2] = Math.max(mx[2], p.z);
                        }
                    }
                }
                n.children.forEach(walk);
            };
            walk(entity);
            if (mn[0] > 1e8) return false;
            const longest = Math.max(mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]);
            if (!(longest > 0.001)) return false;
            // anchor the fit on the barrel, not the box centre: the magazine
            // hangs a long way below the receiver and drags a centre fit down.
            // muzzle sits 0.62 m ahead, the top of the receiver just under the
            // crosshair, the receiver body right of centre.
            const depth = mx[2] - mn[2];
            const sc = (depth > longest * 0.7 ? 0.62 / depth : 0.60 / longest);
            const pz = -0.62 - sc * mn[2];
            const py = -0.06 - sc * mx[1];
            const px = 0.10 - sc * ((mn[0] + mx[0]) / 2);
            this.vmGroup.setLocalScale(sc, sc, sc);
            this.vmGroup.setLocalPosition(px, py, pz);
            this.viewmodelFit = { scale: sc, size: [mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]] };
            this.aimViewmodel(entity);
            return true;
        };
        // mesh instances only carry a world AABB once a frame has rendered
        let tries = 0;
        const tick = () => { if (apply() || ++tries > 40) return; setTimeout(tick, 100); };
        setTimeout(tick, 120);
    }

    // -------------------------------------------------- viewmodel aim solve
    // THE FRAME HE ACTUALLY SEES. The box fit above only sets a size and a rough
    // position; on the live build that left the rifle low and to the right with the
    // barrel climbing 14.5 degrees out of level, so the muzzle pointed up and away
    // instead of receding toward the middle of the screen. This puts the barrel on a
    // measured direction and the muzzle on a measured point, in the viewmodel camera's
    // own space, and it measures after every write because this build's frame
    // conventions are not the textbook ones.
    aimViewmodel(entity) {
        if (!this.vmCamera || !this.vmGroup) return;
        const group = this.vmGroup;
        const Quat = group.getRotation().constructor;
        const Vec3 = group.getPosition().constructor;
        const camSpace = (e) => {
            const inv = this.vmCamera.getWorldTransform().clone().invert();
            const t = e.getWorldTransform().getTranslation();
            const v = new Vec3(t.x, t.y, t.z);
            inv.transformPoint(v, v);
            return v;
        };
        const tags = {};
        const find = (n) => { if (/^tag_/.test(n.name)) tags[n.name] = n; n.children.forEach(find); };
        find(group);
        const muzzleE = tags['tag_flash_0153'];
        if (!muzzleE) return;
        // the rifle's body centre in camera space, from its own meshes
        const box = () => {
            const inv = this.vmCamera.getWorldTransform().clone().invert();
            const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
            const walk = (n) => {
                if (n.render && n.render.enabled) {
                    for (const mi of n.render.meshInstances) {
                        if (!/weapon/i.test((mi.material && mi.material.name) || '')) continue;
                        const a = mi.aabb; if (!a) continue;
                        for (let k = 0; k < 8; k++) {
                            const v = new Vec3(a.center.x + ((k & 1) ? a.halfExtents.x : -a.halfExtents.x),
                                               a.center.y + ((k & 2) ? a.halfExtents.y : -a.halfExtents.y),
                                               a.center.z + ((k & 4) ? a.halfExtents.z : -a.halfExtents.z));
                            inv.transformPoint(v, v);
                            mn[0] = Math.min(mn[0], v.x); mx[0] = Math.max(mx[0], v.x);
                            mn[1] = Math.min(mn[1], v.y); mx[1] = Math.max(mx[1], v.y);
                            mn[2] = Math.min(mn[2], v.z); mx[2] = Math.max(mx[2], v.z);
                        }
                    }
                }
                n.children.forEach(walk);
            };
            walk(group);
            return { mn, mx };
        };
        // the parent's world rotation, composed up the chain
        const chainQ = () => {
            const chain = []; let e = group.parent; while (e) { chain.push(e); e = e.parent; }
            const q = new Quat(); q.set(0, 0, 0, 1);
            for (let i = chain.length - 1; i >= 0; i--) q.mul(chain[i].getRotation());
            return q;
        };
        // target: barrel a couple of degrees down, muzzle just right of and just below
        // the centre of the screen, which is where a Call of Duty viewmodel points
        const targetAxis = new Vec3(0.005, 0.25, -1); targetAxis.normalize();
        const targetMuzzle = new Vec3(0.19, -0.13, -0.80);

        for (let pass = 0; pass < 3; pass++) {
            const b = box();
            const c = new Vec3((b.mn[0] + b.mx[0]) / 2, (b.mn[1] + b.mx[1]) / 2, (b.mn[2] + b.mx[2]) / 2);
            const m = camSpace(muzzleE);
            const axis = new Vec3(m.x - c.x, m.y - c.y, m.z - c.z); axis.normalize();
            const dot = Math.max(-1, Math.min(1, axis.dot(targetAxis)));
            if (dot > 0.9995) break;
            const cx = axis.y * targetAxis.z - axis.z * targetAxis.y;
            const cy = axis.z * targetAxis.x - axis.x * targetAxis.z;
            const cz = axis.x * targetAxis.y - axis.y * targetAxis.x;
            const cl = Math.hypot(cx, cy, cz);
            if (cl < 1e-6) break;
            const q = new Quat();
            q.setFromAxisAngle(new Vec3(cx / cl, cy / cl, cz / cl), Math.acos(dot) * 180 / Math.PI);
            const P = chainQ();
            const invP = new Quat(P.x, P.y, P.z, P.w).invert();
            const lc = new Quat(); lc.mul2(invP, q); lc.mul2(lc, P);
            const cur = group.getLocalRotation();
            const nw = new Quat(); nw.mul2(lc, cur);
            group.setLocalRotation(nw);
            this.app.render();
        }
        // then put the muzzle on the target point
        const m2 = camSpace(muzzleE);
        const gp = group.getLocalPosition();
        group.setLocalPosition(gp.x + (targetMuzzle.x - m2.x), gp.y + (targetMuzzle.y - m2.y), gp.z + (targetMuzzle.z - m2.z));
        this.app.render();
        // record what it actually measures, so a still can print it
        const b2 = box();
        const c2 = new Vec3((b2.mn[0] + b2.mx[0]) / 2, (b2.mn[1] + b2.mx[1]) / 2, (b2.mn[2] + b2.mx[2]) / 2);
        const m3 = camSpace(muzzleE);
        const a3 = new Vec3(m3.x - c2.x, m3.y - c2.y, m3.z - c2.z); a3.normalize();
        const sight = tags['tag_sight_on_0199'], mag = tags['tag_mag_attach_0166'];
        let upY = null;
        if (sight && mag) {
            const s3 = camSpace(sight), g3 = camSpace(mag);
            const u = new Vec3(s3.x - g3.x, s3.y - g3.y, s3.z - g3.z); u.normalize();
            upY = +u.y.toFixed(3);
        }
        // stash what the solve produced, and the grip point, so the reload cant can be
        // applied as an ADDITIVE rotation about the grip without re-solving the frame
        const gloveE = null;
        let glove = null;
        const findGlove = (n) => { if (!glove && n.render && (n.render.meshInstances || []).length && /crowfoot_glove/i.test(((n.render.meshInstances[0].material || {}).name) || '')) glove = n; n.children.forEach(findGlove); };
        findGlove(group);
        const gripC = glove ? camSpace(glove) : new Vec3(0.17, -0.2, -0.55);
        const bq = group.getLocalRotation();
        const bp = group.getLocalPosition();
        this._vmBase = { q: [bq.x, bq.y, bq.z, bq.w], p: [bp.x, bp.y, bp.z], grip: [gripC.x, gripC.y, gripC.z], barrel: [a3.x, a3.y, a3.z] };

        this.viewmodelAim = {
            barrel: [+a3.x.toFixed(3), +a3.y.toFixed(3), +a3.z.toFixed(3)],
            pitchDeg: +(Math.asin(a3.y) * 180 / Math.PI).toFixed(1),
            muzzle: [+m3.x.toFixed(3), +m3.y.toFixed(3), +m3.z.toFixed(3)],
            upY: upY
        };
    }

    // ------------------------------------------------------- reload cant
    // PHASE 1 OF THE RELOAD. The reference clips show the weapon tipping clockwise as
    // the player sees it, the muzzle dropping and the mag well rolling toward the
    // camera, with the right hand staying on the pistol grip - so the weapon pivots IN
    // the hand rather than the whole viewmodel swinging. The magnitude is a band, 10 to
    // 20 degrees, read by hand off a reference whose weapon could not be segmented from
    // its background; it is tuned against the render, not quoted as a measurement.
    //
    // WHY IT PIVOTS ABOUT THE GRIP: the weapon and both arms are skinned to ONE 349-bone
    // skeleton, so there are no weapon-only bones to turn. Rotating the viewmodel group
    // is the only lever, and doing it about the grip point keeps the hands roughly where
    // they are instead of throwing the arms across the screen.
    startReloadCant() { this._cantOn = true; }
    endReloadCant() { this._cantOn = false; }
    // THE WEAPON LEADS, THE HANDS FOLLOW IT. He said it reads as a static weapon with hands
    // drifting on their own, and he was right: the viewmodel group was pinned to _vmBase and
    // only the cant and the reload clip ever moved it, while the arms were driven separately.
    // The weapon now carries the bob, the sway, the landing dip and the recoil kick, and the
    // arms are IK'd to a grip that actually moves, which is what makes them read as one thing.
    _vmMotion(dt) {
        // MEASURED BEFORE TOUCHING IT. The old numbers here were: vertical 16 mm, lateral
        // 10 mm, fore-aft 8 mm, roll 0.9 degrees, pitch 0.6 degrees, at a fixed 1.05 s cycle
        // whatever the speed - and NOTHING AT ALL while standing still, because every term was
        // gated on sp > 0.05. That is the "frozen, like stone" he is describing: at a standstill
        // the weapon was literally a static object, and at a walk the motion was under a degree.
        // Call of Duty's viewmodel is roughly twice this at a walk and three times at a sprint,
        // it never stops moving, and its cadence follows the step rate rather than a timer.
        const out = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, bob: 0 };
        const mv = this.mv;
        if (!mv || !(dt > 0)) return out;
        const speed = mv.speed || 0;
        const sp = Math.min(1, Math.max(0, speed / 6.5));
        const grounded = mv.onGround !== false;
        const crouch = (mv.stanceLevel || 0) > 0;
        const sprinting = sp > 0.86;
        const now = performance.now();
        const t = now / 1000;
        // 1. IDLE BREATHING. Never zero, in any state: a few millimetres of rise with a
        // matching fraction of a degree of roll on a slow sine, which is the difference
        // between a weapon and a screenshot of a weapon.
        const breath = 1 - Math.min(1, sp * 2.2);
        out.y += Math.sin(t * 1.45) * 0.0042 * breath;
        out.x += Math.sin(t * 0.72 + 1.1) * 0.0026 * breath;
        out.rz += Math.sin(t * 1.45 + 0.6) * 0.45 * breath;
        out.rx += Math.sin(t * 1.45 + 1.9) * 0.22 * breath;
        // 2. WALK AND RUN BOB. The cadence comes from the step rate, not a fixed period: a
        // stride is about 0.75 m of ground, so a walk cycles slower than a sprint and the feet
        // of the body and the weapon agree. One bump per cycle vertically, one swing laterally,
        // which is the figure-of-eight.
        if (grounded && sp > 0.04) {
            const stride = crouch ? 0.95 : 1.55 + 1.5 * sp;      // metres per full cycle
            this._vmPhase = (this._vmPhase || 0) + (Math.PI * 2) * (speed * dt) / stride;
            const ph = this._vmPhase;
            const s1 = Math.sin(ph), c1 = Math.cos(ph);
            const amp = sp * (sprinting ? 1.25 : 1);              // a sprint throws the weapon about more
            out.y += (1 - Math.cos(2 * ph)) * 0.5 * 0.030 * amp;  // two rises per cycle, as a real gait has
            out.x += s1 * 0.020 * amp;
            out.z += c1 * 0.012 * amp;
            out.rz += s1 * 1.9 * amp;
            out.rx += Math.abs(s1) * 1.4 * amp;
            out.ry += s1 * 1.1 * amp;
            out.bob = Math.abs(s1) * 0.030 * amp;
        }
        // 3. THE SPRINT POSE: low, angled across the body, muzzle down. This is most of what
        // makes a sprint read as a sprint from the inside.
        if (sprinting && grounded && !crouch) {
            const k = Math.min(1, (sp - 0.86) / 0.14);
            out.y -= 0.055 * k;
            out.z += 0.030 * k;
            out.ry += 9.0 * k;
            out.rz -= 7.0 * k;
            out.rx += 3.5 * k;
        }
        // 4. STRAFE AND TURN LAG: the weapon trails the camera. The old clamp was 2 degrees and
        // 18 mm, which is under the threshold of noticing; it is 4.5 degrees and 30 mm now, and
        // the turn term is smoothed so it settles over about a tenth of a second instead of
        // snapping to the new camera angle in one frame.
        const yaw = mv.yaw || 0, pitch = mv.pitch || 0;
        const dy = yaw - (this._vmYaw == null ? yaw : this._vmYaw);
        const dp = pitch - (this._vmPitch == null ? pitch : this._vmPitch);
        this._vmYaw = yaw; this._vmPitch = pitch;
        const lag = Math.min(1, dt / 0.10);
        this._vmSwayY = (this._vmSwayY || 0) + (-dy * 26 - (this._vmSwayY || 0)) * lag;
        this._vmSwayX = (this._vmSwayX || 0) + (dp * 20 - (this._vmSwayX || 0)) * lag;
        out.ry += Math.max(-4.5, Math.min(4.5, this._vmSwayY));
        out.rx += Math.max(-4.5, Math.min(4.5, this._vmSwayX));
        out.x += Math.max(-0.030, Math.min(0.030, this._vmSwayY * -0.006));
        // strafe: the weapon swings against the direction he is sliding
        const strafe = mv.strafe || 0;
        out.x += Math.max(-1, Math.min(1, strafe)) * -0.014;
        out.rz += Math.max(-1, Math.min(1, strafe)) * 1.2;
        // 5. LANDING DIP AND TAKEOFF RISE
        if (grounded && this._vmWasAir) this._vmLandAt = now;
        if (!grounded && !this._vmWasAir) this._vmJumpAt = now;
        this._vmWasAir = !grounded;
        if (this._vmLandAt && now - this._vmLandAt < 240) {
            const k = 1 - (now - this._vmLandAt) / 240;
            out.y -= 0.075 * k * k;
            out.rx -= 3.4 * k;
            out.rz += 1.6 * k;
        }
        if (!grounded) {
            const since = this._vmJumpAt ? (now - this._vmJumpAt) : 999;
            if (since < 180) { const k = 1 - since / 180; out.y += 0.030 * k; out.rx += 1.8 * k; }
        }
        // 6. RECOIL, unchanged in shape: the weapon kicks back with the shot
        const kick = mv.kick || 0;
        const dk = kick - (this._vmKick == null ? kick : this._vmKick);
        this._vmKick = kick;
        if (dk > 0.001) this._vmKickAt = now;
        if (this._vmKickAt && now - this._vmKickAt < 120) {
            const k = 1 - (now - this._vmKickAt) / 120;
            out.z += 0.045 * k;
            out.rx -= 1.8 * k;
        }
        this._vmOut = out;
        return out;
    }

    updateViewmodelCant(dt) {
        if (!this.vmGroup || !this._vmBase) return;
        const Quat = this.vmGroup.getRotation().constructor;
        const Vec3 = this.vmGroup.getPosition().constructor;
        const target = this._cantOn ? 1 : 0;
        const rate = dt > 0 ? dt / 0.18 : 1;
        this._cantT = this._cantT == null ? 0 : this._cantT;
        this._cantT += (target - this._cantT) * Math.min(1, rate * 4);
        const t = this._cantT;
        const b = this._vmBase;
        const baseQ = new Quat(b.q[0], b.q[1], b.q[2], b.q[3]);
        const baseP = new Vec3(b.p[0], b.p[1], b.p[2]);
        // the weapon's own motion rides on the base pose, so every existing cant and clip
        // path composes on top of it exactly as before
        const M = this._vmMotion(dt);
        baseP.x += M.x; baseP.y += M.y; baseP.z += M.z;
        if (M.rx || M.ry || M.rz) {
            const mq = new Quat();
            mq.setFromEulerAngles(M.rx, M.ry, M.rz);
            baseQ.mul2(baseQ, mq);
        }
        this._vmTravel = M;
        if (t < 0.001) {
            this.vmGroup.setLocalRotation(baseQ);
            this.vmGroup.setLocalPosition(baseP);
            return;
        }
        // roll about the barrel (clockwise as he sees it) plus a little muzzle drop
        const bar = new Vec3(b.barrel[0], b.barrel[1], b.barrel[2]); bar.normalize();
        const rollQ = new Quat(); rollQ.setFromAxisAngle(bar, -16 * t);
        const pitchQ = new Quat(); pitchQ.setFromAxisAngle(new Vec3(1, 0, 0), 6 * t);
        const cant = new Quat(); cant.mul2(rollQ, pitchQ);
        // into the group's parent frame, the conversion that measured correctly here
        const chain = []; let e = this.vmGroup.parent; while (e) { chain.push(e); e = e.parent; }
        const P = new Quat(); P.set(0, 0, 0, 1);
        for (let i = chain.length - 1; i >= 0; i--) P.mul(chain[i].getRotation());
        const invP = new Quat(P.x, P.y, P.z, P.w).invert();
        const lc = new Quat(); lc.mul2(invP, cant); lc.mul2(lc, P);
        const out = new Quat(); out.mul2(lc, baseQ);
        // pivot about the grip: rotate the group's own position around the grip point
        const grip = new Vec3(b.grip[0], b.grip[1], b.grip[2]);
        const off = new Vec3(baseP.x - grip.x, baseP.y - grip.y, baseP.z - grip.z);
        const off2 = new Vec3();
        cant.transformVector(off, off2);
        this.vmGroup.setLocalPosition(grip.x + off2.x, grip.y + off2.y, grip.z + off2.z);
        this.vmGroup.setLocalRotation(out);
    }

    // ----------------------------------------------------- reload magazine
    // The Victor rig ships the magazine as its own mesh (material
    // weapon_vm_sm_victor_mag), so the reload can drop it out of the well and
    // bring a fresh one back up instead of only dipping the rifle.
    // --------------------------------------------------- the reload hand
    // The left arm is driven by precomputed key poses (reload-anim.mjs). The poses
    // are solved once, at setup, by a coordinate search that converges to 1 cm at
    // the hand on this rig; the per-frame path only slerps between them.
    // Which skin instance is driven is decided by viewmodel-ik.mjs, never by name:
    // this tree carries TWO sets of 349 identically named bones and the second set
    // is the disabled duplicate. Measured: set B's wrist moves 0.000 m under our writes.
    setupReloadArm() {
        if (this._reloadArm || !this.viewmodelEntity) return;
        const skin = pickViewmodelSkin(this.app, 5);
        if (!skin) return;
        const arm = armBones(skin.bones);
        if (!arm) return;
        this._reloadArm = arm;
        // THE POSES ARE NOT BUILT HERE. Measured: at this point in setup the rig is
        // not yet parented under the scaled viewmodel group, so world positions read
        // in a different space (wrist read (0.30, -4.46, -11.76) instead of
        // (-17.87, 3.95, -6.59)) and every solved pose is garbage. They are built on
        // the first frame the rig is live instead - see updateReloadHand().
        this._reloadPoses = null;
        this._reloadDur = 3.5;                 // his instruction: slow enough to read
        if (this.wp) this.wp.reloadT = this._reloadDur;
    }

    buildReloadPosesNow(force) {
        if (this._reloadPoses || !this._reloadArm) return;
        // WAIT FOR THE RIG TO BE PLACED. Measured twice: building on the first frame
        // after the viewmodel is created reads the bones in a local space (wrist at
        // (0.30, -4.46, -11.73) instead of (-17.87, 3.95, -6.59)), so every pose is
        // solved against a target 17 m away and still reports "converged". The aim
        // solve lands within the first second; build after it.
        const arm = this._reloadArm;
        const w0 = arm.wrist.getPosition();
        // STABILITY CHECK, not a frame count and not a coordinate guess. Before the rig
        // is placed the bones pass through several spaces: a local one (wrist x ~ 0.3),
        // a half-applied one (x ~ -17.7 but y/z wrong), then the real one. Measured:
        // building during the half-applied frame solved against a target at
        // (-17.7, -1.8, -17.4) and still reported "converged". So build only once the
        // wrist has not moved for five frames.
        const lw = this._reloadLastWrist;
        const moved = lw ? Math.hypot(w0.x - lw[0], w0.y - lw[1], w0.z - lw[2]) : Infinity;
        this._reloadLastWrist = [w0.x, w0.y, w0.z];
        this._reloadStill = moved < 1e-4 ? (this._reloadStill || 0) + 1 : 0;
        // FORCED BUILDS SKIP THE STABILITY WAIT. The wait exists because the rig passes through
        // several spaces while it is being placed, but during a reload the rig is already placed
        // and the wrist is read in the space the poses will be used in - waiting there just means
        // solving again in the wrong one. Measured: the poses built at setup solved against a
        // target at (-17.70, -1.96, -17.76) while the wrist during the reload sat at
        // (-17.86, 3.92, -6.60), five metres apart, and the glove moved 0.006 m per reload.
        if (!force && this._reloadStill < 5) return;
        // THE TARGET IS AN OFFSET FROM THE WRIST, NOT A LOOKUP OF THE MAG NODE.
        // Two attempts to read the magazine's world position here produced points in a
        // different space than the bones report (the rig is nested under a scaled group
        // and its node positions do not always refresh), so the solve ran against a
        // target 17 m away and still "converged". The mag's offset from the left wrist
        // was measured once on v289: 0.343 m toward the player, 0.131 m up. Adding that
        // to whatever the wrist reports is self-consistent in any space.
        const MAG_OFF = { x: -0.016, y: 0.131, z: 0.343 };
        this._reloadRest = restPose(arm);
        const magW = [w0.x + MAG_OFF.x, w0.y + MAG_OFF.y, w0.z + MAG_OFF.z];
        // the hand follows the mag DOWN and slightly toward the player; authored, since
        // the mag's own drop vector cannot be carried into world space reliably here
        const built = buildReloadPoses(arm, this._reloadRest, magW, [0, -0.30, 0.10]);
        // A POSE THAT MISSES THE HAND BY METRES IS NOT A POSE. Measured on the live 754: the
        // solved poses reported dist 4.6-5.0 m against a target at (-17.70, -1.96, -17.76) while
        // the wrist actually sat at (-17.86, 3.92, -6.60) - the wrist had been read in the
        // half-applied space the comments above warn about, the solver "converged" anyway, and
        // the reload moved the glove 0.006 m. So the result is checked, not trusted: if the
        // solved hand is more than half a metre off the target, throw the poses away and wait
        // for a frame in the right space instead of installing garbage.
        let worst = 0;
        try { for (const k of Object.keys(built.report || {})) worst = Math.max(worst, Math.abs(built.report[k].dist || 0)); } catch (e) { worst = 0; }
        if (!(worst < 0.5)) {
            this._reloadPoses = null;
            this._reloadStill = 0;
            this._reloadLastWrist = null;
            try { console.log('RELOAD POSES REJECTED, worst dist ' + worst.toFixed(3)); } catch (e) { }
            return;
        }
        this._reloadPoses = built.poses;
        this._reloadReport = built.report;
        this._reloadBuildWrist = [w0.x, w0.y, w0.z];
        this._reloadMagWorld = magW.map((v) => +v.toFixed(3));
        try { console.log('RELOAD POSES ' + JSON.stringify({ mag: this._reloadMagWorld, report: this._reloadReport })); } catch (e) { }
    }

    reloadArmToRest() {
        const a = this._reloadArm;
        if (!a || !this._reloadRest) return;
        a.shoulder.setLocalRotation(this._reloadRest.shoulder);
        a.elbow.setLocalRotation(this._reloadRest.elbow);
    }

    updateReloadHand() {
        if (!this._reloadArm) return;
        if (!this._reloadPoses) this.buildReloadPosesNow();
        if (!this._reloadPoses) return;
        const wp = this.wp;
        const rel = !!(wp && wp.reloading);
        // REBUILD IN THE SPACE THE RELOAD IS ACTUALLY IN. A pose set solved before the rig was
        // placed is worthless once it is, and the wrist moves metres when it happens - so if the
        // wrist is no longer where the poses were solved, throw them away and solve again here,
        // where the numbers are the ones the arm will be posed in.
        // ONE ATTEMPT PER RELOAD, NEVER ONE PER FRAME. The solve is a coordinate search and it is
        // not cheap; running it every frame while the result is being rejected is what made the
        // page stop answering. One try when a reload starts, and if it is rejected the arm simply
        // stays at rest for that reload.
        if (rel && !this._reloadTried) {
            this._reloadTried = true;
            const wNow = this._reloadArm.wrist.getPosition();
            const bw = this._reloadBuildWrist;
            const moved = bw ? Math.hypot(wNow.x - bw[0], wNow.y - bw[1], wNow.z - bw[2]) : Infinity;
            if (!this._reloadPoses || !(moved < 0.25)) {
                this._reloadPoses = null;
                this.buildReloadPosesNow(true);
            }
        } else if (!rel) {
            this._reloadTried = false;
        }
        // ?reloadpose=0.42 freezes the arm at one point of the sequence for a still
        if (this._reloadFreeze == null) {
            try {
                const v = new URLSearchParams(location.search).get('reloadpose');
                this._reloadFreeze = v == null ? null : Math.max(0, Math.min(1, parseFloat(v)));
            } catch (e) { this._reloadFreeze = null; }
        }
        if (this._reloadFreeze != null) {
            const Qf = this._reloadArm.shoulder.getRotation().constructor;
            const pf = poseAt(this._reloadPoses, this._reloadFreeze, Qf);
            if (pf && pf.clip) { this.reloadArmToRest(); this._reloadOut = false; return; }
            this._reloadArm.shoulder.setRotation(pf.shoulder);
            this._reloadArm.elbow.setRotation(pf.elbow);
            this._reloadOut = false;
            return;
        }
        if (rel) {
            const dur = (wp.reloadT || this._reloadDur || 1.5) * 1000;
            const u = Math.min(1, Math.max(0, (performance.now() - (wp.reloadStart || 0)) / dur));
            const Q = this._reloadArm.shoulder.getRotation().constructor;
            const p = poseAt(this._reloadPoses, u, Q);
            // THE CLIP OWNS THE WEAPON, NOT THE ARM. When it drives, the arm is left at
            // rest and rides the group transform - no procedural pose is applied at all.
            if (p && p.clip) this.reloadArmToRest();
            else { this._reloadArm.shoulder.setRotation(p.shoulder); this._reloadArm.elbow.setRotation(p.elbow); }
            // THE CANT IS DRIVEN BY THE RELOAD EVENT, NOT BY A DEMO CLOCK. An audit of
            // v289 found startReloadCant/endReloadCant had zero call sites: a real
            // reload moved the glove, the mag and the weapon 0.000 m and only the ammo
            // changed. So the cant flag is set from the phase the reload is actually in:
            // on at the settle beat, off at the seat beat.
            this._cantOn = (u >= 0.10 && u < 0.83);
            this._reloadOut = true;
        } else if (this._reloadOut) {
            this._cantOn = false;
            this._reloadArm.shoulder.setLocalRotation(this._reloadRest.shoulder);
            this._reloadArm.elbow.setLocalRotation(this._reloadRest.elbow);
            this._reloadOut = false;
        }
    }

    // ------------------------------------------------------- the shared arm set
    // HE SAW TWO DIFFERENT PEOPLE: the arms that ship inside the weapon asset are a
    // different design from his character's, and a pistol would bring a third. The
    // weapon asset carries BOTH arm sets on the same 349-joint skin - the milsim arms
    // (viewmodel_arms_otter_3_3, 8,372 verts) with their crowfoot glove, and a base
    // male arm mesh (base_male_arm_skintone_01, 681 verts) - so the hand can be changed
    // without touching the animation, because the animation drives bones and every
    // candidate mesh is skinned to the same bones.
    applySharedArms() {
        const root = this.viewmodelEntity;
        if (!root) return null;
        // THE GLOVE STAYS. Hiding it as well left the weapon held by a bare forearm
        // with no hand on it - measured in a still. What carries the wrong design is the
        // milsim ARM; the glove is the hand, so the arm is swapped and the hand is kept.
        const wanted = ['viewmodel_arms_otter_3_3'];
        const keep = ['base_male_arm_skintone_01', 'vm_crowfoot_glove_1_1'];
        const seen = { hidden: [], shown: [], missing: [] };
        const walk = (e) => {
            if (e.render && e.render.meshInstances) {
                for (const mi of e.render.meshInstances) {
                    const nm = (mi.material && mi.material.name) || '';
                    if (wanted.indexOf(nm) >= 0) { e.enabled = false; seen.hidden.push(nm); }
                    else if (keep.indexOf(nm) >= 0) { e.enabled = true; seen.shown.push(nm); }
                }
            }
            for (const c of e.children) walk(c);
        };
        walk(root);
        for (const k of keep) if (seen.shown.indexOf(k) < 0) seen.missing.push(k);
        console.log('shared arms ' + JSON.stringify(seen));
        return seen;
    }

    setupMagazine() {
        if (this._magMesh || !this.viewmodelEntity) return;
        let mag = null, bullets = null, body = null;
        const walk = (n) => {
            if (n.render && n.render.meshInstances && n.render.meshInstances.length) {
                for (const mi of n.render.meshInstances) {
                    const nm = (mi.material && mi.material.name) || '';
                    if (!mag && /victor_mag$/i.test(nm)) mag = n;
                    if (!bullets && /victor_bullet$/i.test(nm)) bullets = n;
                    if (!body && /victor_body$/i.test(nm)) body = mi;
                }
            }
            n.children.forEach(walk);
        };
        walk(this.viewmodelEntity);
        if (!mag || !mag.render || !mag.render.meshInstances.length) return;
        const mi = mag.render.meshInstances[0];
        this._magMesh = mag;
        this._magBullets = bullets;
        this._magBase = mag.getLocalPosition().clone();
        // "out of the well" is measured, not assumed: the direction from the
        // receiver's centre to the magazine's, in world space, then carried into
        // the magazine parent's own space so the offset holds at any scale
        const magC = (mi.aabb && mi.aabb.center) ? mi.aabb.center : null;
        const bodyC = (body && body.aabb && body.aabb.center) ? body.aabb.center : null;
        const dir = new Vec3();
        if (magC && bodyC) dir.set(magC.x - bodyC.x, magC.y - bodyC.y, magC.z - bodyC.z);
        if (dir.lengthSq() < 1e-9) dir.set(0, -1, 0);
        dir.normalize();
        const he = (mi.aabb && mi.aabb.halfExtents) ? Math.max(mi.aabb.halfExtents.x, mi.aabb.halfExtents.y, mi.aabb.halfExtents.z) : 0.1;
        const dist = Math.max(0.20, he * 2.6);
        const inv = mag.parent.getWorldTransform().clone().invert();
        const drop = new Vec3();
        inv.transformVector(dir.mulScalar(dist), drop);
        this._magDrop = drop;
        this._magT = 0;
    }

    // ------------------------------------------------- contact shadows
    // The engine's own shadow map never allocates in this build: ShadowMap.create
    // throws in create2dMap because shadowTypeInfo.get() misses for every type,
    // including the default, so the sun's shadow pass is dead. Until that is
    // fixed upstream, a dark sprite pinned to the ground under each body is the
    // depth cue the white yard needs.
    _contactTex() {
        if (this._contactTexture) return this._contactTexture;
        // A 2D canvas loses its alpha on this device, which is the same reason the
        // FX sheets drew as boxes: the contact patch was a hard-edged square with a
        // gradient painted inside it that never reached the shader. This is a real
        // PNG instead, 256 alpha steps, reaching zero at 72% of the half-width, so
        // the outer 14% of the quad is fully transparent on every side.
        const tex = new Texture(this.app.graphicsDevice, {
            width: 256, height: 256, format: PIXELFORMAT_RGBA8, mipmaps: false,
            addressU: 1, addressV: 1, name: 'contact'
        });
        const img = new Image();
        img.onload = () => { try { tex.setSource(img); tex.upload(); } catch (e) {} };
        img.src = SHADOW_B64;
        this._contactTexture = tex;
        return tex;
    }

    _contactDisc() {
        if (this._contactMesh) return this._contactMesh;
        // A 20-sided disc with NO texture. The shadow used to carry a sprite in the
        // opacity slot, and a material with useLighting false and black diffuse and
        // emissive draws nothing at all once a texture is bound to it. The falloff
        // is built out of concentric discs instead: no canvas, no alpha channel, no
        // texture, nothing that can go transparent.
        const SIDES = 20;
        const pos = [0, 0, 0], nrm = [0, 1, 0], idx = [];
        for (let i = 0; i <= SIDES; i++) {
            const a = (i / SIDES) * Math.PI * 2;
            pos.push(Math.cos(a) * 0.5, 0, Math.sin(a) * 0.5);
            nrm.push(0, 1, 0);
        }
        for (let i = 1; i <= SIDES; i++) idx.push(0, i, i + 1);
        this._contactMesh = createMesh(this.app.graphicsDevice, pos, { indices: idx, normals: nrm });
        return this._contactMesh;
    }

    _contactQuad() {
        if (this._contactMesh) return this._contactMesh;
        this._contactMesh = createMesh(this.app.graphicsDevice,
            [-0.5, 0, -0.5, 0.5, 0, -0.5, 0.5, 0, 0.5, -0.5, 0, 0.5],
            { uvs: [0, 1, 1, 1, 1, 0, 0, 0], indices: [0, 1, 2, 0, 2, 3],
              normals: [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0] });
        return this._contactMesh;
    }

    _makeContact(size, sharedMat) {
        const mat = sharedMat || new StandardMaterial();
        if (!sharedMat) {
            mat.useLighting = false;
            mat.diffuse = new Color(0, 0, 0);
            mat.emissive = new Color(0, 0, 0);
            mat.opacityMap = this._contactTex();
            mat.blendType = BLEND_NORMAL;
            mat.depthWrite = false;
            mat.cull = CULLFACE_NONE;
            mat.opacity = 0.75;
            mat.update();
        }
        const e = new Entity('ContactShadow');
        // One flat quad with a smooth ramp in the opacity slot. The stacked discs
        // that replaced it for one build drew eight concentric rings - a target
        // painted on the snow - so the falloff is back in a texture, 256x256, with
        // a linear ramp that steps by no more than three levels per pixel and a
        // dither so the quantisation cannot line up into rings.
        e.addComponent('render', { meshInstances: [new MeshInstance(this._contactQuad(), mat)], castShadows: false, receiveShadows: false });
        e.setLocalScale(size, 1, size);
        this.world.addChild(e);
        return { e, mat };
    }

    // THE GROUND UNDER A POINT, IN ONE PLACE. Three systems need it - the bots' placement, the prone
    // sink and the contact shadows - and each had its own guess before this existed: the bots used
    // the PLAYER's height, the prone sink used a constant, and the shadows used Math.max(groundY, p.y)
    // which is what lifted them with him when he climbed.
    // IS THE LINE BETWEEN TWO POINTS CUT BY SOLID GEOMETRY? One answer for every caller, so a
    // check cannot quietly do nothing on a map without a voxel grid. Voxel first when the map has
    // one (it is the exact geometry), otherwise the arena boxes, which is what the bullets and the
    // player's own collision already use. Says so once when it runs in fallback mode.
    lineBlocked(eye, dir, len, skip) {
        try {
            if (this.wp && this.wp.voxel && this.wp.voxel.raycast) {
                const s = this.wp.voxel.raycast(eye, dir, len);
                return s > 0 && s < len - 0.5;
            }
            if (!this._losFallbackLogged) {
                this._losFallbackLogged = true;
                console.log('line of sight: no voxel world on this arena, testing the arena boxes instead');
            }
            const boxes = this._surf || [];
            for (let i = 0; i < boxes.length; i++) {
                const h = this._rayBox(eye, dir, boxes[i]);
                if (h > 0 && h < len - 0.5) return true;
            }
            return false;
        } catch (e) { return false; }
    }

    // ray against one axis-aligned box, slab method. Returns the entry distance or -1.
    _rayBox(o, d, b) {
        let tmin = -Infinity, tmax = Infinity;
        const ax = [['x'], ['y'], ['z']];
        for (let i = 0; i < 3; i++) {
            const k = ax[i][0];
            const oi = o[k], di = d[k];
            if (Math.abs(di) < 1e-8) { if (oi < b.min[k] || oi > b.max[k]) return -1; continue; }
            let t1 = (b.min[k] - oi) / di, t2 = (b.max[k] - oi) / di;
            if (t1 > t2) { const tt = t1; t1 = t2; t2 = tt; }
            if (t1 > tmin) tmin = t1;
            if (t2 < tmax) tmax = t2;
            if (tmin > tmax) return -1;
        }
        return tmin >= 0 ? tmin : (tmax >= 0 ? 0.01 : -1);
    }

    groundHeightAt(x, z, fromY) {
        const from = (fromY != null) ? fromY : ((this.groundY != null) ? this.groundY : 0);
        try {
            if (this.voxel && this.voxel.floorAt) {
                const f = this.voxel.floorAt(x, from + 2.5, z, 8);
                if (f != null && isFinite(f)) return f;
            }
        } catch (e) { }
        // THE BLOCKOUT ARENAS HAVE NO VOXEL GRID, and this used to fall straight through to
        // this.groundY - one flat plane for the whole arena. On a flat arena nobody noticed. In
        // the Pit, whose surface steps from 0 on the rim to -9 on the floor, it put every
        // character on an invisible plane at rim height: "الشخصيات طايره". The boxes the arena
        // is built from are the ground here, so take the highest top that is at or below the
        // feet rather than a per-arena constant.
        const list = this._surf || [];
        let best = null;
        for (let i = 0; i < list.length; i++) {
            const b = list[i];
            if (x < b.min.x || x > b.max.x || z < b.min.z || z > b.max.z) continue;
            const top = b.max.y;
            if (top > from + 1.2) continue;          // a wall above the head is not the ground
            if (best === null || top > best) best = top;
        }
        if (best !== null) return best;
        return (this.groundY != null) ? this.groundY : from;
    }

    setupContactShadows() {
        if (this._contact) return;
        this._contact = { bots: [], player: this._makeContact(1.7) };
    }

    updateContactShadows() {
        if (!this._contact) return;
        const cam = this.camera || (this.wp && this.wp.entity);
        const camPos = cam ? cam.getPosition() : null;
        const place = (slot, ent, size) => {
            if (!ent) { slot.e.enabled = false; return; }
            const p = ent.getPosition();
            // 0.10 clear of the collision floor, not 0.02: the snow mesh sits a
            // little above the floor, so the old offset buried every shadow in it
            // THE SHADOW WAS GLUED TO THE BODY. Math.max(groundY, p.y) takes the HIGHER of the map
            // floor and the body's own height, so the moment he climbed the shadow climbed with him
            // and hung beside him instead of lying on the deck under him. It is placed on the ground
            // under his feet now, at whatever height that ground is.
            const y = this.groundHeightAt(p.x, p.z, p.y) + 0.10;
            slot.e.setPosition(p.x, y, p.z);
            slot.e.setLocalScale(size, 1, size);
            let a = 0.75;
            if (camPos) {
                const d = Math.hypot(camPos.x - p.x, camPos.z - p.z);
                a = 0.75 * Math.max(0.15, Math.min(1, 1 - d / 45));
            }
            slot.mat.opacity = a;
            slot.e.enabled = true;
        };
        // the prop quads are built the moment the map lands, before the voxel
        // floor is known, so their height is corrected here every frame
        if (this._propShadows && this._propShadows.length) {
            const py = (this.groundY || 0) + 0.08;
            for (let i = 0; i < this._propShadows.length; i++) {
                const sp = this._propShadows[i];
                const q = sp.e.getPosition();
                sp.e.setPosition(q.x, py, q.z);
            }
        }
        place(this._contact.player, this.player, 1.7);
        const bots = this._bots || [];
        for (let i = 0; i < bots.length; i++) {
            const b = bots[i];
            if (!this._contact.bots[i]) this._contact.bots[i] = this._makeContact(1.15);
            const holder = b && b.holder;
            const alive = holder && holder.enabled && !(b.target && b.target.dead) && !b.dying;
            if (!alive) { this._contact.bots[i].e.enabled = false; continue; }
            place(this._contact.bots[i], holder, 1.15);
        }
    }



    updateMagazine(dt) {
        if (!this._magMesh || !this.wp) return;
        const setK = (k, visible) => {
            const p = this._magBase, d = this._magDrop;
            this._magMesh.setLocalPosition(p.x + d.x * k, p.y + d.y * k, p.z + d.z * k);
            this._magMesh.enabled = visible;
            if (this._magBullets) this._magBullets.enabled = visible;
        };
        if (!this.wp.reloading) {
            if (this._magT) { setK(0, true); this._magT = 0; }
            return;
        }
        this._magT = 1;
        const rt = Math.min(1, Math.max(0, (performance.now() - (this.wp.reloadStart || 0)) / ((this.wp.reloadT || 1.5) * 1000)));
        // 0.10-0.36 out, gone 0.36-0.50, 0.50-0.84 back up and seated, then hold
        let k;
        if (rt < 0.10) k = 0;
        else if (rt < 0.36) k = (rt - 0.10) / 0.26;
        else if (rt < 0.50) k = 1;
        else if (rt < 0.84) k = 1 - (rt - 0.50) / 0.34;
        else k = 0;
        const ease = k * k * (3 - 2 * k);
        setK(ease, !(rt >= 0.35 && rt < 0.51));
    }

    // ----------------------------------------------------------------- sky
    // A gradient sky is the largest area of the screen and costs no assets: a
    // sphere parented to the camera, radius under the far clip, lit by nothing.
    buildSky(camera) {
        // SUNSET, PAINTED IN TWO DIMENSIONS. A one-pixel-wide gradient cannot carry a
        // sun, so the sky gets width as well: the vertical ramp is the sunset itself and
        // the horizontal position of the glow is the sun's azimuth, so the bright patch
        // in the sky and the light on the geometry come from the same place.
        const SW = 512, SH = 256;
        const c = document.createElement('canvas');
        c.width = SW; c.height = SH;
        const g = c.getContext('2d');
        const grad = g.createLinearGradient(0, 0, 0, SH);
        grad.addColorStop(0.00, 'rgb(20,26,46)');       // zenith: deep indigo
        grad.addColorStop(0.26, 'rgb(44,42,66)');
        grad.addColorStop(0.44, 'rgb(104,64,78)');
        grad.addColorStop(0.52, 'rgb(196,104,52)');     // the warm band at the horizon
        grad.addColorStop(0.56, 'rgb(232,164,96)');
        grad.addColorStop(0.62, 'rgb(122,84,56)');
        grad.addColorStop(1.00, 'rgb(34,28,24)');       // below the horizon, dusty ground
        g.fillStyle = grad;
        g.fillRect(0, 0, SW, SH);
        const su = (((SUNSET.az % 360) + 360) % 360) / 360 * SW;
        const sv = SH * 0.5 - (SUNSET.elev / 90) * SH * 0.5;
        const glow = g.createRadialGradient(su, sv, 0, su, sv, SW * 0.20);
        glow.addColorStop(0.00, 'rgba(255,222,170,0.95)');
        glow.addColorStop(0.10, 'rgba(255,178,96,0.62)');
        glow.addColorStop(0.35, 'rgba(240,132,62,0.22)');
        glow.addColorStop(1.00, 'rgba(240,132,62,0)');
        g.fillStyle = glow;
        g.fillRect(0, 0, SW, SH);
        g.beginPath();
        g.arc(su, sv, SH * 0.026, 0, Math.PI * 2);
        g.fillStyle = 'rgba(255,244,214,1)';
        g.fill();

        const tex = new Texture(this.app.graphicsDevice, {
            width: SW, height: SH, format: PIXELFORMAT_RGBA8,
            mipmaps: false, minFilter: FILTER_LINEAR, magFilter: FILTER_LINEAR,
            addressU: ADDRESS_REPEAT, addressV: ADDRESS_REPEAT, name: 'skyGradient'
        });
        tex.setSource(c);

        const mat = new StandardMaterial();
        mat.useLighting = false;
        mat.diffuseMap = tex;
        mat.cull = CULLFACE_FRONT;
        mat.depthWrite = false;
        // the sphere sits 400 m out, past the fog end: without this the fog
        // flattens the whole gradient back into one horizon colour
        mat.useFog = false;
        mat.update();

        const sky = new Entity('Sky');
        sky.addComponent('render', { type: 'sphere', material: mat, castShadows: false });
        sky.setLocalScale(800, 800, 800);
        camera.addChild(sky);
        // the gradient is the stand-in until the HDRI sky and its environment
        // atlas finish loading; then it stands down
        this.gradientSky = sky;
    }

    // ------------------------------------------------------- sky + env atlas
    // An HDR skybox on its own only paints the background: the prefiltered
    // environment atlas is what gives metal something to reflect, which is why
    // the weapon's metalness-1 materials resolved to black without it.
    // loadSkyPack IS GONE. It applied the morning picture whenever it felt like it - after
    // the character and the viewmodel were in, plus 500 ms - over whatever set had been
    // chosen, and it carried ?sky=hdr with it. applySkySet is the only writer now, and the
    // set is chosen once, in the constructor, before the lights are built.
    // Put a sky set on the scene: the panorama and its atlas, the sun's direction and colour,
    // the fog and the ambient. One function, so a set can never be half applied.
    applySkySet(set) {
        if (!set) return;
        this.skySet = set;
        // THE GATE WAITS FOR THE SKY. The black sky in his third screenshot is the skybox arriving
        // after he is already inside the world: the sky is set from a promise and nothing waited on
        // it. This flag is the wait. It goes true on success AND on failure, so a broken sky file
        // costs a picture, never a gate that never lifts.
        this._skyApplied = false;
        try {
            const sun = this.sun;
            if (sun && sun.light) {
                sun.light.color = new Color(set.sun[0], set.sun[1], set.sun[2]);
                sun.light.intensity = set.sunI;
                sun.setEulerAngles(-set.elev, set.az, 0);
            }
        } catch (e) { }
        try {
            this.app.scene.fog.type = 'linear';
            this.app.scene.fog.color = new Color(set.fog[0], set.fog[1], set.fog[2]);
            this.app.scene.fog.start = 22;
            this.app.scene.fog.end = 150;
            this.app.scene.ambientLight = new Color(set.ambient[0], set.ambient[1], set.ambient[2]);
        } catch (e) { }
        return applyPhotoSky(this.app, set.url, set.light || null).then(() => {
            this._skyApplied = true;
            if (this.gradientSky) this.gradientSky.enabled = false;
            if (this.sunDisc) this.sunDisc.enabled = false;
            console.log('sky set applied', set.name);
        }).catch((e) => { this._skyApplied = true; console.warn('sky set failed', set.name, e && e.message); });
    }

    // ------------------------------------------------------------- lights
    buildLights() {
        const sun = new Entity('Sun');
        // THE KEY LIGHT IS A SETTING SUN: warm, low, and the only strong light in the
        // scene. Elevation 13 degrees rakes the geometry instead of washing it.
        // THE SHADOW PASS HAS TO FIT IN A PHONE FRAME. Measured with the old settings
        // (1024 map, 45 m distance, every world mesh casting) a single render took
        // 1,142 ms on a machine that was healthy when the number was taken, against 5-6 ms
        // with shadows off. A low sun still reads at a 512 map over 25 m, and past that
        // distance the fog has taken over anyway.
        sun.addComponent('light', { type: 'directional', color: new Color(1.0, 0.78, 0.60), intensity: 1.95,
            castShadows: true, shadowResolution: 1024, shadowDistance: 70, numCascades: 1, normalOffsetBias: 0.10, shadowIntensity: 1.0 });
        const sky0 = this.skySet || (this.skySet = pickSky());
        try { sun.light.color = new Color(sky0.sun[0], sky0.sun[1], sky0.sun[2]); sun.light.intensity = sky0.sunI; } catch (e) { }
        sun.setEulerAngles(-sky0.elev, sky0.az, 0);
        this.world.addChild(sun);
        this.sun = sun;
        // A SUN YOU CAN SEE, WHERE THE LIGHT ACTUALLY COMES FROM. The painted sky has a disc
        // in it, but the equirect's own azimuth mapping does not line up with the key light,
        // so the disc can end up somewhere he is not looking. This is a real billboard sitting
        // on the light's own direction: the sun he sees and the sun that lights the ground are
        // the same sun, from every angle.
        try {
            const cv = document.createElement('canvas');
            cv.width = cv.height = 256;
            const g2 = cv.getContext('2d');
            const rg = g2.createRadialGradient(128, 128, 0, 128, 128, 128);
            rg.addColorStop(0.00, 'rgba(255,255,250,1)');
            rg.addColorStop(0.34, 'rgba(255,250,232,1)');
            rg.addColorStop(0.40, 'rgba(255,226,168,0.92)');
            rg.addColorStop(0.55, 'rgba(255,186,104,0.34)');
            rg.addColorStop(1.00, 'rgba(255,150,70,0)');
            g2.fillStyle = rg;
            g2.fillRect(0, 0, 256, 256);
            const tex = new Texture(this.app.graphicsDevice, {
                width: 256, height: 256, format: PIXELFORMAT_RGBA8, mipmaps: true,
                minFilter: FILTER_LINEAR_MIPMAP_LINEAR, magFilter: FILTER_LINEAR, name: 'sunDisc'
            });
            tex.setSource(cv);
            const m = new StandardMaterial();
            m.emissive = new Color(1, 1, 1);
            m.emissiveMap = tex;
            m.opacityMap = tex;
            m.opacityMapChannel = 'a';
            m.useLighting = false;
            m.blendType = BLEND_ADDITIVE;   // a sun, not a white sticker
            m.depthWrite = false;
            m.cull = CULLFACE_NONE;         // shows from both sides
            m.update();
            const disc = new Entity('SunDisc');
            disc.addComponent('render', { type: 'plane', material: m, castShadows: false, receiveShadows: false });
            disc.setLocalScale(90, 90, 1);
            // the camera does not exist yet when the lights are built, so the disc lives in
            // the world and is placed on the camera each frame instead
            this.app.root.addChild(disc);
            this.sunDisc = disc;
        } catch (e) { console.warn('sun disc skipped', e && e.message); }

        // The fill is the sky, not a second sun: cool and weak, from the opposite side,
        // so the shadowed faces go blue-violet instead of black.
        const fill = new Entity('Fill');
        fill.addComponent('light', { type: 'directional', color: new Color(0.30, 0.38, 0.64), intensity: 0.42, castShadows: false });
        fill.setEulerAngles(-32, SUNSET.az + 180, 0);
        this.world.addChild(fill);

        // NEITHER THE AMBIENT NOR THE FOG IS SET HERE. The chosen set owns both and
        // applySkySet is the only writer. This function used to paint a fixed orange haze
        // (0.74, 0.52, 0.30) over whichever set had been picked, which is the yellow ground
        // he reported: a sunset haze under a morning sky.
    }

    // ------------------------------------------------------------- blockout
    buildBlockout() {
        // the fallback world: mark the map ready too, or the title card never lifts
        this.mapReady = true;
        const world = this.world;
        // the variant decides the size and the clutter; variant 0 is the original arena exactly
        const V = this.mapVariant || 0;
        // THE PIT IS BUILT TO THE MAP OWNER'S SPEC, not to the blockout's clutter rules, so it
        // takes its own path and returns before any of the generic ground, crates or walls.
        if (V === 5) { this.buildPitArena(); return; }
        // THE PORT IS BUILT TO THE MAP OWNER'S SPEC TOO, and takes its own path for the
        // same reason: the blockout's clutter rules would fill his 6 m lanes with crates.
        if (V === 7) { this.buildPortArena(); return; }
        if (V) this.arenaSize = [0, 60, 72, 84, 96, 84, 88][V] || this.arenaSize;
        let _seed = V * 7919 + 13;
        const rnd = () => { _seed = (_seed * 16807) % 2147483647; return _seed / 2147483647; };
        const tex = this.concreteTexture();
        const groundMat = this.mat(new Color(0.60, 0.61, 0.62), { map: tex, tile: this.arenaSize / 2.2, metalness: 0.05, gloss: 0.2 });
        this._groundMat = groundMat;
        const ground = new Entity('Ground');
        // THE GROUND CAN TAKE A SHADOW. The sun has cast shadows on already, but the
        // ground was created with receiveShadows false and every structure with
        // castShadows false, so the shadow map had nothing to write to and nothing to
        // read from - the map had no shadows at all. Behind ?shadows=1 while it is
        // measured on a phone; the quality setting is where it ends up.
        const shadowsOn = !/[?&]shadows=0/.test(location.search);
        ground.addComponent('render', { type: 'box', material: groundMat, castShadows: false, receiveShadows: shadowsOn });
        this._shadowsOn = shadowsOn;
        this.setShadows(shadowsOn);
        ground.setPosition(0, -0.5, 0);
        ground.setLocalScale(this.arenaSize, 1, this.arenaSize);
        world.addChild(ground);
        this.solids.push({ min: new Vec3(-this.arenaSize / 2, -1, -this.arenaSize / 2), max: new Vec3(this.arenaSize / 2, 0, this.arenaSize / 2) });
        if (!this._surf) this._surf = [];
        this._surf.push(this.solids[this.solids.length - 1]);

        // THE PALETTE IS PER ARENA. Dunes is open desert, and dark navy concrete standing in sand
        // reads as placeholder geometry from another game. Only the surface changes here - every
        // wall, ridge, bunker and crate stays exactly where it was, with the same size and the
        // same cover. The other six arenas keep the colours they were designed with.
        const desert = V === 6;
        const wallMat = this.mat(desert ? new Color(0.72, 0.62, 0.47) : new Color(0.42, 0.45, 0.48), { metalness: 0.1, gloss: 0.25 });
        const accentMat = this.mat(new Color(0.72, 0.38, 0.12), { metalness: 0.2, gloss: 0.4 });
        const h = this.arenaSize / 2;
        const wallH = 5;
        this.box(world, 'WallN', [0, wallH / 2, -h], [this.arenaSize, wallH, 1.2], wallMat);
        this.box(world, 'WallS', [0, wallH / 2, h], [this.arenaSize, wallH, 1.2], wallMat);
        this.box(world, 'WallE', [h, wallH / 2, 0], [1.2, wallH, this.arenaSize], wallMat);
        this.box(world, 'WallW', [-h, wallH / 2, 0], [1.2, wallH, this.arenaSize], wallMat);

        const crateMat = this.mat(desert ? new Color(0.55, 0.47, 0.35) : new Color(0.30, 0.33, 0.30), { metalness: 0.05, gloss: 0.3 });
        let crates = [
            [-9, 0.9, -12, 1.8], [-9, 2.7, -12, 1.8],
            [11, 0.9, -14, 1.8], [11, 0.9, -10.5, 1.8],
            [-16, 1.0, 4, 2.0], [16, 1.0, 2, 2.0],
            [-7, 1.1, -19, 2.2], [-10.5, 1.1, -19, 2.2],
            [6, 1.1, 8, 2.2], [-7, 1.1, 9, 2.2],
            [20, 1.1, -4, 2.2], [-20, 1.1, -2, 2.2]
        ];
        // SIX ARENAS, SIX DIFFERENT PLACES TO FIGHT. Each variant is a shape, not a recolour:
        //   0 the original arena     1 OPEN - wide, few crates, low walls with gaps
        //   2 TIGHT - dense crates and interior walls, maze-like
        //   3 RAISED - a central platform with ramps, open around it
        //   4 LONG - long low walls making corridors and sight lines
        //   5 PIT - a sunken centre with a wall ring around it
        if (V) {
            crates = [];
            const half = this.arenaSize / 2 - 6;
            const count = V === 1 ? 8 : (V === 2 ? 44 : (V === 3 ? 12 : (V === 4 ? 16 : (V === 6 ? 9 : 22))));
            for (let i = 0; i < count; i++) {
                const x = (rnd() * 2 - 1) * half, z = (rnd() * 2 - 1) * half;
                if (Math.abs(x) < 4 && Math.abs(z) < 10) continue;       // keep the spawn lane clear
                if (V === 3 && Math.hypot(x, z) < 9) continue;           // the raised centre stays clear
                if (V === 5 && Math.hypot(x, z) < 12) continue;          // the pit stays clear
                if (V === 6 && Math.abs(x) < 6) continue;                 // the dune ridge lane stays clear
                const s = 1.4 + rnd() * 1.4;
                crates.push([x, s / 2, z, s]);
                if (V === 2 && rnd() > 0.5) crates.push([x, s * 1.5, z, s * 0.85]);
            }
        }
        // ---- the structure that makes each variant its own place
        const conMat = this.mat(desert ? new Color(0.63, 0.54, 0.41) : new Color(0.34, 0.37, 0.40), { metalness: 0.15, gloss: 0.3 });
        if (V === 1) {
            // OPEN: the side walls are gone, leaving wide gaps to run through
            this.box(world, 'GapN1', [-this.arenaSize * 0.28, 1.1, -h], [this.arenaSize * 0.44, 2.2, 1.0], conMat);
            this.box(world, 'GapN2', [this.arenaSize * 0.28, 1.1, -h], [this.arenaSize * 0.44, 2.2, 1.0], conMat);
            this.box(world, 'GapS1', [-this.arenaSize * 0.28, 1.1, h], [this.arenaSize * 0.44, 2.2, 1.0], conMat);
            this.box(world, 'GapS2', [this.arenaSize * 0.28, 1.1, h], [this.arenaSize * 0.44, 2.2, 1.0], conMat);
        } else if (V === 2) {
            // TIGHT: interior walls with offset doorways, so it reads as a maze from the spawn
            for (let i = 0; i < 6; i++) {
                const zz = -h + (i + 1) * (this.arenaSize / 7);
                const side = i % 2 ? 1 : -1;
                this.box(world, 'Maze' + i, [side * this.arenaSize * 0.18, 1.6, zz], [this.arenaSize * 0.55, 3.2, 0.9], conMat);
            }
        } else if (V === 3) {
            // RAISED: a platform in the middle with two ramps, cover underneath
            this.box(world, 'Platform', [0, 1.25, 0], [14, 2.5, 14], conMat);
            // THE PLATFORM WAS UNREACHABLE. The two "ramps" were flat boxes with a 1.25 m top and the
            // platform top is 2.5 m, so the last step onto it was 1.25 m against a measured 0.63 m
            // jump apex. They are stairs now: five 0.5 m risers from the floor to the deck, which is
            // under stepUp 0.62, on the same footprint and the same two approaches.
            for (let i = 1; i <= 5; i++) {
                const top = 0.5 * i;
                const zN = -12.0 + (i - 1) * 1.04;
                const zS = 12.0 - (i - 1) * 1.04;
                this.box(world, 'RampN' + i, [0, top / 2, zN], [6, top, 1.04], conMat);
                this.box(world, 'RampS' + i, [0, top / 2, zS], [6, top, 1.04], conMat);
            }
            this.box(world, 'PlatCover1', [-5.2, 3.2, 0], [1.0, 1.4, 8], conMat);
            this.box(world, 'PlatCover2', [5.2, 3.2, 0], [1.0, 1.4, 8], conMat);
        } else if (V === 4) {
            // LONG: three long low walls, sight lines down the arena
            for (let i = -1; i <= 1; i++) {
                this.box(world, 'LongWall' + (i + 1), [i * this.arenaSize * 0.26, 1.0, 0], [1.0, 2.0, this.arenaSize * 0.62], conMat);
                this.box(world, 'LongGap' + (i + 1), [i * this.arenaSize * 0.26, 1.0, this.arenaSize * 0.18], [1.0, 2.0, this.arenaSize * 0.2], conMat);
            }
        } else if (V === 6) {
            // DUNES: two long ridges across the middle with a gap between them, a bunker at the
            // crossing, and almost nothing else - sight lines for the whole arena with cover you
            // have to commit to. The seventh place to fight, and the first one built for range.
            this.box(world, 'DuneRidgeN', [-this.arenaSize * 0.16, 1.4, -this.arenaSize * 0.20], [this.arenaSize * 0.56, 2.8, 2.2], conMat, { rotY: 14 });
            this.box(world, 'DuneRidgeS', [this.arenaSize * 0.16, 1.4, this.arenaSize * 0.20], [this.arenaSize * 0.56, 2.8, 2.2], conMat, { rotY: 14 });
            this.box(world, 'Bunker', [0, 1.6, 0], [7.0, 3.2, 7.0], conMat);
            this.box(world, 'BunkerDoor', [0, 1.2, 4.2], [2.4, 2.4, 0.6], conMat);
            for (const q of [[-this.arenaSize * 0.34, 0, this.arenaSize * 0.30], [this.arenaSize * 0.34, 0, -this.arenaSize * 0.30]]) {
                this.box(world, 'DuneWall', [q[0], 1.1, q[2]], [10, 2.2, 1.2], conMat, { rotY: -20 });
            }
        }
        for (let i = 0; i < crates.length; i++) {
            const c = crates[i];
            this.box(world, 'Crate' + i, [c[0], c[1], c[2]], [c[3], c[3], c[3]], crateMat, { rotY: (i % 3) * 12 });
        }

        const pillarMat = this.mat(desert ? new Color(0.70, 0.61, 0.47) : new Color(0.52, 0.53, 0.55), { metalness: 0.2, gloss: 0.45 });
        for (const p of [[-24, -24], [24, -24], [-24, 22], [24, 22]]) {
            this.box(world, 'Pillar', [p[0], 4, p[1]], [2.4, 8, 2.4], pillarMat);
        }

        const barrierMat = this.mat(desert ? new Color(0.66, 0.58, 0.44) : new Color(0.55, 0.57, 0.50), { metalness: 0.1, gloss: 0.3 });
        for (const b of [[-11, 0.6, 1, 6, 1.2, 1.0], [11, 0.6, -7, 5, 1.2, 1.0], [-18, 0.6, -6, 1.0, 1.2, 8], [18, 0.6, -14, 1.0, 1.2, 6]]) {
            this.box(world, 'Barrier', [b[0], b[1], b[2]], [b[3], b[4], b[5]], barrierMat);
        }

        this.box(world, 'StartLine', [0, 0.02, 6], [10, 0.04, 0.35], accentMat, { solid: false });
        this.dressArena();
    }

    // ---------------------------------------------------------------- PIT ARENA
    // Built to the map owner's numbered spec. Every dimension here is his, not a rounded
    // version of it: 84 x 84 footprint, ground at y = 0, four 1 m ground slabs, a pit floor
    // whose top is y = -9, six terraces of 1.5 m drop and 2.143 m width running down to
    // y = -10, and two 15-step stairs with a 0.6 m rise and 0.857 m tread.
    // 0.6 m is under the engine's 0.62 m stepUp on purpose: you walk out of the pit and you
    // cannot walk up a terrace.
    // THE BRIDGE IS NOT BUILT. Its deck (z -1.5..+1.5 at y = 0) sits across the top two steps
    // of both stair runs (z -2..+2) and the map owner has not ruled on that overlap yet.
    buildPitArena() {
        const world = this.world;
        const shadowsOn = !/[?&]shadows=0/.test(location.search);
        this._shadowsOn = shadowsOn;
        this.setShadows(shadowsOn);
        const tex = this.concreteTexture();
        const groundMat = this.mat(new Color(0.60, 0.61, 0.62), { map: tex, tile: this.arenaSize / 2.2, metalness: 0.05, gloss: 0.2 });
        this._groundMat = groundMat;
        const wallMat = this.mat(new Color(0.42, 0.45, 0.48), { metalness: 0.1, gloss: 0.25 });
        const conMat = this.mat(new Color(0.34, 0.37, 0.40), { metalness: 0.15, gloss: 0.3 });
        // WEATHERED STONE, NOT NAVY CONCRETE. Poly Haven, CC0, credited in CREDITS.md. Only the
        // surface changes: every terrace, stair, block and wall keeps its exact position and size.
        const app = this.app;
        const paint = (mat, url, tile, tint) => {
            app.assets.loadFromUrl(url, 'texture', (err, asset) => {
                if (err || !asset) { console.warn('pit texture failed:', url, err && err.message); return; }
                const t = asset.resource;
                try { t.addressU = ADDRESS_REPEAT; t.addressV = ADDRESS_REPEAT; t.upload(); } catch (e) { }
                mat.diffuseMap = t;
                mat.diffuseMapTiling = new Vec2(tile, tile);
                if (tint) mat.diffuse = tint;
                mat.update();
            });
        };
        paint(conMat, './assets/pit-stone.jpg', 6, new Color(1, 1, 1));
        paint(wallMat, './assets/pit-stone.jpg', 3, new Color(0.92, 0.90, 0.86));
        paint(groundMat, './assets/pit-ground.jpg', 12, new Color(1, 1, 1));
        // ground: four 1 m slabs from y = -1 to 0, leaving the 40 x 40 hole the pit sits in
        this.box(world, 'PitGroundN', [0, -0.5, -31], [84, 1, 22], groundMat);
        this.box(world, 'PitGroundS', [0, -0.5, 31], [84, 1, 22], groundMat);
        this.box(world, 'PitGroundE', [31, -0.5, 0], [22, 1, 40], groundMat);
        this.box(world, 'PitGroundW', [-31, -0.5, 0], [22, 1, 40], groundMat);
        // the pit floor, top surface at y = -9
        this.box(world, 'PitFloor', [0, -9.5, 0], [14.29, 1, 14.29], conMat);
        // six terraces: ring k sits between half-widths (20 - 2.143(k-1)) and (20 - 2.143k),
        // top at y = -1.5k, running solid down to y = -10. Four boxes each, 24 in all.
        for (let k = 1; k <= 6; k++) {
            const a = 20 - 2.143 * (k - 1), b = 20 - 2.143 * k;
            const top = -1.5 * k, hgt = top + 10, cy = (top - 10) / 2;
            this.box(world, 'TerrN' + k, [0, cy, -(a + b) / 2], [2 * a, hgt, a - b], conMat);
            this.box(world, 'TerrS' + k, [0, cy, (a + b) / 2], [2 * a, hgt, a - b], conMat);
            this.box(world, 'TerrE' + k, [(a + b) / 2, cy, 0], [a - b, hgt, 2 * b], conMat);
            this.box(world, 'TerrW' + k, [-(a + b) / 2, cy, 0], [a - b, hgt, 2 * b], conMat);
        }
        // two stairs, 17 equal risers of 9/17 = 0.529 m - 0.09 m under the engine's 0.62 stepUp,
        // which is the margin the map owner asked for: a 0.6 m riser left 3% and a trapped player
        // in the pit is the worst failure this arena can have. Tread 0.857, run 14.57, starting at
        // x = 5.43 so the top lands flush on the rim at y = 0 and x = 20.
        const RISE = 9 / 17, TREAD = 0.857;
        for (let i = 1; i <= 17; i++) {
            const top = -9 + RISE * i, hgt = top + 10, cy = (top - 10) / 2;
            const cx = 5.43 + TREAD * (i - 1) + TREAD / 2;
            // 6 m wide, z -3..+3: the bridge deck crosses the top of both runs, so the stairs
            // leave 1.5 m of side lane either side of it. Batai's option 2.
            this.box(world, 'StairE' + i, [cx, cy, 0], [0.857, hgt, 6], conMat);
            this.box(world, 'StairW' + i, [-cx, cy, 0], [0.857, hgt, 6], conMat);
        }
        // THE BRIDGE. 3 m wide, 40 long, 0.4 thick, top surface at y = 0, no railings, joining the
        // east rim to the west rim straight across the pit. Solid, so it can be walked.
        this.box(world, 'PitBridge', [0, -0.2, 0], [40, 0.4, 3], wallMat);
        // rim cover: 16 blocks, 2 x 2 x 1.6, centre y = 0.8
        for (const x of [-18, -6, 6, 18]) {
            this.box(world, 'RimN' + x, [x, 0.8, -21.5], [2, 2, 1.6], wallMat);
            this.box(world, 'RimS' + x, [x, 0.8, 21.5], [2, 2, 1.6], wallMat);
        }
        for (const z of [-14, -7, 7, 14]) {
            this.box(world, 'RimE' + z, [21.5, 0.8, z], [2, 2, 1.6], wallMat);
            this.box(world, 'RimW' + z, [-21.5, 0.8, z], [2, 2, 1.6], wallMat);
        }
        // pit-floor cover: four blocks, 1.5 x 1.5 x 1.1, centre y = -8.45
        for (const sx of [-4.5, 4.5]) {
            for (const sz of [-4.5, 4.5]) {
                this.box(world, 'PitCover' + sx + '_' + sz, [sx, -8.45, sz], [1.5, 1.5, 1.1], wallMat);
            }
        }
        // the arena boundary every blockout has, on the spec's 84 m edge
        this.box(world, 'WallN', [0, 2.5, -42], [84, 5, 1.2], wallMat);
        this.box(world, 'WallS', [0, 2.5, 42], [84, 5, 1.2], wallMat);
        this.box(world, 'WallE', [42, 2.5, 0], [1.2, 5, 84], wallMat);
        this.box(world, 'WallW', [-42, 2.5, 0], [1.2, 5, 84], wallMat);
        // spawn A, on the south slab facing in. B is the far end, for bots.
        this.spawn = { x: 0, z: 34 };
        this.spawnY = 0.05;
        this.groundY = 0;
        try { this.mv.setGroundY(0); this.mv.setGroundFn((x, z, y) => this.groundHeightAt(x, z, y)); this.mv.setSolids(this._surf || []); this.mv.vel.set(0, 0, 0); } catch (e) { }
        try { if (this.player) this.player.setPosition(0, 0.05, 34); } catch (e) { }
    }

    // ------------------------------------------------------------- PORT
    // THE MAP OWNER'S PORT SPEC, BUILT TO HIS NUMBERS. 84 x 84 m, X and Z from -42 to
    // +42, ground top at y = 0. A flat right-angle grid of 6 m lanes between container
    // rows: no climbing, no ramps, no verticality. Everything below is either a number he
    // gave or derived from one by the rule he gave (bases at y = 0, each layer 2.59 m).
    // THE TWO PLACES HIS NUMBERS DISAGREE WITH EACH OTHER are marked CONFLICT and are
    // built exactly as written, not adjusted: see the crosswise blocker and the plates.
    buildPortArena() {
        const world = this.world;
        const shadowsOn = !/[?&]shadows=0/.test(location.search);
        this._shadowsOn = shadowsOn;
        this.setShadows(shadowsOn);
        this.arenaSize = 84;
        const app = this.app;
        // asphalt, not desert sand: the same ground map the Pit uses, greyed and cooled
        const tex = this.concreteTexture();
        const groundMat = this.mat(new Color(0.52, 0.54, 0.56), { map: tex, tile: 84 / 2.2, metalness: 0.06, gloss: 0.22 });
        this._groundMat = groundMat;
        const wallMat = this.mat(new Color(0.40, 0.43, 0.46), { metalness: 0.1, gloss: 0.25 });
        const steelMat = this.mat(new Color(0.33, 0.36, 0.40), { metalness: 0.35, gloss: 0.45 });
        // THREE CONTAINER LIVERY COLOURS. A yard of one colour reads as a grey wall; three
        // in rotation read as a working port and cost three materials, not one per box.
        const boxMats = [
            this.mat(new Color(0.20, 0.30, 0.44), { metalness: 0.30, gloss: 0.40 }),   // sea blue
            this.mat(new Color(0.52, 0.24, 0.16), { metalness: 0.28, gloss: 0.38 }),   // rust
            this.mat(new Color(0.24, 0.34, 0.24), { metalness: 0.28, gloss: 0.38 })    // olive
        ];
        // ground: one slab, top surface at y = 0, centre (0, -0.5, 0), 84 x 1 x 84
        this.box(world, 'PortGround', [0, -0.5, 0], [84, 1, 84], groundMat);
        // BOUNDARY: 5 m high, the same wall the other arenas use
        this.box(world, 'WallN', [0, 2.5, -42], [84, 5, 1.2], wallMat);
        this.box(world, 'WallS', [0, 2.5, 42], [84, 5, 1.2], wallMat);
        this.box(world, 'WallE', [42, 2.5, 0], [1.2, 5, 84], wallMat);
        this.box(world, 'WallW', [-42, 2.5, 0], [1.2, 5, 84], wallMat);

        // CONTAINERS. 12.2 m long on Z, 2.44 wide on X, 2.59 a layer, long axis along Z,
        // so each row is a wall and each gap between columns is a lane. Bases at y = 0,
        // layer k centred at 2.59 * (k - 0.5) - the rule he gave for deriving Y.
        const CX = [-30, -21.5, -13, -4.5, 4.5, 13, 21.5, 30];
        const RZ = [-26, -13.8, -1.6, 10.6, 22.8];
        const STACK = [
            [2, 1, 2, 1, 1, 2, 1, 2],   // z -26
            [1, 2, 3, 1, 1, 3, 2, 1],   // z -13.8
            // z -1.6 keeps the two 0s at x -13 and +13 AND the two containers at x -4.5 and +4.5.
            // The map owner corrected his own prose: this row is not a 26 x 12.2 open yard, it is
            // a 40.56 x 12.2 strip divided by those two inner containers into three pockets and
            // crossed by five north-south passages. The matrix below is that strip, unchanged.
            [2, 1, 0, 1, 1, 0, 1, 2],   // z -1.6   the two 0s are the only empty cells
            [1, 2, 3, 1, 1, 3, 2, 1],   // z +10.6
            [2, 1, 2, 1, 1, 2, 1, 2]    // z +22.8
        ];
        const CW = 2.44, CH = 2.59, CL = 12.2;
        let nBox = 0;
        // THE BOX IS THE COLLISION AND THE SURFACE. The real container model is hung on it
        // below, and the box's own render is switched off - so the geometry the player walks
        // into, stands on and is shot through is still the exact number the spec gave, whatever
        // the model looks like. If the model fails to arrive the box is switched back on and the
        // screen says so: the arena is never left as invisible walls.
        const placements = [];
        for (let r = 0; r < RZ.length; r++) {
            for (let c = 0; c < CX.length; c++) {
                const n = STACK[r][c];
                for (let k = 0; k < n; k++) {
                    const bx = this.box(world, 'PortBox' + r + '_' + c + '_' + k,
                        [CX[c], CH * (k + 0.5), RZ[r]], [CW, CH, CL], boxMats[(r * 3 + c) % 3]);
                    placements.push({ e: bx.entity, x: CX[c], y: CH * (k + 0.5), z: RZ[r], w: CW, h: CH, l: CL, rot: 0, tint: (r * 3 + c) % 3 });
                    nBox++;
                }
            }
        }
        // THE CONTAINER MODEL. A CC0 40 ft ISO container, 12.24 x 2.51 x 2.6 m natively with
        // its base at y = 0, so every instance is scaled to the spec's size and dropped onto
        // the bottom of its own box. One asset, 60 instances.
        const CT = { w: 2.51, h: 2.6, l: 12.24 };
        const hang = (list) => {
            this.app.assets.loadFromUrl('./assets/cont40.glb', 'container', (err, asset) => {
                if (err || !asset) {
                    console.warn('port container model failed:', err && err.message);
                    list.forEach((q) => { try { q.e.render.enabled = true; } catch (e) { } });
                    try { this._toast('PORT: container model did not load - using plain boxes', 6000); } catch (e) { }
                    return;
                }
                const res = asset.resource;
                list.forEach((q, i) => {
                    try {
                        q.e.render.enabled = false;
                        const m = res.instantiateRenderEntity();
                        m.name = 'PortContainer' + i;
                        m.setPosition(q.x, q.y - q.h / 2, q.z);
                        m.setEulerAngles(0, q.rot || 0, 0);
                        m.setLocalScale(q.w / CT.w, q.h / CT.h, q.l / CT.l);
                        // THE LIVERY. The model's own paint texture is gone - the engine has no Basis
                        // transcoder, so the compressed textures could not be read at all and the asset
                        // came back with no resource. The geometry is intact, so each stack is tinted
                        // here instead, and the tinted materials are built once per colour and shared:
                        // three materials for sixty containers, not sixty.
                        this._portTint = this._portTint || new Map();
                        m.forEach((c) => {
                            if (!c.render) return;
                            c.render.castShadows = false; c.render.receiveShadows = true;
                            const mis = c.render.meshInstances || [];
                            for (const mi of mis) {
                                const src = mi.material;
                                if (!src || !/body/i.test(src.name || '')) continue;
                                const key = (src.id || src.name) + '|' + q.tint;
                                let nm = this._portTint.get(key);
                                // THE TINT IS A COLOUR, NOT A MATERIAL. This read `nm.diffuse =
                                // boxMats[q.tint]` - a whole StandardMaterial assigned where a Color
                                // belongs - so every container came out white in the frame. The
                                // livery colour lives on the box material, so take it from there.
                                if (!nm) { nm = src.clone(); nm.diffuse = boxMats[q.tint].diffuse; nm.update(); this._portTint.set(key, nm); }
                                mi.material = nm;
                            }
                        });
                        world.addChild(m);
                    } catch (e) { console.warn('port container instance ' + i, e && e.message); try { q.e.render.enabled = true; } catch (e2) { } }
                });
                console.log('port containers modelled: ' + list.length);
            });
        };
        hang(placements);
        // CROSSWISE BLOCKER: A 20 ft BOX, NOT A 40 ft ONE. The map owner settled this - a 12.2 m
        // container laid across x = 0 reached x -6.1 to +6.1 and passed straight through the two
        // containers at x -4.5 and +4.5 in this same row. At 6.06 m it reaches x -3.03 to +3.03
        // and those containers' inner faces are at x -3.28 and +3.28, so there is a 0.25 m gap
        // on each side: far too narrow to walk through, so the central corridor stays blocked,
        // and nothing intersects. His number, his call, built exactly.
        const BL = 6.06;
        const blocker = this.box(world, 'PortBlocker', [0, 1.3, 10.6], [BL, 2.59, 2.44], boxMats[1]);
        hang([{ e: blocker.entity, x: 0, y: 1.3, z: 10.6, w: 2.44, h: 2.59, l: BL, rot: 90, tint: 1 }]);

        // CRANES. Legs 1.5 x 12 x 1.5 at z -5 and +5, so their bases sit on the ground and
        // their centres are at y = 6; the beam 12 x 1.5 x 1.5 at 11.25. Only the legs are
        // solid, exactly as the spec says - the beam is dressing a player can walk under.
        for (const cx of [-34, 34]) {
            this.box(world, 'CraneLegA' + cx, [cx, 6, -5], [1.5, 12, 1.5], steelMat);
            this.box(world, 'CraneLegB' + cx, [cx, 6, 5], [1.5, 12, 1.5], steelMat);
            this.box(world, 'CraneBeam' + cx, [cx, 11.25, 0], [1.5, 1.5, 12], steelMat, { solid: false });
        }

        // SPAWNS. A on the south edge, B on the north edge, both on the x = 0 axis, facing
        // inward down the central corridor. 2.2 m clear around A: the nearest container is
        // 15 m away at the z = +22.8 row.
        this.spawn = { x: 0, z: 38 };
        this.spawnY = 0.05;
        this.groundY = 0;
        try { this.mv.setGroundY(0); this.mv.setGroundFn((x, z, y) => this.groundHeightAt(x, z, y)); this.mv.setSolids(this._surf || []); this.mv.vel.set(0, 0, 0); } catch (e) { }
        try { if (this.player) this.player.setPosition(0, 0.05, 38); } catch (e) { }
        console.log('port built: ' + nBox + ' containers, ' + (this._surf || []).length + ' surfaces');
        this.dressPort();
    }

    // Dressing only: nothing solid, nothing in a lane. Drums, tyres and crates pushed into
    // the dead strip against the boundary wall, where the lanes do not run.
    dressPort() {
        const app = this.app;
        const world = this.world;
        const half = 42;
        let seed = 4242;
        const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
        const props = [
            { url: './assets/ind-drum-blue.glb', n: 10, s: [0.9, 1.3] },
            { url: './assets/ind-drum-rust.glb', n: 10, s: [0.9, 1.3] },
            { url: './assets/ind-tyre.glb', n: 8, s: [0.9, 1.4] }
        ];
        props.forEach((p) => {
            app.assets.loadFromUrl(p.url, 'container', (err, asset) => {
                if (err || !asset) { console.warn('port prop failed:', p.url, err && err.message); return; }
                for (let i = 0; i < p.n; i++) {
                    const e = asset.resource.instantiateRenderEntity();
                    // the strip between the outer container columns (edge at 31.22) and the
                    // wall (inner face at 41.4): 10 m of dead ground, outside every lane
                    const side = rnd() < 0.5 ? -1 : 1;
                    const along = rnd() < 0.5;
                    const px = along ? side * (33 + rnd() * 7) : (rnd() * 2 - 1) * 40;
                    const pz = along ? (rnd() * 2 - 1) * 40 : side * (33 + rnd() * 7);
                    const sc = p.s[0] + rnd() * (p.s[1] - p.s[0]);
                    e.setPosition(px, 0, pz);
                    e.setLocalScale(sc, sc, sc);
                    e.setEulerAngles(0, rnd() * 360, 0);
                    e.name = 'PortProp';
                    e.forEach((c) => { if (c.render) { c.castShadows = false; c.receiveShadows = false; } });
                    world.addChild(e);
                }
                console.log('port dressed:', p.url, p.n);
            });
        });
    }

    // ------------------------------------------------- real environment dressing
    // THE ARENAS WEAR REAL ASSETS NOW. Everything here is Poly Haven, CC0, and every
    // piece is credited in CREDITS.md. It is dressing, not layout: nothing below is
    // solid, nothing below sits inside the wall line, and the ridges, the bunker and
    // the crate line are untouched, so the shape of the arena and every sight line in
    // it are exactly what they were. One arena at a time - Dunes is the first.
    dressArena() {
        const V = this.mapVariant || 0;
        if (V !== 6) return;
        const app = this.app;
        const S = this.arenaSize;
        const world = this.world;
        const half = S / 2;
        // the blockout floor is concrete grey, which is most of why a desert arena reads
        // as an unfinished box. One real sand texture fixes the floor on both sides of
        // the wall: inside under the player, outside as the desert the yard sits in.
        const sandMat = this.mat(new Color(0.92, 0.84, 0.68), { metalness: 0.0, gloss: 0.12 });
        this._sandMat = sandMat;
        app.assets.loadFromUrl('./assets/dunes-sand.jpg', 'texture', (err, asset) => {
            if (err || !asset) { console.warn('dunes sand texture failed:', err && err.message); return; }
            const t = asset.resource;
            try {
                t.addressU = ADDRESS_REPEAT;
                t.addressV = ADDRESS_REPEAT;
                t.upload();
            } catch (e) { }
            sandMat.diffuseMap = t;
            sandMat.diffuseMapTiling = new Vec2(S / 5, S / 5);
            sandMat.diffuse = new Color(1, 1, 1);
            sandMat.update();
            if (this._groundMat) {
                this._groundMat.diffuseMap = t;
                this._groundMat.diffuseMapTiling = new Vec2(S / 4, S / 4);
                this._groundMat.diffuse = new Color(0.96, 0.90, 0.76);
                this._groundMat.update();
            }
        });
        // THE DESERT CONTINUES PAST THE WALL. A bigger sand plane a hand's width below
        // the arena floor, so there is ground to the horizon instead of a wall with sky
        // under it. It is outside the walls, so no player ever stands on it.
        const outer = new Entity('DunesOuter');
        outer.addComponent('render', { type: 'box', material: sandMat, castShadows: false, receiveShadows: false });
        outer.setPosition(0, -0.62, 0);
        outer.setLocalScale(S * 2.6, 1, S * 2.6);
        world.addChild(outer);
        // boulders, rock clusters and dead quiver trunks, scattered out in the sand where
        // nobody can walk. Deterministic seed: the same arena every load.
        const props = [
            { url: './assets/dunes-boulder.glb', n: 16, s: [1.6, 3.6] },
            { url: './assets/dunes-rocks.glb', n: 14, s: [1.4, 3.0] },
            { url: './assets/dunes-trunk.glb', n: 8, s: [1.5, 2.8] }
        ];
        let seed = 1337;
        const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
        props.forEach((p) => {
            app.assets.loadFromUrl(p.url, 'container', (err, asset) => {
                if (err || !asset) { console.warn('dunes prop failed:', p.url, err && err.message); return; }
                for (let i = 0; i < p.n; i++) {
                    const e = asset.resource.instantiateRenderEntity();
                    const ang = rnd() * Math.PI * 2;
                    // MASS NEAR THE WALL, THINNING OUT. A uniform ring out in the sand is
                    // invisible from inside the arena; what reads is a few big pieces just
                    // past the wall with smaller ones falling away behind them.
                    const t = Math.pow(rnd(), 1.8);
                    const rad = half + 1.5 + t * 30;
                    const near = 1 - t;
                    const sc = (p.s[0] + rnd() * (p.s[1] - p.s[0])) * (0.85 + near * 0.9);
                    e.setPosition(Math.cos(ang) * rad, -0.12, Math.sin(ang) * rad);
                    e.setLocalScale(sc, sc, sc);
                    e.setEulerAngles(0, rnd() * 360, 0);
                    e.name = 'DuneProp';
                    e.forEach((c) => {
                        if (c.render) { c.render.castShadows = false; c.render.receiveShadows = false; }
                    });
                    world.addChild(e);
                }
                console.log('dunes dressed:', p.url, p.n);
            });
        });
    }

    // ------------------------------------------------------------- real map
    loadMap() {
        // The voxel grid comes from its own file, so it does not have to wait for
        // the map glb to arrive: both go out together and the build starts as soon
        // as the second of the two is in.
        if (!this._voxP) {
            this._voxP = VoxelWorld.load(this.mapSlot.vox || './assets/map.vox');
            this._voxT0 = performance.now();
        }
        // THE MAP IS FETCHED TWICE BEFORE ANYTHING IS SUBSTITUTED. One failed fetch of the map
        // glb on a phone used to swap the whole arena for the grey blockout while the menu still
        // read INDUSTRY, which is how a tester reported "Industry is grey blocks" on a build where
        // the map was fine. A retry costs nothing; the silent substitution cost a whole evening.
        const loadMapAttempt = (attempt) => loadModel(this.app, this.mapSlot.url, {
            name: 'Map',
            scale: this.mapSlot.scale || 1,
            position: this.mapSlot.position || [0, 0, 0],
            rotation: this.mapSlot.rotation,
            parent: this.world
        }).catch((e) => {
            if (attempt < 2) {
                console.warn('map load attempt ' + attempt + ' failed, retrying:', e && e.message);
                return new Promise((r) => setTimeout(r, 400)).then(() => loadMapAttempt(attempt + 1));
            }
            throw e;
        });
        loadMapAttempt(1).then((entity) => {
            console.log('tl mapglb', Math.round(performance.now()));
            this.mapEntity = entity;
            // the map is static: drawing it a second time into the depth pass every
            // frame buys nothing. The player, the bots and the viewmodel keep theirs.
            // THE MAP CASTS SHADOWS NOW. This used to switch every static mesh out of the
            // shadow pass because drawing a static map into the shadow map every frame buys
            // nothing - but with nothing casting, the containers and the buildings threw no
            // shadow at all and the yard was uniformly lit. The map is static, so the shadow
            // map is drawn ONCE (shadowUpdateMode 'once' below) and every frame after that
            // only samples it: one extra texture read per fragment, not a second scene.
            let castOn = 0;
            if (/[?&]staticshadow=0/.test(location.search)) this._cullStaticShadows(entity);
            else {
                // the map's meshes come out of the GLB with castShadows off, so skipping the
                // cull is not enough - they have to be switched on, or the containers and the
                // buildings still throw nothing.
                // ONLY THE THINGS WHOSE SHADOW A PLAYER WOULD NOTICE. Every mesh in the
                // map used to cast, which came to 149 casters - a shadow pass with 149
                // objects in it, on a phone, for roof rails, pipes, crates and decals
                // nobody reads. The pass is now limited to real mass: a mesh casts only
                // if it is big in plan or tall, so containers, buildings and the large
                // blocks cast and the small dressing does not. Everything still receives,
                // so the ground and the walls are shaded by whatever does cast.
                try {
                    // A COUNT, NOT A THRESHOLD. A size threshold still let 81 meshes
                    // through, which is not a phone's shadow budget either. So the
                    // meshes are ranked by how much shadow they would actually throw -
                    // the longer of their plan dimensions, or their height, whichever is
                    // bigger - and only the top SHADOW_CASTERS of them cast. Everything
                    // still receives shadows, so the ground and the walls are shaded by
                    // the mass that does cast: the buildings and the containers.
                    const ranked = [];
                    entity.forEach((e) => {
                        if (!e.render) return;
                        e.render.receiveShadows = true;
                        let score = 0;
                        try {
                            const mis = e.render.meshInstances || [];
                            for (const mi of mis) {
                                const a = mi.aabb;
                                if (!a || !a.halfExtents) continue;
                                const h = a.halfExtents;
                                score = Math.max(score, Math.max(h.x, h.z) * 2, h.y * 2);
                            }
                        } catch (err) { score = 1; }
                        ranked.push({ e, score });
                    });
                    ranked.sort((a, b) => b.score - a.score);
                    ranked.forEach((r, i) => {
                        const cast = i < SHADOW_CASTERS;
                        r.e.render.castShadows = cast;
                        if (cast) castOn++;
                    });
                } catch (err) { }
                console.log('map casts shadows', castOn, 'entities');
            }
            // container quads stay OFF in the shipped build; they are only built
            // behind ?props=1 so a still can prove them before they are default
            this._propShadows = [];
            if (/[?&]props=1/.test(location.search)) this.buildPropShadows(entity);
            if (/[?&]merge=1/.test(location.search)) this.applyMapBatching();
            this._dropFlatFloor(entity);
            this.buildMapWorld(entity);
            // SHADOWS ARE ON BY DEFAULT. He asked for shadows on the character and the
            // buildings in so many words, and a 13-degree sun with nothing casting is
            // exactly the flat look he was trying to get away from. ?shadows=0 is the
            // opt-out; the quality setting is where a phone that cannot afford them
            // turns them down, not a default that hides them.
            let shOn = true;
            try { shOn = new URLSearchParams(location.search).get('shadows') !== '0'; } catch (e) { }
            this.setShadows(shOn);
            // ONE DRAW, THEN FROZEN. The world is static, so the shadow map only has to be
            // rendered once; the characters are the only movers and they keep their blob
            // shadows, which is what a phone can afford.
            try {
                if (this.sun && this.sun.light) {
                    const L = this.sun.light;
                    // FILL THE MAP, THEN FREEZE IT. 'once' drew the map on the frame the
                    // mode was set - before these casters were switched on - and never
                    // again, which is why the containers and the buildings threw nothing
                    // for a whole match. Redrawing a static map every frame fixes that but
                    // costs a 2048x2048x3-cascade pass per frame, which a phone cannot
                    // afford. So: realtime until two frames have landed with the casters
                    // in, then back to 'once', which renders one last map and stops.
                    L.shadowUpdateMode = 'realtime';
                    let n = 0;
                    const freeze = () => {
                        if (++n < 2) { requestAnimationFrame(freeze); return; }
                        L.shadowUpdateMode = 'once';
                        console.log('shadow map filled over', n, 'frames, casters', castOn);
                    };
                    requestAnimationFrame(freeze);
                    console.log('shadow map filling, casters', castOn);
                }
            } catch (e) { console.warn('shadow mode skipped', e && e.message); }
        }).catch((e) => {
            // IT SAYS SO OUT LOUD. Two attempts failed, so the blockout is built as a playable
            // floor - but the player is told, and the MAP row stops claiming to be the map that
            // did not arrive. Nothing here is allowed to substitute silently.
            console.warn('map failed to load after two attempts:', e && e.message);
            this.usingMap = false;
            this.mapLoadFailed = true;
            this.buildBlockout();
            const lbl = document.getElementById('m-map-val');
            if (lbl) lbl.textContent = 'FAILED';
            const card = document.getElementById('load');
            if (card) {
                card.textContent = 'MAP DID NOT LOAD - ' + (this.mapLabel || this.mapName || 'the map') + ' could not be fetched. Showing a placeholder arena. Tap to retry.';
                card.style.pointerEvents = 'auto';
                card.addEventListener('click', () => location.reload(), { once: true });
            }
        });
    }

    // The map carries two floor surfaces: a flat plane across the whole map at y = 0
    // and the snow, whose vertices run from -0.262 to +0.262 around the same zero.
    // Wherever the snow dips below zero the flat plane is above it, wins the depth
    // test, and the line where the two cross draws a straight seam across the ground.
    // Drop the flat plane clear of the lowest point of the wave.
    _dropFlatFloor(root) {
        let dropped = 0;
        root.forEach((e) => {
            if (!e.render) return;
            for (const mi of e.render.meshInstances) {
                const bb = mi.mesh && mi.mesh.aabb;
                if (!bb) continue;
                const h = bb.halfExtents;
                // horizontal, essentially zero thickness, and wide: a floor plane
                const wp = e.getPosition();
                if (h.y < 0.02 && Math.max(h.x, h.z) > 5 && Math.abs(wp.y) < 0.6) {
                    const p = e.getPosition();
                    e.setPosition(p.x, p.y - 0.30, p.z);
                    dropped++;
                    break;
                }
            }
        });
        if (dropped) console.log('flat floor dropped', dropped);
        return dropped;
    }

    // GRAPHICS > Render scale. The canvas backing store shrinks while the CSS size
    // stays put, so the DOM HUD stays sharp and only the 3D gets cheaper. 'auto'
    // watches the frame time and steps down when the phone is struggling.
    setRenderScale(mode) {
        this._resMode = (mode === '100' || mode === '85' || mode === '70') ? mode : 'auto';
        this._resScale = this._resMode === 'auto' ? (this._resScale || 1) : parseInt(this._resMode, 10) / 100;
        this._resFt = [];
        this._resLast = 0;
        this._resChangedAt = 0;
        this._applyRenderScale();
    }

    // A flipped framebuffer read after a resize is a known symptom on Android: the
    // drawing buffer is recreated but the viewport is not re-set to match, and the
    // read comes out mirrored. Everything that changes the size goes through here, in
    // a fixed order, and only ever at a frame boundary - never inside a render.
    _applyRenderScale() {
        this.requestResize();
    }

    requestResize() {
        if (this._resizePending) return;
        this._resizePending = true;
        // NEVER inside a frame: the buffer must not be reallocated while a frame is in
        // flight, which is exactly what the auto scaler used to do from update().
        const run = () => { this._resizePending = false; this._resizeNow(); };
        if (typeof requestAnimationFrame === 'function') requestAnimationFrame(run);
        else setTimeout(run, 16);
    }

    _resizeNow() {
        try {
            const dev = this.app.graphicsDevice;
            if (!dev) return;
            dev.maxPixelRatio = Math.max(0.5, Math.min(1, this._resScale || 1));
            this.app.resizeCanvas();
            // re-set the viewport explicitly on the fresh buffer, and on every camera
            const w = dev.width, h = dev.height;
            if (dev.setViewport) dev.setViewport(0, 0, w, h);
            const cams = this.app.root.findComponents('camera');
            for (let i = 0; i < cams.length; i++) {
                const c = cams[i];
                if (c && c.camera) { c.camera.aspectRatio = (h ? w / h : 1); }
                if (c && c.entity && c.entity.camera && c.entity.camera.rect) {
                    c.entity.camera.rect = new (c.entity.camera.rect.constructor)(0, 0, 1, 1);
                }
            }
        } catch (e) { }
    }

    _autoRenderScale() {
        // OFF BY DEFAULT while the flip is hunted: a stable frame rate is worth less
        // than a screen that does not turn over. ?autores=1 brings it back.
        if (!/[?&]autores=1/.test(location.search)) return;
        if (this._resMode !== 'auto' || this.paused) return;
        const now = performance.now();
        if (this._resLast) { this._resFt.push(now - this._resLast); if (this._resFt.length > 60) this._resFt.shift(); }
        this._resLast = now;
        if (this._resFt.length < 30) return;
        if (now - (this._resChangedAt || 0) < 2500) return;   // hysteresis: no flapping
        let sum = 0; for (const v of this._resFt) sum += v;
        const avg = sum / this._resFt.length;
        const cur = this._resScale || 1;
        if (avg > 20 && cur > 0.7) { this._resScale = Math.max(0.7, cur - 0.15); this._resChangedAt = now; this._resFt.length = 0; this._applyRenderScale(); }
        else if (avg < 12 && cur < 1) { this._resScale = Math.min(1, cur + 0.15); this._resChangedAt = now; this._resFt.length = 0; this._applyRenderScale(); }
    }

    // GRAPHICS > Shadows. On: the sun casts, the player, bots and viewmodel have
    // their shadows, static map geometry does not. Off: no shadow pass at all,
    // which is the cheap mode for a phone that is struggling.
    setShadows(on) {
        this._shadowsOn = !!on;
        // app.scene.lights is EMPTY in this build: the real lights are components on
        // entities, so the collection that looked obvious does nothing at all.
        // ONLY THE SUN CASTS. The old version flipped every directional light, which
        // includes the viewmodel key light and the cool fill - a fill that casts shadows
        // fills its own shadows back in, and the viewmodel light lives on its own layer.
        try {
            const lights = this.app.root.findComponents('light') || [];
            this._lightCount = lights.length;
            if (this.sun && this.sun.light) this.sun.light.castShadows = !!on;
            else for (const l of lights) { if (l.type === 'directional') l.castShadows = !!on; }
        } catch (e) { }
        try { if (this.app.scene.layers.getLayerByName('World')) this.app.scene.layers.getLayerByName('World').enabled = true; } catch (e) { }
    }

    _cullStaticShadows(root) {
        let off = 0;
        const walk = (e) => {
            if (e.render && e.render.meshInstances) {
                for (const mi of e.render.meshInstances) if (mi.castShadow) { mi.castShadow = false; off++; }
            }
            for (const c of e.children) walk(c);
        };
        try { walk(root); } catch (e) { }
        this._staticShadowOff = off;
        console.log('static shadow instances off', off);
    }

    // a soft dark quad under every container and vehicle in the map. Named match
    // on the map's own cargo meshes: this is a baked contact patch, not a shadow
    // pass, and it costs one quad each.
    buildPropShadows(root) {
        if (!root) return;
        try { if (!this._contact) this.setupContactShadows(); } catch (e) { return; }
        if (!this._contact) return;
        const re = /cargo|container|truck|van|vehicle|trailer/i;
        let n = 0;
        const walk = (e) => {
            if (n < 40 && e.render && e.render.meshInstances && e.render.meshInstances.length && re.test(e.name)) {
                const mi = e.render.meshInstances[0];
                const aabb = mi.aabb;
                if (aabb && aabb.halfExtents) {
                    const hx = Math.max(0.8, aabb.halfExtents.x * 2.4);
                    const hz = Math.max(0.8, aabb.halfExtents.z * 2.4);
                    const wp = e.getPosition();
                    // one shared material for every prop quad, built by the same
                    // code path as the boot shadow rather than a second copy
                    if (!this._propMat) this._propMat = this._makeContact(1).mat;
                    const slot = this._makeContact(1, this._propMat);
                    slot.e.setLocalScale(hx, 0.02, hz);
                    slot.e.setPosition(wp.x, (this.groundY || 0) + 0.08, wp.z);
                    slot.mat.opacity = 0.45;
                    this._propShadows = this._propShadows || [];
                    this._propShadows.push(slot);
                    n++;
                }
            }
            e.children.forEach(walk);
        };
        walk(root);
        console.log('contact quads under props:', n);
    }

    // one draw per material instead of one per mesh node: PlayCanvas's own
    // batcher, static, map geometry only. Behind ?merge=1 until the look is proven.
    applyMapBatching() {
        try {
            const b = this.app.batcher;
            if (!b || !this.mapEntity) return 0;
            const group = b.addGroup('mapBatch', false, 400, undefined, [0]);
            let n = 0;
            const walk = (e) => {
                if (e.render && e.render.meshInstances) {
                    for (let i = 0; i < e.render.meshInstances.length; i++) {
                        const mi = e.render.meshInstances[i];
                        if (mi && mi.material) { mi.batchGroupId = group.id; n++; }
                    }
                }
                e.children.forEach(walk);
            };
            walk(this.mapEntity);
            b.generate();
            console.log('map batch: ' + n + ' mesh instances in group ' + group.id);
            return n;
        } catch (e) {
            console.warn('map batch failed, leaving the map unbatched:', e && e.message);
            return 0;
        }
    }

    buildMapWorld(entity) {
        const t0 = this._voxT0 || performance.now();
        console.log('tl voxstart', Math.round(performance.now()));
        return (this._voxP || VoxelWorld.load(this.mapSlot.vox || './assets/map.vox')).then((vw) => {
            console.log('tl voxparsed', Math.round(performance.now()));
            return this.applyVoxelWorld(vw, t0);
        }).catch((e) => {
            console.warn('voxel load failed, keeping the blockout:', e && e.message);
            this.usingMap = false;
            this.buildBlockout();
        });
    }

    // yield to the browser so the page can paint between slices of the spawn scan
    _yieldFrame() {
        // setTimeout, not requestAnimationFrame: a frame on a slow renderer costs
        // most of a second, and the scan yields dozens of times, which turned a
        // 13 s build into a 48 s one. This still lets the browser paint.
        return new Promise((resolve) => setTimeout(resolve, 0));
    }

    async applyVoxelWorld(vw, t0) {
        this.voxel = vw;
        this.mv.setVoxelWorld(vw);
        this.wp.setVoxelWorld(vw);

        // find a spawn: a column with floor under it and 1.9 m of clear air above
        // a spawn needs room to move: 2.2 m of clear air in every direction, not just
        // enough to stand, otherwise he starts nose-first into a silo
        const clear = (x, z) => {
            const floor = vw.floorAt(x, vw.maxY, z, vw.maxY - vw.minY);
            if (!isFinite(floor)) return null;
            const hs = [0.4, 1.2, 1.75];
            for (let h = 0; h < hs.length; h++) if (vw.isSolid(x, floor + hs[h], z)) return null;
            for (const r of [0.6, 1.2, 1.8, 2.2]) {
                for (let a = 0; a < 12; a++) {
                    const ang = (a * Math.PI) / 6;
                    const px = x + Math.cos(ang) * r, pz = z + Math.sin(ang) * r;
                    if (vw.blocks(px, floor + 0.4, pz, floor) || vw.blocks(px, floor + 1.2, pz, floor)) return null;
                }
            }
            return floor;
        };
        const cx = (vw.minX + vw.maxX) / 2, cz = (vw.minZ + vw.maxZ) / 2;
        // collect every standable spot, then take the most common floor level: that is
        // the yard itself, not a catwalk or a container roof
        // This scan is the load freeze: every column costs a floor search down
        // the whole map plus 96 clearance probes, and on a phone that is many
        // seconds of a dead page. It runs in slices now, yielding a frame
        // between them, so the indicator keeps moving and the page breathes.
        const spots = [];
        const heights = new Map();
        let lastYield = performance.now();
        for (let x = vw.minX + 6; x <= vw.maxX - 6; x += 2) {
            for (let z = vw.minZ + 6; z <= vw.maxZ - 6; z += 2) {
                const f = clear(x, z);
                if (f === null) continue;
                spots.push({ x, z, f });
                heights.set(f, (heights.get(f) || 0) + 1);
            }
            // yield on a time budget, not a fixed count: on a fast phone that is
            // every few milliseconds, on a slow one it does not add a frame of
            // wait per six columns
            if (performance.now() - lastYield > 60) {
                lastYield = performance.now();
                const pct = Math.round(((x - vw.minX) / Math.max(1, vw.maxX - vw.minX)) * 100);
                const el = document.getElementById('load');
                if (el) el.textContent = 'BUILDING MAP ' + Math.min(99, pct) + '%';
                await this._yieldFrame();
            }
        }
        let yardLevel = 0, bestCount = -1;
        heights.forEach((count, level) => { if (count > bestCount) { bestCount = count; yardLevel = level; } });
        let spawn = null, floorY = yardLevel;
        let bestD = Infinity;
        for (const s of spots) {
            if (Math.abs(s.f - yardLevel) > 0.3) continue;
            const d = Math.hypot(s.x - cx, s.z - cz);
            if (d < bestD) { bestD = d; spawn = { x: s.x, z: s.z }; floorY = s.f; }
        }
        this.spawnSpots = spots.length;
        if (this.mapSlot.spawn) { spawn = { x: this.mapSlot.spawn[0], z: this.mapSlot.spawn[1] }; }
        if (!spawn) { spawn = { x: cx, z: cz }; }
        if (this.mapSlot.floorY !== undefined) floorY = this.mapSlot.floorY;

        this.spawn = spawn;
        this.groundY = floorY;
        this.spawnY = floorY + 0.05;
        this.player.setPosition(spawn.x, floorY + 0.05, spawn.z);
        this.mv.setGroundY(floorY);
        // the player's floor comes from the world from here on, not from a per-arena constant
        try { this.mv.setGroundFn((x, z, y) => this.groundHeightAt(x, z, y)); } catch (e) { }
        try { this.mv.setSolids(this._surf || []); } catch (e) { }
        this.mv.vel.set(0, 0, 0);
        this.placeTargets(spawn, floorY);
        this.setupContactShadows();
        try { this.tuneFloor(); } catch (e) { console.warn('floor tune skipped', e && e.message); }
        try { this.hidePlanks(); } catch (e) { console.warn('plank hide skipped', e && e.message); }
        try { this.warmMapSurfaces(); } catch (e) { console.warn('map warm skipped', e && e.message); }
        try { this.buildStructureShadows(); } catch (e) { console.warn('structure shadows skipped', e && e.message); }
        if (this.hud && this.hud.state) this.hud.state.textContent = 'map ready';
        this.mapReady = true;
        this.navRefY = floorY;
        try { this.buildNav(); } catch (e) { console.warn('nav skipped', e && e.message); }
        console.log('voxel', vw.nx + 'x' + vw.ny + 'x' + vw.nz, 'tris', vw.triangles,
            'cell', vw.cell, 'built in', Math.round(performance.now() - t0) + 'ms',
            'floor', floorY.toFixed(2), 'spawn', spawn.x.toFixed(1), spawn.z.toFixed(1));
    }

    // buildMapColliders() was here. It filled an AABB list the player never read, and
    // nothing called it once the map became a voxel grid. Removed with the list.

    placeTargets(spawn, floorY) {
        // a fan of plates down range from the spawn, on whatever clear ground is there
        const spots = [];
        for (let i = 0; i < this.targets.length; i++) {
            const row = i % 3;
            const col = Math.floor(i / 3);
            const dist = 12 + col * 6;
            const spread = (row - 1) * 6;
            spots.push([spawn.x + spread, floorY + 1.4, spawn.z - dist]);
        }
        for (let i = 0; i < this.targets.length; i++) {
            const t = this.targets[i];
            const s = spots[i];
            t.entity.setPosition(s[0], s[1], s[2]);
            t.box.min.set(s[0] - 0.55, s[1] - 0.75, s[2] - 0.18);
            t.box.max.set(s[0] + 0.55, s[1] + 0.75, s[2] + 0.18);
        }
    }

    // ------------------------------------------------------------- targets
    buildTargets() {
        // ACES desaturates a saturated red, so the plates read as dark maroon
        // on the snow; a little emissive in their own colour makes them pop
        const plateMat = this.mat(new Color(0.62, 0.16, 0.14), { metalness: 0.25, gloss: 0.55,
            emissive: new Color(0.62, 0.16, 0.14), emissiveIntensity: 0.2 });
        const pedestalMat = this.mat(new Color(0.25, 0.27, 0.29), { metalness: 0.3, gloss: 0.4 });
        // EVERY SPOT CARRIES THE SURFACE IT STANDS ON. A plate is placed 1.75 m above its own
        // floor, not 1.75 m above y = 0: the pit's floor boards sit nine metres down, and a
        // fixed height would leave them hanging in the air over the terraces.
        const spots = (this.mapVariant === 5) ? [
            // four on the rim, behind the rim cover blocks
            [-12, -26, 0], [12, -26, 0], [-12, 26, 0], [12, 26, 0],
            // four on the pit floor, between the four pit-floor cover blocks
            [0, -5.5, -9], [0, 5.5, -9], [-5.5, 0, -9], [5.5, 0, -9]
        ] : (this.mapVariant === 7) ? [
            // PORT: four in the corridors, four in the middle. The corridors are the 6.06 m
            // gaps between the container columns, so their centres are -25.75, -17.25, -8.75,
            // 0, 8.75, 17.25, 25.75; each plate stands clear of a row by 2 m.
            [-25.75, -20, 0], [25.75, -20, 0], [-8.75, 16, 0], [8.75, 16, 0],
            // the middle: the only open cells in the z = -1.6 row are x -13 and +13, each
            // 2.44 x 12.2, so the four middle plates sit two in each.
            [-13, -4, 0], [13, -4, 0], [-13, 2, 0], [13, 2, 0]
        ] : [
            [-6, -24, 0], [2, -24, 0], [10, -24, 0],
            [-18, -8, 0], [18, -8, 0],
            [-10, 12, 0], [10, 12, 0], [0, 16, 0]
        ];
        for (let i = 0; i < this.targetCount; i++) {
            const s = spots[i % spots.length];
            const baseY = s[2] || 0;
            if (!this.usingMap) this.box(this.world, 'Pedestal' + i, [s[0], baseY + 0.5, s[1]], [0.9, 1.0, 0.9], pedestalMat);
            const plate = new Entity('Target' + i);
            plate.addComponent('render', { type: 'box', material: plateMat.clone(), castShadows: false });
            plate.setPosition(s[0], baseY + 1.75, s[1]);
            plate.setLocalScale(1.1, 1.5, 0.35);
            this.world.addChild(plate);
            const box = {
                min: new Vec3(s[0] - 0.55, baseY + 1.0, s[1] - 0.18),
                max: new Vec3(s[0] + 0.55, baseY + 2.5, s[1] + 0.18)
            };
            const t = {
                entity: plate, box, hp: 100, dead: false, flash: 0,
                baseColor: new Color(0.62, 0.16, 0.14)
            };
            t.onDeath = () => {
                t.dead = true;
                t.entity.enabled = false;
                this.kills++;
                this.score += 100;
                this.teamScore.A++;
                this.updateHud();
                this.addKill('YOU', 'TARGET');
                this.checkMatchEnd();
                setTimeout(() => {
                    t.hp = 100; t.dead = false; t.entity.enabled = true;
                    if (t.entity.render) t.entity.render.material.diffuse = t.baseColor.clone();
                }, this.targetRespawn * 1000);
            };
            this.targets.push(t);
        }
    }

    // ------------------------------------------------------------- player
    buildPlayer() {
        const player = new Entity('Player');
        player.setPosition(0, 0, 17);
        this.app.root.addChild(player);
        this.player = player;

        const camera = new Entity('Camera');
        camera.addComponent('camera', {
            clearColor: new Color(0.66, 0.73, 0.82),
            fov: 78,
            nearClip: 0.05,
            farClip: 600
        });
        camera.camera.toneMapping = TONEMAP_ACES;
        this.buildSky(camera);
        // EXPOSURE IS THE ONLY KNOB THAT SCALES THE SKY ENVIRONMENT, and the environment is
        // what makes the shade: the audit proved scene.ambientLight reaches no shader at all
        // (0 and full white rendered identically). Measured shade was 80.5/255 at exposure
        // 0.72, so 0.50 puts it near 56, inside the 45-60 band. The sun is raised by the same
        // factor so the sunlit snow stays at its measured 170-180, and the sky picture is
        // multiplied back up by the same ratio - skyboxIntensity scales only the skybox
        // colour, so the sky he approved keeps exactly the brightness it has now.
        const EXPOSURE = 0.50;
        this.app.scene.exposure = EXPOSURE;
        this.app.scene.skyboxIntensity = 0.72 / EXPOSURE;
        const camRig = new Entity('CameraRig');
        player.addChild(camRig);
        this.camRig = camRig;
        camera.setLocalPosition(0, 1.68, 0);
        camRig.addChild(camera);
        this.camera = camera;

        // --- viewmodel pass -------------------------------------------------
        // The gun is drawn by its own camera on its own layer, with a tiny near
        // plane and a cleared depth buffer, after the world. That is what stops
        // the viewmodel from clipping into walls and lets it be scaled honestly
        // in metres instead of being shrunk until it stops intersecting the map.
        // ONE VIEWMODEL LAYER, EVEN IF THIS PATH RUNS TWICE. The audit saw World, Immediate
        // and Viewmodel each registered twice; a duplicate layer means the same geometry is
        // submitted twice, which on a phone is the whole frame budget.
        let vmLayer = null;
        try { vmLayer = this.app.scene.layers.getLayerByName('Viewmodel'); } catch (e) { }
        if (!vmLayer) {
            vmLayer = new Layer({ name: 'Viewmodel' });
            this.app.scene.layers.push(vmLayer);
        }
        this.vmLayer = vmLayer;
        // the main camera draws everything except the viewmodel layer
        const allLayers = this.app.scene.layers.layerList || [];
        const worldIds = allLayers.filter((l) => l.id !== vmLayer.id).map((l) => l.id);
        camera.camera.layers = worldIds.length ? worldIds : [0];

        const vmCamera = new Entity('ViewModelCamera');
        vmCamera.addComponent('camera', {
            fov: 60,
            nearClip: 0.01,
            farClip: 10,
            clearColorBuffer: false,
            clearDepthBuffer: true,
            priority: 1,
            layers: [vmLayer.id]
        });
        vmCamera.camera.toneMapping = TONEMAP_ACES;
        const vmKey = new Entity('ViewModelKey');
        vmKey.addComponent('light', { type: 'directional', color: new Color(1, 0.97, 0.92), intensity: 2.1, castShadows: false, layers: [vmLayer.id] });
        vmKey.setEulerAngles(35, 25, 0);
        vmCamera.addChild(vmKey);
        const vmFill = new Entity('ViewModelFill');
        vmFill.addComponent('light', { type: 'directional', color: new Color(0.72, 0.8, 0.95), intensity: 1.0, castShadows: false, layers: [vmLayer.id] });
        const vmAmb = new Entity('ViewModelAmbient');
        vmAmb.addComponent('light', { type: 'omni', color: new Color(0.75, 0.8, 0.9), intensity: 0.5, castShadows: false, layers: [vmLayer.id] });
        vmAmb.setLocalPosition(0.3, -0.1, -0.5);
        vmCamera.addChild(vmAmb);
        vmFill.setEulerAngles(-20, 200, 0);
        vmCamera.addChild(vmFill);
        vmCamera.setLocalPosition(0, 1.68, 0);
        player.addChild(vmCamera);
        this.vmCamera = vmCamera;

        // group the viewmodel hangs off: the rig's eye sits 64.3 Source units
        // above the model origin, which at 0.0254 is 1.63 m
        const vmGroup = new Entity('ViewModelGroup');
        // the rig's weapon is offset behind its origin and its barrel runs along
        // the rig's +Y; a half turn about Y brings the whole gun in front of the
        // camera with the muzzle down -Z, where the camera looks
        vmGroup.setLocalEulerAngles(0, 180, 0);
        vmGroup.setLocalPosition(0, 0, 0);
        vmGroup.setLocalScale(1, 1, 1);
        vmCamera.addChild(vmGroup);
        this.vmGroup = vmGroup;


        player.addComponent('script');
        this.mv = player.script.create(PlayerMovement);
        this.mv.setCamera(camera);

        this.viewMode = 'first';
        // FIRST PERSON IS THE ONLY PLAYER VIEW. He asked for third person to be taken out of the
        // game: the button is gone from the HUD and this refuses the switch unless the debug flag is
        // in the URL, so the audit can still judge a pose from outside. The body is hidden from the
        // LOCAL camera only - the rigged body entity still exists, still poses, and its contact
        // shadow still draws, so an online friend is never shooting at an invisible man.
        this.debugCam = /[?&]debugcam=1/.test(location.search);
        this.setView = (mode) => {
            // THIRD PERSON IS REACHABLE NOW. This refused the request unless the page carried
            // ?debugcam=1, so the on-screen VIEW button could not change anything for a normal
            // player - it was a dead control that also hid the fact that the body was a grey
            // mannequin. The body is the SWAT rig now, so the view opens. ?view=first forces the
            // old behaviour for anyone who wants it.
            this.viewMode = mode;
            if (mode === 'third') {
                // over-the-right-shoulder, the way CoD frames it: the camera
                // sits right of his spine so his body reads left of centre and
                // the middle of the screen stays clear
                // THE CAMERA WAS IN FRONT OF HIM. The rig sat at +2.9 on the player's own +Z, and
                // his forward is +Z (measured: velocity (0,1) against forward (0,1), dot +1.00),
                // so the camera was 2.8 m on his LEADING side, dot +0.98 - he was watching himself
                // from the front, which reads exactly as "الشخصية معكوسة, ماشه بضهرها", and it is
                // why the weapon looked wrong to him: he was looking down the muzzle. Behind him
                // is -Z, and the rig turns 180 so the camera still looks the way he travels.
                // BEHIND HIM MEANS -Z, AND NO YAW ON THE RIG. The rig's yaw turns its own
                // position offset with it, so moving to -2.9 and turning 180 put the camera back
                // in front - measured again at +0.98 after that first attempt. The camera's
                // ORIENTATION is written every frame by the movement script in world space, so the
                // rig only decides where the camera sits. Offset -2.9, rig pitch kept at -6 because
                // that value is also the signal the camera code uses to know it is in third person.
                // MEASURED, NOT ASSUMED. The rig sits on the player's +Z and the player's forward
                // (its -Z) is the way he travels, so +2.9 IS behind him - this is the value the
                // build always had. The -2.9 shipped in v449/v451 put the camera on the side his
                // chest faces: measured on the served page, (camera - player) read (0.55, 0, -3.08)
                // against a body forward of (0, 0, -1), dot +1.00, i.e. in front of him. Reverted.
                // What IS wrong is the reading of "he walks backwards": the body's own forward and
                // the entity's forward both measure (0, 0, -1), so the mesh is not mirrored either.
                this.camRig.setLocalPosition(0.55, 0.05, 2.9);
                this.camRig.setLocalEulerAngles(-6, 0, 0);
                if (this.vmGroup) this.vmGroup.enabled = false;
                if (this.vmCamera) this.vmCamera.enabled = false;
                // the procedural viewmodel hangs off the main camera entity, so it
                // would keep drawing through the world pass: hide it explicitly
                if (this.wp && this.wp.vm) this.wp.vm.enabled = false;
                if (this.character) this.character.enabled = true;
                this._setOwnBodyVisible(true);
                try { this._submitTpRifle(true); } catch (e) { }
                try { this._hideFpGun(true); } catch (e) { }
            } else {
                this.camRig.setLocalPosition(0, 0, 0);
                this.camRig.setLocalEulerAngles(0, 0, 0);
                if (this.vmGroup) this.vmGroup.enabled = true;
                if (this.vmCamera) this.vmCamera.enabled = true;
                if (this.wp && this.wp.vm) this.wp.vm.enabled = true;
                if (this.character) this.character.enabled = false;
                this._setOwnBodyVisible(false);
                try { this._submitTpRifle(false); } catch (e) { }
                try { this._hideFpGun(false); } catch (e) { }
            }
        };
        this.toggleView = () => this.setView(this.viewMode === 'first' ? 'third' : 'first');
        // HIS OWN LIMBS WERE IN THE LENS, and three attempts missed them because every one of
        // them walked a PATH. The live tree is
        //   /Untitled/Player/RiggedSoldier/Human_DummyModel_M/HumanM_BodyMesh
        // with an `Untitled` root above and a `RiggedSoldier` node below, so no path string ever
        // matched. This matches on the ENTITY NAME and on a direct reference instead, and it says
        // out loud how many mesh instances it touched and whether each one ended up hidden.
        this._setOwnBodyVisible = (on) => {
            const SKIP = /viewmodel|vm_|kevrifle|assaultrifle|muzzleflash|muzzlelight/i;
            const targets = [];
            const push = (e) => { if (e && e.render && e.render.meshInstances && e.render.meshInstances.length) targets.push(e); };
            // (a) the body we built, by direct reference - a reference cannot go stale on a rename
            if (this._riggedBody) {
                const walkRef = (e) => { if (SKIP.test(e.name || '')) return; if (/HumanM_BodyMesh/i.test(e.name || '')) push(e); e.children.forEach(walkRef); };
                try { walkRef(this._riggedBody); } catch (e) { }
            }
            // (b) the whole scene, by name - belt and braces, in case the body hangs off something else
            try {
                this.app.root.find((e) => {
                    if (!SKIP.test(e.name || '') && /HumanM_BodyMesh/i.test(e.name || '')) push(e);
                    return false;
                });
            } catch (e) { }
            // (c) the procedural body, which is a different shape
            try { if (this.character && this.character.render) push(this.character); } catch (e) { }
            // (d) THE KNIGHT BODY AND THE RIFLE IT CARRIES. This function was written before that
            // body existed, so first person hid the Kevin rig and left the knight standing at the
            // camera with his own rifle in his right hand - 43 cm to the right, 57 cm up, which is
            // the weapon he sees beside him when he looks up. The rifle hangs off the body, so one
            // walk covers both. Hiding it here is local only: his friend renders a clone of
            // this.character, not this body, so this cannot make him invisible to anyone.
            try {
                if (this._knight && this._knight.body) {
                    const addKnight = (e) => { push(e); e.children.forEach(addKnight); };
                    addKnight(this._knight.body);
                }
            } catch (e) { }
            const seen = new Set();
            let n = 0; const flags = [];
            for (const e of targets) {
                for (const mi of e.render.meshInstances) {
                    if (seen.has(mi)) continue;
                    seen.add(mi);
                    mi.visible = on;
                    n++;
                    flags.push(mi.visible);
                }
            }
            window.DUST_DIAG = window.DUST_DIAG || {};
            window.DUST_DIAG.ownBodyMeshes = n;
            window.DUST_DIAG.ownBodyFlags = flags;
            window.DUST_DIAG.ownBodyHidden = on ? 0 : n;
            // LOUD, BECAUSE FOUR ATTEMPTS SAID THEY WORKED. 0 means the walk found nothing.
            console.log('ownBodyHidden: ' + n + ' meshInstances, visible=' + JSON.stringify(flags));
            if (!on && (n === 0 || flags.some((f) => f))) console.warn('ownBodyHidden FAILED: ' + n + ' found, flags ' + JSON.stringify(flags));
            return n;
        };

        // ?camfreeze=1 SWAPS IN A SECOND CAMERA instead of fighting the one the game
        // drives. The debug camera is a world-space entity with its own camera
        // component and the player's camera component is switched off, so nothing can
        // pull it back behind his back. Position it from the URL:
        //   ?camfreeze=1&campos=x,y,z&camlook=x,y,z
        // Dev only: without the flag none of this runs and what he sees is untouched.
        if (/[?&]camfreeze=1/.test(location.search)) {
            try {
                const q = new URLSearchParams(location.search);
                const num = (v, d) => { const n = parseFloat(v); return isFinite(n) ? n : d; };
                const P = (q.get('campos') || '').split(',').map(Number);
                const L = (q.get('camlook') || '').split(',').map(Number);
                const Vec = this.camera.getPosition().constructor;
                const dbg = new Entity('DebugCam');
                dbg.addComponent('camera', { fov: 55, nearClip: 0.05, farClip: 500, clearColor: this.app.scene.fog ? this.app.scene.fog.color : undefined });
                this.app.root.addChild(dbg);
                dbg.setPosition(num(P[0], 0), num(P[1], 2), num(P[2], 4));
                if (L.length === 3 && L.every((n) => isFinite(n))) dbg.lookAt(new Vec(L[0], L[1], L[2]));
                if (this.camera && this.camera.camera) this.camera.camera.enabled = false;
                this._debugCam = dbg;
            } catch (e) { console.warn('camfreeze skipped', e && e.message); }
        }

        camera.addComponent('script');
        this.wp = camera.script.create(Weapon);
        // hit feedback sits beside the weapon: one pool, built once, used by every shot
        this.fx = new Fx(this.app, this.camera);
        this.fx.init();
        this.wp.fx = this.fx;
        this.wp.setMovement(this.mv);
        this.wp.setWorld(this.targets, this.solids);
        this.wp.onShot = () => {
            this.lastShotAt = performance.now();
            this._engaged = true;
            this.updateHud();
            if (this.playVmClip) this.playVmClip(1, 0.18);
        };
        // the reload timer used to refill the mag in silence, so the counter sat
        // on 0/30 until the next shot
        this.wp.onReloaded = () => this.updateHud();
        this.wp.onWeaponChange = () => this.updateHud();
        this.wp.onSwapStart = () => this.updateHud();
    }

    // ------------------------------------------------------------- asset slots
    initTouch() {
        const mount = () => {
            if (this.touch) return;
            this.touch = initTouchControls(this.mv, this.wp, this.app);
            // a freshly mounted layer is laid out from defaults; push the stored
            // settings into it here so a reload honours every flag, not just the
            // ones that happen to survive the boot order
            if (window.DUST_APPLY_SETTINGS) window.DUST_APPLY_SETTINGS();
            if (this.hud && this.hud.hint) this.hud.hint.style.display = 'none';
            // the ammo pill keeps CoD's place at the bottom centre-right: it is
            // outside the fire thumb's cluster and clear of the weapon
            // the card owns the screen until he taps: the buttons used to be
            // drawn over "tap to play"
            if (this.touch) this.touch.style.display = 'none';
            document.body.classList.add('dust-touch-on');
        };
        const unmount = () => {
            if (!this.touch) return;
            if (this.touch.removeLayer) this.touch.removeLayer(); else this.touch.remove();
            this.touch = null;
            document.body.classList.remove('dust-touch-on');
            if (this.hud && this.hud.hint) this.hud.hint.style.display = '';
        };
        this.enableTouch = mount;
        this.showTouch = () => { if (this.touch) this.touch.style.display = ''; };
        this.disableTouch = unmount;
        this.toggleTouch = () => { if (this.touch) unmount(); else mount(); };

        if (isTouchDevice()) mount();

        // Belt and braces: the first real touch anywhere mounts the layer even if
        // every detection signal missed. Capture phase so nothing swallows it.
        window.addEventListener('pointerdown', (e) => {
            if (e.pointerType === 'touch' || e.pointerType === 'pen') mount();
        }, { capture: true });
        window.addEventListener('touchstart', () => mount(), { capture: true, passive: true });
    }

    applyAssetSlots() {
        // THE TWO CHARACTER MODELS GO IN AFTER THE MAP, NOT BEFORE IT. fennec.glb (6.0 MB decoded)
        // and velikan.glb (7.6 MB) are 7.5 MB of a 17.1 MB load, and neither the menu nor the yard
        // needs them to draw. They used to be fetched in the same parallel batch as the map, so the
        // splash waited on all of it. Now the map and the props go first, the splash lifts on
        // `mapReady` alone, and the two models load behind the menu - off the critical path, with
        // the 90 s ceiling still underneath as the net. Nothing is deleted: the body and the weapon
        // are the same files, loaded later.
        const all = ASSET_SLOTS;
        const onSlot = (kind, entity, opts) => {
            if (kind === 'viewmodel') {
                if (this.vmGroup) {
                    this.vmGroup.addChild(entity);
                    entity.setLocalPosition(0, 0, 0);
                    entity.setLocalScale(1, 1, 1);
                    entity.setLocalEulerAngles(0, 0, 0);
                    // the rig ships the weapon together with the shooter's arms,
                    // gloves and a kneepad. First person wants the weapon only.
                    // hide by material, not node name: the arm, glove and
                    // kneepad meshes hang off nodes with names that do not
                    // mention them, but every weapon mesh carries a
                    // weapon_vm_* material
                    // THE ARMS ARE PART OF THE WEAPON, and they were being thrown away
                    // with the junk. This rig ships the rifle, the shooter's two arms, a
                    // glove and a kneepad from a different outfit in one prefab, all
                    // skinned to the same bind pose - so the arms land on the grip by
                    // themselves the moment they are allowed to draw. The old rule here
                    // was "draw it if the material says weapon", which kept the gun and
                    // deleted the hands: first person was a rifle floating with nothing
                    // holding it, which is exactly what he kept pointing at.
                    // The kneepad stays off: it is not his arm and drawing it reads as a
                    // bug, not as a body.
                    // THE SLEEVE MESH IS THE TWO BLUE PILLOWS. viewmodel_arms_otter_3_3
                    // is a FULL arm including the shoulder, and its nearest geometry
                    // reaches 0.12 m BEHIND the eye, so at any viewmodel distance the
                    // shoulder fills the bottom of the picture as a slab of fabric. The
                    // forearm and the hand come from the other two meshes, so the sleeve
                    // is dropped and the arm still reads as an arm: a bare forearm
                    // coming in from the lower left with a gloved hand on the grip.
                    // A near plane does not solve it - the sleeve's visible part reaches
                    // as far forward as the skin does (measured 0.38 m), so clipping
                    // close geometry cuts the arm and leaves the slab.
                    // HE LOOKED AT BOTH AND PICKED THIS ONE. The full arm, sleeve and
                    // all, is what he wants - "it looked good like that, leave it
                    // exactly like that" - so the shoulder mesh stays in and the arms
                    // are frozen from here unless he says otherwise. Measurements that
                    // argue with his eye lose; that is written down so the next run does
                    // not re-litigate it.
                    const KEEP = /weapon|viewmodel_arms|arm_skintone|crowfoot_glove/i;
                    const DROP = /kneepad/i;
                    const strip = (e) => {
                        if (e.render) {
                            const names = e.render.meshInstances.map((mi) => (mi.material && mi.material.name) || '');
                            const keep = names.some((n) => KEEP.test(n)) && !names.some((n) => DROP.test(n));
                            e.render.enabled = keep;
                        }
                        e.children.forEach(strip);
                    };
                    strip(entity);
                    // the weapon runs along the rig's +Y: a quarter turn about X
                    // lays the barrel down -Z, where the camera looks
                    entity.setLocalEulerAngles(-90, 0, 0);
                    // the model's meshes are born on the world layer; the viewmodel
                    // camera only draws the viewmodel layer, so move every mesh
                    const vmId = this.vmLayer.id;
                    const setLayers = (e) => {
                        if (e.render) { e.render.layers = [vmId]; }
                        e.children.forEach(setLayers);
                    };
                    setLayers(entity);
                    // glTF defaults metallicFactor to 1 and this scene has no
                    // environment map, so every metal part resolves to black.
                    // Clamp metalness so the baked texture reads.
                    const fixMat = (e) => {
                        if (e.render) {
                            for (const m of e.render.meshInstances) {
                                const mat = m.material;
                                if (mat && 'metalness' in mat) {
                                    mat.metalness = 0.25;
                                    mat.gloss = 0.55;
                                    mat.update();
                                }
                            }
                        }
                        e.children.forEach(fixMat);
                    };
                    fixMat(entity);
                    this.fitViewmodel(entity);
                    // THE SECOND WRITER, REMOVED. This loop hid every vm child that was not the
                    // muzzle flash, and it runs when the viewmodel asset arrives - which can be
                    // AFTER a weapon model is attached, so it disabled the model itself. The
                    // weapon script owns this now, by identity, in one place.
                    if (this.wp && this.wp.hideProceduralParts) { try { this.wp.hideProceduralParts(); } catch (e) { } }
                    this.viewmodelEntity = entity;
                    this.mountHeldWeapon();
                    this.setupMagazine();
                    // ONE HAND ACROSS EVERY WEAPON, behind ?arms=base until he has seen
                    // it: swapping the milsim arm for the base male one leaves a bare
                    // pale forearm under the glove, which is a look he has to choose,
                    // not one I should put on his screen unasked.
                    try {
                        if (new URLSearchParams(location.search).get('arms') === 'base') this.applySharedArms();
                    } catch (e) { }
                    // the reload hand: key poses solved once, here, not every frame
                    this.setupReloadArm();
                }
            } else if (kind === 'character') {
                // THE BOTS COME FIRST, WHATEVER BODY THE PLAYER GETS. This early return used to
                // skip the flag below, so with ?rig=1 the match spawned no bots at all and he
                // played on an empty map - the body swap hid the enemies, not just his own body.
                // The flag is set before the branch so it cannot be skipped again.
                this._botsWanted = !/[?&]bots=0/.test(location.search);
                if (CHARACTER.mode === 'rigged') { this._startRiggedCharacter(); return; }
                this.character = entity;
                entity.setLocalPosition(0, 0, 0);        // feet on the floor
                entity.setLocalScale(0.0254, 0.0254, 0.0254);
                // the Velikan rig is Z-up: its tallest axis is Z, so without the
                // X rotation the soldier lies flat on the floor in third person
                entity.setLocalEulerAngles(-90, 180, 0);
                this.player.addChild(entity);
                entity.enabled = (this.viewMode === 'third');
                // the rig ships in an A-pose: drop the arms to the sides so the
                // soldier reads as standing, not as a mannequin on a rack
                this.poseCharacter(entity, true);
                this.setupPlayerWalk();
                this.mountHeldWeapon();
                // bots are the default: he opens one link and lands in a fight.
                // ?bots=0 is the escape hatch that gives the clean range
                // THE BOTS WAIT FOR THE MODE. He picks Deathmatch or Practice on the
                // main screen, so nothing is spawned until startMatch says so.
                this._botsWanted = !/[?&]bots=0/.test(location.search);
            } else if (kind === 'prop' && opts) {
                const p = opts.position || [0, 0, 0];
                const s = opts.scale || 1;
                const sx = Array.isArray(s) ? s[0] : s, sy = Array.isArray(s) ? s[1] : s, sz = Array.isArray(s) ? s[2] : s;
                const b = {
                    min: new Vec3(p[0] - sx / 2, p[1] - sy / 2, p[2] - sz / 2),
                    max: new Vec3(p[0] + sx / 2, p[1] + sy / 2, p[2] + sz / 2)
                };
                // PROPS COLLIDE THROUGH THE VOXEL GRID, NOT THROUGH AN AABB LIST. The
                // old `this.colliders` list is gone: nothing ever created an entry for it,
                // and the player's movement bypassed it on every frame because the voxel
                // path returns first. A prop that needs collision has to be baked into
                // map.vox (see assets/map.vox and the VoxelWorld class).
                this.solids.push(b);   // solids are what the BULLETS raycast against
            } else if (kind === 'targets') {
                for (const t of this.targets) {
                    if (t.entity.render) t.entity.render.enabled = false;
                    const m = entity.clone();
                    m.setPosition(t.entity.getPosition());
                    this.world.addChild(m);
                    t.model = m;
                }
            }
        };
        loadSlots(this.app, {
            map: all.map, props: all.props || [], targets: all.targets || null,
            viewmodel: null, character: null
        }, onSlot);
        // ?slowgear=1 DELAYS THE DEFERRED LOAD ON PURPOSE. The PLAY guard holds a tap when the
        // viewmodel has not arrived; that branch can only be watched if the gear can be made to
        // arrive late, and a branch nobody has seen run is the thing that has cost us tonight.
        const gearDelay = /[?&]slowgear=1/.test(location.search) ? 9000 : 0;
        const loadDeferred = () => {
            if (this._deferredSlots) return;
            this._deferredSlots = true;
            if (gearDelay) { setTimeout(() => this._loadDeferredSlots(onSlot), gearDelay); return; }
            this._loadDeferredSlots(onSlot);
            // PRE-WARM THE MATCH'S SKY BEHIND THE MENU. Chosen now, uploaded by the menu's own draws,
            // so the first frame of the match does not pay for a cubemap it has never seen.
            setTimeout(() => {
                try {
                    this._preSky = this.skySet || pickSky();
                    this.applySkySet(this._preSky);
                    this.app.render();
                } catch (e) { }
                try { this.warmShaders(); } catch (e) { }
            }, 1200);
        };
        const tick = setInterval(() => {
            if (this.mapReady) { clearInterval(tick); loadDeferred(); }
        }, 200);
        // a backstop: if mapReady never comes, the models still load and the ceiling handles the rest
        setTimeout(() => { clearInterval(tick); loadDeferred(); }, 60000);
    }

    // WARM THE SHADERS FROM WHERE THE MATCH WILL BE FOUGHT. The first frames of a match cost 13 s on
    // a software rasteriser with almost no JavaScript in them: that is the renderer compiling a shader
    // and uploading a texture the first time it draws something new, and the menu camera never looks at
    // half of it. This points the camera at the spawn for two frames while the menu is still coming up,
    // so the compile happens where nobody is playing, then puts it back. ?warm=0 turns it off so the
    // two can be A/B'd on one URL.
    warmShaders() {
        if (/[?&]warm=0/.test(location.search)) { window.__dustWarm = { skipped: true }; return; }
        const t0 = performance.now();
        let mats = 0;
        try {
            const cam = this.app.root.findByName('Camera');
            const p = cam ? cam.getPosition().clone() : null;
            const r = cam ? cam.getRotation().clone() : null;
            try {
                const sp = (this.spawn && isFinite(this.spawn.x)) ? this.spawn : { x: 0, z: 0 };
                const y = (this.groundY || 0) + 1.68;
                if (cam) { cam.setPosition(sp.x, y, sp.z); cam.setEulerAngles(0, 0, 0); }
                this.app.render();
                this.app.render();
            } catch (e) { }
            try { if (cam && p) { cam.setPosition(p); cam.setRotation(r); } } catch (e) { }
            const seen = new Set();
            for (const rc of this.app.root.findComponents('render')) {
                for (const mi of rc.meshInstances) { if (mi.material && !seen.has(mi.material)) { seen.add(mi.material); mats++; } }
            }
        } catch (e) { }
        window.__dustWarm = { mats: mats, ms: +(performance.now() - t0).toFixed(1) };
        return window.__dustWarm;
    }

    _loadDeferredSlots(onSlot) {
        const all = ASSET_SLOTS;
        loadSlots(this.app, {
            viewmodel: all.viewmodel, character: all.character,
            props: [], targets: null
        }, onSlot);
        // THE RIGGED CHARACTER USED TO START FROM THE character SLOT'S CALLBACK, and that slot is now
        // empty because its only asset was velikan.glb - a file nothing draws that could hold the gate
        // at 99 percent with game.character false. Without this call the player would have no body and
        // the match no bots, which is the v604 fault in a new place, so the start is called here.
        if (CHARACTER.mode === 'rigged' && !all.character) {
            this._botsWanted = !/[?&]bots=0/.test(location.search);
            try { this._startRiggedCharacter(); } catch (e) { console.warn('rigged start', e && e.message); }
        }
    }

    // THE HARNESS'S BODY PREP, WHICH THE SPAWN PATH NEVER DID. bot-test.html normalises skinned
    // nodes, assigns the World layer, REGISTERS the mesh instances with that layer and gives every
    // render its OWN SKIN INSTANCE before it judges a model. The game did the first two and neither
    // of the last two. A container instantiated three times shares one skin instance until
    // _cloneSkinInstances runs, so three bots can draw one skeleton's pose wherever that skeleton
    // happens to sit - measured tonight as a bot's camo arm filling the camera while its holder
    // stood 4.2 m away, and as a body whose bones read toe-above-head because the instance being
    // drawn was not the one being measured. This is the same fix as the harness, in the game.
    _prepSkinnedBody(body) {
        const app = this.app;
        try {
            body.forEach((e) => {
                const r = e.render;
                if (!r || !r.meshInstances || !r.meshInstances.length) return;
                let sk = false;
                for (const mi of r.meshInstances) { if (mi.mesh && mi.mesh.skin) sk = true; }
                if (!sk) return;
                e.setLocalScale(1, 1, 1); e.setLocalPosition(0, 0, 0); e.setLocalEulerAngles(0, 0, 0);
            });
        } catch (e) { }
        const world = app.scene.layers.getLayerByName('World');
        const mis = [];
        try {
            body.forEach((e) => {
                const r = e.render;
                if (!r || !r.meshInstances || !r.meshInstances.length) return;
                if (world) { try { r.layers = [world]; } catch (err) { } }
                for (const mi of r.meshInstances) { if (world) mi.layer = world; mi.visible = true; mis.push(mi); }
            });
        } catch (e) { }
        try {
            if (world && mis.length) {
                const missing = mis.filter((mi) => world.meshInstances.indexOf(mi) < 0);
                if (missing.length) world.addMeshInstances(missing, false);
            }
        } catch (e) { }
        try {
            body.forEach((e) => {
                const r = e.render;
                if (r && r.meshInstances && r.meshInstances.length && typeof r._cloneSkinInstances === 'function') {
                    try { r._cloneSkinInstances(); } catch (err) { }
                }
            });
        } catch (e) { }
        try { app.root.syncHierarchy(); } catch (e) { }
    }

    // STAND THE BOT UP IN THE ORDER THE HARNESS DOES IT: normalise the skinned mesh nodes, take
    // ownership of the render state, then put the Z-up correction on a wrapper above the body.
    // Everything waits for the render component to actually have mesh instances; before that every
    // pass is a silent no-op, which is what the last five builds were doing.
    // THE RIFLE'S SIZE IS A WORLD SIZE, NOT A LOCAL ONE. kev-rifle.glb is 0.76 m at world scale 1,
    // which is what a soldier should carry, so the local scale is whatever makes its world scale 1
    // given the hand it hangs from - recomputed whenever the body is re-fitted, because the fit
    // changes the hand's world scale and a local number worked out before it is stale by the same
    // factor. Read off the live v707 match: local 10.42 against a hand at 0.096 gave world scale
    // 0.13, a 1 cm rifle, and a bot with nothing in his hands.
    _sizeBotRifle(body) {
        const r = body && body._botRifle;
        if (!r || !r.parent) return null;
        const ss = r.parent.getWorldTransform().getScale();
        if (!(ss.x > 0)) return null;
        const k = 1 / ss.x;
        r.setLocalScale(k, k, k);
        body._botRifleWorld = +k.toFixed(3);
        return k;
    }

    _standSkinnedBot(holder, body, i) {
        const norm = () => {
            let n = 0;
            try {
                body.forEach((e) => {
                    const r = e.render;
                    if (!r || !r.meshInstances || !r.meshInstances.length) return;
                    let sk = false;
                    for (const mi of r.meshInstances) { if (mi.mesh && mi.mesh.skin) sk = true; }
                    if (!sk) return;
                    e.setLocalScale(1, 1, 1);
                    e.setLocalPosition(0, 0, 0);
                    e.setLocalEulerAngles(0, 0, 0);
                    n++;
                });
            } catch (e) { }
            return n;
        };
        // the normalisation changes the drawn size, so the measured fit has to run again after it
        const refit = () => {
            let pass = 0;
            const one = () => {
                try {
                    const hb = body.findByName('head_end') || body.findByName('head') || body.findByName('mixamorig:Head');
                    const tb = body.findByName('toe.L') || body.findByName('foot.L')
                        || body.findByName('mixamorig:LeftToeBase') || body.findByName('mixamorig:LeftFoot');
                    if (hb && tb) {
                        this.app.root.syncHierarchy();
                        const span = Math.abs(hb.getWorldTransform().getTranslation().y - tb.getWorldTransform().getTranslation().y);
                        // a body that is not upright measures almost nothing vertically; a fit off
                        // that number would blow it up, so the step is clamped and it converges
                        if (span > 0.05 && Math.abs(span - 1.78) > 0.04) {
                            const k = Math.min(5, Math.max(0.2, 1.78 / span));
                            const cur = holder.getLocalScale();
                            holder.setLocalScale(cur.x * k, cur.y * k, cur.z * k);
                            holder._botStandFit = { measured: +span.toFixed(3), fit: +k.toFixed(4), pass };
                        }
                    }
                } catch (e) { }
                // THE RIFLE WAS SIZED AGAINST A HAND THAT THEN MOVED. Its local scale was set to the
                // inverse of the hand's world scale at spawn, and the fit above changes that scale
                // afterwards, so the rifle came out at 1 cm and the bot looked empty-handed. Re-size
                // it against the live hand on every pass.
                try { this._sizeBotRifle(body); } catch (e) { }
                if (++pass < 6) requestAnimationFrame(one);
            };
            requestAnimationFrame(one);
        };
        const stand = () => {
            if (norm() === 0) return false;
            try { this._prepSkinnedBody(body); } catch (e) { }
            // the clip drives the body's own root node, so the correction lives on a wrapper the
            // animation cannot touch
            try {
                let pose = holder.findByName('BotPose' + i);
                if (!pose) { pose = new Entity('BotPose' + i); holder.addChild(pose); }
                pose.addChild(body);
                pose.setLocalPosition(0, 0, 0);
                // THE WRAPPER IS WHAT ACTUALLY OWNS THE BODY'S ORIENTATION, and it carried a 180
                // that the body does not want. Measured on the served v747: with the wrapper at
                // (-90, 180, 0) and the body's own local rotation at 0,0,0 - the normalise pass
                // below sets every skinned node, the body root included, back to zero, so the
                // body's own euler is NOT the control - a bot's world yaw read exactly MINUS its
                // holder's yaw. The holder aimed at the player and the body pointed the other way.
                // That is the "shoots with his back to me" report, and it is why changing the
                // body's own euler in v738 did not hold: this line overwrote the effect at spawn.
                pose.setLocalEulerAngles(-90, 0, 0);
            } catch (e) { console.warn('bot pose wrapper', e && e.message); }
            try { this._sizeBotRifle(body); } catch (e) { }
            refit();
            return true;
        };
        if (stand()) return;
        let tries = 0;
        const again = () => {
            if (stand()) return;
            if (++tries < 90) requestAnimationFrame(again);
        };
        requestAnimationFrame(again);
    }

    // ------------------------------------------------------------- bots
    // Optional opposition behind ?bots=1, so the plain URL stays a clean range
    // and a broken bot can never break the link that ships. Small on purpose:
    // they walk at him, stop, shoot with a hit chance, die to his hits and come
    // back. No navmesh, no cover, no squads.
    // ------------------------------------------------------------ match lifecycle
    // One place that starts a round and one that leaves it. Before this there was no
    // way out of a match at all: no pause, no exit, and the front end was a card he
    // tapped once on the way into a fight.
    startMatch(mode) {
        // ?prone=1 ALSO TAKES AT THE MATCH, not only on the first stepped frame: the menu has no rig
        // stepping yet, so the seed waited until play and the audit saw him standing at the menu.
        try { if (/[?&]prone=1/.test(location.search) && this.mv && this.mv.setStance) this.mv.setStance(2); } catch (e) { }
        // WHERE THE TEN SECONDS GO. A match start freezes the screen for 10-20 s on both a first and
        // a second start in the same session, so it is per-match work and not a one-time upload.
        // These marks name each step instead of guessing at it; the array is kept ACROSS starts so a
        // first and second start can be diffed, and every entry carries a count where a loop runs.
        const _p0 = performance.now(); let _pt = _p0;
        this._phases = window.__dustStartPhases = window.__dustStartPhases || [];
        const mark = (name, extra) => {
            const n = performance.now();
            const row = { start: Math.round(_p0), name: name, ms: +(n - _pt).toFixed(1) };
            if (extra) Object.assign(row, extra);
            this._phases.push(row); _pt = n;
        };
        mark('enter');
        this.mode = mode || 'dm';
        this._exited = false;
        // A NEW MATCH RE-ROLLS THE SKY. It happens here, at the top, so the light, the fog and
        // the atlas all belong to the sky he is about to play under rather than the last one.
        // THE SKY IS ALREADY UP. The photo sky is a 1.4 MB HDR that decodes and uploads as a cubemap,
        // and re-rolling it at every match start put that upload on the first frames of play - the
        // 14.5 s frame with zero bots in it. It is now chosen and uploaded once, behind the menu, and
        // a match reuses it; a new sky is picked for the NEXT load, not for the next match.
        try { this.applySkySet(this._preSky || this.skySet || pickSky()); } catch (e) { console.warn('sky reroll skipped', e && e.message); }
        mark('sky');
        // the pause card's own gate reads this: no match, no pause card
        this._matchStarted = true;
        // A NEW MATCH STARTS WITH ITS OWN NUMBERS. Score, kills and deaths are the match's,
        // not the session's: they were only ever initialised once, so a new match opened on
        // the last match's total (500 and 3 seen). Health reset and these did not, which made
        // the HUD present a session total as a match score.
        this.score = 0;
        this.kills = 0;
        this.deaths = 0;
        // A MATCH HAS A SHAPE: two teams, a score to reach and a clock. Without these the
        // loop was endless by construction - nothing to win, nothing to lose, no finish.
        this.teamScore = { A: 0, B: 0 };
        this._matchOver = false;
        this._matchEndsAt = performance.now() + MATCH_TIME_MS;
        try { if (this.hud && this.hud.endCard) this.hud.endCard.style.display = 'none'; } catch (e) { }
        try {
            document.body.classList.remove('match-over');
            const boot = document.getElementById('boot');
            if (boot) boot.style.pointerEvents = '';
        } catch (e) { }
        try { if (this.hud && this.hud.matchLine) this.hud.matchLine.style.display = ''; } catch (e) { }
        try { this.updateMatchHud(); } catch (e) { }
        // A NEW MATCH STARTS AT FULL HEALTH. Health was only reset on respawn, so
        // starting a fresh round carried the last round's damage in (74 seen).
        this.health = 100;
        try { this.updateHud(); } catch (e) { }
        this.paused = false;
        this._menuOpen = false;
        // NO BOTS IN AN ONLINE MATCH, WHATEVER ROUTE STARTED IT. _netStart disabled the bots that
        // already existed, but a match started after the link came up spawned a fresh set right here -
        // two phones each running their own bots in a duel. The gate is the network being on, not
        // whether the bots happen to exist yet.
        const botsAllowed = !this._netOn && this.mode !== 'practice';
        if (this._bots && this._bots.length) {
            // b.HOLDER, not b.entity: the bot object carries its holder entity under
            // `holder` (the target object is the one with `entity`), so every write to
            // b.entity.enabled was a silent no-op - practice never hid the bots and an
            // exit never hid them either. Caught by asking the page what the holders
            // actually had, not by reading the line.
            for (const b of this._bots) { try { if (b.holder) b.holder.enabled = botsAllowed; } catch (e) { } }
        } else if (this._botsWanted !== false && botsAllowed) {
            this.spawnBots();
            mark('spawnBots', { bots: (this._bots || []).length });
        }
        if (this.armBotsQuiet) this.armBotsQuiet();
        mark('armBots');
        // THE FIRST TWO RENDERS. If the first is seconds and the second is milliseconds, the cost is
        // the renderer preparing what it has never drawn - uploads and pipeline setup - and no amount
        // of restructuring startMatch() would help. If both are similar, it is our scene build.
        try { this.app.render(); } catch (e) { }
        mark('render1');
        try { this.app.render(); } catch (e) { }
        mark('render2');
        try { console.log('match start ' + this.mode); } catch (e) { }
    }

    // ------------------------------------------------------------------ the match
    updateMatchHud() {
        const h = this.hud;
        if (!h || !h.matchLine || !this.teamScore) return;
        const left = Math.max(0, (this._matchEndsAt || 0) - performance.now());
        const m = Math.floor(left / 60000), sec = Math.floor((left % 60000) / 1000);
        h.matchLine.textContent = this.teamScore.A + ' - ' + this.teamScore.B + '   ' + m + ':' + String(sec).padStart(2, '0');
        if (h.endScore) h.endScore.textContent = this.teamScore.A + ' - ' + this.teamScore.B;
    }

    // THE SCOREBOARD. CoD opens it mid-match and it tells him who is in the fight, not just
    // what his own score is. Rows come from the bots that actually exist, so it cannot drift
    // from the match the way a hand-written list would.
    updateScoreboard() {
        const h = this.hud;
        if (!h || !h.boardBody) return;
        const side = (team, label) => {
            const rows = ['<div style="letter-spacing:.16em;opacity:.7;margin-bottom:4px;">' + label + '</div>'];
            if (team === 'A') rows.push('<div>YOU</div>');
            for (const b of (this._bots || [])) {
                if ((b.team || 'A') !== team) continue;
                const dead = b.target && b.target.dead;
                rows.push('<div style="opacity:' + (dead ? '.45' : '1') + ';">' + b.name + '</div>');
            }
            return '<div>' + rows.join('') + '</div>';
        };
        h.boardBody.innerHTML = side('A', 'YOUR TEAM') + side('B', 'ENEMY TEAM');
    }

    toggleScoreboard(on) {
        const h = this.hud;
        if (!h || !h.board) return;
        const show = on === undefined ? h.board.style.display !== 'flex' : !!on;
        h.board.style.display = show ? 'flex' : 'none';
        if (show) this.updateScoreboard();
    }

    // A DRAW IS NOT A VICTORY. On the clock at 0-0 the card said VICTORY over a 0-0 scoreboard,
    // which is the same lie as a status line naming a control that is not there. Equal scores
    // say DRAW, and the 0-0 case says DRAW too rather than dressing an empty match as a win.
    _endTitle() {
        const A = (this.teamScore && this.teamScore.A) || 0;
        const B = (this.teamScore && this.teamScore.B) || 0;
        if (A === B) return 'DRAW';
        return A > B ? 'VICTORY' : 'DEFEAT';
    }

    checkMatchEnd() {
        if (ROUND_FREEZE) return;                          // ?roundtime=0: no score end, no clock end
        if (this._matchOver || !this.teamScore) return;
        const over = this.teamScore.A >= MATCH_SCORE_LIMIT || this.teamScore.B >= MATCH_SCORE_LIMIT;
        if (over) this.endMatch(this._endTitle());
    }

    endMatch(title) {
        if (this._matchOver) return;
        this._matchOver = true;
        // THE SIMULATION STOPS. A result screen over a live match is the same lie as a pause
        // card over one, and this time there is nothing to come back to.
        try { this.setPaused(true); } catch (e) { }
        const h = this.hud;
        if (h && h.endCard) {
            if (h.endTitle) h.endTitle.textContent = title || 'MATCH OVER';
            if (h.endScore) h.endScore.textContent = this.teamScore.A + ' - ' + this.teamScore.B;
            h.endCard.style.display = 'flex';
            // ONE LAYER ON TOP, AND THE ONE UNDERNEATH TAKES NO INPUT. The main screen's own
            // buttons were still there beside BACK TO MAIN, so a match could be started from
            // behind the result card.
            try {
                document.body.classList.add('match-over');
                const boot = document.getElementById('boot');
                if (boot) boot.style.pointerEvents = 'none';
            } catch (e) { }
            // PLAY AGAIN, IN THE SAME ROOM. A match ending must not end the room: whoever presses
            // this restarts it for both, with the same six digits and nobody dropped. Created here
            // so the card always has it, next to BACK TO MAIN.
            let again = document.getElementById('match-end-again');
            if (!again) {
                again = document.createElement('button');
                again.id = 'match-end-again';
                again.className = 'item primary';
                again.textContent = 'PLAY AGAIN';
                again.style.cssText = 'margin-top:8px;min-height:44px;font:700 13px ui-monospace,monospace;letter-spacing:.16em';
                if (h.endBack && h.endBack.parentElement) h.endBack.parentElement.insertBefore(again, h.endBack);
                else h.endCard.appendChild(again);
            }
            if (again && !again._wired) {
                again._wired = true;
                let lastA = 0;
                const go = (e) => {
                    if (e) { e.stopPropagation(); if (e.cancelable) e.preventDefault(); }
                    const now = performance.now();
                    if (now - lastA < 500) return;
                    lastA = now;
                    try { this._netSay('restart', {}); } catch (err) { }   // the other phone follows
                    this.restartMatch();
                };
                again.addEventListener('click', go);
                again.addEventListener('touchend', go, { passive: false });
            }
            if (h.endBack && !h.endBack._wired) {
                h.endBack._wired = true;
                // A THUMB IS NOT A MOUSE. This button only ever listened for click, and on his
                // phone a touch does not produce one here - the audit dispatched a real
                // touchstart and touchend on it and the card stayed up with the match still
                // over. Both paths now do the same thing, with the synthesised click that
                // follows a touch swallowed so one press is one exit.
                let lastTouch = 0;
                const leave = (e) => {
                    if (e) { e.stopPropagation(); e.preventDefault(); }
                    const exitBtn = document.getElementById('p-exit');
                    if (exitBtn) exitBtn.click();
                };
                h.endBack.addEventListener('touchend', (e) => { lastTouch = performance.now(); leave(e); }, { passive: false });
                h.endBack.addEventListener('click', (e) => { if (performance.now() - lastTouch < 500) return; leave(e); });
            }
        }
        try { console.log('match over ' + title + ' ' + this.teamScore.A + '-' + this.teamScore.B); } catch (e) { }
    }

    exitToMenu() {
        // THE TEARDOWN OWNS THE VISUAL TOO. Hiding the result card only happened when the next
        // match started, so BACK TO MAIN left a dead DEFEAT panel over the main screen and the
        // only way past it was to start another match. Measured: the exit ran, score and kills
        // reset, and the card stayed at display flex.
        this._matchOver = false;
        try {
            if (this.hud && this.hud.endCard) this.hud.endCard.style.display = 'none';
            if (this.hud && this.hud.board) this.hud.board.style.display = 'none';
            document.body.classList.remove('match-over');
            const boot = document.getElementById('boot');
            if (boot) boot.style.pointerEvents = '';
        } catch (e) { }
        this._exited = true;
        this._matchStarted = false;
        this.paused = true;
        for (const b of (this._bots || [])) { try { if (b.holder) b.holder.enabled = false; } catch (e) { } }
        try { if (this.wp && this.wp.reloading) { this.wp.reloading = false; this.wp.reloadT = 0; } } catch (e) { }
        try { console.log('match exit'); } catch (e) { }
    }

    // ------------------------------------------------------------- bot navigation
    // THE BOTS NEED A PATH, NOT A GUESS. Every heuristic we tried - hold distances, ring
    // candidates, wall sliding - ended the same way: three bots standing behind cover with a
    // solid voxel 0.25 m from the eye and no shot in 180 seconds of match time. So the walkable
    // data that already exists is turned into a grid once, at load, and the bots run A* on it.
    // A cell is walkable when a 0.35 m body fits at the floor height the cell reports.
    buildNav() {
        const vw = this.voxel;
        if (!vw) return;
        const cell = vw.cell || 0.5;
        const R = 0.35;
        const nx = vw.nx, nz = vw.nz;
        const walk = new Uint8Array(nx * nz);
        const height = new Float32Array(nx * nz);
        const t0 = performance.now();
        let count = 0;
        for (let ix = 0; ix < nx; ix++) {
            for (let iz = 0; iz < nz; iz++) {
                const x = vw.minX + (ix + 0.5) * cell;
                const z = vw.minZ + (iz + 0.5) * cell;
                // THE FLOOR NEAR THE YARD, NOT THE HIGHEST THING IN THE COLUMN. Taking the top
                // surface made the grid a patchwork of container roofs and yard cells that could
                // not connect: the search expanded 12,000 cells and never reached a bot 3 m away.
                // A cell only counts if its floor is within 1.5 m of the map's own ground.
                const fy = vw.floorAt(x, this.navRefY + 1.2, z, 3.0);
                if (!isFinite(fy) || Math.abs(fy - this.navRefY) > 1.5) continue;
                const free = !vw.blocks(x + R, fy + 0.9, z, fy)
                    && !vw.blocks(x - R, fy + 0.9, z, fy)
                    && !vw.blocks(x, fy + 0.9, z + R, fy)
                    && !vw.blocks(x, fy + 0.9, z - R, fy)
                    && !vw.blocks(x, fy + 1.65, z, fy);
                if (!free) continue;
                walk[iz * nx + ix] = 1;
                height[iz * nx + ix] = fy;
                count++;
            }
        }
        // ONE COMPONENT, OR NOTHING CONNECTS. The grid floods to 25,032 cells from a bot's own
        // cell and still cannot reach another bot's: that cell sat on a small island of its own.
        // The largest connected component is kept and everything else is dropped, so a bot is
        // always routed inside the walkable world rather than to an island it can never leave.
        const comp = new Int32Array(nx * nz).fill(-1);
        const sizes = [];
        const stack = [];
        for (let i = 0; i < walk.length; i++) {
            if (!walk[i] || comp[i] >= 0) continue;
            const id = sizes.length;
            let size = 0;
            stack.length = 0; stack.push(i); comp[i] = id;
            while (stack.length) {
                const cur = stack.pop(); size++;
                const cx = cur % nx, cz = (cur / nx) | 0;
                for (let dz = -1; dz <= 1; dz++) {
                    for (let dx = -1; dx <= 1; dx++) {
                        if (!dx && !dz) continue;
                        const x2 = cx + dx, z2 = cz + dz;
                        if (x2 < 0 || x2 >= nx || z2 < 0 || z2 >= nz) continue;
                        const ni = z2 * nx + x2;
                        if (!walk[ni] || comp[ni] >= 0) continue;
                        if (Math.abs(height[ni] - height[cur]) > 0.6) continue;
                        comp[ni] = id; stack.push(ni);
                    }
                }
            }
            sizes.push(size);
        }
        let big = 0;
        for (let i = 1; i < sizes.length; i++) if (sizes[i] > sizes[big]) big = i;
        let kept = 0;
        for (let i = 0; i < walk.length; i++) { if (walk[i] && comp[i] !== big) walk[i] = 0; else if (walk[i]) kept++; }
        this.nav = { nx, nz, cell, minX: vw.minX, minZ: vw.minZ, walk, height, cells: kept };
        console.log('nav ' + count + ' walkable of ' + (nx * nz) + ' cells in ' + Math.round(performance.now() - t0) + 'ms');
    }

    // is there a shot from one body to another: head, chest or knee, whichever clears
    _botLine(a, q) {
        if (!this.voxel || !this.voxel.raycast) return true;
        const D = (this._lineStats = this._lineStats || { calls: 0, clear: 0, blocked: 0, nearMiss: 0, sample: [] });
        D.calls++;
        const eye = new Vec3(a.x, a.y + 1.55, a.z);
        const hits = [];
        const test = (ty) => {
            const to = new Vec3(q.x - eye.x, ty - eye.y, q.z - eye.z);
            const len = to.length() || 1;
            to.normalize();
            const hit = this.voxel.raycast(eye, to, len);
            hits.push([+len.toFixed(2), +(hit || 0).toFixed(2)]);
            return !(hit > 0 && hit < len - 0.5);
        };
        const ok = test(q.y + 1.62) || test(q.y + 1.15) || test(q.y + 0.75);
        if (ok) D.clear++;
        else {
            D.blocked++;
            // IS THE BLOCKER THE TARGET ITSELF? A hit at the target's own distance is the enemy's
            // body, not cover. If these two numbers match, this was never a wall.
            if (hits.some(([len, hit]) => hit > 0 && Math.abs(len - hit) < 0.6)) D.nearMiss++;
            if (D.sample.length < 6) D.sample.push(hits);
        }
        return ok;
    }

    navIndex(x, z) {
        const n = this.nav;
        if (!n) return -1;
        const ix = Math.floor((x - n.minX) / n.cell), iz = Math.floor((z - n.minZ) / n.cell);
        if (ix < 0 || ix >= n.nx || iz < 0 || iz >= n.nz) return -1;
        return iz * n.nx + ix;
    }

    // plain A* on the 8-neighbour grid, with a step limit so a bad start cannot hang a frame
    findPath(fromX, fromZ, toX, toZ) {
        const n = this.nav;
        if (!n) return null;
        const s0 = this.navIndex(fromX, fromZ), g0 = this.navIndex(toX, toZ);
        if (s0 < 0 || g0 < 0) return null;
        const start = this._navNearestWalkable(s0), goal = this._navNearestWalkable(g0);
        if (start < 0 || goal < 0) return null;
        const t0 = performance.now();
        const N = n.walk.length;
        const gScore = new Float32Array(N).fill(Infinity);
        const from = new Int32Array(N).fill(-1);
        const closed = new Uint8Array(N);
        const gx = goal % n.nx, gz = (goal / n.nx) | 0;
        const h = (i) => {
            const x = i % n.nx, z = (i / n.nx) | 0;
            const dx = Math.abs(x - gx), dz = Math.abs(z - gz);
            return (dx > dz ? dx + 0.4142 * dz : dz + 0.4142 * dx);
        };
        // a small binary heap keyed on f
        const heap = [start];
        const fScore = new Float32Array(N).fill(Infinity);
        fScore[start] = h(start);
        gScore[start] = 0;
        const push = (i) => { heap.push(i); let c = heap.length - 1; while (c > 0) { const p = (c - 1) >> 1; if (fScore[heap[p]] <= fScore[heap[c]]) break; const tmp = heap[p]; heap[p] = heap[c]; heap[c] = tmp; c = p; } };
        const pop = () => {
            const top = heap[0], last = heap.pop();
            if (heap.length && last !== undefined) {
                heap[0] = last;
                let c = 0;
                for (;;) {
                    const l = c * 2 + 1, r = l + 1;
                    let m = c;
                    if (l < heap.length && fScore[heap[l]] < fScore[heap[m]]) m = l;
                    if (r < heap.length && fScore[heap[r]] < fScore[heap[m]]) m = r;
                    if (m === c) break;
                    const tmp = heap[m]; heap[m] = heap[c]; heap[c] = tmp; c = m;
                }
            }
            return top;
        };
        let expanded = 0;
        const LIMIT = 12000;
        while (heap.length && expanded < LIMIT) {
            const cur = pop();
            if (cur === goal) break;
            if (closed[cur]) continue;
            closed[cur] = 1;
            expanded++;
            const cx = cur % n.nx, cz = (cur / n.nx) | 0;
            for (let dz = -1; dz <= 1; dz++) {
                for (let dx = -1; dx <= 1; dx++) {
                    if (!dx && !dz) continue;
                    const x2 = cx + dx, z2 = cz + dz;
                    if (x2 < 0 || x2 >= n.nx || z2 < 0 || z2 >= n.nz) continue;
                    const ni = z2 * n.nx + x2;
                    if (!n.walk[ni] || closed[ni]) continue;
                    if (Math.abs(n.height[ni] - n.height[cur]) > 0.6) continue;
                    // no cutting a corner between two solid cells
                    if (dx && dz && (!n.walk[cz * n.nx + x2] || !n.walk[z2 * n.nx + cx])) continue;
                    const step = (dx && dz) ? 1.4142 : 1;
                    const tentative = gScore[cur] + step;
                    if (tentative < gScore[ni]) {
                        gScore[ni] = tentative;
                        from[ni] = cur;
                        fScore[ni] = tentative + h(ni);
                        push(ni);
                    }
                }
            }
        }
        this._navStats = { expanded, ms: +(performance.now() - t0).toFixed(2), reached: from[goal] >= 0 || goal === start, start: start, goal: goal };
        const NA = (this._navAcc = this._navAcc || { repaths: 0, cells: 0, ms: 0, maxMs: 0, unreached: 0 });
        NA.repaths++; NA.cells += expanded; NA.ms += performance.now() - t0;
        NA.maxMs = Math.max(NA.maxMs, performance.now() - t0);
        if (from[goal] < 0 && goal !== start) NA.unreached++;
        if (from[goal] < 0 && goal !== start) return null;
        const out = [];
        let cur = goal;
        let guard = 0;
        while (cur >= 0 && guard++ < 4096) {
            out.push([n.minX + ((cur % n.nx) + 0.5) * n.cell, n.minZ + (((cur / n.nx) | 0) + 0.5) * n.cell]);
            if (cur === start) break;
            cur = from[cur];
        }
        out.reverse();
        const ms = performance.now() - t0;
        this._navStats = { expanded, ms: +ms.toFixed(2), points: out.length };
        return out.length ? out : null;
    }

    // a bot can spawn a cell off the grid: take the nearest walkable cell within two cells
    _navNearestWalkable(i) {
        const n = this.nav;
        if (!n) return -1;
        if (n.walk[i]) return i;
        const cx = i % n.nx, cz = (i / n.nx) | 0;
        for (let r = 1; r <= 6; r++) {
            for (let dz = -r; dz <= r; dz++) {
                for (let dx = -r; dx <= r; dx++) {
                    const x = cx + dx, z = cz + dz;
                    if (x < 0 || x >= n.nx || z < 0 || z >= n.nz) continue;
                    const j = z * n.nx + x;
                    if (n.walk[j]) return j;
                }
            }
        }
        return -1;
    }

    // the SWAT container's own clips, found by name once and kept
    _botClips() {
        if (this._botClipCache) return this._botClipCache;
        const raw = (this._botAsset && this._botAsset.resource && this._botAsset.resource.animations) || [];
        // CONTAINER ANIMATIONS ARE ASSET WRAPPERS. Passing one straight into AnimClip threw
        // "Cannot read properties of undefined (reading 'length')" and left the skeleton unmoved -
        // which is what the stretched triangles were. Unwrap to the AnimTrack first.
        const all = raw.map((a) => (a && a.resource) ? a.resource : a);
        const pick = (re) => all.find((a) => re.test(a.name || '')) || null;
        this._botClipCache = { run: pick(/Sprint/i) || pick(/Run/i) || pick(/Walk/i), idle: pick(/Standing/i) || pick(/Idle/i), death: pick(/Death/i) || pick(/Grounded/i) };
        return this._botClipCache;
    }

    // TWO UNIFORMS FROM ONE CC0 BODY. Egypt gets the dark olive, Argentina the pale blue-grey; the
    // rest of the materials (boots, visor, skin) stay as authored. Nothing is hand-painted: the tint
    // is a multiplier on the model's own uniform material, which is how a colourway is meant to work.
    // Fit a body to a height by MEASURING what it draws, not by a constant: the world AABB of
    // every mesh instance under it, which is the only number that describes the figure on screen.
    // WHAT THE RENDERER ACTUALLY HAS, PER BODY. Two unrelated models have both drawn as shards, so
    // the model is not the suspect any more - the skin binding is. This records, for any body, what
    // each mesh instance's skin instance looks like: whether it exists at all, how many bones it
    // holds, and which entity is its root bone. A skinned mesh with no skin instance, or with a root
    // bone that is not under this body, draws as stretched shards between the origin and the bind
    // pose - exactly what the frames show. Read it with: JSON.stringify(window.__dustSkin)
    _skinReport(body, who) {
        try {
            window.__dustSkin = window.__dustSkin || { rows: [], since: Date.now() };
            if (!window.__dustSkin.rows) window.__dustSkin.rows = [];
            const row = { who, meshes: 0, skinned: 0, bones: null, root: null, roots: [], noSkin: 0 };
            const walk = (e) => {
                const r = e.render;
                if (r && r.meshInstances && r.meshInstances.length) {
                    row.meshes += r.meshInstances.length;
                    for (const mi of r.meshInstances) {
                        if (!mi.mesh || !mi.mesh.skin) continue;
                        row.skinned++;
                        const si = mi.skinInstance;
                        if (!si) { row.noSkin++; continue; }
                        if (row.bones === null) row.bones = (si.bones && si.bones.length) || 0;
                        const rb = si.rootBone || (e.render && e.render.rootBone);
                        if (rb && row.root === null) row.root = rb.name;
                        if (rb && row.roots.indexOf(rb.name) < 0) row.roots.push(rb.name);
                    }
                }
                e.children.forEach(walk);
            };
            walk(body);
            window.__dustSkin.rows.push(row);
            try { localStorage.setItem('dust.skin', JSON.stringify(window.__dustSkin.rows)); } catch (e) { }
            console.log('skinReport ' + JSON.stringify(row));
            return row;
        } catch (e) { return null; }
    }

    _fitBodyHeight(body, target) {
        let lo = 1e9, hi = -1e9, seen = 0;
        body.forEach((e) => {
            const r = e.render;
            if (!r || !r.meshInstances || !e.enabled) return;
            for (const mi of r.meshInstances) {
                const a = mi.aabb;
                if (!a || !mi.node) continue;
                const m = mi.node.getWorldTransform();
                for (let i = 0; i < 8; i++) {
                    const cx = a.center.x + ((i & 1) ? a.halfExtents.x : -a.halfExtents.x);
                    const cy = a.center.y + ((i & 2) ? a.halfExtents.y : -a.halfExtents.y);
                    const cz = a.center.z + ((i & 4) ? a.halfExtents.z : -a.halfExtents.z);
                    const wy = m.data[1] * cx + m.data[5] * cy + m.data[9] * cz + m.data[13];
                    if (wy < lo) lo = wy; if (wy > hi) hi = wy;
                }
                seen++;
            }
        });
        const h = hi - lo;
        if (isFinite(h) && h > 0.05 && seen) {
            const f = target / h;
            const cur = body.getLocalScale();
            body.setLocalScale(cur.x * f, cur.y * f, cur.z * f);
            this._botFit = { measured: +h.toFixed(2), inst: seen, fit: +f.toFixed(3) };
            return this._botFit;
        }
        return null;
    }

    _dressBot(body, team, keepRifle) {
        // A COLOURWAY IS A TINT ON THE MODEL'S OWN TEXTURED MATERIAL, never a repaint: the diffuse
        // colour multiplies the texture, so Egypt keeps the soldier's uniform detail in olive and
        // Argentina gets it in pale blue-grey. Boots, skin and the M4 keep their own materials.
        const tint = team === 'A' ? [0.72, 0.82, 0.62] : [0.66, 0.80, 1.0];
        let n = 0;
        body.forEach((e) => {
            const mi = e.render && e.render.meshInstances;
            if (!mi) return;
            // THE MODEL'S OWN M4 IS PARKED 20 UNITS OFF THE BODY in the bind pose, so it read as a
            // rifle floating in the sky - but that was the same wild node transform as the body, not
            // the weapon. With the transform ignored (see the soldier branch in spawnBots) the rifle
            // is skinned to the same skeleton as the body and sits in his hands as authored, so the
            // soldier keeps it: keepRifle. It keeps its own material either way - the tint is for
            // uniforms, not weapons.
            if (/^M4/i.test(e.name || '')) {
                if (!keepRifle) { try { e.enabled = false; } catch (err) { } }
                return;
            }
            for (const m of mi) {
                const src = m.material;
                if (!src) continue;
                // THE SOLDIER WAS DRAWING AS A BLACK SILHOUETTE. This tint was gated on the mesh
                // being called Soldat/Body/Cube, and in the instantiated tree it is not, so the
                // gate skipped every mesh and the body kept the model's own base colours - four of
                // its five materials are untextured and near-black (0.032, 0.085, 0.152, 0.294),
                // with a single texture on the fifth. Anton's "thin black strip on the ground with
                // no visible limbs" is that: a soldier made of almost-black material. The tint now
                // goes on every mesh of the body, and a material with no texture of its own also
                // gets a little self-illumination so the limbs read in shade instead of vanishing.
                const mat = src.clone();
                mat.diffuse = new Color(tint[0], tint[1], tint[2]);
                try {
                    if (!mat.diffuseMap) {
                        mat.emissive = new Color(tint[0] * 0.22, tint[1] * 0.22, tint[2] * 0.22);
                        mat.emissiveIntensity = 1.0;
                    }
                } catch (e) { }
                try { mat.update(); } catch (e) { }
                m.material = mat;
                n++;
            }
        });
        return n;
    }

    spawnBots() {
        if (this._bots || !this.character || !this.wp) return;
        this._bots = [];
        const p0 = this.player.getPosition();
        const baseY = p0.y;
        // one bot belongs in his opening view: straight down the yard from the
        // spawn, so the first thing he sees is an enemy walking at him
        let fx = 0, fz = -1;
        try {
            const f = this.camera.forward;
            const fl = Math.hypot(f.x, f.z) || 1;
            fx = f.x / fl; fz = f.z / fl;
        } catch (e) { }
        const spots = [[p0.x + fx * 7.5, p0.z + fz * 7.5], [-9, -15], [13, -6]];
        // THE TWO TEAMS START WITHIN SIGHT OF EACH OTHER. With the whole yard between them the
        // bots spent 180 s of match time walking a correct path and never once had a clear line:
        // 17,091 shot tests, zero clear, the first blocker 1.5 to 8.5 m away. Placing the enemy
        // 8 m from a friendly failed the same way - every direction round that spot was blocked
        // at 1.25 to 3.75 m. So the pair is searched for rather than assumed: an open spot within
        // 14 m of his spawn, and a partner 7 m from it that it can actually see.
        try {
            let pair = null;
            const groundAt = (x, z) => (this.voxel && this.voxel.floorAt ? this.voxel.floorAt(x, baseY + 2.5, z, 6) : baseY);
            const openAt = (x, z) => {
                const gy = groundAt(x, z);
                if (!isFinite(gy) || Math.abs(gy - baseY) > 1.2) return null;
                if (this.voxel && this.voxel.blocks && this.voxel.blocks(x, gy + 0.9, z, gy)) return null;
                return gy;
            };
            for (let r = 3; r <= 14 && !pair; r += 1.5) {
                for (let i = 0; i < 12 && !pair; i++) {
                    const ang = i * Math.PI / 6;
                    const ax = p0.x + Math.cos(ang) * r, az = p0.z + Math.sin(ang) * r;
                    const gy = openAt(ax, az);
                    if (gy === null) continue;
                    for (const rad of [4, 5, 6, 7, 8]) {
                        for (let j = 0; j < 12 && !pair; j++) {
                            const b2 = j * Math.PI / 6;
                            const bx = ax + Math.cos(b2) * rad, bz = az + Math.sin(b2) * rad;
                            const gy2 = openAt(bx, bz);
                            if (gy2 === null) continue;
                            if (!this._botLine({ x: ax, y: gy, z: az }, { x: bx, y: gy2, z: bz })) continue;
                            pair = [[ax, az], [bx, bz]];
                        }
                    }
                }
            }
            if (pair) {
                spots[0] = pair[0];
                spots[1] = pair[1];
                // THE THIRD BOT HAS TO BE ABLE TO SEE ONE OF THEM TOO. It kept its default spot,
                // which was inside geometry, so two of the three bots could never fire a shot
                // even when the other pair was trading. Found the same way: walkable ground with
                // a clear line to the enemy bot.
                try {
                    const gy1 = groundAt(pair[1][0], pair[1][1]);
                    let third = null;
                    for (let rad = 6; rad <= 14 && !third; rad += 1.5) {
                        for (let k = 0; k < 16 && !third; k++) {
                            const a3 = k * Math.PI / 8;
                            const cx = pair[1][0] + Math.cos(a3) * rad, cz = pair[1][1] + Math.sin(a3) * rad;
                            const gy3 = openAt(cx, cz);
                            if (gy3 === null) continue;
                            if (!this._botLine({ x: cx, y: gy3, z: cz }, { x: pair[1][0], y: gy1, z: pair[1][1] })) continue;
                            third = [cx, cz];
                        }
                    }
                    if (third) { spots[2] = third; console.log('bot spawn: third bot placed ' + Math.round(Math.hypot(third[0] - pair[1][0], third[1] - pair[1][1])) + ' m from the enemy with a clear line'); }
                    else console.log('bot spawn: no clear-line spot for the third bot');
                } catch (e) { }
                console.log('bot spawn: pair placed ' + Math.round(Math.hypot(pair[0][0] - pair[1][0], pair[0][1] - pair[1][1])) + ' m apart with a clear line');
            } else {
                console.log('bot spawn: no open pair found, bots keep their default spots');
            }
        } catch (e) { }
        const names = ['VIPER', 'HAVOC', 'SABLE'];
        // a few seconds of quiet so he can see one, aim, and shoot before he is
        // under fire; they walk in rather than sprint
        // hold fire until he has actually started playing: the title card is up
        // while the bots would otherwise already be shooting at him
        this._botsQuiet = Number.MAX_SAFE_INTEGER;
        this._botsSpawnedAt = performance.now();
        const keepBone = this.handBone;
        const _bt = [];
        let _btLast = performance.now();
        const botMark = (i, what) => { const n = performance.now(); _bt.push({ i, what, ms: +(n - _btLast).toFixed(1) }); _btLast = n; window.__dustBotPhases = _bt; };
        for (let i = 0; i < spots.length; i++) {
            _btLast = performance.now();
            const holder = new Entity('BotHolder' + i);
            this.world.addChild(holder);
            // ONE INSTANCE PER BOT FROM THE CONTAINER ASSET, never a clone of the player: a clone of
            // an entity that is not in the scene graph draws nothing, which is the fault that cost a
            // whole evening on the tanks. The fallback keeps today's behaviour if the asset is gone.
            // THE KNIGHT BODY FIRST. bot-soldier.glb has never once drawn as a person on his
            // screen - it renders as a spray of shards, which is a skin that is not binding (its
            // two M4 nodes reference the same two skins as the body, and the rifle lands 20 units
            // out by the same fault). The knight body is the one model already proven to render as
            // a standing figure on his own screen, it is in metres and upright, and it carries its
            // own clips. The bots get it; the soldier stays only as a fallback if it will not load.
            const kAsset = this._knightAsset;
            // THE BOTS ARE SOLDIERS NOW. He said the knight bot "looks like shit, not realistic" - it
            // is a KayKit chibi, big head and short body, and no material change fixes that. The
            // soldier (bot-soldier.glb, HumanM_*) was already in the repo and was the fallback before
            // the knight, so this is one branch, not a re-rig. ?botknight=1 puts the chibi back.
            const wantKnightBots = /[?&]botknight=1/.test(location.search);
            const useKnight = wantKnightBots && !!(kAsset && kAsset.resource && kAsset.resource.instantiateRenderEntity);
            const useSwat = !useKnight && !!(this._botAsset && this._botAsset.resource && this._botAsset.resource.instantiateRenderEntity);
            const body = useKnight ? kAsset.resource.instantiateRenderEntity()
                : (useSwat ? this._botAsset.resource.instantiateRenderEntity() : this.character.clone());
            body.name = 'BotBody' + i;
            botMark(i, useKnight ? 'instantiateKnight' : (useSwat ? 'instantiateSwat' : 'cloneCharacter'));
            // THE BOTS WERE 4 CENTIMETRES TALL. This scale and rotation are the OLD procedural
            // body's: its mesh was authored in inches and needed 0.0254, and its bind pose needed
            // -90/180. When the rigged Kevin body became the default, `this.character` changed to
            // a model that is already in metres and already upright - and the clone kept the
            // inches correction, so every bot spawned at 1/40th scale. They existed, they were
            // enabled, they were 20 m away, and they drew four centimetres of nothing. Measured:
            // this is the only place a bot's transform is set.
            if (useKnight) {
                // no constant: the knight body is fitted by MEASURING it once it is in the holder,
                // the same way the player's own knight body is fitted
                body.setLocalScale(1, 1, 1);
                body.setLocalEulerAngles(0, 180, 0);
            } else if (useSwat) {
                // THE MODEL IS AUTHORED 32 UNITS TALL. Measured in a bare page: the whole tree spans
                // y 0 to 32.4 with the feet at 0, so at scale 1 the figure is a 32-metre giant whose
                // body parts sit 15 to 30 m above the holder - which is why the frames showed two
                // rifles in the sky and no soldier. 1.8 m / 32.4 = 0.0556.
                const bs = 1.8 / 32.4;
                body.setLocalScale(bs, bs, bs);
                // THE MODEL IS Z-UP, AND THAT IS THE WHOLE FLIP. Read off the harness, where this
                // same file stands correctly: its container root sits at euler (-90, 0, 0) with the
                // skinned mesh nodes at identity, head 1.68 above toe 0. The game was rotating the
                // body to (0, 180, 0) - and then to (180, 180, 0) on a bad reading - and neither
                // stands a Z-up model up; both leave it lying on its back, which is what every frame
                // tonight showed. -90 about X is what the harness does and what the old character-slot
                // path already said about this rig family; the 180 is the facing the bots need.
                // THE 180 IS GONE. The frame settled it: with the 180 on the body, a bot standing in
                // front of the player and shooting at him showed its BACKPACK - the model faced 180
                // degrees from the direction the holder was aimed. The harness that stands this model
                // correctly uses (-90, 0, 0), which is what the bots get now.
                body.setLocalEulerAngles(-90, 0, 0);
                // THE BODY IS STOOD UP AFTER IT IS IN THE HOLDER, NOT BEFORE. The harness does three
                // things in this order - normalise the skinned mesh nodes, take ownership of the
                // render state, then correct the Z-up rotation on a node ABOVE the body - and it
                // stands. The game did all three on an entity that was not in the graph yet, so every
                // pass bailed on `if (!r.meshInstances.length) return` and nothing was ever
                // normalised. Read off the live v705 match: the skin instances are per bot (si1..si6,
                // 49 bones each), so nothing was shared - the drawn mesh was simply still carrying
                // its export transform, which is why the bones measured one thing and the frame
                // showed another. _standSkinnedBot, called after holder.addChild(body), does it.
                // AND IT HAS TO BREATHE. The vanguard container carries four clips (Idle, Run, TPose,
                // Walk) and the bot path never added an anim component to any of them - read off the
                // live match: findComponents('anim') on a bot returned zero while the asset listed
                // four animations. A skinned body with no animator draws its BIND pose, which is the
                // crouched, limbs-in-the-air shape every frame showed. The harness plays a clip and
                // the figure stands, so play the first one here, on a loop.
                try {
                    const clips = this._botAsset && this._botAsset.resource && this._botAsset.resource.animations;
                    if (clips && clips.length && clips[0] && clips[0].resource && !body.anim) {
                        const ac = body.addComponent('anim');
                        ac.assignAnimation('idle', clips[0].resource, undefined, 1, true);
                        body._botClip = 'idle';
                    }
                } catch (e) { console.warn('bot idle clip', e && e.message); }
            } else if (CHARACTER.mode === 'rigged') {
                body.setLocalScale(1, 1, 1);
                body.setLocalEulerAngles(0, 0, 0);
            } else {
                body.setLocalScale(0.0254, 0.0254, 0.0254);
                body.setLocalEulerAngles(-90, 180, 0);
            }
            body.enabled = true;
            holder.addChild(body);
            // the harness prep, in the game: own skin instance, world layer, registered instances
            if (useSwat) { try { this._prepSkinnedBody(body); } catch (e) { console.warn('prep skinned', e && e.message); } }
            if (useSwat) { try { this._standSkinnedBot(holder, body, i); } catch (e) { console.warn('stand skinned', e && e.message); } }
            if (useKnight) {
                // armour off, layers on, measured fit, team tint - in that order, because the fit
                // measures what is actually drawn and the tint clones materials per mesh
                try {
                    body.forEach((e) => {
                        const r = e.render;
                        if (!r || !r.meshInstances || !r.meshInstances.length) return;
                        if (KAYKIT_HIDE.test(e.name || '')) e.enabled = false;
                    });
                } catch (e) { }
                try {
                    const world = this.app.scene.layers.getLayerByName('World') || this.app.scene.layers.getLayerById(LAYERID_WORLD);
                    if (world) body.forEach((e) => {
                        const r = e.render;
                        if (!r || !r.meshInstances || !r.meshInstances.length) return;
                        try { r.layers = [world]; } catch (err) { }
                        for (const mi of r.meshInstances) { if (!mi.layer) mi.layer = world; }
                    });
                } catch (e) { }
                try { this.app.root.syncHierarchy(); this._fitBodyHeight(body, 1.8); } catch (e) { }
                try { this._dressBot(body, (i % 2) ? 'B' : 'A'); } catch (e) { }
                // A RIFLE IN HIS HANDS, BUILT THE WAY THE PLAYER'S IS. The soldier's own M4 is skinned
                // to that model's skeleton and lands 20 units out, which is why reparenting it was
                // never going to work; the knight path instead puts a socket under hand.r and hangs the
                // game's rifle on it, with the rifle's local scale set to the INVERSE of the socket's
                // world scale so the body's own fit does not resize it. Same here, per bot. If hand.r
                // does not resolve on this body the rifle is skipped and the bot stays unarmed - a
                // missing rifle is better than a rifle in the sky.
                try {
                    // BOTH RIGS' HAND NAMES. This looked for the knight's hand only (hand.r,
                    // handslot.r, wrist.r), so on a soldier - whose hand is hand.R / Wrist.R, the
                    // names this same function already uses for botHand two dozen lines down - the
                    // socket was never created and the rifle was skipped in silence. That is why the
                    // live 694 showed soldier bots with no weapon at all.
                    const hand = body.findByName('hand.r') || body.findByName('handslot.r') || body.findByName('wrist.r')
                        || body.findByName('hand.R') || body.findByName('Wrist.R') || body.findByName('hand.R_end');
                    if (hand && this.viewmodelEntity) {
                        const socket = new Entity('BotRifleSocket');
                        hand.addChild(socket);
                        try { this.app.root.syncHierarchy(); } catch (e) { }
                        const rifle = this.makeHeldWeapon(body, socket);
                        if (rifle) {
                            const sc = socket.getWorldTransform().getScale();
                            rifle.setLocalScale(1 / (sc.x || 1), 1 / (sc.y || 1), 1 / (sc.z || 1));
                            rifle.name = 'BotRifle';
                            const wl = this.app.scene.layers.getLayerByName('World') || this.app.scene.layers.getLayerById(LAYERID_WORLD);
                            if (wl) rifle.forEach((e) => {
                                const r = e.render;
                                if (!r || !r.meshInstances || !r.meshInstances.length) return;
                                try { r.layers = [wl]; } catch (err) { }
                                for (const mi of r.meshInstances) { if (!mi.layer) mi.layer = wl; }
                            });
                            body._botRifle = rifle;
                            // THE RIFLE IS A VIEWMODEL AND THE WORLD IS NOT A CAMERA. Everything above
                            // keeps it at WORLD scale 1, and world scale 1 is wrong for this object: it
                            // is authored to sit 30 cm from a first-person camera, so beside a bot it
                            // draws two to three metres long, unsupported in mid air - his screenshot,
                            // and the same thing in every frame since. What it needs is a real weapon's
                            // size, so measure what it actually covers in the world right now and fit
                            // 0.95 m to it, exactly the way the bodies are fitted from their own measured
                            // height. The measurement is in world space, so it already includes the
                            // body's fit and the socket's inverse scale, and cannot be fooled by either.
                            try {
                                this.app.root.syncHierarchy();
                                let lo = new Vec3(1e9, 1e9, 1e9), hi = new Vec3(-1e9, -1e9, -1e9), seen = 0;
                                rifle.forEach((e) => {
                                    const r = e.render;
                                    if (!r || !r.meshInstances || !e.enabled) return;
                                    for (const mi of r.meshInstances) {
                                        const a = mi.aabb;
                                        if (!a || !mi.node) continue;
                                        const m = mi.node.getWorldTransform();
                                        for (let k = 0; k < 8; k++) {
                                            const cx = a.center.x + ((k & 1) ? a.halfExtents.x : -a.halfExtents.x);
                                            const cy = a.center.y + ((k & 2) ? a.halfExtents.y : -a.halfExtents.y);
                                            const cz = a.center.z + ((k & 4) ? a.halfExtents.z : -a.halfExtents.z);
                                            const wx = m.data[0] * cx + m.data[4] * cy + m.data[8] * cz + m.data[12];
                                            const wy = m.data[1] * cx + m.data[5] * cy + m.data[9] * cz + m.data[13];
                                            const wz = m.data[2] * cx + m.data[6] * cy + m.data[10] * cz + m.data[14];
                                            if (wx < lo.x) lo.x = wx; if (wx > hi.x) hi.x = wx;
                                            if (wy < lo.y) lo.y = wy; if (wy > hi.y) hi.y = wy;
                                            if (wz < lo.z) lo.z = wz; if (wz > hi.z) hi.z = wz;
                                        }
                                        seen++;
                                    }
                                });
                                const longest = Math.max(hi.x - lo.x, hi.y - lo.y, hi.z - lo.z);
                                if (seen && isFinite(longest) && longest > 0.01) {
                                    const k = 0.95 / longest;
                                    const cur = rifle.getLocalScale();
                                    rifle.setLocalScale(cur.x * k, cur.y * k, cur.z * k);
                                    body._botRifleFit = { measured: +longest.toFixed(2), fit: +k.toFixed(3), mis: seen };
                                }
                            } catch (e) { console.warn('bot rifle fit skipped', e && e.message); }
                        }
                    }
                } catch (e) { console.warn('bot rifle skipped', e && e.message); }
                try { this._skinReport(body, 'bot' + i + ':' + (useKnight ? 'knight' : 'soldier')); } catch (e) { }
            } else if (useSwat) {
                // HEIGHT FROM THE SKELETON, NOT FROM A SKINNED AABB. A skinned mesh instance's aabb
                // is in the skeleton's own space, not the figure's, so the usual measured fit read
                // 659 units on this body and scaled the bot to 7 cm. head_end minus toe is the body:
                // 31.5 units here, so 1.78 m is 0.0565, within 2% of the 1.8/32.4 guess above. This
                // measures rather than assumes, so a differently sized soldier still lands at 1.78.
                try {
                    const hb = body.findByName('head_end') || body.findByName('head') || body.findByName('mixamorig:Head');
                    const tb = body.findByName('toe.L') || body.findByName('foot.L')
                        || body.findByName('mixamorig:LeftToeBase') || body.findByName('mixamorig:LeftFoot');
                    if (hb && tb) {
                        // MEASURE, SCALE, MEASURE AGAIN. A skinned skeleton's world span does not move
                        // in step with the node scale that was just set - this file's hierarchy carries
                        // its own 100x, so one pass landed the body 100 times too big (measured on the
                        // served harness: 1.555 -> 178.00 for a 1.145 scale). Three passes converge on
                        // 1.78 m whatever the factor turns out to be, and the loop exits when it is there.
                        // THE SCALE GOES ON THE HOLDER, NOT ON THE BODY. Measured in the live match:
                        // this skeleton's bones are not under the instantiated body node, so scaling
                        // body (or the vanguard_Mesh node inside it) moved the bone span by exactly
                        // nothing - four passes in a row measured 3.549 m - while scaling the holder
                        // did move it. Every earlier fit scaled the body and was a no-op.
                        // AND A BONE'S WORLD MATRIX IS ONLY REFRESHED WHEN THE FRAME RENDERS. A
                        // measurement taken in the same tick as a scale change is stale: on the served
                        // 699 one pass read 1.03 m and set 1.727, and the body then measured 3.57 m,
                        // because a proportional step on a stale number overshoots. So fit once now and
                        // correct again over the next frames, where the matrices are live.
                        const fitOnce = (pass) => {
                            try {
                                this.app.root.syncHierarchy();
                                const span = Math.abs(hb.getWorldTransform().getTranslation().y - tb.getWorldTransform().getTranslation().y);
                                if (!(span > 0.05)) return;
                                if (Math.abs(span - 1.78) < 0.04) return;
                                const k = 1.78 / span;
                                const cur = holder.getLocalScale();
                                holder.setLocalScale(cur.x * k, cur.y * k, cur.z * k);
                                holder._botFit = { measured: +span.toFixed(3), fit: +k.toFixed(4), pass: pass, from: 'bones' };
                            } catch (e) { }
                        };
                        fitOnce(1);
                        const again = (n) => requestAnimationFrame(() => requestAnimationFrame(() => {
                            fitOnce(2 + n);
                            if (n < 2) again(n + 1);
                        }));
                        again(0);
                    }
                } catch (e) { console.warn('soldier fit skipped', e && e.message); }
                // THE BODY ARRIVES INVISIBLE. Read off the live v697 match: every bot's mesh
                // instance came up with visible=false, so three vanguard bodies stood in the yard
                // drawing nothing until a hand flipped the flags. Set them here, on the holder, so
                // nothing downstream depends on someone remembering to poke it.
                try {
                    const wlv = this.app.scene.layers.getLayerByName('World') || this.app.scene.layers.getLayerById(LAYERID_WORLD);
                    holder.forEach((e) => {
                        const r = e.render;
                        if (!r || !r.meshInstances || !r.meshInstances.length) return;
                        for (const mi of r.meshInstances) { if (wlv && !mi.layer) mi.layer = wlv; mi.visible = true; }
                    });
                } catch (e) { console.warn('bot visibility', e && e.message); }
                // team colourway: the same CC0 body, tinted per side, so Egypt and Argentina are
                // two uniforms rather than two identical dummies. The rifle keeps its own material.
                try { this._dressBot(body, (i % 2) ? 'B' : 'A', true); } catch (e) { }
                // A RIFLE IN HIS HANDS. The vanguard model carries none, so the game's static rifle
                // (kev-rifle.glb, 0.76 m, no skin) is hung on the right hand at the INVERSE of the
                // hand's world scale: the body is fitted to 1.78 m from a ~25-unit skeleton, so the
                // rifle would otherwise draw 25 times too big, which is the "two to three metre
                // rifle" fault from an earlier build in a new place.
                try {
                    const hand = body.findByName('mixamorig:RightHand') || body.findByName('mixamorig:RightHand_07')
                        || body.findByName('mixamorig:RightHand_08') || body.findByName('RightHand');
                    if (hand && this._kevRifleAsset) {
                        const r = this._kevRifleAsset.resource.instantiateRenderEntity();
                        r.name = 'BotRifle';
                        hand.addChild(r);
                        this.app.root.syncHierarchy();
                        const sc = hand.getWorldTransform().getScale();
                        r.setLocalScale(1 / (sc.x || 1), 1 / (sc.y || 1), 1 / (sc.z || 1));
                        // THE CARRY ROTATION, MEASURED RATHER THAN GUESSED. Zero put the rifle across
                        // his chest pointing down and to his left - the prop bone's axes are not the
                        // Kevin hand's. These three numbers were solved on the live v708 match by
                        // sweeping the euler and reading the barrel's world direction against the
                        // bot's own forward: at (165, -15, -15) the barrel reads (0.07, 0.01, -1) in
                        // his frame, i.e. straight ahead and level, which is what a soldier carrying a
                        // rifle at the ready looks like from the front.
                        r.setLocalEulerAngles(165, -15, -15);
                        const wl2 = this.app.scene.layers.getLayerByName('World') || this.app.scene.layers.getLayerById(LAYERID_WORLD);
                        if (wl2) r.forEach((e) => {
                            const rr = e.render;
                            if (!rr || !rr.meshInstances || !rr.meshInstances.length) return;
                            try { rr.layers = [wl2]; } catch (err) { }
                            for (const mi of rr.meshInstances) { if (!mi.layer) mi.layer = wl2; }
                        });
                        body._botRifle = r;
                        body._botRifleHand = hand.name;
                    }
                } catch (e) { console.warn('soldier rifle skipped', e && e.message); }
                try { this._skinReport(body, 'bot' + i + ':soldier'); } catch (e) { }
            } else {
                this.poseCharacter(body);
            }
            // put the clone back on the rest pose, so a bot is never born in the player's stance
            try {
                if (!useSwat && this._rigRest) {
                    const bb = {}; const idxb2 = (e) => { if (e.name) bb[e.name] = e; e.children.forEach(idxb2); }; idxb2(body);
                    for (const n in this._rigRest) {
                        const b = bb[n], r = this._rigRest[n];
                        if (b && r) { b.setLocalRotation(r.q.clone()); b.setLocalPosition(r.p.clone()); }
                    }
                }
            } catch (e) { }
            // RIGGED BOTS NEED THEIR OWN ANIMATION. Resetting the clone to the rest pose fixed "the
            // bots lie down" and immediately produced the next report: a bot standing FROZEN in the
            // rest pose with his arms out, because nothing ever plays a clip on a clone - the
            // procedural walk writes eulers on bones named for the OLD body, and before this the
            // bots only looked animated because they were inheriting the player's live pose. Each
            // rigged bot gets its own evaluator with the idle clip, stepped in updateBots.
            let botEv = null, botEvRun = null;
            // NO CLIP EVALUATOR ON THIS RIG. Stepping a clip on the textured soldier deformed him into
            // a spray of stretched triangles - the frame showed thin dark spikes at his position while
            // his skeleton, measured at rest, was perfectly placed (hips 0.69, chest 1.11, head 1.42,
            // head top 1.72 above his feet). The procedural walk drives the legs directly through the
            // alias table and needs no binder, so the clips stay off until a binder is proven on this
            // skeleton. ?botclip=1 turns them back on for exactly that test.
            // THE KNIGHT BOT'S CLIPS. One evaluator for idle and one for the walk, stepped by
            // updateBots exactly like the rigged body's - so the walk is the model's own walk
            // cycle rather than a procedural stride written for a skeleton this body does not have.
            if (useKnight) {
                try {
                    const tracks = (kAsset.resource.animations || []).map((a) => (a && a.resource) ? a.resource : a);
                    const idle = tracks[KAYKIT_CLIP.idle], walk = tracks[KAYKIT_CLIP.walk];
                    if (idle) { botEv = new AnimEvaluator(new DefaultAnimBinder(body)); botEv.addClip(new AnimClip(idle, 0, 1, true, true)); botEv.update(Math.random() * 0.8); }
                    if (walk) { botEvRun = new AnimEvaluator(new DefaultAnimBinder(body)); botEvRun.addClip(new AnimClip(walk, 0, 1, true, true)); botEvRun.update(Math.random() * 0.8); }
                } catch (e) { botEv = null; botEvRun = null; }
            }
            // THE SOLDIER'S OWN IDLE CLIP, ON BY DEFAULT NOW. It was behind ?botclip=1 because
            // stepping a clip on this body was reported to make it a spray of stretched triangles -
            // but the stretch was the node transform, not the clip. One clip is all this model has
            // ("Armature|Standing"), so it is the difference between a soldier standing and a
            // soldier frozen in his bind pose with his arms out.
            if (useSwat) {
                try {
                    const cl = this._botClips();
                    if (cl.idle) { botEv = new AnimEvaluator(new DefaultAnimBinder(body)); botEv.addClip(new AnimClip(cl.idle, 0, 1, true, true)); botEv.update(Math.random() * 0.8); }
                    // AND HIS OWN RUN, OR HE SLIDES. This body carries Idle, Run, TPose and Walk, and
                    // only the idle was ever given an evaluator - so the legs stayed in the idle pose
                    // while the holder moved, which is exactly "the bot has no movement animation, it
                    // is a mesh sliding along". The switch below already drives evRun when the bot is
                    // moving; it just had nothing to drive on this body.
                    if (cl.run) { botEvRun = new AnimEvaluator(new DefaultAnimBinder(body)); botEvRun.addClip(new AnimClip(cl.run, 0, 1, true, true)); botEvRun.update(Math.random() * 0.8); }
                } catch (e) { botEv = null; botEvRun = null; }
            }
            try {
                if (!useSwat && CHARACTER.mode === 'rigged' && this._kev && this._kev.clips && this._kev.clips.length) {
                    const clip = this._kev.clips[KEV_CLIP.idle] || this._kev.clips[0];
                    if (clip) {
                        botEv = new AnimEvaluator(new DefaultAnimBinder(body));
                        botEv.addClip(new AnimClip(clip, 0, 1, true, true));
                        botEv.update(Math.random() * 0.8);      // stagger them so three bots are not in lockstep
                    }
                }
            } catch (e) { botEv = null; }
            botMark(i, 'animEvaluator');
            // THIS MODEL ALREADY CARRIES ITS M4, so a held weapon on top of it would be a second
            // rifle floating at the wrist. The hand bone is still resolved for anything that needs it.
            const botHand = useSwat ? (body.findByName('hand.R') || body.findByName('hand.R_end') || body.findByName('Wrist.R') || this.handBone) : this.handBone;
            this.handBone = keepBone;
            // THE BOTS DO NOT GET A SECOND RIFLE. The note three lines up says this model already
            // carries its M4 and a held weapon on top of it would be a second rifle at the wrist,
            // and then this line cloned the player's 349-bone skinned viewmodel onto every bot's
            // hand anyway. Three extra skinned rifles, floating beside three bots, is the black
            // shards in the frame. The bot keeps the rifle its own model carries.
            const botGun = null;
            botMark(i, 'heldWeapon');
            let botChestW = null;
            // the chest rifle replaces the hand one on the bots too: the bodies he
            // actually looks at all match are the enemies
            try {
                const bb = {}; const idxb = (e) => { bb[e.name] = e; e.children.forEach(idxb); }; idxb(body);
                const ck = Object.keys(bb).find((n) => /Bip01_Spine2|Bip01_Spine1/.test(n));
                if (ck) { /* chest mount reverted; the hand rifle is the carry */ }
            } catch (e) { }
            // The mesh trim is gone. It hid whole bots once and then took their
            // heads off, and it was only saving draw calls we no longer need:
            // three bots on screen cost about 300 calls, which is fine. A bot is
            // now the whole soldier, nothing missing.
            // A FLASH IS LIGHT, NOT GEOMETRY, AND THIS ONE WAS DRAWING AS A BLACK TRIANGLE.
            // The material was unlit with a BLACK diffuse (0,0,0) and the glow put in `emissive`
            // only - and an unlit material draws its diffuse, so every flash was a hard black
            // card that appeared mid-view and vanished. The audit caught it at 30/30 ammo having
            // fired nothing: BotFlash, material Untitled, diffuse [0,0,0], blend normal.
            // Now it is an unlit ADDITIVE card with a soft radial texture: the black corners of
            // the texture add nothing, the centre is the flash, and there is no black anywhere in
            // it whatever the light is doing.
            let flashTex = null;
            try {
                const cv = document.createElement('canvas');
                cv.width = cv.height = 128;
                const g2 = cv.getContext('2d');
                const rg = g2.createRadialGradient(64, 64, 0, 64, 64, 64);
                rg.addColorStop(0.00, 'rgba(255,255,240,1)');
                rg.addColorStop(0.26, 'rgba(255,228,152,0.96)');
                rg.addColorStop(0.58, 'rgba(255,158,64,0.42)');
                rg.addColorStop(1.00, 'rgba(255,120,40,0)');
                g2.fillStyle = rg;
                g2.fillRect(0, 0, 128, 128);
                flashTex = new Texture(this.app.graphicsDevice, {
                    width: 128, height: 128, format: PIXELFORMAT_RGBA8, mipmaps: true,
                    minFilter: FILTER_LINEAR_MIPMAP_LINEAR, magFilter: FILTER_LINEAR, name: 'botFlash'
                });
                flashTex.setSource(cv);
            } catch (e) { flashTex = null; }
            const fm = new StandardMaterial();
            fm.useLighting = false;
            fm.diffuse = new Color(1, 0.90, 0.62);
            fm.emissive = new Color(1, 0.86, 0.55);
            if (flashTex) { try { fm.diffuseMap = flashTex; } catch (e) { } }
            fm.blendType = BLEND_ADDITIVE;
            fm.depthWrite = false;
            fm.cull = CULLFACE_NONE;
            try { fm.update(); } catch (e) { }
            const flash = new Entity('BotFlash');
            flash.addComponent('render', { type: 'plane', material: fm, castShadows: false });
            flash.setLocalScale(0.26, 0.26, 0.26);
            flash.setLocalPosition(0.34, 1.32, 0.5);
            flash.enabled = false;
            holder.addChild(flash);
            // THE MESH INSTANCES WERE ON NO LAYER AT ALL. Measured on the served 685, in a live
            // deathmatch with three knight bots: the bot subtree held 27 mesh instances, every one
            // with a render component of its own and mi.layer = World, and the World layer's own
            // render list contained NONE of them. The layer list is what gets submitted - draw calls
            // went 78 -> 83 for 81 mesh instances, and adding those same 27 by hand took it to 134
            // and the bots appeared on screen, knight-shaped, with shadows.
            // Setting mi.layer and r.layers does not register a mesh instance; the render component
            // registers its own on enable, and these never enable: enabledInHierarchy reads false for
            // every entity in this build, the app root included. Toggling holder.enabled and
            // reparenting the body both failed to register them. So it is done here, by hand, after
            // the body, the rifle and the flash are all in the holder.
            let botMis = [];
            try {
                const world = this.app.scene.layers.getLayerByName('World') || this.app.scene.layers.getLayerById(LAYERID_WORLD);
                if (world) {
                    const missing = [];
                    holder.forEach((e) => {
                        const r = e.render;
                        if (!r || !r.meshInstances || !r.meshInstances.length) return;
                        try { r.layers = [world]; } catch (err) { }
                        for (const mi of r.meshInstances) {
                            if (!mi.layer) mi.layer = world;
                            botMis.push(mi);
                            if (world.meshInstances.indexOf(mi) < 0) missing.push(mi);
                        }
                    });
                    if (missing.length) world.addMeshInstances(missing, false);
                    // AND THE SKIN INSTANCES. Registering a mesh instance by hand skips the render
                    // component's own enable path, which is what clones a skin instance for a skinned
                    // mesh - so a registered knight would have drawn in bind space, i.e. as shards.
                    // This is the engine's own method for exactly that step.
                    holder.forEach((e) => {
                        const r = e.render;
                        if (!r || !r.meshInstances || !r.meshInstances.length) return;
                        if (typeof r._cloneSkinInstances === 'function') { try { r._cloneSkinInstances(); } catch (err) { } }
                    });
                }
            } catch (e) { console.warn('bot layer registration skipped', e && e.message); }
            // a registered mesh instance no longer follows its entity's enabled flag on its own, so
            // the visible flag is kept in step with the holder by updateBots
            for (const mi of botMis) { mi.visible = !!holder.enabled; }
            holder.setPosition(spots[i][0], this.groundHeightAt(spots[i][0], spots[i][1], baseY), spots[i][1]);
            const t = {
                entity: holder, hp: 100, dead: false, flash: 0,
                box: { min: new Vec3(spots[i][0] - 0.45, baseY + 0.15, spots[i][1] - 0.45),
                       max: new Vec3(spots[i][0] + 0.45, baseY + 1.85, spots[i][1] + 0.45) }
            };
            // the rig ships with no animation clips, so the walk is procedural:
            // the legs swing from the distance he has actually travelled, which
            // is what stops him gliding across the snow like a statue
            const bones = {};
            const indexBones = (e) => { bones[e.name] = e; e.children.forEach(indexBones); };
            indexBones(body);
            // BOTH BONE FAMILIES. The bot body is the Kevin rig (B-thigh.L, B-shin.L,
            // B-upperArm.L, B-foot.R) and this only looked for Bip01_*, so every bot's stride
            // wrote to null and the bodies glided - the same silent no-op as the friend's body.
            const boneOf = (...pats) => {
                for (const re of pats) { const k = Object.keys(bones).find((n) => re.test(n)); if (k) return bones[k]; }
                return null;
            };
            const snap = (e) => { if (!e) return null; const a = e.getLocalEulerAngles(); return { x: a.x, y: a.y, z: a.z }; };
            // THE ALIAS TABLE. The walk cycle writes eulers on bones found BY NAME, and a rig with
            // different names made the stride a silent no-op - the fault that has cost this build
            // more than any other. The textured soldier's rig says upleg.L / leg.L / arm.L /
            // forearm.L / foot.L, so those are the third set of names this lookup knows.
            const thighL = boneOf(/Bip01_L_Thigh/, /^B-thigh\.L$/, /^upleg\.L$/), thighR = boneOf(/Bip01_R_Thigh/, /^B-thigh\.R$/, /^upleg\.R$/);
            const calfL = boneOf(/Bip01_L_Calf/, /^B-shin\.L$/, /^leg\.L$/), calfR = boneOf(/Bip01_R_Calf/, /^B-shin\.R$/, /^leg\.R$/);
            const armL = boneOf(/Bip01_L_UpperArm/, /^B-upperArm\.L$/, /^arm\.L$/), armR = boneOf(/Bip01_R_UpperArm/, /^B-upperArm\.R$/, /^arm\.R$/);
            const footR = boneOf(/Bip01_R_Foot/, /^B-foot\.R$/, /^foot\.R$/);
            const walk = { phase: 0, thighL, thighR, calfL, calfR, armL, armR, footR,
                bTL: snap(thighL), bTR: snap(thighR), bCL: snap(calfL), bCR: snap(calfR),
                bAL: snap(armL), bAR: snap(armR), bFR: snap(footR) };
            // TEAMS. The bots are split between the two sides, and his kills score for his.
            // They do not fight each other yet - every bot's target is the player - so the
            // other team's score only moves when he dies. That is the honest state of it.
            const bot = { holder, body, flash, mis: botMis, gun: botGun, chestWeapon: botChestW, target: t, name: names[i], spot: spots[i], nextFire: 0, respawnAt: 0, walk, ev: botEv, evRun: botEvRun, swat: useSwat, knightBody: useKnight, clip: 'idle', team: (i % 2) ? 'B' : 'A' };
            t.onDeath = (killer) => {
                t.dead = true;
                // he drops where he stood instead of blinking out: the body tips
                // over and settles, then disappears
                // START THE FALL ON THIS FRAME. The fall used to depend entirely on the death clock
                // being stepped by updateBots; if that clock did not advance the body simply stood
                // there with the kill registered, which is exactly what the audit's frame shows.
                // The stagger is skipped and the body is already tipping when the frame is drawn.
                bot.dying = 0.12;
                try { bot.holder.setEulerAngles(-25, bot.deathYaw !== undefined ? bot.deathYaw : bot.holder.getEulerAngles().y, 0); } catch (e) { }
                // the corpse keeps its hand, so a rifle parented there stands straight
                // up out of a body lying prone. Hide the weapon with him and bring it
                // back when he does.
                try { if (bot.gun) bot.gun.enabled = false; if (bot.chestWeapon) bot.chestWeapon.enabled = false; } catch (e) { }
                // remember which way he was facing, so the body goes over backwards
                // away from the shot instead of always folding the same way
                try { bot.deathYaw = holder.getEulerAngles().y; } catch (e) { bot.deathYaw = 0; }
                // ?ragdoll=1: the body falls as 14 physics bodies joined by the bone
                // constraints, and the mesh is driven from them. It is refused when
                // the corpse is far away or when the module cannot build the rig,
                // and the canned tip below is then the whole death.
                if (this.ragdoll) this.ragdoll.die(bot);
                // WHOEVER DID IT GETS CREDIT. Called with no argument it is his kill; called
                // with the bot that shot him it is a bot kill, and the score goes to that bot's
                // team without touching his own kills or score. Without this the duel counted
                // a bot kill as his, twice, and the feed said YOU killed a bot he never fired at.
                if (killer) {
                    this.teamScore[killer.team]++;
                    this.addKill(killer.name, bot.name);
                } else {
                    this.kills++;
                    this.score += 100;
                    this.teamScore.A++;
                    this.addKill('YOU', bot.name);
                }
                this.updateHud();
                this.checkMatchEnd();
                bot.respawnAt = performance.now() + 5000;
            };
            this.wp.targets.push(t);
            this._bots.push(bot);
        }
    }

    // A respawn re-arms the bots with armBotsQuiet, but the gate clearing did not:
    // the pause froze them mid-aim, and the instant the phone was upright again they
    // resumed firing while his thumbs were still off the glass. That is what he
    // described as "the screen flipped and I was dead". Same mechanism, shorter
    // window: he is re-orienting, not respawning, and the bots did not move.
    _rearmBotsQuiet(ms) {
        if (!this._bots || !this._bots.length) return;
        // never shorten a window that is already running: closing SET inside the
        // first three seconds of a match must not cut the opening quiet to 1.5 s
        this._botsQuiet = Math.max(this._botsQuiet || 0, performance.now() + (ms || 1500));
        for (const b of this._bots) b.nextFire = Math.max(b.nextFire || 0, this._botsQuiet + 150 + Math.random() * 500);
    }

    armBotsQuiet() {
        if (!this._bots || this._botsArmed) return;
        this._botsArmed = true;
        this._botsQuiet = performance.now() + 3000;
        for (const b of this._bots) b.nextFire = this._botsQuiet + 200 + Math.random() * 600;
        // the player is only put on his real spawn when play starts, so the bots
        // are placed relative to him now
        const p0 = this.player.getPosition();
        this.placeBotsAround(p0);
        // remember where that was: the very next frame is where the map drops him
        // on his spawn, and that jump has to be seen to re-place them
        this._botsPrevP = { x: p0.x, z: p0.z };
    }

    // one bot straight down his view, the other two off to the sides. Called
    // when play starts and again if he is teleported onto the real spawn.
    placeBotsAround(p) {
        if (!this._bots) return;
        let fx = 0, fz = -1;
        try {
            const f = this.camera.forward;
            const fl = Math.hypot(f.x, f.z) || 1;
            fx = f.x / fl; fz = f.z / fl;
        } catch (e) { }
        const rx = -fz, rz = fx;                       // right-hand side of his view
        // the near bot has to read as a person walking at him, not a dot: at
        // this camera's 78 degree vertical field of view a 1.9 m soldier is only
        // ~57 px tall at 8 m, so he spawns at 5 m and walks in to 4.2 m
        const layout = [[5, 0], [15, -7], [19, 8]];
        const holds = [4.2, 11, 12];
        for (let i = 0; i < this._bots.length; i++) {
            const spec = layout[i] || layout[0];
            const b = this._bots[i];
            b.holdDist = holds[i] || 11;
            const x = p.x + fx * spec[0] + rx * spec[1];
            const z = p.z + fz * spec[0] + rz * spec[1];
            b.holder.setPosition(x, p.y, z);
            const t = b.target;
            t.hp = 100; t.dead = false;
            t.box.min.set(x - 0.45, p.y + 0.15, z - 0.45);
            t.box.max.set(x + 0.45, p.y + 1.85, z + 0.45);
            b.holder.enabled = true;
            try { if (b.gun) b.gun.enabled = true; if (b.chestWeapon) b.chestWeapon.enabled = true; } catch (e) { }
        }
    }

    // if the start gesture never arrives (a reload while already playing, a
    // harness driving the page), the bots still have to wake up eventually
    botsSafetyArm(now) {
        // no timer: the bots only wake when he actually starts playing
        return;
    }

    // ------------------------------------------------------------- ragdoll
    updateBots(dt) {
        if (!this._bots || !this.player) return;
        const p = this.player.getPosition();
        // THE CAMERA, DECLARED ONCE. The damage arc below reads cam.forward, and cam was never
        // declared in this scope - so the 42% damage roll threw a ReferenceError BEFORE takeDamage,
        // which is why a bot could shoot him all match and never hurt him. One read of the game's
        // own camera per frame, not a findByName walk of the tree.
        const cam = this.camera;
        const now = performance.now();
        const baseY = p.y;
        // THE BOTS WERE TIED TO HIS VERTICAL. Every placement below used baseY, which is the
        // PLAYER's y, so they jumped when he jumped and went up with him onto a roof - his report,
        // exactly. Each bot now takes the ground under its OWN feet from the voxel floor, and falls
        // back to his height only when the map cannot answer.
        // SEEDED FROM THE BOT, NOT FROM HIS SPAWN. groundHeightAt takes the highest surface at or
        // below `from` + 1.2, so passing the player's floor made every bot in the Pit read the RIM as
        // its ground and stand at rim height over the terraces - one bot measured 6 m in the air over
        // a terrace at -6, another 9 m under the rim inside the pit wall.
        const botGround = (x, z, fromY) => this.groundHeightAt(x, z, (fromY != null) ? fromY : baseY);
        // THE PER-FRAME SCENE SEARCH IS GONE. This looked up the Camera entity on EVERY FRAME and
        // then never used the result - `cam` appeared nowhere else in updateBots at the time. findByName walks the
        // entity tree, and that tree just got much bigger: three bots with six meshes and 41 bones
        // each, plus a full clone of the player's viewmodel per bot for the rifle, which is another
        // few hundred nodes each. A dead search over a graph that grew by about a thousand nodes is
        // exactly the kind of per-frame cost that shows up as a page that stops answering a second
        // after the bots come alive, and it never appears in an instantiation measurement.
        this.botsSafetyArm(now);
        // the map drops him on his real spawn a moment after play starts: if he
        // jumps further than a frame of running, put the bots around the new spot
        const jump = this._botsPrevP ? Math.hypot(p.x - this._botsPrevP.x, p.z - this._botsPrevP.z) : 999;
        this._botsPrevP = { x: p.x, z: p.z };
        if (this._botsArmed && jump > 1.5) this.placeBotsAround(p);
        for (const b of this._bots) {
            // the bot's mesh instances are registered with the World layer by hand (see spawnBots),
            // so they no longer follow the holder's enabled flag by themselves
            if (b.mis && b.mis.length) {
                const vis = !!b.holder.enabled;
                if (b._visOn !== vis) { b._visOn = vis; for (const mi of b.mis) mi.visible = vis; }
            }
            const t = b.target;
            // the rigged bots' own animation, one clip each, stepped here - but NOT on a corpse:
            // a dead body breathing through the idle clip while it is supposed to be falling is
            // the "killed it and it stood there" report with an animation on top
            if (b.evRun || b.ev) {
                const q0 = b.holder.getPosition();
                const moved = b._lastPos ? Math.hypot(q0.x - b._lastPos.x, q0.z - b._lastPos.z) / Math.max(dt, 1e-3) : 0;
                b._lastPos = { x: q0.x, z: q0.z };
                const want = moved > 0.6 ? 'run' : 'idle';
                if (want !== b.clip && (want === 'run' ? b.evRun : b.ev)) { b.clip = want; if (b.animT !== undefined) b.animT = 0; }
                const ev = b.clip === 'run' ? b.evRun : b.ev;
                if (ev && !t.dead) { try { ev.update(dt > 0 ? dt : 0.016); } catch (e) { } }
            }
            if (t.dead) {
                if (b.dying !== undefined && b.dying >= 0) {
                    if (this.ragdoll && this.ragdoll.pose(b, dt)) continue;
                    // he lies there for three seconds, then the snow takes him over
                    // the last 0.4: one transform on the holder, no material change
                    // a physics corpse stays a beat longer than a canned one: the
                    // freeze lands at 4 s, so hiding at 3 s meant he saw a moving
                    // body vanish instead of a still one lie there
                    const HOLD = 3.0, DROP = 0.4;
                    b.dying += dt * this.deathClockScale;
                    if (typeof window.__dustDeathClock === 'number') b.dying = window.__dustDeathClock;
                    if (window.DUST_DIAG) window.DUST_DIAG.death = b.dying;
                    // stagger, then go over backwards, then lie there a beat and
                    // sink. Call of Duty's bodies do not snap to the floor.
                    const STAG = 0.10, FALL = 0.52, REST = 0.70, SINK = 0.45;
                    const dy = b.deathYaw !== undefined ? b.deathYaw : b.holder.getEulerAngles().y;
                    let tip = 0, sink = 0;
                    if (b.dying < STAG) {
                        tip = -7 * (b.dying / STAG);
                    } else if (b.dying < STAG + FALL) {
                        const k = (b.dying - STAG) / FALL;
                        const e = 1 - Math.pow(1 - k, 3);
                        tip = -7 - 83 * e;
                    } else if (b.dying < STAG + FALL + REST) {
                        tip = -90;
                    } else {
                        const k = Math.min(1, (b.dying - STAG - FALL - REST) / SINK);
                        tip = -90;
                        // no sink at all. A body moving downward through the floor
                        // reads as a glitch every time it happens, and no reference
                        // frame shows one. The body simply lies there and is taken
                        // away when the pool needs the slot.
                        sink = 0;
                    }
                    b.holder.setEulerAngles(tip, dy, 0);
                    // THE CORPSE LIES ON THE GROUND UNDER IT. This used to be a constant,
                    // baseY + 0.05, where baseY is HIS floor - so a bot that fell on a
                    // container top, a ramp or a kerb was placed at the player's height and
                    // hung in the air, and one that fell below him sank through the floor.
                    // The body is measured instead: the real floor at the body's own x,z,
                    // and the lowest bone of the posed body, every frame while it falls, so
                    // it comes to rest ON the surface rather than near it.
                    const q0 = b.holder.getPosition();
                    // THE CORPSE FELL TO THE PLAYER'S HEIGHT, NOT THE GROUND. The fallback was
                    // baseY + 0.05 - the PLAYER's floor - and the refinement below never fired,
                    // because it scans for bones named "j_*" which is the PROCEDURAL body; the
                    // rigged bones are "B-*". So a bot killed anywhere but on the player's own floor
                    // hung in the air, which is the corpse in the audit's frame. The fallback is the
                    // ground under the CORPSE now, and the scan accepts both naming schemes.
                    let restY = this.groundHeightAt(q0.x, q0.z, q0.y) + 0.05 - sink;
                    try {
                        // PROBE DOWN FROM THE CORPSE'S OWN HEIGHT, not from two metres above it.
                        // Measured: probing from q0.y + 2.0 at a corpse beside a pillar returned the
                        // PILLAR TOP (4.00) and would have lifted the body onto it. The surface a
                        // corpse rests on is the first one BELOW it.
                        const floorHere = (this.voxel && this.voxel.floorAt)
                            ? this.voxel.floorAt(q0.x, q0.y + 0.1, q0.z, 8) : baseY;
                        if (isFinite(floorHere)) {
                            let minY = Infinity;
                            const scanBody = (n) => {
                                if (n.name && (n.name.charAt(0) === 'j_' || /^B-/.test(n.name))) {
                                    const wp = n.getPosition();
                                    if (wp.y < minY) minY = wp.y;
                                }
                                n.children.forEach(scanBody);
                            };
                            if (b.body) scanBody(b.body);
                            if (isFinite(minY)) restY = q0.y + (floorHere + 0.02 - minY);
                        }
                    } catch (e) { }
                    b.holder.setPosition(q0.x, restY, q0.z);
                    // (the 2.6 m drop that used to be here is gone: the body lies
                    // where it fell and is hidden when the clock runs out)
                    if (b.dying > HOLD) {
                        // remember the clock value at the moment he is hidden, so a
                        // probe can prove the body was not taken away early
                        b.hiddenClock = b.dying;
                        b.dying = -1;
                        b.holder.enabled = false;
                    }
                }
                if (now > b.respawnAt) {
                    // come back away from him, so he never has one in his face
                    // A RESPAWN POINT MUST BE CLEAR GROUND. This used to place the bot at
                    // a random point 16-24 m away with no collision test at all: if that
                    // landed inside a container the bot then slid out through the wall on
                    // its next move, which is the "characters walk through walls" report,
                    // repeated every time that bot died.
                    let best = null;
                    for (let k = 0; k < 12 && !best; k++) {
                        const ang = Math.random() * Math.PI * 2;
                        const dist = 16 + Math.random() * 8;
                        const cx = p.x + Math.cos(ang) * dist, cz = p.z + Math.sin(ang) * dist;
                        const ground = this.voxel ? this.voxel.floorAt(cx, baseY + 2.5, cz, 6) : baseY;
                        if (!isFinite(ground)) continue;
                        const clear = (ox, oz) => !(this.voxel && this.voxel.blocks(cx + ox, ground + 0.9, cz + oz, ground));
                        if (clear(0, 0) && clear(BOT_RADIUS, 0) && clear(-BOT_RADIUS, 0) && clear(0, BOT_RADIUS) && clear(0, -BOT_RADIUS)) best = [cx, cz, ground];
                    }
                    if (!best) best = [b.spot[0], b.spot[1], baseY];
                    b.holder.setPosition(best[0], best[2], best[1]);
                    t.hp = 100;
                    t.dead = false;
                    b.dying = undefined;
                    // the bones are left where the ragdoll put them, so the body has
                    // to be re-posed before it walks again
                    b.holder.setEulerAngles(0, b.holder.getEulerAngles().y, 0);
                    b.holder.enabled = true;
                    b.nextFire = now + 900;
                }
                continue;
            }
            // A BOT MUST SHOW WHAT IT DID. He has to be able to name a bot's move from its
            // silhouette at 10-15 m: crouched low and compact, sliding with the body tipped and
            // the legs out, or up in the air. The numbers come from `_bodyStance`, the same
            // function the player's own stance and the friend's body use, so a bot's crouch is
            // his crouch and not a second invention.
            if (b.body) {
                if (b.moveWait === undefined) { b.moveWait = 1.5 + Math.random() * 3; b.moveLeft = 0; b.moveKind = ''; b.moveSeed = Math.random() * 6.28; }
                if (b.moveLeft > 0) b.moveLeft -= dt;
                else {
                    b.moveWait -= dt;
                    if (b.moveWait <= 0) {
                        const r = Math.random();
                        b.moveKind = r < 0.45 ? 'crouch' : (r < 0.80 ? 'slide' : 'jump');
                        b.moveLeft = b.moveKind === 'crouch' ? 1.8 : (b.moveKind === 'slide' ? 0.9 : 0.8);
                        b.moveTotal = b.moveLeft;
                        b.moveWait = 3.5 + Math.random() * 4;
                    }
                }
                const k = (b.moveLeft > 0 && b.moveTotal) ? (1 - b.moveLeft / b.moveTotal) : 0;
                // a short ease in and out, so nothing snaps between poses
                const ease = k <= 0 ? 0 : (k < 0.18 ? k / 0.18 : (k > 0.82 ? (1 - k) / 0.18 : 1));
                let dy = 0, tilt = 0;
                if (b.moveLeft > 0 && b.moveKind === 'crouch') {
                    const stn = this._bodyStance(1, 0);
                    dy = -stn.drop * ease; tilt = stn.tip * ease;
                } else if (b.moveLeft > 0 && b.moveKind === 'slide') {
                    const stn = this._bodyStance(0, 1);
                    dy = -stn.drop * ease; tilt = stn.tip * ease;
                } else if (b.moveLeft > 0 && b.moveKind === 'jump') {
                    dy = Math.sin(Math.PI * Math.min(1, k)) * 0.85;   // up and back down
                }
                try { b.body.setLocalPosition(0, dy, 0); b.body.setLocalEulerAngles(tilt, 0, 0); } catch (e) { }
                // A DIAGNOSTIC THAT LIES IS WORSE THAN NONE. This kept the last move kind after
                // the timer expired, so a bot that had finished a crouch read as "crouch:0"
                // forever and looked like it was stuck. It says idle when the pose is released.
                if (window.DUST_DIAG) window.DUST_DIAG.botMove = (b.moveLeft > 0 ? b.moveKind + ':' + b.moveLeft.toFixed(2) : 'idle');
            }
            const hp = b.holder.getPosition();
            // A BOT WITH NO PLAYER TO FIGHT MUST GO AND FIND ONE. His own team's bots have no
            // reason to walk at him, and standing still is why every cross-team pair stayed
            // behind cover - measured: two pairs 12.2 and 15.5 m apart, both with the line
            // blocked at 8.75 and 2.00 m. They now walk at the nearest enemy bot, through the
            // same wall-sliding movement the approach to him uses.
            let aimX = p.x, aimZ = p.z;
            b._huntQ = null; b._huntD = 1e9;
            if (b.team === 'A') {
                let bestD = 1e9, bestQ = null;
                for (const o of (this._bots || [])) {
                    if (o === b || !o.holder || o.team === 'A' || (o.target && o.target.dead)) continue;
                    const q = o.holder.getPosition();
                    const dd = Math.hypot(q.x - hp.x, q.z - hp.z);
                    if (dd < bestD) { bestD = dd; bestQ = q; }
                }
                if (bestQ) { aimX = bestQ.x; aimZ = bestQ.z; b._huntQ = bestQ; b._huntD = bestD; }
            }
            const dx = aimX - hp.x, dz = aimZ - hp.z;
            const d = Math.hypot(dx, dz) || 1;
            const hold = b.holdDist || 11;
            // STOP AND SHOOT. A bot whose line to the bot it is hunting is already clear does
            // not need to close: it needs to plant its feet and fire. Closing anyway is what
            // walked both of them behind cover - measured on the build before this, a pair 4 m
            // apart in plain view ended 3.8 m apart with a wall between them, and 180 s of
            // match time produced no bot-on-bot kill at all.
            let planted = false;
            if (b.team === 'A' && b._huntQ && b._huntD > 3.5 && b._huntD <= 22 && this._botLine(hp, b._huntQ)) {
                if (!b.plantAt) b.plantAt = now;
                planted = now < b.plantAt + 1600;
                b._plantTicks = (b._plantTicks || 0) + 1;
            } else {
                b.plantAt = 0;
            }
            let moved = 0;
            // far away they run in, close up they walk: a bot that crawls at one
            // speed reads like a target dummy
            const speed = now < (this._botsQuiet || 0) ? 1.5 : (d > 18 ? 3.5 : 2.3);
            // WALLS. Only the circling branch used to test the ground it was moving
            // onto, so a bot walked straight through geometry on the way in and on the
            // way out and ended up inside a container or out the far side of it. Every
            // branch goes through this now: try the step, and if it is solid, slide
            // along the wall with the two perpendicular steps before giving up.
            // THREE FIXES IN ONE TEST.
            // (a) A BODY, NOT A POINT: one sample at the centre let a bot overlap a wall
            // by half its width and slip through any gap narrower than its shoulders.
            // Four samples at BOT_RADIUS around the centre now. 0.35 m is under the
            // player's own 0.42 m, so anywhere he fits a bot fits.
            // (b) THE BOT'S OWN HEIGHT, NOT ITS SPAWN HEIGHT: baseY was frozen when the
            // bot spawned, so on raised ground the sample passed above a low wall and the
            // bot walked through it. It tests from the feet it is standing on now.
            const botBlocked = (x, z) => {
                if (!this.voxel || !this.voxel.blocks) return false;
                const feet = b.holder.getPosition().y;
                const R = BOT_RADIUS;
                return this.voxel.blocks(x + R, feet + 0.9, z, feet)
                    || this.voxel.blocks(x - R, feet + 0.9, z, feet)
                    || this.voxel.blocks(x, feet + 0.9, z + R, feet)
                    || this.voxel.blocks(x, feet + 0.9, z - R, feet);
            };
            const botMove = (nx, nz) => {
                if (!botBlocked(nx, nz)) { b.holder.setPosition(nx, botGround(nx, nz, b.holder.getPosition().y + 0.6), nz); return true; }
                // counted, so a run can prove bots refuse walls instead of walking through them
                this._botBlockedSteps = (this._botBlockedSteps || 0) + 1;
                const sx = nx - hp.x, sz = nz - hp.z;
                // STICKY SIDE. Trying the same perpendicular first every tick made the bot
                // walk back the way it came as soon as its bearing to the player wobbled -
                // two of three bots stood at a wall vibrating 0.2 m for a whole match.
                // It picks a side on the first block and keeps it until that side is
                // blocked too, then flips. The choice lives on the bot, not in here.
                // PROJECT the intended step onto the wall tangent instead of rotating it
                // 90 degrees. A quarter turn throws away all the along-wall progress the
                // approach direction had, so the bot orbited the wall at a fixed distance
                // for a whole match. The tangent keeps whatever component of the approach
                // runs along the wall, which is what closes the gap when the wall is at
                // an angle. The normal comes from probing the four cardinals from here.
                const held = b.slideSide === -1 ? -1 : 1;
                const e = 0.45;
                let nX = 0, nZ = 0;
                if (botBlocked(hp.x + e, hp.z)) nX -= 1;
                if (botBlocked(hp.x - e, hp.z)) nX += 1;
                if (botBlocked(hp.x, hp.z + e)) nZ -= 1;
                if (botBlocked(hp.x, hp.z - e)) nZ += 1;
                const nLen = Math.hypot(nX, nZ);
                let tries = null;
                if (nLen > 0.1) {
                    nX /= nLen; nZ /= nLen;
                    const dot = sx * nX + sz * nZ;
                    let tx = sx - dot * nX, tz = sz - dot * nZ;
                    const tLen = Math.hypot(tx, tz);
                    if (tLen > 1e-3) {
                        const sLen = Math.hypot(sx, sz) || e;
                        tx = tx / tLen * sLen; tz = tz / tLen * sLen;
                        tries = [[tx, tz], [-tx, -tz]];
                    }
                }
                if (!tries) {
                    tries = held === 1 ? [[-sz, sx], [sz, -sx]] : [[sz, -sx], [-sz, sx]];
                }
                for (let i = 0; i < 2; i++) {
                    const cx = hp.x + tries[i][0], cz = hp.z + tries[i][1];
                    if (!botBlocked(cx, cz)) {
                        b.slideSide = i === 0 ? held : -held;   // flip only when the held side fails
                        b.holder.setPosition(cx, botGround(cx, cz, b.holder.getPosition().y + 0.6), cz);
                        return true;
                    }
                }
                return false;
            };
            // no net progress for 3 s means the sticky side is the wrong one, or a corner
            // has it pinned: try the other side regardless of which one it is holding
            if (b._lastGap == null || d < b._lastGap - 0.15) { b._lastGap = d; b._stuckAt = now; }
            else if (now - (b._stuckAt || now) > 3000 && botBlocked(hp.x + (dx / d) * 0.8, hp.z + (dz / d) * 0.8)) {
                // ONLY when the straight line to him is actually solid. Without this the
                // timer fired on any slow tick and backed a bot out of open ground, which
                // read as every bot slowly retreating.
                // ESCALATE, do not flip. Reversing the slide just retraced the arc it had
                // already walked, which turned a slow orbit into a standing vibration.
                // Instead: find the freest direction away from the player and back out
                // along it for a beat, then re-approach. A bot in a recess whose only
                // exit points away from him is only ever moved by this.
                let best = null, bestScore = -2;
                for (let i = 0; i < 8; i++) {
                    const a = i * Math.PI / 4;
                    const ux = Math.cos(a), uz = Math.sin(a);
                    if (botBlocked(hp.x + ux * 1.6, hp.z + uz * 1.6)) continue;
                    const away = -(ux * dx + uz * dz) / d;
                    if (away > bestScore) { bestScore = away; best = [ux, uz]; }
                }
                b._backoutDir = best || [dx / d, dz / d];
                b._backoutUntil = now + 1200;
                b._stuckAt = now;
                b._lastGap = d;
            }
            // backing out of a pocket takes priority for its beat
            let backedOut = false;
            if (b._backoutUntil && now < b._backoutUntil && b._backoutDir) {
                const bstep = Math.min(2.4 * dt, 3);
                if (botMove(hp.x + b._backoutDir[0] * bstep, hp.z + b._backoutDir[1] * bstep)) moved = bstep;
                backedOut = true;
            }
            if (backedOut) {
                /* done for this tick */
            } else if (planted) {
                // the shot is there: no step at all this tick, and the stuck timer is held
                // off because standing still on purpose is not being stuck
                b._stuckAt = now;
                b._lastGap = d;
            } else if (d > hold + 0.8) {
                // close the gap
                const step = Math.min(speed * dt, d - hold);
                if (botMove(hp.x + (dx / d) * step, hp.z + (dz / d) * step)) moved = step;
            } else if (d < hold - 1.4) {
                // too close: back off a little
                const step = Math.min(1.2 * dt, hold - d);
                if (botMove(hp.x - (dx / d) * step, hp.z - (dz / d) * step)) moved = step;
            } else {
                // in range: keep circling him instead of standing like a statue
                if (!b.strafeDir) { b.strafeDir = Math.random() < 0.5 ? 1 : -1; b.strafeLeft = 1.8 + Math.random() * 2.2; }
                // counted in game time, not wall clock: on a slow frame rate the
                // wall-clock version flipped direction far too often
                b.strafeLeft -= dt;
                if (b.strafeLeft <= 0) { b.strafeDir = -b.strafeDir; b.strafeLeft = 1.8 + Math.random() * 2.6; }
                const step = Math.min(1.45 * dt, 3);
                const sx2 = -dz / d, sz2 = dx / d;          // sideways in the yard
                const nx2 = hp.x + sx2 * step * b.strafeDir, nz2 = hp.z + sz2 * step * b.strafeDir;
                // do not strafe into a wall
                if (botMove(nx2, nz2)) {
                    moved = step;
                } else {
                    b.strafeDir = -b.strafeDir;
                    b.strafeLeft = 1.2;
                }
            }
            // THE BODY TURNS. It never did: a bot's yaw was written on a flinch, on death
            // and on respawn, and nowhere else, so from spawn to kill it walked, backed off
            // and circled while still facing the direction it spawned in. That is the
            // "الشخصية متلفش" he is talking about, seen from the other player's side, and it
            // is why a punch looked like it came out of his back. The body now faces his
            // target when he is planted or in range, and faces the way he is walking
            // otherwise, turning at a bounded rate instead of snapping.
            try {
                const hpNow = b.holder.getPosition();
                if (!b._prevPos) b._prevPos = { x: hpNow.x, z: hpNow.z };
                const mdx = hpNow.x - b._prevPos.x, mdz = hpNow.z - b._prevPos.z;
                b._prevPos.x = hpNow.x; b._prevPos.z = hpNow.z;
                const curYaw = b.holder.getEulerAngles().y;
                let wantYaw = curYaw;
                if (planted || d < hold + 2.5) {
                    wantYaw = Math.atan2(dx, dz) * 180 / Math.PI + 180;
                } else if (Math.hypot(mdx, mdz) > 0.0005) {
                    wantYaw = Math.atan2(mdx, mdz) * 180 / Math.PI + 180;
                }
                let dyaw = ((wantYaw - curYaw + 540) % 360) - 180;
                const maxTurn = 240 * Math.max(dt, 0.001);
                if (dyaw > maxTurn) dyaw = maxTurn; else if (dyaw < -maxTurn) dyaw = -maxTurn;
                // THE SMOOTHED TURN IS KEPT, NOT THROWN AWAY. This used to write the bounded yaw
                // here and then have it overwritten four lines later by the exact target yaw, so
                // every bot snapped round instantly and the whole block was dead code. The result
                // is handed to the final write below, which is the only place the facing is set.
                if (Math.abs(dyaw) > 0.01) b._faceYaw = curYaw + dyaw;
            } catch (e) { }
            this.animateBotWalk(b, moved, botGround(b.holder.getPosition().x, b.holder.getPosition().z, b.holder.getPosition().y + 0.6));
            if (moved > 0) {
                b._stepAcc = (b._stepAcc || 0) + moved;
                if (b._stepAcc >= 2.1) {
                    b._stepAcc = 0;
                    this.footstep(Math.hypot(hp.x - p.x, hp.z - p.z));
                }
            }
            // face him, and lean back for a beat when the shot lands. THE YAW IS THE SMOOTHED ONE:
            // writing the exact target here is what made the turn above pointless, and it is why a
            // bot read as firing the wrong way - it was always snapped to the player, never turning.
            const flinch = t.flash > 0 ? (t.flash / 0.12) * 9 : 0;
            const faceYaw = (b._faceYaw != null) ? b._faceYaw : Math.atan2(dx, dz) * 180 / Math.PI + 180;
            b.holder.setEulerAngles(-flinch, faceYaw, 0);
            // hit box follows the body
            const np = b.holder.getPosition();
            t.box.min.set(np.x - 0.45, np.y + 0.15, np.z - 0.45);
            t.box.max.set(np.x + 0.45, np.y + 1.85, np.z + 0.45);
            // shoot back
            // he must be able to see him: a shot through a container reads as broken
            // NO VOXEL, NO TEST, NO BLOCKER. This whole check sat under `if (this.wp && this.wp.voxel)`
            // and canSee defaulted to TRUE, so on every arena that took the blockout path - the Pit,
            // the Port, Dunes, Raised - there was no line-of-sight test at all: a bot shot him
            // through a container and engaged him through cover. The arena boxes are already the
            // authority for the collision, the ground query and the bullet raycast; they are the
            // fallback here too, so the check never degrades to a pass-through default again.
            const eye = new Vec3(np.x, np.y + 1.5, np.z);
            const tgt = new Vec3(p.x, p.y + 1.0, p.z);
            const dv = tgt.sub(eye);
            const len = dv.length() || 1;
            dv.normalize();
            let canSee = !this.lineBlocked(eye, dv, len);
            // acquisition: how long from first sight to the first shot, and how long
            // the engagement ran. CoD Mobile is 0.35 s visible-to-kill and a kill
            // every 2.5-3 s in a busy stretch.
            if (canSee) {
                if (!b.seenAt) b.seenAt = now;
                if (b.acquireAt == null) b.acquireAt = b.seenAt + 250 + Math.random() * 150;
            } else {
                if (b.seenAt) {
                    const len = (b.lastShotAt || b.seenAt) - b.seenAt;
                    if (b.lastShotAt) window.DUST_ENGAGE = { acquireMs: Math.round((b.firstShotAt || 0) - b.seenAt), engageMs: Math.round(len) };
                    b.seenAt = 0; b.acquireAt = null; b.firstShotAt = 0; b.lastShotAt = 0;
                }
                b.nextFire = now + 250;
            }
            const engaged = this._engaged || (this.mv && (this.mv.speed > 0.6 || this.mv.state === 'sprint'));
            if (engaged) this._engaged = true;
            // ONLY THE ENEMY TEAM SHOOTS HIM. Every bot used to target the player, including
            // the ones on his own side, which made the teams a label rather than a side.
            if (b.team === 'B' && canSee && d < 30 && now > b.nextFire && now > (b.acquireAt || 0) && now > (this._botsQuiet || 0)) {
                if (!b.firstShotAt) b.firstShotAt = now;
                b.lastShotAt = now;
                b.nextFire = now + 700 + Math.random() * 500;
                b.flash.enabled = true;
                setTimeout(() => { b.flash.enabled = false; }, 70);
                this.botShot(d);
                if (Math.random() < 0.42) {
                    // angle of the shooter relative to where he is looking, so
                    // the damage arc points at the right side of the screen
                    let angDeg = 0;
                    if (cam) {
                        const f = cam.forward;
                        const fl = Math.hypot(f.x, f.z) || 1;
                        const fx = f.x / fl, fz = f.z / fl;
                        const vx = (np.x - p.x) / d, vz = (np.z - p.z) / d;
                        angDeg = Math.atan2(fx * vz - fz * vx, fx * vx + fz * vz) * 180 / Math.PI;
                    }
                    // remember who did it and from where: the death screen points
                    // the camera at him and prints his name
                    this._lastHit = { name: b.name, dx: np.x - p.x, dz: np.z - p.z, at: now };
                    this.takeDamage(6 + Math.random() * 6, angDeg);
                }
            }
            this._botDuel(b, now);
        }
    }

    // BOTS FIGHT EACH OTHER. Without this the enemy team only scored when he died, so the
    // team score was a player-only race wearing two numbers. Each bot looks for the nearest
    // living bot on the other side, inside 22 m, with a clear line, and trades shots with it
    // on the same fire timer the player engagement uses. Damage goes through the target's own
    // hp and onDeath, so the feed, the score and the respawn are the same code path.
    _botDuel(b, now) {
        // ITS OWN TIMER. nextFire belongs to the player engagement and that path rewrites it to
        // now + 250 on every frame it cannot see him, so a duel gated on nextFire could never
        // fire at all - which is exactly what twelve seconds of watching three bots 12 to 16 m
        // apart produced: nothing.
        const S0 = (this._duelStats = this._duelStats || { calls: 0, shots: 0, hits: 0, kills: 0, noTarget: 0, blocked: 0 });
        S0.calls++;
        // THE TIMER IS CHECKED LAST. It used to be checked first, so a bot whose line cleared
        // for a single tick while it was between shots threw that tick away: measured 10 clear
        // line tests out of 26,719 and not one shot fired. A clear line is the rare thing here;
        // when it happens and the weapon is ready, the shot goes now.
        if (!b.team || b.target.dead || now < (this._botsQuiet || 0)) return;
        const p0 = b.holder ? b.holder.getPosition() : null;
        if (!p0) return;
        let best = null, bestD = 1e9;
        for (const o of (this._bots || [])) {
            if (o === b || !o.target || o.target.dead || o.team === b.team) continue;
            const q = o.holder ? o.holder.getPosition() : null;
            if (!q) continue;
            const d = Math.hypot(q.x - p0.x, q.z - p0.z);
            if (d < bestD) { bestD = d; best = o; }
        }
        if (!best || bestD > 22) { S0.noTarget++; return; }
        const q = best.holder.getPosition();
        // the same three-line test the pathing uses: head, chest or knee, whichever clears
        if (!this._botLine(p0, q)) { S0.blocked++; return; }
        if (now < (b.duelNext || 0)) return;
        // MEASURED, so the answer to "does the duel actually run" is a number and not a guess
        const S = (this._duelStats = this._duelStats || { calls: 0, shots: 0, hits: 0, kills: 0, noTarget: 0, blocked: 0 });
        S.shots++;
        b.duelNext = now + 550 + Math.random() * 320;
        b.flash.enabled = true;
        setTimeout(() => { b.flash.enabled = false; }, 70);
        this.botShot(bestD);
        // MOST SHOTS MISS. A duel that always connects turns three bot fights into a race
        // that empties the score limit in ninety seconds. A rifle at 10 to 15 m in a CoD
        // match connects about half the time, and that is what this is.
        if (Math.random() > 0.5) return;
        S.hits++;
        const t = best.target;
        t.hp -= 10 + Math.random() * 6;
        t.flash = 0.12;
        if (t.hp <= 0 && t.onDeath) {
            // the victim's own death handler does the bookkeeping and the feed line, and it is
            // told who fired so the credit lands on the right team
            S.kills++;
            t.onDeath(b);
        }
    }

    // ------------------------------------------------------------- audio
    // Bots used to fire in complete silence, which made the red flash read as a
    // glitch rather than as being shot at. Same synth as the weapon, quieter and
    // pitched down, and one short cue for a hit or a kill.
    _audioCtx() {
        const wp = this.wp;
        if (!wp) return null;
        // the one context: the sample player's, never a second one
        try { if (!wp.sfx) wp.warmAudio(); } catch (e) { }
        const ac = (wp.sfx && wp.sfx.ctx) || wp.audio;
        if (!ac) return null;
        if (ac.state === 'suspended') { try { ac.resume(); } catch (e) { } }
        return ac;
    }

    // bots, hit cues and grenades go through the same master and limiter as the gun
    _audioOut() {
        const wp = this.wp;
        return (wp && wp.sfx && wp.sfx.master) || null;
    }

    botShot(dist) {
        const ac = this._audioCtx();
        if (!ac || ac.state !== 'running') return;
        const now = ac.currentTime;
        const dur = 0.17;
        const buf = ac.createBuffer(1, Math.floor(ac.sampleRate * dur), ac.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < data.length; i++) { const t = i / data.length; data[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, 3); }
        const src = ac.createBufferSource();
        src.buffer = buf;
        const lp = ac.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(1150, now);
        lp.frequency.exponentialRampToValueAtTime(240, now + dur);
        const g = ac.createGain();
        const vol = 0.18 * Math.max(0.22, 1 - (dist || 0) / 40);
        g.gain.setValueAtTime(vol, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + dur);
        src.connect(lp); lp.connect(g); g.connect(this._audioOut() || ac.destination);
        src.start(now);
    }

    // ---------------------------------------------------------------- sound cues
    // A rifle that fires and a body that hits the floor in silence is the thing that made
    // this read as a prototype: the only sounds in the build were gunshots, three impacts
    // and two oscillator blips. These are all synthesised here, so there is no sample to
    // licence and nothing to fetch.
    _noiseBuf(ac) {
        if (this._nb && this._nb.sampleRate === ac.sampleRate) return this._nb;
        const n = Math.floor(ac.sampleRate * 0.4);
        const b = ac.createBuffer(1, n, ac.sampleRate);
        const d = b.getChannelData(0);
        for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
        this._nb = b;
        return b;
    }
    _noise(vol, freq, q, dur, type) {
        const ac = this._audioCtx();
        if (!ac || ac.state !== 'running') return false;
        const src = ac.createBufferSource();
        src.buffer = this._noiseBuf(ac);
        src.playbackRate.value = 0.8 + Math.random() * 0.5;
        const bp = ac.createBiquadFilter();
        bp.type = type || 'bandpass';
        bp.frequency.value = freq;
        bp.Q.value = q;
        const g = ac.createGain();
        const now = ac.currentTime;
        g.gain.setValueAtTime(vol, now);
        g.gain.exponentialRampToValueAtTime(0.0008, now + dur);
        src.connect(bp); bp.connect(g); g.connect(this._audioOut() || ac.destination);
        src.start(now); src.stop(now + dur + 0.03);
        return true;
    }
    // a boot on snow: a soft low thump with grit over it, quieter with distance
    footstep(dist) {
        const k = Math.max(0.1, 1 - (dist || 0) / 26);
        this._noise(0.085 * k, 430 + Math.random() * 170, 0.9, 0.075);
        this._noise(0.045 * k, 1350 + Math.random() * 350, 1.3, 0.045);
    }
    // a case on the ground: a bright metallic tick, a beat after the shot
    casing() {
        const delay = 90 + Math.random() * 130;
        setTimeout(() => this._noise(0.055, 3400 + Math.random() * 1400, 6, 0.05), delay);
    }
    // mag out, mag in: two different clacks so a reload can be heard and not guessed
    reloadCue(phase) {
        if (phase === 'out') this._noise(0.1, 850 + Math.random() * 120, 1.6, 0.09);
        else {
            this._noise(0.12, 1450, 2.0, 0.07);
            setTimeout(() => this._noise(0.09, 2400, 3, 0.05), 70);
        }
    }
    // A KILL IS NOT A HIT. The hit is a short tick; the kill is a rising two-tone with a
    // body under it, so the two can never be mistaken for each other in a firefight.
    killCue() {
        const ac = this._audioCtx();
        if (!ac || ac.state !== 'running') return;
        const now = ac.currentTime;
        const o = ac.createOscillator(), g = ac.createGain();
        o.type = 'triangle';
        o.frequency.setValueAtTime(760, now);
        o.frequency.exponentialRampToValueAtTime(1240, now + 0.09);
        g.gain.setValueAtTime(0.11, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        o.connect(g); g.connect(this._audioOut() || ac.destination);
        o.start(now); o.stop(now + 0.15);
        const o2 = ac.createOscillator(), g2 = ac.createGain();
        o2.type = 'sine';
        o2.frequency.setValueAtTime(210, now + 0.05);
        o2.frequency.exponentialRampToValueAtTime(120, now + 0.2);
        g2.gain.setValueAtTime(0.0001, now);
        g2.gain.setValueAtTime(0.12, now + 0.05);
        g2.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        o2.connect(g2); g2.connect(this._audioOut() || ac.destination);
        o2.start(now + 0.05); o2.stop(now + 0.24);
    }
    // per frame, driven from the state the game already has: no new events to keep in sync
    _audioCues(dt) {
        const wp = this.wp, mv = this.mv;
        if (!wp || !mv) return;
        const sp = mv.speed || 0;
        if (mv.onGround && sp > 0.8) {
            this._stepAcc = (this._stepAcc || 0) + sp * dt;
            const stride = sp > 6.2 ? 2.45 : (mv.stanceLevel ? 1.55 : 1.95);
            if (this._stepAcc >= stride) { this._stepAcc = 0; this.footstep(0); }
        } else this._stepAcc = 0;
        if (this._lastShots == null) this._lastShots = wp.shots || 0;
        if ((wp.shots || 0) !== this._lastShots) { this._lastShots = wp.shots || 0; this.casing(); }
        const rl = !!wp.reloading;
        if (this._wasReloading === undefined) this._wasReloading = rl;
        else if (rl !== this._wasReloading) { this._wasReloading = rl; this.reloadCue(rl ? 'out' : 'in'); }
    }

    hitCue(kill) {
        // the kill gets its own cue, so a kill and a hit cannot sound the same
        if (kill) { try { this.killCue(); } catch (e) { } }
        const ac = this._audioCtx();
        if (!ac || ac.state !== 'running') return;
        const now = ac.currentTime;
        const o = ac.createOscillator();
        const g = ac.createGain();
        o.type = 'square';
        o.frequency.setValueAtTime(kill ? 700 : 1150, now);
        g.gain.setValueAtTime(0.05, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
        o.connect(g); g.connect(this._audioOut() || ac.destination);
        o.start(now); o.stop(now + 0.08);
    }

    // The player's own rig gets the same procedural cycle as the bots. In third
    // person his soldier used to slide across the snow with rigid legs, which is
    // exactly what he complained about in the enemies.
    setupPlayerWalk() {
        const bones = this.playerBones || this.charBones;
        if (!bones) return;
        const bone = (re) => { const k = Object.keys(bones).find((n) => re.test(n)); return k ? bones[k] : null; };
        const snap = (e) => { if (!e) return null; const a = e.getLocalEulerAngles(); return { x: a.x, y: a.y, z: a.z }; };
        const thighL = bone(/Bip01_L_Thigh/), thighR = bone(/Bip01_R_Thigh/);
        const calfL = bone(/Bip01_L_Calf/), calfR = bone(/Bip01_R_Calf/);
        const armL = bone(/Bip01_L_UpperArm/), armR = bone(/Bip01_R_UpperArm/);
        const footR = bone(/Bip01_R_Foot/);
        this.playerWalk = { phase: 0, thighL, thighR, calfL, calfR, armL, armR, footR,
            bTL: snap(thighL), bTR: snap(thighR), bCL: snap(calfL), bCR: snap(calfR), bAL: snap(armL), bAR: snap(armR), bFR: snap(footR) };
    }

    updatePlayerWalk(dt) {
        if (CHARACTER.mode === 'rigged') { this._kevStep(dt); return; }   // the rigged body owns its own pose
        if (this._spdForce && this.mv) { this.mv.sprintSpeed = this._spdForce; this.mv.sprintHeld = true; }
        const w = this.playerWalk;
        if (!w || !this.character) return;
        if (this.viewMode !== 'third') return;              // first person shows none of him
        const mv = this.mv;
        const speed = mv ? mv.speed : 0;
        const set = (bone, base, ax, v) => {
            if (!bone || !base) return;
            const a = { x: base.x, y: base.y, z: base.z };
            a[ax] = base[ax] + v;
            bone.setLocalEulerAngles(a.x, a.y, a.z);
        };
        const t = performance.now() / 1000;
        // stance: the body sinks into a crouch and tips over onto its front for
        // prone, pivoting at the feet so it does not float
        const cb = mv ? (mv.crouchBlend || 0) : 0;
        const pb = mv ? (mv.proneBlend || 0) : 0;
        // NO PER-POSE ROOT OFFSET. There used to be a constant here - KNEEL_DROP for the
        // crouch and 0.30 for prone - subtracted from the body root on every frame. That
        // is the offset that breaks the moment the ground is not the one plane it was
        // tuned on, and it was also fighting the measurement below, which is why the body
        // could hang in the air in one stance and sink in another. The pose now lives in
        // the bones and the root is placed on the ground by measurement only.
        const drop = 0;
        // 86 degrees, not 74: at 74 his hips stayed in the air and it read as a dive
        // rather than a body on the floor. The ground scan below keeps the bones
        // from sinking through it.
        const tip = cb * 14 + pb * 86;
        this._tipDeg = tip;          // the weapon un-tips itself against this, see _levelTpWeapon
        // Tip about the parent's right axis, not the rig's own X: the rig is Z-up
        // with a 180 yaw, so adding to its Euler X rolled him onto his side.
        if (!this._standQ) { this._standQ = new Quat(); this._standQ.setFromEulerAngles(-90, 180, 0); }
        const axis = new Vec3(1, 0, 0);
        const tipQ = new Quat();
        tipQ.setFromAxisAngle(axis, tip);
        // forward lean into the run, from the reference sheet: a slight pitch that
        // grows with speed and fades out the moment he crouches or goes prone
        // 0.20 rad is 11.5 degrees at full sprint: the reference leans into the run
        // with the shoulders ahead of the hips, and 0.10 read as bolt upright
        const leanAmt = Math.min(1, Math.max(0, (speed - 1.5) / 3.5)) * 0.20 * (1 - Math.min(1, cb + pb));
        const leanQ = new Quat();
        leanQ.setFromAxisAngle(axis, leanAmt);
        // STRAFE: turn the hips toward the movement. The body's world yaw is the
        // camera's yaw (Player carries it, the character is its child), so in a pure
        // strafe the legs swung along his forward axis while he travelled sideways -
        // the moonwalk. lat is 0 running straight and +-1 in a pure strafe; k is
        // slewed over 0.15 s like the leg fade, and it is zero at ADS so an aiming
        // player stands square. 30 degrees is the study's number, not a measurement.
        const strafeLat = (mv && mv._strafeAxis) ? mv._strafeAxis : 0;
        const spdN = Math.min(1, Math.max(0, speed / ((mv && mv.walkSpeed) || 5)));
        const aimN = (mv && mv.ads) ? 0 : 1;
        const kTarget = strafeLat * spdN * aimN;
        const slew = dt > 0 ? Math.min(1, dt / 0.15) : 1;
        this._strafeK = (this._strafeK || 0) + (kTarget - (this._strafeK || 0)) * slew;
        const kStrafe = this._strafeK;
        const q1 = new Quat();
        q1.mul2(tipQ, this._standQ);
        const outQ = new Quat();
        outQ.mul2(leanQ, q1);
        if (Math.abs(kStrafe) > 1e-4) {
            const upAxis = new Vec3(0, 1, 0);
            const hipsQ = new Quat();
            // setFromAxisAngle takes DEGREES in this build (the tip term above passes
            // 14 and 86 raw and works), and the sign is negative: measured on the
            // engine, +30 turned his front away from the movement. With the sign right
            // and the unit wrong the turn was 0.52 degrees - invisible, not subtle.
            hipsQ.setFromAxisAngle(upAxis, -kStrafe * 30);
            outQ.mul2(hipsQ, outQ);
        }
        this.character.setRotation(outQ);
        // SPINE COUNTER-YAW: the hips turn toward a strafe, and the chest must not go
        // with them or the rifle points 30 degrees away from where the shots go, since
        // firing uses the camera direction. -0.9 of the hips turn leaves the chest within
        // about 3 degrees of the crosshair. The axis is the spine bone's local Z (this rig
        // is Z-up); the base euler is captured once so nothing accumulates.
        if (Math.abs(kStrafe) > 1e-4) {
            if (!this._spineBase) {
                const pb = this.playerBones || {};
                const s1 = Object.keys(pb).find((n) => /Bip01_Spine1/.test(n));
                const s2 = Object.keys(pb).find((n) => /Bip01_Spine2/.test(n));
                this._spineBase = {
                    b1: s1 ? pb[s1] : null, b2: s2 ? pb[s2] : null,
                    e1: s1 ? pb[s1].getLocalEulerAngles() : null,
                    e2: s2 ? pb[s2].getLocalEulerAngles() : null
                };
            }
            const sb = this._spineBase;
            const cy = -0.9 * kStrafe * 30;
            if (sb.b1 && sb.e1) sb.b1.setLocalEulerAngles(sb.e1.x, sb.e1.y, sb.e1.z + cy);
            if (sb.b2 && sb.e2) sb.b2.setLocalEulerAngles(sb.e2.x, sb.e2.y, sb.e2.z + cy);
        }
        // The root sits at his feet, so tipping him over leaves the body in the air.
        // Drop the body until its lowest bone touches the ground, measured, not guessed.
        // MEASURED, IN BOTH DIRECTIONS. This scan used to run only when the lowest bone
        // was UNDER the floor, so a pose that lifted the body off it was never corrected
        // and he hung in the air - the crouch especially. It now measures the floor under
        // him and moves the root by whatever it takes, up or down, so the lowest bone of
        // the posed body sits on the real ground height under him and not on a number.
        // The correction is carried in _groundFix because the walk and idle branches below
        // write the root's local Y from scratch; it is zeroed the moment he stands up.
        if (cb > 0.02 || pb > 0.02) {
            const p = this.player.getPosition();
            let minY = Infinity;
            const scan = (n) => {
                if (n.name && n.name.charAt(0) === 'j_') {
                    const wp = n.getPosition();
                    if (wp.y < minY) minY = wp.y;
                }
                n.children.forEach(scan);
            };
            scan(this.character);
            if (isFinite(minY)) {
                const need = (p.y + 0.02) - minY;
                if (Math.abs(need) > 0.0005) this._groundFix = (this._groundFix || 0) + need;
                const lp = this.character.getLocalPosition();
                this.character.setLocalPosition(lp.x, lp.y + (this._groundFix || 0), lp.z);
            }
        } else if (this._groundFix) {
            this._groundFix = 0;
        }
        // the rifle follows his aim pitch, clamped: a chest-mounted rifle that keeps
        // pointing at the floor while he looks up reads worse than a low one
        if (this.chestWeapon && this.character) this._updateChestWeapon(this.chestWeapon, this.character);
        if (this.heldWeapon && !this.tpRifle && new URLSearchParams(location.search).get('tpmode') === '1') { try { this.mountTpRifle(); } catch (e) { console.warn('tp rifle skipped', e && e.message); } }
        this._updateTpRifle();
        // the cycle fades in over 0.18 s instead of switching on with the first
        // frame of movement: distance-driven legs otherwise snap to full stride
        const ampTarget = speed > 0.4 ? 1 : 0;
        if (this._legAmp == null) this._legAmp = ampTarget;
        const ampStep = dt > 0 ? dt / 0.18 : 1;
        this._legAmp = ampTarget > this._legAmp ? Math.min(ampTarget, this._legAmp + ampStep) : Math.max(ampTarget, this._legAmp - ampStep);
        const amp = this._legAmp;
        if (speed > 0.4) {
            // stride cadence from the reference: a 0.5 s cycle at about 5 m/s, which
            // is four steps a second. 2.5 rad per metre gives 0.51 s at 4.95 m/s;
            // the old 1.6 gave 0.79 s, a full third slower than the footage.
            // gait is defined below, so the flight term uses the same shape inline
            const gaitNow = Math.min(1, Math.max(0, (speed - 1.4) / 3.0));
            const flight = RUN_FLIGHT_M * gaitNow;
            const groundPerCycle = WALK_STRIDE_M + 2 * flight;
            w.phase += (Math.PI * 2) * (speed * dt) / groundPerCycle;
            const s = Math.sin(w.phase);
            // the planted foot lands under the body, not out in front of it: the
            // thigh swing is biased backwards so the forward reach is shorter than
            // the drive back, which is the thing that makes a run read heavy
            const bias = 8;
            // in a pure strafe the legs keep 40 percent of the fore-aft swing: a full
            // 34 degree stride while the body slides sideways is the moonwalk read
            const strafeLeg = 1 - 0.6 * Math.abs(this._strafeK || 0);
            // GAIT: 0 at a walk, 1 at a run. The stick's magnitude now sets the speed, so
            // the stride and the arm swing have to change with it or a slow walk reads as
            // the same animation played slower. Amplitudes grow with the gait; the cadence
            // already comes from speed through the measured stride.
            // WALK AND RUN ARE TWO DIFFERENT POSES, not one pose scaled. The old blend
            // only reached full at 5.0 m/s, which the stick could not reach without the
            // sprint switch, so everything under the cliff read as the same walk played
            // at different speeds. Now the blend is full by 4.4 m/s (about stick 0.8)
            // and the contrast is bigger: a walk is a short stride with a small arm
            // swing, a run is a long stride with a high heel and a big arm swing.
            const gait = Math.min(1, Math.max(0, (speed - 1.4) / 3.0));
            this._gait = gait;
            const gaitSwing = 0.62 + 0.85 * gait;
            // 34 degrees of thigh swing, not 28: the reference stride is longer
            // front to back, and the planted-foot bias grows with it
            set(w.thighL, w.bTL, 'y', (s * WALK_THIGH_SWING * gaitSwing * amp - bias * amp) * strafeLeg - (cb * 34 + pb * 0));
            set(w.thighR, w.bTR, 'y', (-s * WALK_THIGH_SWING * gaitSwing * amp - bias * amp) * strafeLeg - (cb * 34 + pb * 0));
            // the trailing heel comes up toward the seat in the reference: a 38 degree
            // knee bend read as a shuffle, so the bend is 95 now
            set(w.calfL, w.bCL, 'z', Math.max(0, -s) * WALK_KNEE_BEND * (0.66 + 0.50 * gait) * amp + (cb * 46 + pb * 8));
            set(w.calfR, w.bCR, 'z', Math.max(0, s) * WALK_KNEE_BEND * (0.66 + 0.50 * gait) * amp + (cb * 46 + pb * 8));
            // and the arms swing opposite the legs, which 10 degrees did not show
            set(w.armL, w.bAL, 'y', -s * WALK_ARM_SWING_L * (0.55 + 0.9 * gait) * amp + pb * 42);
            set(w.armR, w.bAR, 'y', s * WALK_ARM_SWING_R * amp - pb * 42);
            // body bob from the reference: 7 to 9 percent of body height. 0.126 m on
            // a 1.8 m body is 7 percent; ours was 0.045, about 2.5 percent, a third
            // of theirs. The weapon bob is a separate number and stays where it is.
            // the bob grows with the gait too: a walk rises 7 cm, a run 11 cm
            // the flight lift: the body rises between strides instead of only bobbing,
            // which is the visible difference between a run and a fast walk
            const flightLift = flight * 0.30 * (0.5 - 0.5 * Math.cos(2 * w.phase)) * amp;
            this.character.setLocalPosition(0, Math.abs(Math.sin(w.phase)) * WALK_BOB * (0.8 + 0.35 * gait) * amp + flightLift + (this._groundFix || 0), 0);
        } else {
            // standing: a slow breath, so he is not a statue either
            // THE KNEEL, not a squat: the right knee goes down and back with the shin
            // folded under the seat, the left foot stays planted in front with the
            // shin vertical, and the torso stays upright. Measured on this rig: the
            // thigh folds on local Y and the left calf folds on local Z, which is why
            // the two sides do not use the same axis. A symmetric rotation of both
            // legs cannot put one knee down while the other foot plants, whatever the
            // numbers, which is what made the first attempt lie flat.
            set(w.thighR, w.bTR, 'y', cb * KNEEL_THIGH_R);
            set(w.calfR, w.bCR, 'z', cb * KNEEL_CALF_R);
            set(w.thighL, w.bTL, 'y', cb * KNEEL_THIGH_L);
            set(w.calfL, w.bCL, 'z', cb * KNEEL_CALF_L);
            if (w.footR && w.bFR) set(w.footR, w.bFR, 'y', cb * KNEEL_FOOT_R);
            set(w.armL, w.bAL, 'y', pb * 42); set(w.armR, w.bAR, 'y', -pb * 42);
            // PRONE IS A POSE, NOT THE REST POSE TIPPED OVER. With only the 86 degree root tip
            // he lay face-down as a rigid plank: legs straight out behind with the boots driving
            // into the ground and the chest flat on the deck. This is a hand-authored lower body
            // and spine for that stance - the pack has no prone clip, and silently reusing the
            // crouch pose was worse than nothing. Small angles on purpose: the axes are the
            // rig's own (pitch is local X on the spine, local Y on the thigh, bend is local Z on
            // the calf), and a wrong axis at 12 degrees is a nudge rather than a fold.
            if (pb > 0.02) {
                set(w.thighR, w.bTR, 'y', pb * 5);          // legs splay a little so the knees clear
                set(w.thighL, w.bTL, 'y', -pb * 5);
                set(w.calfR, w.bCR, 'z', pb * 9);           // heels up off the deck, toes down
                set(w.calfL, w.bCL, 'z', pb * 9);
                if (!this._proneSpine) {
                    const pbones = this.playerBones || {};
                    const k = (re) => Object.keys(pbones).find((n) => re.test(n));
                    const mk = (re) => { const n = k(re); return n ? { b: pbones[n], e: pbones[n].getLocalEulerAngles() } : null; };
                    this._proneSpine = { s1: mk(/Bip01_Spine1/), s2: mk(/Bip01_Spine2/), head: mk(/Bip01_Head/) };
                    const ov = new URLSearchParams(location.search).get('prone');
                    this._proneA = ov ? ov.split(',').map(Number) : [12, 22];   // [chest lift, head lift]
                }
                const ps = this._proneSpine;
                const lift = (rec, deg) => { if (rec && rec.e) rec.b.setLocalEulerAngles(rec.e.x + deg, rec.e.y, rec.e.z); };
                lift(ps.s1, pb * this._proneA[0] * 0.5);
                lift(ps.s2, pb * this._proneA[0] * 0.5);
                lift(ps.head, pb * this._proneA[1]);        // head up, so he looks forward, not at the snow
            } else if (this._proneSpine) {
                const ps = this._proneSpine;
                const lift = (rec) => { if (rec && rec.e) rec.b.setLocalEulerAngles(rec.e.x, rec.e.y, rec.e.z); };
                lift(ps.s1); lift(ps.s2); lift(ps.head);
            }
            this.character.setLocalPosition(0, Math.sin(t * 1.1) * 0.008 + (this._groundFix || 0), 0);
        }
        // THE HOLD WINS OVER THE SWING. The walk cycle above writes the arm bones every
        // frame, which is why the rifle swung at his thigh with no hand on it. In third
        // person the arms go back into the hold after the swing has had its turn.
        // Angles solved on this rig against the drawn body: the right hand lands on the
        // grip (the grip point is the hand bone's origin by construction) and the left
        // hand comes within 0.027 m of the foregrip.
        // ?clips=1 - THE CLIP-DRIVEN BODY. Legs, hips and spine come from the clip set
        // through the retargeter, which measured correct on the served check page (feet
        // within 2 cm of the clip's own feet). The arms are the one chain it does not get
        // right yet, so they are handed straight back to the weapon hold underneath: the
        // hold is the last thing written every frame, which is what keeps him from being
        // left standing in a T-pose with a rifle floating beside him.
        if (this._clipsOn && this.viewMode === 'third') {
            if (!this._retargeter && !this._clipLoadPending) this._startClips();
            if (this._retargeter) this._retargetStep(dt, speed, cb, pb);
        }
        // THE MOUNT CAN BE MISSED. It runs when the viewmodel entity loads, and on the rigged body the
        // character branch returns before its own call - measured on the served 759, heldWeapon was
        // undefined in third person and his hands were empty again. Mount it here if it is missing.
        if (this.viewMode === 'third' && !this.heldWeapon) { try { this.mountHeldWeapon(); } catch (e) { } }
        if (this.viewMode === 'third') this._applyArmHold();
        if (this.viewMode === 'third') this._applySwatHold();
        if (this.viewMode === 'third') this._levelTpWeapon();
    }

    // THE RIFLE'S ORIENTATION IS NOT THE HAND'S. The third-person rifle hangs off the right
    // hand attachment, so it inherited the hand's rotation - and with the hand in the idle
    // or run pose that points the barrel up and out past his shoulder, which is what he is
    // looking at. The position stays on the hand, because that is what makes it read as
    // held; the rotation is written every frame as the BODY's own orientation plus a fixed
    // carry offset, so the barrel is level and forward in every pose instead of following
    // the wrist. The offset is the same one the body-space carry mount was built with.
    _levelTpWeapon() {
        const w = this.heldWeapon;
        const body = this.character;
        if (!w || !body || !w.parent) return;
        if (!this._gripQ) {
            const q = new URLSearchParams(location.search).get('grip');
            const e = q ? q.split(',').map(Number) : [90, -90, -14];
            this._gripE = e;
            this._gripQ = new Quat();
            this._gripQ.setFromEulerAngles(e[0], e[1], e[2]);
            this._gripTmp = new Quat();
            this._gripTmp2 = new Quat();
        }
        try {
            const bodyW = new Quat().setFromMat4(body.getWorldTransform());
            const handW = new Quat().setFromMat4(w.parent.getWorldTransform());
            // THE BODY TIPS AND THE RIFLE DOES NOT. In crouch and prone the body is pitched about
            // its own right axis (14 and 86 degrees), and carrying the rifle in the body's frame
            // pointed it at the ground the moment he went down. The tip is known exactly, so it
            // is cancelled here: the rifle keeps the body's facing and stays level in his hands.
            const tipDeg = this._tipDeg || 0;
            let base = bodyW;
            if (tipDeg > 0.5) {
                const axis = bodyW.transformVector(new Vec3(1, 0, 0), new Vec3()).normalize();
                const un = new Quat();
                un.setFromAxisAngle(axis, -tipDeg * 0.9);
                base = un.mul(bodyW);
            }
            // local = inv(handWorld) * base * carry
            this._gripTmp.copy(handW).invert().mul(base).mul(this._gripQ);
            w.setLocalRotation(this._gripTmp);
            // THE ORIGIN IS NOT THE GRIP, SO THE OFFSET HAS TO TURN WITH THE RIFLE.
            // This is what broke v408: the mount offset was baked once, for the rotation the
            // rifle had at mount time. Rewriting the rotation every frame then swung the whole
            // rifle around the hand bone at the end of a 0.44 m lever - which is a rod through
            // his waist standing up and the rifle lying on the ground beside him in prone. The
            // offset is recomputed from the CURRENT rotation, so the grip point stays in the palm
            // whatever the barrel is doing.
            if (!this._gripPt) { const g = CHARACTER.gripOffset[CHARACTER.mode] || [0, 0, 0]; this._gripPt = new Vec3(g[0], g[1], g[2]); }
            const off = new Vec3();
            this._gripTmp.transformVector(this._gripPt, off);
            w.setLocalPosition(-off.x, -off.y, -off.z);
        } catch (e) { }
    }

    // Load the clip set, build the hidden clip rig the tracks address, and put the
    // retargeter between it and the soldier the player sees.
    _startClips() {
        this._clipLoadPending = true;
        Promise.all([import('./animator.mjs?v753'), import('./retarget.mjs?v753')])
            .then(([am, rm]) => am.ClipSet.load(this.app, (CHARACTER.clips[CHARACTER.mode] || './assets/anims-core.glb')).then((set) => {
                this._clipSet = set;
                this._stateClip = am.STATE_CLIP;
                this._stride = am.STRIDE || {};
                const srcRoot = set.newBody();
                srcRoot.name = 'ClipRig';
                srcRoot.setPosition(0, -800, 0);          // under the map, never on screen
                this.app.root.addChild(srcRoot);
                this._retargeter = new rm.Retargeter(set, srcRoot, this.character, rm.BONE_MAP);
                this._clipState = null;
                window.__clips = { mapped: this._retargeter.coverage.mapped, missing: this._retargeter.coverage.missing.length, clips: set.names.length, pelvisFix: null };
                console.log('clips on', JSON.stringify(window.__clips));
            }))
            .catch((e) => { window.__clips = { error: String((e && e.message) || e) }; console.warn('clips failed', e && e.message); })
            .then(() => { this._clipLoadPending = false; });
    }

    // The state the body is in, as a clip. Speed picks walk, jog or sprint; stance picks
    // crouch; a slide owns the legs outright while it lasts.
    _retargetStep(dt, speed, cb, pb) {
        // THE WHOLE SELECTOR, SWEPT. The audit measured four states that exist and are never
        // reached: Slide_Exit (never), aim (never - aim standing played Idle, aim moving played
        // Sprint), jump and jumpLand (never), and a band around 4.8 m/s where the state read
        // "walk" while the clip was Sprint_Loop. Every one of those was the same fault: the
        // selector tested speed ladders of its own instead of the state the movement script
        // already computes, and its thresholds did not line up with the speeds the game runs at
        // (walk 5.0, sprint 6.9). It now reads mv.state first, uses speed only to pick between
        // the three gait clips, and drives the slide by time remaining rather than a percentage
        // of a duration that changes.
        const mv = this.mv || {};
        const now = performance.now();
        const state = mv.state || 'idle';
        const onGround = mv.onGround !== false;
        let st;
        if ((mv.slideT || 0) > 0) {
            const left = mv.slideT;
            st = left > 0.34 ? 'slideStart' : left > 0.14 ? 'slide' : 'slideExit';
        } else if (!onGround) {
            st = 'jump';
        } else if (this._landUntil && now < this._landUntil) {
            st = 'land';
        } else if (pb > 0.5) {
            // prone has no clip in this pack - DELIBERATELY crouch-idle, not a silent fallthrough
            st = 'crouchIdle';
        } else if (mv.ads) {
            // AIM IS ITS OWN CLIP, and it takes the pitch to pick which one: the pack has
            // neutral, up and down, and the aim clips are the reason he can be seen aiming at all.
            const pitch = mv.pitch || 0;
            st = pitch > 12 ? 'aimDown' : pitch < -12 ? 'aimUp' : 'aim';
        } else if (cb > 0.5) {
            st = speed > 0.4 ? 'crouch' : 'crouchIdle';
        } else if (state === 'sprint') {
            st = 'sprint';
        } else if (state === 'walk') {
            // the walk band: the clip follows the speed the movement script is actually at,
            // not a threshold picked by hand. A jog starts where a walk's stride stops reading.
            st = speed > 3.4 ? 'jog' : 'walk';
        } else {
            st = speed > 0.4 ? 'walk' : 'idle';
        }
        // a landing is an event, not a state: the movement script is already back on the ground
        // by the time anyone can look, so the selector remembers the moment of touchdown
        if (onGround && this._wasAir) this._landUntil = now + 220;
        this._wasAir = !onGround;
        const want = (this._stateClip && this._stateClip[st]) || 'Idle_Loop';
        if (want !== this._clipState) { if (this._retargeter.play(want)) this._clipState = want; }
        // the clip's own stride against the speed he is travelling, so the feet do not
        // skate: a jog authored at 4.4 m/s played at 1x while he moves at 2.4 m/s is the
        // slide-across-the-snow look this whole path exists to remove
        const authored = this._stride && this._stride[want];
        if (authored && speed > 0.2 && this._retargeter.clip) this._retargeter.clip.rate = Math.max(0.45, Math.min(1.8, speed / authored));
        this._retargeter.update(dt);
        if (window.__clips && !window.__clips.pelvisFix && this._retargeter.pelvisFixEuler) window.__clips.pelvisFix = this._retargeter.pelvisFixEuler;
        if (window.__clips) window.__clips.clip = this._clipState;
    }

    // third-person arm hold, applied after the walk cycle so it cannot be overwritten
    _applyArmHold() {
        const pb = this.playerBones;
        if (!pb) return;
        if (!this._holdBones) {
            const k = (re) => Object.keys(pb).find((n) => re.test(n));
            const ru = k(/Bip01_R_UpperArm/), rf = k(/Bip01_R_Forearm/);
            const lu = k(/Bip01_L_UpperArm/), lf = k(/Bip01_L_Forearm/);
            this._holdBones = { ru: ru && pb[ru], rf: rf && pb[rf], lu: lu && pb[lu], lf: lf && pb[lf] };
        }
        const b = this._holdBones;
        if (b.ru) b.ru.setLocalEulerAngles(0, -2, -100);
        if (b.rf) b.rf.setLocalEulerAngles(212, 82, 10);
        if (b.lu) b.lu.setLocalEulerAngles(-37, -45, -157);
        if (b.lf) b.lf.setLocalEulerAngles(46, -37, 56);
    }

    // The walk cycle: thighs swing opposite each other, the knee only bends one
    // way, the arms counter-swing and the body bobs on each step. Driven by
    // distance travelled, so a bot that is standing still does not walk on the spot.
    animateBotWalk(b, moved, baseY) {
        const w = b.walk;
        if (!w) return;
        if (moved <= 0) {
            // standing: legs back to rest, a slow breath so he is not a statue
            const t = performance.now() / 1000;
            const set0 = (bone, base) => { if (bone && base) bone.setLocalEulerAngles(base.x, base.y, base.z); };
            set0(w.thighL, w.bTL); set0(w.thighR, w.bTR); set0(w.calfL, w.bCL); set0(w.calfR, w.bCR);
            set0(w.armL, w.bAL); set0(w.armR, w.bAR);
            // -90/180 IS THE PROCEDURAL BODY'S ORIENTATION. Written on the rigged body it tips the
            // soldier 90 degrees face-down every frame he stands still, which is the "alive bots lie
            // down, dead ones stand up" he reported. The rigged body is already upright at 0,0,0.
            if (b.body && !b.knightBody && !b.swat && CHARACTER.mode !== 'rigged') b.body.setLocalEulerAngles(-90, 180, 0);
            const p0 = b.holder.getPosition();
            b.holder.setPosition(p0.x, baseY + Math.sin(t * 1.1) * 0.008, p0.z);
            return;
        }
        // THE BOT'S PHASE COMES FROM THE GROUND TOO, and it was still pointing at a
        // constant that no longer exists: this line threw on every frame a bot walked,
        // so the bots slid with their legs frozen - which is the "the characters look
        // like a picture" complaint, on the characters he actually watches. Same stride
        // the player uses, so a bot's feet do not skate either.
        w.phase += (Math.PI * 2) * moved / WALK_STRIDE_M;
        const s = Math.sin(w.phase);
        // measured on this rig: the thigh swings about its local Y and the knee
        // bends about its local Z. X is the twist axis and does nothing visible.
        const set = (bone, base, ax, v) => {
            if (!bone || !base) return;
            const a = { x: base.x, y: base.y, z: base.z };
            a[ax] = base[ax] + v;
            bone.setLocalEulerAngles(a.x, a.y, a.z);
        };
        // the same constants the player's own body uses, so the enemies cannot drift
        // back to a glide the way they did while the numbers lived in two places
        // the limbs come from the one animator every non-local body shares
        this._swingLimbs(w, s);
        // shoulders roll with the stride and the body rises on each step: from
        // the front, that sway is what reads as walking rather than gliding
        // the WALKING branch tips the body too: the procedural body needs it, the rigged one must
        // stay at 0,0,0 or the walking bot walks face-down (the third bot in the v493 probe read
        // hips 2.52 / head 2.52 while the other two stood at 3.48 / 4.11)
        if (b.body && !b.knightBody) {
            if (CHARACTER.mode === 'rigged') b.body.setLocalEulerAngles(0, 0, 0);
            else if (!b.swat) b.body.setLocalEulerAngles(-90, 180, s * WALK_SHOULDER_ROLL);
        }
        // the bot's chest rifle is a scene node too, so it needs the same per-frame
        // placement the player's body gets
        const p = b.holder.getPosition();
        const bob = Math.abs(Math.sin(w.phase)) * WALK_BOB;
        b.holder.setPosition(p.x, baseY + bob, p.z);
    }

    // ------------------------------------------------------------- hud
    buildHud() {
        const wrap = document.createElement('div');
        wrap.id = 'fps-hud';
        wrap.style.cssText = 'position:fixed;inset:0;pointer-events:none;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;color:#e8eef5;z-index:50;';
        // Call of Duty Mobile's in-match composition, scaled for a 780x390 phone:
        // score block top-left with the killfeed hanging under it, ammo in a bar
        // at the bottom centre-right, a thin health bar bottom-left, and nothing
        // else on screen. Panels are dark translucent chips with a thin accent
        // edge; the numbers carry the weight, the labels are small and spaced.
        // no borders anywhere: CoD's HUD is soft dark fills with white type
        const chip = 'background:rgba(8,12,17,.38);border:none;border-radius:4px;';
        wrap.innerHTML = `
          <div id="hud-top" style="position:absolute;top:calc(8px + env(safe-area-inset-top,0px));right:calc(10px + env(safe-area-inset-right,0px));display:flex;flex-direction:column;gap:4px;align-items:flex-end;">
            <div style="${chip}padding:3px 9px 4px 8px;display:flex;align-items:baseline;gap:7px;">
              <span style="font-size:19px;font-weight:700;letter-spacing:.02em;line-height:1;color:#f2f7fc;text-shadow:0 1px 3px rgba(0,0,0,.95);">0</span>
              <span id="hud-score-label" style="font-size:8px;letter-spacing:.22em;color:#c6d8e6;text-shadow:0 1px 3px rgba(0,0,0,.95);">SCORE</span>
            </div>
            <div id="hud-match" style="font-size:10px;letter-spacing:.14em;color:#c6d8e6;text-shadow:0 1px 3px rgba(0,0,0,.95);">0 - 0 &nbsp; 5:00</div>
            <div id="hud-state" style="display:none;">idle</div>
            <div id="hud-speed" style="display:none;">0.0 m/s</div>
            <div id="hud-health" style="display:none;">100 HP</div>
          </div>
          <div id="hud-pop" style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%) scale(.9);font:700 16px ui-monospace,SFMono-Regular,Menlo,monospace;letter-spacing:.06em;color:#ffd9a3;opacity:0;text-shadow:0 1px 4px rgba(0,0,0,.95);pointer-events:none;transition:opacity 240ms ease-out,transform 240ms ease-out;">+100</div>
          <div id="hud-feed" style="position:absolute;top:calc(104px + env(safe-area-inset-top,0px));left:calc(10px + env(safe-area-inset-left,0px));max-height:76px;overflow:hidden;font-size:10.5px;line-height:1.55;text-shadow:0 1px 3px rgba(0,0,0,.9);letter-spacing:.02em;"></div>
          <div id="hud-dead" style="position:absolute;inset:0;display:none;align-items:center;justify-content:center;flex-direction:column;background:rgba(20,0,0,.55);color:#ffd9c9;font-size:34px;letter-spacing:.18em;">YOU DIED<div id="hud-dead-by" style="font-size:15px;letter-spacing:.14em;margin-top:12px;color:#ffb59a;text-shadow:0 1px 3px rgba(0,0,0,.8);"></div><div style="font-size:13px;letter-spacing:.12em;margin-top:10px;opacity:.8">respawning</div></div>
          <div id="scoreboard" style="position:absolute;inset:0;display:none;align-items:center;justify-content:center;flex-direction:column;background:rgba(6,10,16,.86);color:#eaf2fa;z-index:58;">
            <div style="font-size:13px;letter-spacing:.24em;opacity:.8;margin-bottom:14px;">TEAM DEATHMATCH</div>
            <div id="scoreboard-body" style="display:flex;gap:34px;font:12px/1.9 ui-monospace,SFMono-Regular,Menlo,monospace;"></div>
            <div style="font-size:10px;letter-spacing:.18em;opacity:.55;margin-top:18px;">TAP THE SCORE TO CLOSE</div>
          </div>
          <div id="match-end" style="position:fixed;inset:0;display:none;align-items:center;justify-content:center;flex-direction:column;background:rgba(6,10,16,.88);color:#eaf2fa;z-index:300;">
            <div id="match-end-title" style="font-size:30px;letter-spacing:.2em;font-weight:700;text-shadow:0 2px 8px rgba(0,0,0,.9);">MATCH OVER</div>
            <div id="match-end-score" style="font-size:16px;letter-spacing:.16em;margin-top:14px;color:#bcd2e4;">0 - 0</div>
            <button id="match-end-back" style="margin-top:26px;font:600 15px system-ui,sans-serif;letter-spacing:.14em;padding:12px 26px;border-radius:8px;border:1px solid rgba(150,180,210,.5);background:rgba(20,28,40,.9);color:#eaf2fa;">BACK TO MAIN</button>
          </div>
          <div id="hud-ammo" style="position:absolute;right:calc(30% + env(safe-area-inset-right,0px));bottom:calc(10px + env(safe-area-inset-bottom,0px));display:flex;align-items:baseline;gap:5px;${chip}padding:3px 8px 4px 8px;">
            <span id="hud-ammo-mag" style="font-size:19px;font-weight:700;line-height:1;color:#f2f7fc;text-shadow:0 1px 3px rgba(0,0,0,.95);">30</span>
            <span style="font-size:11px;color:#c6d8e6;text-shadow:0 1px 3px rgba(0,0,0,.95);">/</span>
            <span id="hud-ammo-res" style="font-size:12px;color:#cfe0ee;text-shadow:0 1px 3px rgba(0,0,0,.95);">120</span>
            <span id="hud-ammo-name" style="font-size:9px;letter-spacing:.16em;color:#9fb6c9;margin-left:3px;text-shadow:0 1px 3px rgba(0,0,0,.95);">M4</span>
          </div>
          <canvas id="hud-map" width="132" height="132" style="position:absolute;left:calc(18px + env(safe-area-inset-left,0px));top:calc(18px + env(safe-area-inset-top,0px));width:76px;height:76px;border-radius:7px;background:rgba(8,12,17,.34);"></canvas>
          <div id="hud-hp" style="position:absolute;left:calc(10px + env(safe-area-inset-left,0px));bottom:calc(10px + env(safe-area-inset-bottom,0px));display:flex;align-items:center;gap:6px;">
            <span style="font-size:8px;letter-spacing:.2em;color:#dfeaf4;text-shadow:0 1px 3px rgba(0,0,0,.95);">HP</span>
            <div style="width:132px;height:6px;background:rgba(6,10,14,.66);box-shadow:0 1px 3px rgba(0,0,0,.55);border:none;border-radius:3px;overflow:hidden;">
              <div id="hud-hp-fill" style="width:100%;height:100%;background:linear-gradient(90deg,#57d07a,#8fe6a4);"></div>
            </div>
            <span id="hud-hp-num" style="font-size:10px;color:#eaf3fa;text-shadow:0 1px 3px rgba(0,0,0,.95);">100</span>
          </div>
          <div style="position:absolute;left:50%;top:50%;width:3px;height:3px;margin:-1.5px 0 0 -1.5px;background:#eaf2ff;border-radius:50%;box-shadow:0 0 4px rgba(0,0,0,.9);"></div>
          <svg id="hud-hit" width="46" height="46" viewBox="0 0 46 46" style="position:absolute;left:50%;top:50%;margin:-23px 0 0 -23px;opacity:0;transform-origin:center;">
            <g stroke="#ffffff" stroke-width="2.6" stroke-linecap="round"><line x1="9" y1="9" x2="16" y2="16"/><line x1="37" y1="9" x2="30" y2="16"/><line x1="9" y1="37" x2="16" y2="30"/><line x1="37" y1="37" x2="30" y2="30"/></g>
          </svg>
          <div id="hud-dmg" style="position:absolute;inset:0;opacity:0;background:radial-gradient(ellipse 68% 68% at center,rgba(150,0,0,0) 52%,rgba(150,0,0,.55) 100%);"></div>
          <div id="hud-arc" style="position:absolute;left:50%;top:50%;width:132px;height:132px;margin:-66px 0 0 -66px;border-radius:50%;border-top:3px solid rgba(255,70,70,.9);opacity:0;transform-origin:center;"></div>
          <div id="hud-hint" style="position:absolute;left:50%;bottom:70px;transform:translateX(-50%);font-size:13px;opacity:.9;text-shadow:0 1px 3px rgba(0,0,0,.8);">${isTouchDevice() ? 'drag to look &nbsp;|&nbsp; MOVE stick &nbsp; FIRE &nbsp; AIM &nbsp; JUMP &nbsp; SLIDE' : 'click to lock mouse &nbsp;|&nbsp; WASD move &nbsp; SHIFT sprint &nbsp; C slide &nbsp; SPACE jump &nbsp; RMB aim'}</div>
        `;
        (document.getElementById('stage') || document.body).appendChild(wrap);
        // the feed lives outside the HUD wrapper: inside it the rows never painted
        // rows go straight into the top-left block: an intermediate container,
        // for reasons this renderer keeps to itself, never painted its children
        const feed = wrap.querySelector('#hud-feed');
        this.hud = {
            score: wrap.querySelector('#hud-score-label'),
            scoreNum: wrap.querySelector('#hud-top span'),
            ammoMag: wrap.querySelector('#hud-ammo-mag'),
            ammoRes: wrap.querySelector('#hud-ammo-res'),
            ammoName: wrap.querySelector('#hud-ammo-name'),
            hpFill: wrap.querySelector('#hud-hp-fill'),
            map: wrap.querySelector('#hud-map'),
            slotAmmo: wrap.querySelector('#hud-slot-ammo'),
            hpNum: wrap.querySelector('#hud-hp-num'),
            health: wrap.querySelector('#hud-health'),
            dead: wrap.querySelector('#hud-dead'),
            state: wrap.querySelector('#hud-state'),
            speed: wrap.querySelector('#hud-speed'),
            ammo: wrap.querySelector('#hud-ammo'),
            hint: wrap.querySelector('#hud-hint'),
            hit: wrap.querySelector('#hud-hit'),
            pop: wrap.querySelector('#hud-pop'),
            dmg: wrap.querySelector('#hud-dmg'),
            arc: wrap.querySelector('#hud-arc'),
            feed: feed,
            matchLine: wrap.querySelector('#hud-match'),
            board: wrap.querySelector('#scoreboard'),
            boardBody: wrap.querySelector('#scoreboard-body'),
            endCard: wrap.querySelector('#match-end'),
            endTitle: wrap.querySelector('#match-end-title'),
            endScore: wrap.querySelector('#match-end-score'),
            endBack: wrap.querySelector('#match-end-back')
        };
        // THE SCOREBOARD NEEDS A THUMB, NOT A KEY. He plays on a phone in a WebView: TAB does
        // not exist there, so a keyboard-only scoreboard is a scoreboard he cannot open. The
        // score readout in the HUD is the target, which is where the card already tells him
        // the tap lives, and it toggles so the same tap closes it.
        const bindTap = (el, fn) => {
            if (!el) return;
            el.style.pointerEvents = 'auto';
            el.style.cursor = 'pointer';
            // ONE TAP IS ONE TOGGLE. A finger fires touchend and then a synthesised click, so
            // binding both made the board open and shut again inside the same tap - which is
            // exactly what it looked like: a control that does nothing. The click is swallowed
            // if a touch has just handled the same tap.
            let lastTouch = 0;
            el.addEventListener('touchend', (e) => {
                e.stopPropagation(); e.preventDefault();
                lastTouch = performance.now();
                fn();
            }, { passive: false });
            el.addEventListener('click', (e) => {
                e.stopPropagation(); e.preventDefault();
                if (performance.now() - lastTouch < 500) return;
                fn();
            });
        };
        // THE TOUCH LAYER COVERS THE HUD. Measured: elementFromPoint at the centre of the score
        // readout returns the touch surface, not the readout - the surface is a full-screen
        // element at z 60, so a real finger never reaches anything in the HUD. That is the same
        // reason MENU had to be moved out of the stage. So the scoreboard's tap target is a
        // body-level strip above the surface, laid exactly over the score readout, and the
        // readout itself stays where it is for reading.
        try {
            let strip = document.getElementById('score-tap');
            if (!strip) {
                strip = document.createElement('div');
                strip.id = 'score-tap';
                strip.style.cssText = 'position:fixed;left:0;top:calc(24px + env(safe-area-inset-top,0px));width:150px;height:44px;' +
                    'z-index:72;background:transparent;pointer-events:auto;';
                document.body.appendChild(strip);
            }
            bindTap(strip, () => this.toggleScoreboard());
            this.hud.scoreTap = strip;
        } catch (e) { }
        bindTap(this.hud.board, () => this.toggleScoreboard(false));
        try {
            if (this.hud.endCard && this.hud.endCard.parentElement !== document.body) document.body.appendChild(this.hud.endCard);
            if (this.hud.board && this.hud.board.parentElement !== document.body) document.body.appendChild(this.hud.board);
        } catch (e) { }
        // BOTH FULL-SCREEN CARDS LIVE AT BODY LEVEL, LIKE MENU. The HUD is inside a wrapper the
        // touch surface sits above, so a card inside it is painted correctly and takes no
        // touches: measured, a real touch on BACK TO MAIN left the card up and the match over,
        // while element.click() dismissed it. Moving the nodes out of that wrapper is the same
        // fix MENU needed.
        try {
            if (this.hud.endCard && this.hud.endCard.parentElement !== document.body) document.body.appendChild(this.hud.endCard);
            if (this.hud.board && this.hud.board.parentElement !== document.body) document.body.appendChild(this.hud.board);
        } catch (e) { }
        this._hudTick = 0;
        this._killLine = 0;
        this.updateHud();
    }

    // the points for a kill, where he is looking: CoD holds it about 1.2 s. It is
    // the difference between a number ticking in the corner and "that was worth it".
    scorePop(points) {
        const el = this.hud && this.hud.pop;
        if (!el) return;
        el.textContent = '+' + Math.round(points || 0);
        el.style.transition = 'none';
        el.style.opacity = '1';
        el.style.transform = 'translate(-50%,-50%) scale(1.12)';
        clearTimeout(this._popT);
        clearTimeout(this._popFade);
        this._popT = setTimeout(() => {
            el.style.transition = 'opacity 240ms ease-out, transform 240ms ease-out';
            el.style.opacity = '0';
            el.style.transform = 'translate(-50%,-92%) scale(.94)';
        }, 1200);
    }

    // a confirmed hit flashes four ticks at the centre; a kill turns them orange
    hitmark(kill) {
        const el = this.hud && this.hud.hit;
        if (!el) return;
        const hold = this._hitHold || 40;
        this._hitHold = 0;
        const g = el.querySelector('g');
        if (g) g.setAttribute('stroke', kill ? '#ff8a3d' : '#ffffff');
        el.style.transition = 'none';
        el.style.opacity = '1';
        el.style.transform = kill ? 'scale(1.5)' : 'scale(1)';
        clearTimeout(this._hitT);
        this._hitT = setTimeout(() => {
            el.style.transition = 'opacity 160ms linear';
            el.style.opacity = '0';
        }, hold);
    }

    // red at the edges, stronger as health drops, plus an arc pointing at the
    // direction the hit came from for about a second
    takeDamage(amount, dirDeg) {
        const before = (this.health == null ? 100 : this.health);
        this.health = Math.max(0, before - amount);
        const lost = before - this.health;
        if (lost <= 0) return;   // nothing was taken: no flash, no arc
        // the flinch. A red edge and an arc tell him where it came from; only a
        // camera move tells him he was hit. 2.9 degrees up, gone in 120 ms.
        // Accumulate, never replace: the offset the previous hit has already put
        // into mv.pitch is taken back out first, or a second hit inside 120 ms
        // strands it and a sustained burst walks his view up for good.
        if (this.mv) {
            const prev = this._jolt;
            if (prev && prev.off) this.mv.pitch -= prev.off;
            this._jolt = { at: performance.now(), amp: 0.05, off: 0 };
        }
        const k = 1 - this.health / 100;
        // a short flash per hit, edge only: holding a red wash over the middle of
        // the frame while health is low costs the player the picture
        const dmg = this.hud && this.hud.dmg;
        if (dmg) {
            dmg.style.transition = 'none';
            dmg.style.opacity = String(0.22 + 0.12 * Math.min(1, k * 1.6));
            clearTimeout(this._dmgT);
            this._dmgT = setTimeout(() => {
                dmg.style.transition = 'opacity 380ms ease-out';
                dmg.style.opacity = '0';
            }, 40);
        }
        const arc = this.hud && this.hud.arc;
        if (arc && typeof dirDeg === 'number') {
            arc.style.transition = 'none';
            arc.style.transform = 'rotate(' + dirDeg.toFixed(0) + 'deg)';
            // it fills as he is worn down, so by the time it kills him it is
            // already at full instead of appearing at the moment of death
            arc.style.opacity = String(Math.min(1, 0.45 + 0.55 * Math.min(1, k * 1.5)));
            clearTimeout(this._arcT);
            this._arcT = setTimeout(() => {
                arc.style.transition = 'opacity 400ms ease-out';
                arc.style.opacity = '0';
            }, 700);
        }
        if (this.health <= 0) this.die();
    }

    setPaused(v) {
        v = !!v;
        if (v === this.paused) return;
        const now = performance.now();
        this.paused = v;
        if (v) {
            this._pausedAt = now;
            // the gate takes the thumb off AIM without a touch-up, so the aim has to
            // be released here or he resumes still scoped
            if (this.mv) this.mv.ads = false;
            return;
        }
        const shift = now - (this._pausedAt || now);
        this._pausedAt = 0;
        // The gate just cleared. Give him 1.5 s before the bots can fire again, and
        // drop every held input: a WebView that swallowed the touch-up while the
        // layer was hidden would otherwise leave him running forward on resume.
        this._rearmBotsQuiet(1500);
        try { if (this.mv && this.mv.setTouchMove) this.mv.setTouchMove(0, 0, 0); } catch (e) { }
        try { if (this.wp && this.wp.setFiring) this.wp.setFiring(false); } catch (e) { }
        try { if (this.touch && this.touch.releaseAll) this.touch.releaseAll(); } catch (e) { }
        // every clock that was running gets its remaining time back
        if (this._dead && this._deadUntil) this._deadUntil += shift;
        if (this._deathCut) this._deathCut.at += shift;
        try { if (this.wp && this.wp.shiftTimers) this.wp.shiftTimers(shift); } catch (e) { }
        // the grenade fuse is deliberately NOT shifted: g.t counts UP toward g.fuse
        // and the whole sim is frozen while paused, so nothing advanced and nothing
        // needs giving back. Subtracting here moved a count-up clock backwards and
        // the Math.max clamp handed any long pause a fresh fuse.
    }

    // what the player holds: ammo readout, crosshair and the first-person weapon.
    // Everything else on the HUD is match information and stays up on death.
    setCombatHud(on) {
        const h = this.hud;
        if (h) {
            if (h.ammo) h.ammo.style.display = on ? 'flex' : 'none';
            if (h.hit) h.hit.style.opacity = on ? h.hit.style.opacity : '0';
            if (h.hint) h.hint.style.display = on ? '' : 'none';
        }
        try { if (this.viewmodelEntity) this.viewmodelEntity.enabled = !!on; } catch (e) { }
    }

    die() {
        if (this._dead) return;
        this._dead = true;
        // A RELOAD DOES NOT SURVIVE HIS DEATH. Leaving the flag set made the next reload() return
        // early and then complete instantly, which is how the magazine ends up full without a
        // reload ever playing.
        try { if (this.wp && this.wp.reloading) { this.wp.reloading = false; this.wp._reloadUntil = 0; this.wp.reloadT = 0; } } catch (e) { }
        this.health = 0;
        this.deaths = (this.deaths || 0) + 1;
        // THE FEED MUST REPORT HIS DEATH TOO. Every line it ever printed was the player's own
        // kill with the killer hardcoded to "YOU", so a bot killing him was invisible in the
        // feed. The killer's real name comes from the hit that did it.
        try {
            const by = (this._lastHit && this._lastHit.name) || 'A BOT';
            if (this.addKill) this.addKill(by, 'YOU');
            if (this.teamScore) this.teamScore.B++;
            this.checkMatchEnd();
        } catch (e) { }
        this.updateHud();
        const el = this.hud && this.hud.dead;
        if (el) {
            el.style.display = 'flex';
            const nm = el.querySelector('#hud-dead-by');
            if (nm) {
                // same construction as the feed row: two isolated runs
                const label = (this._lastHit && this._lastHit.name) || '';
                nm.textContent = '';
                if (label) {
                    const a = document.createElement('span');
                    a.textContent = 'KILLED BY';
                    a.setAttribute('dir', 'ltr');
                    a.style.cssText = 'display:inline-block;unicode-bidi:isolate;';
                    const b2 = document.createElement('span');
                    b2.textContent = label;
                    b2.setAttribute('dir', 'auto');
                    b2.style.cssText = 'display:inline-block;unicode-bidi:isolate;margin-left:4px;';
                    nm.appendChild(a); nm.appendChild(b2);
                }
            }
        }
        // the weapon goes with him, the ammo with it; score, minimap and the
        // killfeed stay up, which is what CoD does
        this.setCombatHud(false);
        // out of the sight the moment he dies, not at the respawn: the death fall
        // plays with the FOV zoomed and the sight up otherwise, for the whole fall
        if (this.mv) this.mv.ads = false;
        // the red arc is at full when it kills him, and it stays there while the
        // panel is up instead of fading out under it
        if (this.hud && this.hud.arc) {
            clearTimeout(this._arcT);
            this.hud.arc.style.transition = 'none';
            this.hud.arc.style.opacity = '1';
        }
        // and the red vignette builds underneath the whole fall instead of flashing
        if (this.hud && this.hud.dmg) {
            clearTimeout(this._dmgT);
            this.hud.dmg.style.transition = 'opacity 450ms ease-out';
            this.hud.dmg.style.opacity = '0.62';
        }
        // The death FALL, not a whip and not a still frame. Timed off the reference:
        // the hit throws his view up and rolls it, the ground leaves the frame, and
        // by half a second he is down at ground level and stays there. No yaw toward
        // the killer: turning his head is the thing that read as a glitch.
        // Driven through the movement controller's own inputs (pitch, tilt, eye
        // height), so the camera write path is not touched.
        this._deathTurn = null;
        this._deathCut = null;
        const mv0 = this.mv;
        this._fall = (mv0 && mv0.pitch != null) ? {
            t0: performance.now(),
            pitch: mv0.pitch, eye: mv0.standEyeHeight,
            tiltLerp: mv0.tiltLerp, eyeNow: mv0.eye
        } : null;
        if (this._fall && mv0) {
            // the roll is written every frame from update(); a strafe tilt would pull
            // it back to level, so the tilt chase is switched off for the fall
            mv0.tiltLerp = 0;
        }
        // a deadline, not a timer: the respawn has to freeze with the match while the
        // phone is upright, and a live setTimeout would fire behind the gate
        clearTimeout(this._respawnT);
        this._respawnT = null;
        this._deadUntil = performance.now() + 3000;
        const respawnNow = () => {
            if (el) el.style.display = 'none';
            this._dead = false;
            this._deathTurn = null;
            // hand the movement controller its own inputs back
            if (this._fall && this.mv) {
                this.mv.pitch = 0;
                this.mv.tilt = 0;
                // and the recoil kick, or a kick stranded at the moment of death is
                // carried into the next life on top of a fresh pitch
                this.mv.kick = 0;
                this.mv.kickYaw = 0;
                this.mv.kickVel = 0;
                this.mv.kickYawVel = 0;
                // and the camera's own euler, written outright: a stored angle that is
                // already under the clamp would never trip it again
                try { this.mv.camera.setEulerAngles(0, (this.mv.yaw || 0) * 180 / Math.PI, 0); } catch (e) { }
                this.mv.tiltLerp = this._fall.tiltLerp;
                this.mv.standEyeHeight = this._fall.eye;
                this.mv.eye = this._fall.eyeNow;
            }
            this._fall = null;
            this._jolt = null;
            // he comes back at the hip, never scoped
            if (this.mv) this.mv.ads = false;
            // the cut holds the view on the killer, so it has to be released with the
            // respawn or he comes back facing the man who shot him for the rest of the match
            this._deathCut = null;
            this.nadeCount = 2;                 // two a life, as CoD gives them
            // he comes back facing the way the spawn faces, not the way the man who
            // shot him was standing
            if (this.mv && this._spawnYaw != null) this.mv.yaw = this._spawnYaw;
            // ?yaw=NNN&pitch=NNN points the player at a heading at match start, in degrees.
            // It is a capture tool: a frame that is supposed to show the sun, or a shadow
            // direction, is worthless if the camera is pointing somewhere else, and hunting
            // the heading by brightness was a bad idea compared to just being told where it is.
            try {
                const q = new URLSearchParams(location.search);
                if (q.get('yaw') != null) this.mv.yaw = parseFloat(q.get('yaw')) * Math.PI / 180;
                if (q.get('pitch') != null) this.mv.pitch = Math.max(-1.45, Math.min(1.45, parseFloat(q.get('pitch')) * Math.PI / 180));
            } catch (e) { }
            this.setCombatHud(true);
            this.health = 100;
            // a full-health player must never still be showing the red damage arc
            if (this.hud && this.hud.arc) { clearTimeout(this._arcT); this.hud.arc.style.opacity = '0'; }
            if (this.hud && this.hud.dmg) { clearTimeout(this._dmgT); this.hud.dmg.style.opacity = '0'; }
            const s = this.spawn;
            // the spawn's own height, never his current one: dying off the map
            // used to put him back in mid-air, still falling
            if (s) this.player.setPosition(s.x, (this.spawnY != null ? this.spawnY : ((this.groundY || 0) + 0.05)), s.z);
            if (this.mv) { this.mv.vel.y = 0; this.mv.speed = 0; }
            if (this._bots) {
                this._botsArmed = false;
                this.armBotsQuiet();
            }
            this.updateHud();
            try { if (window.DUST_PROFILE) window.DUST_PROFILE.paint(); } catch (e) { }
        };
        this._respawn = respawnNow;
    }

    // ---------------------------------------------------------------- online
    // Peer to peer. The host is authoritative: it owns the bots and every health
    // value, the guest sends its own transform and its shots and renders whatever
    // the host tells it. State goes out at 18 Hz and is interpolated on arrival.
    netEvent(state, reason, peer) {
        this._netPeer = peer || '';
        this._netState = state;
        if (state === 'connected') { this._netWasConnected = true; this._netStart(); }
        else if (state === 'failed' || state === 'idle') this._netStop();
    }

    _netStart() {
        const net = window.DUST_NET;
        if (!net || this._netOn) return;
        this._netOn = true;
        this._netStartSend();
        this._netIsHost = net.role === 'host';
        // NOTHING ARRIVES UNLESS THE TRANSPORT IS TOLD WHERE TO PUT IT - AND ONE HANDLER IS NOT ENOUGH.
        // This used to replace the panel's handler outright, so once the connection came up the panel
        // stopped hearing 'start' and 'ready': the joining side never started its match even though the
        // link was up. The game takes what it knows and hands everything else back to whoever was
        // listening before it.
        const prevOnData = net.onData;
        net.onData = (m) => {
            try { if (this._netData(m)) return; } catch (e) { }
            try { if (prevOnData) prevOnData(m); } catch (e) { }
        };
        // a first online match is a duel: bots are off while online, because two
        // clients running their own bots would disagree about everything
        if (this._bots) for (const b of this._bots) { b.holder.enabled = false; }
        this._botsOnlineOff = true;
        this._netTick = 0;
        this._netRtt = null;
        this._netPingAt = 0;
        this._makeRemote();
        this._guestHp = 100;
        // the remote body becomes a real target, so the ordinary fire path can hit
        // him: same raycast, same aim assist, same blood. Its box follows the
        // interpolated position every frame.
        const rEnt = this._remote ? this._remote.entity : null;
        this._netTarget = { remote: true, entity: rEnt, hp: 100, dead: false, flash: 0, box: { min: new Vec3(0, 0, 0), max: new Vec3(0, 0, 0) } };
        if (this.wp && this.wp.targets) this.wp.targets.push(this._netTarget);
        if (this.wp) {
            this.wp.onShotFired = (o, d) => { try { this._netShotFired(o, d); } catch (e) { } };
            this.wp.onRemoteHit = (dmg, at) => { try { this._netRemoteHit(dmg, at); } catch (e) { } };
        }
        // their voice arrives on the audio transceiver that was negotiated with the
        // connection. Poll it for a few seconds after connect: the receiver's track
        // only becomes live once the other side swaps a microphone into it.
        net.onVoice = (stream) => { try { this._netVoice(stream); } catch (e) { } };
        let tries = 0;
        const grabVoice = () => {
            if (!this._netOn) return;
            try { const st = net.remoteAudio && net.remoteAudio(); if (st) this._netVoice(st); } catch (e) { }
            if (++tries < 40) setTimeout(grabVoice, 1500);
        };
        setTimeout(grabVoice, 1200);
        this._netSay('hello', { name: net._name || '' });
        this._netPingAt = performance.now();
        this._netSay('ping', { ts: this._netPingAt });
    }

    // a short line on screen, because a dropped match with no words is a dead end
    _toast(text, ms) {
        try {
            let el = document.getElementById('dust-toast');
            if (!el) {
                el = document.createElement('div');
                el.id = 'dust-toast';
                // Below the death screen, never on it. At 54% the middle of the toast
                // sat on the "respawning" line, so a drop while he was dead covered the
                // one line that told him what was happening. Anchored to the bottom
                // instead: under the respawn text at every phone height, and above the
                // FIRE and stick discs.
                // Three things this box must never do: sit on the death screen, eat a tap
                // meant for a control, or draw over the settings screen. pointer-events
                // none is the whole of the tap problem - nothing in it is tappable - and
                // z-index 130 puts it under the settings panel (160) and above the
                // controls (60), so it can never cover the screen he is changing.
                el.style.cssText = 'position:fixed;left:50%;top:63%;transform:translateX(-50%);z-index:130;pointer-events:none;' +
                    'padding:10px 16px;border-radius:6px;background:rgba(8,12,16,.88);border:1px solid rgba(255,120,90,.55);' +
                    'color:#ffd9cf;font:600 13px/1.5 ui-monospace,Menlo,monospace;text-align:center;max-width:52vw;';
                document.body.appendChild(el);
            }
            el.textContent = text;
            el.style.display = 'block';
            clearTimeout(this._toastT);
            this._toastT = setTimeout(() => { el.style.display = 'none'; }, ms || 4000);
        } catch (e) { }
    }

    _netStop() {
        this._netOn = false;
        this._netStopSend();
        // back to a normal match: the bots return and he is told what happened
        try {
            if (this._botsOnlineOff && this._bots) {
                for (const b of this._bots) { b.holder.enabled = true; b.target.dead = false; b.target.hp = 100; b.dying = -1; }
                this._botsOnlineOff = false;
                this.armBotsQuiet();
            }
        } catch (e) { }
        if (this._netWasConnected) { this._toast('انقطع الاتصال. رجعت للعب مع البوتات', 5000); this._netWasConnected = false; }
        try {
            if (this._netTarget && this.wp && this.wp.targets) {
                const i = this.wp.targets.indexOf(this._netTarget);
                if (i >= 0) this.wp.targets.splice(i, 1);
            }
            this._netTarget = null;
        } catch (e) { }
        try { if (window.DUST_NET) window.DUST_NET.onData = null; } catch (e) { }
        if (this._remote) { this._remote.entity.enabled = false; }
    }

    _netSay(t, obj) {
        const net = window.DUST_NET;
        if (!net || !this._netOn) return;
        net.send(Object.assign({ t }, obj || {}));
    }

    // returns true when the game consumed the message, so the caller knows whether to hand it on
    _netData(m) {
        if (!m || !m.t) return false;
        if (m.t === 'ping') { this._netSay('pong', { ts: m.ts }); return true; }
        if (m.t === 'pong') { this._netRtt = Math.round(performance.now() - m.ts); return true; }
        if (m.t === 'hello') { this._netPeer = m.name || this._netPeer; return true; }
        if (m.t === 'p') { this._netRemoteState(m); return true; }
        if (m.t === 'shot') { this._netRemoteShot(m); return true; }
        if (m.t === 'hp') { this._netHp(m); return true; }
        if (m.t === 'respawn') { this._guestHp = 100; return true; }
        if (m.t === 'hit') { this._netHit(m); return true; }
        if (m.t === 'death') { if (m.who === 'guest' && !this._dead) this.die(); return true; }
        if (m.t === 'restart') { this.restartMatch(); return true; }
        return false;
    }

    // the other phone's body, driven by what it sends
    _makeRemote() {
        if (this._remote) { this._remote.entity.enabled = true; return this._remote; }
        if (!this.character) return null;
        let clone = null;
        try { clone = this.character.clone(); } catch (e) { clone = null; }
        if (!clone) return null;
        clone.name = 'RemotePlayer';
        clone.enabled = true;
        this.world.addChild(clone);
        this._remote = {
            entity: clone,
            from: { x: 0, y: 0, z: 0, yaw: 0 },
            to: { x: 0, y: 0, z: 0, yaw: 0 },
            t: 1, speed: 0, lastX: 0, lastZ: 0, phase: 0
        };
        return this._remote;
    }

    _netRemoteState(m) {
        this._netRecv = (this._netRecv || 0) + 1;
        const r = this._remote || this._makeRemote();
        if (!r) return;
        // The window the body is drawn over is the gap we actually measured between
        // two packets, not a fixed 0.09 s. A fixed window snaps at every late
        // packet; this one speeds up when packets are close and stretches when they
        // are far apart. Floored so a burst does not make the move instant, capped
        // so one long gap does not make the body crawl for a second.
        const nowMs = performance.now();
        const prevAt = r.lastAt || 0;
        const raw = prevAt ? (nowMs - prevAt) / 1000 : 0.09;
        r.gap = Math.min(0.30, Math.max(0.05, raw));
        r.lastAt = nowMs;
        // start from the body as it is drawn right now, not from the last target:
        // a packet that arrives mid-slide blends back instead of teleporting
        const cur = r.drawn || r.from;
        // How long the slide takes is proportional to how far he has to move. A 5 cm
        // step should take about one packet interval; a 10 m correction must not cross
        // the map in 83 ms, which is what a fixed window did (2 m per frame at 60 fps).
        const jump = Math.hypot(m.x - cur.x, m.z - cur.z);
        r.slide = Math.min(0.35, Math.max(0.05, r.gap * (1 + jump / 0.9)));
        r.from.x = cur.x; r.from.y = cur.y; r.from.z = cur.z; r.from.yaw = cur.yaw;
        const dtp = Math.max(0.02, raw);
        r.vx = (m.x - cur.x) / dtp;
        r.vy = (m.y - cur.y) / dtp;
        r.vz = (m.z - cur.z) / dtp;
        r.to.x = m.x; r.to.y = m.y; r.to.z = m.z; r.to.yaw = m.yaw;
        r.to.st = m.st | 0;
        r.to.sl = m.sl ? 1 : 0;
        r.to.sp = typeof m.sp === 'number' ? m.sp : 0;
        r.t = 0;
    }

    // The position stream runs on real time, not on frames. It used to be a dt
    // accumulator inside the render loop, which meant a phone running at 15 fps
    // could only ever send 15 packets a second however fast the game wanted them,
    // and the other player stuttered exactly on the devices that needed it most.
    _netStartSend() {
        if (this._netSendTimer) return;
        this._netSendTimer = setInterval(() => {
            if (!this._netOn || this.paused) return;
            try {
                const p = this.player.getPosition();
                // THE STATE GOES WITH THE POSITION. Position and yaw alone gave the other
                // phone a body that slid around in a single pose: no walk, no crouch, no
                // slide, because none of it was ever sent. st is the stance (0 stand, 1
                // crouch, 2 prone), sl is the slide, sp is the speed the walk cycle is
                // driven from - the same numbers the first-person body runs on.
                this._netSay('p', { x: +p.x.toFixed(2), y: +p.y.toFixed(2), z: +p.z.toFixed(2),
                    yaw: +(this.mv ? this.mv.yaw : 0).toFixed(3),
                    st: (this.mv ? (this.mv.stanceLevel | 0) : 0),
                    sl: (this.mv && this.mv.slideT > 0) ? 1 : 0,
                    sp: +(this.mv ? Math.min(9, this.mv.speed || 0) : 0).toFixed(2) });
            } catch (e) { }
        }, 55);
    }

    _netStopSend() {
        if (this._netSendTimer) { clearInterval(this._netSendTimer); this._netSendTimer = null; }
    }

    // A shot fired on this phone. Damage is decided by the ordinary target path:
    // the remote body is in wp.targets, so a shot that hits it calls _netRemoteHit.
    // This message is cosmetic only - the other phone plays the report and shows
    // the tracer. It carries no damage and nobody resolves it as a hit.
    _netShotFired(o, d) {
        if (!this._netOn || this._netIsHost) return;
        this._netSay('shot', { o: [+o.x.toFixed(2), +o.y.toFixed(2), +o.z.toFixed(2)], d: [+d.x.toFixed(3), +d.y.toFixed(3), +d.z.toFixed(3)] });
    }

    // The guest reports that it hit us. The host checks the claim before it costs
    // anyone health: the point has to be inside our own body, inside the weapon's
    // range, not a repeated shot id, and not faster than the gun can fire.
    _netHit(m) {
        if (!this._netIsHost || !m || !m.at) return;
        const now = performance.now();
        // 1. a shot id may only be used once
        this._netSeen = this._netSeen || new Set();
        if (m.id != null) {
            if (this._netSeen.has(m.id)) return;
            this._netSeen.add(m.id);
            if (this._netSeen.size > 96) { const first = this._netSeen.values().next().value; this._netSeen.delete(first); }
        }
        // 2. no faster than a trigger can physically pull: 40 ms floor
        if (now - (this._netLastHit || 0) < 40) return;
        // 3. the point has to be inside the body the host knows it has
        const p = this.player.getPosition();
        const x = m.at[0], y = m.at[1], z = m.at[2];
        const inside = x > p.x - 0.6 && x < p.x + 0.6 && z > p.z - 0.6 && z < p.z + 0.6 && y > p.y - 0.2 && y < p.y + 2.0;
        if (!inside) return;
        // No range clause: the box above is 1.2 m, so the point is already at most
        // 1.2 m from the centre and every weapon reaches 22 m or more. It could never
        // fire, and a check that never fires is not a check.
        this._netLastHit = now;
        this.takeDamage(m.dmg || 30, null);
        this._netSay('hp', { who: 'host', hp: this.health });
        if (this.health <= 0) this._netSay('death', { who: 'host' });
    }

    // the guest's shot arrives here: the host tests it against its own body
    _netVoice(stream) {
        if (!stream) return;
        let el = this._voiceEl;
        if (!el) {
            el = document.createElement('audio');
            el.id = 'dust-voice';
            el.autoplay = true;
            el.playsInline = true;
            el.style.display = 'none';
            document.body.appendChild(el);
            this._voiceEl = el;
        }
        el.srcObject = stream;
        el.muted = !!this._peerMuted;
        try { el.play().catch(() => { }); } catch (e) { }
    }

    setPeerMuted(on) {
        this._peerMuted = !!on;
        if (this._voiceEl) this._voiceEl.muted = this._peerMuted;
    }

    // A hit on the other phone's body. The shooter's own raycast found it, through
    // the same path every bullet uses. The host decides what it is worth.
    _netRemoteHit(dmg, at) {
        if (!this._netOn) return;
        if (this._netIsHost) {
            // the host hit the guest: it owns that health, so it applies it here
            this._guestHp = Math.max(0, (this._guestHp == null ? 100 : this._guestHp) - dmg);
            this._netSay('hp', { who: 'guest', hp: this._guestHp });
            if (this._guestHp <= 0) this._netSay('death', { who: 'guest' });
            return;
        }
        this._netShotId = (this._netShotId || 0) + 1;
        this._netSay('hit', {
            id: this._netShotId,
            dmg: Math.round(dmg),
            at: [+at.x.toFixed(2), +at.y.toFixed(2), +at.z.toFixed(2)],
            range: (this.wp && this.wp.range) || 120
        });
    }

    _netHp(m) {
        if (!m) return;
        if (m.who === 'host') { this._peerHp = m.hp; return; }
        if (m.who !== 'guest') return;
        const hp = Math.max(0, Math.min(100, m.hp));
        this.health = hp;
        this.updateHud();
        if (hp <= 0 && !this._dead) this.die();
    }

    _netRemoteShot(m) {
        // the other phone fired: the report and the tracer, nothing else. Damage is
        // decided by their own raycast and reported as a hit, which the host checks.
        try { if (this.sfx) this.sfx.burst({ dur: 0.16, gain: 0.4, f0: 2400, f1: 420, pow: 3.2 }); } catch (e) { }
    }

    _netUpdate(dt) {
        if (!this._netOn) return;
        const net = window.DUST_NET;
        if (!net) return;
        // the body goes out on its own real-time timer (_netStartSend), never on a frame
        // round trip, once a second, for the panel
        const now = performance.now();
        if (now - (this._netPingAt || 0) > 1000) { this._netPingAt = now; this._netSay('ping', { ts: now }); }
        // and the other phone's body, interpolated rather than snapped
        const r = this._remote;
        if (r && r.entity && r.entity.enabled) {
            if (r.t < 1) r.t = Math.min(1, r.t + dt / (r.slide || r.gap || 0.09));
            const k = r.t * r.t * (3 - 2 * r.t);   // smoothstep
            let x = r.from.x + (r.to.x - r.from.x) * k;
            let y = r.from.y + (r.to.y - r.from.y) * k;
            let z = r.from.z + (r.to.z - r.from.z) * k;
            const yaw = r.from.yaw + (r.to.yaw - r.from.yaw) * k;
            // A missing packet holds him exactly where he was. Freeze reads as a stall,
            // which is honest; extrapolation walks him into walls and then snaps back.
            r.drawn = { x, y, z, yaw };
            const dx = x - r.lastX, dz = z - r.lastZ;
            r.speed = dt > 0 ? Math.hypot(dx, dz) / dt : 0;
            r.lastX = x; r.lastZ = z;
            this._netApplied = (this._netApplied || 0) + 1;
            // the hitbox follows the body that is drawn, not the last packet
            const nt = this._netTarget;
            if (nt) {
                nt.box.min.set(x - 0.45, y + 0.05, z - 0.45);
                nt.box.max.set(x + 0.45, y + 1.85, z + 0.45);
                nt.dead = false;
            }
            r.entity.setPosition(x, y, z);
            r.entity.setEulerAngles(0, yaw * 180 / Math.PI, 0);
            // and then the body actually moves: walk cycle, stance, slide
            this._remotePose(r, dt, yaw, r.to.st | 0, r.to.sl | 0, r.to.sp || 0);
        }
    }

    // ONE ANIMATOR FOR EVERY BODY THAT IS NOT THE LOCAL PLAYER. The bots and the other
    // phone's player were two separate paths: the bots had a walk cycle and the remote
    // body had nothing at all, which is why his friend watched a statue. Both now come
    // through here, with the same constants, so what he watches a bot do is literally
    // what his friend will see of him - which also means he can judge the third-person
    // animation alone, without a second phone.
    _swingLimbs(walk, s) {
        if (!walk) return;
        const set = (bone, base, ax, v) => {
            if (!bone || !base) return;
            const a = { x: base.x, y: base.y, z: base.z };
            a[ax] = base[ax] + v;
            bone.setLocalEulerAngles(a.x, a.y, a.z);
        };
        set(walk.thighL, walk.bTL, 'y', s * WALK_THIGH_SWING);
        set(walk.thighR, walk.bTR, 'y', -s * WALK_THIGH_SWING);
        set(walk.calfL, walk.bCL, 'z', Math.max(0, -s) * WALK_KNEE_BEND);
        set(walk.calfR, walk.bCR, 'z', Math.max(0, s) * WALK_KNEE_BEND);
        set(walk.armL, walk.bAL, 'y', -s * WALK_ARM_SWING_L);
        set(walk.armR, walk.bAR, 'y', s * WALK_ARM_SWING_R);
    }

    // The state machine every non-local body shares. It is deliberately small and it is
    // the same one the network sends: stance, slide, speed. A body's height and lean come
    // out of here and nowhere else, so the two views cannot drift apart again.
    _bodyStance(st, sl) {
        const crouch = st === 1 ? 1 : 0;
        const prone = st === 2 ? 1 : 0;
        const slide = sl ? 1 : 0;
        return { crouch, prone, slide,
            drop: crouch * 0.42 + slide * 0.55 + prone * 0.95,
            tip: prone * 86 - slide * 12 };
    }

    // THE BODY THE OTHER PHONE SEES HAS TO MOVE. Its position and yaw were interpolated
    // and nothing else was written, so his friend watched a rigid figure glide across the
    // yard: no stride, no crouch, no slide, and a punch that never showed. This is the
    // same walk cycle and the same constants the bots and his own body use, driven from
    // the state that now comes over the wire, so the other player sees what he is doing.
    _remotePose(r, dt, yaw, st, sl, sp) {
        if (!r || !r.entity) return;
        if (!r.walk) {
            const bones = {};
            const index = (e) => { bones[e.name] = e; e.children.forEach(index); };
            index(r.entity);
            // THE RIG'S OWN BONE NAMES, NOT THE PROCEDURAL ONES. This looked for
            // Bip01_L_Thigh / Bip01_L_Calf / Bip01_L_UpperArm, and the body it is driving is the
            // Kevin rig whose bones are B-thigh.L / B-shin.L / B-upperArm.L. Every lookup came
            // back null, so the stride wrote to nothing and his friend watched a rigid figure
            // glide across the yard. Both families are tried now, so it cannot silently miss
            // again if a different body is ever cloned into this slot.
            const boneOf = (...pats) => {
                for (const re of pats) { const k = Object.keys(bones).find((n) => re.test(n)); if (k) return bones[k]; }
                return null;
            };
            const snap = (e) => { if (!e) return null; const a = e.getLocalEulerAngles(); return { x: a.x, y: a.y, z: a.z }; };
            const thighL = boneOf(/Bip01_L_Thigh/, /^B-thigh\.L$/), thighR = boneOf(/Bip01_R_Thigh/, /^B-thigh\.R$/);
            const calfL = boneOf(/Bip01_L_Calf/, /^B-shin\.L$/), calfR = boneOf(/Bip01_R_Calf/, /^B-shin\.R$/);
            const armL = boneOf(/Bip01_L_UpperArm/, /^B-upperArm\.L$/), armR = boneOf(/Bip01_R_UpperArm/, /^B-upperArm\.R$/);
            r.walk = { phase: 0, thighL, thighR, calfL, calfR, armL, armR,
                bTL: snap(thighL), bTR: snap(thighR), bCL: snap(calfL), bCR: snap(calfR),
                bAL: snap(armL), bAR: snap(armR) };
        }
        const w = r.walk;
        const spd = Math.max(0, sp || 0);
        // the phase comes from the ground he covers, not from the clock: a body that is
        // standing still does not walk on the spot, and one running covers the same
        // stride the first-person body does
        w.phase += (Math.PI * 2) * (spd * (dt > 0 ? dt : 0.016)) / WALK_STRIDE_M;
        const amp = Math.min(1, spd / 1.2);
        this._swingLimbs(w, Math.sin(w.phase) * amp);
        const stn = this._bodyStance(st, sl);
        const drop = stn.drop, tip = stn.tip;
        if (drop > 0.001 || Math.abs(tip) > 0.01) {
            const p = r.entity.getPosition();
            r.entity.setPosition(p.x, p.y - drop, p.z);
            r.entity.setEulerAngles(tip, yaw * 180 / Math.PI, 0);
        }
    }

    // A REMATCH IN THE SAME ROOM. The net layer is NOT touched: the connection, the room and the
    // six digits outlive the match. Only the match state is rebuilt, on both phones.
    restartMatch() {
        // HIDE THE CARD BY ID AS WELL. this.hud.endCard is a reference taken when the HUD was built;
        // if it is stale or null the card stays on screen with the match already restarted under it,
        // which is exactly what PLAY AGAIN did.
        try { if (this.hud && this.hud.endCard) this.hud.endCard.style.display = 'none'; } catch (e) { }
        try { const ec = document.getElementById('match-end'); if (ec) ec.style.display = 'none'; } catch (e) { }
        try { const boot = document.getElementById('boot'); if (boot) boot.style.pointerEvents = ''; } catch (e) { }
        try { document.body.classList.remove('match-over'); } catch (e) { }
        // A SECOND MATCH MUST NOT START UNDER THE FRONT END. restartMatch cleared pointer-events on
        // the boot overlay but never hid it, so the menu could sit over a running game.
        try {
            const boot = document.getElementById('boot');
            if (boot) { boot.classList.add('hidden'); boot.style.pointerEvents = ''; setTimeout(() => { try { boot.style.display = 'none'; } catch (e) { } }, 500); }
        } catch (e) { }
        try { const fe = document.getElementById('frontend'); if (fe) fe.style.display = 'none'; } catch (e) { }
        try { document.body.classList.remove('fe-inert'); } catch (e) { }
        try { if (this.showTouch) this.showTouch(); } catch (e) { }
        this._matchOver = false;
        this._exited = false;
        this._matchStarted = true;
        this.score = 0; this.kills = 0; this.deaths = 0;
        if (this.teamScore) { this.teamScore.A = 0; this.teamScore.B = 0; }
        this._guestHp = 100;
        try { if (this._respawn) this._respawn(); } catch (e) { }
        try { if (this.player) this.placeBotsAround(this.player.getPosition()); } catch (e) { }
        try { this.setPaused(false); } catch (e) { }
        if (window.DUST_DIAG) window.DUST_DIAG.restart = (window.DUST_DIAG.restart || 0) + 1;
        return true;
    }

    // stand 13 m from a tank and turn him to face it. The yaw convention on this rig has never
    // been worth trusting, so the four candidates are tried and the camera's own forward vector
    // decides - the same trick debugFireAtTarget uses.
    _faceTank() {
        const t = (this._tanks || [])[0];
        if (!t || !this.player || !this.mv) return false;
        const q = t.entity.getPosition();
        const px = q.x + 4.5, pz = q.z + 12.2;      // the tank's flank, 13 m back
        try { this.player.setPosition(px, this.groundHeightAt(px, pz, q.y + 2) + 0.1, pz); } catch (e) { }
        const dx = q.x - px, dz = q.z - pz;
        const cam = this.wp && this.wp.entity;
        let best = null, bestDot = -2;
        for (const deg of [0, 90, 180, 270]) {
            try { this.mv.yaw = deg * Math.PI / 180; } catch (e) { }
            try { if (this.mv.update) this.mv.update(0); } catch (e) { }
            const f = cam ? cam.forward : null;
            if (!f) break;
            const len = Math.hypot(dx, dz) || 1;
            const dot = (dx / len) * f.x + (dz / len) * f.z;
            if (dot > bestDot) { bestDot = dot; best = deg * Math.PI / 180; }
        }
        if (best !== null && isFinite(best)) { try { this.mv.yaw = best; } catch (e) { } }
        this._tankFace = {
            player: [+px.toFixed(1), +pz.toFixed(1)],
            tank: [+q.x.toFixed(1), +q.z.toFixed(1)],
            bearingDeg: Math.round(Math.atan2(q.x - px, q.z - pz) * 180 / Math.PI),
            camYawDeg: best === null ? null : Math.round(best * 180 / Math.PI),
            dot: +bestDot.toFixed(2)
        };
        // THE YAW IS RE-APPLIED EVERY FRAME while the flag is on. Setting it once was not enough:
        // the match's own spawn/look code overwrote it a second later and the camera swung back off
        // the tank (measured dot fell 0.94 -> 0.35 with the player still 13 m away).
        this._tankFaceHold = true;
        return true;
    }

    // ------------------------------------------------------------- the third-person body
    // ONE LINE TO GO BACK: ?body=kev. Kevin stays in the graph (disabled) so nothing that reads his
    // bones has to change, and the rifle moves to the KayKit hand so the friend sees a weapon in it.
    _startKnightBody() {
        if (/[?&]body=kev/.test(location.search)) return;
        this.app.assets.loadFromUrl('./knight.glb', 'container', (err, asset) => {
            if (err || !asset || !asset.resource) { console.warn('knight load', err && err.message); return; }
            const body = asset.resource.instantiateRenderEntity();
            body.name = 'KnightBody';
            body.setLocalEulerAngles(0, 180, 0);
            let hidden = [], shown = [];
            body.forEach((e) => {
                const r = e.render;
                if (!r || !r.meshInstances || !r.meshInstances.length) return;
                if (KAYKIT_HIDE.test(e.name || '')) { e.enabled = false; hidden.push(e.name); }
                else shown.push(e.name);
            });
            this.player.addChild(body);
            // THE SAME TWO FIXES AS THE TANK, because this body comes from a container too: every mesh
            // instance needs a layer or it is never submitted, and the figure is fitted to 1.8 m from its
            // OWN measured height rather than trusting a scale constant. The frame showed the camera
            // inside the body at ~16x, so a measured fit is the only honest way to land it.
            try {
                const world = /[?&]layers=0/.test(location.search) ? null : (this.app.scene.layers.getLayerByName('World') || this.app.scene.layers.getLayerById(LAYERID_WORLD));
                if (world) body.forEach((e) => {
                    const r = e.render;
                    if (!r || !r.meshInstances || !r.meshInstances.length) return;
                    try { r.layers = [world]; } catch (err) { }
                    try { r.enabled = false; r.enabled = true; } catch (err) { }
                    for (const mi of r.meshInstances) { if (!mi.layer) mi.layer = world; }
                });
            } catch (e) { }
            try {
                // THE SKELETON IS THE SIZE, NOT THE AABB. The container's aabb says 2.31 m while the drawn
                // figure is about sixteen times that, which is why the camera ended up inside him. Head
                // bone minus foot bone in WORLD space is the figure's real height; fit 1.8 m to it.
                // THE DRAWN SIZE: each mesh instance's aabb corners pushed through its node's WORLD
                // transform. That is what the renderer will actually cover on screen, which is the only
                // number that settles "is he a giant" - the raw aabb said 2.31 and the bones said 1.10.
                let lo = 1e9, hi = -1e9, seen = 0;
                body.forEach((e) => {
                    const r = e.render;
                    if (!r || !r.meshInstances || !e.enabled) return;
                    for (const mi of r.meshInstances) {
                        const a = mi.aabb;
                        if (!a || !mi.node) continue;
                        const m = mi.node.getWorldTransform();
                        for (let i = 0; i < 8; i++) {
                            const cx = a.center.x + ((i & 1) ? a.halfExtents.x : -a.halfExtents.x);
                            const cy = a.center.y + ((i & 2) ? a.halfExtents.y : -a.halfExtents.y);
                            const cz = a.center.z + ((i & 4) ? a.halfExtents.z : -a.halfExtents.z);
                            const wy = m.data[1] * cx + m.data[5] * cy + m.data[9] * cz + m.data[13];
                            if (wy < lo) lo = wy; if (wy > hi) hi = wy;
                        }
                        seen++;
                    }
                });
                const hMeasured = hi - lo;
                this._knightFit = { measured: +hMeasured.toFixed(2), inst: seen, by: 'worldAabb' };
                if (isFinite(hMeasured) && hMeasured > 0.05) {
                    const fit = 1.8 / hMeasured;
                    body.setLocalScale(fit, fit, fit);
                    this._knightFit.fit = +fit.toFixed(3);
                }
            } catch (e) { }
            const tracks = (asset.resource.animations || []).map((a) => (a && a.resource) ? a.resource : a);
            const hand = body.findByName('hand.r') || body.findByName('handslot.r') || body.findByName('wrist.r');
            this._knightAsset = asset;      // the bots instantiate their own copies of this
            this._knight = { body, tracks, ev: null, hand, hidden, shown, cur: null };
            // the rifle follows the visible hand
            try {
                if (this.heldWeapon) this.heldWeapon.enabled = false;
                if (hand) {
                    // A SOCKET, THEN AN INVERSE SCALE. The rifle used to hang straight off the hand bone,
                    // so the body's own fit (0.778, and 16x before that) was inherited by the weapon: the
                    // frame showed a receiver the size of a shed at the top right. The rifle is parented
                    // to a socket instead and its local scale is set to the INVERSE of the socket's world
                    // scale, so it is the right size whatever the body's scale is now or later.
                    const socket = new Entity('RifleSocket');
                    hand.addChild(socket);
                    try { this.app.root.syncHierarchy(); } catch (e) { }
                    const rifle = this.makeHeldWeapon(body, socket);
                    let ws = null, rs = null;
                    if (rifle) {
                        try {
                            const sc = socket.getWorldTransform().getScale();
                            ws = [+sc.x.toFixed(3), +sc.y.toFixed(3), +sc.z.toFixed(3)];
                            rifle.setLocalScale(1 / (sc.x || 1), 1 / (sc.y || 1), 1 / (sc.z || 1));
                            const r2 = rifle.getLocalScale();
                            rs = [+r2.x.toFixed(3), +r2.y.toFixed(3), +r2.z.toFixed(3)];
                        } catch (e) { }
                    }
                    this._knight.rifle = rifle || null;
                    this._knight.socket = socket;
                    this._knight.socketScale = ws;
                    this._knight.rifleScale = rs;
                }
            } catch (e) { }
            // Kevin is hidden, not deleted: one line switches back and every bone other systems read
            // still exists.
            try { if (this.character && this.character !== body) this.character.enabled = false; } catch (e) { }
            this._knightPlay('idle');
            // THE BODY ARRIVED AFTER THE VIEW WAS SET, SO THE VIEW IS SET AGAIN ON IT.
            // _setOwnBodyVisible is only ever called from setView, and at startup setView runs
            // before this body exists - which is exactly why the log says "ownBodyHidden: 0
            // meshInstances". Nothing called it again when the body finally loaded, so whether the
            // player's own body was hidden in first person depended on a timing accident. This makes
            // it explicit: when a body arrives, the current view is applied to it.
            try { this._setOwnBodyVisible(this.viewMode === 'third'); } catch (e) { }
            try { this._skinReport(body, 'player:knight'); } catch (e) { }
        });
    }

    // THE CLIP IS THE FEATURE. KayKit ships idle, walk, run, jump, dodge, lie-down, reload, shoot and
    // death on this rig, so each of those is a name here instead of something to author.
    _knightPlay(which) {
        const k = this._knight;
        if (!k || !k.tracks || !k.tracks.length) return false;
        const idx = KAYKIT_CLIP[which];
        const track = k.tracks[idx];
        if (!track) return false;
        if (k.cur === which && k.ev) return true;
        try {
            if (!k.ev) k.ev = new AnimEvaluator(new DefaultAnimBinder(k.body));
            else { for (const c of k.ev.animations.slice()) k.ev.removeClip(c); }
            k.ev.addClip(new AnimClip(track, 0, 1, true, true));
            k.ev.update(0.001);
            k.cur = which;
            k.clipName = track.name || ('#' + idx);
            return true;
        } catch (e) { k.err = String(e && e.message || e); return false; }
    }

    // ------------------------------------------------------------- melee
    // A KNIFE, NOT A GUN: a short reach, no ammo, a cooldown, and it works while the trigger is
    // busy. Everything it does is counted in `_melee`, so a run can prove it fired without a
    // photograph.
    meleeReady() { return !(this._meleeCd && performance.now() < this._meleeCd); }

    meleeAttack() {
        if (!this.meleeReady()) return false;
        this._meleeCd = performance.now() + 700;
        this._melee = this._melee || { swings: 0, hits: 0, kills: 0, lastDamage: 0, lastRange: 0 };
        this._melee.swings++;
        const p = this.player && this.player.getPosition();
        const cam = this.wp && this.wp.entity;
        if (!p || !cam) return false;
        const f = cam.forward.clone();
        let best = null, bestD = 2.6;
        for (const t of (this.wp && this.wp.targets) || []) {
            if (t.dead || !t.box) continue;
            const cx = (t.box.min.x + t.box.max.x) / 2, cz = (t.box.min.z + t.box.max.z) / 2;
            const dx = cx - p.x, dz = cz - p.z;
            const d = Math.hypot(dx, dz);
            if (d > bestD) continue;
            // it has to be in front of him, not behind
            const dot = (dx / (d || 1)) * f.x + (dz / (d || 1)) * f.z;
            if (dot < 0.25) continue;
            best = t; bestD = d;
        }
        try { if (this.sfx && this.sfx.play) this.sfx.play('hit-body', 0.35); } catch (e) { }
        if (best) {
            const dmg = 70;
            best.hp -= dmg;
            best.flash = 0.12;
            this._melee.hits++;
            this._melee.lastDamage = dmg;
            this._melee.lastRange = +bestD.toFixed(2);
            try { if (this.hitmark) this.hitmark(false); } catch (e) { }
            try { if (this.fx && this.fx.puff && cam) this.fx.puff('blood', cam.getPosition(), cam.forward, 1.2); } catch (e) { }
            if (best.hp <= 0) {
                this._melee.kills++;
                try { if (this.hitmark) this.hitmark(true); } catch (e) { }
                try { if (best.onDeath) best.onDeath(); } catch (e) { }
            }
            return true;
        }
        return false;
    }

    // ------------------------------------------------------------- war mode: tanks
    // WAR MODE, EGYPT AGAINST ARGENTINA, WITH TANKS. A tank is a hull, a turret and a barrel,
    // it has health, it is a real hit target for the same raycast the bots use, and the player
    // can get into one and drive it. It is deliberately simple: the hull follows whoever is
    // driving it, the turret follows the camera, and the main gun is the weapon he already has.
    buildTank(x, z, team) {
        const hull = new Entity('Tank' + (this._tanks ? this._tanks.length : 0));
        const bodyMat = this.mat(new Color(team === 'EGY' ? 0.30 : 0.36, team === 'EGY' ? 0.34 : 0.30, team === 'EGY' ? 0.22 : 0.24), { metalness: 0.35, gloss: 0.45 });
        const hullMesh = new Entity('Hull');
        hullMesh.addComponent('render', { type: 'box', material: bodyMat, castShadows: true, receiveShadows: true });
        hullMesh.setLocalScale(3.4, 1.1, 5.6);
        hull.addChild(hullMesh);
        const turret = new Entity('Turret');
        this._turretBox = turret;
        turret.addComponent('render', { type: 'box', material: bodyMat, castShadows: true });
        turret.setLocalScale(2.0, 0.8, 2.6);
        turret.setLocalPosition(0, 0.95, -0.3);
        hull.addChild(turret);
        const barrel = new Entity('Barrel');
        this._barrelBox = barrel;
        barrel.addComponent('render', { type: 'box', material: bodyMat, castShadows: true });
        barrel.setLocalScale(0.26, 0.26, 3.6);
        barrel.setLocalPosition(0, 1.05, -2.4);
        hull.addChild(barrel);
        const ground = this.groundHeightAt(x, z, 2.6);
        hull.setPosition(x, (isFinite(ground) ? ground : 0) + 0.75, z);
        this.world.addChild(hull);
        const t = {
            entity: hull, turret, barrel, hullMesh, hp: 320, dead: false, flash: 0, team: team || 'EGY',
            // THE PLACEHOLDER BOXES BELONG TO THIS TANK. They were stored on the GAME (this._turretBox,
            // this._barrelBox), so every "turn the placeholder off" that asked the TANK for them found
            // undefined and did nothing: the green turret and barrel stayed on screen over the model.
            _turretBox: turret, _barrelBox: barrel,
            box: { min: new Vec3(0, 0, 0), max: new Vec3(0, 0, 0) }
        };
        t.onDeath = () => {
            t.dead = true;
            // a wreck, not a vanishing tank: the hull darkens and stays where it died
            try { hullMesh.render.material = this.mat(new Color(0.10, 0.10, 0.11), { metalness: 0.2, gloss: 0.1 }); } catch (e) { }
            // the model darkens the same way, so a wreck reads as a wreck
            try { for (const m of t._mats || []) { m.diffuse = new Color(0.11, 0.11, 0.12); if (m.update) m.update(); } } catch (e) { }
            try { if (this.fx && this.fx.boom) this.fx.boom(hull.getPosition()); } catch (e) { }
        };
        if (!this._tanks) this._tanks = [];
        this._tanks.push(t);
        if (this.wp && this.wp.targets) this.wp.targets.push(t);
        // A REAL TANK, NOT THREE BOXES. Downloaded from Poly Pizza (Quaternius, CC0 - recorded in
        // CREDITS.md); the boxes stay as the fallback if the model cannot load, so a missing file
        // degrades to the old look instead of an invisible enemy.
        try { this._dressTank(t); } catch (e) { }
        // THE MALFORMED TANK GLB IS OFF, IN EVERY MODE. It was drawing flat dark-red panels at chest
        // height in an ordinary match and thin grey shards out of the ground, appearing and vanishing
        // as the turret was scaled and culled; the served frames caught it in a normal WAR match, not
        // just in a test. The placeholder boxes are what he gets until a clean model lands: they are
        // sane (Hull 3.4 x 1.1 x 5.6, Turret 2 x 0.8 x 2.6, Barrel 0.26 x 0.26 x 3.6) and they draw.
        // A CLEAN, LICENSED MODEL IS IN. The old tank.glb was an FBX-converted mesh whose per-node
        // scales (turret 585.39, gun 45.48 against a body of 100) never survived the import, and it
        // drew as a flat gold sail. This one is a single-node CC0 model - 207 KB, one mesh, four
        // materials, no animations, sane bounds - so there is nothing to correct per node.
        try { this.loadTankModel(); } catch (e) { }
        return t;
    }

    loadTankModel() {
        if (this._tankModel || this._tankModelLoading || !this.app) return;
        // BEHIND A SWITCH UNTIL SOMEONE HAS SEEN IT DRAWING. The model is downloaded, licensed and
        // wired, but this box cannot hold a match long enough to photograph it, and a build whose
        // new art nobody has looked at is exactly what he has told me not to ship. Default is OFF:
        // the boxes he already has. Turn it on with ?tankart=1 and photograph a tank.
        // THE TANK ART IS ON BY DEFAULT NOW. It sat behind ?tankart=1 for several builds "until someone
        // has seen it drawing", and what that produced was a half-state: the audit's frames showed the
        // placeholder turret and barrel floating over a hull that was not drawn, because the flag
        // decided whether the model existed at all. A licensed, credited model that the placeholders
        // are then switched off for is the honest default; ?tankart=0 goes back to the boxes.
        if (/[?&]tankart=0/.test(location.search)) return;
        this._tankModelLoading = true;
        // KEEP THE CONTAINER ASSET AND INSTANTIATE A FRESH ENTITY PER TANK. Cloning one detached
        // template gave every tank a model whose nine mesh instances were never registered with a
        // layer: enabled, visible, correctly scaled, and drawing nothing at all. A container asset
        // registers them when the entity is added to the graph.
        // SOURCE: https://github.com/ToxSam/cc0-models-Polygonal-Mind (projects/trash-polka/Tank.glb),
        // CC0 / public domain, 207,328 bytes. Copied into assets/tank-cc0.glb. Recorded in CREDITS.md.
        this.app.assets.loadFromUrl('./assets/tank-cc0.glb?v=659', 'container', (err, asset) => {
            this._tankModelLoading = false;
            if (err || !asset || !asset.resource) { plog('tank-asset-fail', { why: String((err && err.message) || err) }); return; }
            this._tankAsset = asset;
            for (const t of this._tanks || []) { try { this._dressTank(t); } catch (e) { } }
        });
    }

    // The model has a separate Tank_Turret and Tank_Gun node, which is the whole reason for
    // choosing it: the turret can follow his view and the barrel stays part of it.
    // Bounds of an instantiated glb. `BoundingBox.setFromGraph` does not exist in this engine
    // build, and the try/catch around it swallowed the failure - which is why the tank kept scale
    // 1 and sat wherever its own origin put it. This walks the mesh instances instead.
    // BoundingBox in this engine build has no getCorners(), so the eight corners are built here
    _aabbCorners(a) {
        const c = a.center, h = a.halfExtents, o = [];
        for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
            o.push(new Vec3(c.x + sx * h.x, c.y + sy * h.y, c.z + sz * h.z));
        }
        return o;
    }

    // mi.aabb IS ALREADY IN WORLD SPACE once the entity is in the graph and has been rendered. The
    // first version of this transformed those corners by the node's world matrix a SECOND time, so a
    // 5.6 m tank measured 1.34 m and a 0.83 m lift measured 2.2 m - the "fit applied twice" reading.
    // The fit itself is computed on a DETACHED entity, where aabb is still local, which is why the raw
    // [12,23,7] and the scale were right all along. Read the boxes as they are; do not transform them.
    _graphBounds(root) {
        const mn = new Vec3(1e9, 1e9, 1e9), mx = new Vec3(-1e9, -1e9, -1e9);
        try { if (root.syncHierarchy) root.syncHierarchy(); } catch (e) { }
        const comps = root.findComponents ? root.findComponents('render') : [];
        for (const rc of comps) {
            for (const mi of rc.meshInstances || []) {
                const a = mi.aabb;
                if (!a) continue;
                for (const c of this._aabbCorners(a)) {
                    if (c.x < mn.x) mn.x = c.x; if (c.y < mn.y) mn.y = c.y; if (c.z < mn.z) mn.z = c.z;
                    if (c.x > mx.x) mx.x = c.x; if (c.y > mx.y) mx.y = c.y; if (c.z > mx.z) mx.z = c.z;
                }
            }
        }
        if (mn.x > mx.x) { mn.set(0, 0, 0); mx.set(0, 0, 0); }
        return { min: mn, max: mx };
    }

    _graphBoundsUnused(root) {
        const mn = new Vec3(1e9, 1e9, 1e9), mx = new Vec3(-1e9, -1e9, -1e9);
        try { if (root.syncHierarchy) root.syncHierarchy(); } catch (e) { }
        const comps = root.findComponents ? root.findComponents('render') : [];
        for (const rc of comps) {
            for (const mi of rc.meshInstances || []) {
                const a = mi.aabb;
                if (!a) continue;
                const m = mi.node ? mi.node.getWorldTransform() : null;
                if (!m) continue;
                for (const c of this._aabbCorners(a)) {
                    const w = m.transformPoint(c);
                    if (w.x < mn.x) mn.x = w.x; if (w.y < mn.y) mn.y = w.y; if (w.z < mn.z) mn.z = w.z;
                    if (w.x > mx.x) mx.x = w.x; if (w.y > mx.y) mx.y = w.y; if (w.z > mx.z) mx.z = w.z;
                }
            }
        }
        if (mn.x > mx.x) { mn.set(0, 0, 0); mx.set(0, 0, 0); }
        return { min: mn, max: mx };
    }

    _dressTank(t) {
        // WHICH GUARD TURNED IT AWAY, EVERY TIME. `dressed:false` on the tankhere path and
        // `model:true` on the normal path are the same function refusing for a reason nobody recorded.
        // This records the reason on every call so a single read names it.
        try {
            const D = (window.__dustDress = window.__dustDress || { calls: 0, log: [] });
            D.calls++;
            const why = (!t ? 'no-tank' : t._dressed ? 'already-dressed' : !this._tankAsset ? 'no-asset'
                : !t.entity ? 'no-entity' : null);
            D.last = why || 'proceed';
            if (D.log.length < 60) D.log.push(why || 'proceed');
        } catch (e) { }
        if (!t || t._dressed || !this._tankAsset || !t.entity) return;
        try { t._turretBox = t._turretBox || t.turret; t._barrelBox = t._barrelBox || t.barrel; } catch (e) { }
        let inst = null;
        try {
            inst = this._tankAsset.resource.instantiateRenderEntity();
        } catch (e) { plog('tank-instantiate-fail', { why: String((e && e.message) || e) }); return; }
        if (!inst) return;
        t._dressed = true;
        // SIZE IT TO THE HIT BOX HE ALREADY SHOOTS AT: the longest horizontal extent becomes 5.6 m
        // NO TURN AND A 5.6 m HULL. tankview.html measured the model at 129.71 x 99.05 x 199.57 with
        // the gun at cz -93.82, so its LONG axis is Z and its nose already points the game's way -
        // the quarter turn I had added would have driven it sideways. The scale is the hit box's
        // 5.6 m over the model's 199.57: about 0.028. At 0.18 it would have been a 36 m building.
        // SIZE IT FROM THE MODEL'S OWN BOUNDS, NOT FROM A NUMBER TYPED FOR ANOTHER FILE. The old
        // tank needed a hardcoded 0.028 because its per-node scales were corrupt; this one is a
        // single node and the fit is measured. It is authored Z-up (23.39 on its Y axis is its
        // LENGTH), so it is laid flat first, then the longest horizontal extent is fitted to the
        // 5.6 m hull he already shoots at, then it is lifted so its tracks sit on the ground.
        let k = 0.24, lift = 0;
        try {
            // MEASURE IT BEFORE TURNING IT. The first version turned the entity and then measured, and
            // the turn was not in the world matrices yet - the entity is not in the scene graph at this
            // point - so the fit read the UPRIGHT model (12 wide x 23 long x 7 high) and put the 5.6 m
            // hull across its WIDTH: scale 0.4627, drawn 6 x 11 x 3 m, an 11 m tank standing on end.
            // Measured numbers from v625: __dustTankFit {scale:0.4627, raw:[12,23,7], drawn:[6,11,3]}.
            // This glb is authored Z-up: Y 23 is its LENGTH, Z 7 its height. So: measure raw, fit the
            // longest axis (the length) to 5.6 m, then turn it -90 about X, which maps
            // (x, y, z) -> (x, z, -y), so the drawn box is (sx, sz, sy) * k and the ground is mn.z.
            const box = (() => {
                const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
                const corners = [];
                for (const rc of inst.findComponents('render')) {
                    for (const mi of rc.meshInstances) {
                        const a = mi.aabb; if (!a) continue;
                        const w = mi.node.getWorldTransform();
                        for (let c = 0; c < 8; c++) {
                            const v = new Vec3(
                                (c & 1) ? a.halfExtents.x : -a.halfExtents.x,
                                (c & 2) ? a.halfExtents.y : -a.halfExtents.y,
                                (c & 4) ? a.halfExtents.z : -a.halfExtents.z);
                            w.transformPoint(v, v);
                            corners.push(v);
                        }
                    }
                }
                for (const v of corners) { mn[0] = Math.min(mn[0], v.x); mn[1] = Math.min(mn[1], v.y); mn[2] = Math.min(mn[2], v.z); mx[0] = Math.max(mx[0], v.x); mx[1] = Math.max(mx[1], v.y); mx[2] = Math.max(mx[2], v.z); }
                return corners.length ? { mn, mx, sx: mx[0] - mn[0], sy: mx[1] - mn[1], sz: mx[2] - mn[2] } : null;
            })();
            if (box) {
                const longest = Math.max(box.sx, box.sy, box.sz) || 1;
                k = 5.6 / longest;
                lift = -box.mn[2] * k;
                window.__dustTankFit = { scale: +k.toFixed(4), raw: [Math.round(box.sx), Math.round(box.sy), Math.round(box.sz)], drawn: [Math.round(box.sx * k), Math.round(box.sz * k), Math.round(box.sy * k)], lift: +lift.toFixed(2) };
                plog('tank-model', window.__dustTankFit);
            }
            inst.setLocalEulerAngles(-90, 0, 0);
            inst.setLocalScale(k, k, k);
        } catch (e) { plog('tank-fit-fail', { why: String((e && e.message) || e) }); }
        inst.setLocalPosition(0, lift, 0);
        // TWO LIVERIES HE CAN TELL APART AT A GLANCE
        const tint = (t.team === 'EGY') ? [0.66, 0.55, 0.30] : [0.62, 0.75, 0.86];
        t._mats = [];
        try {
            for (const rc of inst.findComponents('render')) {
                for (const mi of rc.meshInstances) {
                    const m = (mi.material && mi.material.clone) ? mi.material.clone() : mi.material;
                    if (!m) continue;
                    try { m.diffuse = new Color(tint[0], tint[1], tint[2]); if (m.update) m.update(); } catch (e) { }
                    mi.material = m;
                    // A STALE AABB CULLS AT EVERY ANGLE, which looks exactly like a model that does
                    // not draw. At this size the cost of never culling is nothing.
                    try { mi.cull = false; } catch (e) { }
                    t._mats.push(m);
                }
            }
        } catch (e) { }
        t.entity.addChild(inst);
        t.model = inst;
        // HOW MANY MESH INSTANCES THE TANK ACTUALLY HAS. A bare-page test on this exact glb gives
        // 9 instances from instantiateRenderEntity (2 turret + 4 hull + 1 gun + 2 tracks) and 0 from
        // instantiateModelEntity, so this number is the honest check on the dressed tank.
        try {
            let n = 0;
            const walk = (e) => { const r = e.render; if (r && r.meshInstances) n += r.meshInstances.length; e.children.forEach(walk); };
            walk(inst);
            t._meshCount = n;
        } catch (e) { t._meshCount = -1; }
        // THE MESHES HAD NO LAYER, SO NOTHING DREW THEM. Measured on this exact glb in a bare page: nine
        // mesh instances, visible:true, cull:true, and mi.layer NULL on all nine - and a mesh instance
        // with no layer is never submitted, which is why moving a tank 300 m changed no pixel. The World
        // layer is assigned here and the render component is bounced so it re-registers.
        try {
            // ?layers=0 IS THE A/B. If a frame goes dark with the layer fix in and bright with it out,
            // the fix is the cause and it gets done differently; if both look the same, the layer work
            // is innocent and the darkness came from somewhere else.
            const world = /[?&]layers=0/.test(location.search) ? null : (this.app.scene.layers.getLayerByName('World') || this.app.scene.layers.getLayerById(LAYERID_WORLD));
            let fixed = 0;
            if (!world) { t._layerFixed = 0; }
            if (world) inst.forEach((e) => {
                const r = e.render;
                if (!r || !r.meshInstances || !r.meshInstances.length) return;
                try { r.layers = [world]; } catch (err) { }
                try { r.enabled = false; r.enabled = true; } catch (err) { }
                for (const mi of r.meshInstances) { if (!mi.layer) { mi.layer = world; fixed++; } }
            });
            t._layerFixed = fixed;
        } catch (e) { t._layerFixed = -1; }
        // ?tanksolid=1 - A BRAND NEW MATERIAL ON EVERY INSTANCE, NOTHING CLONED, NOTHING TINTED. The model
        // is in the right place at the right size, on the World layer, visible, opacity 1 - and paints
        // nothing. This removes the whole material path from the question: if a green tank appears, the
        // fault is in the material code; if it does not, the fault is structural and the ancestor chain
        // recorded in __dustTankHere.chain is where it hides.
        try {
            if (/[?&]tanksolid=1/.test(location.search)) {
                const sm = new StandardMaterial();
                sm.diffuse = new Color(0.1, 1, 0.2);
                sm.emissive = new Color(0.1, 1, 0.2);
                sm.useLighting = false;
                sm.useSkybox = false;
                sm.cull = CULLFACE_NONE;
                sm.blendType = BLEND_NORMAL;
                sm.depthWrite = true;
                sm.depthTest = true;
                sm.opacity = 1;
                sm.update();
                let solid = 0;
                for (const rc of inst.findComponents('render')) {
                    for (const mi of rc.meshInstances || []) { mi.material = sm; mi.cull = false; solid++; }
                }
                window.__dustTankSolid = { mats: solid, material: sm.name || 'new' };
            }
        } catch (e) { window.__dustTankSolid = { err: String((e && e.message) || e) }; }
        // ?redtank=1 IS THE DECISIVE TEST: every instance of the model gets a bright UNLIT red material with
        // culling off. If a red tank appears, geometry, skin and transform are fine and the fault is the
        // material or its texture; if nothing appears, the fault is geometric and the diagnostics below say
        // which part of it. The per-instance numbers are recorded either way.
        try {
            const red = /[?&]redtank=1/.test(location.search);
            let rm = null;
            if (red) {
                rm = new StandardMaterial();
                rm.diffuse = new Color(1, 0.05, 0.05);
                rm.emissive = new Color(1, 0.05, 0.05);
                rm.useLighting = false;
                rm.useSkybox = false;
                rm.cull = CULLFACE_NONE;
                rm.opacity = 1;
                rm.blendType = 0;
                rm.depthWrite = true;
                rm.update();
            }
            const rows = [];
            inst.forEach((e) => {
                const r = e.render;
                if (!r || !r.meshInstances) return;
                for (const mi of r.meshInstances) {
                    const p = mi.node ? mi.node.getPosition() : null;
                    const sc = mi.node ? mi.node.getWorldTransform().getScale() : null;
                    const m0 = mi.material;
                    rows.push({
                        n: e.name, mesh: mi.mesh && mi.mesh.name,
                        p: p ? [+p.x.toFixed(1), +p.y.toFixed(1), +p.z.toFixed(1)] : null,
                        skin: mi.skinInstance ? (mi.skinInstance.bones ? mi.skinInstance.bones.length : 0) : null,
                        s: sc ? [+sc.x.toFixed(3), +sc.y.toFixed(3), +sc.z.toFixed(3)] : null,
                        mat: m0 ? m0.name : null,
                        op: m0 ? m0.opacity : null, blend: m0 ? m0.blendType : null,
                        map: m0 ? !!(m0.diffuseMap && (m0.diffuseMap._levels ? m0.diffuseMap._levels.length : true)) : null
                    });
                    if (rm) { mi.material = rm; mi.cull = false; }
                }
            });
            // READ THE MATERIAL BACK OFF THE INSTANCE, after assigning it. The first version recorded the
            // material it had just read BEFORE replacing it, so the probe reported the original names and
            // the flag looked like a no-op when it may well have worked. The readback is the evidence.
            if (rm) {
                let idx = 0;
                inst.forEach((e) => {
                    const r = e.render;
                    if (!r || !r.meshInstances) return;
                    for (const mi of r.meshInstances) {
                        const row = rows[idx++];
                        if (!row) continue;
                        const m = mi.material;
                        row.mat = m ? m.name : null;
                        row.alpha = m ? m.alphaMode : null;
                        row.rgb = m && m.diffuse ? [+m.diffuse.r.toFixed(2), +m.diffuse.g.toFixed(2), +m.diffuse.b.toFixed(2)] : null;
                    }
                });
            }
            t._inst = rows;
            t._red = red;
            // THE COMPOSITE IN METRES: whole-tank bounds after the fit, so the next frame has a number.
            try {
                let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
                inst.forEach((e) => {
                    const r = e.render;
                    if (!r || !r.meshInstances) return;
                    for (const mi of r.meshInstances) {
                        const a = mi.aabb;
                        if (!a || !mi.node) continue;
                        const m = mi.node.getWorldTransform();
                        for (let i = 0; i < 8; i++) {
                            const cx = a.center.x + ((i & 1) ? a.halfExtents.x : -a.halfExtents.x);
                            const cy = a.center.y + ((i & 2) ? a.halfExtents.y : -a.halfExtents.y);
                            const cz = a.center.z + ((i & 4) ? a.halfExtents.z : -a.halfExtents.z);
                            const wx = m.data[0] * cx + m.data[4] * cy + m.data[8] * cz + m.data[12];
                            const wy = m.data[1] * cx + m.data[5] * cy + m.data[9] * cz + m.data[13];
                            const wz = m.data[2] * cx + m.data[6] * cy + m.data[10] * cz + m.data[14];
                            if (wx < lo[0]) lo[0] = wx; if (wx > hi[0]) hi[0] = wx;
                            if (wy < lo[1]) lo[1] = wy; if (wy > hi[1]) hi[1] = wy;
                            if (wz < lo[2]) lo[2] = wz; if (wz > hi[2]) hi[2] = wz;
                        }
                    }
                });
                t._bbox = [0, 1, 2].map((i) => +(hi[i] - lo[i]).toFixed(2));
            } catch (e) { t._bbox = null; }
            // WHERE THE HULL IS, against where the model's own nodes ended up: if those two numbers are far
            // apart the model is being drawn somewhere else, which looks exactly like an invisible tank.
            try { const hp = t.entity.getPosition(); t._hullPos = [+hp.x.toFixed(1), +hp.y.toFixed(1), +hp.z.toFixed(1)]; } catch (e) { t._hullPos = null; }
        } catch (e) { t._inst = null; }
        // THE MODEL IS 14 m LONG, about twice a real tank. Fit it from its OWN measured bounds rather
        // than a guessed constant: one uniform scale on the model root.
        try {
            let lo = null, hi = null;
            const walkB = (e) => { const r = e.render; if (r && r.meshInstances) for (const mi of r.meshInstances) { const a = mi.aabb; if (!a) continue;
                if (!lo) { lo = a.center.clone().sub(a.halfExtents); hi = a.center.clone().add(a.halfExtents); }
                else { lo.x = Math.min(lo.x, a.center.x - a.halfExtents.x); lo.y = Math.min(lo.y, a.center.y - a.halfExtents.y); lo.z = Math.min(lo.z, a.center.z - a.halfExtents.z);
                       hi.x = Math.max(hi.x, a.center.x + a.halfExtents.x); hi.y = Math.max(hi.y, a.center.y + a.halfExtents.y); hi.z = Math.max(hi.z, a.center.z + a.halfExtents.z); } } e.children.forEach(walkB); };
            walkB(inst);
            // THE DRAWN SIZE, the same way the body is measured: aabb corners through the node's world
            // transform. A 6.6 m tank at 13 m is a tank; a 66 m one puts the camera inside its hull, which
            // is what a frame of dark interior surfaces with bright edges looks like.
            try {
                // ALL THREE AXES, not just height. The tank is fitted on its LONGEST axis (7 m), because
                // fitting the height to 3.2 m made a toy: a real MBT is about 7 m long, 2.4 m tall and
                // 3.5 m wide, so the length is the dimension that decides the scale.
                const wlo = [1e9, 1e9, 1e9], whi = [-1e9, -1e9, -1e9];
                inst.forEach((e) => {
                    const r = e.render;
                    if (!r || !r.meshInstances) return;
                    for (const mi of r.meshInstances) {
                        const a = mi.aabb;
                        if (!a || !mi.node) continue;
                        const m = mi.node.getWorldTransform();
                        for (let i = 0; i < 8; i++) {
                            const cx = a.center.x + ((i & 1) ? a.halfExtents.x : -a.halfExtents.x);
                            const cy = a.center.y + ((i & 2) ? a.halfExtents.y : -a.halfExtents.y);
                            const cz = a.center.z + ((i & 4) ? a.halfExtents.z : -a.halfExtents.z);
                            const wx = m.data[0] * cx + m.data[4] * cy + m.data[8] * cz + m.data[12];
                            const wy = m.data[1] * cx + m.data[5] * cy + m.data[9] * cz + m.data[13];
                            const wz = m.data[2] * cx + m.data[6] * cy + m.data[10] * cz + m.data[14];
                            if (wx < wlo[0]) wlo[0] = wx; if (wx > whi[0]) whi[0] = wx;
                            if (wy < wlo[1]) wlo[1] = wy; if (wy > whi[1]) whi[1] = wy;
                            if (wz < wlo[2]) wlo[2] = wz; if (wz > whi[2]) whi[2] = wz;
                        }
                    }
                });
                const dx = whi[0] - wlo[0], dy = whi[1] - wlo[1], dz = whi[2] - wlo[2];
                t._drawnH = +dy.toFixed(2);
                t._drawnL = +Math.max(dx, dz).toFixed(2);
                // THE TANK WAS 27 TO 387 METRES ACROSS, so a match spawned the camera INSIDE a hull: dark
                // interior surfaces, bright edges, black sky - which is what "the world went dark" was.
                const longest = Math.max(dx, dz);
                // ONE SCALE FOR EVERY TANK. Measuring each tank in world space gave different heights for
                // the same model (1.3 m and 6.85 m on two hulls) because the world extent depends on where
                // and how the hull was placed. The first tank's measurement is taken once and reused, so
                // all four are the same size.
                if (!this._tankScale && isFinite(longest) && longest > 0.5) this._tankScale = 6.6 / longest;
                // NO SCALING IN THIS BUILD. v595 scaled this node (named RootNode) and the whole world
                // emptied, so the fit is off until the node it should scale is proven to be the tank's own
                // parent. The composite bbox is still measured and reported; nothing is applied.
                t._tankFit = null;
                t._bbox = [0, 1, 2].map((i) => +[dx, dy, dz][i].toFixed(2));
                // A ZERO-RADIUS BOUNDING SPHERE IS CULLED EVERY FRAME: that is "visible, enabled, red,
                // culling off, draws nothing". Refresh it on every instance after the model is in.
                // THE MESH INSTANCES DO NOT EXIST YET WHEN THE MODEL IS ADDED. Measured on this build: the
                // refresh pass ran and reported 0 - four tanks, zero mesh instances touched - because the
                // render components populate their instances a frame or two after the entity is in the
                // graph. That also means the layer pass above ran on nothing, which is why a tank with
                // nine instances, a World layer and no culling still drew no pixels.
                // So the pass repeats, and the count is the largest it has ever been.
                const fixInstances = () => {
                    let n = 0;
                    const world = /[?&]layers=0/.test(location.search) ? null : (this.app.scene.layers.getLayerByName('World') || this.app.scene.layers.getLayerById(LAYERID_WORLD));
                    inst.forEach((e) => {
                        const r = e.render;
                        if (!r || !r.meshInstances || !r.meshInstances.length) return;
                        if (world) { try { r.layers = [world]; } catch (err) { } }
                        for (const mi of r.meshInstances) {
                            if (world && !mi.layer) { mi.layer = world; }
                            try { mi.refreshBoundingInfo(); } catch (err) { }
                            // THE BOUNDS ARE DEGENERATE, so frustum culling throws the tank away every frame.
                            // Measured on this build: after refreshBoundingInfo the mesh radii are still 0 on
                            // the gun and both turrets and 0.1 on the hull and tracks - a bounding sphere that
                            // small is behind the camera wherever the camera is. Culling is off for these nine
                            // instances; nine extra submissions is nothing, and it is the difference between a
                            // tank that draws and one that is "visible, enabled, red and never submitted".
                            try { mi.cull = false; } catch (err) { }
                            n++;
                        }
                    });
                    if (n > (t._refreshed || 0)) t._refreshed = n;
                    t._meshCount = n;
                    return n;
                };
                fixInstances();
                setTimeout(fixInstances, 300);
                setTimeout(fixInstances, 1500);
                try { this.app.root.syncHierarchy(); } catch (e) { }
                // DRAW-TIME STATE, three seconds in: where each instance really is, whether it is visible and
                // enabled, and the radius of its bounding sphere AFTER the refresh.
                setTimeout(() => {
                    try {
                        const rows2 = [];
                        inst.forEach((e) => {
                            const r = e.render;
                            if (!r || !r.meshInstances) return;
                            for (const mi of r.meshInstances) {
                                const p2 = mi.node ? mi.node.getPosition() : null;
                                rows2.push({ n: e.name, p: p2 ? [+p2.x.toFixed(1), +p2.y.toFixed(1), +p2.z.toFixed(1)] : null,
                                    vis: mi.visible, en: e.enabled, ren: r.enabled,
                                    r: mi.mesh && mi.mesh.aabb ? +mi.mesh.aabb.halfExtents.length().toFixed(1) : null });
                            }
                        });
                        t._draw = rows2;
                    } catch (e) { t._draw = null; }
                }, 3000);
            } catch (e) { t._drawnH = null; t._drawnL = null; }
            if (lo && hi) {
                // MEASURED, NOT FITTED. A container mesh's aabb is in mesh space and the model's own nodes
                // carry a scale on top of it (this glb: about 16x), so fitting to the aabb gave a 17x
                // scale-up on a model that was already the right size. The number is reported, not applied.
                t._fitScale = +Math.max(hi.x - lo.x, hi.z - lo.z).toFixed(2);
            }
        } catch (e) { t._fitScale = null; }
        try { const tur = inst.findByName('Tank_Turret'); if (tur) { t.turret = tur; } } catch (e) { }
        try { const gun = inst.findByName('Tank_Gun'); if (gun) { t.barrel = gun; } } catch (e) { }
        // the placeholder stays for one frame, so a model that fails to draw cannot leave him with
        // a turret and a barrel and no hull
        // THE PLACEHOLDER BOXES GO THE INSTANT THE MODEL IS IN, not only on a timer. A timer that
        // does not fire leaves a green turret and barrel floating over a hull that is not drawn -
        // the half-off state, which is worse than either end of it.
        // THE BOXES STAY UNTIL THE MODEL IS PROVEN TO DRAW. Turning them off in v574 left WAR mode with
        // no visible tank at all when the model turned out not to render, and a green box tank is
        // playable where an invisible one is not. ?boxes=0 drops them once a frame has confirmed the model.
        const boxesWanted = !/[?&]boxes=0/.test(location.search);
        const dropPlaceholders = () => {
            if (boxesWanted) return;
            try { if (t.hullMesh) t.hullMesh.enabled = false; } catch (e) { }
            try { if (t._turretBox) t._turretBox.enabled = false; } catch (e) { }
            try { if (t._barrelBox) t._barrelBox.enabled = false; } catch (e) { }
        };
        dropPlaceholders();
        setTimeout(() => {
            dropPlaceholders();
        }, 250);
        // the turret must turn on its own centre, not around the hull's origin
        try { if (t.turret && t.turret.getPosition) { const p = t.turret.getLocalPosition(); t._turretBase = p.clone(); } } catch (e) { }
    }

    spawnTanks() {
        // DID THE TANK SPAWN PATH RUN AT ALL? The audit loaded ?tankhere=1, saw a live WAR match, and
        // got neither tank nor marker. This number answers "never reached" before anything else does.
        window.__dustTankSpawn = { at: Date.now(), mode: this.mode || null, had: (this._tanks || []).length };
        if (this._tanks && this._tanks.length) return this._tanks;
        const p = this.player ? this.player.getPosition() : { x: 0, z: 0 };
        const put = (ang, dist, team) => {
            const x = p.x + Math.cos(ang) * dist, z = p.z + Math.sin(ang) * dist;
            const t = this.buildTank(x, z, team);
            return t;
        };
        put(0.6, 14, 'EGY'); put(-0.6, 14, 'EGY');
        put(2.4, 22, 'ARG'); put(-2.4, 22, 'ARG');
        // ?tankart=1 MUST PUT A TANK IN THE MIDDLE OF THE SCREEN. It used to start an ordinary WAR
        // match with the player looking away from every tank, which is why the art was never seen:
        // the model was fine and the camera was pointed at empty ground.
        if (/[?&]tankart=1|[?&]redtank=1/.test(location.search)) { try { this._faceTank(); } catch (e) { } }
        // ?tankhere=1 PUTS THE TANK IN FRONT OF HIM AND A MARKER BESIDE IT. Every previous attempt to
        // photograph the tank guessed at a camera position and got it wrong, so this one asks no
        // questions: tank[0] is moved to 6 m in front of the PLAYER, and a 1 m unlit magenta quad is
        // laid on the ground 2.5 m to its right - beside the hull, not under it, so the tank cannot
        // hide the marker. If the marker shows and the tank does not, the placement is right and the
        // mesh or material is the fault; if neither shows, the placement is the fault.
        if (/[?&]tankhere=1/.test(location.search)) { try { this._tankHere(); } catch (e) { plog('tank-here-fail', { why: String((e && e.message) || e) }); } }
        return this._tanks;
    }

    _tankHere() {
        // IT MUST NOT BE POSSIBLE FOR THIS TO FAIL QUIETLY. A throw inside a try left `_dressed` set and
        // the tank dead for a dozen builds; the audit loaded the flag and got neither the tank nor the
        // marker and no way to say which step was reached. So: stage is written FIRST, before anything
        // else can throw, it is updated at every step, and a throw records itself as 'threw'.
        window.__dustTankHere = { stage: 'enter' };
        try {
            const H = window.__dustTankHere;
            H.tanks = (this._tanks || []).length;
            H.mode = this.mode || null;
            H.hasPlayer = !!this.player;
            H.tanksSpawned = !!this._tanksSpawned;
            const t = (this._tanks || [])[0];
            if (!t || !t.entity || !this.player) { H.stage = 'no-tank-or-player'; return false; }
            H.dressed = !!t._dressed;
            H.model = !!t.model;
            H.fit = window.__dustTankFit || null;
            H.stage = 'tanks-found';
            const p = this.player.getPosition();
            const f = (this.wp && this.wp.entity && this.wp.entity.forward) || { x: 0, y: 0, z: -1 };
            const len = Math.hypot(f.x, f.z) || 1;
            const fx = f.x / len, fz = f.z / len;
            const x = p.x + fx * 6, z = p.z + fz * 6;
            let y = p.y;
            try { y = this.groundHeightAt(x, z, p.y + 2); } catch (e) { H.groundErr = String((e && e.message) || e); }
            H.playerAt = [+p.x.toFixed(1), +p.y.toFixed(1), +p.z.toFixed(1)];
            H.tankAt = [+x.toFixed(1), +y.toFixed(1), +z.toFixed(1)];
            H.fwd = [+fx.toFixed(2), +fz.toFixed(2)];
            try { t.entity.setPosition(x, y + 0.1, z); } catch (e) { H.setPosErr = String((e && e.message) || e); }
            try { t.entity.setEulerAngles(0, Math.atan2(-fx, -fz) * 180 / Math.PI, 0); } catch (e) { }
            try { const q = t.entity.getPosition(); H.tankNowAt = [+q.x.toFixed(1), +q.y.toFixed(1), +q.z.toFixed(1)]; } catch (e) { }
            H.stage = 'placed';
            // the marker: 1 m, unlit, magenta, 2.5 m to the tank's right on the ground
            let quad = this._tankHereQuad;
            if (!quad) {
                const m = new StandardMaterial();
                m.diffuse = new Color(1, 0.05, 0.85);
                m.emissive = new Color(1, 0.05, 0.85);
                m.useLighting = false;
                m.useSkybox = false;
                m.cull = CULLFACE_NONE;
                m.opacity = 1;
                m.blendType = 0;
                m.depthWrite = true;
                m.update();
                quad = new Entity('tankhere-marker');
                quad.addComponent('render', { type: 'plane', material: m, castShadows: false, receiveShadows: false });
                this.app.root.addChild(quad);
                this._tankHereQuad = quad;
            }
            // THE MARKER GOES AT HIS FEET, NOT BESIDE THE TANK. Beside the tank it is 6 m away and can be
            // hidden by whatever hides the tank - which is exactly the ambiguity that cost us this round:
            // marker:true, markerAt correct, and no magenta square in the frame. At 2 m ahead and 1 m to
            // the right it is on ground he can see, so "the marker paints" becomes a fact about the
            // renderer rather than a fact about what is standing in front of it.
            const mx = p.x + fx * 2 - fz * 1, mz = p.z + fz * 2 + fx * 1;
            let my = y;
            try { my = this.groundHeightAt(mx, mz, p.y + 2); } catch (e) { }
            quad.setPosition(mx, my + 0.06, mz);
            try {
                const w = this.app.scene.layers.getLayerByName('World');
                if (w) { quad.render.layers = [w]; quad.render.meshInstances.forEach((mi) => { if (!mi.layer) mi.layer = w; }); }
            } catch (e) { H.layerErr = String((e && e.message) || e); }
            // the marker's own state, read back AFTER the write: a marker that exists but has no mesh
            // instance, or a null layer, is never submitted and would look exactly like "never placed".
            // IS IT IN FRONT OF THE CAMERA? This one number decides the fork: a dot near 1 means the
            // placement is right and the tank and the marker failing to paint is a rendering fault; a
            // dot near 0 or negative means the placement is the fault and nothing else needs looking at.
            try {
                const cp = this.camera ? this.camera.getPosition() : null;
                const cf = this.camera ? this.camera.forward : null;
                if (cp && cf) {
                    const dx = x - cp.x, dz = z - cp.z;
                    const dl = Math.hypot(dx, dz) || 1;
                    H.camAt = [+cp.x.toFixed(1), +cp.y.toFixed(1), +cp.z.toFixed(1)];
                    H.camFwd = [+cf.x.toFixed(2), +cf.z.toFixed(2)];
                    H.camDot = +(((dx / dl) * cf.x + (dz / dl) * cf.z)).toFixed(2);
                    H.camDist = +dl.toFixed(1);
                }
            } catch (e) { H.camErr = String((e && e.message) || e); }
            H.markerAt = [+mx.toFixed(1), +my.toFixed(1), +mz.toFixed(1)];
            H.markerEnabled = !!quad.enabled;
            H.markerParent = quad.parent ? (quad.parent.name || 'unnamed') : null;
            H.markerMeshes = (quad.render && quad.render.meshInstances) ? quad.render.meshInstances.length : -1;
            H.markerLayers = (quad.render && quad.render.meshInstances) ? quad.render.meshInstances.map((mi) => (mi.layer ? (mi.layer.name || mi.layer.id) : 'NULL')) : [];
            H.stage = 'marker';
            // SELF-HEAL THE DRESS STEP. buildTank dresses a tank and the glb's load callback dresses
            // every tank that exists at that moment; if the callback ran before this tank was in the
            // list, nothing ever dresses it again and the tank stays a placed, empty entity for ever.
            // Rather than depend on that ordering, retry here until it takes, and record the tries.
            if (!t._dressed) {
                H.dressRetry = 0;
                const iv = setInterval(() => {
                    const D = window.__dustTankHere;
                    if (!D) { clearInterval(iv); return; }
                    D.dressRetry = (D.dressRetry || 0) + 1;
                    try {
                        if (!this._tankAsset) this.loadTankModel();
                        this._dressTank(t);
                    } catch (e) { D.dressErr = String((e && e.message) || e); }
                    D.dressed = !!t._dressed;
                    D.model = !!t.model;
                    D.fit = window.__dustTankFit || null;
                    // WHERE THE MODEL ACTUALLY IS, IN WORLD SPACE, and what its meshes say about
                    // themselves. `model:true` with nothing on screen is the same lie as `dressed:true`
                    // was; this is the number that separates "it is there and does not paint" from
                    // "it is not there at all".
                    if (t.model) {
                        try {
                            const b = this._graphBounds(t.model);
                            D.world = {
                                min: [+b.min.x.toFixed(1), +b.min.y.toFixed(1), +b.min.z.toFixed(1)],
                                max: [+b.max.x.toFixed(1), +b.max.y.toFixed(1), +b.max.z.toFixed(1)]
                            };
                            const rc = t.model.findComponents('render')[0];
                            const mi = rc && rc.meshInstances && rc.meshInstances[0];
                            // THE ANCESTOR CHAIN. A mesh instance that is visible on the World layer but hangs
                            // under a disabled entity, or off a render component with zero instances, reports
                            // every flag healthy and draws nothing. This walks the parents to app.root.
                            try {
                                const chain = [];
                                let e2 = t.entity;
                                while (e2) {
                                    const r2 = e2.render;
                                    chain.push({
                                        name: e2.name || '(unnamed)',
                                        en: !!e2.enabled,
                                        mi: r2 ? (r2.meshInstances ? r2.meshInstances.length : -1) : null
                                    });
                                    e2 = e2.parent;
                                }
                                D.chain = chain;
                                D.hullMi = t.entity.render && t.entity.render.meshInstances ? t.entity.render.meshInstances.length : null;
                            } catch (e) { D.chainErr = String((e && e.message) || e); }
                            if (mi) {
                                const m = mi.material;
                                D.mesh = {
                                    n: rc.meshInstances.length,
                                    vis: !!mi.visible,
                                    layer: mi.layer ? (mi.layer.name || mi.layer.id) : 'NULL',
                                    mat: m ? m.name : null,
                                    op: m ? m.opacity : null,
                                    blend: m ? m.blendType : null,
                                    map: !!(m && m.diffuseMap),
                                    aabb: mi.aabb ? { c: [+mi.aabb.center.x.toFixed(1), +mi.aabb.center.y.toFixed(1), +mi.aabb.center.z.toFixed(1)],
                                                     h: [+mi.aabb.halfExtents.x.toFixed(1), +mi.aabb.halfExtents.y.toFixed(1), +mi.aabb.halfExtents.z.toFixed(1)] } : null
                                };
                            }
                        } catch (e) { D.probeErr = String((e && e.message) || e); }
                    }
                    D.dressWhy = (window.__dustDress || {}).last || null;
                    if (t._dressed || D.dressRetry > 20) clearInterval(iv);
                }, 500);
            }
            H.stage = 'done';
            plog('tank-here', H);
            return true;
        } catch (e) {
            const prev = window.__dustTankHere || {};
            prev.stage = 'threw';
            prev.error = String((e && e.stack) || e);
            window.__dustTankHere = prev;
            return false;
        }
    }

    // the player gets in and out with F; while he is in, the hull follows him and the turret
    // follows his view, so driving and aiming feel like the rest of the game
    toggleTank() {
        if (!this._tanks || !this._tanks.length) return false;
        if (this._tankMounted) { this._tankMounted = null; return true; }
        const p = this.player ? this.player.getPosition() : null;
        if (!p) return false;
        let best = null, bd = 6;
        for (const t of this._tanks) {
            if (t.dead) continue;
            const q = t.entity.getPosition();
            const d = Math.hypot(q.x - p.x, q.z - p.z);
            if (d < bd) { bd = d; best = t; }
        }
        if (!best) return false;
        this._tankMounted = best;
        return true;
    }

    // IS THERE ONE WITHIN REACH? The touch control must appear when he can get in and disappear
    // when he cannot, or it is a button that does nothing wherever he happens to be.
    canMountTank() {
        if (this._tankMounted) return true;
        if (!this._tanks || !this._tanks.length || !this.player) return false;
        const p = this.player.getPosition();
        for (const t of this._tanks) {
            if (t.dead) continue;
            const q = t.entity.getPosition();
            if (Math.hypot(q.x - p.x, q.z - p.z) < 6) return true;
        }
        return false;
    }

    _shellMat() {
        if (!this._shellM) {
            this._shellM = new StandardMaterial();
            this._shellM.emissive = new Color(1.0, 0.72, 0.28);
            this._shellM.diffuse = new Color(0.45, 0.3, 0.1);
            this._shellM.useFog = false;
            this._shellM.update();
        }
        return this._shellM;
    }

    // THE MAIN GUN. While he is mounted, FIRE fires this instead of his rifle: a shell that
    // travels, hits the other tank's hull or the ground, and does real damage to a 320 hp target.
    fireTankShell() {
        const t = this._tankMounted;
        if (!t || t.dead) return false;
        if (this._shellCd && performance.now() < this._shellCd) return false;
        this._shellCd = performance.now() + 1600;
        const cam = this.wp && this.wp.entity;
        if (!cam) return false;
        const f = cam.forward.clone();
        const o = cam.getPosition().clone();
        const start = new Vec3(o.x + f.x * 1.4, o.y + f.y * 1.4 - 0.05, o.z + f.z * 1.4);
        const ent = new Entity('Shell');
        ent.addComponent('render', { type: 'sphere', material: this._shellMat(), castShadows: false });
        ent.setLocalScale(0.22, 0.22, 0.22);
        ent.setPosition(start.x, start.y, start.z);
        this.world.addChild(ent);
        this._shells = this._shells || [];
        this._shells.push({ ent, pos: start.clone(), vel: new Vec3(f.x * 95, f.y * 95 + 1.5, f.z * 95), t: 0, life: 4 });
        try { if (this.wp && this.wp._puff) this.wp._puff('spark', start, { pool: 20, from: 0.12, to: 0.75, alpha: 0.9, life: 0.3, rise: 1.2 }); } catch (e) { }
        try { if (this.sfx && this.sfx.play) this.sfx.play('shot'); } catch (e) { }
        return true;
    }

    updateShells(dt) {
        if (!this._shells || !this._shells.length) return;
        const keep = [];
        for (const s of this._shells) {
            s.t += dt;
            s.vel.y -= 9.8 * dt * 0.5;
            const step = new Vec3(s.vel.x * dt, s.vel.y * dt, s.vel.z * dt);
            const next = new Vec3(s.pos.x + step.x, s.pos.y + step.y, s.pos.z + step.z);
            let hit = null;
            for (const t of this._tanks || []) {
                if (t.dead || t === this._tankMounted) continue;
                const b = t.box;
                if (next.x > b.min.x - 0.2 && next.x < b.max.x + 0.2 && next.y > b.min.y - 0.2 &&
                    next.y < b.max.y + 0.2 && next.z > b.min.z - 0.2 && next.z < b.max.z + 0.2) { hit = t; break; }
            }
            let boom = false;
            if (hit) {
                this._shellHits = (this._shellHits || 0) + 1;
                hit.hp -= 120;
                hit.flash = 0.15;
                if (hit.hp <= 0 && hit.onDeath) { try { hit.onDeath(); } catch (e) { } }
                boom = true;
            } else {
                let gy = -1e9;
                try { gy = this.groundHeightAt(next.x, next.z, next.y); } catch (e) { }
                if (next.y <= gy + 0.06) boom = true;
                else if (this.voxel && this.voxel.raycast) {
                    const d = Math.hypot(step.x, step.y, step.z);
                    if (d > 0.001) {
                        try {
                            const dir = new Vec3(step.x / d, step.y / d, step.z / d);
                            if (this.voxel.raycast(s.pos, dir, d) >= 0) boom = true;
                        } catch (e) { }
                    }
                }
            }
            s.pos = next;
            try { s.ent.setPosition(next.x, next.y, next.z); } catch (e) { }
            if (boom || s.t > s.life) {
                try { s.ent.destroy(); } catch (e) { }
                try { if (this.wp && this.wp._puff) this.wp._puff('spark', next, { pool: 24, from: 0.12, to: 0.9, alpha: 0.95, life: 0.45, rise: 1.8 }); } catch (e) { }
                if (boom) { try { this._shellSplash(next, 3.4, 70); } catch (e) { } }
            } else keep.push(s);
        }
        this._shells = keep;
    }

    // splash, the same shape as the grenade's: distance falloff and line of sight
    _shellSplash(p, R, MAX) {
        const los = (tx, ty, tz) => {
            if (!this.voxel || !this.voxel.raycast) return true;
            const dx = tx - p.x, dy = ty - p.y, dz = tz - p.z;
            const d = Math.hypot(dx, dy, dz);
            if (d < 0.4) return true;
            try { return this.voxel.raycast(p, new Vec3(dx / d, dy / d, dz / d), d - 0.25) < 0; } catch (e) { return true; }
        };
        for (const t of (this.wp && this.wp.targets) || []) {
            if (t.dead || !t.box) continue;
            const cx = (t.box.min.x + t.box.max.x) / 2, cy = (t.box.min.y + t.box.max.y) / 2, cz = (t.box.min.z + t.box.max.z) / 2;
            const d = Math.hypot(cx - p.x, cy - p.y, cz - p.z);
            if (d > R || !los(cx, cy, cz)) continue;
            t.hp -= MAX * (1 - d / R);
            t.flash = 0.12;
            if (t.hp <= 0 && t.onDeath) { try { t.onDeath(); } catch (e) { } }
        }
        const pp = this.player && this.player.getPosition();
        if (pp) {
            const d = Math.hypot(pp.x - p.x, pp.y + 0.9 - p.y, pp.z - p.z);
            if (d < R && this.health > 0 && los(pp.x, pp.y + 0.9, pp.z)) this.takeDamage(MAX * (1 - d / R), null);
        }
    }

    updateTanks(dt) {
        if (!this._tanks) return;
        const cam = this.wp && this.wp.entity;
        for (const t of this._tanks) {
            const q = t.entity.getPosition();
            // the hit box follows the hull: a tank must be shootable where it looks
            t.box.min.set(q.x - 1.9, q.y - 0.9, q.z - 3.0);
            t.box.max.set(q.x + 1.9, q.y + 1.5, q.z + 3.0);
            if (t.dead) continue;
            if (t === this._tankMounted && this.player) {
                // driven: the hull takes the driver's ground position and heading
                const p = this.player.getPosition();
                const yaw = this.mv ? this.mv.yaw : 0;
                t.entity.setPosition(p.x, p.y - 0.35, p.z);
                t.entity.setEulerAngles(0, yaw * 180 / Math.PI, 0);
            }
            if (cam && t.turret) {
                const cp = cam.getPosition();
                const yaw = Math.atan2(cp.x - q.x, cp.z - q.z) * 180 / Math.PI;
                try { t.turret.setLocalEulerAngles(0, yaw - t.entity.getEulerAngles().y, 0); } catch (e) { }
            }
        }
    }

    // ------------------------------------------------------------- audit hooks
    // ONE LINE EACH, ON PURPOSE. Everything below turns a check that needed a photograph into a
    // call that returns a number: kill the nearest bot and read its respawnAt, drop a frag at his
    // feet, fire a shell without being mounted in a tank.
    dustKillNearest() {
        const bots = (this._bots || []).filter((b) => b && b.target && !b.target.dead);
        if (!bots.length) return { killed: null, respawnAt: 0 };
        const p = (this.player && this.player.getPosition) ? this.player.getPosition() : null;
        let best = null, bd = Infinity;
        for (const b of bots) {
            let q; try { q = b.target.entity.getPosition(); } catch (e) { continue; }
            const d = p ? Math.hypot(q.x - p.x, q.z - p.z) : 0;
            if (d < bd) { bd = d; best = b; }
        }
        if (!best) return { killed: null, respawnAt: 0 };
        try { best.target.hp = 0; } catch (e) { }
        try { if (best.target.onDeath) best.target.onDeath(); } catch (e) { }
        return { killed: best.name || best.target.name || 'bot', dist: +bd.toFixed(1), respawnAt: best.respawnAt || 0, now: performance.now() };
    }

    dustGrenadeAtFeet() {
        const p = (this.player && this.player.getPosition) ? this.player.getPosition() : null;
        if (!p) return { ok: false };
        const ent = new Entity('GrenadeAudit');
        ent.addComponent('render', { type: 'sphere', material: this._nadeMat(), castShadows: false });
        ent.setLocalScale(0.16, 0.16, 0.16);
        ent.setPosition(p.x + 0.35, p.y + 0.9, p.z);
        this.world.addChild(ent);
        this._nades = this._nades || [];
        this._nades.push({ ent, fuse: 1.2, t: 0, vel: new Vec3(0, 0, 0) });
        return { ok: true, fuse: 1.2, at: [+(p.x + 0.35).toFixed(1), +(p.y + 0.9).toFixed(1), +p.z.toFixed(1)], blasts: this._blastCount || 0 };
    }

    dustShell() {
        if (this._tankMounted && !this._tankMounted.dead) return { fired: !!this.fireTankShell(), mounted: true };
        const cam = this.wp && this.wp.entity;
        if (!cam) return { fired: false };
        const f = cam.forward.clone(), o = cam.getPosition().clone();
        const start = new Vec3(o.x + f.x * 1.4, o.y + f.y * 1.4, o.z + f.z * 1.4);
        const ent = new Entity('Shell');
        ent.addComponent('render', { type: 'sphere', material: this._shellMat(), castShadows: false });
        ent.setLocalScale(0.22, 0.22, 0.22);
        ent.setPosition(start.x, start.y, start.z);
        this.world.addChild(ent);
        this._shells = this._shells || [];
        this._shells.push({ ent, pos: start.clone(), vel: new Vec3(f.x * 95, f.y * 95 + 1.5, f.z * 95), t: 0, life: 4 });
        return { fired: true, mounted: false, shells: this._shells.length };
    }

    // ------------------------------------------------------------- grenades
    // One type: a frag with an arc, a 2.5 s fuse, damage that falls off with
    // distance and a blast he can see. Thrown from the JUMP disc on a long press.
    throwGrenade() {
        if (!this.grenadeReady()) return false;
        if ((this.nadeCount || 0) <= 0) return false;
        this.nadeCount--;
        const cam = this.wp && this.wp.entity;
        if (!cam) return false;
        this._nadeCd = performance.now() + 700;
        const f = cam.forward.clone();
        const o = cam.getPosition().clone();
        const ent = new Entity('Grenade');
        ent.addComponent('render', { type: 'sphere', material: this._nadeMat(), castShadows: false });
        ent.setLocalScale(0.16, 0.16, 0.16);
        ent.setPosition(o.x + f.x * 0.6, o.y + f.y * 0.6, o.z + f.z * 0.6);
        this.world.addChild(ent);
        const g = { ent, fuse: 2.5, t: 0, vel: new Vec3(f.x * 19 + (this.mv ? 0 : 0), f.y * 19 + 5.2, f.z * 19) };
        this._nades.push(g);
        return true;
    }

    grenadeReady() {
        return !(this._nadeCd && performance.now() < this._nadeCd);
    }

    _nadeMat() {
        if (!this._nadeM) {
            this._nadeM = new StandardMaterial();
            this._nadeM.diffuse = new Color(0.16, 0.19, 0.14);
            this._nadeM.metalness = 0.5;
            this._nadeM.gloss = 0.4;
            this._nadeM.update();
        }
        return this._nadeM;
    }

    _blastMat() {
        if (!this._blastM) {
            this._blastM = new StandardMaterial();
            this._blastM.emissive = new Color(1.0, 0.55, 0.16);
            this._blastM.diffuse = new Color(0.3, 0.12, 0.02);
            this._blastM.opacity = 0.85;
            this._blastM.blendType = BLEND_NORMAL;
            this._blastM.useFog = false;
            this._blastM.update();
        }
        return this._blastM;
    }

    updateGrenades(dt) {
        if (!this._nades || !this._nades.length) return;
        const ground = (this.groundY != null ? this.groundY : 0) + 0.08;
        for (let i = this._nades.length - 1; i >= 0; i--) {
            const g = this._nades[i];
            g.t += dt;
            g.vel.y -= 18 * dt;
            const p = g.ent.getPosition();
            let nx = p.x + g.vel.x * dt, ny = p.y + g.vel.y * dt, nz = p.z + g.vel.z * dt;
            // the map is solid: stop it on a wall rather than through it
            try {
                if (this.voxel && this.voxel.blocks && this.voxel.blocks(nx, ny, nz, ny - 0.08)) { nx = p.x; nz = p.z; g.vel.x *= -0.35; g.vel.z *= -0.35; }
            } catch (e) { }
            if (ny < ground) { ny = ground; g.vel.y = -g.vel.y * 0.32; g.vel.x *= 0.62; g.vel.z *= 0.62; if (Math.abs(g.vel.y) < 1.2) g.vel.y = 0; }
            g.ent.setPosition(nx, ny, nz);
            if (g.t >= g.fuse) { this._nades.splice(i, 1); this.explode(nx, ny, nz, g.ent); }
        }
    }

    // A FIRE MATERIAL WITH A BROKEN EDGE. A flat-coloured sphere is a disc no matter how many
    // of them you place; the outline only breaks up if the surface has soft, irregular alpha.
    // This paints one: a hot core, a ragged ring of blobs round it, fading to nothing.
    _fireMat() {
        if (this._fireM) return this._fireM;
        const cv = document.createElement('canvas');
        cv.width = cv.height = 256;
        const g = cv.getContext('2d');
        let seed = 991;
        const rr = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
        for (let i = 0; i < 22; i++) {
            const a = rr() * Math.PI * 2;
            const rad = 60 + rr() * 62;
            const cx = 128 + Math.cos(a) * rad * 0.55, cy = 128 + Math.sin(a) * rad * 0.55;
            const r = 26 + rr() * 44;
            const rg = g.createRadialGradient(cx, cy, 0, cx, cy, r);
            rg.addColorStop(0, 'rgba(255,' + Math.round(150 + rr() * 90) + ',' + Math.round(40 + rr() * 60) + ',' + (0.32 + rr() * 0.3) + ')');
            rg.addColorStop(1, 'rgba(255,120,30,0)');
            g.fillStyle = rg;
            g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
        }
        const core = g.createRadialGradient(128, 128, 0, 128, 128, 96);
        core.addColorStop(0, 'rgba(255,252,232,0.98)');
        core.addColorStop(0.45, 'rgba(255,206,120,0.72)');
        core.addColorStop(1, 'rgba(255,140,50,0)');
        g.fillStyle = core;
        g.beginPath(); g.arc(128, 128, 96, 0, Math.PI * 2); g.fill();
        const tex = new Texture(this.app.graphicsDevice, {
            width: 256, height: 256, format: PIXELFORMAT_RGBA8, mipmaps: true,
            minFilter: FILTER_LINEAR_MIPMAP_LINEAR, magFilter: FILTER_LINEAR, name: 'blastFire'
        });
        tex.setSource(cv);
        const m = new StandardMaterial();
        m.emissive = new Color(1, 1, 1);
        m.emissiveMap = tex;
        m.opacityMap = tex;
        m.opacityMapChannel = 'a';
        m.useLighting = false;
        m.blendType = BLEND_ADDITIVE;
        m.depthWrite = false;
        m.cull = CULLFACE_NONE;
        m.update();
        this._fireM = m;
        return m;
    }

    _smokeMat() {
        if (!this._smokeM) {
            const m = new StandardMaterial();
            m.diffuse = new Color(0.46, 0.42, 0.38);
            m.emissive = new Color(0.30, 0.22, 0.15);
            m.useLighting = false;
            m.opacity = 0.30;
            m.blendType = BLEND_NORMAL;
            m.depthWrite = false;
            m.cull = CULLFACE_NONE;
            m.update();
            this._smokeM = m;
        }
        return this._smokeM;
    }


    // The blast's photographs, loaded once and kept. Five fire puffs, four smoke puffs and a
    // flash, all CC0 (Kenney and Fupi, see CREDITS.md), 512x512 with a real alpha channel.
    _blastTextures() {
        if (this._blastTex) return this._blastTex;
        const out = { fireball: [], smoke: [], flash: null };
        this._blastTex = out;
        const dev = this.app.graphicsDevice;
        const load = (url, slot) => {
            const img = new Image();
            img.onload = () => {
                const t = new Texture(dev, { width: img.width, height: img.height, format: PIXELFORMAT_RGBA8, mipmaps: true, minFilter: FILTER_LINEAR_MIPMAP_LINEAR, magFilter: FILTER_LINEAR, addressU: ADDRESS_REPEAT, addressV: ADDRESS_REPEAT, name: 'blast' });
                t.setSource(img);
                if (slot === 'flash') out.flash = t;
                else if (slot.indexOf('fireball') === 0) out.fireball[parseInt(slot.slice(8), 10) - 1] = t;
                else out[slot].push(t);
            };
            img.onerror = () => { console.warn('blast texture failed', url); };
            img.src = url;
        };
        for (let i = 1; i <= 8; i++) load('./assets/fx/fireball-0' + i + '.png', 'fireball' + i);
        for (let i = 1; i <= 4; i++) load('./assets/fx/smoke-0' + i + '.png', 'smoke');
        load('./assets/fx/flash-01.png', 'flash');
        return out;
    }

    // One camera-facing quad with its own material, so each puff can carry its own tint and
    // opacity. The shader is the one the hit puffs already use: a StandardMaterial here does
    // not sample its map at all.
    _blastQuad(tex, additive, tint) {
        try {
            if (!this._blastMesh) {
                this._blastMesh = createMesh(this.app.graphicsDevice,
                    [-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0],
                    { uvs: [0, 1, 1, 1, 1, 0, 0, 0], indices: [0, 1, 2, 0, 2, 3], normals: [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1] });
            }
            const m = new ShaderMaterial({
                uniqueName: additive ? 'BlastAdd' : 'BlastNorm',
                vertexGLSL: 'attribute vec3 aPosition;attribute vec2 aUv0;uniform mat4 matrix_model;uniform mat4 matrix_viewProjection;varying vec2 vUv;void main(void){vUv=aUv0;gl_Position=matrix_viewProjection*matrix_model*vec4(aPosition,1.0);}',
                fragmentGLSL: additive
                    ? 'varying vec2 vUv;uniform sampler2D uMap;uniform vec4 uColor;void main(void){vec4 c=texture2D(uMap,vUv);float a=c.a*uColor.a;if(a<0.02)discard;gl_FragColor=vec4(c.rgb*uColor.rgb*a,1.0);}'
                    : 'varying vec2 vUv;uniform sampler2D uMap;uniform vec4 uColor;void main(void){vec4 c=texture2D(uMap,vUv);float a=c.a*uColor.a;if(a<0.02)discard;gl_FragColor=vec4(c.rgb*uColor.rgb,a);}',
                attributes: { aPosition: SEMANTIC_POSITION, aUv0: SEMANTIC_TEXCOORD0 }
            });
            m.blendType = additive ? BLEND_ADDITIVE : BLEND_NORMAL;
            m.depthWrite = false;
            m.depthTest = true;
            m.cull = CULLFACE_NONE;
            m.setParameter('uMap', tex);
            m.setParameter('uColor', [tint.r, tint.g, tint.b, 1]);
            m.update();
            const e = new Entity('BlastPuff');
            e.addComponent('render', { meshInstances: [new MeshInstance(this._blastMesh, m)], castShadows: false, receiveShadows: false });
            e._mat = m; e._col = tint;
            this.world.addChild(e);
            return e;
        } catch (err) { console.warn('blast quad failed', err && err.message); return null; }
    }

    explode(x, y, z, ent) {
        const R = 6.5, MAX = 120;
        // A REAL EXPLOSION, MADE OF PHOTOGRAPHS. He rejected shapes twice, so there are no
        // primitives left in this blast: it is photographic fire and smoke puffs drawn as
        // camera-facing quads, the same shader-driven quad this build already uses for its
        // hit puffs (a StandardMaterial never samples its map here, which is why earlier
        // sprites came out as flat rectangles). Fire is additive and dies in a third of a
        // second; smoke is alpha, rolls up and out for two seconds behind it.
        const tex = this._blastTextures();
        let flash = null;
        try {
            flash = new Entity('BlastLight');
            flash.addComponent('light', { type: 'omni', color: new Color(1.0, 0.72, 0.38), intensity: 9, range: 16, castShadows: false });
            flash.setPosition(x, y + 0.6, z);
            this.world.addChild(flash);
        } catch (e) { flash = null; }
        // the shove: his own camera takes a kick if he is close enough to feel it
        try {
            const cam = this.camera ? this.camera.getPosition() : null;
            if (cam && this.mv) {
                const d = Math.hypot(cam.x - x, cam.y - y, cam.z - z);
                if (d < 18) { const k2 = (1 - d / 18); this.mv.kick = (this.mv.kick || 0) + 0.05 * k2; }
            }
        } catch (e) { }
        const parts = [];
        if (tex && tex.fireball.length) {
            // FIRE: ONE QUAD, EIGHT FRAMES. He rejected the last fire as one flat colour, and
            // these frames are cut from real footage, so the fire now carries its own range -
            // deep red, orange, a white-hot core - instead of a tint. Twenty frames a second
            // over four tenths of a second, additive: the black behind each frame contributes
            // nothing, so there is no cut-out square and no alpha needed.
            // THE SEQUENCE HE APPROVED, EXACTLY. Sixteen frames at twenty a second is eight
            // tenths of a second, and each of the eight photographs is held for two of them
            // (the last for three) so the fire reads slower than the raw twenty-frame cut.
            const raw = tex.fireball.filter(Boolean);
            const ORDER = [0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 7];
            const fr = ORDER.filter((i) => raw[i]).map((i) => raw[i]);
            const e = this._blastQuad(fr[0], true, new Color(1, 1, 1));
            if (e) {
                e.setPosition(x, y + 0.05 + R * 0.2, z);
                // ON-SCREEN SIZE, not a guessed world size. He approved a fireball about 0.85
                // of the screen height at close range, so that is what the peak width is: the
                // height of the view frustum at seven metres, times 0.85, whatever the FOV is.
                let w = R * 1.1;
                try {
                    const fov = this.camera.camera.fov;
                    w = 0.85 * 2 * 7 * Math.tan((fov * Math.PI) / 360);
                    // A BALL, NOT FIRE POURING OFF THE TOP. The quad stands on the ground, so its
                    // height is its width; at close range the old size put the top of the fire
                    // past the top of the screen. The cap keeps the top inside the upper edge of
                    // the view for the distance he is actually standing at.
                    const cp = this.camera.getPosition();
                    const dd = Math.hypot(cp.x - x, cp.y - y, cp.z - z);
                    const half = Math.tan((fov * Math.PI) / 360);
                    w = Math.min(w, Math.max(R * 0.9, dd * half * 0.95 + 1.5));
                } catch (err) { }
                e.setLocalScale(w * 0.35, w * 0.35, w * 0.35);
                parts.push({ e, flip: fr, s0: w * 0.35, s1: w, life: 0.8, fire: true, frame: -1, idx: 0, bx: x, bz: z, base: y + 0.05 });
            }
            // SMOKE: twelve billboards just behind the fire, alpha, rolling up and out, dark at
            // the base and lighter as they climb. They outlive the fire by a second and a half.
            for (let i = 0; i < 12; i++) {
                const a = Math.random() * Math.PI * 2, rr = R * (0.12 + Math.random() * 0.45);
                const px = x + Math.cos(a) * rr, pz = z + Math.sin(a) * rr;
                const t = tex.smoke[(Math.random() * tex.smoke.length) | 0];
                const e = this._blastQuad(t, false, new Color(0.44, 0.42, 0.39));
                if (!e) continue;
                // AND IT MUST NOT COVER THE SCREEN. The old puffs grew to ten metres across, which
                // is what put a pale curtain over the view and under his controls. Each one now
                // stops at about a third of the damage radius, so the column reads as smoke
                // rolling out of the blast rather than as fog in front of the camera.
                const s0 = R * (0.14 + Math.random() * 0.10);
                const s1 = Math.min(R * 0.62, s0 * (2.2 + Math.random() * 1.3));
                e.setPosition(px, y + 0.4 + Math.random() * 0.7, pz);
                // RANGE, NOT A CURTAIN. Twelve puffs at one grey and one opacity stack into the
                // pale wash he complained about. Each one now starts dark and ends light on its
                // own curve, and no puff is allowed past its own opacity ceiling.
                parts.push({ e, s0, s1, life: 1.5 + Math.random() * 1.0, t: 0, up: 0.7 + Math.random() * 1.1, roll: Math.random() * Math.PI * 2, spin: (Math.random() - 0.5) * 1.6, fire: false, dir: [Math.cos(a), Math.sin(a)],
                    tint0: 0.24 + Math.random() * 0.14, tint1: 0.52 + Math.random() * 0.26, opMax: 0.25 + Math.random() * 0.35 });
            }
        }
        const t0 = performance.now();
        const step = () => {
            const el = (performance.now() - t0) / 1000;
            let alive = 0;
            for (const p of parts) {
                const k = el / p.life;
                if (k >= 1) { try { p.e.destroy(); p.e._mat.destroy(); } catch (err) { } p.done = true; continue; }
                alive++;
                const s = p.s0 + (p.s1 - p.s0) * Math.min(1, k * (p.flip ? 1 : (p.fire ? 1.6 : 0.85)));
                if (p.flip) {
                    const f = Math.min(p.flip.length - 1, Math.floor(el / 0.05));
                    // twenty a second, so sixteen frames fill the eight tenths of a second
                    if (f !== p.frame) { p.frame = f; p.idx = f; try { p.e._mat.setParameter('uMap', p.flip[f]); } catch (err) { } }
                }
                p.e.setLocalScale(s, s, s);
                if (p.flip) { p.e.setPosition(p.bx, p.base + s * 0.5, p.bz); continue; }
                const pos = p.e.getPosition();
                const y2 = pos.y + p.up * (1 / 60);
                let x2 = pos.x, z2 = pos.z;
                if (p.dir) { const out = (1.4 * (1 / 60)) * (1 - k); x2 += p.dir[0] * out; z2 += p.dir[1] * out; }
                p.e.setPosition(x2, y2, z2);
                p.roll += p.spin * (1 / 60);
                if (this.camera) { p.e.setRotation(this.camera.getRotation()); if (p.flip) p.e.rotateLocal(0, 0, 12 * 57.2958); else p.e.rotateLocal(0, 0, p.roll * 57.2958); }
                // fire holds full brightness then goes; smoke starts thin, thickens, then thins
                const op = p.fire ? (1 - k * k) : Math.min(1, k * 5) * (1 - k * k);
                p.e._mat.setParameter('uColor', [p.e._col.r, p.e._col.g, p.e._col.b, op]);
                if (!p.fire) {
                    const g = (p.tint0 || 0.3) + ((p.tint1 || 0.6) - (p.tint0 || 0.3)) * Math.min(1, k * 1.6);
                    p.e._mat.setParameter('uColor', [g, g * 0.96, g * 0.91, op * (p.opMax || 0.45)]);
                }
            }
            if (flash) flash.light.intensity = Math.max(0, 9 * (1 - el / 0.33));
            if (alive > 0) requestAnimationFrame(step);
            else if (flash) { try { flash.destroy(); } catch (err) { } }
        };
        requestAnimationFrame(step);
        try { if (this.wp && this.wp._puff) this.wp._puff('spark', new Vec3(x, y, z), { pool: 26, from: 0.1, to: 0.6, alpha: 0.9, life: 0.5, rise: 3.4 }); } catch (e) { }
        if (ent) setTimeout(() => { try { ent.destroy(); } catch (e) { } }, 60);
        // Line of sight: the grenade's own flight stops on the map, so damage must
        // too, or a nade that bounces off a wall hurts everyone behind it. This is
        // the same DDA the flight and the bullets use, not a second probe.
        const los = (tx, ty, tz) => {
            if (!this.voxel || !this.voxel.raycast) return true;
            const dx = tx - x, dy = ty - y, dz = tz - z;
            const d = Math.hypot(dx, dy, dz);
            if (d < 0.35) return true;                 // the blast is on top of them
            const dir = new Vec3(dx / d, dy / d, dz / d);
            try { return this.voxel.raycast(new Vec3(x, y, z), dir, d - 0.25) < 0; } catch (e) { return true; }
        };
        this._blastCount = (this._blastCount || 0) + 1;
        // damage by distance, plates and bots alike
        const list = (this.wp && this.wp.targets) || [];
        for (const t of list) {
            if (t.dead || !t.box) continue;
            const cx = (t.box.min.x + t.box.max.x) / 2, cy = (t.box.min.y + t.box.max.y) / 2, cz = (t.box.min.z + t.box.max.z) / 2;
            const d = Math.hypot(cx - x, cy - y, cz - z);
            if (d > R || !los(cx, cy, cz)) continue;
            const dmg = MAX * (1 - d / R);
            t.hp -= dmg;
            t.flash = 0.12;
            const killed = t.hp <= 0;
            if (killed && t.onDeath) t.onDeath();
        }
        // and to him, if he stayed in it
        const pp = this.player && this.player.getPosition();
        if (pp) {
            const d = Math.hypot(pp.x - x, pp.y + 0.9 - y, pp.z - z);
            if (d < R && this.health > 0 && los(pp.x, pp.y + 0.9, pp.z)) this.takeDamage(MAX * (1 - d / R), null);
        }
    }

    // debug aid for a browser that cannot take pointer lock: aim at the nearest
    // live plate and fire, holding the hitmarker long enough to be photographed
    debugFireAtTarget() {
        const wp = this.wp, mv = this.mv;
        if (!wp || !mv || !wp.targets) return false;
        const cp = wp._camPos(new Vec3());
        let best = null, bd = 1e9;
        for (const t of wp.targets) {
            if (t.dead) continue;
            const c = t.entity.getPosition();
            const d = Math.hypot(c.x - cp.x, c.y - cp.y, c.z - cp.z);
            if (d < bd) { bd = d; best = t; }
        }
        if (!best) return false;
        const c = best.entity.getPosition();
        const dx = c.x - cp.x, dy = c.y - cp.y, dz = c.z - cp.z;
        const flat = Math.hypot(dx, dz) || 1;
        // the yaw and pitch sign conventions on this rig were never worth
        // trusting, so try the four yaw candidates and both pitch signs, read
        // the camera's own forward vector after each, and keep the best
        const yaws = [Math.atan2(-dx, -dz), Math.atan2(dx, dz), Math.atan2(dz, -dx), Math.atan2(-dz, dx)];
        const pitches = [Math.atan2(dy, flat), -Math.atan2(dy, flat)];
        const cam = this.camera;
        const cand = [];
        for (const y of yaws) for (const pt of pitches) cand.push([y, pt]);
        let idx = 0, bestDot = -2, bestPair = cand[0];
        this._hitHold = 2500;
        const step = () => {
            const pair = cand[idx];
            if (Number.isFinite(pair[0]) && Number.isFinite(pair[1])) { mv.yaw = pair[0]; mv.pitch = pair[1]; }
            requestAnimationFrame(() => {
                if (cam) {
                    const f = cam.forward;
                    const fl = Math.hypot(f.x, f.y, f.z) || 1;
                    const dot = (f.x * dx + f.y * dy + f.z * dz) / (fl * Math.hypot(dx, dy, dz) || 1);
                    if (dot > bestDot) { bestDot = dot; bestPair = pair; }
                }
                idx++;
                if (idx < cand.length) { step(); return; }
                if (Number.isFinite(bestPair[0]) && Number.isFinite(bestPair[1])) { mv.yaw = bestPair[0]; mv.pitch = bestPair[1]; }
                requestAnimationFrame(() => {
                    wp.cooldown = 0;
                    wp.reloading = false;
                    wp.tryFire();
                });
            });
        };
        step();
        return true;
    }

    // proves the hit-confirmation path itself, with no ballistics in the way
    debugHitDemo() {
        this._hitHold = 2500;
        this.hitmark(false);
        this.addKill('YOU', 'TARGET');
        return true;
    }

    addKill(killer, victim) {
        // one line, in the feed, which has its own container: the rows used to be
        // prepended into the score block and the five-row trim ate the score
        const feed = this.hud && this.hud.feed;
        if (!feed) return;
        const row = document.createElement('div');
        // Two runs, not one text node. A single node lets the bidi algorithm reorder
        // a mixed-script or space-terminated name inside the line, and then the
        // painted order stops matching the layout. Each run carries its own
        // direction and is isolated, so prefix-then-name is always what paints.
        const pre = document.createElement('span');
        pre.textContent = killer + '  killed';
        pre.setAttribute('dir', 'ltr');
        pre.style.cssText = 'display:inline-block;unicode-bidi:isolate;';
        const who = document.createElement('span');
        who.textContent = victim;
        who.setAttribute('dir', 'auto');
        who.style.cssText = 'display:inline-block;unicode-bidi:isolate;margin-left:4px;';
        row.appendChild(pre); row.appendChild(who);
        // the map is snow white, so a bare white row disappears into it: give
        // every feed line its own dark plate the way the rest of the HUD needs
        row.style.cssText = 'display:block;width:max-content;margin-bottom:3px;opacity:1;background:rgba(10,14,20,.62);border:1px solid rgba(150,180,210,.35);' +
            'border-radius:5px;padding:2px 7px;color:#e8eef5;text-shadow:0 1px 2px rgba(0,0,0,.9);';
        feed.insertBefore(row, feed.firstChild);
        // THREE LINES, NOT FOUR. The feed sat on the compass ring at the top left; the whole block
        // now hangs below it (top 86 px) and keeps to three rows, so a busy killfeed cannot grow
        // back up into the compass or down into the score block.
        while (feed.children.length > 3) feed.removeChild(feed.lastChild);
        setTimeout(() => {
            row.style.transition = 'opacity 600ms linear';
            row.style.opacity = '0';
            setTimeout(() => row.remove(), 700);
        }, 5200);
    }

    // ------------------------------------------------------------- minimap
    // CoD's radar: a rounded rectangle top-right showing what is around him
    // relative to where he faces. Only real data - the bots' positions - is
    // plotted; there is no invented map underneath.
    drawMap() {
        const c = this.hud && this.hud.map;
        if (!c || !this.player) return;
        const g = c.getContext('2d');
        if (!g) return;
        const W = c.width, H = c.height, R = W / 2;
        const range = 42; // metres to the edge
        g.clearRect(0, 0, W, H);
        // dish
        g.fillStyle = 'rgba(8,12,17,.34)';
        g.beginPath();
        g.roundRect ? g.roundRect(0, 0, W, H, 10) : g.rect(0, 0, W, H);
        g.fill();
        // grid
        g.strokeStyle = 'rgba(170,205,230,.16)';
        g.lineWidth = 1;
        for (let i = 1; i < 4; i++) {
            g.beginPath(); g.moveTo((W / 4) * i, 0); g.lineTo((W / 4) * i, H); g.stroke();
            g.beginPath(); g.moveTo(0, (H / 4) * i); g.lineTo(W, (H / 4) * i); g.stroke();
        }
        const yaw = this.mv ? this.mv.yaw : 0;
        const cos = Math.cos(-yaw), sin = Math.sin(-yaw);
        const p = this.player.getPosition();
        const plot = (x, z, colour, size) => {
            const dx = x - p.x, dz = z - p.z;
            // rotate into his frame: forward is up on the radar
            const rx = dx * cos - dz * sin;
            const rz = dx * sin + dz * cos;
            const px = R + (rx / range) * R, py = R + (rz / range) * R;
            if (px < 3 || px > W - 3 || py < 3 || py > H - 3) return;
            g.fillStyle = colour;
            g.beginPath(); g.arc(px, py, size, 0, Math.PI * 2); g.fill();
        };
        if (this._bots) {
            for (const b of this._bots) {
                const e = b.target && b.target.entity;
                if (!e || (b.target && b.target.dead)) continue;
                const bp = e.getPosition();
                plot(bp.x, bp.z, 'rgba(240,90,80,.95)', 4);
            }
        }
        // his own arrow, always centre, pointing up
        g.fillStyle = 'rgba(240,247,252,.95)';
        g.beginPath();
        g.moveTo(R, R - 9); g.lineTo(R - 6, R + 7); g.lineTo(R, R + 3); g.lineTo(R + 6, R + 7);
        g.closePath(); g.fill();
        // compass: a readable arc across the top rim and the heading letter, so
        // which way he faces is legible at a glance on a phone
        g.strokeStyle = 'rgba(255,255,255,.55)';
        g.lineWidth = 3;
        g.beginPath();
        g.arc(R, R, R - 4, -Math.PI * 0.78, -Math.PI * 0.22);
        g.stroke();
        const deg = ((-yaw * 180 / Math.PI) % 360 + 360) % 360;
        const letters = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
        const heading = letters[Math.round(deg / 45) % 8];
        g.font = 'bold ' + Math.round(W * 0.14) + 'px ui-monospace, monospace';
        g.textAlign = 'center';
        g.textBaseline = 'top';
        g.fillStyle = 'rgba(255,255,255,.92)';
        g.shadowColor = 'rgba(0,0,0,.9)';
        g.shadowBlur = 4;
        g.fillText(heading, R, 3);
        g.shadowBlur = 0;
    }

    // settings hook: field of view on the live camera
    setFov(deg) {
        const cam = this.camera;
        if (!cam || !cam.camera) return;
        cam.camera.fov = Math.max(50, Math.min(100, Number(deg) || 72));
        // the movement script re-derives fov every frame from baseFov, so set both
        if (this.mv) {
            this.mv.baseFov = cam.camera.fov;
            // the ADS zoom is a fraction of his number, so it has to follow it
            const w = this.wp && this.wp.WEAPONS ? this.wp.WEAPONS[this.wp.wi] : null;
            this.mv.adsFov = this.mv.baseFov * ((w && w.zoom) || 0.75);
        }
        if (cam.camera.calculateProjection) cam.camera.calculateProjection();
    }

    // A HUD that quietly shows a plausible default is worse than no HUD: it lies.
    // Every HUD read of another object's property goes through hudNum, and a
    // missing one is recorded and shown in diag instead of passing as real data.
    hudWarn(what) {
        try {
            const list = (window.DUST_HUD_WARNINGS = window.DUST_HUD_WARNINGS || []);
            const line = what;
            if (list.indexOf(line) < 0) {
                list.push(line);
                if (list.length <= 4) console.warn('hud read missing:', what);
            }
            if (this.hud && this.hud.state && /[?&]diag=1/.test(location.search)) {
                this.hud.state.style.display = '';
                this.hud.state.textContent = 'HUD? ' + list.slice(0, 3).join(' ');
            }
        } catch (e) { }
    }

    hudNum(obj, key, fallback, where) {
        const v = obj ? obj[key] : undefined;
        if (v == null || typeof v !== 'number' || !isFinite(v)) { this.hudWarn(where + '.' + key); return fallback; }
        return v;
    }

    updateHud() {
        if (!this.hud) return;
        if (this.hud.scoreNum) this.hud.scoreNum.textContent = String(this.score);
        if ((this.score || 0) > (this.bestScore || 0)) this.bestScore = this.score;
        const w = this.wp;
        if (w) {
            if (this.hud.ammoMag) this.hud.ammoMag.textContent = String(this.hudNum(w, 'ammo', 0, 'ammo'));
            if (this.hud.ammoRes) this.hud.ammoRes.textContent = String(this.hudNum(w, 'magazine', 0, 'magazine'));
            if (this.hud.ammoName) {
                const cur = w.WEAPONS && w.WEAPONS[w.wi || 0];
                this.hud.ammoName.textContent = cur ? cur.name : '';
            }
        }
        // this used to read this.mv.health, which has never existed on the movement
        // script, so the bar and the number sat at 100 for every health value. The
        // real value is this.health, written by takeDamage and die.
        const hp = Math.max(0, Math.min(100, Math.round(this.hudNum(this, 'health', 100, 'hp'))));
        if (this.hud.hpFill) {
            this.hud.hpFill.style.width = hp + '%';
            this.hud.hpFill.style.background = hp > 60 ? 'linear-gradient(90deg,#57d07a,#8fe6a4)' : (hp > 30 ? 'linear-gradient(90deg,#e8c14a,#f3d97a)' : 'linear-gradient(90deg,#d84a3a,#f07a6a)');
        }
        if (this.hud.hpNum) this.hud.hpNum.textContent = String(hp);
    }

    // FRAME TIME FROM INSIDE THE PAGE. The audit found a window on a cold load where the tab would
    // not answer any call - script or screenshot - for minutes, and from outside there is no way to
    // tell a page doing heavy work at a playable frame rate from one that is a slideshow. This keeps
    // a rolling average and a worst case over the last second (`__dustFps`) and a sample every 5 s
    // for the first three minutes (`__dustFpsLog`), both written from the frame loop, so the history
    // survives the tab being unreachable.
    _fpsTick() {
        const now = performance.now();
        const f = this._fps || (this._fps = { last: 0, sum: 0, n: 0, worst: 0, windowStart: now, nextSample: 0, t0: now });
        if (f.last) { const d = now - f.last; f.sum += d; f.n++; if (d > f.worst) f.worst = d; }
        f.last = now;
        if (now - f.windowStart >= 1000) {
            const avg = f.n ? f.sum / f.n : 0;
            const rend = this._lastRenderMs != null ? +this._lastRenderMs.toFixed(1) : null;
            window.__dustFps = {
                last: Math.round(f.last ? now - f.last : 0), avg1s: +avg.toFixed(1), worst1s: Math.round(f.worst),
                samples: f.n, fps1s: avg ? +(1000 / avg).toFixed(1) : 0,
                renderMs: rend, updateMs: rend != null && avg ? +(avg - rend).toFixed(1) : null,
                draws: this._fpsLastDraws, tris: this._lastTris
            };
            f.sum = 0; f.n = 0; f.worst = 0; f.windowStart = now;
        }
        const el = now - f.t0;
        if (el >= f.nextSample && el < 190000) {
            f.nextSample += 5000;
            window.__dustFpsLog = window.__dustFpsLog || [];
            const cur = window.__dustFps || { fps1s: 0, worst1s: 0 };
            window.__dustFpsLog.push({ t: Math.round(el / 1000), fps: cur.fps1s, worst: cur.worst1s, draws: cur.draws, tris: cur.tris, renderMs: cur.renderMs, updateMs: cur.updateMs });
        }
    }

    update(dt) {
        this._updateFpsOverlay();
        try { this._fpsTick(); } catch (e) { }
        // THE FIRST SIXTY FRAMES OF A MATCH, ONE ROW EACH. The match build is 174 ms and the freeze is
        // 10-21 s, so it lands in play, not in startMatch. Each row carries the frame's own duration and
        // what was created during it, so the expensive frame names itself instead of being guessed at.
        try {
            if (this._matchStarted) {
                const nowF = performance.now();
                const fr = this._frames = this._frames || [];
                if (fr.length < 60) {
                    const last = fr.length ? fr[fr.length - 1] : null;
                    const ms = last && last.at ? +(nowF - last.at).toFixed(1) : 0;
                    fr.push({ i: fr.length, ms: ms, at: nowF, bots: (this._bots || []).length });
                    window.__dustFrames = fr;
                }
            }
        } catch (e) { }
        const mv = this.mv;
        if (!mv) return;
        // 1. THE ANGLE SANITIZER. A guard at every write only protects the writes I found; one NaN that
        // slips through takes the player, the rig, both cameras and every entity parented under the player
        // with it - the world then draws nothing but the clear colour while the HUD and the clock carry on.
        // So nothing non-finite is ever allowed to reach the movement state: it is replaced with the last
        // good value (0 on the first frame) and the repair is recorded once for the probe to read.
        try {
            this._fin = this._fin || { yaw: 0, pitch: 0 };
            const bad = [];
            for (const k of ['yaw', 'pitch']) {
                if (!Number.isFinite(mv[k])) { bad.push([k, mv[k]]); mv[k] = this._fin[k]; }
                else this._fin[k] = mv[k];
            }
            const p = this.player && this.player.getPosition();
            if (p && !(Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z))) {
                bad.push(['pos', [p.x, p.y, p.z]]);
                const s0 = this._fin.pos || { x: 0, y: 2.5, z: 0 };
                try { this.player.setPosition(s0.x, s0.y, s0.z); } catch (e) { }
            } else if (p) this._fin.pos = { x: p.x, y: p.y, z: p.z };
            if (mv.vel && !(Number.isFinite(mv.vel.x) && Number.isFinite(mv.vel.y) && Number.isFinite(mv.vel.z))) {
                bad.push(['vel', [mv.vel.x, mv.vel.y, mv.vel.z]]);
                try { mv.vel.set(0, 0, 0); } catch (e) { }
            }
            if (bad.length) window.__dustYawRepair = { at: Date.now(), bad: bad.map((b) => b[0] + '=' + String(b[1])), to: { yaw: mv.yaw, pitch: mv.pitch } };
        } catch (e) { }
        // the reload cant rides on top of the solved viewmodel frame, every frame
        try { this.updateViewmodelCant(dt); } catch (e) { }
        // the sun billboard rides the camera but sits on the key light's own direction
        if (this.sunDisc && this.sun && this.camera) {
            try {
                const f = this.sun.forward;
                const cp = this.camera.getPosition();
                this.sunDisc.setPosition(cp.x - f.x * 500, cp.y - f.y * 500, cp.z - f.z * 500);
                this.sunDisc.lookAt(cp);
            } catch (e) { }
        }
        try { this.updateReloadHand(); } catch (e) { }
        // ?cant=1 plays the cant in a loop so it can be judged in a still
        if (this._cantDemo == null) {
            try { this._cantDemo = new URLSearchParams(location.search).get('cant') === '1'; } catch (e) { this._cantDemo = false; }
            this._cantClock = 0;
        }
        if (this._cantDemo) {
            this._cantClock = (this._cantClock || 0) + dt;
            // a 1.2 s cycle, not 3: the capture harness renders about one frame a second,
            // so a short cycle is the only way a full in-and-out fits in one recording
            const phase = this._cantClock % 1.2;
            this._cantOn = phase > 0.25 && phase < 0.95;
        }
        // the phone is upright: the gate is up, so the world holds still. Deadlines
        // are shifted by the paused span on resume, so a reload, a swap or a respawn
        // in flight finishes with the time it had left, not with a huge delta.
        // The body class is the source of truth, checked every frame: a missed resize
        // event used to leave him paused in landscape, which is the worse failure.
        const portraitNow = document.body.classList.contains('dust-portrait');
        // the settings panel pauses too, and a phone turned upright while the panel
        // is open must not unpause behind it: one wanted-pause for both
        // THE MAIN SCREEN IS NOT A LIVE MATCH: exiting a round has to pause the sim, not
        // just hide the bots. Without _exited here the loop un-paused the match one frame
        // after exitToMenu set paused, and he would be shot at from the front end.
        // THE CLOCK RUNS ONLY WHILE THE MATCH RUNS: a paused card or a menu must not eat
        // his time limit, and the same gate below stops the simulation.
        if (this._matchStarted && !this._matchOver && !this._menuOpen && !this._exited && !portraitNow) {
            // ?roundtime=0 re-arms the clock every frame, so it reads 5:00 and never reaches zero
            if (ROUND_FREEZE) this._matchEndsAt = performance.now() + MATCH_TIME_MS;
            const left = (this._matchEndsAt || 0) - performance.now();
            if (left <= 0) this.endMatch(this._endTitle());
            this._hudMatchTick = (this._hudMatchTick || 0) + dt;
            if (this._hudMatchTick > 0.25) { this._hudMatchTick = 0; try { this.updateMatchHud(); } catch (e) { } }
        }
        // A FINISHED MATCH IS PAUSED LIKE A MENU. endMatch set paused, and this line set it
        // straight back to false on the next frame because the end card was not in the list -
        // so VICTORY sat over a live world and the bots kept fighting under it. Measured, not
        // reasoned: two of three bots moved while the card was up.
        const wantPause = portraitNow || !!this._menuOpen || !!this._exited || !!this._matchOver;
        if (wantPause !== this.paused) this.setPaused(wantPause);
        // the network runs even while the match is paused: the ONLINE panel is open
        // for the whole handshake, and a paused match must not freeze the connection
        this._netUpdate(dt);
        if (this.paused) return;
        // WARM THE BOT SHADERS BEHIND THE LOADING SCREEN.
        // A material's shader program is compiled and linked the first time its mesh is
        // drawn, and that link blocks the main thread until the driver is done. Profiled
        // in a match: getProgramParameter accounted for 5.2 s of a 25 s window, in blocks
        // of 4.0-4.2 s, and with the bots switched off the same window had 1.1 s of
        // blocking instead of 5.6 s. v306 moved spawnBots() from map load into startMatch,
        // which moved that compile out of the loading screen and into the fight.
        // So the bots are spawned and drawn once here, while the loading card still covers
        // the canvas, and hidden again before the front end appears.
        if (this.mode === 'war' && this.mapReady && this.player && !this._tanksSpawned) {
            this._tanksSpawned = true;
            try { this.spawnTanks(); } catch (e) { console.warn('tanks', e && e.message); }
        }
        if (this._knight && this._knight.ev) {
            try {
                // THE MOVEMENT STATE IS THE CLIP. Every state below is a KayKit clip that already
                // exists on this rig, so this is wiring, not animation work:
                //   prone  Lie_Idle (43)   slide Dodge_Forward (28)   jump Jump_Full_Short (39)
                //   run Running_A (48)     walk Walking_A (72)        idle Idle (36)
                //   aim 1H_Ranged_Aiming (4)   reload 1H_Ranged_Reload (5)   death Death_A (23)
                this._knight.ticks = (this._knight.ticks || 0) + 1;
                const mv = this.mv || {};
                const sp = mv.speed || 0;
                const gun = this.gun || this.wp || {};
                let want = 'idle';
                if (this._dead || this.health <= 0) want = 'death';
                else if (mv.stanceLevel >= 2) want = 'prone';
                else if ((mv.slideT || 0) > 0) want = 'slide';
                else if (mv.state === 'air' || mv.onGround === false) want = 'jump';
                else if (gun.reloading) want = 'reload';
                else if (gun.firing || gun.triggerDown) want = 'shoot';
                else if (mv.state === 'sprint') want = 'run';
                else if (mv.state === 'walk') want = (sp > 3.4 ? 'run' : 'walk');
                else if (mv.ads) want = 'aim';
                else want = sp > 4.2 ? 'run' : (sp > 0.4 ? 'walk' : 'idle');
                this._knight.want = want;
                if (want !== this._knight.cur) this._knightPlay(want);
                this._knight.ev.update(dt > 0 ? dt : 0.016);
            } catch (e) { }
        }
        // A NULL YAW IS A NaN CAMERA. yawDeg is null when no candidate scored better than nothing, and
        // null * PI / 180 is NaN - one NaN in the camera transform fails every frustum test and the frame
        // draws nothing but the clear colour, while the match, the HUD and the clock carry on normally.
        // Only a finite number is ever written to the yaw.
        if (this._tankFaceHold && this.mv && this._tankFace) {
            const yd = this._tankFace.yawDeg;
            if (typeof yd === 'number' && isFinite(yd)) { try { this.mv.yaw = yd * Math.PI / 180; } catch (e) { } }
        }
        if (this._tanks && this._tanks.length) { try { this.updateTanks(dt); } catch (e) { } }
        if (this._shells && this._shells.length) { try { this.updateShells(dt); } catch (e) { } }

        // THE BOTS WAIT FOR THE KNIGHT BODY. Measured on v682: every bot subtree reported 75 nodes, 3 render
        // components and 7 mesh instances with no skin - and that is bot-soldier.glb exactly (75 nodes,
        // 3 mesh nodes, 7 primitives), not the knight (57 nodes, 15 mesh nodes). So this warmup was
        // firing BEFORE the knight container finished loading, spawnBots took the `useKnight = false`
        // fallback, and every bot was built as the sharded soldier. The warmup gate is the exact line:
        // it asked for mapReady, character and wp, and never asked for the body it was going to use.
        // It now waits for the knight asset, with a bounded 8 s so a failed knight load still gets
        // soldiers rather than no bots at all.
        // THE MOVEMENT WORLD IS WIRED WHEN IT EXISTS, NOT WHEN THE ARENA IS BUILT. setSolids was
        // called from the arena builders, where this.mv is not there yet and the try/catch ate it:
        // measured on served 732, mv.solids was null while the arena had 96 boxes, so the player
        // still walked through the wall. This runs until it sticks and then costs one comparison.
        if (this.mv && this._surf && this._surf.length && this.mv.solids !== this._surf) {
            try {
                this.mv.setSolids(this._surf);
                this.mv.setGroundFn((x, z, y) => this.groundHeightAt(x, z, y));
                // the lowest surface in this arena, for the fall-out net
                let lo = Infinity;
                for (let i = 0; i < this._surf.length; i++) { const t = this._surf[i].max.y; if (t < lo) lo = t; }
                this._floorLimit = isFinite(lo) ? (lo - 8) : undefined;
                console.log('movement world wired:', this._surf.length, 'boxes, floor limit', this._floorLimit);
            } catch (e) { console.warn('movement world wiring failed', e && e.message); }
        }
        if (!this._botsWarmed && this.mapReady && this.character && this.wp && this._botsWanted !== false) {
            if (!this._botsGateAt) this._botsGateAt = performance.now();
            const waited = performance.now() - this._botsGateAt;
            // NOTE: this must not `return` - it is inside update(dt), and returning would skip the rest
            // of the frame (tanks, shells, the death turn) for as long as the wait lasts. It skips only
            // this block.
            if (this._knightAsset || waited >= 30000) {
                if (!this._knightAsset) {
                    // SAME RULE AS THE MAP: nothing substitutes silently. The bots are soldiers
                    // instead of knights, and the player is told so rather than finding out when a
                    // body looks wrong. One consistent rule for both fallbacks.
                    console.warn('bot warmup: knight body never arrived, falling back to the soldier');
                    try { this._toast('BOTS: knight body did not load - using soldier bodies', 6000); } catch (e) { }
                }
                this._botsWarmed = true;
                try {
                    if (!this._bots) this.spawnBots();
                    for (const b of (this._bots || [])) { if (b.holder) b.holder.enabled = true; }
                    this._warmBotsUntil = performance.now() + 1200;
                    console.log('bot warmup: drawing them once behind the loading screen');
                } catch (e) { console.warn('bot warmup skipped', e && e.message); }
            }
        }
        if (this._warmBotsUntil && performance.now() > this._warmBotsUntil) {
            this._warmBotsUntil = 0;
            const live = !!this._matchStarted && this.mode !== 'practice';
            for (const b of (this._bots || [])) { try { if (b.holder) b.holder.enabled = live; } catch (e) { } }
            console.log('bot warmup done, bots ' + (live ? 'live' : 'hidden'));
        }
        // the death turn: ease the yaw toward the killer for a third of a second.
        // This writes yaw only; the camera euler path is untouched.
        if (this._dead && this._deadUntil && performance.now() >= this._deadUntil) {
            this._deadUntil = 0;
            if (this._respawn) this._respawn();
        }
        if (this._nades && this._nades.length) this.updateGrenades(dt);
        try { this._audioCues(dt); } catch (e) { }
        if (this.fx) this.fx.update(dt);
        // THE WINDMILLS TURN. The audit found four rotor meshes in the skyline frozen at
        // identity for the whole match - a still skyline reads as an unfinished scene, and a
        // blade seen edge-on is the pale crescent that has been showing up in every frame.
        // Each rotor gets its own speed, found once, so they are not in lockstep.
        if (this._rotors && this._rotors.length) {
            const t = dt > 0 ? dt : 0.016;
            for (const r of this._rotors) {
                try { r.ent.rotateLocal(0, 0, r.speed * t); } catch (e) { }
            }
        } else if (!this._rotorsSought && this.mapReady && this.app) {
            this._rotorsSought = true;
            this._rotors = [];
            try {
                const found = [];
                this.app.root.find((e) => { if (/windmill_rotor/i.test(e.name || '')) found.push(e); return false; });
                found.forEach((e, i) => this._rotors.push({ ent: e, speed: 0.35 + (i % 4) * 0.11 }));
                if (window.DUST_DIAG) window.DUST_DIAG.rotors = found.length;
            } catch (e) { }
        }
        // the fall and the flinch are written here, every frame, into the movement
        // controller's inputs. The camera euler write itself is untouched.
        // the menu is free decode time: warm the samples the moment the game has a
        // weapon, so the first shot of the match is not waiting on a decode
        if (!this._warmed && this.wp) {
            this._warmed = true;
            try { this.wp.warmAudio(); } catch (e) { }
        }
        if (!this._verShown) {
            this._verShown = true;
            try {
                if (/[?&]diag=1/.test(location.search)) {
                    const el = document.createElement('div');
                    el.id = 'dust-diag';
                    // the build label must come from the same place the cache tag does,
                    // or it prints a constant and looks like evidence (it said v259 for hours)
                    let build = 'dev';
                    try { const m = /v=?(\d+)/.exec(String(import.meta.url).split('?')[1] || ''); if (m) build = m[1]; } catch (e) { }
                    el.textContent = 'DUST v' + build;
                    el.style.cssText = 'position:fixed;left:8px;bottom:44px;z-index:9999;color:#fff;font:12px monospace;background:rgba(0,0,0,.55);padding:2px 6px;border-radius:4px';
                    document.body.appendChild(el);
                    setTimeout(() => { try { el.remove(); } catch (e) { } }, 6000);
                }
            } catch (e) { }
        }
        // ?diag=1: a live readout of the numbers that decide whether the view can
        // invert - the camera's own world euler, the rig's euler, and the controller's
        // pitch and tilt. A screenshot with this on names the culprit.
        if (this._diagOn === undefined) this._diagOn = /[?&]diag=1/.test(location.search);
        if (this._diagOn && this.mv && this.mv.camera) {
            let el = document.getElementById('dust-diag');
            if (!el) {
                el = document.createElement('div');
                el.id = 'dust-diag';
                el.style.cssText = 'position:fixed;left:8px;bottom:44px;z-index:9999;color:#fff;font:11px monospace;background:rgba(0,0,0,.6);padding:3px 6px;border-radius:4px;white-space:pre';
                document.body.appendChild(el);
            }
            const ce = this.mv.camera.getEulerAngles();
            const rig = this.mv.camera.parent;
            const re2 = (rig && rig !== this.mv.entity) ? rig.getEulerAngles() : { x: 0, y: 0, z: 0 };
            const up = this.mv.camera.up ? this.mv.camera.up : null;
            const upY = up ? up.y.toFixed(3) : '?';
            const dev = this.app.graphicsDevice;
            el.textContent = 'v' + this._build + ' cam ' + ce.x.toFixed(1) + '/' + ce.y.toFixed(1) + '/' + ce.z.toFixed(1) + ' up.y ' + upY
                + ' dev ' + (dev ? dev.width + 'x' + dev.height : '?') + ' win ' + window.innerWidth + 'x' + window.innerHeight
                + ' rig ' + re2.x.toFixed(1) + '/' + re2.y.toFixed(1) + '/' + re2.z.toFixed(1)
                + ' pitch ' + (this.mv.pitch * 180 / Math.PI).toFixed(1) + ' tilt ' + (this.mv.tilt * 180 / Math.PI).toFixed(1);
        }
        if (this._shadowsOn && !this._shadowPass) {
            this._shadowPass = true;
            try {
                // NOT EVERYTHING CASTS. 435 world render components went into the depth
                // pass because the map is one big static mesh tree; what actually needs to
                // throw a shadow is the things that stand on the yard and the bodies. The
                // map shell, the mountains, the sky and the floor are skipped.
                let n = 0, skipped = 0;
                const STRUCT = /cargo|container|truck|van|vehicle|trailer|silo|tank|shed|warehouse|building|hut|tower|barrel|drum|wall|fence|stairs|platform|rail|pipe|character|bot|velikan|victor|player/i;
                this.world.findComponents('render').forEach((rc) => {
                    const nm = (rc.entity && rc.entity.name) || '';
                    if (!STRUCT.test(nm) || /Floor|Sky|Mountain|ContactShadow|StructShadow/i.test(nm)) { rc.castShadows = false; skipped++; return; }
                    rc.castShadows = true; n++;
                });
                console.log('shadows: casting on', n, 'world render components,', skipped, 'skipped');
            } catch (e) { console.warn('shadow pass failed', e && e.message); }
        }
        this._autoRenderScale();
        const nowMs = performance.now();
        if (this._dead && this._fall && this.mv) {
            const f = this._fall, mv = this.mv;
            const p = Math.min(1, (nowMs - f.t0) / 450);
            const e = 1 - (1 - p) * (1 - p);          // fast out, settling
            // bounded: the fall pose is added on top of wherever he was looking, so
            // an already-steep pitch plus 30 degrees would put the view past vertical
            const fallPitch = f.pitch + 0.52 * e;
            mv.pitch = Math.max(-1.45, Math.min(1.45, fallPitch));   // thrown up, ~30 degrees
            mv.tilt = 0.436 * e;                      // rolled, 25 degrees
            // eye is written directly as well as the target height: the controller
            // lerps toward the target at its own rate, which left the camera at knee
            // height half a second after death instead of on the ground
            mv.standEyeHeight = f.eye + (0.35 - f.eye) * e;
            mv.eye = f.eyeNow + (0.35 - f.eyeNow) * e;        // down to the ground
        } else if (this._jolt && this.mv && !this._dead) {
            const j = this._jolt, mv = this.mv;
            const t = Math.min(1, (nowMs - j.at) / 120);
            const want = j.amp * (1 - t);
            // a delta, so the player's own aim during those 120 ms is not fought
            mv.pitch += (want - j.off);
            j.off = want;
            if (t >= 1) this._jolt = null;
        }
        if (this._deathCut && nowMs >= this._deathCut.at) {
            // one jump, then hold it: the cut is written every frame after the hold
            // because the angle chase pulls a single one-shot write straight back to
            // where the camera was looking, which is how the whip came back the first
            // time. It is cleared on respawn, so the view never eases anywhere.
            if (Number.isFinite(this._deathCut.yaw)) this.mv.yaw = this._deathCut.yaw;
        }
        // out of bounds: the yard has edges and he could walk off one forever
        const pp = this.player && this.player.getPosition();
        const ground = (this.groundY != null) ? this.groundY : 0;
        if (pp && pp.y < ground - 25 && !this._dead) this.die();
        // the facing he spawned with, remembered once so a respawn can restore it
        if (this._spawnYaw == null && this.mv) this._spawnYaw = this.mv.yaw;
        // ?yaw / ?pitch, applied once on the first frame of the match. It was put in
        // the respawn path, and the opening spawn never goes through that, so a flag
        // passed on the URL was read by nothing and the camera stayed on its default
        // heading - which is exactly the frame that could not be aimed. Applied here,
        // once, it also becomes the facing a respawn returns him to.
        if (this._matchStarted && this.mv && !this._dbgAim) {
            this._dbgAim = true;
            try {
                const q = new URLSearchParams(location.search);
                if (q.get('yaw') != null) this.mv.yaw = parseFloat(q.get('yaw')) * Math.PI / 180;
                if (q.get('pitch') != null) this.mv.pitch = Math.max(-1.45, Math.min(1.45, parseFloat(q.get('pitch')) * Math.PI / 180));
                if (q.get('yaw') != null || q.get('pitch') != null) {
                    this._spawnYaw = this.mv.yaw;
                    console.log('aim flag applied yaw', (this.mv.yaw * 180 / Math.PI).toFixed(1), 'pitch', (this.mv.pitch * 180 / Math.PI).toFixed(1));
                }
            } catch (e) { }
        }
        // hit stop: a short near-freeze on every confirmed hit, then straight
        // back to normal time
        const now = performance.now();
        this.app.timeScale = now < (this._hitStopUntil || 0) ? 0.12 : 1;
        if (this.wp && !this.wp._hooked) {
            this.wp._hooked = true;
            this.wp.onHit = (kill) => {
                this.hitmark(kill);
                this.hitCue(kill);
                if (kill) this.scorePop(100);
                // a hit freezes the world for a frame or two: that is what makes
                // a shot land rather than just draw a mark
                this._hitStopUntil = performance.now() + (kill ? 95 : 55);
            };
        }
        // safety net: the voxel map has a floor edge 70-80 m out and at least one
        // corridor with no wall in front of it, so a player who gets out there can
        // drop off the world. Catch the fall and put him back on the spawn.
        if (this.player) {
            const pp = this.player.getPosition();
            // THE FALL-OUT NET WAS SET FROM THE RIM. groundY - 6 is -6 on the Pit, and the Pit's
            // floor is at -9: stepping down the side stairs past -6 teleported him back to spawn at
            // full health with no death, so the pit floor was unreachable. The limit now comes from
            // the lowest surface the arena actually has, not from the height the player spawns at.
            const fallLimit = (this._floorLimit !== undefined) ? this._floorLimit : ((this.groundY || 0) - 6);
            if (pp.y < fallLimit) {
                const s = this.spawn;
                if (s) this.player.setPosition(s.x, (this.spawnY != null ? this.spawnY : ((this.groundY || 0) + 0.05)), s.z);
                if (this.mv) { this.mv.vel.set(0, 0, 0); this.mv.speed = 0; }
                this._fellOut = (this._fellOut || 0) + 1;
            }
        }
        if (this.ragdoll) this.ragdoll.update(dt);
        this.updateBots(dt);
        this.updatePlayerWalk(dt);
        this.updateMagazine(dt);
        this.updateContactShadows();
        this._hudTick += dt;
        if (this._hudTick > 0.08) {
            this._hudTick = 0;
            if (this._killLine > 0) {
                this._killLine -= 0.08;
                if (this._killLine <= 0 && this.hud.state) this.hud.state.style.color = '';
            } else {
                const label = mv.slideT > 0 ? 'SLIDE ' + mv.slideT.toFixed(2) + 's' : (mv.state || 'idle');
                if (this.hud.state) this.hud.state.textContent = label + (mv.ads ? '  |  ADS' : '');
            }
            if (this.hud.speed) this.hud.speed.textContent = mv.speed.toFixed(1) + ' m/s';
            // the ammo counter is refreshed here too: it used to sit on 0/30 after
            // a reload until the next shot
            if (this.wp) {
                if (this.hud.ammoMag) this.hud.ammoMag.textContent = String(this.wp.ammo);
                if (this.hud.ammoRes) this.hud.ammoRes.textContent = String(this.wp.magazine);
                if (this.hud.slotAmmo) this.hud.slotAmmo.textContent = String(this.wp.ammo);
            }
            this.drawMap();
            if (this.hud.health) {
                const hp = this.health == null ? 100 : this.health;
                this.hud.health.textContent = Math.round(hp) + ' HP';
                this.hud.health.style.color = hp > 60 ? '#9fe6a0' : (hp > 30 ? '#ffd479' : '#ff8a7a');
            }
            if (this.hud.hint) {
                // touch mode has no pointer lock at all, so the old rule kept the
                // desktop legend on screen for every phone player. It also goes
                // once he has moved, whether he is on a mouse or not.
                const touch = (navigator.maxTouchPoints || 0) > 0 || 'ontouchstart' in window || window.matchMedia('(pointer: coarse)').matches;
                if (mv && mv.speed > 0.5) this._hintDone = true;
                this.hud.hint.style.opacity = (touch || this._hintDone) ? '0' : (document.pointerLockElement ? '0' : '0.9');
            }
        }
        for (let i = 0; i < this.targets.length; i++) {
            const t = this.targets[i];
            if (!t.entity) continue;   // the online body has a box and an entity, not a target rig
            if (t.flash > 0) {
                t.flash -= dt;
                const m = t.entity.render && t.entity.render.material;
                if (m) {
                    const k = Math.max(0, t.flash / 0.12);
                    m.emissive = new Color(1 * k, 0.85 * k, 0.6 * k);
                    m.emissiveIntensity = 1.5;
                }
            } else if (t.entity.render && t.entity.render.material && t.entity.render.material.emissive) {
                t.entity.render.material.emissive = new Color(0, 0, 0);
            }
        }
    }
}
