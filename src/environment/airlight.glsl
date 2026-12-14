// Classic Ferro Yard, linear light before the viewmodel. The compositor
// blends source.rgb + destination.rgb * source.a and preserves destination
// alpha. The depth helper and inverse projection use the bounded depth camera.
uniform mat4 uAirWorld, uAirShadow; // view to world, view to directional shadow UVZ
uniform vec3 uAirSun;               // world direction toward the sun
uniform highp sampler2DShadow tAirShadow; // PCF depth comparison from the world pass
uniform float uAirMode;            // -1 rain, 0 disabled, 1 mist, 2 mist and sun

// Integrate the exponential layer analytically. Starting at the lower end
// avoids overflow on downward views. The limit at a level horizon is finite.
float ferroMeanDensity(float eye, float surface) {
    float rise = abs(surface - eye) * .096;
    float mean = rise < .002 ? 1. - .5 * rise : (1. - exp(-rise)) / rise;
    return exp(-min(eye, surface) * .096) * mean;
}

float ferroLitMist(vec3 viewEnd, float lengthM, float eyeY, float rayY) {
    // Stratify in metres along the visible segment. A directional light has
    // an affine shadow transform, so the march needs only one matrix product.
    float stride = min(lengthM, 46.) / 6.;
    vec3 stepSun = mat3(uAirShadow) * viewEnd * (stride / lengthM);
    float jitter = fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
    vec3 uvz = uAirShadow[3].xyz + stepSun * jitter;
    float altitude = eyeY + rayY * stride * jitter;
    float lit = 0.;
    for (int i = 0; i < 6; ++i) {
        // Fade the edge of the light camera instead of extending the last
        // shadow texel across the horizon. Depth bias is in light UVZ units.
        vec3 margin = min(uvz, 1. - uvz);
        float weight = smoothstep(0., .024, min(margin.x, min(margin.y, margin.z)));
        // Fold the centre of the previous soft bias into the reference
        // depth. The shadow texture compares and bilinearly filters taps.
        float sunlit = texture(tAirShadow, vec3(clamp(uvz.xy, 0., 1.), uvz.z - .000685));
        lit += weight * sunlit * exp2(-.16 * max(0., altitude));
        uvz += stepSun;
        altitude += rayY * stride;
    }
    return 1. - exp(-lit * stride * .011);
}

vec4 ferroAirlight(vec2 uv, float ao) {
    vec4 clearAir = vec4(0., 0., 0., ao);
    if (uAirMode == 0.) return clearAir;
    float depth = depthAt(uv);
    if (depth >= .99999) return clearAir;
    vec4 p = uInvProjection * vec4(uv * 2. - 1., depth * 2. - 1., 1.);
    vec3 viewEnd = p.xyz / max(p.w, .00001);
    float lengthM = length(viewEnd);
    if (lengthM <= 1.5) return clearAir;

    vec3 segment = mat3(uAirWorld) * viewEnd;
    vec3 direction = segment / lengthM;
    float eyeY = uAirWorld[3].y;
    float density = ferroMeanDensity(max(0., eyeY), max(0., eyeY + segment.y));
    // Hand off to the map's existing distance fog at the depth horizon.
    float fade = smoothstep(1.5, 7., lengthM) * (1. - smoothstep(.76 * uFar, uFar, -viewEnd.z));
    float mu = clamp(dot(direction, uAirSun), 0., 1.);
    bool wet = uAirMode < 0.;
    float optical = (.00038 + .00079 * density) * min(54., lengthM) * (wet ? 1.32 : 1.);
    float veil = fade * (1. - exp(-optical));
    vec3 tint = wet ? vec3(.204, .238, .271)
                    : mix(vec3(.195, .216, .312), vec3(.526, .311, .203), pow(mu, 5.2));
    vec3 scatter = tint * veil;
    if (uAirMode > 1.5 && lengthM > 4. && mu > .1 && fade > 0.) {
        float phase = .011 + .033 * mu * mu + .136 * pow(mu, 10.);
        float strength = smoothstep(4., 10., lengthM) * smoothstep(.1, .42, mu);
        float lit = ferroLitMist(viewEnd, lengthM, eyeY, direction.y);
        scatter += vec3(1., .558, .311) * (lit * phase * strength * fade);
    }
    return vec4(scatter, ao * (1. - veil));
}
