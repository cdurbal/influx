---
paths:
  - "apps/web/**"
  - "apps/backoffice/**"
  - "packages/ui/**"
  - "packages/web-platform/**"
---

# Fronts INFLUXX — détail de `CLAUDE.md` §4 et §5

- **Next.js** (App Router), next-intl (ICU), **Tailwind v4** alimenté par les seuls tokens, pas de
  bibliothèque de composants ; polices par `next/font/local` seulement (aucun appel à Google Fonts) ;
  icônes `lucide-react` par un seul module `icons.ts` par front (`02` §21).
- **Deux chartes** (D73) : la **vitrine** (landing, pages légales publiques) garde D6 et D59, avec le
  vert de marque unique ; les **espaces connectés** (inscription, connexion, espaces marque et
  créateur, backoffice) suivent **KEO Emerald** (`20` §11 ; polices Manrope et Source Sans 3
  auto-hébergées, cartes de 16 px, boutons en pilule).
- **Tokens** : `packages/ui/src/styles/tokens.css` (bloc `[data-theme="keo"]`) et
  `apps/backoffice/src/styles/tokens-backoffice.css` pour les jetons `-bo-`. Rien en dur, rien recopié
  de `design-proposals/`. Skill `design-system-influx` avant tout écran ou composant.
- **Succès** dans sa propre teinte (sarcelle), distincte du vert de marque et d'action.
- **Poste de travail** : navigation en colonne à gauche (comportement de Railway, jamais son style),
  pages d'une rubrique en sous-menu de la rubrique active (D74), étapes de l'assistant de profil en
  troisième niveau sous « Mon profil », pendant la saisie et la modification seulement (D97).
  **Téléphone** : barre du bas à cinq entrées et page-menu par rubrique (membres), vue D58
  (backoffice). Ni pilules de section ni onglets de rubrique en tête de contenu.
- Landing : carte métallisée premium, **un seul effet spectaculaire par écran** (D59).
