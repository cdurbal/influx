# 12 — Plan détaillé des Commits (Plan étendu : 13 Commits de développement)

> **Règle de conduite :** 1 seul commit de développement à la fois, tests exécutés, rendu vérifié, rapport produit, puis **attente explicite de validation** avant le commit suivant.

---

### Lot 1 — Socle technique et univers graphique

#### `C1-1` — Dépendance `gsap`, 8 photos éditoriales `img-conn-01..08.jpg` et manifeste `CREDITS.md`
- **Objectif :** Installer `gsap` dans `@influx/web`, intégrer les 8 nouvelles photographies Pexels conformes au garde-fou G4 (`src/content/images/img-conn-01..08.jpg` + `CREDITS.md`) et exposer `src/content/hero-connection-images.ts`.
- **Fichiers concernés :** `apps/web/package.json`, `pnpm-lock.yaml`, `apps/web/src/content/images/img-conn-01..08.jpg`, `apps/web/src/content/images/CREDITS.md`, `apps/web/src/content/hero-connection-images.ts`.
- **Dépendances :** `C0-1`.
- **Modèle Gemini recommandé :** Gemini 4 Hydrogen (Medium) / Neon. · **Raisonnement :** `LOW`.
- **Tests attendus :** `pnpm --filter @influx/web typecheck`, `lint`, `test` (notamment `guards.test.ts` G4).
- **Critères d'acceptation :** G4 vert, 0 warning ESLint/TS, `gsap` résolu.
- **Risques :** Format exact du tableau `CREDITS.md` exigé par G4 (`https://www.pexels.com/@...`, `https://www.pexels.com/photo/...`, `Licence Pexels`).

#### `C1-2` — Configuration typée des plans orbitaux (`hero-planes.ts`) et lecteur de tokens couleurs runtime
- **Objectif :** Préparer la configuration déclarative des 7 plans 3D (`hero-planes.ts`) et un utilitaire `hero-theme.ts` lisant les couleurs de `tokens.css` via `getComputedStyle` (zéro hex/rgba en dur dans `src/`, conforme G3/CA22).
- **Fichiers concernés :** `apps/web/src/components/landing/hero/hero-planes.ts`, `apps/web/src/components/landing/hero/hero-theme.ts`.
- **Dépendances :** `C1-1`.
- **Modèle Gemini recommandé :** Gemini 4 Hydrogen. · **Raisonnement :** `MEDIUM`.
- **Tests attendus :** `typecheck`, `lint`, `test` (`guards.test.ts` G3).
- **Critères d'acceptation :** 0 couleur/longueur littérale dans `apps/web/src/`, 0 modification de `tokens.css`.
- **Risques :** G3 interdit les littéraux hex/px/rem/vh/vw dans `src/` → tout passe par tokens Tailwind ou constantes numériques adimensionnelles.

---

### Lot 2 — Hero : Structure SSR & Connected Universe

#### `C2-1` — Refonte SSR de `HeroSection.tsx` et création de `HeroMobileStrip.tsx`
- **Objectif :** Remplacer le split 6/6 par le cœur optique central SSR + bandeau mobile 3 cartes (`< 1024px`), 100 % des textes FR/EN et CTA intacts.
- **Fichiers concernés :** `apps/web/src/components/landing/HeroSection.tsx`, `apps/web/src/components/landing/hero/HeroMobileStrip.tsx`.
- **Dépendances :** `C1-2`.
- **Modèle Gemini recommandé :** Gemini 4 Neon. · **Raisonnement :** `MEDIUM`.
- **Tests attendus :** `typecheck`, `lint`, `guards.test.ts`, captures `/fr` & `/en` à `1440px` et `390px`, diff textuel 0.
- **Critères d'acceptation :** H1 + CTA lisibles dès le SSR, CA22/CA23 respectés.

#### `C2-2` — Orchestrateur `HeroSpatialStage.tsx` et affichage 360° des 7 plans (`HeroOrbitPlanes.tsx`)
- **Objectif :** Positionner les 7 plans photographiques autour du centre sur desktop (`≥ 1024px`), orchestrer `pointerRef`, `hoveredIdRef` et `IntersectionObserver`.
- **Fichiers concernés :** `apps/web/src/components/landing/hero/HeroSpatialStage.tsx`, `apps/web/src/components/landing/hero/HeroOrbitPlanes.tsx`, `apps/web/src/components/landing/HeroSection.tsx`.
- **Dépendances :** `C2-1`.
- **Modèle Gemini recommandé :** Gemini 4 Neon. · **Raisonnement :** `MEDIUM`.
- **Tests attendus :** `typecheck`, `lint`, captures `1440×900` et `1024×768` (zéro chevauchement texte).

#### `C2-3` — Moteur Canvas 2D `HeroConnectionCanvas.tsx` (Connected Universe)
- **Objectif :** 90 particules lumineuses + 7 arcs de Bézier à impulsions émeraude reliant chaque plan au centre, illumination au survol, pause hors viewport et frame statique `reduced-motion`.
- **Fichiers concernés :** `apps/web/src/components/landing/hero/HeroConnectionCanvas.tsx`, `apps/web/src/components/landing/hero/HeroSpatialStage.tsx`.
- **Dépendances :** `C2-2`.
- **Modèle Gemini recommandé :** Gemini 4 Neon. · **Raisonnement :** `HIGH`.
- **Tests attendus :** `typecheck`, `lint`, `guards.test.ts`, vérification visuelle 60 fps + survol + `reduced-motion`.
- **Critères d'acceptation :** **Jalon 2 atteint**.

---

### Lot 3 — Hero : Floating Layers, Chromatic & Fluid Atmosphere

#### `C3-1` — Floating Layers : caméra 3D GSAP (`quickTo`) et entrée chorégraphiée
- **Objectif :** Activer la perspective 3D, l'entrée séquencée des plans et la parallaxe curseur amortie (`gsap.context()` + `gsap.matchMedia()`).
- **Fichiers concernés :** `apps/web/src/components/landing/hero/HeroOrbitPlanes.tsx`, `apps/web/src/components/landing/hero/HeroSpatialStage.tsx`.
- **Dépendances :** `C2-3`.
- **Modèle Gemini recommandé :** Gemini 4 Neon. · **Raisonnement :** `HIGH`.
- **Tests attendus :** `typecheck`, `lint`, vérification interactive curseur et cleanup navigation.

#### `C3-2` — Image Distortion / Chromatic : filtre SVG RGB au survol (`HeroChromaFilter.tsx`)
- **Objectif :** Ajouter le filtre SVG `<filter id="influx-hero-chroma">` appliqué au survol desktop sur les plans orbitaux.
- **Fichiers concernés :** `apps/web/src/components/landing/hero/HeroChromaFilter.tsx`, `apps/web/src/components/landing/hero/HeroSpatialStage.tsx`, `apps/web/src/components/landing/hero/HeroOrbitPlanes.tsx`.
- **Dépendances :** `C3-1`.
- **Modèle Gemini recommandé :** Gemini 4 Hydrogen. · **Raisonnement :** `LOW`.
- **Tests attendus :** `typecheck`, `lint`, capture au survol.

#### `C3-3` — Fluid Atmosphere : shader WebGL GLSL FBM (`HeroFluidAtmosphere.tsx`)
- **Objectif :** Arrière-plan WebGL obsidienne/émeraude (résolution 65 % DPR, pause hors viewport, fallback CSS si WebGL indisponible, `WEBGL_lose_context` au démontage).
- **Fichiers concernés :** `apps/web/src/components/landing/hero/HeroFluidAtmosphere.tsx`, `apps/web/src/components/landing/hero/HeroSpatialStage.tsx`.
- **Dépendances :** `C3-2`.
- **Modèle Gemini recommandé :** Gemini 4 Neon. · **Raisonnement :** `HIGH`.
- **Tests attendus :** `typecheck`, `lint`, `guards.test.ts`, vérification WebGL (1 contexte) + fallback + CSP.
- **Critères d'acceptation :** **Jalon 3 atteint**.

---

### Lot 4 — Refonte Sections 2 à 10 & Footer (Concept 2 Studio)

#### `C4-1` — Sections `ProblemSection.tsx`, `MethodSection.tsx` et `CreatorNetworkSection.tsx`
- **Objectif :** Habillage Studio des sections 2 à 4 (cartes friction + filet confidentialité, accordéon Studio + photo sticky, bannière Réseau créateurs avec mosaïque 3 portraits `img-conn-08/04/07`).
- **Fichiers concernés :** `ProblemSection.tsx`, `MethodSection.tsx`, `CreatorNetworkSection.tsx`.
- **Dépendances :** `C3-3`.
- **Modèle Gemini recommandé :** Gemini 4 Neon. · **Raisonnement :** `MEDIUM`.
- **Tests attendus :** `typecheck`, `lint`, `guards.test.ts`, captures desktop/mobile, diff textuel 0.

#### `C4-2` — Sections `UseCasesSection.tsx` (Bento asymétrique) et `HowItWorksSection.tsx`
- **Objectif :** Grille Bento asymétrique 12 colonnes (`7/5`, `6/6`) pour Cas d'usage + cartes Studio et jauge `80 %` préparée pour l'animation dans Pour commencer.
- **Fichiers concernés :** `UseCasesSection.tsx`, `HowItWorksSection.tsx`.
- **Dépendances :** `C4-1`.
- **Modèle Gemini recommandé :** Gemini 4 Neon. · **Raisonnement :** `MEDIUM`.
- **Tests attendus :** `typecheck`, `lint`, captures desktop/mobile, diff textuel 0.

#### `C4-3` — Sections `PricingSection.tsx`, `WhyInfluxSection.tsx`, `FaqSection.tsx`, `SignupDoorsSection.tsx` et `SiteFooter.tsx`
- **Objectif :** Carte noire Tarifs équilibrée 12 colonnes + couche reflet métallique, harmonisation Studio des sections 8 à 10 et du Footer.
- **Fichiers concernés :** `PricingSection.tsx`, `WhyInfluxSection.tsx`, `FaqSection.tsx`, `SignupDoorsSection.tsx`, `SiteFooter.tsx`.
- **Dépendances :** `C4-2`.
- **Modèle Gemini recommandé :** Gemini 4 Neon. · **Raisonnement :** `MEDIUM`.
- **Tests attendus :** `typecheck`, `lint`, `guards.test.ts`, captures desktop/mobile, diff textuel 0.

---

### Lot 5 — Chorégraphie Scroll Down (`GSAP ScrollTrigger`)

#### `C5-1` — `LandingScrollChoreography.tsx` (effets scroll sur chaque section + barre de progression)
- **Objectif :** Brancher les 10 effets `ScrollTrigger` distincts (sortie Hero, rideaux `clip-path`, parallaxes, contre-parallaxe mosaïque, Bento zoom-settle, jauge `0 → 80 %`, redressement 3D + reflet Tarifs, volets, cascade FAQ, finale & footer) + filet de progression en haut d'écran, avec bypass `prefers-reduced-motion`.
- **Fichiers concernés :** `apps/web/src/components/landing/LandingScrollChoreography.tsx`, `apps/web/src/app/[locale]/page.tsx`.
- **Dépendances :** `C4-3`.
- **Modèle Gemini recommandé :** Gemini 4 Neon. · **Raisonnement :** `HIGH`.
- **Tests attendus :** `typecheck`, `lint`, test scroll complet Chromium (`0` élément bloqué à `opacity < 1`, compteur jauge = `80`, `0` erreur console).
- **Critères d'acceptation :** **Jalon 4 atteint**.

---

### Lot 6 — QA Multi-Viewports, Taste Skill & Non-Régression

#### `C6-1` — Recette multi-viewports (`1440 / 1024 / 768 / 390 / 320 px`), Taste Skill & `axe-core`
- **Objectif :** Ajustements responsive fins sur `/fr` et `/en`, preuve d'invariance textuelle 100 %, audit `axe-core` (0 violation), vérification LCP/CLS et `prefers-reduced-motion`.
- **Fichiers concernés :** Ajustements ponctuels dans `apps/web/src/components/landing/**`.
- **Dépendances :** `C5-1`.
- **Modèle Gemini recommandé :** Gemini 4 Neon. · **Raisonnement :** `HIGH`.
- **Tests attendus :** Captures 5 largeurs × 2 locales, `axe-core`, diff textuel 0, audit Taste Skill.

#### `C6-2` — Ré-enregistrement contrôlé des fixtures vitrine et validation complète (`pnpm check` + E2E)
- **Objectif :** Mettre à jour `vitrine-computed-styles.json` (`e2e:record-vitrine`) et valider l'intégralité de la suite (`pnpm check` + Playwright E2E vitrine/navigation/sécurité).
- **Fichiers concernés :** `apps/web/e2e/fixtures/vitrine-computed-styles.json` (et `vitrine-states.json` si impacté).
- **Dépendances :** `C6-1`.
- **Modèle Gemini recommandé :** Gemini 4 Hydrogen / Neon. · **Raisonnement :** `MEDIUM`.
- **Tests attendus :** `pnpm check` + `landing-navigation.spec.ts`, `landing-signup.spec.ts`, `security-headers.spec.ts`, `vitrine-unchanged.spec.ts`.
- **Critères d'acceptation :** **Jalon 5 (Final) atteint** — 0 régression sur le reste du site.
