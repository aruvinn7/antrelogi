"""Membaca ulang semua GLB, memeriksa isinya, lalu menulis public/model/daftar.json. Python biasa, tanpa Blender: python daftar.py"""
import json, struct, os, glob, math, sys
M = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'public', 'model')); A = {}; salah = 0
for f in sorted(glob.glob(os.path.join(M, '*.glb'))):
    b = open(f, 'rb').read(); nj = struct.unpack_from('<I', b, 12)[0]; g = json.loads(b[20:20 + nj]); o0 = 28 + nj
    assert b[:4] == b'glTF' and struct.unpack_from('<I', b, 8)[0] == len(b)
    def baca(i):
        a = g['accessors'][i]; v = g['bufferViews'][a['bufferView']]; k = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]; t = {5126: 'f', 5123: 'H', 5125: 'I', 5120: 'b', 5121: 'B'}[a['componentType']]
        w = struct.calcsize(t) * k; s = v.get('byteStride', w); return [struct.unpack_from(f'<{k}{t}', b, o0 + v['byteOffset'] + j * s) for j in range(a['count'])]
    B = {}; JL = 1 + max(int(n['name'][-1]) for n in g['nodes'])
    for n in g['nodes']:
        nama, lod = n['name'].rsplit('_LOD', 1); m = g['meshes'][n['mesh']]; e = B.setdefault(nama, {'segitiga': [0] * JL, 'verteks': [0] * JL, 'bahan': [], 'panggilanGambar': 1}); L = [9e9] * 3; H = [-9e9] * 3; cacat = nb = 0
        for p in m['primitives']:
            P = baca(p['attributes']['POSITION']); N = baca(p['attributes']['NORMAL']); I = [i[0] for i in baca(p['indices'])]; e['segitiga'][int(lod)] += len(I) // 3; e['verteks'][int(lod)] += len(P)
            b0 = g['materials'][p['material']]['name']; e['bahan'] = sorted(set(e['bahan']) | {b0})
            for v in P:
                for k in range(3): L[k] = min(L[k], v[k]); H[k] = max(H[k], v[k])
            nb += sum(1 for v in N if not .9 < math.sqrt(sum(c * c for c in v)) / 127 < 1.1)
            for i in range(0, len(I), 3):
                q, r, s = (P[j] for j in I[i:i + 3]); u = [r[k] - q[k] for k in range(3)]; w = [s[k] - q[k] for k in range(3)]; c = (u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]); l = math.sqrt(sum(x * x for x in c))
                if l < 1e-9: cacat += 1; continue
                nn = [sum(N[j][k] for j in I[i:i + 3]) for k in range(3)]
                if sum(x * y for x, y in zip(c, nn)) < 0: nb += 1
        if cacat or nb: salah += 1; print('PERIKSA', n['name'], 'segitiga cacat', cacat, 'normal terbalik', nb)
        if lod == '0': e['ukuran'] = [round(H[k] - L[k], 3) for k in range(3)]; e['min'] = [round(x, 3) for x in L]; e['maks'] = [round(x, 3) for x in H]
        if 'kaca' in e['bahan']: e['panggilanGambar'] = 2
    A[os.path.basename(f)[:-4]] = {'berkas': os.path.basename(f), 'byte': len(b), 'mesh': B, **g['asset'].get('extras', {})}
json.dump({'satuan': 'meter', 'sumbu': '+Y atas, depan +X (pesawat: hidung di x = 0, badan ke +X)', 'namaNode': '<mesh>_LOD0..2; orang dan petugas juga _LOD3', 'aset': A}, open(os.path.join(M, 'daftar.json'), 'w', encoding='utf8'), ensure_ascii=False, indent=1)
for n, a in A.items():
    for m, e in a['mesh'].items(): print(f"{n:18}{m:18}{'x'.join(f'{x:.2f}' for x in e['ukuran']):20}{str(e['segitiga']):22}{a['byte'] // 1024:5} KB")
print(len(A), 'berkas', sum(a['byte'] for a in A.values()) // 1024, 'KB; bermasalah', salah)
