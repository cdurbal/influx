# INFLUXX — Guide projet pour Claude Code

> Lu par les agents IA **et** par le fondateur. Spécifications du MVP : `docs/mvp/` ; état et jalon
> actif : `docs/mvp/21-plan-de-developpement.md` §0 et §8. La **maquette** vit **uniquement sur la
> branche `demo`** et n'est **jamais fusionnée dans `main`** (§12).

**Règle d'or :** une décision structurante absente de ce document ou de
`docs/mvp/decisions.md` ne s'invente pas. Elle s'inscrit en décision ouverte et s'arbitre par
`architecte` (technique) ou `chef-de-projet` (fonctionnel). Toute divergence se corrige ici
d'abord, puis dans le code.

## Documents de référence (à lire à la demande, par section)

> **Jamais une spécification en entier** (≈ 3,4 Mo), ni `docs/mvp/INDEX.md`. En un appel :
> `node .claude/scripts/jalon.mjs read toc:04 12:100-180 12@RG40 D45` (table d'un document, tranche,
> règle, décision), ou `Grep "^## 04-" -A 70` dans l'index puis `Read` borné. `docs/mvp/archives/` :
> seulement pour un identifiant cité. Un crochet (D77) refuse la lecture entière d'un document de plus
> de 30 Ko et toute tranche de plus de 32 Ko. **Les lectures indépendantes partent dans un même
> message.**

| Sujet | Document (`docs/mvp/`) |
|---|---|
| Décisions : résumé · texte intégral, qui fait foi (`Grep "^## D66 "`) | `decisions.md` · `decisions-detail.md` |
| Périmètre et lots · régime courté | `00-cadrage-mvp-v2.md` · `01-intermediation-courtee.md` |
| Architecture (surveillance §20, envoi du code §18.10, KEO §21) | `02-architecture-3-espaces.md` |
| Droits et RLS · modèle de données | `03-matrice-des-droits-et-rls.md` · `04-modele-de-donnees-mvp.md` |
| Spécifications · plan de test · design (KEO §11) | `05` à `17b` · `18-plan-de-test-mvp.md` · `20-direction-design.md` |
| Plan, reliquat, jalon actif · prérequis | `21-plan-de-developpement.md` §0, §8 · `prerequis.md` |
| `staging` iso-production, exploité par les agents (D70) | `runbooks/staging.md` |

## 1. Vision produit

**INFLUXX est une marketplace B2B2C de mise en relation entre annonceurs (marques) et
influenceurs (créateurs).** INFLUXX est l'intermédiaire et se rémunère sur les contrats signés.

- **Au MVP, place de marché *courtée*** : découverte libre (la marque cherche des créateurs sur
  des **profils anonymisés**, le créateur postule aux campagnes), mais **aucune conversation sans
  validation d'un commercial puis acceptation des deux parties** (D45). Identités révélées à la
  seconde acceptation ; **jamais l'e-mail ni le téléphone** de l'autre partie (D46). Le commercial
  est **intermédiaire visible et nommé** dans une conversation à trois, peut ouvrir des **apartés**
  annoncés et confidentiels (D47), et peut **initier lui-même** une mise en relation.
- **Pas d'algorithme de matching au MVP** (D11). Plus tard, il priorise l'agent humain sans le
  remplacer : tout matching est explicable et surchargeable au backoffice.
- **International dès le lancement** : inscriptions mondiales, contrats limités aux **pays
  ouverts** (D26, en base), **français et anglais**. Aucun présupposé « France / euro / français ».
- Référence UX à égaler : **https://wekollab.fr/** (compréhension en 10 secondes).
- Métriques créateur prioritaires par réseau (D61) : communauté, rythme de publication,
  commentaires moyens par publication.

## 2. Modèle économique — INVARIANT MÉTIER

> **Commission de 35 % du montant de chaque contrat signé via INFLUXX : 20 % part annonceur +
> 15 % part créateur.** Relève du fondateur seul : aucun agent ne la modifie.

- Le **montant du contrat est le coût total annonceur** (commission incluse).
  `montant = part annonceur + part créateur + net créateur`, toujours vrai.
- Les deux taux sont **en base, paramétrables**, et **figés sur chaque contrat** à la signature.
- Fait générateur : la signature. Tout reste **traçable dans INFLUXX** ; un parcours poussant à
  échanger des coordonnées hors plateforme est un **critère de rejet**.
- Le calcul de commission n'existe qu'**à un seul endroit** du code (duplication = défaut bloquant).
- Exemple de référence : 2 000 → 400 (annonceur) + 300 (créateur) + 1 300 (net) = 2 000.

> ### ⏳ Régime transitoire du MVP
> Contrat envoyé et signé **hors plateforme** par le commercial, paiement à la confiance (A1).
> **Interdiction : aucun taux ni calcul de commission dans le code.** `commission_rates` existe et
> reste vide ; le commercial saisit montant et commission, l'application enregistre et additionne
> sans jamais déduire d'un taux. **Aucun pourcentage ni net estimé affiché** (D48) : « commission
> incluse, précisée par votre commercial ». **Aucun tarif créateur saisi ni annoncé**, et au Lot 3
> **aucun montant côté créateur** (recherche, candidature) ; le budget de campagne, en tranche, n'est
> vu que du commercial (D78). Les coûts se négocient avec le commercial. Encaissement : V2.

**Leads :** inscription gratuite ; chaque inscrit arrive dans **Brevo** (et **Apollo.io** selon la
configuration, D33). La synchronisation est une fonctionnalité de premier plan.

## 3. Personas (résumé)

- **Annonceur** : trouver vite des créateurs crédibles, maîtriser son budget.
- **Créateur** : opportunités rémunérées, comprendre sans ambiguïté ce qu'il touche (au MVP, le
  commercial l'annonce).
- **Commercial INFLUXX (backoffice)** : partie prenante de chaque mise en relation — file de
  validation (SLA 1 jour ouvré, une entrée hors délai reste en file, D49), proposition INFLUXX,
  conversation à trois, pipeline (seuls le responsable et l'admin écrivent, D50), invitation
  nominative (D54), badge « vérifié » (retrait par un agent, avis d'un pair facultatif, D51
  amendée par D84), leads, e-mails Brevo. Produit à part entière, pour poste de travail ; mobile
  limité à deux gestes (D58).

Parcours détaillés : `00`, `17` et `17b`.

## 4. Identité et principes UX

- Nom **INFLUXX** en capitales. **Dark theme partout, sans exception** (fond noir nuancé, jamais
  noir pur). **Vert** = marque et action ; **succès** dans sa propre teinte, distincte.
- **Deux chartes** (D73) : vitrine (D6, D59) ; espaces connectés en **KEO Emerald** (`20` §11).
  **Toute couleur et tout espacement passent par les tokens** (skill `design-system-influx`).
  Navigation, polices et fichiers de tokens : `.claude/rules/fronts.md`, chargé avec le code des fronts.
- Principes : compréhension en 10 s ; deux portes d'entrée distinctes ; inscription minimale ;
  tout se passe dans INFLUXX ; **mobile-first** ; **WCAG AA**, le vert n'est jamais seul porteur
  d'information ; **bilingue FR/EN** sur chaque écran, e-mail et document, formats selon la langue.

## 5. Stack et architecture

Imposé par le fondateur : **React + TS**, **Node.js + TS**, **Supabase**, **GitHub**, **Railway**,
**Brevo**, **Apollo.io**.

Monorepo **pnpm 11** : `apps/web` (public, marque, créateur ; Next.js), `apps/backoffice` (hôte
distinct, `noindex`, MFA, session courte ; Next.js), `apps/api` (Fastify 5 et worker, sans build),
`packages/*` au premier besoin, `supabase/{migrations,seed}`. Drizzle, migrations SQL relues ; file
`outbox_events` ; surveillance interne (D60). Le détail se charge avec le code touché :
`.claude/rules/fronts.md`, `.claude/rules/api-et-base.md`.

**Règles non négociables :**
1. **Le front ne parle jamais à Supabase** pour de la donnée métier et ne porte **aucune clé
   Supabase**. Seul `apps/api` détient la `service_role key`.
2. **Rôles applicatifs = vrais rôles Postgres** (`SET LOCAL ROLE` par transaction), **aucun rôle
   d'exécution avec `BYPASSRLS`**. RLS sur toute table personnelle ou financière.
3. **L'anonymisation est une séparation d'objets** (profil identifiant sans `GRANT` au rôle
   annonceur, profil public anonymisé), doublée d'une politique SQL, d'un filtre de sortie et d'un test.
4. Synchronisation externe **asynchrone et rejouable** ; un échec Brevo/Apollo ne bloque jamais
   une inscription. La base est la source de vérité.
5. Toute mise en relation, tout changement de statut et toute lecture privilégiée sont **journalisés**.

**Conventions :** TypeScript strict, `any` interdit sauf justification commentée ; `camelCase`,
`PascalCase`, `SCREAMING_SNAKE_CASE`, fichiers `kebab-case` ; code, commentaires et commits **en
anglais**, libellés FR/EN externalisés ; pays ISO 3166-1, devise ISO 4217, langue et fuseau
explicites ; **aucun secret dans le code** (skill `env-secrets`) ; aucune logique métier dans les
composants React ; **Conventional Commits**, développement **directement sur `main`** (dérogation
du fondateur).

## 6. Données personnelles

Niveau RGPD pour tous, plus les règles locales (LGPD, Loi 25, CCPA, CASL). Consentement
marketing **non pré-coché, obligatoire à l'inscription** (D63, contre la recommandation, juriste
requis). **Mineurs exclus** (attestation 18+, D15). Droits des personnes prévus dès la conception,
suppression propagée à Brevo et Apollo. Référents : `expert-conformite-rgpd`,
`expert-cybersecurite` (vetos). Skill : `security-rgpd-audit`.

## 7. Collaboration entre agents

| Domaine | Décide | Valide / veto |
|---|---|---|
| Priorités, lots | `chef-de-projet` | Fondateur |
| Spécification | `product-owner` | `chef-de-projet` |
| Choix techniques | `architecte` | `chef-de-projet` |
| Données, migrations, RLS | `expert-database` | `architecte` |
| Implémentation | `dev-react-node` | `architecte` + `testeur` |
| UX, design system | `expert-ux` | Fondateur |
| Funnel, CRM | `expert-marketing` | `chef-de-projet` |
| Recherche, anonymisation, matching | `expert-matching` | `product-owner` |
| Intermédiation, pipeline, commission | `expert-paiement-facturation` | Fondateur |
| API externes | `expert-integrations-api` | `architecte` |
| Git, CI/CD, Railway | `integrateur` | `architecte` |
| Tests | `testeur` | `architecte` |
| Sécurité · conformité | `expert-cybersecurite` · `expert-conformite-rgpd` | **veto bloquant sur `production`** (D71) |

**Règles :**
1. Demande floue ou transverse → `chef-de-projet` ; demande cadrée → spécialiste directement.
2. Un veto ne se contourne pas : il se traite ou s'arbitre explicitement par le fondateur. Il ne
   bloque, avec le contrôle I-4 (`security-reviewed:`), **que la branche `production`** et ce qui y
   entre (D71) ; sur `main`, build, CI et `staging` passent, la CI signale les marqueurs manquants.
3. Toute décision structurante est écrite (ici ou dans `docs/mvp/decisions.md`).
4. **Sur confirmation explicite du fondateur seulement** : création ou suppression d'un dépôt
   distant, d'un projet, d'un environnement ou d'un service ; **toute action sur la production,
   lecture comprise** ; remise à zéro de la base de `staging` ; DNS ; actions de
   `docs/mvp/prerequis.md` ; toute écriture distante par `gh` hors CI. **`staging` est exploité par
   les agents (D70)** : Railway (variables, réglages, redéploiement, retour arrière), Supabase
   (`config push`, SQL de données, clés), environnement GitHub `staging`, comptes Brevo et Apollo de
   `staging`. Migrations par la seule CI, jamais `railway up`. **CI** (`gh` authentifiée, compte
   `cdurbal`) : après chaque push, `gh run watch <id> --exit-status` en arrière-plan, sans bloquer ;
   un échec se corrige avant tout nouveau commit (`gh run view <id> --log-failed` ;
   `gh run rerun --failed` permis), sans attendre le fondateur.
5. **Vélocité :**
   - Micro-écart (`EC-*`) sans enjeu d'invariant : le choix le plus sûr, sans arrêt, documenté en
     fin de jalon.
   - Revue groupée `testeur` et `expert-cybersecurite` en fin de jalon, non bloquante sur `main`,
     exigée avant `production` ; commits déjà poussés couverts par un commit d'attestation
     `security-reviewed: <date> covers <sha>…`, jamais en réécrivant `main`.
     `expert-conformite-rgpd` au Lot 6 seulement (d'ici là : cases non pré-cochées, attestation 18+).
   - **Tests (D76).** Pendant le codage, le seul fichier en cours. Avant commit, selon
     `git diff --cached --name-only` :
     - documentation seule (`*.md`, `docs/**`) : rien ; le hook pré-commit régénère `INDEX.md`
       (`git config core.hooksPath .githooks` une fois par clone) ;
     - code : `pnpm check:fast` ; base touchée (`supabase/**`, repositories, schémas Drizzle, routes
       et services en base, `db-tests/**`) : en plus
       `pnpm --filter @influx/api test:db -- <fichiers du domaine> --reporter=dot`, **toute la suite
       base** pour une migration ou une RLS ; écran : sa spec
       (`pnpm --filter @influx/web exec playwright test <spec> --reporter=line`) ;
     - suite complète (`pnpm check`, puis `pnpm test:e2e`) : fin de jalon, avant une revue groupée
       ou `production`, nouvelle dépendance. En cas de doute, palier supérieur.
     - Vérification longue : `node .claude/scripts/jalon.mjs run -- pnpm …` (verdict seul).
   - **Push par lot** : 3 à 4 commits **hors types `docs` et `test`**, fin de jalon, avant une revue,
     à la demande du fondateur, au moins une fois par jour de travail ; la CI rejoue tout sur `main`
     (documentation seule : contrôles légers).
   - **Jalons (D77)** : `/lot-decoupe <N>` → `/jalon-prepare <id>` → `/jalon-run <id>`, chaque ligne
     dans un sous-agent `jalon-dev` neuf ; état dans `jalons/<id>/run.md` ; `21` §8 : une ligne à
     l'ouverture, une à la clôture, aucun récit.
   - Lots 3 à 5 : mode serré (`00` §9), puis **reprise intégrale du mode normal (Lot 6bis)**.

Agents : `.claude/agents/<nom>.md`. Skills : `.claude/skills/<nom>/SKILL.md` (`contract-commission`
est hors MVP).

## 8. Intégrations

- **Supabase** : `service_role` jamais côté client, migrations versionnées, région UE à confirmer (D25).
- **Brevo**, **Apollo.io** : règles dans `.claude/rules/api-et-base.md` et les skills `brevo-campaign`,
  `apollo-lead-sync`, `lead-pipeline`.
- **`staging` = production** (D70) : envois réels, mêmes exigences de démarrage ; seules
  différences : `INFLUX_ENV`, comptes et clés propres, domaine d'envoi propre, `noindex`, bandeau,
  données synthétiques ; `live` accepté en `staging`.
- **`.env.local` = valeurs de `staging`, et uniquement `staging`** (D70) : utilisable par tous les
  agents ; jamais une valeur de production ; jamais une valeur recopiée dans une réponse, un
  document, un commit ou un journal ; jamais chargé par un test automatisé (doublure, `16` RG148).

## 9. Décisions (résumé : `decisions.md` ; `decisions-detail.md` fait foi)

- **Ouvertes, porte de `production`** : D24 créateurs particuliers et fiscalité · D33 périmètre
  Apollo (veto RGPD, juriste) · D34 libellés du badge (juriste) · D63 consentement obligatoire
  (juriste).
- **Ouvertes, par échéance** : D35 saisie libre d'e-mails, D36 langue du backoffice (Lot 5) · plus tard : D14, D21,
  D29, DZ-1, 2, 4 à 7 · technique : gestion d'état côté front (aucune librairie sans besoin réel).
- **V2 (A1)** : D7, D9, D10, D19, D20, D22, D23, D26, D27 — **D7/D23 se réactivent au premier euro
  encaissé, D20 au premier litige.**
- **Tranchées** : une ligne par décision dans `decisions.md` (`Grep "^| D97 "`) ; ne pas les recopier
  ici. Les plus transverses : D45 à D47 (courtage), D48 et D78 (aucun montant ni taux), D70 et D71
  (`staging`, `production` par PR `release/vX.Y.Z`), D73 et D74 (chartes, navigation), D76 et D77
  (cadence, jalons), D84 (aucune double validation obligatoire en métier ; administration et sécurité
  sous contrôle d'un pair), D87 et suivantes (Lot 3bis ; la maquette fait foi, D109, D111),
  D114 à D127 (API sociales du Lot 6.1, ex-DG-1 à DG-14 ; porte `production` : D127, vérification
  Google OAuth, juriste).

## 10. Lots du MVP

Clos : 0 Socle · 1 Inscription et leads (`staging` ; production préparée, non ouverte) · extras DS, SN,
RK · 2 Profils et badge · 3 Campagnes et recherche anonymisée · 3bis Refonte UX/UI · 3ter Images vers
Cloudflare R2 · 4 Mise en relation et messagerie (clos 2026-12-29 ; réserves : `21` §8).
**Suivant : 5 Backoffice, pipeline, e-mails** · 6 Recette, audit,
ouverture · 6bis rattrapage du mode normal.
**En parallèle** : Lot 6.1 API sociales (code `SA`, `jalons/lot6.1-social-apis-plan.md`, D126) ; SAA et SAB clos,
suite SAC.

## 11. Glossaire

**Annonceur** marque · **Créateur** influenceur · **Commission** 35 % (20 % + 15 %) ·
**Net créateur** montant − commission · **Pays ouvert** pays autorisé aux contrats ·
**Agent INFLUXX** collaborateur humain (≠ agent Claude Code) · **Maquette** code jetable de `demo`.
