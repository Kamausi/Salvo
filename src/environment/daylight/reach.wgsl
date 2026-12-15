// Old Town diffuse sky reach. Match reach.rs exactly, including signed
// centimetres, 32-byte strides and closed edges between adjacent plates.
struct Receiver {
    position: vec3i,
    first: u32,
    count: u32,
    // Storage alignment rounds the record up to 32 bytes.
}

struct Plate {
    bounds: vec4i, // x0, z0, x1, z1
    y: i32,
    removed: u32,
    intermediate: u32, // 0 roof, 1 floor or landing
}

@group(0) @binding(0) var<storage, read> points: array<Receiver>;
@group(0) @binding(1) var<storage, read> rects: array<Plate>;
@group(0) @binding(2) var<storage, read_write> output: array<u32>;

// X,Z travel for a rise of 256. See tools/studio/daylight.py.
const SLOPES = array<vec2i, 32>(
    // BEGIN SLOPES
    vec2i(32, 0), vec2i(-42, 38), vec2i(7, -74), vec2i(55, 71),
    vec2i(-102, -18), vec2i(98, -63), vec2i(-34, 125), vec2i(-65, -126),
    vec2i(145, 53), vec2i(-154, 63), vec2i(76, -162), vec2i(57, 183),
    vec2i(-177, -103), vec2i(214, -47), vec2i(-134, 191), vec2i(-32, -246),
    vec2i(202, 170), vec2i(-281, 12), vec2i(212, -211), vec2i(-15, 319),
    vec2i(-219, -262), vec2i(363, 49), vec2i(-323, 225), vec2i(93, -415),
    vec2i(230, 401), vec2i(-483, -154), vec2i(510, -236), vec2i(-244, 584),
    vec2i(-247, -687), vec2i(778, 409), vec2i(-1116, 294), vec2i(1099, -1709),
    // END SLOPES
);

fn reach(p: Receiver) -> u32 {
    let n = arrayLength(&rects);
    if (n > 1024u || p.first > n || p.count > n - p.first ||
        any(p.position < vec3i(-500000)) || any(p.position > vec3i(500000))) {
        return 0u;
    }

    let end = p.first + p.count;
    var roofChanged = false;
    for (var i = p.first; i < end; i++) {
        let b = rects[i];
        if (b.y < -500000 || b.y > 500000 || b.removed > 1u || b.intermediate > 1u ||
            any(b.bounds.xy >= b.bounds.zw) ||
            any(b.bounds < vec4i(-500000)) || any(b.bounds > vec4i(500000))) {
            return 0u;
        }
        roofChanged = roofChanged || (b.removed == 1u && b.intermediate == 0u && b.y > p.position.y);
    }
    if (!roofChanged) {
        return 0u;
    }

    var exposed = 0u;
    for (var ray = 0u; ray < 32u; ray++) {
        var opened = false;
        for (var i = p.first; i < end; i++) {
            let b = rects[i];
            let rise = b.y - p.position.y;
            if (rise <= 0) {
                continue;
            }
            // 256 * 500000 + 1709 * 1000000 fits in i32.
            let xz = 256 * p.position.xz + SLOPES[ray] * rise;
            if (all(xz >= 256 * b.bounds.xy) && all(xz <= 256 * b.bounds.zw)) {
                if (b.removed == 0u) {
                    opened = false;
                    break;
                }
                // A missing landing alone cannot open a path through a roof.
                opened = opened || b.intermediate == 0u;
            }
        }
        exposed += select(0u, 1u, opened);
    }
    return exposed;
}

@compute @workgroup_size(64)
fn main(@builtin(global_invocation_id) id: vec3u) {
    let n = arrayLength(&points);
    if (n > 22000u || id.x >= n || id.x >= arrayLength(&output)) {
        return;
    }
    output[id.x] = reach(points[id.x]);
}
