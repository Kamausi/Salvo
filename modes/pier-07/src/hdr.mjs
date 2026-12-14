import { HalfFloatType, RGBAFormat } from '../vendor/three.module.min.js';

// Explicit opt-in presentation on a second, pointer-transparent canvas. Keep the
// normal WebGL2 path running underneath for display changes and GPU loss. This
// reads the raw scene before post.mjs and uses its own static exposure/shoulder.
// WebGL2 and WebGPU don't share this texture. The synchronous copy costs 8 B/px
// each way, so don't enable it automatically or count it as a fast path.
const shader = /* wgsl */ `
@group(0) @binding(0) var scene: texture_2d<f32>;
@group(0) @binding(1) var<uniform> exposure: vec4f;

@vertex fn vertex(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
    let p = array(vec2f(-1., -1.), vec2f(3., -1.), vec2f(-1., 3.));
    return vec4f(p[i], 0., 1.);
}

@fragment fn fragment(@builtin(position) p: vec4f) -> @location(0) vec4f {
    // readPixels starts at the bottom left. WebGPU's top row is y=0.
    let ij = vec2i(i32(p.x), i32(textureDimensions(scene).y) - 1 - i32(p.y));
    let x = clamp(textureLoad(scene, ij, 0).rgb * exposure.x, vec3f(0.), vec3f(1000.));
    // Match the SDR filmic midtones, with a smooth shoulder for bright sky,
    // practicals and sun glints up to four times reference white.
    let film = (x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14);
    let luma = dot(film, vec3f(.2126, .7152, .0722));
    let tint = mix(vec3f(.94, 1., 1.04), vec3f(1.033, 1., .955), smoothstep(.12, .78, luma));
    let h = max(x - .8, vec3f(0.));
    let display = mix(vec3f(luma), film, .96) * tint + 3. * h * h / (h * h + 6. * h + 4.);
    // Canvas colorSpace 'srgb' tags the numeric values for compositing. The
    // floating-point attachment doesn't perform the transfer function for us.
    let linear = min(display, vec3f(4.));
    let srgb = select(1.055 * pow(linear, vec3f(1. / 2.4)) - .055, 12.92 * linear,
                      linear <= vec3f(.0031308));
    return vec4f(srgb, 1.);
}`;

/**
 * Verify over HTTPS or localhost. On SDR this returns null and leaves WebGL
 * visible. On an HDR display check a bright sun glint, resize the window,
 * then move to an SDR display or call dispose(). The overlay must disappear
 * and the WebGL view and controls remain usable. A failed present returns false.
 */
export async function createHDR(canvas, width, height) {
    canvas.style.visibility = 'hidden';
    canvas.style.pointerEvents = 'none';
    const display = globalThis.matchMedia?.('(dynamic-range: high)');
    if (!globalThis.isSecureContext || !globalThis.navigator?.gpu || !display?.matches) return null;

    const gain = new Float32Array(4);
    const format = 'rgba16float';
    let device, context, pipeline, texture, uniforms, bindings, pixels;
    let disposed = false;

    function dispose() {
        if (disposed) return;
        disposed = true;
        canvas.style.visibility = 'hidden';
        display.removeEventListener('change', dispose);
        device?.removeEventListener('uncapturederror', fail);
        context?.unconfigure();
        texture?.destroy();
        uniforms?.destroy();
        device?.destroy();
        pixels = null;
    }

    function fail(reason) {
        if (!disposed) console.warn('HDR unavailable. Using WebGL output.', reason?.error ?? reason);
        dispose();
        return false;
    }

    function resize(w, h) {
        if (disposed) return false;
        const max = device.limits.maxTextureDimension2D;
        if (!Number.isInteger(w) || !Number.isInteger(h) || w < 1 || h < 1 || w > max || h > max)
            return fail('Invalid HDR target dimensions');
        if (texture && texture.width === w && texture.height === h) return true;
        try {
            canvas.style.visibility = 'hidden';
            canvas.width = w;
            canvas.height = h;
            pixels = new Uint16Array(w * h * 4);
            texture?.destroy();
            texture = device.createTexture({
                size: [w, h], format,
                usage: GPUTextureUsage.COPY_DST | GPUTextureUsage.TEXTURE_BINDING
            });
            bindings = device.createBindGroup({
                layout: pipeline.getBindGroupLayout(0),
                entries: [
                    { binding: 0, resource: texture.createView() },
                    { binding: 1, resource: { buffer: uniforms } }
                ]
            });
            return true;
        } catch (e) { return fail(e); }
    }

    function present(renderer, target) {
        if (disposed) return false;
        if (!display.matches || !target?.isWebGLRenderTarget ||
            target.texture.format !== RGBAFormat || target.texture.type !== HalfFloatType)
            return fail('HDR requires a linear RGBA16F WebGL target and HDR display');
        const { width: w, height: h } = target;
        if (!resize(w, h)) return false;
        try {
            const gl = renderer.getContext();
            if (gl.isContextLost()) return fail('WebGL context lost');
            renderer.readRenderTargetPixels(target, 0, 0, w, h, pixels);
            if (gl.getError() !== gl.NO_ERROR) return fail('Half-float readback unavailable');
            device.queue.writeTexture({ texture }, pixels, { bytesPerRow: 8 * w }, [w, h]);
            gain[0] = renderer.toneMappingExposure ?? 1;
            device.queue.writeBuffer(uniforms, 0, gain);
            const encoder = device.createCommandEncoder();
            const pass = encoder.beginRenderPass({
                colorAttachments: [{
                    view: context.getCurrentTexture().createView(),
                    loadOp: 'clear', storeOp: 'store'
                }]
            });
            pass.setPipeline(pipeline);
            pass.setBindGroup(0, bindings);
            pass.draw(3);
            pass.end();
            device.queue.submit([encoder.finish()]);
            canvas.style.visibility = 'visible';
            return true;
        } catch (e) { return fail(e); }
    }

    try {
        context = canvas.getContext('webgpu');
        if (!context?.getConfiguration) return null;
        const adapter = await navigator.gpu.requestAdapter();
        if (!adapter) return null;
        device = await adapter.requestDevice();
        device.lost.then(fail);
        device.addEventListener('uncapturederror', fail);
        device.pushErrorScope('validation');
        context.configure({
            device, format, colorSpace: 'srgb', alphaMode: 'opaque',
            toneMapping: { mode: 'extended' }
        });
        const configuration = context.getConfiguration();
        if (configuration?.toneMapping?.mode !== 'extended' || configuration.format !== format) {
            dispose();
            return null;
        }
        const module = device.createShaderModule({ code: shader });
        pipeline = await device.createRenderPipelineAsync({
            layout: 'auto',
            vertex: { module, entryPoint: 'vertex' },
            fragment: { module, entryPoint: 'fragment', targets: [{ format }] }
        });
        uniforms = device.createBuffer({
            size: gain.byteLength, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST
        });
        const ready = resize(width, height);
        const error = await device.popErrorScope();
        if (error) throw error;
        if (!ready || disposed || !display.matches) {
            dispose();
            return null;
        }
        display.addEventListener('change', dispose);
        return { resize, present, dispose };
    } catch (e) {
        fail(e);
        return null;
    }
}
