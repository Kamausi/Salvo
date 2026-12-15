"""Pack Pier's environment modules for Classic's offline, non-module script.

All scene builders, shaders, scatter math and grading come from the waterfront
entry point. Leave out the standalone asset loader, controls and extra renderer.
No additional Three.js instance, import map or dynamic evaluation is needed.
"""
from base64 import b64encode
from pathlib import Path
import re

PIER = Path(__file__).resolve().parents[2] / "modes/pier-07"
IMPORT = re.compile(r"^import (.+?) from '(.+?)';$", re.M)
EXPORT = re.compile(r"^export (?:const|function) (\w+)", re.M)


def source(name):
    text = (PIER / "src" / (name + ".mjs")).read_text(encoding="utf-8")
    # The synchronous client supplies texture arrays and invokes the worker's
    # seed function directly when building a world, as in Pier's local fallback.
    if name == "surfaces":
        text = text[:text.index("const fetchAsset=")] + text[text.index("const uniform=value=>"):]
    elif name == "scatter":
        text = text[:text.index("async function distribute(")] + text[text.index("export function scatterFaces("):]
    elif name == "debris-worker":
        text = text[:text.index("if(typeof WorkerGlobalScope")]
    elif name == "engine":
        text = text[:text.index("export async function engine(")]
    return text


def build():
    modules = {}
    visiting = set()

    def include(name):
        if name in modules:
            return
        if name in visiting or not re.fullmatch(r"[a-z-]+", name):
            raise ValueError(f"Unexpected Pier dependency: {name}")
        visiting.add(name)
        text = source(name)

        def link(match):
            binding, path = match.groups()
            if path == "./resources.mjs":
                return ""
            if path == "../vendor/three.module.min.js":
                if binding == "* as THREE":
                    return ""
                return "const " + ("T" if binding == "* as T" else binding) + "=THREE;"
            dep = path.removeprefix("./").removesuffix(".mjs")
            include(dep)
            # The client calls the pure scatter and radiance functions itself.
            if name == "engine":
                if dep == "scatter":
                    return ""
                if dep == "surfaces":
                    binding = "{makeWorld,makeEnvironment}"
            return f"const {binding}=pier['{dep}'];"

        code = IMPORT.sub(link, text)
        names = ",".join(EXPORT.findall(code))
        code = re.sub(r"^export (?=const |function )", "", code, flags=re.M)
        if not names or re.search(r"^\s*(?:import|export)\b|</script", code, re.M | re.I):
            raise ValueError(f"Unsupported syntax in Pier module {name}")
        modules[name] = f"pier['{name}']=(()=>{{\n{code}\nreturn {{{names}}};\n}})();"
        visiting.remove(name)

    include("engine")
    result = ["const pier={};", *modules.values()]
    for name in ("lightmap", "probes"):
        encoded = b64encode((PIER / "assets" / f"{name}.bin").read_bytes()).decode("ascii")
        result.append(f"pier.{name}='{encoded}';")
    result.append("return pier;")
    return "\n".join(result)
