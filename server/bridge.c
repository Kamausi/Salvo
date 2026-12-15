// One module per process, owned by the match thread. Keep WABT's C-only
// runtime header in this translation unit, separate from the C++ host.
#include "simulation.h"
#include <stdio.h>
#include <stdlib.h>

#if __BYTE_ORDER__ != __ORDER_LITTLE_ENDIAN__
#error "SALVO snapshots require a little-endian host"
#endif
_Static_assert(sizeof(int) == 4 && sizeof(float) == 4, "Expected 32-bit int and float");

static w2c_salvo instance;

static void shutdown_simulation(void) {
    wasm2c_salvo_free(&instance);
    wasm_rt_free();
}

static w2c_salvo* simulation(void) {
    static int initialized;
    if (!initialized) {
        wasm_rt_init();
        wasm2c_salvo_instantiate(&instance);
        atexit(shutdown_simulation);
        initialized = 1;
    }
    return &instance;
}

static float* buffer(u32 offset, size_t count) {
    wasm_rt_memory_t* mem = w2c_salvo_memory(simulation());
    if (!offset || offset % _Alignof(float) || offset > mem->size ||
        count > (mem->size - offset) / sizeof(float)) {
        fputs("Invalid simulation buffer range\n", stderr);
        abort();
    }
    return (float*)(mem->data + offset);
}

#include "bindings.inc"
