# Terrarium aux papillons

Projet three.js – ECV M2.

Un terrarium en verre, low poly, se construit sous nos yeux : le verre, la terre, les rochers, les plantes, puis 8 papillons. Un clic sur un papillon fait s'envoler les 8, l'un après l'autre : chacun sort du terrarium, vole, puis revient se poser sur sa feuille.

La scène est modélisée et assemblée dans Blender. Les vols sont faits dans Blender puis joués dans three.js.

![Le terrarium terminé, avec les papillons posés sur les feuilles](butterfly-project/docs/terrarium.png)

## Lancer le projet

Il faut [Node.js](https://nodejs.org/) et [pnpm](https://pnpm.io/).

```bash
cd butterfly-project
pnpm install   # installe three.js et Vite
pnpm dev       # lance le site sur http://localhost:5173
```

Pour une version en ligne : `pnpm build` crée le dossier `butterfly-project/dist/`, à déposer sur un hébergeur.

## Ce qu'on voit

| Moment | Ce qui se passe |
|---|---|
| Chargement | Les objets arrivent un par un : le verre tombe, la terre se verse, les rochers tombent, les plantes poussent, puis les papillons apparaissent sur leurs feuilles. |
| Au repos | Les papillons ouvrent et ferment lentement leurs ailes, chacun à son rythme. Les plantes ondulent doucement. |
| Survol d'un papillon | La souris devient une main : on peut cliquer. |
| Clic sur un papillon | Les 8 papillons s'envolent, le papillon cliqué en premier, puis les autres toutes les 0,2 s. Ils battent des ailes plus vite en vol, puis se reposent. |
| Premier clic sur la page | Une ambiance de forêt démarre, très discrète, en boucle. |

La caméra se tourne à la souris (OrbitControls). Elle ne peut pas passer sous le sol ni rentrer dans le terrarium.

**Le chargement** : le verre tombe, la terre se verse, les rochers tombent, les plantes poussent.

![Les 4 étapes de l'arrivée des objets](butterfly-project/docs/construction.png)

| Après un clic : les papillons s'envolent | De plus près, avec la molette |
|---|---|
| ![Les papillons sortent du terrarium par le haut](butterfly-project/docs/vol.png) | ![Gros plan sur les plantes et les papillons](butterfly-project/docs/gros-plan.png) |

## Fichiers

```
├── butterfly-project/              le site three.js
│   ├── index.html                  page qui charge src/main.js
│   ├── src/main.js                 toute la partie three.js
│   ├── docs/                       captures d'écran du README
│   ├── public/
│   │   ├── models/terrarium.glb    la scène Blender, avec les 8 vols
│   │   ├── textures/
│   │   │   ├── hdr/brown_photostudio_02_1k.hdr   reflets et éclairage
│   │   │   └── glass_shadow.png                  fausse ombre du verre
│   │   └── sounds/soundreality-birds-forest-nature-445379.mp3   ambiance
│   └── blender/butterfly.png       image des papillons
└── blender/                        la scène Blender
    ├── rendu/                      capture de la scène dans Blender
    └── src/
        ├── SCENE.blend             scène complète, avec les trajets et les 8 vols
        └── assets/butterfly.png    image des papillons
```

## Étapes de développement

1. **Le terrarium** : d'abord le verre seul, avec un simple cube à l'intérieur pour tester la transparence du verre.
2. **Les plantes et les pierres** : modélisées dans Blender, puis ajoutées dans le terrarium.
3. **Les papillons** : choisis pour reprendre la technique des oiseaux vue en cours. Chaque papillon est un plan avec son image, qui bat des ailes avec le même shader que l'oiseau.
4. **Les ombres** : de vraies ombres pour les objets, et une fausse ombre pour le verre.
5. **Les trajets** : les vols des papillons, faits dans Blender, d'abord sur un papillon, puis sur les 8.
6. **Le fond** : une couleur mauve grisé, qui fait ressortir le vert des plantes.
7. **La musique** : une ambiance de forêt, discrète, qui démarre au premier clic.
8. **Les finitions** : l'arrivée des objets un par un, les plantes qui ondulent et la souris qui devient une main sur un papillon.

## Méthode

### 1. La scène dans Blender

Le terrarium est modélisé dans Blender avec des formes simples et le moins de triangles possible. Il est exporté en un seul fichier, `terrarium.glb`. Dans three.js, chaque objet est retrouvé par son nom : `Glass`, `Soil`, `Rock_1` à `Rock_5`, `Plant_1` à `Plant_3` et `Butterfly_1` à `Butterfly_8`.

Chaque papillon est un plan avec 2 cartes UV :
- `uv` va de 0 à 1 sur le plan et sert au battement des ailes ;
- `uv1` place l'image du papillon sur le plan.

### 2. Les vols dans Blender

Les vols reprennent la méthode du cours : **NurbsPath + contrainte Follow Path + Bake Action**.

Pour chaque papillon :

1. Un trajet `Path_Butterfly_N` (Nurbs Path), avec une forme différente pour chaque papillon. Le papillon décolle vers l'avant et se pose en arrivant par l'arrière, pour ne pas faire de demi-tour sur sa feuille.
2. Une contrainte Follow Path sur le papillon (Follow Curve, Forward -Y, Up Z, Fixed Position).
3. 2 images clés sur Offset Factor : 0 à la première image, 1 à la dernière.
4. Un Bake Action (Visual Keying + Clear Constraints), qui transforme le suivi du trajet en vraies images clés.
5. La pose sur la feuille, remise à la première et à la dernière image, avec un décollage et un atterrissage adoucis.
6. L'animation renommée `Butterfly_N_Fly`, pour la retrouver par son nom dans three.js.

![Les 8 trajets des papillons dans Blender](butterfly-project/docs/blender.png)

*Dans Blender : les 8 trajets (lignes noires) au-dessus du terrarium. Après le Bake Action, `Butterfly_8` a une image clé à chaque image (losanges jaunes dans la timeline, en bas). C'est pour ça que sa position et sa rotation sont en jaune.*

Export : se placer à l'image 1, puis exporter en glTF avec **Animation** coché, et Cameras et Punctual Lights décochés.

### 3. Dans three.js (`butterfly-project/src/main.js`)

| Partie | Comment |
|---|---|
| Verre | `MeshPhongMaterial` de l'exemple three.js « webgl_materials_cubemap_refraction », avec la HDRi comme reflet (`envMap`, `combine: MixOperation`), transparent. |
| Papillons | Le `ShaderMaterial` de l'oiseau du cours : le vertex shader lève les ailes selon `abs(uv.x * 2 - 1)`, et le fragment shader affiche l'image et efface le fond transparent (`discard`). `customDepthMaterial` donne aux ombres la forme du papillon. |
| Vols | Système d'animation du manuel three.js : `AnimationMixer`, puis `AnimationClip.findByName(clips, 'Butterfly_N_Fly')`. Chaque vol est joué une fois (`LoopOnce`, `clampWhenFinished`), avec un départ décalé (`startAt`). |
| Clic et survol | `Raycaster` (manuel three.js, « Picking ») : un rayon part de la caméra, passe par la souris, et on regarde s'il touche un papillon. Les clics sont ignorés tant que tous les papillons ne sont pas posés. |
| Arrivée des objets | Chaque objet a un délai et un effet (`fall`, `fill`, `grow`), avec des courbes d'animation d'[easings.net](https://easings.net). |
| Plantes | Elles penchent d'environ 1° autour de leur base, avec `Math.sin`. L'angle reste petit pour que les papillons posés restent sur leurs feuilles. |
| Lumières | HDRi (`scene.environment`), `HemisphereLight` et `DirectionalLight`. La lumière d'ambiance est faible pour garder du relief. |
| Ombres | Manuel three.js « Shadows ». Un sol invisible (`ShadowMaterial`) reçoit l'ombre. Le verre a une fausse ombre (une image posée au sol), parce qu'une vraie ombre mettrait tout l'intérieur dans le noir. |
| Son | `AudioListener` sur la caméra et un `Audio` en boucle. Il démarre au premier clic, car les navigateurs bloquent le son avant toute action de l'utilisateur. |

## Sources

| Élément | Source | Licence |
|---|---|---|
| HDRi « Brown Photostudio 02 » | [Poly Haven](https://polyhaven.com/a/brown_photostudio_02) | CC0 (libre) |
| Son « birds forest nature » | [Pixabay](https://pixabay.com/sound-effects/) | Licence Pixabay (gratuit, sans obligation de citer l'auteur) |
| Image des papillons (`butterfly.png`) | Générée par IA | – |
| Shader des papillons | Exemple de l'oiseau du cours (`bird.js`) | – |
| Verre | Exemple three.js [webgl_materials_cubemap_refraction](https://threejs.org/examples/#webgl_materials_cubemap_refraction) | MIT |
| Animation, clic, ombres | [Manuel three.js](https://threejs.org/manual/) : Animation System, Picking, Shadows | MIT |

## Technologies

- [three.js](https://threejs.org/) 0.186
- [Vite](https://vite.dev/) 8
- Blender 5.3
