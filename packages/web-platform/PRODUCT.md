# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **INFLUXX frontend engineers** building `@influx/web` (used by advertisers/brands and creators) and `@influx/backoffice` (used by INFLUXX commercial agents).
- Indirectly serves **advertisers**, **creators**, and **INFLUXX commercial agents** across FR/EN international surfaces.

## Product Purpose

`@influx/web-platform` is the shared web-platform layer in the INFLUXX monorepo. It provides server/browser API relay (`relay`, `relay-client`), client/server error collection (`error-collector`), and React hydration signaling (`HydrationMarker`) so `@influx/web` and `@influx/backoffice` share reliable plumbing.

## Positioning

Single shared web-platform package for INFLUXX's 3-space B2B2C architecture (`@influx/web`, `@influx/backoffice`, `@influx/api`), keeping SSR/BFF relay, observability, and hydration consistent across apps.

## Operating Context

- pnpm monorepo (`@influx/web-platform`, React 19.3, TypeScript 6, `@influx/contracts`).
- International from launch (French and English; no France/EUR/French-only assumptions).

## Capabilities and Constraints

- Exports: `./relay`, `./relay-client`, `./error-collector`, `./hydration-marker`.
- Strict TypeScript (`tsc --noEmit`) and ESLint (`--max-warnings 0`).
- **Dark theme everywhere** across INFLUXX surfaces (KEO Emerald for connected spaces; D6/D59 vitrine for landing/legal).
- **MVP transitional regime**: no commission rates or commission calculations in code; no creator pricing or off-platform contact sharing prompts.

## Brand Commitments

- **INFLUXX** always in capitals.
- Reference UX clarity benchmark: `wekollab.fr` (10-second comprehension).

## Product Principles

- Keep shared web plumbing minimal, typed, and consistent across `@influx/web` and `@influx/backoffice`.
- Preserve strict contract boundaries via `@influx/contracts`.
- Never introduce visual/theme assumptions that break dark-theme or FR/EN i18n rules.
