# 12 — Plan détaillé des Commits (10 Commits indépendants)

> **Règle de conduite (Phase 5) :** 1 seul commit par intervention, tests exécutés, rendu vérifié en navigateur, rapport produit, puis **attente explicite de validation utilisateur** avant le commit suivant.

---

### Lot 0 — Cadrage et spécifications

#### `C0-1` — Dossier de spécifications et prototypes de référence
- **Objectif :** Figer l'audit, la direction artistique, l'architecture, le storyboard et le plan d'exécution avant toute ligne de code produit.
- **Description détaillée :** Committer `docs/redesign-home/01` à `12` ainsi que le prototype validé de référence.
- **Fichiers concernés :** `docs/redesign-home/*.md` (12 fichiers).
- **Dépendances :** Aucune.
- **Modèle Gemini recommandé :** Gemini 4 Pro (ou Gemini 4 Neon).
- **Niveau de raisonnement :** `MEDIUM`.
- **Tests attendus :** Vérification liens internes Markdown et `pnpm format:check` sur `docs/redesign-home/`.
- **Critères d'acceptation :** Validation explicite du fondateur sur les 12 documents.
- **Risques éventuels :** Aucun risque applicatif (documentation seule).

---

### Lot 1 — Socle technique et univers graphique

#### `C1-1` — Ajout de la dépendance `gsap` et des 7 photographies WebP optimisées
- **Objectif :** Installer GSAP dans `@influx/web` et héberger localement les 7 visuels éditoriaux optimisés WebP avec leurs crédits Pexels.
- **Description détaillée :**
  - Installer `gsap` dans `apps/web/package.json` (`pnpm --filter @influx/web add gsap`).
  - Convertir et copier les 7 visuels sélectionnés en `.webp` (< 200 Ko total) dans `apps/web/src/content/images/hero-connection/`.
  - Créer `apps/web/src/content/hero-connection-images.ts` (imports statiques `StaticImageData` + points focaux).
  - Mettre à jour `apps/web/src/content/images/CREDITS.md` (garde-fou G4).
- **Fichiers concernés :** `apps/web/package.json`, `pnpm-lock.yaml`, `apps/web/src/content/images/hero-connection/*.webp`, `apps/web/src/content/hero-connection-images.ts`, `apps/web/src/content/images/CREDITS.md`.
- **Dépendances :** `C0-1`.
- **Modèle Gemini recommandé :** Gemini 4 Hydrogen (Medium).
- **Niveau de raisonnement :** `LOW`.
- **Tests attendus :** `pnpm --filter @influx/web typecheck`, `pnpm --filter @influx/web lint`, `pnpm --filter @influx/web test` (vérification `guards.test.ts`).
- **Critères d'acceptation :** 7 fichiers WebP présents et < 200 Ko au total, crédits renseignés, 0 erreur TypeScript/ESLint.
- **Risques éventuels :** Garde-fou G4 (`guards.test.ts`) vérifiant la correspondance exacte entre fichiers images et `CREDITS.md`.

#### `C1-2` — Feuille CSS scopée `hero-connection.css` et configuration des 7 plans
- **Objectif :** Poser les styles locaux isolés du Hero (cœur optique central, perspective 3D, positions des 7 plans, breakpoints `1440/1024/768/390`, `prefers-reduced-motion`) sans toucher au CSS global.
- **Description détaillée :**
  - Créer `apps/web/src/components/landing/hero/hero-connection.css` (uniquement des classes `.hero-conn-*` appuyées sur les variables existantes de `tokens.css`).
  - Créer `apps/web/src/components/landing/hero/hero-planes.ts` (tableau typé des 7 plans : `id`, `imageId`, `slotClass`, `depthZ`, `role`, `showOnMobile`).
- **Fichiers concernés :** `apps/web/src/components/landing/hero/hero-connection.css`, `apps/web/src/components/landing/hero/hero-planes.ts`.
- **Dépendances :** `C1-1`.
- **Modèle Gemini recommandé :** Gemini 4 Hydrogen.
- **Niveau de raisonnement :** `MEDIUM`.
- **Tests attendus :** `pnpm --filter @influx/web typecheck`, `pnpm --filter @influx/web lint`, `pnpm --filter @influx/web test:artifacts` (vérifie que `tokens.css` est intact).
- **Critères d'acceptation :** Zéro modification de `tokens.css` ou `globals.css`, zéro valeur violet/lavande, règle `@media (prefers-reduced-motion: reduce)` présente.
- **Risques éventuels :** Vérifier qu'aucun règle CSS ne fuit hors de `.hero-conn`.

#### `C1-3` — Refonte SSR de `HeroSection.tsx` et création de `HeroMobileStrip.tsx` (socle statique)
- **Objectif :** Remplacer la mise en page 6/6 de `HeroSection.tsx` par la nouvelle architecture centrée Spatial Constellation en rendu statique SSR + bandeau mobile 3 cartes, en conservant 100 % des textes et CTA.
- **Description détaillée :**
  - Créer `apps/web/src/components/landing/hero/HeroMobileStrip.tsx` (3 visuels décalés visibles `< 1024px`, `aria-hidden="true"`).
  - Mettre à jour `apps/web/src/components/landing/HeroSection.tsx` pour importer `hero-connection.css`, rendre le cœur optique central (`visualChip`, `overline`, `h1`, `lead`, `<AudienceDoors idPrefix="hero" />`, `reassurance`) et `HeroMobileStrip`.
  - Respecter strictement CA22 (0 `style={...}`) et CA23 (0 texte accessible littéral).
- **Fichiers concernés :** `apps/web/src/components/landing/HeroSection.tsx`, `apps/web/src/components/landing/hero/HeroMobileStrip.tsx`.
- **Dépendances :** `C1-2`.
- **Modèle Gemini recommandé :** Gemini 4 Hydrogen / Neon.
- **Niveau de raisonnement :** `MEDIUM`.
- **Tests attendus :** `typecheck`, `lint`, capture navigateur `/fr` et `/en` à `1440px` et `390px`, comparaison textuelle stricte FR/EN.
- **Critères d'acceptation :** **Jalon 1 atteint** — textes 100 % identiques, CTA fonctionnels, 0 erreur console/ESLint.
- **Risques éventuels :** Vérifier que `<AudienceDoors idPrefix="hero" />` garde sa mise en page centrée sur desktop et pleine largeur sur mobile sans modifier `AudienceDoors.tsx`.

---

### Lot 2 — Connected Universe

#### `C2-1` — Orchestrateur `HeroSpatialStage.tsx` et affichage statique des 7 plans orbitaux (`HeroOrbitPlanes.tsx`)
- **Objectif :** Afficher les 7 photographies éditoriales à 360° autour du cœur central sur desktop (`≥ 1024px`) et fournir l'orchestrateur client (refs curseur, ref plan survolé, `IntersectionObserver`).
- **Description détaillée :**
  - Créer `apps/web/src/components/landing/hero/HeroOrbitPlanes.tsx` (rend les 7 plans avec `next/image`, enregistre chaque élément DOM dans `planeRefs` et notifie `hoveredIdRef` au survol, sans animation GSAP encore).
  - Créer `apps/web/src/components/landing/hero/HeroSpatialStage.tsx` (`"use client"`, gère `IntersectionObserver` + `pointerRef`) et le brancher dans `HeroSection.tsx`.
- **Fichiers concernés :** `apps/web/src/components/landing/hero/HeroSpatialStage.tsx`, `apps/web/src/components/landing/hero/HeroOrbitPlanes.tsx`, `apps/web/src/components/landing/HeroSection.tsx`.
- **Dépendances :** `C1-3`.
- **Modèle Gemini recommandé :** Gemini 4 Neon.
- **Niveau de raisonnement :** `MEDIUM`.
- **Tests attendus :** `typecheck`, `lint`, contrôle visuel `1440×900` et `1024×768` (zéro chevauchement avec le texte central).
- **Critères d'acceptation :** 7 plans rendus à `1440px`, 5 plans à `1024px`, 0 sur `< 1024px`, 0 re-render au survol.
- **Risques éventuels :** Chevauchement des plans `p-5`/`p-7` avec le H1 sur écrans `1024–1200px` → à masquer sous `1280px` via CSS.

#### `C2-2` — Moteur Canvas 2D `HeroConnectionCanvas.tsx` (Connected Universe)
- **Objectif :** Implémenter l'effet central : 90 particules lumineuses + 7 courbes de Bézier dynamiques à impulsions émeraude reliant chaque plan au centre INFLUX.
- **Description détaillée :**
  - Créer `apps/web/src/components/landing/hero/HeroConnectionCanvas.tsx` (`"use client"`).
  - Calculer les ancres en temps réel depuis `planeRefs` relatifs à la section Hero, animer les impulsions `#1dd68a` et intensifier la courbe du plan survolé (`hoveredIdRef`).
  - Pause automatique lorsque `!isVisibleRef.current` ; dessin d'une seule frame statique propre sous `prefers-reduced-motion: reduce`.
- **Fichiers concernés :** `apps/web/src/components/landing/hero/HeroConnectionCanvas.tsx`, `apps/web/src/components/landing/hero/HeroSpatialStage.tsx`.
- **Dépendances :** `C2-1`.
- **Modèle Gemini recommandé :** Gemini 4 Neon.
- **Niveau de raisonnement :** `HIGH`.
- **Tests attendus :** `typecheck`, `lint`, vérification visuelle desktop (`1440px` + `1024px`) avec survol d'un plan, vérification pause hors viewport et `reduced-motion`.
- **Critères d'acceptation :** **Jalon 2 atteint** — connexions fluides à 60 fps, illumination réactive au survol, 0 erreur console/CSP.
- **Risques éventuels :** Désalignement des arcs au resize ou au scroll → recalcul propre sur `ResizeObserver` + coordonnées relatives à `heroRef.getBoundingClientRect().top`.

---

### Lot 3 — Effets visuels et motion design

#### `C3-1` — Floating Layers : caméra 3D GSAP (`quickTo`) et chorégraphie d'entrée
- **Objectif :** Donner vie à la profondeur 3D des 7 plans au mouvement du curseur et séquencer leur entrée au chargement.
- **Description détaillée :**
  - Dans `HeroOrbitPlanes.tsx`, brancher `gsap.context()` + `gsap.matchMedia()` (`(min-width: 1024px) and (pointer: fine) and (prefers-reduced-motion: no-preference)`).
  - Entrée échelonnée (`scale` + `opacity`) des plans sans jamais toucher à l'opacité SSR du H1/CTA.
  - Caméra 3D `rotationX/Y` et parallaxe par `depthZ` via `gsap.quickTo` amorti (`power3.out`).
- **Fichiers concernés :** `apps/web/src/components/landing/hero/HeroOrbitPlanes.tsx`, `apps/web/src/components/landing/hero/HeroSpatialStage.tsx`.
- **Dépendances :** `C2-2`.
- **Modèle Gemini recommandé :** Gemini 4 Neon.
- **Niveau de raisonnement :** `HIGH`.
- **Tests attendus :** `typecheck`, `lint`, vérification interactive curseur dans Chromium, test cleanup au démontage (navigation `/` → `/fr/inscription` → retour).
- **Critères d'acceptation :** Parallaxe fluide sans saccade, zéro fuite mémoire/listener au démontage, 100 % inactif sur mobile et `reduced-motion`.
- **Risques éventuels :** Conflit de `transform` CSS hover vs GSAP → séparer le conteneur animé par GSAP (`.hero-conn-plane`) de l'image interne zoomée en CSS.

#### `C3-2` — Image Distortion / Chromatic : filtre SVG RGB au survol
- **Objectif :** Ajouter la séparation chromatique RGB subtile (`±2.4px`) sur les photographies orbitales au survol desktop.
- **Description détaillée :**
  - Créer `apps/web/src/components/landing/hero/HeroChromaFilter.tsx` contenant uniquement le `<svg aria-hidden="true">` et `<filter id="influx-hero-chroma">`.
  - Lier `filter: url(#influx-hero-chroma)` dans `hero-connection.css` uniquement sur `@media (hover: hover) and (prefers-reduced-motion: no-preference) { .hero-conn-plane:hover img }`.
- **Fichiers concernés :** `apps/web/src/components/landing/hero/HeroChromaFilter.tsx`, `apps/web/src/components/landing/hero/HeroSpatialStage.tsx`, `apps/web/src/components/landing/hero/hero-connection.css`.
- **Dépendances :** `C3-1`.
- **Modèle Gemini recommandé :** Gemini 4 Hydrogen.
- **Niveau de raisonnement :** `LOW`.
- **Tests attendus :** `typecheck`, `lint`, capture navigateur au survol d'un plan confirmant le liseré chromatique subtil.
- **Critères d'acceptation :** Zéro coût CPU au repos, effet visible et élégant au survol, désactivé sous `reduced-motion`.
- **Risques éventuels :** Vérifier l'absence de clipping/artefact Safari/Chromium sur les bords arrondis (`overflow: hidden`).

#### `C3-3` — Fluid Atmosphere : shader WebGL GLSL FBM obsidienne & émeraude
- **Objectif :** Intégrer l'arrière-plan fluide génératif WebGL réagissant au curseur avec repli statique garanti et libération propre du contexte.
- **Description détaillée :**
  - Créer `apps/web/src/components/landing/hero/HeroFluidAtmosphere.tsx` (`"use client"`).
  - Compiler le fragment shader FBM 4 octaves (obsidienne `#0a0a0a` + émeraude `#1dd68a`), résolution 65 % DPR, mise en pause hors viewport (`isVisibleRef`), fallback silencieux si `getContext("webgl")` échoue ou compilation shader KO, et `WEBGL_lose_context` au démontage.
- **Fichiers concernés :** `apps/web/src/components/landing/hero/HeroFluidAtmosphere.tsx`, `apps/web/src/components/landing/hero/HeroSpatialStage.tsx`.
- **Dépendances :** `C3-2`.
- **Modèle Gemini recommandé :** Gemini 4 Neon.
- **Niveau de raisonnement :** `HIGH`.
- **Tests attendus :** `typecheck`, `lint`, vérification WebGL actif (1 seul contexte), test fallback WebGL désactivé, test `reduced-motion`.
- **Critères d'acceptation :** **Jalon 3 atteint** — 4 effets actifs et harmonieux, 0 erreur WebGL, 0 violation CSP.
- **Risques éventuels :** Compatibilité WebGL sur GPU intégrés ou navigateurs headless → fallback CSS radial déjà présent sous le canvas.

---

### Lot 4 — Intégration, QA multi-viewports et optimisation

#### `C4-1` — Ajustements responsive (`1440 / 1024 / 768 / 390 / 320`), accessibilité & audit Taste Skill
- **Objectif :** Peaufiner les espacements, tailles de plans et contrastes aux 5 largeurs, valider l'accessibilité `axe-core`, la performance LCP/CLS et les règles Taste Skill.
- **Description détaillée :**
  - Capturer et inspecter `/fr` et `/en` à `1440×900`, `1024×768`, `768×1024`, `390×844` et `320px`.
  - Corriger tout micro-décalage, tap-size (< 44 px) ou contraste détecté.
  - Exécuter un script de vérification d'égalité textuelle stricte FR & EN avant/après.
- **Fichiers concernés :** `apps/web/src/components/landing/hero/hero-connection.css` (ajustements fins si nécessaire).
- **Dépendances :** `C3-3`.
- **Modèle Gemini recommandé :** Gemini 4 Neon.
- **Niveau de raisonnement :** `HIGH`.
- **Tests attendus :** Captures 4 viewports + `320px`, audit `axe-core` (0 violation), vérification textuelle FR/EN, `perf` LCP/CLS.
- **Critères d'acceptation :** Zéro débordement horizontal à `320px`, textes 100 % identiques, 0 violation a11y/CSP.
- **Risques éventuels :** Longueur légèrement différente entre titres FR et EN à `1024px` → vérifier les deux locales systématiquement.

#### `C4-2` — Mise à jour contrôlée des fixtures vitrine et validation complète (`pnpm check` + E2E)
- **Objectif :** Mettre à jour l'empreinte attendue de `vitrine-unchanged.spec.ts` suite à la refonte validée du Hero et prouver l'absence totale de régression sur le reste du site.
- **Description détaillée :**
  - Exécuter `pnpm --filter @influx/web e2e:record-vitrine` (uniquement si `HeroSection` modifie l'empreinte mesurée) et vérifier que les empreintes des autres sections / boutons partagés n'ont pas dérivé.
  - Lancer la suite intégrale : `pnpm check` (`format:check`, `typecheck`, `lint`, `test`, `build`, `test:artifacts`) + `landing-navigation.spec.ts`, `landing-signup.spec.ts`, `security-headers.spec.ts`, `vitrine-unchanged.spec.ts`.
  - Produire le rapport final (fichiers modifiés, dépendances, vérifications, captures).
- **Fichiers concernés :** `apps/web/e2e/fixtures/vitrine-computed-styles.json` (et `vitrine-states.json` si impacté).
- **Dépendances :** `C4-1`.
- **Modèle Gemini recommandé :** Gemini 4 Hydrogen / Neon.
- **Niveau de raisonnement :** `MEDIUM`.
- **Tests attendus :** `pnpm check` + suite Playwright E2E vitrine/sécurité/navigation.
- **Critères d'acceptation :** **Jalon 4 atteint** — 100 % des checks verts, zéro régression hors Hero.
- **Risques éventuels :** Une modification involontaire d'un style global ferait échouer `keo-tokens.artifacts.ts` ou les tests membre — vérifié automatiquement par `pnpm check`.
