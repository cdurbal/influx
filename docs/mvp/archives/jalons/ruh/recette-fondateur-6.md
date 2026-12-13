# RUH, recette du fondateur, retour 6 : « Mes réseaux » et audiences en pages (2026-12-13)

Verbatim : « sur le profil créateur sur la page "Mes vérifications" (https://web-staging-6c2e.up.railway.app/fr/compte/verifications),
je veux la renommer "Mes réseaux" et pouvoir éditer et ajouter des réseaux et audiences qui renvoient vers les pages
respectivement https://web-staging-6c2e.up.railway.app/fr/compte/profil?step=3&network=xxxx et
https://web-staging-6c2e.up.railway.app/fr/compte/profil?step=4. Et faire le step 4
(https://web-staging-6c2e.up.railway.app/fr/compte/profil?step=4) sur le même principe que le step 3 (édition de chaque
réseau sur une page à part). Fais appel à l'expert UX pour ces modifications. »

Périmètre : espace **créateur** seul (les vérifications de la marque ne changent pas).

## Lignes

- **R6a, arbitrage (`expert-ux`).** Concevoir par écrit, § « Conception » ci-dessous, puis les prompts exacts des lignes
  de correction. Aucun code.

## Conception (expert-ux, fait foi pour l'écran)

**Tâche.** Le créateur, souvent au téléphone, veut voir chaque compte d'un coup d'œil, corriger un pseudo, des chiffres
ou une audience, en ajouter un et le faire vérifier. Aujourd'hui, les badges sont sur une page, la saisie sur une autre,
et l'étape 4 cache les audiences derrière un choix segmenté. **Principe :** « Mes réseaux » dit l'état et mène à la page
exacte de saisie ; l'étape 4 prend la forme de l'étape 3 (D100). **Benchmark :** les espaces créateurs comparables
montrent une ligne par compte, avec l'état et l'action. INFLUXX fait mieux : l'état est écrit en mots, la date et le
constat sont en infobulle, et « Modifier » ouvre la page du compte, pas un formulaire global.

### a. La page « Mes réseaux »

**Adresse gardée :** `/fr/compte/verifications`, `/en/account/verifications`. Restent inchangés : la clé interne
`accountVerifications`, `route-models`, `PARENT_PAGES` et les ancres `#reseau-<code>`. Aucune route ni redirection à
créer, aucun lien d'e-mail à migrer (F-R6a-1).

**Navigation et titres.** Colonne : « Compte » › « Mes réseaux », deuxième après « Mon profil » ; propriété, audience
et contestation y restent rattachées. Barre du bas inchangée (« Compte »). Page-menu `/fr/compte` : ligne « Mes
réseaux », sous-titre neuf. `h1` « Mes réseaux », un `h2` « {réseau} {pseudo} » par compte, onglet `meta.hub`. Marque :
404, inchangé.

```
1 440 px ; à 375 px, mêmes blocs empilés (libellé, badges, actions)
Mes réseaux                                                   h1
Modifiez vos comptes et leur audience, faites-les vérifier.
[! 2 vérifications demandent votre attention · liens]
[ig] Instagram  @lea.cuisine  · ★ Compte principal            h2
Compte    (Complet) (Compte vérifié i)                    Modifier
Audience  (Complet) (À rafraîchir i)                      Modifier
          [Rafraîchir mon audience]
[tt] TikTok  @lea.cuisine                                     h2
Compte    (À compléter) (Refusée i)  motif, suite, geste  Modifier
Audience  (Non renseignée i) (Non vérifiée i)             Modifier
[+ Ajouter un réseau]
Ce qu'une marque lit à côté d'un badge : « … »
```

**Mise en page des rangs.** À partir du point de rupture `sm`, trois colonnes : libellé
(`--size-property-label-reading-compact`), valeur, action. « Modifier » est un lien texte de 44 px. Le geste de
vérification garde son bouton actuel, en variante principale sur le compte principal.

**Sections.** Une section par ligne de réseau, dans l'ordre de l'API.

| Rang | Badges, dans l'ordre | Actions |
|---|---|---|
| Compte | 1. État de la ligne : « Complet », « À compléter » ou « À actualiser » (chiffres de plus de 90 jours). 2. « En relecture » si une révision `network_*` porte sur la ligne. 3. Vérification de la propriété | « Modifier » → `?step=3&network=<code>&from=networks`, puis le geste actuel |
| Audience | 1. « Complet » ; « À compléter » (compte principal sans pays principal ou sans part) ; « Non renseignée » (autre compte vide). 2. Vérification de l'audience | « Modifier » → `?step=4&network=<code>&from=networks`, puis le geste actuel |

- Refus, retrait, contestation et échec d'un geste restent visibles sous leur rang, comme aujourd'hui.
- Second compte d'un même réseau (`youtube-2`) : sa propre section et ses deux rangs, sans vérification. C'est le
  compte hôte qui porte la vérification du réseau (`hostLineIdsOf`).
- « Ajouter un réseau » (bouton-lien secondaire) mène à `?step=3&from=networks` : focus sur le champ d'ajout. Une fois le
  réseau ajouté, sa page s'ouvre (RG131).

**Badges courts (`InfoTip`, comme R1 et R4d).** Icône et mots, détail en infobulle, phrases gelées mot pour mot ; les
infobulles sont données avec chaque clé ci-dessous. Vérifié : `appeal.badgeName.*`, infobulle `verif.badge.*.label`
(daté), `*.help`, puis `verif.expiry.reminder` si renouvelable.

**États.**

| État | Rendu |
|---|---|
| Chargement | `Skeleton` en rangs × 3, `ownership.loading` |
| Échec | La page lit trois sources : réseaux, vérification et profil (`GET /v1/me/creator-profile`, route existante). Si l'une échoue : `ownership.unavailable` et « Réessayer », qui relit les trois |
| Hors ligne | `account:offline`, inchangé |
| Vide | `EmptyState` `hub.empty.title` et `hub.empty.text`, action `hub.add`, absente si le profil est gelé |
| Profil gelé (`pending_review`, `suspended`) | `Notice` info `hub.frozen`. Ni « Modifier » ni « Ajouter ». La vérification suit les règles actuelles |
| En examen, en relecture, refusé, vérifié | Badges courts (tons info, info, erreur, vérifié) ; un refus garde visibles motif, précision, suite, geste, contestation |
| Retour depuis le profil | `…/verifications#reseau-<code>` : focus sur le `h2` une fois la page prête, sans glissé si le mouvement est réduit |

**Ce que devient le contenu de « Mes vérifications ».** Rien ne disparaît sans être dit.

| Élément actuel | Ce qu'il devient |
|---|---|
| Titre, sous-entrée, page-menu, « Revenir à mes vérifications », lien de l'envoi groupé | Renommés « Mes réseaux » |
| Chapô « Un badge dit ce qu'un agent… » | Remplacé par un chapô d'action. Ce qu'affirme un badge reste dans `*.help`, en infobulle, et dans la citation du bas |
| Bandeau « N vérifications… » ; refus ; retrait ; contestation ; citation de la marque | Inchangés |
| Une section par réseau hôte | Une section par ligne. L'hôte garde tout son contenu de vérification |
| Rang « Propriété » | Devient « Compte », avec l'état de la donnée et « Modifier » |
| `BadgeLine` (libellé long et aide visibles), rappel d'échéance | Badge court, les mêmes phrases en infobulle |
| Phrases « Pas encore vérifié… », « L'audience se vérifie… », « Renseignez d'abord… » | Badge « Non vérifié(e) », la phrase en infobulle |
| Lien « Renseigner le pseudo et le lien » | Remplacé par « Modifier » (page du compte) |
| Vide « Aucun réseau à vérifier » et « Compléter mon profil » | Nouveaux textes et `hub.add` |

**Clés modifiées (FR · EN).**
- `verification:meta.hub`, `hub.title` : « Mes réseaux » · « My networks ».
- `hub.lead` : « Modifiez vos comptes et leur audience, faites-les vérifier. » · « Edit your accounts and their audience,
  and get them verified. »
- `hub.return` : « Revenir à mes réseaux » · « Back to my networks ».
- `hub.empty.title` : « Aucun réseau pour l'instant » · « No network yet ».
- `hub.empty.text` : « Ajoutez votre compte principal : c'est là que vos abonnés sont comptés. » · « Add your main
  account: that is where your followers are counted. »
- `account:nav.accountVerifications` : « Mes réseaux » · « My networks ».
- `account:hub.items.accountVerifications` : « Vos comptes, leur audience et leurs vérifications » · « Your accounts,
  their audience and their verifications ».
- `creatorProfile:publish.sentAll.text` : « Mes vérifications » devient « Mes réseaux » · “My networks”.

**Clés neuves, espace `verification` (FR · EN).**
- `hub.add` : « Ajouter un réseau » · « Add a network ».
- `hub.row.account` : « Compte » · « Account ».
- `hub.edit` : « Modifier » · « Edit ».
- `hub.editAccount` : « Modifier le compte {network} » · « Edit the {network} account ».
- `hub.editAudience` : « Modifier l'audience {network} » · « Edit the {network} audience ».
- `hub.frozen` : « {status, select, suspended {Profil suspendu : vos réseaux ne se modifient pas.} other {Profil en
  cours de validation : vos réseaux se modifient après la décision.}} » · « {status, select, suspended {Profile
  suspended: your networks cannot be edited.} other {Profile under review: you can edit your networks after the
  decision.}} ».
- `hub.inReview` : « En relecture » · « In review » ; infobulle `hub.inReviewTip` : « Modification relue par INFLUXX.
  Les marques voient la version validée d'ici là. » · « Change being reviewed by INFLUXX. Brands see the approved
  version until then. »
- `hub.badge.*` (infobulle entre crochets) : `requested` « En examen » · « Under review » [`state.requested`] ;
  `started` « Non envoyée » · « Not sent » [`state.started`] ; `refused` « Refusée » · « Refused » [`state.refused`] ;
  `expired` « Code expiré » · « Code expired » [`verif.request.expired`] ; `toRefresh` « À rafraîchir » · « Refresh
  due » [`verif.badge.toRefresh`, `verif.expiry.toRefresh`] ; `toReconfirm` « À reconfirmer » · « Reconfirm due »
  [`verif.badge.toReconfirm`] ; `revoked` « Badge retiré » · « Badge removed » [`hub.revokedOn`] ; `notVerified`
  « {level, select, audience {Non vérifiée} other {Non vérifié}} » · « Not verified » [`line.absent.*` ou
  `line.needIdentifier`].

**Clés neuves, espace `creatorProfile` (FR · EN).**
- `networks.state.staleShort` : « À actualiser » · « Update due » [`networks.state.stale`].
- `audience.state.empty` : « Non renseignée » · « Not filled in » [`audience.state.emptyTip`].
- `audience.state.emptyTip` : « Facultative pour ce compte : seule l'audience du compte principal est demandée. » ·
  « Optional for this account: only the main account's audience is required. »
- `audience.row.open` : « Ouvrir l'audience {network} » · « Open the {network} audience ».

**Clés retirées ou reprises.**
- Retirées si plus lues : `hub.empty.cta`, `hub.level.account`, `audience.network`.
- Reprises telles quelles : `summary.complete`, `summary.incomplete`, `networks.primary.label`, `line.audience`.
- **Aucune clé gelée touchée** : `verif.badge.*` et `verif.advertiser.disclaimer` sont lues mot pour mot.

**Modifier depuis « Mes réseaux » : ce qui se passe selon le moment du profil (D96, D97).**

- **Profil publié (moment 3, E03.8).** Aucun bouton d'envoi : tout s'enregistre au fil de la saisie (l'envoi en fin
  d'assistant de D96 ne vaut qu'au moment 1). *Re-validation* (`07` RG9, CA48) : réseau ajouté, pseudo ou lien partent
  en relecture (file 2), la version validée reste servie, le rang Compte dit « En relecture » ; chiffres et audience
  prennent effet tout de suite. *Vérifications datées* : « Compte vérifié » garde sa date ; un pseudo changé entre en
  file 6, le badge reste (`08` RG78), et si l'agent exige une preuve, « À reconfirmer » et « Reconfirmer ce compte »
  apparaissent. « Audience vérifiée » garde sa date et ses valeurs constatées : la saisie change le déclaré, jamais le
  constaté (`08` RG40) ; rien n'est redemandé d'office. *Retour* : « ‹ Mes réseaux » en haut à toutes les largeurs (à la
  place de « ‹ Mon profil ») et « Revenir à mes réseaux » en pied ; tous deux attendent les enregistrements en vol
  (D97 (7)), puis ouvrent `…/verifications#reseau-<code>`.
- **Brouillon incomplet (moment 1).** L'assistant s'ouvre à l'étape visée ; rien ne part avant « Vérifier et publier »
  (profil et vérifications en un clic, D101 (4)). Pied inchangé ; seul le lien du haut devient « ‹ Mes réseaux ».
- **Profil refusé ou brouillon complet (moment 3).** Comme publié, sans relecture ; renvoi par « Publier » sur « Mon
  profil », inchangé. **Profil gelé** : aucune édition, l'adresse mène à « Mon profil » (E03-Q13).
- **Retour arrière.** Le Précédent du navigateur rend l'entrée d'avant (« Mes réseaux » ou la liste, focus sur le lien
  du compte). Aucune annulation : on corrige en ressaisissant, sans confirmation de sortie (H5). Pseudo ramené à sa
  valeur validée pendant la relecture : l'API décide, sans règle neuve ; cas à jouer par `testeur` (ouvert en D107).

**Paramètre `from=networks`.** Il sert seulement au retour vers « Mes réseaux ».
- Sa valeur est la même en FR et en EN ; ce n'est jamais un identifiant (D60). Il n'atteint pas `ops`, qui ne reçoit que
  le chemin.
- Il est gardé dans les réécritures d'adresse et dans les allers-retours liste ↔ page **de la même étape** (étapes 3 et
  4, moments 1 et 3).
- Il est retiré, par remplacement d'adresse et sans message, dès qu'on change d'étape (« Continuer », « Précédent » de
  l'assistant, colonne), qu'on va à la vérification ou à « Mon profil », ou si sa valeur est inconnue.

### b. L'étape 4 : liste, puis une page par réseau (calque exact de l'étape 3)

| Point | Règle |
|---|---|
| Adresses | `?step=4` (liste), `?step=4&network=<code>` (page), codes de l'étape 3 (`instagram`, `youtube-2`), `&from=networks` depuis « Mes réseaux » ; `networkAddressOf` pour les étapes 3 et 4 |
| Liste | En-tête de l'assistant inchangé ; `NetworkList` à étoile simple marque : icône, nom (lien `audience.row.open`), pseudo, états (audience ; « Compte principal »). Ni ajout ni étoile active (étape 3, D100 Q4) ; C22 retiré |
| Page | « ‹ Votre audience », titre « {réseau} · {pseudo} » (`networks.page.title*`) sous le `h1` ; états, `audience.intro` (déplacée de la liste), badge de couche, formulaire actuel inchangé. Pas de retrait (étape 3) |
| Retours | Lien de tête, entrée « Audience » de la colonne, Précédent du navigateur : liste ou entrée d'avant, focus au lien du compte. « Précédent » de l'assistant : étape 3, sans `network` ni `from` |
| Pied | Inchangé ; moment 3 avec `from=networks` : « Revenir à mes réseaux » |
| Rechargement | Squelette jusqu'aux lignes, puis la page ; pas de focus à l'arrivée |
| Adresse illisible | Code inconnu, mal formé ou absent : liste, `?step=4` par remplacement, sans message ; `network` retiré hors des étapes 3 et 4, au moment 2, profil gelé |
| Sans audience | Formulaire vide ; « À compléter » (principal) ou « Non renseignée » ; « Autres » après une part enregistrée (RG57). Aucun réseau : `audience.noLines` et lien vers l'étape 3 |
| Manques | `mainAudienceCountry`, `mainAudienceShare` → page du compte principal, entrée remplacée, focus sur le champ (calque de RG133) |
| Enregistrement, colonne | Automatique, pause vidée à l'ouverture et à la sortie d'une page, changement d'étape après les envois en vol ; aucun quatrième niveau, `aria-current` sur l'étape 4, aucune annonce d'étape |

**Étoile de `NetworkList`.** Le composant (`member/ui`, sans jumeau au backoffice) gagne une prop facultative
`star?: "control" | "mark"`, `control` par défaut. En `mark`, il n'y a aucun bouton : la ligne principale porte une
étoile pleine `aria-hidden`, et le statut « Compte principal » la dit en mots. La variante est ajoutée à la planche
`list.board.tsx`.

**Tokens.** Aucun token neuf : `--color-text-primary`, `--color-text-secondary`, `--color-border-default`,
`--color-border-subtle`, `--color-surface-raised`, `--color-network-primary`, tons de `StatusBadge`, `--size-touch-target`,
`--size-property-label-reading-compact`, `--size-icon-sm`, `--spacing-*`.

**Accessibilité (AA).** Un `h1` ; un `h2` par compte (`tabIndex=-1`, cible du retour) ; libellés de rang en `p`.
Badges : icône et mots, infobulle au survol, au focus et au toucher, Échap, lue comme description. Nom accessible de
« Modifier » commençant par le texte visible (2.5.3). Cibles de 44 px, pseudo en `break-all`, aucun défilement
horizontal à 375 px, aucune annonce neuve.

### c. API et base (pour `architecte`)

Rien ne change côté API ni base : aucune route, aucun champ, aucune migration, aucun contrat. Seule nouveauté :
« Mes réseaux » lit aussi une route existante, `GET /v1/me/creator-profile` (statut et `pendingRevisions` ; `rowKey` est
l'id de la ligne), en parallèle des deux lectures actuelles. Si F-R6a-1 change l'adresse : `route-models` et une
redirection, à faire arbitrer par `architecte`.

### d. Décision

D107, inscrite au registre (`decisions.md`) et au texte intégral (`decisions-detail.md`).

### e. Lignes de correction

**Contrôles communs.** `pnpm check:fast` et les specs nommées ; planchers (`tests/case-floors.ts`) relevés, jamais
baissés ; `frozen-keys`, `charter-headings`, `charter-rendering`, `keo-tokens` ; axe 0 à 375 et 1 440 px ; FR et EN
dans le commit et `ruh/textes.md` ; ni montant ni identité, ni parenthèses ni badge de plus de 2 mots ; diff vide sur
`apps/api`, `supabase`, `packages/*`, `apps/backoffice/src` ; assertion remplacée listée au corps, jamais assouplie.
**Arrêt si :** il faut une route, un champ, une clé gelée ou un jumeau ; l'adresse porterait un pseudo ou un
identifiant ; le budget est dépassé.

| Id | Objet | Agent | Modèle | Effort |
|---|---|---|---|---|
| R6b | Spécifications amendées (D107) | `product-owner` | sonnet | medium |
| R6c | Étape 4 en liste, une page par réseau | `dev-react-node` | opus | high |
| R6d | Retour vers « Mes réseaux » (`from=networks`) | `dev-react-node` | sonnet | high |
| R6e | « Mes vérifications » devient « Mes réseaux » | `dev-react-node` | opus | high |

**Prompt R6b.**
> Amende les spécifications pour D107 avant tout code (règle d'or), selon `ruh/recette-fondateur-6.md` § Conception a et
> b ; Grep puis tranches bornées. (1) `07` : « F bis — Étape 4 : liste des audiences et page par réseau (D107) » après
> §E ter, RG140 et suivantes calquées sur RG120 à RG139, CA95 et suivants. (2) `17` §5.2 et §5.3. (3)
> `ecrans/E14-verifications.md` (E14.1 renommé), `E03c` (E03.4 en liste, page sous l'identifiant libre suivant).
> (4) `02c` : C44 variante `star="mark"`, C22 hors de l'étape 4.
> (5) `06b` §7, sept écarts du 2026-12-13, accord « Fondateur, recette n° 6 ; D107 » : titre, sous-entrée et
> page-menu ; rangs avec « Modifier » et « Ajouter » ; badges courts ; chapô ; une section par ligne ; étape 4 en pages ;
> `from=networks`.
> (6) `18` §12.8 : les tests de R6c à R6e.
> (7) Résumés de D96, D97 et D100 : « précisée par D107 ».
> Aucune clé, aucun code. Titre : `docs(mvp): specifications amended for « Mes réseaux » and the audience in pages
> (RUH-R6b, D107)`.

**Prompt R6c.**
> Fais de l'étape 4 du profil créateur une liste puis une page par réseau, calque de l'étape 3, selon
> `ruh/recette-fondateur-6.md` § Conception b. Lis D100, D107, `ruh/11b.md`, `CreatorAudienceFields.tsx`,
> `creator-audience-view.ts`, `creator-networks-view.ts`, `CreatorProfileScreen.tsx` (l. 345-595, 845-990),
> `creator-review-view.ts`, `member/ui/NetworkList.tsx`.
> (1) `networkAddressOf` pour les étapes 3 et 4. (2) Pure `audienceLineStateOf(line)` → `complete | incomplete |
> empty` ; `audienceLineShownOf` retirée. (3) Écran : `pageLine`, titre et lien de tête aux étapes 3 et 4 ; pause de
> l'audience vidée à l'ouverture d'une page ; manques d'audience → page du compte principal ; `AudienceFields` reçoit
> `route` et `hrefOf`.
> (4) `AudienceFields` : liste en `NetworkList star="mark"`, focus rendu à la ligne au retour ; page avec états,
> `audience.intro`, `LayerBadge`, `AudienceLine` inchangée ; `SegmentedControl`, `audience.network` et
> `NETWORK_CHOICE_CLASSES` retirés s'ils deviennent orphelins.
> (5) `NetworkList` : prop `star?: "control" | "mark"`, planche `list.board.tsx`, `member-pass-through.test.ts`.
> (6) Clés `audience.state.empty`, `audience.state.emptyTip`, `audience.row.open`.
> Tests : `creator-audience-view.test.ts` (trois états, principal ou non, ligne partielle) ;
> `creator-networks-view.test.ts` (étape 4) ; `e2e/creator-profile.spec.ts` (liste → page → retour par le lien, la
> colonne, le Précédent du navigateur et de l'assistant ; rechargement ; code inconnu → liste ; `youtube-2` ; manque →
> page du compte principal, focus sur le champ) ; couple `E03.4:etape-4` sur `?step=4&network=instagram`, S01 retiré
> (cause D107), `E2E_VISUAL=app`.
> Budget : +4 s. Titre : `feat(web): the audience step as a list, one page per network (RUH-R6c)`.

**Prompt R6d.** (R6c fait.)
> Ajoute le retour vers « Mes réseaux » depuis les étapes 3 et 4, selon `ruh/recette-fondateur-6.md` § Conception :
> paragraphe « Paramètre `from=networks` », « Retour vers Mes réseaux » et la ligne « Pied » du § b.
> (1) `member-paths.ts` : `PROFILE_ORIGIN_PARAMETER = "from"`, valeur `networks`. Fonctions pures `profileOriginOf`,
> `withProfileOrigin` et `networksPageHref(locale, param | null)` (ancre `#reseau-<param>`).
> (2) `CreatorProfileScreen.tsx` : origine gardée par la réécriture d'adresse, `networkHrefOf` et l'ajout, retirée
> ailleurs (et par `goTo`) ; avec elle, lien du haut à toutes les largeurs « ‹ » + `account:nav.accountVerifications`
> (`data-back-networks`) à la place de `data-back-profile` ou de « Mon compte » ; au moment 3, pied
> `verification:hub.return`, qui attend `flushAll` puis ouvre « Mes réseaux » à l'ancre de la ligne ; arrivée sur la
> liste de l'étape 3 : focus sur le champ d'ajout. Aucune clé neuve.
> Tests : unitaires ; `e2e/creator-profile.spec.ts`, profil publié sur `?step=3&network=instagram&from=networks` : haut
> et pied → `/fr/compte/verifications#reseau-instagram`, focus sur le `h2` ; « Continuer » et colonne retirent
> l'origine ; `from=x` retiré ; profil gelé → « Mon profil » ; rechargement gardé ; focus sur l'ajout.
> Budget : +3 s. Titre : `feat(web): the way back to « Mes réseaux » from a network page (RUH-R6d)`.

**Prompt R6e.** (R6c et R6d faits.)
> Transforme « Mes vérifications » en « Mes réseaux », selon `ruh/recette-fondateur-6.md` § Conception a. Lis
> `VerificationHubScreen.tsx`, `verification-hub-view.ts`, `use-verification-hub.ts`, `InfoTip.tsx`, le badge court de
> R4e. (1) Le hook lit aussi `readCreatorProfile()` ; prête aux trois réponses, `retry` relit les trois.
> (2) Vue, fonctions pures : une section par ligne (`networkParamOf`), vérification sur l'hôte seul ; `dataState`
> (`networkLineStateOf(line, {}, false, now)`), `audienceState`, `inReview` (révision `network_*`, `rowKey` = id),
> `editable` ; badges courts.
> (3) Écran : rangs « Compte » et « Audience », badges en `InfoTip` (phrases gelées mot pour mot) ; « Modifier »
> (`memberStepNetworkPath` et `withProfileOrigin`), « Ajouter un réseau », `hub.frozen`, état vide ; focus au `h2` de
> l'ancre ; `BadgeLine` n'est plus utilisé ici, le geste `identify` cède à « Modifier ».
> (4) Toutes les clés du § a. Consigne D34 (badges courts) au corps du commit et une ligne en `21` §8, comme R1.
> Tests : `verification-hub-view.test.ts` (sections, second compte, états, relecture, gel) ; e2e `verification-hub`,
> `verification-creator`, `verification-lifecycle`, `account`, `member-shell` (libellés remplacés et listés ;
> « Modifier » → page → « Revenir à mes réseaux » ; infobulle au clavier ; profil gelé sans « Modifier ») ; couples
> `E14.1:hub`, `E14.1:hub-vide`, `E20.1:hub` réaccordés (cause D107), `E2E_VISUAL=app`.
> Budget : +4 s. Titre : `feat(web): « Mes vérifications » becomes « Mes réseaux » (RUH-R6e)`.

### f. Questions au fondateur

Aucune n'est bloquante : les lignes appliquent la recommandation, sauf réponse contraire.

- **F-R6a-1 Adresse de la page.** Recommandation : garder `/fr/compte/verifications`. Sinon : `/fr/compte/reseaux` et
  `/en/account/networks`, avec une redirection, une mise à jour de `route-models` et une ligne de plus.
- **F-R6a-2 Lien « Modifier » de l'audience.** Recommandation : `?step=4&network=<code>`, qui ouvre directement la page
  du compte. Le message écrivait `?step=4` (la liste), mais l'étape 4 n'avait pas encore de pages.
- **F-R6a-3 Étoile de l'étape 4.** Recommandation : une simple marque ; le compte principal se change à l'étape 3.
  Sinon : une étoile active, avec sa légende et son badge de couche.
