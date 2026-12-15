// Old Town diffuse sky reach. All coordinates are centimetres, packed in
// eight 32-bit words per record. Positive Y is up. No imports or allocator.
#![no_std]

use core::slice;

const MAX_POINTS: usize = 22_000;
const MAX_RECTS: usize = 1_024;
const LIMIT: i32 = 500_000;

#[repr(C)]
#[derive(Clone, Copy)]
struct Receiver {
    x: i32, y: i32, z: i32,
    first: u32, count: u32,
    _pad: [u32; 3],
}

#[repr(C)]
#[derive(Clone, Copy)]
struct Plate {
    x0: i32, z0: i32, x1: i32, z1: i32,
    y: i32, removed: u32, intermediate: u32,
    _pad: u32,
}

// X,Z travel for a rise of 256. See tools/studio/daylight.py.
const SLOPES: [(i32, i32); 32] = [
    // BEGIN SLOPES
    (32, 0), (-42, 38), (7, -74), (55, 71),
    (-102, -18), (98, -63), (-34, 125), (-65, -126),
    (145, 53), (-154, 63), (76, -162), (57, 183),
    (-177, -103), (214, -47), (-134, 191), (-32, -246),
    (202, 170), (-281, 12), (212, -211), (-15, 319),
    (-219, -262), (363, 49), (-323, 225), (93, -415),
    (230, 401), (-483, -154), (510, -236), (-244, 584),
    (-247, -687), (778, 409), (-1116, 294), (1099, -1709),
    // END SLOPES
];

fn inside(v: i32) -> bool {
    (-LIMIT..=LIMIT).contains(&v)
}

fn reach(p: &Receiver, plates: &[Plate]) -> u32 {
    let first = p.first as usize;
    let count = p.count as usize;
    if !inside(p.x) || !inside(p.y) || !inside(p.z) {
        return 0;
    }

    // Slice twice so even an invalid first+count sum cannot wrap.
    let Some(cluster) = plates.get(first..).and_then(|rest| rest.get(..count)) else {
        return 0;
    };
    let mut roof_changed = false;
    for b in cluster {
        if !inside(b.y) || b.removed > 1 || b.intermediate > 1
            || b.x0 >= b.x1 || b.z0 >= b.z1
            || !inside(b.x0) || !inside(b.x1) || !inside(b.z0) || !inside(b.z1) {
            return 0;
        }
        roof_changed |= b.removed == 1 && b.intermediate == 0 && b.y > p.y;
    }
    if !roof_changed {
        return 0;
    }

    let mut exposed = 0;
    'ray: for &(dx, dz) in &SLOPES {
        let mut opened = false;
        for b in cluster {
            let rise = b.y - p.y;
            if rise <= 0 {
                continue;
            }
            // Keep all eight fractional bits, including at shared edges.
            // 256 * 500000 + 1709 * 1000000 fits in a signed 32-bit word.
            let x = 256 * p.x + dx * rise;
            let z = 256 * p.z + dz * rise;
            if x >= 256 * b.x0 && x <= 256 * b.x1 && z >= 256 * b.z0 && z <= 256 * b.z1 {
                if b.removed == 0 {
                    continue 'ray;
                }
                // A ray leaving through the side after crossing a missing
                // landing has not reached a new opening in the roof.
                opened |= b.intermediate == 0;
            }
        }
        // Rays clear before the change already contribute to the static bake.
        exposed += opened as u32;
    }
    exposed
}

// The browser fills two separate 32-byte record arrays. Use fixed memory
// so JS typed array views remain valid between successive calls.
static mut POINTS: [Receiver; MAX_POINTS] = [Receiver {
    x: 0, y: 0, z: 0, first: 0, count: 0, _pad: [0; 3],
}; MAX_POINTS];
static mut RECTS: [Plate; MAX_RECTS] = [Plate {
    x0: 0, z0: 0, x1: 0, z1: 0, y: 0, removed: 0, intermediate: 0, _pad: 0,
}; MAX_RECTS];
static mut OUTPUT: [u32; MAX_POINTS] = [0; MAX_POINTS];

#[no_mangle]
pub extern "C" fn points() -> usize { (&raw mut POINTS) as usize }
#[no_mangle]
pub extern "C" fn rects() -> usize { (&raw mut RECTS) as usize }
#[no_mangle]
pub extern "C" fn output() -> usize { (&raw mut OUTPUT) as usize }

#[no_mangle]
pub extern "C" fn run(point_count: usize, rect_count: usize) -> u32 {
    if point_count > MAX_POINTS || rect_count > MAX_RECTS {
        return 0;
    }
    // SAFETY: separate statics, bounds checked above, and no threads,
    // imports or callbacks that could change the buffers during execution.
    let (receivers, plates, counts) = unsafe {
        (slice::from_raw_parts((&raw const POINTS).cast::<Receiver>(), point_count),
         slice::from_raw_parts((&raw const RECTS).cast::<Plate>(), rect_count),
         slice::from_raw_parts_mut((&raw mut OUTPUT).cast::<u32>(), point_count))
    };
    for (receiver, count) in receivers.iter().zip(counts) {
        *count = reach(receiver, plates);
    }
    1
}

#[panic_handler]
fn fail(_: &core::panic::PanicInfo) -> ! { core::arch::wasm32::unreachable() }
