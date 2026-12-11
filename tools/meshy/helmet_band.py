# Tone down the cream helmet net/band that the cabin lamp blew out (the owner, 10 Dec; session 29).
# usage: python3 helmet_band.py <decoded man glb> <orig color.webp> <orig rough.webp> <out color.webp> [debug.jpg]
#   decoded glb: gltf-transform copy assets/men/meshy/manN.gltf /tmp/manN.glb (undoes Draco)
# Helmet = triangles of the near mesh entirely above the brow (bind-pose y > 1.17 m); skin (rough map blue > 0) is
# left alone. Bright helmet texels are pulled down toward the helmet's own median brightness and a little toward
# olive, with a soft ramp so the net still reads as a pattern.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, cv2, glbio
src, col_in, rough_in, col_out = sys.argv[1:5]
j, b = glbio.load(src)
mesh = next(m for m in j['meshes'] if m.get('name', '').startswith('man_near'))
p = mesh['primitives'][0]
P = glbio.acc(j, b, p['attributes']['POSITION']); UV = glbio.acc(j, b, p['attributes']['TEXCOORD_0'])
I = glbio.acc(j, b, p['indices']).reshape(-1, 3)
img = cv2.imread(col_in, cv2.IMREAD_COLOR); H, W = img.shape[:2]          # 2560 x 2048 atlas (man on top)
skin = cv2.imread(rough_in, cv2.IMREAD_COLOR)[..., 0] > 40
sel = I[(P[I][:, :, 1].min(1) > 1.17) & (UV[I][:, :, 1].max(1) < 2048 / 2560)]
M = np.zeros((H, W), np.uint8)
cv2.fillPoly(M, list(np.round(UV[sel] * [W, H] * 16).astype(np.int32)), 255, shift=4)
M = cv2.dilate(M, np.ones((5, 5), np.uint8)); M[skin] = 0
f = img.astype(np.float32) / 255
lum = f @ np.array([0.114, 0.587, 0.299], np.float32)                     # BGR
med = float(np.median(lum[M > 0]))
target = med * 1.25
ramp = np.clip((lum - target) / 0.12, 0, 1) * (M > 0)
scale = np.where(lum > 1e-3, np.minimum(1, (target + (lum - target) * 0.25) / np.maximum(lum, 1e-3)), 1)
olive = np.array([0.30, 0.36, 0.36], np.float32) * lum[..., None] / 0.34   # BGR, dull khaki-olive at the same brightness
out = f * (1 - ramp[..., None]) + (f * 0.6 + olive * 0.4) * scale[..., None] * ramp[..., None]
out = np.clip(out * 255 + 0.5, 0, 255).astype(np.uint8)
print(os.path.basename(col_out), 'helmet px', int((M > 0).sum()), 'median lum %.2f' % med, 'texels changed', int((ramp > 0.05).sum()))
cv2.imwrite(col_out, out, [cv2.IMWRITE_WEBP_QUALITY, 85])
if len(sys.argv) > 5:
    d = (out // 3).copy(); d[M > 0] = out[M > 0]
    cv2.imwrite(sys.argv[5], cv2.resize(np.hstack([np.where(M[..., None] > 0, img, img // 3), d])[:2048], (1600, 800)))
