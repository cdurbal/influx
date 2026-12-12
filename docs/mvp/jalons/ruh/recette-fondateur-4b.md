# RUH, recette du fondateur, retours 4b (2026-12-12)

Verbatim du fondateur : « la page aperçu du profil marque (/fr/compte/profil/apercu) doit correspondre exactement à la maquette `docs/audit-ux-ui/prototypes/proto-marque.html`. La vérité est la maquette, elle surpasse toutes les autres règles écrites. »

## Constat : aperçu du profil de la marque aligné sur la maquette

Ordre permanent du fondateur : la maquette est la vérité, même contre une règle écrite (mémoire `mockup-is-truth-ruh.md`). Réserve : si la maquette heurte un invariant (anonymat D45/D46, aucun montant D48/D78, tokens, WCAG AA, FR/EN, dark theme), l'agent s'arrête avec la question précise ; il ne tranche pas seul contre un invariant.

## Arbitrage R4d

`expert-ux`, 2026-12-12. Lu : `proto-marque.html` (état `createur` ; `.preview` de l'état `soumise`), `proto-profil-marque.html`
l. 256 et 285 (le bouton « Ce que voit un créateur » ouvre **cette page entière** dans un nouvel onglet), `E05b-page-marque.md`
§3, §4, §9 ; code : `BrandPreviewScreen.tsx`, `use-brand-preview.ts`, `campaign/BrandPageScreen.tsx`, `brand-page-view.ts`,
`campaign-classes.ts` (`BRAND_PAGE_GLANCE_CLASSES`), `member/ui/BrandHero.tsx`, `KeyFigures.tsx`, `InfoTip.tsx`,
`PreviewFrame.tsx` ; contrat `brandCreatorViewResponseSchema`, `campaignSummarySchema`.

**Principe.** L'aperçu doit montrer ce qu'un créateur voit : tout changement d'une zone **commune** (en-tête, en bref,
présentation, ce qu'elle recherche, façon de travailler, encadré, barre) vaut pour l'aperçu **et** pour la page de la
marque du créateur (E05b.1, même maquette), sinon l'aperçu mentirait. Le corps commun sort de `BrandPageScreen.tsx`
dans un composant d'écran partagé (`campaign/BrandPageContent.tsx`, hors catalogue `member/ui`).

### Écarts, classés (écran actuel → maquette ; décision)

| # | Zone | Écran actuel | Maquette | Décision |
|---|---|---|---|---|
| 1 | Tête de page | `PageHeader` : `h1` « Ce que voit un créateur » + chapeau, retour au-dessus | aucun titre de page : le `h1` est le nom de la marque ; bandeau `.preview` puis retour `.go` | Bandeau C66 (`PreviewFrame` `strip`, icône `eye`, tireté `info`) en premier : « **Ce que voit un créateur.** Exactement ce que la plateforme sert à un créateur, rien de plus. » ; puis le retour « Mon profil de marque » à la place du `.go` ; `h1` = nom (`BrandHero`) |
| 2 | Disposition | une colonne `container-narrow`, aucun encadré | deux colonnes 7fr / 4fr dès 1 024 px, encadré collant à droite, barre fixe dessous | `ReadingLayout` + encadré + `MobileActionBar`, comme la page du créateur (`stickyBar="reading"`, réserve sous 1 024) |
| 3 | En-tête, fond | `bg-surface-card` | `halo-ambient` sur `surface-card` | ajouter le jeton `--background-image-halo-ambient` en calque au-dessus du fond carte, par la `className` que l'écran passe à `BrandHero` |
| 4 | En-tête, badge | phrase entière « Marque vérifiée le {date} — domaine et immatriculation contrôlés. » | « Marque vérifiée » (2 mots) | badge court dans une `InfoTip` dont les phrases sont `brandProfile.badge.label` (avec la date) puis `verification:verif.badge.brandVerified.help` (gelée, intacte) ; précédent R1 |
| 5 | En-tête, accroche | absente | une phrase sous le badge | **absente** : aucun champ (E05b-Q4) ; question F-R4d-1 |
| 6 | En bref, grille | 2 colonnes, case vérifiée sur toute la ligne | 4 cases en ligne dès 640 px, 2 × 2 dessous | retirer la surcharge `BRAND_PAGE_GLANCE_CLASSES` ; colonnes = nombre de cases servies dès 640 px (largeur égale, E05b-Q8), 2 dessous ; classe d'écran, `KeyFigures` intact |
| 7 | En bref, case vérifiée | « Contrôle INFLUXX » + phrase datée visible | icône 28 px + « Marque vérifiée par INFLUXX », sans date | `dt` = « Marque vérifiée par INFLUXX » (icône bleue du composant) ; `dd` = phrase datée en `sr-only` par la classe d'écran (la paire `dl` reste valide, la date reste lue) |
| 8 | En bref, campagnes | absente | « 2 / campagnes ouvertes » | présente si au moins une campagne publiée (voir 13) ; clés existantes `glance.campaigns`, `countMore` |
| 9 | En bref, taille | « Taille / 11 à 50 personnes » | « 11–50 / personnes » | valeur courte par tranche + libellé « personnes » (clés neuves) |
| 10 | En bref, ancienneté | absente | « 2025 / sur INFLUX depuis » | **absente** : non servie ; question F-R4d-2 |
| 11 | Ce qui vous concerne | absente | trois raisons + « ce n'est pas un score » | **absente dans l'aperçu** : rien à comparer sans créateur (inventer serait faux) ; question F-R4d-3. Page du créateur : inchangée |
| 12 | Ordre | en bref, présentation, recherche, travail | en bref, (raisons), présentation, **campagnes**, recherche, travail | ordre de la maquette |
| 13 | Campagnes ouvertes, encadré, barre | absents (`creator-view` n'en sert pas) | section titrée, lignes titre + échéance (horloge) + chevron ; encadré « N campagnes ouvertes », la plus proche, « Voir ses campagnes », filet, phrase de non-contact, « Compléter mon profil » ; barre « Voir » | lire en plus `readCampaignList()` (`GET /v1/me/campaigns`, route existante, aucun changement serveur) ; garder `status === "published"` seul, ordre `applicationsCloseOn` croissant, sans date en dernier, 10 au plus, `more` au-delà ; ligne = titre (lien vers la fiche de la campagne de la marque, `CAMPAIGN_PAGE`) + échéance ; aucune → section, case, encadré et barre absents. Ligne « réseau · format · pays » absente : non servie (comme la page du créateur) |
| 14 | Ce qu'elle recherche | 5 groupes (réseaux et formats séparés) | 4 groupes, « Réseaux et formats » réunis | un groupe « Réseaux et formats » : puces des réseaux puis des formats servis, libellés existants ; les paires « Instagram · Reel » n'existent pas dans les données (E05b-Q5), écart résiduel de libellé |
| 15 | Façon de travailler | 7 lignes (+ fonction de l'interlocuteur, marchés visés, secteurs secondaires) | 4 lignes | les 4 de la maquette seules (rythme, droits d'usage, exclusivité, contreparties) ; l'API reste inchangée ; phrase des conditions financières intacte |
| 16 | Fin de page sous 1 024 | bloc non-contact + « Compléter mon profil » (page du créateur, E05b-Q10) | rien | retiré des deux pages (la maquette prime) |
| 17 | Phrase de non-contact | « … organise la mise en relation. » | « … vous propose aux campagnes qui vous correspondent. » | **texte actuel gardé** (D45, E05b-Q9) ; question F-R4d-4 |
| 18 | États | chargement, échec + réessai, vide (non publié), hors ligne | non montrés | inchangés (`PageHeader` « Ce que voit un créateur » dans ces états) ; un échec de l'une des deux lectures = l'état d'échec unique, avec réessai des deux |

Tailles (375 / 1 440) : en-tête une colonne et logo 72 px sous 640 px (déjà) ; en bref 2 × 2 sous 640 ; encadré dès
1 024 seulement, barre fixe au-dessus de la barre du bas en dessous ; aucun défilement horizontal.

### Invariants

- **Aucun heurt bloquant.** Anonymat : sans objet (la marque n'est pas anonyme ; ni site, ni contact, ni prénom, comme
  avant). Aucun montant : la liste des campagnes ne lit que titre, statut, échéance. Tokens seuls (halo existant), dark
  theme, FR/EN dans le même commit, WCAG AA : infobulle au clavier et au toucher, `dd` lu, cible 44 px.
- **D34** : le badge court change un libellé de badge (porte de `production`) : à consigner au corps du commit et en
  `21` §8, comme R1. La phrase gelée `verif.badge.brandVerified.help` reste mot pour mot, dans l'infobulle.
- **D45** : phrase de non-contact, voir 17 et F-R4d-4.
- **RG104 / note de `use-brand-preview.ts`** (« creator-view et rien d'autre ») : levée par l'ordre du fondateur pour la
  seule liste des campagnes de la marque, lue par une route existante ; le profil privé n'est toujours jamais lu.
- **Jumeaux figés : aucune exception.** `KeyFigures`, `ReadingLayout`, `PreviewFrame`, `RowList`, `PropertyList` sont
  utilisés tels quels (surcharges dans les classes d'écran) ; `BrandHero`, `InfoTip`, `VerifiedBadge` aussi (aucun
  fichier de `member/ui` ne change).
  Diff vide sur `apps/api`, `supabase`, `packages/*`, `apps/backoffice/src`.

### Questions au fondateur (non bloquantes : R4e applique la recommandation)

- **F-R4d-1** Accroche sous le nom : aucun champ n'existe. Recommandation : absente ; sinon champ neuf (donnée,
  formulaire, modération du texte) hors RUH.
- **F-R4d-2** « sur INFLUXX depuis {année} » : la date de première publication existe en base mais n'est pas servie.
  Recommandation : l'ajouter en clé additive de la vue publique (comme D105), dans une ligne R4f d'API ; d'ici là absente.
- **F-R4d-3** « Ce qui vous concerne » dans l'aperçu : aucune comparaison possible sans créateur. Recommandation : absente.
- **F-R4d-4** Phrase de l'encadré : la maquette dit « votre commercial vous propose aux campagnes », alors que le
  créateur candidate lui-même (D45). Recommandation : garder « … votre commercial INFLUXX organise la mise en relation. »

### Prompt exact de R4e

> Applique la maquette `docs/audit-ux-ui/prototypes/proto-marque.html` (état `createur`) à l'aperçu du profil de marque
> `/fr/compte/profil/apercu` (`BrandPreviewScreen.tsx`), selon `ruh/recette-fondateur-4b.md` § Arbitrage R4d, écarts 1 à 18,
> recommandations F-R4d-1 à 4 appliquées. Titre : `fix(web): the brand's preview of its page drawn as the mockup
> (RUH-R4e)`.
> 1. Sors le corps commun de `campaign/BrandPageScreen.tsx` dans `campaign/BrandPageContent.tsx` (en-tête, en bref,
>    raisons facultatives, présentation, campagnes, recherche, travail, encadré, barre), alimenté par une vue ; la page
>    du créateur et l'aperçu l'appellent. Les changements 3, 4, 6, 7, 9, 12, 14, 15, 16 valent pour les deux.
> 2. `brand-page-view.ts` : groupe `networksFormats` (réseaux puis formats) ; lignes de travail réduites à 4 ; valeur
>    courte de taille ; nouvelle fonction pure `brandPreviewCampaignsOf(summaries, labels)` → `campaigns`, `count`,
>    `more`, `nearestDeadline` (publiées seules, échéance croissante, sans date en dernier, 10 au plus). Aucune règle
>    dans un composant.
> 3. `use-brand-preview.ts` : lit `readBrandCreatorView()` et `readCampaignList()` en parallèle, une fois chacune ;
>    échec de l'une = `failed`, `reload` relit les deux ; logo inchangé ; `unauthenticated` → `onSignedOut`.
> 4. Aperçu prêt : `PreviewFrame` `strip` (clé neuve `brandProfile.preview.banner`, riche : FR « <b>Ce que voit un
>    créateur.</b> Exactement ce que la plateforme sert à un créateur, rien de plus. », EN « <b>What a creator sees.</b>
>    Exactly what the platform serves a creator, nothing more. »), puis le retour « Mon profil de marque », puis le
>    contenu ; `PageFrame` `stickyBar="reading"` et réserve sous 1 024 ; `data-brand-preview="ready"` gardé. États de
>    chargement, d'échec, vide et hors ligne inchangés.
> 5. Clés neuves (FR / EN), espace `campaign` : `brandPage.badgeShort` « Marque vérifiée » / « Verified brand » ;
>    `brandPage.glance.verified` « Marque vérifiée par INFLUXX » / « Brand verified by INFLUXX » ;
>    `brandPage.glance.people` « personnes » / « people » ; `brandPage.glance.sizeBand.{1_10,11_50,51_250,251_1000,1001_plus}`
>    FR « 1–10 », « 11–50 », « 51–250 », « 251–1 000 », « 1 000+ » (espace fine insécable U+202F), EN « 1–10 »,
>    « 11–50 », « 51–250 », « 251–1,000 », « 1,000+ » ; `brandPage.looking.networksFormats` « Réseaux et formats » /
>    « Networks and formats ». Retire les clés devenues orphelines (`glance.size`, `looking.networks`, `looking.formats`,
>    `work.contactRole` si plus lue). Reporte-les dans `ruh/textes.md`. Aucune clé gelée touchée.
> 6. Classes : `BRAND_PAGE_GLANCE_CLASSES` devient une fonction du nombre de cases (`grid-cols-N` dès `form`, 2 dessous,
>    `dd` de la case vérifiée en `sr-only`) ; halo par le jeton `--background-image-halo-ambient`, passé à
>    `BrandHero` par sa `className` depuis `campaign-classes.ts` (utilitaire Tailwind s'il est généré, sinon
>    `bg-(image:--background-image-halo-ambient)`).
>    Aucune valeur en dur, aucune animation de hauteur.
> 7. Diff vide sur `apps/api`, `supabase`, `packages/*`, `apps/backoffice/src`, `member/ui/*`. Un besoin contraire : `ETAT: arret decision`.
> Tests : `tests/brand-page-view.test.ts` (groupe réuni, 4 lignes, tranches courtes FR et EN, campagnes : brouillon,
> en revue, en pause, fermée exclues, ordre et sans date en dernier, 11 → 10 + `more`, aucune → vide), planchers
> relevés ; `e2e/brand-profile.spec.ts`, test de l'aperçu : une campagne publiée et un brouillon semés, `h1` = nom de la
> marque (assertion `title = preview.heading` remplacée, listée au corps du commit), bandeau, cases d'en bref, section
> « Campagnes ouvertes » avec la publiée et sans le brouillon, encadré à 1 440, barre à 375, infobulle du badge au
> clavier avec la phrase datée, lectures `creator-view` = 1 et `/v1/me/campaigns` = 1, aucun secret, axe 0 en FR à
> 1 440 et en EN à 375, aucun défilement horizontal ; `e2e/creator-campaigns.spec.ts`, page de la marque : assertions
> remplacées par les changements communs, listées ; `charter-headings`, `charter-rendering`, `keo-tokens`,
> `frozen-keys` ; `E2E_VISUAL=app` du couple `E05b.1:createur` (et un couple de l'aperçu si `coupleProblems` l'admet,
> sinon `EC`) ; planche d'états : aucun composant du catalogue ne change, rien à ajouter. `pnpm check:fast`. Consigne
> D34 (badge court) au corps du commit et une ligne en `21` §8.

## Contrôles communs

`pnpm check:fast` ; spec(s) touchées ; planchers relevés, jamais baissés ; axe 0 à 375 et 1 440 px ; aucun montant ni identité ; FR/EN ; aucun texte entre parenthèses à l'écran, aucun badge de plus de 2 mots, détails en infobulle ; tests existants inchangés sauf assertion remplacée et listée au corps du commit.

## Réponses du fondateur aux questions de R4d (2026-12-12)

F-R4d-1 : oui, une accroche sous le nom de la marque (champ à créer). F-R4d-2 : oui, « sur INFLUXX depuis {année} » (clé additive servie). F-R4d-3 : « ce qui vous concerne » absent de l'aperçu, accord. F-R4d-4 : texte actuel de non-contact gardé (D45), accord.

## Arbitrage R4f (`product-owner`, avis de mécanique selon la grille `architecte`, 2026-12-13) : D106

**Constat sur le code.** La vue publique d'une marque (`campaignBrandViewSchema`, `campaign-creator-view.ts:106`) naît
d'**un seul** mapping, `brandPublicViewOf()` (`profiles/brand-public-view.ts`), sur une ligne aux clés exactes
(`publishedBrandPublicRowSchema`, strict) produite à quatre endroits : la porte `search.brand_public_row()` (`0314`,
page de la marque sous une campagne), `readOwnPublishedBrandPublicRow()` (`profiles/repository.ts`, aperçu de la marque),
`backoffice/creator-views/repository.ts` (fiche agent) et `backoffice/queues/repository.ts` (aperçu de l'entrée, révisions
en cours substituées). `first_published_at` existe (`0210`, écrit une fois) et n'est servi nulle part pour une marque.
Un texte libre public sur un profil publié passe par le régime de re-validation (`06` RG9 ; `profiles.moderated_fields`,
`0207`) : porte de révision (`0209`), garde des écritures (`0215`), jeton de version (`0207`), publication (`0215`), plus
l'export et l'effacement (`privacy.*`, `0340`). Aucun des deux n'existe sans migration.

**Décision** (D106, `decisions-detail.md` § D106 ; écrit : `06` après RG16, `E05b` E05b-Q4, `E10b` E10-Q24, fiche invariants 2
et 5). **Amende D96 (« aucun champ ») sur ce seul champ.**
(1) **Accroche** : colonne `profiles.advertiser_profiles.tagline`, facultative, **une phrase de 120 caractères au plus**
(points de code), une seule ligne (aucun caractère de contrôle, saut de ligne compris), au moins un caractère visible
si elle existe, **dans la langue où la marque l'écrit** (une seule valeur, comme la présentation ; ni paire FR/EN, ni
traduction). Couche **publique**. Étape **1** de l'assistant, juste avant la présentation ; ni obligatoire, ni dans
`missingRequired`, **ni dans la complétude** (`06` RG58 inchangée, aucun score ne bouge).
(2) **Modérée** comme la présentation (`06` RG16, RG19) : troisième texte libre public, détection RG19 signalée à
l'agent, motif `contact_in_public_field` ; sur un profil publié, régime de **re-validation** (`06` RG9 : code
`advertiser.tagline`, la valeur validée reste affichée pendant l'examen) ; dans le jeton de version de l'entrée.
(3) **Affichage** : sous le badge et le secteur, dans la tête de la page de la marque (`BrandHero`, texte secondaire),
donc dans l'aperçu de la marque **et** dans la page vue par un créateur (corps commun `BrandPageContent`, R4d) ; dans
l'aperçu vivant de l'étape 1 et dans les lignes de « Mon profil de marque » ; absente si vide (aucun texte d'attente
côté créateur). Nulle part ailleurs (carte de campagne, bloc marque de la fiche de campagne : inchangés).
(4) **Année** : clé additive `firstPublishedYear` (entier, année UTC de `first_published_at`, calculée en SQL ; jamais
le jour, le mois ni l'instant ; `null` si jamais publié) dans la vue publique, case « sur INFLUXX depuis » de « En bref »
(dernière, ordre de la maquette), absente si `null`. **« Depuis » = la première publication**, comme D102 pour le
créateur (F-R4d-2, recommandation acceptée) ; jamais la date d'inscription du compte. Affichée en chiffres bruts
(« 2025 », jamais « 2 025 »). `06` RG24 tient : une année n'est ni une note ni un compteur.
(5) **Jamais** : vers Brevo ni Apollo (`leads.read_brand_profile_attributes` inchangée, `06` RG79), dans un e-mail
(seul le **nom** du champ y figure), dans les journaux (D60). Export RGPD : l'accroche y figure ; effacement : vidée.
Anonymat : sans objet (la marque n'est pas anonyme) ; l'accroche ne peut porter de coordonnée (RG19, D46), d'où (2).
**EC-RUH-R4f-1** : le couple visuel de l'étape 1 de l'assistant (E10.1) gagne un champ absent de la maquette ; écart
attendu de D106, noté sans toucher tolérance ni masque, vu par le fondateur à F1.

**Avis de mécanique (grille `architecte`).** Une migration, `0349_profiles_brand_tagline_and_first_published_year.sql`.
Aucune route neuve, aucune adresse neuve, aucune dépendance, aucun token : deux clés additives (`tagline`,
`firstPublishedYear`) dans la vue publique, une clé de saisie et de lecture (`tagline`) dans le contrat du profil, un
code de champ modéré. Les quatre producteurs de la ligne publique changent ensemble (le schéma strict refuse la ligne
d'un producteur oublié : c'est le garde-fou voulu). Fonctions à remplacer (dernière version, signature et droits
identiques, `create or replace`) : `profiles.advertiser_review_token` (`0207`), `profiles.submit_own_advertiser_profile`
(`0207`), `profiles.submit_own_advertiser_revision` (`0209`), `profiles.guard_advertiser_member_write` (`0215`),
`profiles.publish_advertiser_review_entry` (`0215`), `privacy.export_document` et `privacy.execute_request` (`0340`),
`search.brand_public_row` (`0314`). Droits de colonne : `tagline` à chaque rôle qui a déjà `presentation` (membre
`influx_advertiser` en `update` ; `influx_privacy_definer`, `influx_moderation_definer`, `influx_identity_definer` si
une fonction remplacée qu'il possède la lit, `influx_campaign_feed_definer` en `select`) ; `first_published_at` en
`select` à `influx_campaign_feed_definer` ; **jamais** à `influx_leads_definer`. Aucun `BYPASSRLS`, RLS inchangée.

**Exceptions écrites** (fiche invariant 2), R4g seule : `supabase/migrations/0349_*` ; `packages/contracts/src/`
(`brand-profile.ts`, `campaign-creator-view.ts`, `backoffice-queues.ts`) ; `packages/domain` seulement si un type
exhaustif l'exige (aucune règle) ; `apps/api/src/domains/profiles/` (`repository.ts`, `brand-profile.ts`,
`brand-public-view.ts`, `revisions/repository.ts`), `apps/api/src/domains/backoffice/` (`queues/repository.ts`,
`queues/entry-alerts.ts`, `queues-routes.ts`, `creator-views/repository.ts`), `apps/api/src/locales/{fr,en}/`
(`email.json`, `data-export.json`) ; dans `apps/backoffice/src`, `components/queue-review-facts.ts` et
`messages/fr.ts` seuls ; `apps/web/src/components/member/ui/BrandHero.tsx`, `brand-hero-classes.ts` et sa planche
(`state-board/reading.board.tsx`), propriété ajoutée à C68 dans `22-refonte-ux-ui/02c-proprietes-et-etats.md`. Aucun
jumeau, aucun autre composant du backoffice, aucun token, aucune route.

### Prompt exact de R4g

Titre imposé : `feat(profiles): the brand's tagline, moderated, and its year on INFLUXX (RUH-R4g)`. Lis D106, cette
section, § Arbitrage R4d (corps commun, écarts 5 et 10), `06` RG9, RG15, RG16, RG19 et l'amendement R4f qui suit RG16 ;
de la fiche, les invariants 2, 5, 7, 12 à 16 ; le commit `aff426eb` (R4e). Règles de session : `supabase-schema` pour
la migration.

1. **Base, `supabase/migrations/0349_profiles_brand_tagline_and_first_published_year.sql`** (en-tête, retour arrière
   et commentaires comme `0348`) : colonne `tagline text` nullable sur `profiles.advertiser_profiles`, contraintes
   `advertiser_profiles_tagline_length` (`char_length(tagline) <= 120`), `_not_blank` (un caractère visible au moins,
   même forme que la présentation, `0202`), `_printable` (**aucun** caractère de contrôle, `\t`, `\n`, `\r` compris) ;
   `comment on column`. Ligne `('advertiser.tagline', 'advertiser', 'profiles.advertiser_profiles',
   'field.advertiser.tagline')` dans `profiles.moderated_fields` ; tout contrôle de la migration `0207` qui énumère les
   codes modérés, s'il est une contrainte, suit. Les huit fonctions que nomme l'avis ci-dessus, recopiées de leur
   **dernière** version (vérifie par `grep -l "function <nom>\b"`), `tagline` ajoutée **partout où `presentation`
   figure** (jeton, instantané de soumission, porte de révision et son `case` par champ, garde qui détecte le changement
   d'un champ modéré sur un profil publié, publication qui applique la révision, export, effacement à `null`), et dans
   `search.brand_public_row` les clés `tagline` et `first_published_year`
   (`extract(year from pg_catalog.timezone('UTC', p.first_published_at))::integer`, `null` si absente) ; commentaires
   des fonctions réécrits. Droits de colonne de l'avis. `leads.read_brand_profile_attributes` **intacte**.
2. **Contrat** : `brand-profile.ts` : `TAGLINE_MAX_LENGTH = 120` ; `taglineSchema` (forme de `firstNameSchema` : aucun
   `\p{Cc}`, borne en points de code, `too_long`, `control_character`) ; `tagline: taglineSchema.nullable().optional()`
   dans `updateBrandProfileBodySchema` ; `tagline: z.string().nullable()` dans `brandProfileResponseSchema` (après
   `companyName`) ; `"tagline"` dans `PENDING_CHANGE_FIELDS` et `"advertiser.tagline"` dans `MODERATED_FIELD_CODES`.
   **Ni** `BRAND_PROFILE_REQUIRED_FIELD_CODES` **ni** `COMPLETENESS_CRITERION_CODES`. `campaign-creator-view.ts` :
   `tagline: z.string().nullable()` (après `companyName`) et `firstPublishedYear: z.number().int().nullable()` (après
   `badge`) dans `campaignBrandViewSchema`, commentaires D106. `backoffice-queues.ts` : `tagline` dans le profil examiné,
   `"advertiser.tagline"` dans l'énumération des alertes RG19.
3. **API** : `publishedBrandPublicRowSchema` + `PublishedBrandPublicRow` gagnent `tagline` et `first_published_year`
   (`z.number().int().nullable()`) ; `brandPublicViewOf()` les mappe ; les **quatre producteurs** de la ligne (constat)
   les servent, l'aperçu de l'entrée substituant l'accroche proposée comme la présentation. `profiles/repository.ts` :
   lecture, écriture (`tagline = ${…}::text`) ; `brand-profile.ts` : réponse et corps ; `revisions/repository.ts` :
   `tagline: "advertiser.tagline"`. Backoffice : `entry-alerts.ts` (RG19 sur l'accroche examinée), `queues-routes.ts`
   (valeur examinée et proposée en texte), `queues/repository.ts` (liste : accroche examinée en `lateral`, comme la
   présentation). Locales de l'API, FR et EN : `email.json` : la phrase `edit` de la publication nomme l'accroche (FR
   « … le nom, le logo, l'accroche, la présentation, le site… », EN « … the name, logo, tagline, presentation,
   website… ») ; le motif `contact_in_public_field` : FR « Votre présentation ou votre accroche contient une adresse, un
   numéro ou un lien de contact. Les coordonnées ne sont visibles qu'une fois la mise en relation ouverte. », EN « Your
   presentation or tagline contains a contact address, number or link. Contact details only become visible once a
   connection is opened. » ; libellé du champ `field.advertiser.tagline` là où `field.advertiser.presentation` existe
   (« Accroche » / « Tagline ») ; `data-export.json` : « tagline » / « accroche » après « company name » / « nom
   commercial ». Une clé gelée parmi elles reste mot pour mot : `EC`.
4. **Backoffice**, seule exception : `queue-review-facts.ts` (fait « Accroche » juste avant la présentation, une
   ligne, `field: "advertiser.tagline"` ; révision sur une ligne, non `multiline`) ; `messages/fr.ts` : « Accroche » aux
   trois tables qui nomment `advertiser.presentation` / `presentation`.
5. **Web, assistant** (`components/brand-profile/`) : `brand-profile-view.ts` (clé de brouillon `tagline`, vide →
   `null`, erreurs du contrat), `brand-profile-steps.ts` (`tagline: 1`), `ProfileFields.tsx` (champ d'une ligne, comme
   le nom, **juste avant la présentation**, facultatif dit comme les autres champs facultatifs de l'étape, compteur
   `field.characters` sur 120, aide) ; `brand-recap.ts` (ligne avant la présentation) ; `brand-review-view.ts` (libellé
   du champ en attente) ; `BrandLivePreview.tsx` (sous la ligne du nom, texte secondaire, absente si vide). Clés
   (`brand-profile.json`, FR / EN) : `fields.tagline.label` « Accroche » / « Tagline » ; `fields.tagline.help` « Une
   phrase qui dit ce que fait votre marque, affichée sous son nom. Ni coordonnée, ni lien : tout passe par INFLUXX. » /
   « One sentence that says what your brand does, shown under its name. No contact details or links: everything goes
   through INFLUXX. ». Les messages d'erreur existants (trop long, caractère interdit, coordonnée RG19
   `errors.contactInPublicText`) servent tels quels.
6. **Web, page** : `member/ui/BrandHero.tsx` : propriété `tagline?: string`, un `<p>` après la ligne du badge et du
   secteur, classe `BRAND_HERO_TAGLINE_CLASSES` (jeton de texte secondaire, aucune valeur en dur) dans
   `brand-hero-classes.ts` ; C68 dans `02c` : `tagline?` ; planche `reading.board.tsx` : un état « avec accroche ».
   `campaign/brand-page-view.ts` : `tagline` (`null` → absente) et case `since` (valeur `String(year)`, libellé
   `brandPage.glance.since`), dernière des cases, absente si `null` ; la grille de R4e suit le nombre de cases.
   `BrandPageContent.tsx` passe l'accroche à `BrandHero`. Clé (`campaign.json`) : `brandPage.glance.since` « sur
   INFLUXX depuis » / « on INFLUXX since ». Reporte les clés neuves et modifiées dans `ruh/textes.md`.
7. **Tests base** (rouges d'abord ; toute la suite base, migration) : `profiles-brand.test.ts` (accroche écrite et lue,
   121 caractères, vide, blanc seul, saut de ligne, tabulation : refusés par contrainte ; aucun point de complétude) ;
   `profiles-brand-review.test.ts` ou `profiles-brand-decision.test.ts` (profil publié : l'accroche changée ouvre une
   révision `advertiser.tagline`, la valeur publique reste la validée ; publier l'applique ; refuser la garde ; le jeton
   change quand l'accroche change) ; `rud-brand-page-door.test.ts` (clés `tagline`, `first_published_year` ;
   `first_published_year` = année UTC, `null` sans première publication) ; `t8-privacy-execution.test.ts` ou
   `tm1-privacy-execution.test.ts` (exportée, vidée à l'effacement) ; droit : `influx_leads_definer` n'a aucun `select`
   sur `tagline`. Assertions de clés exactes remplacées (`rud-brand-page-route.test.ts`,
   `campaigns-creator-view-route.test.ts`…), listées au corps du commit.
8. **Tests unitaires** : `brand-public-view` (mapping), `entry-alerts` (RG19 sur l'accroche), `brand-decision-email`
   si le libellé y passe ; backoffice `queue-review-view.test.ts` (fait « Accroche ») ; web `brand-profile-view.test.ts`,
   `brand-profile-form.test.ts`, `brand-recap.test.ts`, `brand-review-view.test.ts`, `brand-page-view.test.ts`
   (accroche absente si `null`, case `since` « 2025 » en FR et en EN sans séparateur, absente si `null`, ordre des
   cases). Planchers relevés.
9. **e2e** : `brand-profile.spec.ts` (étape 1 : saisir l'accroche, sauvegarde, l'aperçu la montre sous le `h1`,
   l'année quand le profil semé est publié) ; `creator-campaigns.spec.ts` (page de la marque : accroche sous le nom,
   case « sur INFLUXX depuis ») ; `charter-headings`, `charter-rendering`, `keo-tokens`, `frozen-keys`, `state-board` ;
   `E2E_VISUAL=app` des couples `E05b.1:createur` et de l'étape 1 d'E10.1 (EC-RUH-R4f-1) ; axe 0 en FR à 1 440 et en
   EN à 375, aucun défilement horizontal. `pnpm check:fast`.
10. **Contrôles** : communs ci-dessus ; aucun montant ; diff vide hors des exceptions écrites ; `run.md` R4g `fait`,
    note : 0349, accroche modérée (RG9, RG19), année UTC de la 1re publication, ni lead ni e-mail. Corps du commit :
    D106 amende D96 (« aucun champ ») ; I-4 à attester (migration, privacy).
