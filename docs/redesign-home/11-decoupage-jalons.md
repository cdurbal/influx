# 11 — Découpage des Jalons de validation (4 Jalons)

---

## Jalon 1 — Validation Cadrage, Socle & Structure Statique (Fin Lot 0 + Lot 1)
- **Portée validée :** Documentation complète (`docs/redesign-home/`), dépendance `gsap`, 7 images WebP locales + `CREDITS.md`, nouveau layout SSR `HeroSection.tsx` + `HeroMobileStrip.tsx` sans animations encore branchées.
- **Critères de passage :**
  - `pnpm --filter @influx/web typecheck` et `lint` à `0` warning (CA11, CA22, CA23 respectés).
  - 100 % des textes FR et EN strictement identiques à l'existant.
  - Rendu statique lisible et aligné à `1440px` et `390px`, CTA fonctionnels (`signupAdvertiser`, `signupCreator`).
  - Aucune modification dans `tokens.css`, `globals.css`, `components/ui/*` ni les autres pages.

---

## Jalon 2 — Validation Connected Universe (Fin Lot 2)
- **Portée validée :** Orchestrateur client `HeroSpatialStage.tsx` + 7 plans orbitaux positionnés à 360° + Canvas 2D génératif (90 particules + 7 arcs de Bézier lumineux convergeant vers le cœur central).
- **Critères de passage :**
  - Les 7 arcs relient précisément chaque plan au centre sur `1440×900` et `1024×768` (y compris après redimensionnement fenêtre).
  - Le survol d'un plan illumine son arc correspondant sans re-render React.
  - La boucle `requestAnimationFrame` se met bien en pause dès que le Hero sort du viewport.

---

## Jalon 3 — Validation des 4 Familles d'Effets & Motion Design (Fin Lot 3)
- **Portée validée :** Caméra 3D `gsap.quickTo` + entrée chorégraphiée (`Floating Layers`), filtre chromatique RGB au survol (`Image Distortion`), shader WebGL GLSL FBM obsidienne/émeraude (`Fluid Atmosphere`).
- **Critères de passage :**
  - Les 4 familles d'effets cohabitent harmonieusement à 60 fps constants sur desktop, sans gêner la lecture du H1 ni des CTA.
  - Exactement 1 contexte WebGL actif, libéré proprement au démontage, repli statique propre si WebGL absent.
  - Mode `prefers-reduced-motion: reduce` vérifié dans Chromium (0 mouvement continu, 100 % du contenu lisible).

---

## Jalon 4 — Recette Finale, Taste Skill & Non-Régression (Fin Lot 4)
- **Portée validée :** Responsive multi-tailles (`1440`, `1024`, `768`, `390`, `320`), accessibilité `axe-core`, sécurité CSP, performance et empreinte vitrine ré-enregistrée.
- **Critères de passage :**
  - Captures validées sur `/fr` et `/en` aux 4 largeurs (`1440`, `1024`, `768`, `390`) + test overflow `320px`.
  - Preuve de comparaison textuelle avant/après : `0` différence FR & EN.
  - `pnpm check` (`format:check`, `typecheck`, `lint`, `test`, `build`, `test:artifacts`) 100 % vert.
  - E2E Playwright (`landing-navigation`, `landing-signup`, `security-headers`, `vitrine-unchanged`) 100 % vert, `0` violation CSP et `0` violation `axe-core`.
