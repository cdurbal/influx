# 02 — Direction artistique : Concept 2 « THE CONNECTION » (Spatial Constellation)

> **Socle :** Taste Skill (`design-taste-frontend` v2.5.1) + Identité INFLUXX (`#0a0a0a` obsidienne / `#1dd68a` émeraude / `Manrope` + `Source Sans 3`).

---

## 1. Parti pris créatif

Abandon définitif de la mise en page SaaS binaire (« texte à gauche, 3 cartes à droite »). Le Hero devient une **scène spatiale plein écran (`100vw × 100vh`)** qui incarne en 10 secondes la nature d'INFLUXX : un **univers vivant de mise en relation humaine** où marques et créateurs convergent vers un point de médiation central (le commercial INFLUXX).

## 2. Principes Taste Skill appliqués

- **One section per screen** : le Hero occupe seul le premier écran (`1440×900`, `1024×768`) sans qu'aucun titre de section suivante n'empiète.
- **Equal edges** : la colonne typographique centrale et les marges du périmètre spatial respectent rigoureusement les gouttières et ne génèrent aucun débordement horizontal jusqu'à `320px`.
- **Palette disciplinée** : fond `#0a0a0a`, surfaces `#131315` / `#1a1a1d`, accent émeraude `#1dd68a` et sarcelle discret `#3ccfcf`. **Zéro violet, zéro lavande, zéro néon gaming.**
- **Lisibilité prioritaire** : un halo radial sombre central garantit un contraste WCAG AA/AAA entre le H1 `#f5f5f7`, le lead `#a1a1aa`, les CTA et les flux lumineux en arrière-plan.
- **Sobriété des effets** : 1 contexte WebGL léger (atmosphère fluide) + 1 canvas 2D haute précision (constellation & faisceaux) + micro-interactions réactives au survol.

## 3. Intégration des 4 familles d'effets visuels

1. **Connected Universe *(effet central)*** : champ de 90 particules lumineuses émeraude + 7 courbes de Bézier dynamiques reliant chaque plan photo (Marque ou Créateur) au cœur optique INFLUXX (« Nouvelle proposition reçue »). Des impulsions lumineuses parcourent chaque courbe ; le survol d'un plan illumine sa connexion (`opacity: 0.88`, épaisseur `2.2px`).
2. **Floating Layers *(profondeur 3D)*** : 7 photographies éditoriales disposées à 360° autour du centre sur deux profondeurs Z distinctes (premier plan `z > 0`, arrière-plan atténué `z < 0`). Une caméra 3D (`perspective(1400px)`, inertie `gsap.quickTo`) incline et déplace les plans proportionnellement à leur profondeur au mouvement du curseur.
3. **Image Distortion / Chromatic *(révélation tactile)*** : au survol d'un plan photo, un décalage chromatique RGB subtil (`±2.4px` via filtre SVG `<feColorMatrix>` + `<feOffset>`) accompagne un zoom interne fluide (`scale(1.06)`), conférant un rendu optique d'objectif cinéma sans altérer la lisibilité au repos.
4. **Fluid Atmosphere *(arrière-plan vivant)*** : shader fragment WebGL GLSL à bruit fractal (`FBM`, 4 octaves) oscillant lentement entre `#0a0a0a` (obsidienne) et `#0f2118` / `#1dd68a` (émeraude subtil), réagissant doucement à la position du curseur.

## 4. Prototypes de référence validés
- Prototype Hero isolé : [reset-v2-spatial-constellation.html](file:///c:/Users/cdurb/Documents/Workspaces/influx/docs/redesign/maquettes/reset-v2-spatial-constellation.html)
- Prototype Page Complète (Hero Spatial Constellation + Suite Concept 2 Studio) : [prototype-page-complete-constellation-studio.html](file:///c:/Users/cdurb/Documents/Workspaces/influx/docs/redesign/maquettes/prototype-page-complete-constellation-studio.html)
