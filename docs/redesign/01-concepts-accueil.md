# INFLUXX — Audit de la page d'accueil & Propositions de concepts artistiques

> **Statut :** Étape 1 — Audit et conception uniquement (aucune modification de code effectuée).
> **Périmètre :** Page d'accueil publique uniquement (`apps/web/src/app/[locale]/page.tsx`).
> **Contrainte absolue :** 100 % des textes existants (`apps/web/src/locales/fr/landing.json` et `apps/web/src/locales/en/landing.json`) sont conservés strictement à l'identique.

---

## 1. Audit technique et éditorial de l'existant

### 1.1 Architecture de la page d'accueil
La page d'accueil est assemblée dans `apps/web/src/app/[locale]/page.tsx` et rendue dans l'ordre suivant :

1. `SiteHeader` (`apps/web/src/components/landing/SiteHeader.tsx` + `SiteHeaderMobileMenu.tsx`)
2. `HeroSection` (`apps/web/src/components/landing/HeroSection.tsx`)
3. `ProblemSection` (`apps/web/src/components/landing/ProblemSection.tsx`)
4. `MethodSection` (`apps/web/src/components/landing/MethodSection.tsx`)
5. `CreatorNetworkSection` (`apps/web/src/components/landing/CreatorNetworkSection.tsx`)
6. `UseCasesSection` (`apps/web/src/components/landing/UseCasesSection.tsx`)
7. `HowItWorksSection` (`apps/web/src/components/landing/HowItWorksSection.tsx`)
8. `PricingSection` (`apps/web/src/components/landing/PricingSection.tsx`)
9. `WhyInfluxSection` (`apps/web/src/components/landing/WhyInfluxSection.tsx`)
10. `FaqSection` (`apps/web/src/components/landing/FaqSection.tsx`)
11. `SignupDoorsSection` (`apps/web/src/components/landing/SignupDoorsSection.tsx`)
12. `SiteFooter` (`apps/web/src/components/landing/SiteFooter.tsx`)

### 1.2 CSS et système de design
- **Système global** : Tailwind CSS v4 (`apps/web/src/app/globals.css`) + `@influx/ui/tokens.css` (`packages/ui/src/styles/tokens.css`).
- **Palette existante** :
  - Fond principal `#0a0a0a` (`--color-surface-page`), surfaces alternées `#111113` (`--color-surface-muted`), cartes `#131315` (`--color-surface-card`), élévation `#1a1a1d` (`--color-surface-raised`).
  - Accent marque : vert émeraude `#1dd68a` (`--color-brand-primary`), hover `#4de4a6`.
  - Textes : `#f5f5f7` (`--color-text-primary`), `#a1a1aa` (`--color-text-secondary`), `#86868f` (`--color-text-tertiary`).
  - Polices auto-hébergées : `Manrope` (titres / display) et `Source Sans 3` (corps).
- **Règle d'isolation** : Aucun token global dans `packages/ui/src/styles/tokens.css` ni aucune règle globale dans `apps/web/src/app/globals.css` ne sera modifié. Le CSS spécifique à la refonte vivra dans un fichier dédié à la page d'accueil (par exemple `apps/web/src/components/landing/landing-redesign.css` importé uniquement par `app/[locale]/page.tsx` ou ses composants locaux).

### 1.3 Éléments partagés à protéger impérativement
L'audit des imports montre que les éléments suivants sont utilisés par d'autres pages (pages légales, espace membre `(member)`, `not-found.tsx`, `layout.tsx`) :
- `apps/web/src/app/[locale]/layout.tsx` et `CookieBanner.tsx` (partagés sur tout le site).
- `apps/web/src/app/globals.css` et `packages/ui/src/styles/tokens.css`.
- `apps/web/src/components/ui/*` : `Button.tsx`, `LinkButton.tsx`, `Accordion.tsx`, `AudienceDoors.tsx`, `PhoneFrame.tsx`, `ResponsiveImage.tsx`, `SectionHeader.tsx`, `ShortVideoOverlay.tsx`, `LanguageSwitcher.tsx`, `ErrorNotice.tsx`, `icons.ts`, `rich-text.tsx`, `class-names.ts`.
  → **Règle d'implémentation** : aucune modification de `components/ui/*`. Si une variante visuelle spécifique est nécessaire pour la page d'accueil (ex. un cadre mobile ou un accordéon éditorial), elle sera créée en composant local dans `apps/web/src/components/landing/`.

En revanche, `SiteHeader` et `SiteFooter` ne sont importés que par `app/[locale]/page.tsx`, tout comme les 10 sections de `components/landing/`.

### 1.4 Sauvegarde et inventaire des textes existants
Tous les textes de la page d'accueil sont centralisés dans :
- `apps/web/src/locales/fr/landing.json` (254 lignes — référence FR complète)
- `apps/web/src/locales/en/landing.json` (254 lignes — référence EN complète)

Clés couvertes (à vérifier à l'identique avant/après refonte) :
- `meta` (`title`, `description`)
- `common` (`brandName`, `cta.advertiser`, `cta.creator`, `cta.login`, `cta.signup`, `doors.advertiserAudience`, `doors.creatorAudience`)
- `header` (`navLabel`, `nav.*`, `menuButton`, `languageSwitcher.*`)
- `hero` (`overline`, `title`, `lead`, `reassurance`, `visualChip`)
- `problem` (`overline`, `title`, `lead`, `painPoints.*`, `privacyNote`)
- `method` (`overline`, `title`, `lead`, `steps.brief|introduction|acceptance|conversation|contract|delivery`)
- `creatorNetwork` (`overline`, `title`, `lead`)
- `useCases` (`overline`, `title`, `lead`, `formatsLabel`, `items.ugc|acquisition|productLaunch|awareness`)
- `howItWorks` (`overline`, `title`, `lead`, `audience.*`, `steps.createAccount|completeProfile|receiveProposals`, `completenessIllustration`)
- `pricing` (`overline`, `title`, `lead`, `audience.*`)
- `whyInflux` (`overline`, `title`, `lead`, `items.qualifiedMatching|dedicatedAgent|allInInflux`)
- `faq` (`overline`, `title`, `lead`, `items.*` — 8 questions/réponses)
- `signupDoors` (`overline`, `title`, `lead`, `reassurance.*`)
- `footer` (`tagline`, `navTitle`, `navLabel`, `legalTitle`, `legal.*`, `copyright`, `trust.*`)
- `images` (`hero01`, `use01`..`use04`)

### 1.5 Constats visuels sur les captures actuelles (Desktop 1440×900 & Mobile 390×844)
L'inspection visuelle des captures actuelles met en évidence plusieurs faiblesses majeures :
1. **Hero compressé au-dessus de la ligne de flottaison** : sur desktop 1440×900, le H1 s'étale sur 6 lignes et repousse les CTA (`Créer une campagne` / `Recevoir des offres`) tout en bas du viewport. Sur mobile 390×844, le visuel du smartphone est entièrement relégué sous la ligne de flottaison.
2. **Section `CreatorNetworkSection` vide visuellement** : elle ne contient qu'un titre, un paragraphe et un bouton sur fond plat `#0a0a0a`, sans aucune mise en scène photographique ni représentation du réseau de créateurs.
3. **Répétition de grille entre sections** : `UseCasesSection` (grille 2×2 de cartes identiques), `HowItWorksSection` (grille 3 colonnes avec photo au-dessus) et `WhyInfluxSection` (grille 3 colonnes avec photo au-dessus) répètent exactement le même gabarit visuel.
4. **Section `PricingSection` déséquilibrée** : un seul bloc `metal-card` occupe 8 colonnes à gauche en laissant 4 colonnes totalement vides à droite.
5. **Absence d'histoire visuelle autour de la médiation humaine** : la spécificité d'INFLUXX (Marque ↔ Commercial INFLUXX nommé ↔ Créateur vérifié anonymisé jusqu'au double accord) est expliquée en texte mais peu incarnée visuellement.
6. **Manque de profondeur et de vie** : aucune animation d'entrée (`data-enter`), aucune micro-interaction au survol sur les visuels/cartes, aucun rythme visuel différencié d'une section à l'autre.

### 1.6 Principes Taste Skill appliqués à INFLUXX
Conformément au guide `design-taste-frontend` :
- **Equal edges** : alignement strict sur les bords du conteneur (`.wrap` / `--container-max`), zéro débordement horizontal jusqu'à 320 px.
- **One section per screen & rythme varié** : chaque section tient son rôle sur 1 à 2 écrans, avec une composition distincte par section (jamais deux grilles identiques consécutives).
- **Hero entrance + 1 à 2 moments travaillés** : une entrée soignée du hero au chargement (`data-enter`) + 1 ou 2 moments visuels marquants sur la page (ex. mise en scène interactive du parcours tripartite ou reveal photographique), respectant `prefers-reduced-motion`.
- **Micro-interactions sobres** : élévation légère (2 px) et zoom photo interne (`1.02–1.03`), boutons réactifs au survol et au clic, **aucun tilt/inclinaison artificielle excessive**, **aucun carrousel automatique**, **aucun dégradé violet/lavande**.

---

## 2. Trois propositions de concepts artistiques

---

### Concept 1 — « L'Éditorial Tripartite » (Direction Magazine & Studio Créatif)

- **Concept créatif** : Traiter INFLUXX comme une **maison d'édition et de courtage créatif haut de gamme** (à la croisée d'un studio international et d'un média culturel). La page met en scène la rencontre entre trois acteurs — la **Marque**, le **Commercial INFLUXX** et le **Créateur** — avec des filets architecturaux fins (`1px`), une typographie statutaire et des cadrages photographiques éditoriaux.
- **Principe de composition** : Alternance rigoureuse entre asymétrie éditoriale (7/5, 5/7), bandes typographiques pleine largeur et diptyques photographiques. Aucune grille de cartes répétitives : chaque section possède sa propre géométrie.
- **Traitement du hero** :
  - Grille 12 colonnes respirante (tout tient dans `1440×900` avec marge).
  - À gauche (6 col.) : surtitre émeraude, H1 resserré typographiquement (taille `clamp` calibrée pour 4 lignes max sur desktop), lead aéré, les deux portes d'entrée (`Créer une campagne` / `Recevoir des offres`) et la ligne de réassurance.
  - À droite (6 col.) : un **diptyque éditorial vertical** sans rotation 3D excessive : le portrait créateur (`hero01`) en grand format vertical encadré avec sobriété, chevauché en bas à gauche par la vignette marque (`hero02`) et relié par un **filet de médiation émeraude** portant le badge `Nouvelle proposition reçue` — illustrant visuellement le pont humain entre marque et créateur.
- **Choix photographiques** : Mise en valeur des photos existantes en ratios contrastés (`4/5` vertical, `16/9` cinématique, `3/4` éditorial) avec léger traitement de profondeur (ombre portée douce, bordure `1px` subtile) et zoom interne `1.03` au survol.
- **Animations envisagées** :
  - Entrée séquentielle du hero au chargement (titre → CTA → diptyque visuel, < 600 ms).
  - Soulignement progressif des liens de navigation, micro-élévation `2px` des cartes interactives et transition fluide de l'accordéon Méthode.
- **Valorisation Marques & Créateurs** :
  - `CreatorNetworkSection` transformée en **scène éditoriale 6/6** : texte à gauche, triptyque photographique de créateurs anonymisés (visuels cadrés + badge vérifié sans noms inventés) à droite.
  - `PricingSection` rééquilibrée en **bandeau architectural 12 colonnes** : titre à gauche, carte métallisée (`metal-card`) et répartition visuelle Marque / Créateur à droite.
- **Organisation visuelle par section** :
  1. *Header* : barre fine translucide avec flou subtil au scroll.
  2. *Hero* : asymétrique 6/6 avec diptyque connecté.
  3. *Problème* : colonne éditoriale + grande photo `4/5` décalée avec légende intégrée dans le bloc texte.
  4. *Méthode* : liste numérotée `01–06` façon sommaire éditorial à gauche + visuel sticky à droite.
  5. *Réseau créateurs* : split 6/6 avec composition photographique multi-formats (fin du vide actuel).
  6. *Cas d'usage* : disposition en **liste magazine 2×2 asymétrique** (photos plein bord + filets séparateurs).
  7. *Comment ça marche* : frise horizontale en 3 temps reliés par une ligne continue (desktop) / timeline verticale (mobile).
  8. *Tarifs* : diptyque pleine largeur avec carte noire `metal-card` centrée/équilibrée.
  9. *Pourquoi INFLUXX* : 3 colonnes éditoriales à grand format vertical (`3/4`) sans boîtes lourdes.
  10. *FAQ & Portes finales & Footer* : FAQ sticky 4/8, finale éditoriale 6/6, footer structuré.

---

### Concept 2 — « Studio de Production & Scène Vivante » (Direction Creator Economy Premium)

- **Concept créatif** : Plonger le visiteur au cœur d'un **plateau de production Creator Economy** (type Figma / Framer / plateau créatif moderne). On y *voit* les formats (vidéo courte, unboxing, tutoriel), l'anonymat maîtrisé des profils et la conversation à trois avec le commercial.
- **Principe de composition** : Rythme dynamique alternant des blocs à fort impact visuel (bento asymétrique, cadres d'interface réalistes, vignettes vidéo) et des respirations sombres à fort contraste.
- **Traitement du hero** :
  - Composition en **scène stratifiée** : colonne texte à gauche (5,5 col.) et scène visuelle immersive à droite (6,5 col.) composée du smartphone créateur (`hero01` + `ShortVideoOverlay` affiné), d'une carte marque (`hero02`) et d'une **carte de médiation flottante** (`Nouvelle proposition reçue`) positionnée à l'intersection des deux.
  - Halo émeraude subtil derrière la scène droite pour détacher le téléphone du fond `#0a0a0a`.
- **Choix photographiques** : Intégration de photos dans des cadres de formats natifs réseaux sociaux (`9:16` vertical, `4:5` portrait, `16:10` campagne) avec reflets de surface subtils (`border-white/10`) et micro-zoom au survol.
- **Animations envisagées** :
  - Entrée chorégraphiée du hero (`data-enter`) avec apparition décalée du téléphone et du badge de proposition.
  - Barre de complétude (`Profil complété à 80 %`) animée doucement à l'entrée en vue.
  - Micro-interactions réactives sur les cartes de cas d'usage (zoom photo `1.03`, bordure émeraude subtile au survol).
- **Valorisation Marques & Créateurs** :
  - `UseCasesSection` présentée en **Bento asymétrique** (1 grande carte vedette + 3 cartes de formats complémentaires) pour casser la monotonie du 2×2.
  - `CreatorNetworkSection` enrichie par une **composition de vignettes créateurs anonymisées** illustrant la mise en relation protégée avant acceptation.
- **Organisation visuelle par section** :
  1. *Header* : sticky sombre avec CTA primaire pill émeraude.
  2. *Hero* : scène stratifiée 6/6 avec halo émeraude et intersection marque/créateur.
  3. *Problème* : bloc contraste 5/7 avec points de friction encadrés en liste sombre épurée.
  4. *Méthode* : parcours interactif 6 étapes avec repère visuel sticky.
  5. *Réseau créateurs* : bannière visuelle asymétrique mettant en avant l'anonymat levé au double accord.
  6. *Cas d'usage* : **Bento asymétrique** (4 cas d'usage avec hiérarchie visuelle différenciée).
  7. *Comment ça marche* : 3 étapes avec aperçus visuels intégrés et jauge `80 %` mise en valeur.
  8. *Tarifs* : carte noire `metal-card` pleine largeur 12 colonnes divisée en 2 volets (service inclus / engagement marque-créateur).
  9. *Pourquoi INFLUXX* : 3 piliers en cartes hautes avec superposition typographique soignée sur le bas des photos.
  10. *FAQ & Portes finales & Footer* : FAQ aérée, portes finales en vis-à-vis, footer sobre.

---

### Concept 3 — « Architecture de Confiance & Monolithe » (Direction Courtage & Luxe Technologique)

- **Concept créatif** : Mettre l'accent sur la **solidité, la confidentialité absolue et le courtage humain sur mesure** (inspiré des banques privées digitales et plateformes d'élite comme Stripe / Mercury / Arc). Un design architectural sombre, sculptural, presque joaillier autour du vert émeraude `#1dd68a`.
- **Principe de composition** : Grille architecturale visible (bordures fines `1px` `#1c1c1f` / `#242428`), grands aplats sombres nuancés (`#0a0a0a` / `#111113`), contrastes d'échelle typographique et composition symétrique/asymétrique très posée.
- **Traitement du hero** :
  - **Hero panoramique en deux registres** :
    - Registre supérieur : titre centré ou ancré à gauche sur 8 colonnes avec une présence typographique imposante, accompagné immédiatement des deux portes (`Créer une campagne` / `Recevoir des offres`) et de la réassurance.
    - Registre inférieur (toujours visible dans le premier écran desktop `1440×900`) : **scène panoramique tripartite** réunissant côte à côte l'univers Marque (`hero02`), le nœud de validation INFLUXX (`Nouvelle proposition reçue`), et l'aperçu Créateur (`hero01`) dans un cadre monolithique sombre.
- **Choix photographiques** : Photographies traitées comme des tirages encadrés dans une architecture sombre (ratios uniformes par bande, coins nets/subtils `rounded-lg`, zéro surcharge d'icônes décoratives).
- **Animations envisagées** :
  - Entrée lente et maîtrisée du monolithe hero.
  - Transition de bordure et d'éclairage de surface au survol des blocs (`#131315` → `#1a1a1d`).
  - Révélation douce des réponses FAQ et des étapes de la méthode.
- **Valorisation Marques & Créateurs** :
  - Chaque section sépare clairement la promesse **Marque** et la promesse **Créateur** tout en plaçant le **Commercial INFLUXX** comme axe central.
  - `PricingSection` devient une **pièce maîtresse monolithique** (carte noire façon « carte privée » sur toute la largeur du conteneur, bordure métallique subtile, deux colonnes internes marque/créateur).
- **Organisation visuelle par section** :
  1. *Header* : barre architecturale bordée d'un filet bas fin.
  2. *Hero* : deux registres (typographie + scène panoramique tripartite).
  3. *Problème* : tableau architectural 2 colonnes (constats à gauche, photo et note de confidentialité encadrée à droite).
  4. *Méthode* : 6 étapes en accordéon architectural pleine largeur sur grille 4/8.
  5. *Réseau créateurs* : bloc monolithique encadré 12 colonnes avec visuel d'accompagnement.
  6. *Cas d'usage* : grille architecturale 2×2 à bordures continues (façon damier de précision sans ombre lourde).
  7. *Comment ça marche* : 3 colonnes alignées au cordeau avec numérotation architecturale.
  8. *Tarifs* : monolithe `metal-card` 12 colonnes équilibré.
  9. *Pourquoi INFLUXX* : 3 colonnes monolithiques avec photos en tête.
  10. *FAQ & Portes finales & Footer* : FAQ en grille 4/8, bloc final encadré pleine largeur, footer architectural.

---

## 3. Tableau comparatif des 3 concepts

| Critère | Concept 1 : L'Éditorial Tripartite | Concept 2 : Studio & Scène Vivante | Concept 3 : Architecture & Monolithe |
|---|---|---|---|
| **Personnalité visuelle** | Studio créatif & magazine haut de gamme | Plateau Creator Economy moderne & dynamique | Courtage privé & luxe technologique |
| **Hero** | Asymétrique 6/6, diptyque relié par un filet émeraude | Scène stratifiée avec smartphone + carte marque + halo | Deux registres + scène panoramique tripartite |
| **Rythme des sections** | Très varié (éditorial, sommaire, frise, colonnes) | Dynamique (bento asymétrique, jauges, overlays) | Très structuré (grilles bordées `1px`, monolithes) |
| **Point fort principal** | Met en scène le triangle humain sans artifice | Montre concrètement les formats et l'usage créateur | Inspire immédiatement confiance, sérieux et confidentialité |
| **Risque à maîtriser** | Garder une densité visuelle forte sur mobile | Éviter l'effet « trop d'effets » (rester sobre) | Éviter un rendu trop austère sur les visuels créateurs |

---

## 4. Prochaine étape

Merci de m'indiquer **le concept retenu** (Concept 1, Concept 2 ou Concept 3, ou une combinaison précise) afin que je passe à l'implémentation sur la page d'accueil uniquement, avec vérification complète des textes avant/après et contrôles visuels à `1440px`, `1024px`, `768px` et `390px`.
