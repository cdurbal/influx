# 10 — Découpage des Lots (5 Lots)

> **Règle d'exécution :** Développement strictement **commit par commit**, après validation explicite de ce dossier de spécifications.

| Lot | Nom | Objectif principal | Commits inclus | Jalon associé |
|---|---|---|---|---|
| **Lot 0** | Cadrage et spécifications | Audit complet (`apps/web`), chargement Taste Skill, prototypes isolés, dossier de spécifications complet `docs/redesign-home/` (01 → 12) | `C0-1` *(documentation uniquement)* | **Jalon 1** |
| **Lot 1** | Socle technique et univers graphique | Installation `gsap` dans `@influx/web`, ajout des 7 visuels éditoriaux optimisés WebP + `CREDITS.md`, module `hero-connection-images.ts`, feuille CSS scopée `hero-connection.css`, structure statique SSR de `HeroSection.tsx` + `HeroMobileStrip.tsx` (100 % textes intacts) | `C1-1`, `C1-2`, `C1-3` | **Jalon 1** |
| **Lot 2** | Connected Universe | Orchestrateur client `HeroSpatialStage.tsx` (refs curseur + `IntersectionObserver`), moteur `HeroConnectionCanvas.tsx` (90 particules + 7 courbes de Bézier animées à impulsions émeraude + illumination ciblée au survol) et `HeroOrbitPlanes.tsx` statique | `C2-1`, `C2-2` | **Jalon 2** |
| **Lot 3** | Effets visuels et motion design | Intégration des 3 autres familles d'effets : **Floating Layers** (caméra 3D `gsap.quickTo` + chorégraphie d'entrée dans `HeroOrbitPlanes.tsx`), **Image Distortion / Chromatic** (`HeroChromaFilter.tsx` + survol RGB), **Fluid Atmosphere** (`HeroFluidAtmosphere.tsx` shader WebGL GLSL FBM + libération contexte & repli) | `C3-1`, `C3-2`, `C3-3` | **Jalon 3** |
| **Lot 4** | Intégration et optimisation | Adaptation responsive fine (`1440 / 1024 / 768 / 390 / 320`), vérification `prefers-reduced-motion`, preuve d'invariance textuelle FR/EN, contrôle Taste Skill (`consistency.mjs` / `check.mjs` / `perf.mjs`), mise à jour contrôlée de `vitrine-unchanged.spec.ts` (`e2e:record-vitrine`) et suite complète `pnpm check` + E2E | `C4-1`, `C4-2` | **Jalon 4** |
