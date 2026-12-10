# INFLUXX — Choix techniques pour l'implémentation du Hero

> **Principe directeur :** Isoler intégralement la refonte dans le périmètre du Hero (`apps/web/src/components/landing/`), sans toucher à `packages/ui/src/styles/tokens.css`, `apps/web/src/app/globals.css`, `components/ui/*`, ni aux autres pages.

---

## 1. Stack et dépendances
- **Framework existant** : Next.js `16.4.6` (Server Components par défaut), React `19.3.0`, `next-intl` `4.14.5`, Tailwind CSS v4 (`@tailwindcss/postcss` avec `@theme static` et `--*: initial`).
- **Nouvelle dépendance proposée (1 seule)** : `gsap` (`^3.12.7` ou `^3.13.x`) dans `apps/web/package.json`.
  - Utilisée **uniquement** dans un composant client dédié au Hero (ex. `HeroConnectionStage.tsx`), avec `gsap.context()` et nettoyage automatique au démontage.
  - Aucune autre bibliothèque d'animation (`motion`, Three.js, etc.) n'est ajoutée afin de garder le bundle léger (~23 Ko gzip).

## 2. Architecture des composants (zéro impact partagé)
- `apps/web/src/components/landing/HeroSection.tsx` (Server Component) : conserve exactement les clés `next-intl` (`landing.hero.*`, `landing.images.*`, `landing.common.*`), les liens `AudienceDoors` existants et la hiérarchie sémantique (`<h1>`, `<p>`, CTA).
- `apps/web/src/components/landing/HeroConnectionStage.tsx` (`"use client"`) : gère la scène visuelle droite (cartes photographiques, tracés SVG, nœud `Nouvelle proposition reçue`, séquence GSAP d'entrée et parallaxe `quickTo` desktop-only).
- `apps/web/src/components/landing/hero-connection.css` : CSS scoped dédié au Hero (trame de points, halo émeraude, animation CSS de repli et règles `@media (prefers-reduced-motion: reduce)`), importé uniquement par `HeroSection.tsx`.

## 3. Gestion des images et optimisation
- Nouvelles photographies Pexels stockées localement dans `apps/web/src/content/images/hero-connection/` et référencées via `next/image` (ou `ResponsiveImage` existant avec `eager` sur le visuel principal).
- Conversion en **WebP / AVIF** lors de l'intégration finale, avec `sizes` calibrés pour desktop (`1440px`, `1024px`) et mobile (`390px`), et `object-position` adapté par format.

## 4. Accessibilité, `prefers-reduced-motion` et Mobile
- **Lisibilité immédiate** : les textes et CTA du Hero restent visibles dès le rendu SSR initial (aucun `opacity: 0` bloquant si JS est lent ou désactivé).
- **`prefers-reduced-motion: reduce`** : court-circuit via `gsap.matchMedia()` + media query CSS — rendu statique net sans mouvement.
- **Mobile (`< 1024px` / `pointer: coarse`)** : parallaxe curseur désactivée, faisceaux SVG masqués, 2 cartes essentielles + puce de médiation pour un chargement rapide et un rendu net à `390px`.
- **Garde-fou textes & vitrine** : aucune clé de `locales/fr/landing.json` ni `locales/en/landing.json` n'est modifiée ; aucun texte fictif ajouté.
