# 01 — Audit de l'existant (`apps/web`)

> **Date :** 2026-12-09 · **Périmètre :** Refonte du Hero de la page d'accueil publique (`apps/web/src/app/[locale]/page.tsx`) · **Statut :** Lecture seule (aucun fichier de production modifié).

---

## 1. Stack technique et dépendances

| Couche | Technologie & version exacte (`package.json`) | Notes projet |
|---|---|---|
| Monorepo | `pnpm@11.27.0`, Node `>=24.12.0` | Workspaces : `apps/web`, `apps/backoffice`, `apps/api`, `packages/ui`, `packages/contracts`, `packages/domain`, `packages/web-platform`, `packages/test-kit` |
| Framework web | **Next.js `16.4.6`** (App Router) + **React `19.3.0`** | Server Components par défaut, `next.config.ts`, `src/proxy.ts` pour nonce CSP et locales |
| Styling | **Tailwind CSS `4.3.3`** (`@tailwindcss/postcss`) | `@theme static` avec `--*: initial` dans `packages/ui/src/styles/tokens.css` — seules les variables tokenisées existent |
| Internationalisation | **next-intl `4.14.5`** | Locales `fr` et `en` (`apps/web/src/locales/{fr,en}/landing.json`) |
| Icônes | **lucide-react `1.46.0`** | Import **exclusivement** via `apps/web/src/components/ui/icons.ts` (règle ESLint 02 §21.5) |
| Tests & Qualité | **Vitest `4.1.11`**, **Playwright `1.64.0`**, **axe-core `4.13.0`**, **ESLint `9.39.5`**, **Prettier `3.9.6`** | Commande globale : `pnpm check` + `pnpm --filter @influx/web test:e2e` |
| Déploiement | **Railway** (`deploy/railway/`) | `next start -H 0.0.0.0`, `INFLUX_ENV=production` / `staging` |

---

## 2. Architecture de la page d'accueil

- **Entrée :** `apps/web/src/app/[locale]/page.tsx` (Server Component).
- **Sections rendues :** `SiteHeader` → `<main id="main">` (`HeroSection`, `ProblemSection`, `MethodSection`, `CreatorNetworkSection`, `UseCasesSection`, `HowItWorksSection`, `PricingSection`, `WhyInfluxSection`, `FaqSection`, `SignupDoorsSection`) → `SiteFooter`.
- **Hero actuel (`apps/web/src/components/landing/HeroSection.tsx`, 87 lignes) :**
  - Grille 12 colonnes 6/6 (`lg:col-span-6` texte à gauche / `lg:col-span-6` 2 cartes inclinées à droite : vignette `hero02` + puce `Nouvelle proposition reçue` + `PhoneFrame` contenant `hero01` et `ShortVideoOverlay`).
  - Clés `next-intl` consommées : `landing.hero.{overline,title,lead,reassurance,visualChip}`, `landing.common.doors.*`, `landing.common.cta.{advertiser,creator}`, `landing.images.hero01`.

---

## 3. CSS global, tokens et composants partagés à protéger

### Fichiers strictement intouchables
1. `packages/ui/src/styles/tokens.css` (1002 lignes) — source unique des tokens (`#0a0a0a`, `#111113`, `#131315`, `#1a1a1d`, `#1dd68a`, `#4de4a6`, `#f5f5f7`, `#a1a1aa`, `#86868f`, polices `Manrope` et `Source Sans 3`). Gelé par garde-fou `G3e` / `keo-tokens.artifacts.ts`.
2. `apps/web/src/app/globals.css` (138 lignes) — règles globales (`scroll-padding`, cookie banner, member shell, focus ring).
3. `apps/web/src/app/[locale]/layout.tsx` et `CookieBanner.tsx` — partagés par tout le site.
4. `apps/web/src/components/ui/*` (`Button.tsx`, `LinkButton.tsx`, `AudienceDoors.tsx`, `PhoneFrame.tsx`, `ResponsiveImage.tsx`, `ShortVideoOverlay.tsx`, `Accordion.tsx`, `LanguageSwitcher.tsx`, `SectionHeader.tsx`, `icons.ts`, `rich-text.tsx`, `class-names.ts`) — partagés avec `(member)` et `not-found.tsx`.
5. `apps/web/src/locales/{fr,en}/landing.json` — tous les textes existants restent strictement à l'identique.

---

## 4. Contraintes de sécurité, ESLint et déploiement

- **CSP stricte (`apps/web/src/config/security-headers.ts`) :**
  - `script-src 'self' 'nonce-...' 'strict-dynamic'` (pas d'`unsafe-eval` ni de script inline en production).
  - `style-src 'self' 'nonce-...'` (pas d'`unsafe-inline` HTML en production).
  - `img-src 'self' data: blob:` et `next.config.ts` sans `images.remotePatterns` → **toutes les images doivent être hébergées localement dans le dépôt** (`StaticImageData`).
  - `font-src 'self'` → polices auto-hébergées `@influx/ui/fonts` uniquement.
- **Règles ESLint bloquantes (`eslint.front-rules.mjs`, `--max-warnings 0`) :**
  - **CA22** : attribut JSX `style={...}` interdit (`JSXAttribute[name.name='style']`). Toute propriété de style statique ou variable CSS passe par une feuille CSS dédiée au Hero (`hero-connection.css`) ; les transformations temps réel animées par GSAP passent par la DOM API dans `useEffect`.
  - **CA23** : aucun texte littéral dans `alt`, `aria-label`, `title`, `placeholder` (soit issu de `next-intl`, soit `alt=""` pour les visuels purement décoratifs).
  - **CA11 / BO-9** : pas de `<iframe>`, `<script>`, `<video>`, `next/script`, `next/font/google`, `next/font/local`.
  - **Réseaux / Stockage** : pas de `fetch`, `localStorage`, `sessionStorage` dans `apps/web`.

---

## 5. Tests existants impactés ou garants de non-régression

- **Unitaires / Garde-fous (`apps/web/tests/`) :** `frozen-keys.test.ts`, `guards.test.ts`, `keo-tokens.artifacts.ts`, `build.artifacts.ts`, `visual-compare.test.ts`.
- **E2E (`apps/web/e2e/`) :**
  - `landing-navigation.spec.ts` et `landing-signup.spec.ts` (vérifient les liens CTA `signupAdvertiser`, `signupCreator`, ancres, navigation).
  - `vitrine-unchanged.spec.ts` (`TD4.2` / `TD4.3`) : compare l'empreinte CSS calculée de `/fr` et `/en` à `375px` et `1440px` avec `e2e/fixtures/vitrine-computed-styles.json`. **À ré-enregistrer explicitement au Lot 4** (`pnpm --filter @influx/web e2e:record-vitrine`) après validation du nouveau Hero, en justifiant le changement dans le commit.
  - `security-headers.spec.ts` : vérifie les en-têtes CSP et sécurité sur `/` et les pages membres.
