// Vellara pensione, open walnut key press. All dimensions in millimetres.
// Back face at Z=0. Front and worn bevel face the room along +Z.
// Override these parameters in the Customizer or with openscad -D.

/* [Casting] */
plate_width = 26;     // [24:1:30]
plate_height = 64;    // [60:1:72]
stock = 3.2;          // [3:0.1:4]
bevel = 1;            // [0.7:0.1:1.2]
/* [Mounting] */
hole_pitch = 44;      // [42:1:46]
screw_bore = 3.2;     // [3:0.1:3.6]
head_diameter = 6;    // [5.8:0.1:6.2]
ward_diameter = 8;    // [7:0.5:9]

/* [Hidden] */
$fn = 20;
overlap = 0.1;
sink = (head_diameter - screw_bore)/2;
assert(stock-sink >= 1.2, "Retain a straight shank beneath the countersink");
assert((plate_height-hole_pitch-head_diameter)/2 > bevel+2, "Insufficient tip margin");
assert(plate_width >= 24 && plate_height >= 60, "Keep the rolled lip clear of the field");

// Reflect a quadrant of the scalloped casting about both centre lines.
// Mirror the coordinates, keeping a single point at each axis crossing.
module casting() {
    q = [[13,0],[13,4],[12.5,6.5],[11,9],[9,11],[8,13],[8,15],
         [7,15.5],[6.6,16.4],[6.6,18],[7.5,19.5],[8,21],[8,23],
         [7.5,24.5],[6.5,26],[5,27],[3.5,27.5],[3.5,28.5],[1.5,32],[0,32]];
    n = len(q)-1;
    scale([plate_width/26,plate_height/64]) polygon(concat(
        [for(i=[0:n-1]) q[i]],
        [for(i=[n:-1:1]) [-q[i].x,q[i].y]],
        [for(i=[0:n-1]) -q[i]],
        [for(i=[n:-1:1]) [q[i].x,-q[i].y]]
    ));
}

module fastener() {
    translate([0,0,-overlap]) cylinder(d=screw_bore,h=stock+2*overlap);
    // A 90 degree cone. Overshoot preserves the nominal diameter at the face.
    translate([0,0,stock-sink])
        cylinder(d1=screw_bore,d2=head_diameter+2*overlap,h=sink+overlap);
}

module lock_opening() {
    translate([0,0,stock-0.55]) linear_extrude(0.55+overlap)
        hull() {
            translate([0,4]) circle(d=15);
            translate([0,-8]) circle(d=10);
        }
    translate([0,0,-overlap]) linear_extrude(stock+2*overlap)
        union() {
            translate([0,4]) circle(d=ward_diameter);
            polygon([[-1.35,3],[-2.6,-10],[2.6,-10],[1.35,3]]);
        }
}

color([0.76,0.51,0.26]) difference() {
    union() {
        linear_extrude(stock-bevel) casting();
        translate([0,0,stock-bevel])
            linear_extrude(height=bevel,slices=1,scale=[1-2*bevel/plate_width,1-2*bevel/plate_height])
                casting();
    }
    lock_opening();
    for(side=[-1,1]) translate([0,side*hole_pitch/2,0]) fastener();
}
