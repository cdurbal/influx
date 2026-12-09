# 11 — Découpage des Jalons de validation (5 Jalons)

---

## Jalon 1 — Socle technique & médias (Fin Lot 1 : `C1-1`, `C1-2`)
- `gsap` installé dans `@influx/web`, 8 nouvelles photos `img-conn-01..08.jpg` créditées dans `CREDITS.md` (G4 vert), `hero-connection-images.ts` et `hero-planes.ts` typés, `typecheck` + `lint` + `guards.test.ts` 100 % verts.

## Jalon 2 — Hero Spatial Constellation & Connected Universe (Fin Lot 2 : `C2-1` → `C2-3`)
- Cœur optique central SSR lisible dès le premier frame, bandeau mobile 3 cartes (`< 1024px`), 7 plans orbitaux 360° (`1440px`) / 5 plans (`1024px`), Canvas 2D 90 particules + 7 arcs Bézier avec illumination au survol et pause hors viewport.

## Jalon 3 — Les 4 familles d'effets du Hero complètes (Fin Lot 3 : `C3-1` → `C3-3`)
- `Floating Layers` (caméra 3D `gsap.quickTo`), `Image Distortion / Chromatic` (filtre SVG RGB au survol), `Fluid Atmosphere` (shader WebGL GLSL FBM avec 1 seul contexte libéré au démontage + repli statique) actifs ensemble à 60 fps, 0 violation CSP, `prefers-reduced-motion` vérifié.

## Jalon 4 — Page complète Concept 2 Studio + Animations ScrollTrigger (Fin Lots 4 & 5 : `C4-1` → `C5-1`)
- Les 10 sections + Footer visuellement conformes au prototype validé sur `/fr` et `/en`, 100 % des textes strictement identiques, tous les effets `ScrollTrigger` opérationnels et fluides sans aucun élément restant masqué.

## Jalon 5 — Recette finale, Taste Skill & Non-Régression (Fin Lot 6 : `C6-1`, `C6-2`)
- Captures validées à `1440 / 1024 / 768 / 390 / 320 px` (FR & EN), 0 violation `axe-core` / CSP, fixtures vitrine ré-enregistrées proprement (`e2e:record-vitrine`), `pnpm check` et E2E Playwright 100 % verts, 0 régression sur le reste du site.
