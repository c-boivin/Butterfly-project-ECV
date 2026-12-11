# Butterfly terrarium

three.js project – ECV, Master's year 2.

A low-poly glass terrarium builds itself in front of you: the glass, the soil, the rocks, the plants, then 8 butterflies. Click a butterfly and all 8 take off, one after the other: each one flies out of the terrarium, then comes back and lands on its leaf.

The scene is modelled and assembled in Blender. The flights are made in Blender, then played in three.js.

https://github.com/user-attachments/assets/75d757b9-9e90-4197-a87f-4fcfefb9fb3b

![The finished terrarium, with the butterflies resting on the leaves](butterfly-project/docs/terrarium.png)

## Run the project

You need [Node.js](https://nodejs.org/) and [pnpm](https://pnpm.io/).

```bash
cd butterfly-project
pnpm install   # installs three.js and Vite
pnpm dev       # starts the site on http://localhost:5173
```

To put it online: `pnpm build` creates the `butterfly-project/dist/` folder, which you can upload to any web host.

## What you see

| When | What happens |
|---|---|
| Loading | The objects arrive one by one: the glass falls, the soil is poured in, the rocks fall, the plants grow, then the butterflies appear on their leaves. |
| At rest | The butterflies slowly open and close their wings, each at its own pace. The plants sway gently. |
| Hovering a butterfly | The cursor turns into a hand: you can click. |
| Clicking a butterfly | All 8 butterflies take off: the clicked one first, then the others every 0.2 s. They flap faster while flying, then rest again. |
| First click on the page | A quiet forest soundscape starts and loops. |

You can turn the camera with the mouse (OrbitControls). It cannot go below the ground or inside the terrarium.

**Loading**: the glass falls, the soil is poured in, the rocks fall, the plants grow.

![The 4 steps of the objects' arrival](butterfly-project/docs/construction.png)

| After a click: the butterflies take off | Closer, with the mouse wheel |
|---|---|
| ![The butterflies fly out through the top of the terrarium](butterfly-project/docs/vol.png) | ![Close-up of the plants and butterflies](butterfly-project/docs/gros-plan.png) |

## Files

```
├── butterfly-project/              the three.js site
│   ├── index.html                  page that loads src/main.js
│   ├── src/main.js                 all the three.js code
│   ├── docs/                       screenshots used in this README
│   ├── public/
│   │   ├── models/terrarium.glb    the Blender scene, with the 8 flights
│   │   ├── textures/
│   │   │   ├── hdr/brown_photostudio_02_1k.hdr   reflections and lighting
│   │   │   └── glass_shadow.png                  fake shadow of the glass
│   │   └── sounds/soundreality-birds-forest-nature-445379.mp3   soundscape
│   └── blender/butterfly.png       butterfly image
└── blender/                        the Blender scene
    ├── rendu/                      screenshot of the scene in Blender
    └── src/
        ├── SCENE.blend             full scene, with the paths and the 8 flights
        └── assets/butterfly.png    butterfly image
```

## Development steps

1. **The terrarium**: first the glass alone, with a simple cube inside to test the glass transparency.
2. **The plants and rocks**: modelled in Blender, then added to the terrarium.
3. **The butterflies**: chosen to reuse the bird technique seen in class. Each butterfly is a plane with its image, and flaps its wings with the same shader as the bird.
4. **The shadows**: real shadows for the objects, and a fake shadow for the glass.
5. **The paths**: the butterfly flights, made in Blender, first for one butterfly, then for all 8.
6. **The background**: a greyish mauve, which makes the green of the plants stand out.
7. **The music**: a quiet forest soundscape that starts on the first click.
8. **Finishing touches**: the objects arriving one by one, the swaying plants, and the cursor turning into a hand over a butterfly.

## Method

### 1. The scene in Blender

The terrarium is modelled in Blender with simple shapes and as few triangles as possible. It is exported as a single file, `terrarium.glb`. In three.js, each object is found by its name: `Glass`, `Soil`, `Rock_1` to `Rock_5`, `Plant_1` to `Plant_3` and `Butterfly_1` to `Butterfly_8`.

Each butterfly is a plane with 2 UV maps:
- `uv` goes from 0 to 1 across the plane and drives the wing flap;
- `uv1` places the butterfly image on the plane.

### 2. The flights in Blender

The flights use the method from class: **NurbsPath + Follow Path constraint + Bake Action**.

For each butterfly:

1. A path `Path_Butterfly_N` (Nurbs Path), with a different shape for each butterfly. The butterfly takes off forwards and lands coming from behind, so it does not have to turn around on its leaf.
2. A Follow Path constraint on the butterfly (Follow Curve, Forward -Y, Up Z, Fixed Position).
3. 2 keyframes on Offset Factor: 0 on the first frame, 1 on the last one.
4. A Bake Action (Visual Keying + Clear Constraints), which turns the path-following into real keyframes.
5. The resting pose on the leaf, set back on the first and last frames, with a smoother take-off and landing.
6. The animation renamed `Butterfly_N_Fly`, so three.js can find it by name.

![The 8 butterfly paths in Blender](butterfly-project/docs/blender.png)

*In Blender: the 8 paths (black lines) above the terrarium. After the Bake Action, `Butterfly_8` has a keyframe on every frame (yellow diamonds in the timeline, at the bottom). That is why its location and rotation are shown in yellow.*

Export: go to frame 1, then export as glTF with **Animation** checked, and Cameras and Punctual Lights unchecked.

### 3. In three.js (`butterfly-project/src/main.js`)

| Part | How |
|---|---|
| Glass | `MeshPhongMaterial` from the three.js example "webgl_materials_cubemap_refraction", with the HDRi as reflection (`envMap`, `combine: MixOperation`), transparent. |
| Butterflies | The `ShaderMaterial` of the bird from class: the vertex shader lifts the wings based on `abs(uv.x * 2 - 1)`, and the fragment shader displays the image and removes the transparent background (`discard`). `customDepthMaterial` gives the shadows the shape of the butterfly. |
| Flights | Animation system from the three.js manual: `AnimationMixer`, then `AnimationClip.findByName(clips, 'Butterfly_N_Fly')`. Each flight plays once (`LoopOnce`, `clampWhenFinished`), with a delayed start (`startAt`). |
| Click and hover | `Raycaster` (three.js manual, "Picking"): a ray goes from the camera through the mouse, and we check whether it hits a butterfly. Clicks are ignored until all the butterflies have landed. |
| Objects' arrival | Each object has a delay and an effect (`fall`, `fill`, `grow`), with easing curves from [easings.net](https://easings.net). |
| Plants | They tilt by about 1° around their base, using `Math.sin`. The angle stays small so the resting butterflies stay on their leaves. |
| Lights | HDRi (`scene.environment`), `HemisphereLight` and `DirectionalLight`. The ambient light is low to keep some depth. |
| Shadows | three.js manual, "Shadows". An invisible ground (`ShadowMaterial`) receives the shadow. The glass has a fake shadow (an image on the ground), because a real shadow would make the whole inside dark. |
| Sound | An `AudioListener` on the camera and a looping `Audio`. It starts on the first click, because browsers block sound until the user interacts with the page. |

## Sources

| Item | Source | Licence |
|---|---|---|
| HDRi "Brown Photostudio 02" | [Poly Haven](https://polyhaven.com/a/brown_photostudio_02) | CC0 (free) |
| Sound "birds forest nature" | [Pixabay](https://pixabay.com/sound-effects/) | Pixabay licence (free, no attribution required) |
| Butterfly image (`butterfly.png`) | AI-generated | – |
| Butterfly shader | Bird example from class (`bird.js`) | – |
| Glass | three.js example [webgl_materials_cubemap_refraction](https://threejs.org/examples/#webgl_materials_cubemap_refraction) | MIT |
| Animation, click, shadows | [three.js manual](https://threejs.org/manual/): Animation System, Picking, Shadows | MIT |

## Technologies

- [three.js](https://threejs.org/) 0.186
- [Vite](https://vite.dev/) 8
- Blender 5.3
