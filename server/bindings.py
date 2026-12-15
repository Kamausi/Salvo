"""Map the match host's C declarations to the active wasm2c export signatures."""
import hashlib
from pathlib import Path
import re


# Buffer lengths in 32-bit floats. The snapshot ABI supplies the fixed lengths.
BUFFER = {
    "sim_state": 40, "sim_ks": 24, "sim_flags": 12, "sim_mode": 32,
    "sim_tags": 32 * 4, "sim_nades": 24 * 6, "sim_zones": 12 * 6,
    "sim_ents": 32 * 24, "sim_move_buf": 33, "sim_forts": 48,
    "sim_hold_roles": 16, "sim_events": 512 * 8, "sim_events_view": 512 * 8,
}
WASM_TYPE = {"void": "void", "float*": "u32", "int": "u32", "unsigned": "u32", "float": "f32"}


def generate(source, header):
    declarations = source.split('extern "C" {', 1)[1].split('}', 1)[0].strip()
    seen = set()
    for declaration in dict.fromkeys(declarations.splitlines()):
        ret, name, args = re.fullmatch(r'(\w+\*?) (sim_\w+)\(([^)]*)\);', declaration).groups()
        params = [pair.split() for pair in args.split(",") if pair.strip()]
        sig = "".join(", " + WASM_TYPE[t] for t, _ in params)
        expected = f"{WASM_TYPE[ret]} w2c_salvo_{name}(w2c_salvo*{sig});"
        if expected not in header:
            raise ValueError(f"Incompatible simulation export. Expected {expected}")
        values = "".join(", " + v for _, v in params)
        call = f"w2c_salvo_{name}(simulation(){values})"
        if ret == "float*":
            call = f"buffer({call}, {BUFFER[name]})"
            seen.add(name)
        prefix = "" if ret == "void" else "return "
        yield f'{declaration[:-1]} {{ {prefix}{call}; }}\n'
    if seen != BUFFER.keys():
        raise ValueError("Host buffer contract changed")


if __name__ == '__main__':
    bindings = generate(Path('match_server.cpp').read_text(), Path('simulation.h').read_text())
    Path('bindings.inc').write_text(''.join(bindings))
    sha = hashlib.sha256(Path('simulation.wasm').read_bytes()).hexdigest()
    Path('fingerprint.h').write_text(f'#define SIM_SHA256 "{sha}"\n')
    print(f"Classic sim.wasm SHA-256 {sha}")
