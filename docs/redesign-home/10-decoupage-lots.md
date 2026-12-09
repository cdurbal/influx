# 10 — Découpage des Lots (Plan étendu page complète : Lots 0 → 6)

> **Règle d'exécution :** Développement strictement **commit par commit**, avec tests, vérification navigateur et validation utilisateur entre chaque commit.
> **Garde-fou architectural découvert à l'audit (`guards.test.ts` G3/G4) :** `apps/web/src` conserve une seule feuille CSS (`src/app/globals.css`), 0 couleur/longueur littérale hors `tokens.css` et `image-sizes.ts`, et toutes les images sous `src/content/images/img-*.jpg` déclarées dans `CREDITS.md`.

| Lot | Nom | Objectif principal | Commits inclus | Jalon associé |
|---|---|---|---|---|
| **Lot 0** | Cadrage et spécifications | Audit complet (`apps/web`), chargement Taste Skill, prototypes isolés (dont prototype page complète validé), dossier `docs/redesign-home/` | `C0-1` *(fait)* | — |
| **Lot 1** | Socle technique et univers graphique | Installation `gsap` dans `@influx/web`, ajout des 8 photos `img-conn-01..08.jpg` + `CREDITS.md` + `hero-connection-images.ts`, utilitaires tokenisés et configuration `hero-planes.ts` | `C1-1`, `C1-2` | **Jalon 1** |
| **Lot 2** | Hero — Structure SSR & Connected Universe | Refonte SSR `HeroSection.tsx` + `HeroMobileStrip.tsx`, orchestrateur `HeroSpatialStage.tsx` + `HeroOrbitPlanes.tsx` (7 plans 360°), moteur Canvas 2D `HeroConnectionCanvas.tsx` (90 particules + 7 arcs Bézier) | `C2-1`, `C2-2`, `C2-3` | **Jalon 2** |
| **Lot 3** | Hero — Floating Layers, Chromatic & Fluid Atmosphere | Caméra 3D `gsap.quickTo` + entrée séquencée (`HeroOrbitPlanes.tsx`), filtre chromatique RGB au survol (`HeroChromaFilter.tsx`), shader WebGL GLSL FBM obsidienne/émeraude (`HeroFluidAtmosphere.tsx`) | `C3-1`, `C3-2`, `C3-3` | **Jalon 3** |
| **Lot 4** | Refonte Sections 2 à 10 & Footer (Concept 2 Studio) | Refonte visuelle Studio de toutes les sections sous le Hero (`Problem`, `Method`, `CreatorNetwork` avec mosaïque 3 portraits, `UseCases` en Bento asymétrique, `HowItWorks` avec jauge 80 %, `Pricing` 12 colonnes, `WhyInflux`, `Faq`, `SignupDoors`, `SiteFooter`) à 100 % textes intacts | `C4-1`, `C4-2`, `C4-3` | **Jalon 4** |
| **Lot 5** | Chorégraphie Scroll Down (`GSAP ScrollTrigger`) | Composant client `LandingScrollChoreography.tsx` + filet de progression scroll + effets dédiés sur chaque section (rideaux, contre-parallaxe, jauge `0 → 80 %`, reflet métallique Tarifs, volets, cascades) avec respect strict `prefers-reduced-motion` | `C5-1` | **Jalon 4** |
| **Lot 6** | QA Multi-Viewports, Taste Skill & Non-Régression | Recette `1440 / 1024 / 768 / 390 / 320 px` FR & EN, preuve d'invariance textuelle, audit `axe-core`, mise à jour contrôlée `vitrine-unchanged.spec.ts` (`e2e:record-vitrine`) et suite complète `pnpm check` + E2E | `C6-1`, `C6-2` | **Jalon 5** |
