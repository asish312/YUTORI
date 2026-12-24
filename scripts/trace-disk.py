"""Bake the thin disk light pass. Optional asset tool, run from root with numpy, scipy, Pillow."""
from pathlib import Path
import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates
from PIL import Image


# In units G = c = M = 1. Each column is a ray from a distant observer.
# u = 1/r, d²u/dphi² = 3u² - u. Stop at the horizon or on escape.
critical = np.sqrt(27)
step = .006
impact = np.linspace(.001, 38, 12000)
u = np.zeros_like(impact)
v = 1 / impact
table = np.zeros((int(3 * np.pi / step) + 2, len(u)), dtype='float32')
for row in table:
    row[:] = u
    v += (3*u*u - u) * step
    u += v * step
    dead = (u > .5) | (u < 0)
    v[dead] = 0
    u[dead] = 0

# Trace three crossings of a slightly inclined plane. Lensed far side above
# the shadow, faint secondary image below. Sheared gas creates fine structure.
res = 128
height, width = 6*res, 14*res
y, x = np.ogrid[:height, :width]
x = (x + .5 - width/2) / res
y = (y + .5 - height/2) / res
b = np.hypot(x,y) * critical
angle = np.arctan2(np.tan(.105), y*critical/b)
energy = np.zeros_like(b)
rng = np.random.default_rng(314)
cloud = rng.normal(size=(512,512))
for order in range(3):
    inv = map_coordinates(table, [(angle + order*np.pi)/step, (b-.001)*(len(impact)-1)/37.999], order=1)
    iy, ix = np.nonzero(inv > 1/37)
    radius = 1/inv[iy,ix]
    azimuth = np.arctan2(y[iy,0]/np.sin(.105),x[0,ix]) + order*np.pi
    # Radial temperature profile and a Doppler factor from circular motion.
    doppler = np.sqrt(np.maximum(.001, 1-3/radius))/(1+.74*np.cos(azimuth)/np.sqrt(radius))
    r = radius/6
    falloff = np.maximum(0, 1-(radius/35)**4)**2
    flux = np.clip((r-.92)*5,0,1)*falloff*doppler**2.5 / r**1.92
    gas = 0
    for k, weight in enumerate([.42,.26,.19,.13,.08]):
        z = (2.12**k)
        gas += weight*map_coordinates(cloud, [np.log(r)*38*z + 2*np.sin(azimuth+5*np.log(r)), (azimuth*3+14*np.log(r))*z],mode='wrap',order=1)
    energy[iy,ix] += flux * np.exp(gas*1.5) * (.8**order)

# Scattered light, narrow photon ring and the warmer outer disk.
d = b/critical
energy += .68*np.exp(-abs(d-1)*125)
light = energy + .55*gaussian_filter(energy,2.3)
for sigma, amount in [(9,.6),(34,.62),(95,.7)]:
    haze = gaussian_filter(energy[::3,::3],sigma/3)
    light += amount*map_coordinates(haze,[np.broadcast_to(np.arange(height)[:,None]/3,energy.shape),
                                        np.broadcast_to(np.arange(width)[None,:]/3,energy.shape)], order=1)
light *= np.clip((3-np.abs(y))/.8,0,1)*np.clip((7-np.abs(x))/.9,0,1)
light *= 0.10 + 0.90*np.clip((d-.70)/.32,0,1)**2
rgb = np.stack([1-np.exp(-light*gain) for gain in [2.9,1.31,.61]],axis=-1)
color = np.clip(255*rgb**.85 + rng.normal(0,1.7,light.shape)[:,:,None]*np.minimum(1,light*9)[:,:,None],0,255)
# Store straight-alpha emission so the live sky remains visible through the haze.
# More alpha levels in the faint halo, where banding would show against the night sky.
alpha = (np.round(40*np.sqrt(np.minimum(1,3.25*rgb[:,:,0])))/40)**2
rgba = np.dstack([color/np.maximum(alpha,.001)[:,:,None],255*alpha])
Image.fromarray(np.clip(rgba,0,255).astype('uint8')).save(
    Path('universe/textures/accretion.webp'), quality=84, alpha_quality=100, method=6)
