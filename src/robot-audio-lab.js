/* Robot Explorer — original music and single-channel scheduler. MIT. */
(function(root){
    'use strict';
    const tracks = [
    {
        "name": "Jump",
        "notes": [
            {
                "hz": 392,
                "ms": 40
            },
            {
                "hz": 587,
                "ms": 65
            }
        ]
    },
    {
        "name": "Crystal",
        "notes": [
            {
                "hz": 659,
                "ms": 75
            },
            {
                "hz": 988,
                "ms": 100
            }
        ]
    },
    {
        "name": "Damage",
        "notes": [
            {
                "hz": 220,
                "ms": 90
            },
            {
                "hz": 147,
                "ms": 110
            }
        ]
    },
    {
        "name": "Mission complete",
        "notes": [
            {
                "hz": 392,
                "ms": 110
            },
            {
                "hz": 523,
                "ms": 110
            },
            {
                "hz": 659,
                "ms": 110
            },
            {
                "hz": 784,
                "ms": 220
            }
        ]
    },
    {
        "name": "Green Valley - Exploration",
        "notes": [
            {
                "hz": 262,
                "ms": 180
            },
            {
                "hz": 330,
                "ms": 180
            },
            {
                "hz": 392,
                "ms": 180
            },
            {
                "hz": 523,
                "ms": 180
            },
            {
                "hz": 440,
                "ms": 180
            },
            {
                "hz": 392,
                "ms": 180
            },
            {
                "hz": 330,
                "ms": 180
            },
            {
                "hz": 0,
                "ms": 180
            },
            {
                "hz": 294,
                "ms": 180
            },
            {
                "hz": 349,
                "ms": 180
            },
            {
                "hz": 440,
                "ms": 180
            },
            {
                "hz": 587,
                "ms": 180
            },
            {
                "hz": 523,
                "ms": 180
            },
            {
                "hz": 440,
                "ms": 180
            },
            {
                "hz": 392,
                "ms": 180
            },
            {
                "hz": 0,
                "ms": 180
            }
        ]
    },
    {
        "name": "Crystal Base - Signal",
        "notes": [
            {
                "hz": 196,
                "ms": 150
            },
            {
                "hz": 294,
                "ms": 150
            },
            {
                "hz": 392,
                "ms": 300
            },
            {
                "hz": 0,
                "ms": 150
            },
            {
                "hz": 349,
                "ms": 150
            },
            {
                "hz": 294,
                "ms": 150
            },
            {
                "hz": 262,
                "ms": 300
            },
            {
                "hz": 220,
                "ms": 150
            },
            {
                "hz": 330,
                "ms": 150
            },
            {
                "hz": 440,
                "ms": 300
            },
            {
                "hz": 0,
                "ms": 150
            },
            {
                "hz": 392,
                "ms": 150
            },
            {
                "hz": 330,
                "ms": 150
            },
            {
                "hz": 294,
                "ms": 300
            }
        ]
    }
];
function duration(track) {
    return track?.notes.reduce((sum,note)=>sum+note.ms,0) || 0;
}
function toneAt(track, elapsed, loop=false) {
    const total = duration(track);
    if (!total || elapsed >= total && !loop) return null;
    let position = elapsed % total;
    for (const note of track.notes) {
        if (position < note.ms) return note.hz;
        position -= note.ms;
    }
    return null;
}
function selectTone(tracks, musicId, musicMs, effectId, effectMs) {
    const effect = toneAt(tracks[effectId], effectMs);
    if (effect !== null) return {hz:effect, source:'effect'};
    const music = toneAt(tracks[musicId], musicMs, true);
    return music === null ? {hz:0, source:'silence'} : {hz:music, source:'music'};
}
    const api={tracks,duration,toneAt,selectTone};
    if(typeof module==='object'&&module.exports)module.exports=api;
    else root.RobotAudioLab=api;
})(globalThis);
