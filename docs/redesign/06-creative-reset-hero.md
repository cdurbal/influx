# INFLUXX — CREATIVE RESET : Expérience Hero Immersive (Awwwards / WebGL)

> **Rupture actée :** Abandon total de la structure SaaS 50/50 (« texte à gauche, 3 cartes à droite, puce au centre »).
> **Objectif :** Trois compositions **plein écran (`100vw × 100vh`) radicalement distinctes**, exploitant de vrais shaders WebGL GLSL, de la profondeur 3D spatiale, des connexions génératives temps réel et une nouvelle sélection photographique éditoriale sombre — tout en conservant strictement les textes, la palette (`#0a0a0a` / `#1dd68a`), les typographies (`Manrope` / `Source Sans 3`) et l'élégance commerciale d'INFLUXX.

---

## 1. Nouvelle sélection photographique éditoriale (18 nouveaux visuels Pexels, 0 logo tiers)

Téléchargés dans `docs/redesign/maquettes/assets-v2/` (Licence Pexels — usage commercial libre, zéro recyclage de l'existant). Après inspection visuelle, **6 nouveaux visuels majeurs** (complétés par 2 visuels retenus de la première sélection) composent une direction artistique sombre, clair-obscur et homogène :

| Fichier | Source Pexels | Univers | Rôle dans les prototypes |
|---|---|---|---|
| `ed-editorial-creator-2.jpg` | [Pexels #15792394](https://www.pexels.com/photo/15792394/) | Mode / Créateur éditorial | Portrait studio clair-obscur sur fond noir pur (fusion naturelle avec `#0a0a0a`) |
| `ed-luxury-brand-2.jpg` | [Pexels #31707005](https://www.pexels.com/photo/31707005/) | Campagne Marque Luxe | Main vaporisant un flacon de parfum avec brume suspendue sur fond noir |
| `ed-sport-moody-2.jpg` | [Pexels #8875199](https://www.pexels.com/photo/8875199/) | Créateur Sport / Fitness | Portrait studio clair-obscur puissant, zéro logo tiers |
| `ed-food-dark-2.jpg` | [Pexels #18864414](https://www.pexels.com/photo/18864414/) | Direction Food / Gastronomie | Nature morte sombre grenade & agrumes très éditoriale |
| `ed-travel-editorial-1.jpg` | [Pexels #17913128](https://www.pexels.com/photo/17913128/) | Créateur Voyage | Photographe au coucher du soleil, lumière dorée |
| `ed-editorial-creator-1.jpg` | [Pexels #34921744](https://www.pexels.com/photo/34921744/) | Portrait Mode | Clair-obscur studio sombre (réserve) |
| `cand-filming-3.jpg` | [Pexels #12673815](https://www.pexels.com/photo/12673815/) | Créateur en tournage | Tournage smartphone + ring light chaud |
| `cand-beauty-1.jpg` | [Pexels #12969358](https://www.pexels.com/photo/12969358/) | Campagne Marque Skincare | Tubes cosmétiques non marqués sur ardoise sombre |

---

## 2. Les 4 effets explorés (code réel fonctionnel dans les prototypes)

1. **A. Image Distortion / Chromatic (WebGL GLSL)** : implémenté en vrai shader WebGL ping-pong FBO (inspiré du module `liquid-hover` de Taste Skill + OGL/Three.js displacement) dans `reset-v1-liquid-stage.html` + filtre chromatique RGB interactif dans `reset-v3-fluid-monolith.html`.
2. **B. Connected Universe (Canvas 2D / SVG génératif)** : champ de 90 particules lumineuses + courbes de Bézier dynamiques à impulsions émeraude réagissant magnétiquement au curseur et au survol des plans dans `reset-v2-spatial-constellation.html`, et arcs lumineux inter-portails dans `reset-v3-fluid-monolith.html`.
3. **C. Floating Layers (Vraie 3D Z-Depth)** : caméra 3D (`perspective(1400px)` + `rotationX/Y` + translation par profondeur `data-z` pilotée par `gsap.quickTo`) sur 7 plans photographiques répartis à 360° autour du centre dans `reset-v2-spatial-constellation.html`.
4. **D. Fluid Atmosphere (Shader GLSL FBM)** : shader fragment WebGL génératif à bruit fractal (`fbm`) noir obsidienne & émeraude `#1dd68a` (zéro violet, conforme Taste Skill) réagissant au curseur dans `reset-v3-fluid-monolith.html`.

---

## 3. Les 3 nouveaux prototypes plein écran à comparer

| Prototype | Fichier à ouvrir dans Chrome | Composition (0 % SaaS split) | Effets interactifs live | Mobile (`390px`) |
|---|---|---|---|---|
| **01 — LIQUID STAGE** | `docs/redesign/maquettes/reset-v1-liquid-stage.html` | **Plein cadre cinématique** (`100vw × 100vh`) : photographie géante plein écran + architecture typographique ancrée en bas + rail de 4 scènes | Shader WebGL liquide ping-pong + séparation chromatique RGB au mouvement du curseur + fondu liquide entre 4 scènes Créateur/Marque (avec bouton pause) | Photo plein écran statique + vignettage sombre + CTA pleine largeur |
| **02 — SPATIAL CONSTELLATION** | `docs/redesign/maquettes/reset-v2-spatial-constellation.html` | **Univers 3D à 360°** : titre & CTA au cœur optique central + **7 plans photo en orbite 3D** tout autour de l'écran | Caméra 3D `gsap.quickTo` + 90 particules + courbes de Bézier lumineuses reliant chaque plan au centre (illumination ciblée au survol) | Typo + CTA en tête + bandeau 2.5D de 3 visuels décalés |
| **03 — FLUID MONOLITH** | `docs/redesign/maquettes/reset-v3-fluid-monolith.html` | **Architecture plein écran 2 registres** : bandeau typographique monumental pleine largeur en haut + **ruban panoramique de 6 portails cinétiques** bord à bord en bas | Shader WebGL fluide FBM obsidienne/émeraude en arrière-plan + expansion élastique des 6 portails au survol + aberration chromatique RGB + arcs lumineux de connexion | Bandeau texte + CTA + grille éditoriale 2×2 épurée |

---

## 4. Prochaine étape

Ouvrez les 3 fichiers `.html` directement dans votre navigateur (les textures WebGL sont pré-embarquées pour fonctionner sans serveur ni erreur CORS sur `file://`), déplacez la souris et testez les interactions, puis indiquez-moi **quelle direction (01, 02 ou 03)** vous validez pour l'implémentation React/Next.js dans le Hero de production.
