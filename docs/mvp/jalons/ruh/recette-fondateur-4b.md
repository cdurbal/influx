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

## Arbitrage R4f

Réservé à la ligne R4f (`product-owner`, avec avis de l'`architecte` dans le même rapport si une migration est requise) : le champ « accroche » du profil de marque (longueur, FR/EN ou une seule langue, étape de l'assistant de profil, affichage dans l'aperçu et dans la page vue par le créateur, anonymat, e-mails et leads, amendement explicite de D96 « aucun champ »), la clé additive de l'année d'inscription à la lecture du profil (sur le modèle de D105), les exceptions écrites de fichiers, et le prompt exact de R4g avec ses tests (base, contrat, API, assistant, aperçu, page créateur, e2e, axe, textes FR/EN).
