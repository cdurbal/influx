# 04 — Spécifications techniques

---

## 1. Choix des bibliothèques (Phase 2 — Arbitrage)

| Technologie évaluée | Décision | Justification technique |
|---|---|---|
| **GSAP (`gsap@^3.13.0`)** | **RETENUE (1 seule dépendance ajoutée)** | Moteur de référence pour `gsap.quickTo` (parallaxe 3D amortie à 60 fps sans re-render React), `gsap.context()` (cleanup strict React 19) et `gsap.matchMedia()` (gestion native breakpoints + `prefers-reduced-motion`). Poids ~23 Ko gzip (core seul, aucun plugin payant). |
| **WebGL natif (GLSL brut)** | **RETENU (0 dépendance)** | Le shader FBM `FluidAtmosphere` ne nécessite que ~70 lignes de WebGL 1 standard (2 triangles plein écran). Évite d'embarquer Three.js (~150 Ko gzip) ou React Three Fiber pour un simple quad fragment shader. |
| **Canvas 2D natif** | **RETENU (0 dépendance)** | Le rendu de 90 particules + 7 courbes de Bézier avec `shadowBlur` en Canvas 2D tourne à 60 fps constants (< 1.5 ms/frame), 0 contexte WebGL supplémentaire, compatible 100 % navigateurs. |
| **SVG Filter natif** | **RETENU (0 dépendance)** | Filtre `<filter id="influx-hero-chroma">` (`feColorMatrix` + `feOffset` + `feBlend`) : 0 Ko JS, 0 contexte WebGL supplémentaire, activé uniquement au `:hover` desktop. |
| **Motion / Three.js / R3F / PixiJS** | **ÉCARTÉES** | Redondantes ou surdimensionnées pour ce Hero ; évite la multiplication de moteurs d'animation et préserve le budget bundle et le plafond Taste Skill (≤ 4 contextes WebGL). |

---

## 2. Conformité CSP, ESLint et Tailwind v4 strict

1. **Zéro attribut `style={...}` dans le JSX (CA22)** :
   - Toutes les positions, tailles, ratios, perspectives et états responsive des 7 plans orbitaux sont déclarés dans une feuille CSS dédiée `apps/web/src/components/landing/hero/hero-connection.css` (importée uniquement par `HeroSection.tsx`).
   - Les classes utilitaires globales (`tokens.css`) sont consommées via `var(--color-surface-page)`, `var(--color-brand-primary)`, `var(--color-text-primary)`, etc., sans jamais modifier `tokens.css` ni `globals.css`.
   - Les mutations temps réel (`x`, `y`, `rotationX`, `rotationY`) sont appliquées côté client par GSAP (API DOM `transform` directe, autorisée par la CSP `style-src 'self' 'nonce-...'`).
2. **Zéro chaîne accessible en dur (CA23)** :
   - L'image principale conserve `alt={tImages("hero01")}` ; les 6 autres visuels orbitaux purement illustratifs portent `alt=""` et `aria-hidden="true"` sur leur conteneur décoratif.
   - Les canvas `#fluid-bg`, `#flux-canvas` et le `<svg>` de définition `<defs>` portent `aria-hidden="true"`.
3. **Zéro image distante (CA11 / `next.config.ts`)** :
   - Les 7 nouvelles images sont importées statiquement depuis `apps/web/src/content/images/hero-connection/*.webp` (optimisées localement) et rendues via `next/image` (ou `ResponsiveImage` existant sans le modifier).
4. **Budget WebGL (Taste Skill)** :
   - Exactement **1 seul contexte WebGL** (`FluidAtmosphereCanvas`), monté uniquement si `window.innerWidth >= 1024` et `!reducedMotion`, mis en pause par `IntersectionObserver` hors viewport, et libéré (`WEBGL_lose_context`) au démontage.

---

## 3. Stratégie SSR & Hydratation React 19
- `HeroSection.tsx` reste un **Server Component** asynchrone : le HTML initial envoyé par Next.js contient déjà l'intégralité du texte (`<h1>`, `<p>`, `<AudienceDoors />`, réassurance) avec `opacity: 1` (jamais caché avant hydratation → LCP instantané et résilience sans JS).
- Le composant client `HeroSpatialStage.tsx` (`"use client"`) hydrate uniquement la couche spatiale interactive (WebGL, Canvas 2D, caméra GSAP) dans `useEffect` après le montage.
