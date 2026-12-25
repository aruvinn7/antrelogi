# Panggang langit (R) dan matahari (G) untuk lantai 1, lantai 2, dan tanah dari denah.json.
# Pakai: blender -b --factory-startup --python panggang.py -- <folder berkas ini>
import bpy, json, sys, time, os
import numpy as np
D = sys.argv[sys.argv.index('--') + 1]; denah = json.load(open(os.path.join(D, 'denah.json')))
S = (.30, 1, .62) # arah matahari, sumbu three.js
P = bpy.context.preferences.addons['cycles'].preferences; alat = 'CPU'
for t in ('OPTIX', 'CUDA'):
    try:
        P.compute_device_type = t; P.get_devices(); on = [d for d in P.devices if d.type == t]
        if on:
            for d in P.devices: d.use = d.type == t
            alat = t + ' ' + on[0].name; break
    except Exception as e: print(e)
def kotak(b):
    x, z = (b['x0'] + b['x1']) / 2, (b['z0'] + b['z1']) / 2
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, -z, b['y0'] + b['h'] / 2)); o = bpy.context.object; o.scale = (b['x1'] - b['x0'], b['z1'] - b['z0'], b['h'])
def bidang(n, x0, x1, z0, z1, w, h, m=48):
    global hasil
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'GPU' if alat != 'CPU' else 'CPU'; sc.cycles.samples = m; sc.cycles.use_denoising = False
    sc.world = bpy.data.worlds.new('w'); sc.world.use_nodes = True; bg = sc.world.node_tree.nodes['Background']
    for b in denah['benda']:
        if b['l'] == n and b['m'] not in ('lubang', 'kaca', 'cadangan', 'jalan', 'apron') and b['h'] > .1 and b['id'] not in ('terminal',): kotak(b)
    if n != 'T':
        for a in ((-24.4, -24, -14.4, 14, 4.6), (-24.4, 24.4, -14.4, -14, 4.6)): kotak(dict(x0=a[0], x1=a[1], z0=a[2], z1=a[3], y0=0, h=a[4]))
    else:
        kotak(dict(x0=-24.4, x1=24.4, z0=-14.4, z1=14.4, y0=0, h=5))
        for p in denah['pohon']: bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=1, location=(p['x'], -p['z'], 3.4)); bpy.context.object.scale = (p['r'], p['r'], p['r'] * 1.3)
    me = bpy.data.meshes.new('l'); me.from_pydata([(x0, -z1, 0), (x1, -z1, 0), (x1, -z0, 0), (x0, -z0, 0)], [], [(0, 1, 2, 3)]); uv = me.uv_layers.new()
    for i, c in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))): uv.data[i].uv = c
    o = bpy.data.objects.new('l', me); sc.collection.objects.link(o); mt = bpy.data.materials.new('m'); mt.use_nodes = True; o.data.materials.append(mt)
    img = bpy.data.images.new('i', w, h, float_buffer=True); nd = mt.node_tree.nodes.new('ShaderNodeTexImage'); nd.image = img; mt.node_tree.nodes.active = nd
    for k in bpy.context.selected_objects: k.select_set(False)
    o.select_set(True); bpy.context.view_layer.objects.active = o; sc.render.bake.margin = 0
    import mathutils
    lamp = bpy.data.lights.new('s', 'SUN'); lamp.energy = 0; lamp.angle = .05; lo = bpy.data.objects.new('s', lamp); lo.rotation_mode = 'QUATERNION'; lo.rotation_quaternion = mathutils.Vector((S[0], -S[2], S[1])).to_track_quat('Z', 'Y'); sc.collection.objects.link(lo)
    out = []; t = time.time()
    for ling, sun in ((1, 0), (0, 3)):
        bg.inputs[1].default_value = ling; lamp.energy = sun
        bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT'}); out.append(np.array(img.pixels[:], dtype=np.float32).reshape(h, w, 4)[..., 0].copy())
    def halus(a, k=1): # kotak 3x3 untuk meredam derau
        for ax in (0, 1): a = (np.roll(a, 1, ax) + a * 2 + np.roll(a, -1, ax)) / 4
        return a
    r, g = halus(halus(out[0])), halus(out[1]); r /= np.percentile(r, 99.5); g /= np.percentile(g, 99.5)
    px = np.ones((h, w, 4), np.float32); px[..., 0] = r.clip(0, 1); px[..., 1] = g.clip(0, 1); px[..., 2] = 0
    im = bpy.data.images.new('o', w, h); im.colorspace_settings.name = 'Non-Color'; im.pixels = px.ravel(); im.file_format = 'PNG'; im.filepath_raw = os.path.join(D, f'cahaya-{n}.png'); im.save()
    print(f'PANGGANG {n} {w}x{h} {m} sampel: {time.time() - t:.1f} dtk; langit p5 {np.percentile(r, 5):.2f} median {np.median(r):.2f}; alat {alat}', flush=True)
bidang('L1', -24, 24, -14, 14, 1536, 896); bidang('L2', -24, 24, -14, 14, 1536, 896); bidang('T', -77, 84, -60, 60, 2048, 1526)
