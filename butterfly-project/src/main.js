import {
  WebGLRenderer, PerspectiveCamera, Scene, Color,
  MeshPhongMaterial, MixOperation, EquirectangularReflectionMapping,
  HemisphereLight, DirectionalLight, DoubleSide,
  Mesh, PlaneGeometry, ShadowMaterial, MeshBasicMaterial, TextureLoader,
  ShaderMaterial, AnimationMixer, AnimationClip, LoopOnce, Raycaster, Vector2,
  AudioListener, Audio, AudioLoader,
} from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'

// --- Rendu et scène ---
const renderer = new WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(globalThis.devicePixelRatio, 2));
renderer.shadowMap.enabled = true; // ombres, étape 1 (manuel "Shadows")
const canvas = renderer.domElement;

canvas.style.cssText = `
  position: fixed;
  inset: 0;
  width: 100%;
  height: 100%;
`;

document.body.append(renderer.domElement);

const scene = new Scene();
scene.background = new Color(0xbcb0bc); // mauve grisé, complémentaire du vert des plantes ***

// --- Caméra ---
const camera = new PerspectiveCamera(45);
camera.position.set(2.5, 2.5, 3.5);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 1, 0); // centre du terrarium ***
controls.enableDamping = true;
controls.dampingFactor = 0.08; // ***
controls.maxPolarAngle = Math.PI / 2 - 0.1; // pas sous le sol ***
controls.minDistance = 2;       // ***
controls.maxDistance = 8;       // ***
controls.update();

// --- Lumières ---
scene.add(new HemisphereLight(0xdde8ff, 0xf2dcc0, 0.2)); // ciel, sol, intensité ***
const sun = new DirectionalLight(0xfff1dc, 2.0); // ***
sun.position.set(-3, 4, 1);
sun.castShadow = true; // ombres, étape 2
sun.shadow.camera.left = -2;
sun.shadow.camera.right = 2;
sun.shadow.camera.top = 2;
sun.shadow.camera.bottom = -2;
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 10;
sun.shadow.mapSize.set(2048, 2048); // ***
sun.shadow.radius = 4;              // flou des bords ***
sun.shadow.bias = -0.001;           // évite le "shadow acne" ***
scene.add(sun);

// Sol invisible qui n'affiche que les ombres
const ground = new Mesh(new PlaneGeometry(10, 10), new ShadowMaterial({ opacity: 0.15 })); // ***
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

// Ombre du verre : "fake shadow" du manuel (une vraie ombre assombrirait tout l'intérieur).
// Image dessinée pour la position actuelle du soleil.
const glassShadowOpacity = 0.12; // ***
const glassShadow = new Mesh(
  new PlaneGeometry(3.5, 2.5),
  new MeshBasicMaterial({
    map: new TextureLoader().load('/textures/glass_shadow.png'),
    transparent: true,
    depthWrite: false,
    opacity: 0, // cachée tant que le verre n'est pas arrivé
  }),
);
glassShadow.rotation.x = -Math.PI / 2;
glassShadow.position.set(0.75, 0.001, -0.25);
scene.add(glassShadow);

// --- Verre : exemple three.js "webgl_materials_cubemap_refraction" ---
const glassMaterial = new MeshPhongMaterial({
  color: 0xffffff,
  combine: MixOperation,
  reflectivity: 0.6, // ***
  transparent: true,
  opacity: 0.08,     // ***
  specular: 0xffffff,
  shininess: 60,     // ***
  side: DoubleSide,
  depthWrite: false, // la vitre avant ne cache pas la vitre arrière
});

// --- Papillons : même shader que l'oiseau (vite-project/src/bird.js) ---
// uv = battement des ailes, uv1 = image du papillon.
// Un matériau par papillon pour que chacun batte à son rythme.
const createButterflyMaterial = (map) => new ShaderMaterial({
  side: DoubleSide,
  uniforms: {
    uMap: { value: map },
    uAmplitude: { value: 0 },
  },
  vertexShader: `
attribute vec2 uv1;

uniform float uAmplitude;

out vec2 vUv;

void main(void) {
  vUv = uv1;

  vec3 pos = position;
  float offset = 0.0;
  offset = (uv.x * 2.0) - 1.0; // -1 (aile gauche) -> 0 (corps) -> 1 (aile droite)
  offset = abs(offset);        //  1 (bout d'aile)  -> 0 (corps)
  pos.y += offset * uAmplitude;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
}
`,
  fragmentShader: `
uniform sampler2D uMap;
in vec2 vUv;

void main(void) {
  vec4 color = texture(uMap, vUv);
  if (color.a < 0.5) discard; // fond transparent de l'image

  gl_FragColor = color;
  #include <colorspace_fragment>
}
`,
});

// --- Son d'ambiance (Pixabay) ---
const listener = new AudioListener();
camera.add(listener);
const ambience = new Audio(listener);

// Les navigateurs bloquent le son avant le premier clic
globalThis.addEventListener('pointerdown', () => {
  listener.context.resume();
  if (ambience.buffer && !ambience.isPlaying) ambience.play();
});

// --- Arrivée des objets ---
// 'grow' : grandit depuis sa base, 'fill' : monte en hauteur, 'fall' : tombe d'en haut
const fallHeight = 2.5; // ***
const arrivals = [];

const addArrival = (object, delay, effect, ease, duration = 0.8) => { // ***
  if (!object) return;
  arrivals.push({ object, delay, effect, ease, duration, endY: object.position.y });
};

const updateArrival = (arrival, time) => {
  const progress = Math.min(Math.max((time - arrival.delay) / arrival.duration, 0), 1);
  const value = arrival.ease(progress);

  arrival.object.visible = progress > 0;
  if (arrival.effect === 'grow') {
    arrival.object.scale.setScalar(value);
  } else if (arrival.effect === 'fill') {
    arrival.object.scale.y = value;
  } else {
    arrival.object.position.y = arrival.endY + (1 - value) * fallHeight;
  }
};

// Courbes d'animation : https://easings.net
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
const easeOutBack = (t) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};
const easeInQuad = (t) => t * t;

// --- Chargement ---
const butterflies = []; // { object, material, phase, flight }
const plants = [];      // { object, phase }
let glass = null;
let mixer = null;
let startTime = null;
let previousTime = 0;
let flightEnd = 0; // temps du mixer où le dernier papillon se pose

const loadTerrarium = async () => {
  // HDRi (Poly Haven, "Brown Photostudio 02") : chargée avant la scène,
  // sinon le shader des objets Blender ne compile pas
  const hdr = await new HDRLoader().loadAsync('/textures/hdr/brown_photostudio_02_1k.hdr');
  hdr.mapping = EquirectangularReflectionMapping;
  scene.environment = hdr;
  scene.environmentIntensity = 0.15; // ***
  glassMaterial.envMap = hdr;

  const ambienceBuffer = await new AudioLoader().loadAsync('/sounds/soundreality-birds-forest-nature-445379.mp3');
  ambience.setBuffer(ambienceBuffer);
  ambience.setLoop(true);
  ambience.setVolume(0.08); // ***

  // Scène Blender, avec les vols des papillons (NurbsPath + Follow Path + Bake Action)
  const gltf = await new GLTFLoader().loadAsync('/models/terrarium.glb');
  const glb = gltf.scene;
  const byName = (start) => glb.children.filter((child) => child.name.startsWith(start));

  glass = glb.getObjectByName('Glass');
  glass.material = glassMaterial;

  // Ombres, étape 3 (le verre transparent ne projette pas d'ombre)
  glb.traverse((child) => {
    if (child.isMesh && child !== glass) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });

  byName('Butterfly').forEach((object, i) => {
    const material = createButterflyMaterial(object.material.map);
    object.material = material;
    object.customDepthMaterial = material; // l'ombre a la forme du papillon et bat des ailes
    butterflies.push({ object, material, phase: i * 1.7, flight: null }); // ***
  });

  byName('Plant').forEach((object, i) => plants.push({ object, phase: i * 2.1 })); // ***

  // Vols (manuel "Animation System") : un clip "Butterfly_N_Fly" par papillon
  mixer = new AnimationMixer(glb);
  butterflies.forEach((butterfly) => {
    const clip = AnimationClip.findByName(gltf.animations, butterfly.object.name + '_Fly');
    if (!clip) return; // pas de vol : il reste posé

    butterfly.flight = mixer.clipAction(clip);
    butterfly.flight.setLoop(LoopOnce);
    butterfly.flight.clampWhenFinished = true; // reste sur sa feuille à la fin
  });

  // Ordre d'arrivée (en secondes) : verre, terre, rochers, plantes, papillons ***
  addArrival(glass, 0, 'fall', easeOutCubic);
  addArrival(glb.getObjectByName('Soil'), 0.8, 'fill', easeOutCubic);
  byName('Rock').forEach((rock, i) => addArrival(rock, 1.5 + i * 0.15, 'fall', easeInQuad, 0.25));
  byName('Plant').forEach((plant, i) => addArrival(plant, 2.4 + i * 0.3, 'grow', easeOutBack));
  butterflies.forEach((butterfly, i) => addArrival(butterfly.object, 4.1 + i * 0.25, 'grow', easeOutBack, 0.5));

  arrivals.forEach((arrival) => updateArrival(arrival, 0));
  scene.add(glb);
  startTime = performance.now() / 1000;
};

loadTerrarium().catch((error) => {
  console.error('Chargement impossible :', error);
});

// --- Clic sur un papillon (manuel "Picking") ---
const raycaster = new Raycaster();
const pointer = new Vector2();

const getButterflyUnderMouse = (event) => {
  pointer.x = (event.clientX / globalThis.innerWidth) * 2 - 1;
  pointer.y = -(event.clientY / globalThis.innerHeight) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  return raycaster.intersectObjects(butterflies.map((butterfly) => butterfly.object))[0];
};

canvas.addEventListener('pointermove', (event) => {
  canvas.style.cursor = getButterflyUnderMouse(event) ? 'pointer' : '';
});

// Tous les papillons s'envolent : celui qu'on a cliqué d'abord, puis les autres
canvas.addEventListener('click', (event) => {
  const hit = getButterflyUnderMouse(event);
  if (!hit) return;
  if (mixer.time < flightEnd) return; // déjà en vol

  const clicked = butterflies.find(({ object }) => object === hit.object);
  const order = [clicked, ...butterflies.filter((butterfly) => butterfly !== clicked)];
  order
    .filter((butterfly) => butterfly.flight)
    .forEach((butterfly, i) => {
      const delay = i * 0.2; // ***
      butterfly.flight.reset().startAt(mixer.time + delay).play();
      flightEnd = Math.max(flightEnd, mixer.time + delay + butterfly.flight.getClip().duration);
    });
});

// --- Boucle ---
const onResize = () => {
  const width = globalThis.innerWidth;
  const height = globalThis.innerHeight;
  renderer.setSize(width, height);

  camera.aspect = width / height;
  camera.updateProjectionMatrix();

  onDraw();
};
globalThis.addEventListener("resize", onResize);

const onUpdate = () => {
  if (startTime === null) return; // pas encore chargé

  const time = performance.now() / 1000 - startTime;
  arrivals.forEach((arrival) => updateArrival(arrival, time));

  mixer.update(time - previousTime);
  previousTime = time;

  butterflies.forEach(({ material, phase, flight }) => {
    if (flight && flight.isRunning()) {
      material.uniforms.uAmplitude.value = Math.sin(time * 25) * 0.08; // en vol ***
    } else {
      // Au repos : de 0 à 1, les ailes ne passent jamais sous la feuille
      material.uniforms.uAmplitude.value = (0.5 + 0.5 * Math.sin(time * 5 + phase)) * 0.07; // ***
    }
  });

  // Plantes : légère brise, angle très petit pour que les papillons restent sur les feuilles
  plants.forEach(({ object, phase }) => {
    object.rotation.x = Math.sin(time * 1.3 + phase) * 0.02; // ***
    object.rotation.z = Math.sin(time * 0.9 + phase) * 0.02; // ***
  });

  // Plus le verre est haut, plus son ombre est claire (manuel)
  glassShadow.material.opacity = glassShadowOpacity * (1 - Math.min(glass.position.y / fallHeight, 1));
};

const onDraw = () => {
  renderer.render(scene, camera);
};

const onRender = () => {
  controls.update(); // nécessaire avec enableDamping
  onUpdate();
  onDraw();
};

onResize();

renderer.setAnimationLoop(onRender);
