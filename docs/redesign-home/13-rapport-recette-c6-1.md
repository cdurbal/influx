# Rapport de recette multi-viewports, accessibilité et Taste Skill (`C6-1`)

- **Date :** 2026-12-09
- **Périmètre audité :** Page d'accueil publique `/fr` et `/en` (`apps/web/src/app/[locale]/page.tsx`)
- **Environnement :** Build de production Next.js (`next build` + `next start`, 102/102 pages), Chromium headless avec WebGL activé (`SwiftShader ANGLE`) et `axe-core` 4.13.0.

---

## 1. Matrice multi-viewports (5 largeurs × 2 locales = 10 configurations)

| Locale | Largeur | Débordement X | Images visibles / cassées | Éléments bloqués après scroll | CLS | Erreurs console / page / CSP |
|---|---:|:---:|:---:|:---:|:---:|:---:|
| `/fr` | `1440×900` | Non | 23 / 0 | 0 | `0.0000` | 0 |
| `/fr` | `1024×768` | Non | 20 / 0 | 0 | `0.0000` | 0 |
| `/fr` | `768×1024` | Non | 19 / 0 | 0 | `0.0000` | 0 |
| `/fr` | `390×844` | Non | 19 / 0 | 0 | `0.0000` | 0 |
| `/fr` | `320×700` | Non | 19 / 0 | 0 | `0.0000` | 0 |
| `/en` | `1440×900` | Non | 23 / 0 | 0 | `0.0000` | 0 |
| `/en` | `1024×768` | Non | 20 / 0 | 0 | `0.0000` | 0 |
| `/en` | `768×1024` | Non | 19 / 0 | 0 | `0.0000` | 0 |
| `/en` | `390×844` | Non | 19 / 0 | 0 | `0.0000` | 0 |
| `/en` | `320×700` | Non | 19 / 0 | 0 | `0.0000` | 0 |

- **LCP mesuré au chargement initial (1440 px) :** `392 ms` (`/fr`), `240 ms` (`/en`).
- **CLS :** `0.0000` sur les 10 configurations.

---

## 2. Preuve d'invariance textuelle (100 % FR & EN)

- Comparaison exhaustive automatisée de l'ensemble des chaînes visibles de `apps/web/src/locales/fr/landing.json` et `apps/web/src/locales/en/landing.json` (hors métadonnées, `alt` images et `cookieBanner` volontairement inactif sur la vitrine selon `EC-J9-3 / J9T-6`) contre le DOM rendu :
  - **`/fr` :** **120 / 120** chaînes présentes strictement à l'identique (**0 écart**).
  - **`/en` :** **120 / 120** chaînes présentes strictement à l'identique (**0 écart**).
- Fichiers `locales/fr/landing.json` et `locales/en/landing.json` : **aucune modification**.

---

## 3. Accessibilité (`axe-core` WCAG 2.1 A & AA + `heading-order`)

| Locale | Viewport | Violations WCAG 2.1 A/AA | Violations `heading-order` |
|---|---|---:|---:|
| `/fr` | `1440×900` | **0** | **0** |
| `/fr` | `390×844` | **0** | **0** |
| `/en` | `1440×900` | **0** | **0** |
| `/en` | `390×844` | **0** | **0** |

- `prefers-reduced-motion: reduce` : bypass complet de WebGL, des mouvements 3D GSAP et de `LandingScrollChoreography` (`0` élément masqué).

---

## 4. Ajustements responsive fins appliqués pendant `C6-1` (contrôle Taste Skill)

1. **Dégagement latéral du titre Hero à `1024 px`** (`apps/web/src/components/landing/HeroSection.tsx`) : ajout de `lg:px-9 xl:px-4` sur `[data-hero-core]` afin d'offrir une marge franche entre les extrémités du `<h1>` et les plans orbitaux `p-1` / `p-2` sur laptop `1024×768`, sans réduire l'amplitude à `1280 px+`.
2. **CTA Hero pleine largeur sur mobile** (`apps/web/src/components/landing/hero/HeroAudienceDoors.tsx`) : `w-full sm:w-auto` sur les deux colonnes et boutons `<LinkButton>` pour une zone tactile confortable et équilibrée à `390 px` et `320 px`.

---

## 5. Conformité architecture & gardes

- **Prettier & ESLint (`--max-warnings 0`)** : OK.
- **TypeScript (`typecheck`)** : OK.
- **Guard G3 (`tests/guards.test.ts`)** : 6/6 passés (0 couleur/longueur codée en dur, fichier CSS unique `globals.css` préservé, `tokens.css` intact).
- **Composants partagés (`components/ui/*`) & autres pages** : strictement intacts.
