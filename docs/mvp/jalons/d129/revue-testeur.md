# Revue testeur de D129 (recette interface du 2026-12-23)

Revue groupée (CLAUDE.md §7 règle 5), non bloquante sur `main`, exigée avant `production`. Périmètre : commits
`b213319b` (logos des réseaux, voile des pastilles), `80a1f274` + `c4a65b07` (migration 0425), `825bd8d9`
(contrat + API), `c1bf99c1` (écran web), `d6656e56` (correctif e2e), `05a1d9cc` (déclaration du shard).
Méthode : skill `test-strategy`. Revue du 2026-12-23 au 2026-12-24, arbre local à `b0e16011`.

## Fonctionnalité testée

D129 : (1) logos des réseaux à côté de « Profil {alias} » (fiche anonyme E02b, aperçu créateur E15, carte C31) ;
(2) pastilles de réseau sur photo plus transparentes (C31, C48) ; (3) recherche de campagnes du créateur (E08.1) au
style de la recherche de profils : pilules, boîte « Filtres », bandeau compteur/tri, pagination « Page n sur N »,
filtrage par l'API seule (`POST /v1/open-campaigns/search`, porte SQL 0425), journal `search.search_queries`.

## Verdict

**Prêt à livrer : NON, un point bloquant (CI rouge), le reste est « avant production » ou « plus tard ».**
Le cœur (porte SQL, contrat, écran) est solidement couvert et vert en local. Le blocage est une dette de tests
d'inventaire de routes, déjà corrigée en tête de `origin/main` mais dont la CI n'est pas encore verte.

## Résultats des exécutions

| Commande | Résultat |
|---|---|
| `pnpm check:fast` (arbre `b0e16011`) | **vert**, exit 0, 273 s : web 1 808 tests (72 fichiers), backoffice 761, api unit 2 433, contracts 214, test-kit 330, domain 217 |
| `test:db` `campaign-feed-route` + `campaigns-creator-feed-filters` | **vert**, 38 / 38, 53 s |
| `test:db` `creator-search-route` (arbre local, correctif non commité) | **vert** (1 fichier passé) |
| `test:db` `t1-anonymisation`, cas T1.2 et T1.6 (arbre local, correctif) | **vert** |
| Playwright `creator-campaigns`, `brand-creator-search`, `brand-creator-shortlists`, `creator-preview` (26 tests, 2 workers) | 25 verts, **1 rouge** : `brand-creator-search.spec.ts:674` (RUH-R3e), axe `document-title` sur « page 5, en, 1440 ». **Relancé deux fois seul : vert deux fois.** Instable sous charge, antérieur à D129 (spec et écran non touchés) : voir F8 |
| `E2E_VISUAL=app` (couple `E08.1:fil`) | **non lancé** : `cleanRecette()` retire les comptes internes (`retireInternals`), ce qui heurte la consigne de ne pas toucher aux admins pendant L4D. Conclusion par lecture : F6 |
| CI GitHub `b0e16011` (HEAD local) | **rouge** : Database tests 1/2 et 2/2 ; `Migrate staging` et `Migrate production` **sautés** |
| CI GitHub `750c67e3` (correctif, en tête de `origin/main`) | en cours au moment de la rédaction |

Un essai de lancement de `creator-search-route` et `t1-anonymisation` dans une même invocation a donné des 404 et
des échecs en cascade : les deux fichiers partagent l'interrupteur de recherche et ne doivent pas tourner ensemble
(la CI les répartit dans deux shards). Aucun défaut du produit : à ne pas refaire. Un passage du fichier
`t1-anonymisation` entier a donné 5 échecs (`shortlistOf`, `openedBy`) que les passages ciblés n'ont pas reproduits
alors qu'une autre session utilise la même base ; **non concluant, à confirmer par la CI** (le fichier est en shard 2).
Dans les passages ciblés, `introduction-queue-route` (L4C, hors D129) a échoué une fois (`claim_not_held`) :
à signaler à la session L4D, non lié.

## Risques identifiés (par gravité)

### BLOQUANT

**F1. La CI de `main` est rouge sur trois cas qui ignoraient la nouvelle route.**
Run `51457403274` sur `b0e16011` (et `16d2111e` avant lui) :
- `creator-search-route.test.ts` TM12.3 : la liste exacte des routes de recherche attendait 8 entrées, la route en
  ajoute une (`POST /v1/open-campaigns/search`) ;
- `t1-anonymisation.test.ts` T1.2 (inventaire des routes L3D balayées) et T1.6 (balayage créateur : trois réponses
  `POST … /search (200)` de plus).
Conséquence : `Migrate staging` est sauté, donc **la migration 0425 n'est pas sur `staging`** (un run rouge saute les
déploiements, un rejeu ne les rattrape pas). Le correctif existe (`750c67e3`, +8 lignes, poussé en tête de
`origin/main` ; le même diff est encore en modification non commitée dans l'arbre local, qui reste à `b0e16011`, un
`git pull` demandera de le rendre). Je l'ai vérifié en local sur T1.2, T1.6 et TM12.3. **À faire : attendre le vert
du run `51461092525`, puis vérifier que `staging` sert bien la migration 0425.** Leçon : l'ajout d'une route a un
filet (inventaires TM12.3, T1.2, `public-rate`, `tm11`) ; le développeur avait ajusté `public-rate` et `tm11` mais pas
les deux autres. À ajouter au rituel de fin de lot : `grep` du chemin de la nouvelle route dans `apps/api/db-tests`.

### AVANT PRODUCTION

**F2. Test instable `t1-anonymisation` AC-4 / AC-5 (doute d).** Cause confirmée : la dernière assertion du cas
cherche la chaîne `88` dans le corps brut (`expect(after.answer.body).not.toMatch(/(?<!\d)88(?!\d)/)`, ligne ~4272
avant décalage). Le corps contient des identifiants de visuels (UUID hexadécimaux) : `…a88b…` passe la garde
« pas de chiffre autour » et fait échouer le test. Probabilité par exécution de l'ordre de 5 % (31 positions × 1/256 ×
voisins non numériques, pour 3 à 5 UUID). Correctif précis, sans changer ce que le test protège (la part exacte
« 88 » du créateur ne doit pas sortir) : remplacer la ligne par une lecture des **feuilles** de la réponse, comme le
fait déjà `lineSharesIn` juste au-dessus dans le même fichier :
```ts
const leaves = leavesOf(after.creator);
expect(leaves).not.toContain(88); // un nombre, jamais une chaîne qui contient 88
expect(
  leaves.filter(
    (leaf) =>
      typeof leaf === "string" &&
      /(?<!\d)88(?:[.,]\d+)?\s?(?:%|percent|pour)/i.test(leaf),
  ),
).toEqual([]); // « 88 % » écrit en texte
```
(`leavesOf` existe, ligne ~2245, et `after.creator` est la partie déjà analysée par `openedBy`.) L'affirmation
structurelle `expect(twitch?.audience).toEqual({ mainCountry: "PM", mainShareBand: "ge_80", genderBand: null,
bands: [] })` juste avant garantit déjà l'absence de part exacte ; la recherche textuelle n'était qu'un filet
redondant. Un test instable étant traité comme cassé, ce correctif précède la production ; non bloquant sur `main`.
Sur le même mode, balayer `apps/api/db-tests` pour d'autres `not.toMatch(/…\d…/)` sur un corps brut : le `grep` n'en
trouve pas d'autre de cette forme.

**F3. Contraste non textuel des pastilles de réseau à 45 % non gardé.** D129 (2) passe les pastilles de
`--effect-photo-scrim-strong` (82 %) à `--effect-photo-scrim-soft` (45 %). Le garde `PHOTO_SCRIM_PAIRS`
(`packages/test-kit/src/charter-data.ts`) ne couvre que les voiles de 82 % et 75 % avec du **texte** ; le voile de 45 %
est déclaré « sans texte, décor ». Or le glyphe de la pastille **porte une information** (le réseau) : WCAG 1.4.11
exige 3:1. Estimation (jetons des maquettes : fond `#0a0b0a` à 45 % sur photo blanche, glyphe `#f4f6f5`) : **≈ 2,9:1
avant l'ombre du glyphe**, donc juste sous le seuil sur une photo toute blanche, rattrapé en partie par
`--effect-photo-shadow` que le test n'évalue pas. Le nom du réseau est lu aux lecteurs d'écran et répété en
décoration à côté de l'alias, donc l'information n'est pas perdue ; le risque est visuel sur les photos très claires.
Action : ajouter une paire `--color-text-primary` / voile de 45 % sur `PHOTO_WORST` au seuil `NON_TEXT_MIN`, ou faire
accepter explicitement l'écart par `expert-ux` avec l'ombre comme compensation. Mes chiffres sont une estimation, à
recalculer avec les jetons réellement servis.

**F4. Parcours filtré jamais exercé de bout en bout sur la vraie pile.** Les deux parcours e2e de D129 qui filtrent
(`creator-campaigns.spec.ts:341` et `:447`) **simulent** `POST /api/v1/open-campaigns/search` (`page.route`). Seul le
premier test (`L3D-E1`, ligne 155) traverse le vrai relais, avec des filtres vides. Le corps filtré est couvert côté
API en `inject` (`campaign-feed-route.test.ts`, `campaigns-creator-feed-filters.test.ts`) et côté contrat, mais
**aucun test ne prouve que ce que l'écran envoie réellement (relais Next, JSON, `Content-Type`, schéma strict) est
accepté par l'API avec un filtre non vide, ni que les résultats changent**. Un seul cas réel suffit : sur le jeu de
`seedFeed`, activer « Produit envoyé » ou une thématique et vérifier le compteur. Risque : un écart relais / contrat
invisible aux deux moitiés.

**F5. Aperçu créateur (E15) : logos non vérifiés.** D129 (1) cite trois lieux ; l'e2e assert la fiche anonyme et la
carte (`brand-creator-shortlists.spec.ts`), le test unitaire assert le composant, mais `creator-preview.spec.ts`
(passé vert) **n'assert rien sur les logos**. `ProfileName` est partagé, donc le risque est faible ; une assertion
d'une ligne (`getByRole("list", { name: copy.profile.networks })`) l'enfermerait.

**F6. Couple visuel `E08.1:fil` à mettre à jour (doute e) : oui.** Outil local seulement (`E2E_VISUAL=app`, hors CI),
mais son verdict est strict : une différence nouvelle échoue, et une différence déclarée qui n'apparaît plus échoue
aussi. `app-deviations-ruk.ts` (≈ ligne 6877) liste ligne à ligne des différences N1/N2 d'avant D129. Depuis D129 :
le compteur et le tri sont **sous** les filtres (la maquette `proto-campagnes-createur.html` les met dans `.tools`,
avant les pilules), l'écran ajoute le bouton « Filtres », un pied « Page n sur N », et la pilule s'appelle « Mes
thématiques » (la maquette écrit « Ma thématique », le fondateur a écrit « Mes thématiques »). Le couple
(`couples.ts`, `E08.1:fil`) garde `parts: []`, `structure: .m-page`, et les lignes S02 et S03 : il détectera
au moins des lignes N1 d'arbre d'accessibilité et un décalage de position N2 sur S02/S03. Les routes simulées du
couple ont bien été adaptées (`/search`, `pageCount`) ; **les écarts ne l'ont pas été**. À faire : relancer le couple
quand l'environnement le permet (hors période d'admins L4D), puis inscrire les écarts sous la bannière
« D129, fondateur » (consentement donné par la décision, règle F1 de R05 §3) plutôt que de les corriger vers la
maquette. Le couple `E08.1:vide` est probablement inchangé (la barre se masque, comme la maquette).
*Traité (2026-12-24, commit `test(web): declare the D129 differences of the creator campaign feed couples`) : `E08.1:fil` et `E08.1:vide` relancés et verts ; écarts inscrits sous « D129, fondateur » (`creatorFeedD129`, `app-deviations-ruk.ts`), lignes disparues retirées (RUK) ou remplacées (RUG accordées) ; `E08.1:vide` change aussi (région « Campagnes »).*

**F7. RG30 et CA11 écrits autrement que livrés : à trancher par `product-owner`.** *Traité (2026-12-24) : RG30 amendée, CA11 et CA14 réécrits dans `11` ; (c) reste ouvert pour le fondateur.*
- RG30 : « propose de retirer **le plus restrictif** ». L'écran propose « retirer tous les filtres » et nomme le
  **nombre** de critères (« 3 filtres »), les puces restant visibles ; il n'y a pas de notion de « plus restrictif »
  (la base ne calcule pas de décompte par critère). Test e2e : le compteur et le bouton, pas un critère désigné.
  Écart acceptable mais **non documenté** : le noter dans `11` (ou amender RG30).
- CA11 : « des filtres pré-remplis depuis le profil… visibles, nommés, retirables ». D129 les désactive à l'arrivée ;
  CA11 n'a plus d'objet tel quel. Le comportement réel (pilule « Mes thématiques » : nomme les valeurs une fois active,
  se retire en un appui) **est** testé en e2e, mais CA11 doit être réécrit pour que la traçabilité critère → test
  reste vraie.
- CA12 et CA13 restent suspendus avec C5 (D78) : rien à tester, confirmé.

**F8. `brand-creator-search.spec.ts:674` instable sous charge** (axe `document-title` : `<title>` absent un instant
après le clic sur la page 5). Reproduit une fois sur trois, uniquement avec deux workers et la pile chargée ; spec et
écran non modifiés par D129. À traiter comme un test cassé (déterminisme) : attendre le titre (`await expect(page).toHaveTitle(...)`)
avant l'analyse axe dans `expectNoAxeViolation` ou dans ce test. Non lié à D129 mais c'est le même écran que la
pagination qu'il copie.

### PLUS TARD

**F9. Aucun test de la limite de 2 000 octets de la porte** (doute b, voir plus bas : pas un défaut). La liste de refus
(`campaigns-creator-feed-filters.test.ts:620`) couvre clé inconnue, code inconnu, liste vide, doublon, 21 codes,
non-chaîne, non-booléen, non-objet, mais **pas** « filtre de plus de 2 000 octets ». À ajouter : un cas « pire cas
légitime accepté » (toutes les listes au plafond avec les codes les plus longs du référentiel, aujourd'hui 999
octets) qui protège une croissance du référentiel, et un cas « 5 × 20 codes de 64 caractères refusé (`filters`) ».

**F10. Corps de réponse de la route sans balayage de clés interdites.** D78 / D48 : le corps **de la requête** est
verrouillé (`openCampaignFiltersSchema` strict + test de contrat « ni montant, ni tranche, ni devise, ni taille »),
et la porte est balayée (« serves no amount… in a filtered answer »). Mais `campaign-feed-route.test.ts` ne compare
pas les clés d'une carte renvoyée par `POST /search` à celles du `GET` (le test CA3 existant ne regarde que le
`GET`). Le risque réel est quasi nul (même constructeur `cardOf`, schéma de réponse strict qui ferait lever toute
clé en trop, et la route est balayée par T1.6 et `tm11`), mais l'assertion explicite manque ; elle coûte trois
lignes. Côté écran, l'e2e balaie « € / EUR / commission / % » dans `main` après les gestes : couvert.

**F11. Le débit compte désormais chaque geste.** Chaque pilule, puce, tri ou page est une lecture du seau du
compte (30 / minute, 600 / jour, `operational_settings`) ; avant D129 seules les pages l'étaient. Un créateur qui
explore peut atteindre 30 gestes en une minute (peu probable). L'écran gère le 429 (message, délai, bouton), testé au
chargement mais **pas après un geste** (contrairement à la recherche de la marque, `RUH-02`, qui restaure l'état
précédent). Ici le critère s'affiche avec un écran d'erreur et un bouton « retirer les filtres ». Acceptable, à
documenter.

**F12. Pilule « Mes réseaux » activée non testée en e2e** (le test ne couvre que son absence sans ligne de réseau et
« Mes thématiques » activée). Couverture unitaire correcte (`feedOwnValuesOf`, `toggledOwn`, `ownPillOn`) ; seule la
mise en page du libellé nommant les valeurs n'est pas vue.

**F13. Pas de test d'effacement du compte avec une ligne `creator_campaign_feed`.** L'effacement supprime toutes les
lignes de `search.search_queries` du compte (`delete … where account_id`, 0318/0325), et l'export les restitue
(testé, `campaign_searches`). Le risque est faible, mais le cas « créateur avec ligne de fil, effacé » n'est pas dans
`t8-privacy-execution`. À ajouter au Lot 6 avec `expert-conformite-rgpd` (les filtres journalisés sont des centres
d'intérêt du créateur).

**F14. Migration 0425 modifiée entre deux commits** (`80a1f274` puis `c4a65b07`). Sans conséquence ici : aucun run
vert n'a migré `staging` entre les deux (le premier run, `16d2111e`, est rouge ; `Migrate staging` sauté), donc aucune
somme de contrôle divergente. À garder en tête : une fois 0425 appliquée sur `staging`, plus aucune retouche, seulement
une 0426.

## Plan de test par niveau (état constaté)

| Niveau | Couvert | Trou |
|---|---|---|
| Unitaire | contrat (`open-campaigns.test.ts` : corps strict, 1 à 20 codes distincts, pas de montant/taille, `pageCount` ≥ 1) ; vue (`open-campaigns-view.test.ts` : adresse lue et écrite, puces, pilules propres, réducteur, réponse tardive ignorée, RG30) ; cartes (`member-cards.test.ts` : logos nommés/décoratifs, ordre « principal d'abord », voile doux, ombre du glyphe) | F3 (contraste du voile) |
| Intégration (base + API) | porte 0425 : 16 cas (filtres C1-C4, C6, C7, `productSent`, instantané jugé, refus 22023, comptage et tri stables, `pageCount` borné, `page_cap`, journal une ligne par page avec `view_mode` propre, `rate_limited` sans ligne de recherche, CHECK de la vue, export, rôles marque/agent/admin refusés 42501, absence de montant, droits du propriétaire) ; route : filtres joints par ET, `pageCount` sur les deux routes, 400 par critère, 400 hors contrat avant toute porte, T14.3 (marque = 404), 401 sans session, débit déclaré (`member-rate`, `public-rate`), `tm11` | F1 (inventaires), F9 (2 000 octets), F10 (clés d'une carte de `POST`), F13 |
| E2E | fil réel sur 375 px FR / 1 440 px EN ; refus 429 / 500 relancés ; « Page n sur N » ; plafond dit ; fil vide ; pilules éteintes à l'arrivée ; « Mes thématiques » nomme ses valeurs ; « Produit envoyé » ; vide filtré (RG30) ; puce retirée ; adresse conservée au rechargement ; aucun montant à l'écran ; logos fiche et carte | F4 (filtre réel), F5 (E15), F12 |

## Réponses aux doutes des développeurs

**a. `guards.test.ts`, cas « sees a key that nothing reads » passé à 20 s : acceptable maintenant, à alléger ensuite.**
Mesuré : seul, le cas coûte ≈ 1,25 s ; dans `check:fast`, le fichier entier (91 tests) dure 17 s sous la charge
parallèle des autres paquets. Le dépassement de 5 s est donc de la contention, pas un test lent par nature, et 20 s
laisse un facteur 15 sur le cas seul. Le vrai défaut de conception est que ce **cas négatif d'un détecteur**
(« voit-il une clé que personne ne lit ? ») balaie tout le code du dépôt trois fois : il teste le détecteur, pas le
dépôt. Meilleure forme, sans toucher au détecteur : lui passer une petite fixture de sources et de locale (quelques
lignes) plutôt que `sources` et `localeOf("fr")` du dépôt ; le cas tombe à quelques millisecondes et ne dépend plus de
la taille des locales. Le test positif (« toutes les clés ont un lecteur ») garde, lui, le balayage réel. Demande
adressée à `dev-react-node`, priorité basse, à ne pas faire avant production. Le reformatage du bloc (indentation) est
sans effet sur le comportement.

**b. Limite de 2 000 octets de `p_filters` contre 5 listes de 20 codes : pas de bug, marge d'un facteur 2.**
Mesure faite sur la base locale avec `pg_column_size` du `jsonb` (la valeur que la porte compare), listes remplies au
plafond de 20 avec les codes les plus longs de `reference.*` (migrations 0003, 0201 ; pas de dossier
`supabase/seed`) :

| Liste | Codes existants | Retenus au plafond | Plus long code |
|---|---|---|---|
| thématiques | 17 | 17 (tous) | `business_finance` (16) |
| réseaux | 10 | 10 (tous) | `pinterest` (9) |
| formats | 24 | 20 | `youtube_integration` (19) |
| pays | 249 | 20 | 2 caractères |
| natures | 4 | 4 | `cash_and_gift` (13) |

Filtre `jsonb` complet (les cinq listes au maximum + `canApply` + `productSent`) : **999 octets**. Une liste seule :
224 (thématiques), 388 (formats). L'écran ne propose que des codes du référentiel (cases à cocher, sélecteur de
pays) plafonnés à 20 par liste (`withFeedList`, et `listOfParam` pour l'adresse), donc le pire cas **légitime** est
≈ 1 000 octets pour une limite de 2 000. **L'écart contrat / porte** reste : le contrat accepte 5 × 20 codes de 64
caractères (≈ 6,5 Ko), la porte les refuse en 400 `filters`. Cela ne se produit qu'avec une requête fabriquée à la
main, jamais depuis l'écran, et le refus est propre. Deux réserves : (1) aucun test n'enferme la limite ni le pire
cas légitime (F9) ; (2) le jour où un code de référentiel dépasse ≈ 40 caractères ou que le plafond de 20 monte, la
marge fond : un test « pire cas légitime accepté » le verra avant la production.

**c. Les pilules « Mes … » lisent le profil brouillon (`GET /v1/me/creator-profile`), pas le publié : à signaler à
`product-owner`, pas de verdict de blocage.** Risques : (1) un créateur voit et applique ses thématiques et réseaux
**non encore publiés** (non visibles des marques) : sans fuite de donnée (ce sont les siennes), mais l'intention
« mes thématiques » n'est plus celle du profil que la marque voit ; (2) un profil vide ou illisible fait disparaître
les pilules sans le dire (l'écran ne dessine pas une pilule sans valeur, le test e2e le prouve pour les réseaux) ;
(3) une lecture de plus au montage (`profil` + `réseaux`) qui compte pour les autres routes membres ; (4) un code
retiré d'un référentiel mais encore dans le brouillon donnerait un 400 `filters` à l'appui de la pilule (le bouton
« retirer les filtres » existe pour ce cas). À acter : brouillon (la source la plus à jour pour le créateur) ou
publié, et le dire dans `11` RG31.

**d. Voir F2** (correctif précis, probabilité ≈ 5 % par exécution).

**e. Voir F6** : oui, le couple doit être mis à jour (écarts à déclarer sous D129), ce que je n'ai pas pu confirmer
par exécution.

## Ce qui n'est pas couvert, et pourquoi

- **Vraie pile avec filtre non vide** (F4) : non couvert par un e2e ; couvert en `inject` seulement.
- **Rendu réel du voile de 45 % sur photo** : aucun test d'image ; les tests assertent les classes. À vérifier à l'œil
  par `expert-ux` sur une photo très claire.
- **Couple visuel `E08.1:fil`** : non exécuté (consigne L4D), prédiction par lecture seulement.
- **Concurrence** : deux gestes rapides sur l'écran sont couverts par le réducteur (réponse tardive ignorée,
  testé) ; pas de test de deux lectures simultanées du même compte côté base (le verrou consultatif par compte de
  `campaign_read_retry_after` est repris de 0314, déjà testé).
- **Débit après geste** (F11), **effacement** (F13), **pilule « Mes réseaux » active** (F12).
- Aucun montant, taux ni net créateur n'est introduit : D48 et D78 restent respectés, aucun calcul de commission
  n'est touché, donc aucun test financier requis.

## Points à la charge d'autres agents

- `dev-react-node` : F1 (attendre le vert), F2, F4, F5, F8, F9, F10, allègement du garde (a).
- `integrateur` : suivre le run `51461092525`, rejouer la migration `staging` si elle a été sautée.
- `expert-ux` : F3, F6 (déclaration des écarts D129 dans `app-deviations-ruk.ts`).
- `product-owner` : F7 (RG30, CA11), (c) brouillon ou publié.
- `expert-conformite-rgpd` : F13 au Lot 6.
- `expert-cybersecurite` : aucun point ouvert de ma revue ; la porte est `SECURITY DEFINER`, `search_path` vide, droits
  de propriétaire enrichis et enregistrés dans `expected-rights` (colonnes `code` des quatre listes, insertion dans
  `search_queries`), ancienne signature supprimée ; une revue groupée de sécurité reste due avant `production`.
