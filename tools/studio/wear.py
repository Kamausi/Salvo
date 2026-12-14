"""Original SALVO finish. Blender 4.3, procedural in object space, no textures."""
import bpy


def aged_brass():
    material = bpy.data.materials.new("Vellara • handled brass")
    material.use_nodes = True
    tree = material.node_tree
    tree.nodes.clear()

    def node(kind, label, x, y):
        n = tree.nodes.new("ShaderNode" + kind)
        n.label = label
        n.location = x*226, y
        return n

    def feed(socket, value):
        if isinstance(value, bpy.types.NodeSocket):
            tree.links.new(value, socket)
        else:
            socket.default_value = value

    def math(op, a, b, label, x, y, clamp=False):
        n = node("Math", label, x, y)
        n.operation = op
        n.use_clamp = clamp
        feed(n.inputs[0], a)
        feed(n.inputs[1], b)
        return n.outputs[0]

    def mix(a, b, mask, label, x, y):
        n = node("MixRGB", label, x, y)
        for i, value in enumerate([mask, a, b]):
            feed(n.inputs[i], value)
        return n.outputs[0]

    space = node("TexCoord", "Local metres", -8, 220)

    def grain(label, x, y, scale, detail, stretch=None):
        texture = node("TexNoise", label, x, y)
        point = space.outputs["Object"]
        if stretch:
            warp = node("VectorMath", "Turned on a lathe", x-1, y)
            warp.operation = 'MULTIPLY'
            feed(warp.inputs[0], point)
            feed(warp.inputs[1], stretch)
            point = warp.outputs[0]
        feed(texture.inputs["Vector"], point)
        texture.inputs["Scale"].default_value = scale
        texture.inputs["Detail"].default_value = detail
        texture.inputs["Roughness"].default_value = .64
        return texture.outputs["Fac"]

    broad = grain("Oxide clouds", -6, 490, 29, 5)
    pits = grain("Fine pits", -6, 10, 486, 2)
    cut = grain("Tool lines", -6, -465, 155, 1, (.65, .65, 5.0))
    # Generated Z follows the individual bound, independent of world placement.
    split = node("SeparateXYZ", "Object bounds", -6, 890)
    feed(split.inputs[0], space.outputs["Generated"])
    height = math("SUBTRACT", 1, split.outputs["Z"], "From the top", -5, 920, True)
    foot = math("POWER", height, 4, "Dirt at foot", -4, 920)
    stain = math("MULTIPLY", foot, broad, "Deposits", -3, 920)
    raised = node("Bevel", "Rubbed rim • 0.82 mm", -6, 1320)
    raised.samples = 6
    raised.inputs["Radius"].default_value = .00082
    geom = node("NewGeometry", "Unworn normal", -6, 1780)
    delta = node("VectorMath", "Convex edge response", -5, 1320)
    delta.operation = 'DISTANCE'
    feed(delta.inputs[0], geom.outputs["Normal"])
    feed(delta.inputs[1], raised.outputs[0])
    rim = math("MULTIPLY", delta.outputs["Value"], 5.6, "Edge polish", -4, 1320, True)
    wear = math("MULTIPLY", rim, pits, "Broken highlights", -3, 1320)
    amount = math("MULTIPLY", wear, 1.9, "Polished areas", -2, 1320, True)
    oxide = math("SUBTRACT", broad, .559, "Oxide threshold", -4, 470, True)
    oxide = math("MULTIPLY", oxide, 4.9, "Tarnish", -3, 470, True)
    aged = math("ADD", oxide, stain, "Deposit mask", -2, 850, True)
    dull = math("SUBTRACT", aged, amount, "Exposed alloy", -1, 850, True)
    body = mix((.28,.104,.022,1), (.94,.641,.217,1), cut, "Turned brass", -1, 473)
    patina = mix(body, (.046,.09,.069,1), dull, "Verdigris", 0, 570)
    tint = mix(patina, (.976,.758,.38,1), amount, "Handled edges", 1, 740)
    dust = math("MULTIPLY", dull, .46, "Oxidation roughness", 0, 26)
    satin = math("MULTIPLY", pits, .21, "Scuffs", -1, -224)
    satin = math("ADD", satin, .218, "Unpolished metal", 0, -224)
    polish = math("MULTIPLY", amount, .131, "Burnish", 0, -500)
    rough = math("ADD", satin, dust, "Surface response", 1, 0)
    rough = math("SUBTRACT", rough, polish, "Final roughness", 2, -8, True)
    metal = math("SUBTRACT", .83, dull, "Exposed metal", 2, 290, True)
    relief = math("ADD", cut, pits, "Tool marks", 0, -829)
    bump = node("Bump", "Micro-relief", 2, -593)
    bump.inputs["Strength"].default_value = .41
    bump.inputs["Distance"].default_value = .00013
    feed(bump.inputs["Height"], relief)
    bsdf = node("BsdfPrincipled", "Antique brass", 4, 510)
    feed(bsdf.inputs["Base Color"], tint)
    feed(bsdf.inputs["Metallic"], metal)
    feed(bsdf.inputs["Roughness"], rough)
    feed(bsdf.inputs["Normal"], bump.outputs[0])
    output = node("OutputMaterial", "Surface", 6, 510)
    feed(output.inputs["Surface"], bsdf.outputs[0])
    return material


def finish(objects, material):
    """Share an editable, UV-independent material across a selection of meshes."""
    for obj in objects:
        if obj.type != 'MESH':
            continue
        obj.data.materials.clear()
        obj.data.materials.append(material)


def bake(obj, directory, width, height):
    """Use temporary nodes in a private material copy. Preserve the original."""
    original = obj.active_material
    temp = original.copy()
    obj.active_material = temp
    tree = temp.node_tree
    target = tree.nodes.new("ShaderNodeTexImage")
    tree.nodes.active = target
    surface = next(n for n in tree.nodes if n.type == "OUTPUT_MATERIAL").inputs["Surface"]
    shader = surface.links[0].from_node
    emit = tree.nodes.new("ShaderNodeEmission")
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    try:
        for suffix, channel in [('nor_gl', None), ('diff','Base Color'), ('rough','Roughness'), ('metal','Metallic')]:
            img = bpy.data.images.new(suffix, width, height, alpha=False)
            img.colorspace_settings.name = 'sRGB' if suffix == 'diff' else 'Non-Color'
            target.image = img
            if channel:
                tree.links.new(shader.inputs[channel].links[0].from_socket, emit.inputs["Color"])
                tree.links.new(emit.outputs[0], surface)
            result = bpy.ops.object.bake(type='EMIT' if channel else 'NORMAL', margin=5,
                                         normal_space='TANGENT', normal_g='POS_Y')
            if result != {'FINISHED'}:
                raise RuntimeError(f'Failed {obj.name} {channel}')
            img.file_format = 'PNG'
            img.filepath_raw = str(directory / f"{obj.name}_{suffix}.png")
            img.save()
            target.image = None
            bpy.data.images.remove(img)
    finally:
        obj.active_material = original
        bpy.data.materials.remove(temp)
