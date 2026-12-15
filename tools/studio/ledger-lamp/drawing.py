"""Draft and independently check the Vellara ledger lamp, in mm. See CAD.md."""
import argparse
import json
import math
import struct
from pathlib import Path

import ezdxf
from ezdxf.math import convex_hull_2d
import numpy as np
from omnicad import dxf, intake, oqa, records

# Reviewed limits, independent of the GLB. +X towards ledger, +Z towards reader.
# vellara-furnishings.js account(), shelves() and tools/test_vellara_books.cjs.
U, Z = -311, 176
BOOK, LEDGER = -390 - U, -203 - U  # approved stock envelopes
# vellara-ledger.js set() and paper(), checked on the rendered desk vertices
# by test_vellara_books.cjs. The raised sheet defines the vertical envelope.
BOARD = -101 - 99 - 1  # centre, board half-width and bevel
PAGE = -.6 - 194       # gutter and sheet width
LEDGER_HEIGHT = 42.375
LIP = 1433 + 24 - 13 - 6 - 910
SOURCE = "Harp Gallery 39110 (9 in shade, 15 in height), adapted Construct ledger lamp"
ROOM = "Vellara account counter and book envelope, tools/test_vellara_books.cjs"
PX, PY = 891, 392  # plan centre in drawing coordinates
FRONT, SIDE, Y = 115, 577, 52


def require(ok, why):
    if not ok:
        raise ValueError(why)


def parts(path):
    """Read the unmerged Construct GLB, rejecting transforms other than its X hinge."""
    data = path.read_bytes()
    magic, version, size, n, kind = struct.unpack_from("<4sIII4s", data)
    require((magic, version, size, kind) == (b"glTF", 2, len(data), b"JSON"), "Expected GLB 2")
    g = json.loads(data[20:20+n])

    def read(index, typ):
        a = g["accessors"][index]
        b = g["bufferViews"][a["bufferView"]]
        require(a["componentType"] == 5126 and a["type"] == typ and "sparse" not in a
                and "byteStride" not in b and b["buffer"] == 0, "Expected tightly packed floats")
        off = 28 + n + b.get("byteOffset", 0) + a.get("byteOffset", 0)
        cols = 3 if typ == "VEC3" else 4
        v = np.frombuffer(data, "<f4", a["count"]*cols, off).reshape(-1, cols).astype(float)
        require(np.isfinite(v).all(), "Non-finite GLB data")
        return v

    clip, = [a for a in g["animations"] if a["name"] == "open"]
    hinges, model = {}, {}
    for channel in clip["channels"]:
        node = channel["target"]["node"]
        sampler = clip["samplers"][channel["sampler"]]
        q = read(sampler["output"], "VEC4")
        angles = np.degrees(2*np.arctan2(q[:, 0], q[:, 3]))
        require(channel["target"]["path"] == "rotation" and sampler["interpolation"] == "LINEAR"
                and np.allclose(q[:, 1:3], 0) and np.allclose(np.linalg.norm(q, axis=1), 1)
                and np.all(np.diff(angles) <= 0) and np.allclose(angles[[0, -1]], [0, -15]),
                "Expected a monotone 15 degree opening about X")
        hinges[node] = float(angles[-1])

    def visit(i, origin, moving=False):
        node = g["nodes"][i]
        require(not {"rotation", "scale", "matrix", "skin"}.intersection(node), "Unexpected transform")
        point = origin + 1000*np.array(node.get("translation", [0, 0, 0]))
        if i in hinges:
            require(np.allclose(point, [175, 337, 0]), "Hinge displaced")
            moving = True
        if "mesh" in node:
            name = node["name"].removesuffix(":mesh")
            require(moving == (name in {"socket", "shade", "opal"}) and name not in model,
                    f"Unexpected assembly at {name}")
            prim, = g["meshes"][node["mesh"]]["primitives"]
            model[name] = point + 1000*read(prim["attributes"]["POSITION"], "VEC3")
        for child in node.get("children", []):
            visit(child, point, moving)

    for i in g["scenes"][g["scene"]]["nodes"]:
        visit(i, np.zeros(3))
    require(len(hinges) == 3 and len(model) == 15, "Incomplete lamp")
    return model, math.radians(min(hinges.values()))


def measure(p, theta):
    base, shade = p["foot"], p["shade"]
    rest = np.vstack(list(p.values()))
    check_radius = np.linalg.norm(base[:, [0,2]], axis=1).max()
    moving = np.vstack([shade, p["opal"], p["socket"]])
    dy, dz = moving[:, 1]-337, moving[:, 2]
    # For each vertex maximize a*cos(t)+b*sin(t) over the whole rotation,
    # including a stationary point between animation keys where applicable.
    def peak(a, b):
        t = np.arctan2(b, a)
        end = a*math.cos(theta) + b*math.sin(theta)
        return float(np.maximum.reduce([a, end, np.where((theta<t)&(t<0), np.hypot(a, b), a)]).max())

    checks = {}
    def check(key, value, target):
        require(abs(value-target) < .01, f"{key} measured {value}, expected {target}")
        checks[key] = round(float(value), 4)

    check("foot_radius", check_radius, 72.5)
    for i in (0, 2):
        check(f"base_min_{'xz'[i//2]}", base[:, i].min(), -72.5)
        check(f"base_max_{'xz'[i//2]}", base[:, i].max(), 72.5)
    check("contact", rest[:, 1].min(), 0)
    check("height", rest[:, 1].max(), 381)
    check("shade_width", np.ptp(shade[:, 0]), 228.6)
    check("shade_offset", (shade[:, 0].min()+shade[:, 0].max())/2, 175)
    check("shade_depth", np.ptp(shade[:, 2]), 140)
    check("shade_and_opal_rise", np.ptp(moving[:, 1]), 76)
    check("tilt_degrees", math.degrees(theta), -15)
    check("shelf_rest", LIP-rest[:, 1].max(), 147)
    check("worst_books", base[:, 0].min()-BOOK, 6.5)
    check("ledger_limit", LEDGER-base[:, 0].max(), 35.5)
    require(LEDGER+U <= BOARD < PAGE, "Ledger outside approved envelope")
    high, low = 337+peak(dy, -dz), 337-peak(-dy, dz)
    gaps = dict(shelf=LIP-high, reader=400-Z-peak(dz, dy), wall_reveal=Z-46-peak(-dz, -dy),
                book_side=moving[:, 0].min()-BOOK, above_ledger=low-LEDGER_HEIGHT,
                ledger_board=BOARD-U-base[:, 0].max(), ledger_page=PAGE-U-base[:, 0].max())
    require(min(gaps.values()) > 0, "Counter clearance failed")
    return dict(measured=checks, sweep_clearance_mm={k:round(float(v), 4) for k,v in gaps.items()})


def manifest(p, theta, clearance):
    layers = dict(LAMP={"weight":35}, COUNTER={"color":8,"weight":25},
                  SWING={"color":24,"weight":25,"linetype":"DASHED"},
                  NOTES={"color":156,"weight":25}, DIMS={"color":96,"weight":18})
    entities = []
    def add(key, kind, layer, **params):
        entities.append(dict(id=key, type=kind, layer=layer, source=ROOM if layer=="COUNTER" else SOURCE,
                             **params))

    def dim(key, start, end, at, expected, vertical=False):
        add(key, "linear_dimension", "DIMS", start=start, end=end, base=at,
            angle=90 if vertical else 0, expected=expected)

    def note(key, x, y, text, height=6):
        add(key, "text", "NOTES", insert=[x,y], text=text, height=height)

    def profile(key, v, axis, offset, layer="LAMP"):
        xy = np.round(v[:, [axis, 1]] + [offset, Y], 2)
        # Preserve the turned profiles and chain beads at their actual ring heights.
        if key.split("-", 1)[1] in {"foot","socle","neck","pull","chain"}:
            rows = [(y, xy[xy[:, 1] == y, 0]) for y in np.unique(xy[:, 1])]
            outline = [[xs.min(),y] for y,xs in rows]
            outline += [[xs.max(),y] for y,xs in reversed(rows) if np.ptp(xs) > .01]
        else:
            outline = [list(q) for q in convex_hull_2d(map(tuple, xy))[:-1]]
        add(key, "polyline", layer, closed=True, points=outline)

    note("a", 20, 650, "01   /   FRONT", 10)
    note("b", 426, 650, "02   /   PIVOT", 10)
    note("c", 757, 650, "03   /   COUNTER", 10)
    note("scale", 20, 624, "Little Square    /    Bookseller's counter    /    Dimensions in mm")
    note("tilt", 426, 624, "Dashed outline    /    15 degree lift")
    note("minimum", 458, 520, f"Shelf gap throughout travel    /    {clearance:.2f} min")
    note("limits", 757, 624, "Plan detail    /    Limiting stock envelopes")
    for name, v in p.items():
        profile("front-"+name, v, 0, FRONT)
        if name not in ("chain","pull","chain-eye"):
            profile("side-"+name, v, 2, SIDE)
    c, s = math.cos(theta), math.sin(theta)
    for name in ("shade", "opal"):
        v = p[name]-[175,337,0]
        profile("open-"+name, v@np.array([[1,0,0],[0,c,s],[0,-s,c]])+[175,337,0], 2, SIDE, "SWING")
    add("hinge", "circle", "LAMP", center=[SIDE,Y+337], radius=6)
    add("table", "line", "COUNTER", start=[31,Y], end=[370,Y])
    add("depth", "line", "COUNTER", start=[SIDE-Z,Y], end=[SIDE-Z+400,Y])
    add("shelf", "polyline", "COUNTER", closed=True,
        points=[[SIDE-Z+x,Y+y] for x,y in ((19.5,530),(136,530),(136,LIP),(150,LIP),(150.5,564),(19.5,564))])
    dim("height", [FRONT-68,Y], [FRONT+97,Y+381], [16,Y], 381, True)
    dim("width", [FRONT+60.7,Y+309], [FRONT+289.3,Y+309], [FRONT,296], 228.6)
    dim("foot", [FRONT-72.5,Y+4], [FRONT+72.5,Y+4], [FRONT,21], 145)
    dim("offset", [FRONT,Y+337], [FRONT+175,Y+381], [FRONT,499], 175)
    dim("shelf-gap", [SIDE+36,Y+381], [SIDE-Z+150,Y+LIP], [702,Y], 147, True)
    dim("pivot", [SIDE,Y], [SIDE,Y+337], [702,Y], 337, True)
    dim("glass", [SIDE-70,Y+309], [SIDE+70,Y+309], [SIDE,307], 140)
    dim("desk", [SIDE-Z,Y], [SIDE-Z+400,Y], [SIDE,21], 400)
    add("pad", "circle", "LAMP", center=[PX,PY], radius=72.5)
    for key, x, y, edge, h in (("back",758,PY+Z,1060,0), ("edge",758,PY+Z-400,1060,0),
                             ("book",PX+BOOK,PY+Z-255,PX+BOOK,212.5),
                             ("ledger",PX+LEDGER,PY+Z-375,PX+LEDGER,238)):
        add(key, "line", "COUNTER", start=[x,y], end=[edge,y+h])
    dim("book-gap", [PX+BOOK,PY], [PX-72.5,PY], [PX,513], 6.5)
    dim("ledger-gap", [PX+72.5,PY], [PX+LEDGER,PY], [PX,272], 35.5)
    note("stock", 760, 390, "BOOKS")
    note("journal", 1007, 390, "LEDGER")
    note("reader", 758, 149, "Reader side")
    note("plan", 758, 106, "Base centre from rear    /    176")
    note("position", 758, 86, "Base left of counter centre    /    311")
    note("caption", 20, 590, "Green cased glass and brass    /    Art placement only")
    req = []
    for tag, keys, text, source in (
        ("01","front-shade front-foot height width foot offset","Rest shape and placement",SOURCE),
        ("02","side-shade open-shade open-opal hinge pivot glass","Shade travel and depth",SOURCE),
        ("03","pad ledger book book-gap ledger-gap shelf shelf-gap desk","Fit within the counter",ROOM)):
        req.append(dict(id=tag,scope="required",source=source,statement=text,entities=keys.split()))
    return dict(version=1, units="mm", title="VELLARA    /    Ledger lamp", drawing_id="OT-15-L1",
                sheet=dict(size_mm=[594,420],scale_denominator=2,view_center=[545,344]),
                layers=layers, entities=entities, requirements=req)


def readback(doc):
    """Read model geometry itself. Dimension labels may stay unchanged after a bad edit."""
    ids = dxf.indexed(doc.modelspace())
    pad = ids["pad"].dxf
    x, r = pad.center.x, pad.radius
    shade = np.array(ids["front-shade"].get_points("xy"))
    shelf = np.array(ids["shelf"].get_points("xy"))
    dims = {k:round(float(v.get_measurement()), 3) for k,v in ids.items() if v.dxftype()=="DIMENSION"}
    side = np.array(ids["side-shade"].get_points("xy"))
    hinge = ids["hinge"].dxf.center
    foot = np.array(ids["front-foot"].get_points("xy"))
    values = {"glass":np.ptp(side[:,0]), "pivot":hinge.y-ids["depth"].dxf.start.y,
              "desk":ids["depth"].dxf.end.x-ids["depth"].dxf.start.x,
              "offset":(shade[:,0].min()+shade[:,0].max()-foot[:,0].min()-foot[:,0].max())/2,
              "height":shade[:,1].max()-ids["table"].dxf.start.y, "width":np.ptp(shade[:,0]),
              "foot":2*r, "book-gap":x-r-ids["book"].dxf.start.x,
              "ledger-gap":ids["ledger"].dxf.start.x-x-r, "shelf-gap":shelf[:,1].min()-shade[:,1].max()}
    require(values.keys() == dims.keys(), "Missing or unmeasured dimensions")
    errors = [k for k,v in values.items() if v <= 0 or abs(v-dims[k]) > .01]
    return dict(dimensions_mm=dims, measured_mm={k:round(float(v),3) for k,v in values.items()},
                failed=errors)


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("glb", type=Path)
    cli.add_argument("out", type=Path)
    args = cli.parse_args()
    out = args.out
    src = records.digest(args.glb)
    p, theta = parts(args.glb)
    evidence = measure(p, theta)
    job = manifest(p, theta, evidence["sweep_clearance_mm"]["shelf"])
    out.mkdir(parents=True)
    drawing = out/"lamp.dxf"
    records.write_json(out/"manifest.json", job)
    dxf.save_new(dxf.build(job), drawing)
    audit = dxf.audit(ezdxf.readfile(drawing), job)
    qa = oqa.inspect(drawing, mode="light", domain="mechanical", job=job)
    records.write_json(out/"oqa.json", qa)
    doc = ezdxf.readfile(drawing)
    read = readback(doc)
    require(records.clean(audit) and not qa["coverage"].get("failed") and not read["failed"],
            "Bad DXF. See oqa.json")
    checkpoint = records.drawing_checkpoint(job, drawing)
    checkpoint["drawing"] = drawing.name
    evidence.update(glb_sha256=src, checkpoint=checkpoint, readback=read, audit=audit,
                    intake=intake.inspect(drawing,out/"cache")["data"],
                    trace=records.trace(job,audit,{"dxf":records.digest(drawing)}))

    # Negative control. Translate only the pad on a disposable reopen of the real file.
    edit = ezdxf.readfile(drawing)
    dxf.indexed(edit.modelspace())["pad"].translate(-10, 0, 0)
    negative = readback(edit)
    negative["audit_errors"] = dxf.audit(edit, job)["entity_errors"]
    require("pad" in negative["audit_errors"] and "book-gap" in negative["failed"] and
            negative["measured_mm"]["book-gap"] == -3.5, "Undetected stock collision")
    evidence["negative_control_left_10mm"] = negative
    records.write_json(out/"evidence.json", evidence)
    from ezdxf.addons.drawing.matplotlib import qsave
    from ezdxf.addons.drawing.config import Configuration
    qsave(doc.layouts.get(dxf.LAYOUT), out/"review.png", bg="#ffffff", fg="#152031",
          dpi=150, config=Configuration(lineweight_scaling=1.6), size_inches=(22, 0))
    print(f"{drawing}   OQA {qa['coverage']}   {len(read['dimensions_mm'])} native dimensions")


if __name__ == "__main__":
    main()
