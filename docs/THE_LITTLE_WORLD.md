# The Little World — deferred 3D companion research

**Status: research/backlog only. No approved 3D models or production runtime.** Owner requires independently configurable, genuinely three-dimensional characters, not animated 2D illustrations, sprites or group-only activities. The product must remain a minimal, useful personal intelligence system with companions disabled.

## Character architecture
- Panda: original expressive, gentle companion, with independently rigged body, eyes/face and gestures.
- Two original robot characters: distinct silhouettes, materials, independent movement and personalities (e.g. curious builder and calm navigator). Names are provisional. Do not distribute WALL-E/EVE assets or recognizable copies without rights.
- Each has a stable ID, model asset, license/provenance, rig, animation clips, behavior profile, interaction capabilities, position, orientation, visibility, mood/state and cooldown. Rigid joint rigs are acceptable for robots; Panda needs believable skinned motion.
- Separate animation mixers/state machines per character. Shared world coordinator manages navigation, spacing, focus, collision avoidance, interaction invitations and turn-taking. No group animation as a substitute for individual behavior.
- A local typed event bus connects UI outcomes to characters: task completion, capture success, listening, waiting, focus mode, rest, greeting, quiet time. Characters can exchange bounded messages, acknowledge each other, decline or wait and play appropriate independent clips. This is a scripted behavior system by default, not autonomous LLM agents.
- Optional AI dialogue through existing constrained tool layer only. Characters cannot silently edit tasks, health or settings; explicit user-authorized operation through the same core gateway.

## Research shortlist
| Approach | Fit | Decision |
|---|---|---|
| Blender -> glTF/GLB -> Three.js | Real geometry, skeletal animation, transform/morph targets, clip blending and picking; portable and controllable | Preferred candidate for one-character proof of concept |
| Babylon.js | Alternative integrated 3D runtime; evaluate scene/animation facilities and bundle/runtime cost | Compare only if proof of concept warrants |
| Hosted visual 3D editors | Can accelerate art prototyping; verify export rights, runtime dependencies and offline behavior | Optional authoring, not required runtime |
| SVG/Lottie/2D sprites | Useful for non-character UI effects; not genuine 3D characters | Rejected for companions |

Primary evidence: [Khronos glTF 2.0 specification](https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html), [Three.js animation system](https://threejs.org/manual/pages/animation-system.html), [Three.js model loading](https://threejs.org/manual/pages/loading-3d-models.html), [MDN WebGL best practices](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices). These establish technical feasibility, not asset availability or measured mobile performance. Evaluate Blender export, GLB validation, texture/mesh compression support, pinned runtime, asset licensing, and Apps Script hosting/sandbox compatibility before implementation.

## Companion Studio (future)
- Global off by default; independently enable Panda, either robot or a chosen combination.
- Per-character size, location, personality, animation intensity, interaction frequency, voice/mute, relationship participation and guest permission.
- Ambient environment independent of companions: Obsidian, moonlit bamboo garden, crystal lake; optional time-of-day, weather-like decorative effects and reduced motion. No inference about user mood/health from scene.
- Focus mode hides/pauses companions. Guest appearances opt-in, rate-limited, dismissible; no rewards, guilt, pet maintenance or notification spam.

## Implementation gates (all open)
1. [ ] Find/create appropriately licensed original rigged assets. Verify source and redistribution rights; inspect 360-degree geometry, materials, eyes and clips.
2. [ ] One-character standalone GLB prototype with independent idle, look-at, blink, walk/turn, sit/rest and reaction; smooth clip transitions. Show true perspective/occlusion and interaction on actual iPhone Safari.
3. [ ] Add second and third independently selectable characters, spatial navigation, interaction protocol, scene lifecycle and guest appearance. Test no deadlocks, collisions, or unwanted interruptions.
4. [ ] Studio persists preferences; each character can act independently or interact with others; off means no 3D assets fetched and no render loop. No mandatory AI.
5. [ ] Profile actual mobile hardware: proposed targets 30 fps sustained at reduced quality, no blocking core capture, lazy load, capped pixel ratio, pause when hidden, dispose resources/context recovery. Measure and adjust rather than claim guaranteed performance. Respect prefers-reduced-motion, mute, keyboard/accessibility and low-power mode.
6. [ ] Owner approves standalone visual and interaction proof before integrating into the production app.

No character implementation is needed for the current YUTORI milestone. Do not ship flat mockups as 3D.
