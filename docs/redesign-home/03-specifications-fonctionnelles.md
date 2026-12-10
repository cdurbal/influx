# 03 — Spécifications fonctionnelles du Hero

---

## 1. Périmètre strict
- **Inclus :** uniquement la section Hero (`<section aria-labelledby="hero-title">`) de la page d'accueil publique `apps/web/src/app/[locale]/page.tsx` (en FR et en EN).
- **Exclus :** header, autres sections de la landing, footer, pages légales, espace membre `(member)`, backoffice, API, variables CSS globales et composants partagés `components/ui/*`.

## 2. Invariance absolue des textes (FR & EN)
Aucun texte n'est ajouté, reformulé, corrigé ou supprimé. Toutes les chaînes restent lues via `getTranslations("landing.hero")`, `getTranslations("landing.images")` et `AudienceDoors` (`landing.common.*`) :

| Clé `next-intl` | Valeur FR exacte | Valeur EN exacte |
|---|---|---|
| `landing.hero.overline` | `Marketplace marques et créateurs` | `Brand and creator marketplace` |
| `landing.hero.title` | `Marques et créateurs : <muted>de la rencontre à l’accord, avec un commercial à vos côtés</muted>` | `Brands and creators: <muted>from introduction to agreement, with an account manager by your side</muted>` |
| `landing.hero.lead` | `Les marques trouvent des créateurs vérifiés, les créateurs des campagnes qui leur ressemblent. Un commercial INFLUXX valide chaque mise en relation, participe aux échanges et prépare le contrat.` | `Brands find verified creators, and creators find campaigns that fit them. An INFLUXX account manager approves every introduction, joins the conversation and prepares the contract.` |
| `landing.common.doors.advertiserAudience` | `Vous êtes une marque` | `You’re a brand` |
| `landing.common.cta.advertiser` | `Créer une campagne` | `Create a campaign` |
| `landing.common.doors.creatorAudience` | `Vous créez du contenu` | `You create content` |
| `landing.common.cta.creator` | `Recevoir des offres` | `Get brand deals` |
| `landing.hero.reassurance` | `Inscription gratuite. Commission INFLUXX uniquement sur les collaborations conclues.` | `Free to sign up. INFLUXX commission only on concluded collaborations.` |
| `landing.hero.visualChip` | `Nouvelle proposition reçue` | `New proposal received` |

> **Contrôle automatisé :** un test de comparaison de texte (`textContent` normalisé du Hero avant/après sur `/fr` et `/en`) prouve l'égalité stricte à 100 %.

## 3. Comportements interactifs attendus
1. **CTA Marque (`Créer une campagne`)** : conserve exactement `memberPageHref("signupAdvertiser", locale)` via `<AudienceDoors idPrefix="hero" />`.
2. **CTA Créateur (`Recevoir des offres`)** : conserve exactement `memberPageHref("signupCreator", locale)` via `<AudienceDoors idPrefix="hero" />`.
3. **Interactions visuelles Desktop (`≥ 1024px`, `pointer: fine`, hors `reduced-motion`)** :
   - Déplacement du curseur → parallaxe douce 3D sur les 7 plans photographiques + déplacement du halo fluide + légère attraction magnétique des courbes de connexion.
   - Survol d'un plan photo → zoom interne (`1.06`), aberration chromatique RGB subtile, bordure `#1dd68a` et illumination de sa courbe de Bézier vers le centre.
   - Sortie du viewport (scroll sous le Hero) → mise en pause automatique des boucles `requestAnimationFrame` (`IntersectionObserver`) pour préserver 100 % du CPU sur le reste de la page.
4. **Expérience Mobile (`< 1024px`)** :
   - Bloc texte + CTA immédiatement lisibles dès le haut de l'écran.
   - Bandeau visuel statique 3 cartes décalées (Créateur Mode, Campagne Parfum, Créateur Tournage) sous la ligne de réassurance.
   - Parallaxe curseur, WebGL et canvas lourd désactivés.
5. **Repli statique & `prefers-reduced-motion`** :
   - Si WebGL est indisponible ou si `prefers-reduced-motion: reduce` est actif : fond statique `#0a0a0a` avec dégradé radial CSS sobre, plans 3D figés sans parallaxe, connexions statiques fines (aucune boucle `requestAnimationFrame`), textes et CTA 100 % visibles dès le SSR.
