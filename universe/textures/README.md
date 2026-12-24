# Light and surface credits

This folder contains the source textures for the shared universe. The build embeds the images into each app. Opening the universe makes no requests to imagery providers.

| File | Credit and original | Adaptation |
| --- | --- | --- |
| earth.webp | NASA Goddard Space Flight Center, [Blue Marble](https://svs.gsfc.nasa.gov/2915/) | WebP conversion, projected with day and night lighting |
| milkyway.webp | ESO/S. Brunier, [The Milky Way panorama](https://www.eso.org/public/images/eso0932a/) | Recompressed, reframed and color graded |
| orion.webp | ESO/H. Drass et al., [Orion Nebula in infrared](https://www.eso.org/public/images/eso1625a/) | Recompressed, reframed and color graded |
| sun.webp, saturn.webp, moon.webp, night.webp, clouds.webp | [Solar System Scope](https://www.solarsystemscope.com/textures/) 2K Sun, Saturn, Moon, Earth Night Map and Earth Clouds | Surface maps optimized for WebP. Lighting, shadows, glints and clouds rendered in the app |

[ESO images](https://www.eso.org/public/outreach/copyright/) and Solar System Scope textures are used under [Creative Commons Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/). No endorsement is implied.

The changing sunlight, axial tilt and ring shadows draw on NASA's [Earth](https://science.nasa.gov/earth/facts/), [Sun](https://science.nasa.gov/sun/facts/) and [Saturn](https://science.nasa.gov/saturn/facts/) fact sheets. The sky and orbital paths are artistically composed. FINORA’s ice bands and shadows are computed in the renderer.

The Atlas also uses Mercury, Venus atmosphere, Mars, Jupiter, Uranus and Neptune from [Solar System Scope](https://www.solarsystemscope.com/textures/), licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). These maps were resized, compressed to WebP, projected onto spheres and lit in the browser.


## YUTORI entrance

`accretion.webp` is an original light map. Regenerate it from the repository root with `python scripts/trace-disk.py` using NumPy, SciPy and Pillow. It integrates rays through a tilted, luminous disk in Schwarzschild geometry. The browser traces the apparent paths of moving embers, projects the incoming dust at different depths and moves the camera through the shadow. The timing, solar collapse, sizes and colours are artistic choices. The generated map is bundled locally so mobile devices can skip the most expensive part of the calculation.
