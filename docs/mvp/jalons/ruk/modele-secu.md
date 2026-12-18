# RUK-S — sécurité (`expert-cybersecurite`), 2026-12-17
> Relit F0, P, A, B, FA (`184c1fde`) · `T/` = `apps/backoffice/tests/`, `fr` = `apps/backoffice/src/messages/fr.ts` ·
> un écart à S1 à S7 bloque `production` (D71), relevé en R.

## 0. Verdict
**Aucun veto** ; aucun changement serveur hors 06a, accordé (§6). **Accordé sous S1 à S7.**

## 1. Clés gelées (RU-30, RUK-T1)
Base : `fr` à `f86dc1f9` (inchangé à `184c1fde`). Espaces `account accountBrand accountCreator accountBadges
accountOpening campaignRecord identifiedSearch dualControl internalAccounts invitations apollo searchSettings
registrySources health servicesLink replay`, hors clés de RUJ-T1 et `identifiedSearch.reasons` (tri, E13-Q13). Union,
décompte dans cet ordre : **M** (49) feuilles sous `reasons` ou `…Reasons` ; **J** (25), **V** (10), **D** (14) : RUJ-S §1 ;
**P** (47) `dualControl.` `lead reversible scope degraded countdown justification justificationInvalid awaitPeer
cancelled confirmedBy noPeerAdmin target.unreadable target.currentUnknown states.* consequences.* actions.*` ; **I** (7)
`internalAccounts.` `namedPerson byInvitation breakGlass breakGlassState lastSignInLater`, `invitations.` `internalLead
memberLead linkOnce` ; **C** (19) `account.` `noReplay suppressionLead dataRequestAgent dataRequestClosing`,
`accountBrand.` `contactMarkLabel masked`, `accountCreator.` `markLabel rates`, `accountOpening.` `detailsLead
recapInternal recapTakeover`, `campaignRecord.` `internal.lead history.valuesNotServed correct.scope passage.pause.lead
passage.close.lead actions.closedNote`, `identifiedSearch.` `frame.lead results.exactNote row.blockedPhrase` ; **Q** (9)
`apollo.` `countriesEmpty scopes.* legalBases.*`, `searchSettings.` `opening.help anonymity.help mass.thresholdsHelp` ;
**R** (3) `replay.` `reversibility noConsent overCap` ; **H** (4) `health.` `forbidden errors.unverified
errors.detailLead traffic.lead`, `servicesLink.hint`.

**187 clés.** 01 écrit `T/fixtures/frozen-keys-ruk.json` (format RUJ) et le `describe` RUK-T1 de `T/frozen-keys.test.ts` ;
sélection jamais recalculée. Remplacements accordés (faits gardés), écrits par la ligne :

| Clé | Texte | Ligne |
|---|---|---|
| `account.correctionsLead` | Avec un motif. La correction est enregistrée et transmise à Brevo et Apollo. | 02 |
| `campaignRecord.internal.lead` | Jamais lu d’un créateur, jamais publié. La marque voit ce qu’elle a saisi. | 04 |
| `campaignRecord.actions.reasons.brand_request` | Demande de la marque | 04 |
| `internalAccounts.namedPerson` · `byInvitation` | Les deux phrases de l'en-tête de la maquette (comptes) | 08 |
| `internalAccounts.breakGlass` | « TOTP hors ligne » devient « second facteur hors ligne » (E21-Q26) | 08 |
| `accounts.lead` (RUJ) | Si 06 retire l'état de synchronisation des lignes, seulement : première phrase « Membres inscrits. » | 06 |

Naissances gelées : chapeau C62 du créateur (B §2, 03) ; E21.1-S10 et S12 (06) ; note E21.3-S09, S2 (07) ; S6 (09) ;
`health.lead` (§4, 10). **Fin : 194**, plus toute clé neuve de ces espaces qui répond à J, V ou D (listée au corps).
Une clé gelée ne part qu'avec son dernier usage, si une clé gelée du même écran dit le même fait. Autre réécriture de
la maquette : texte en vigueur (RU-30), écart au `R06b` §7 ; sinon `ETAT: arret decision`.

## 2. Double validation (PD1 à PD7, RUK-T3) — S1, S2
**E21-Q07.** R (mot de passe et code, B-5, `reauth.*`) paraît au seul 403 `reauthentication_required` de `…/confirm`,
à la place du « Second facteur » (B §6) ; l'appel repart identique. Rien avant (écart `R06b` §7) : la fenêtre de PD3
est celle d'`apps/api`, et un code saisi pendant les 60 s est périmé quand « Confirmer » s'active.

**S1 — preuves de RUK-T3** (build de production, requêtes comptées) :
1. liste : `GET /v1/bo/dual-control`, `GET /v1/bo/internal-accounts` ; demande : `GET …/:id`, `internal-accounts`
   (+ `GET /v1/bo/settings/search` pour `search.change_setting`) ; `POST …/confirm` une fois, `degradedJustification`
   inchangé ; sur 403 : `POST /v1/bo/auth/reauthenticate`, puis le même `…/confirm` ; `POST …/cancel` ; aucun
   `reauthenticate` avant un 403, aucun `refresh()` ;
2. 60 s : décompte sur `secondsLeft` et l'instant de réponse ; clic inerte avant zéro ; un R en échec ne le change pas ;
3. R : mot de passe vidé à chaque essai ; `recovery_session`, `session_revoked` : leur texte ; aucun secret dans
   l'adresse, un stockage, la console ni un `aria-*` ;
4. justification : `confirm_degraded` seul, bornes du contrat, gardée après une erreur ou un R annulé (RG116) ;
5. recherche (`0332`) : administrateur seul, `search.change_*` refusée (`noPeerAdmin`) ; à deux, jamais de justification ;
6. PD1 : chaque donnée servie (E21-Q06), objet par `target`, aucun identifiant hors `href` ; `target` nul :
   `target.unreadable` avant les boutons ; PD7 : `next.kind` seul décide ;
7. « Refuser la demande » (`confirm_as_peer`), « Abandonner la demande » (`await_peer`, `confirm_degraded`) : même appel ;
8. 409 `conflict` : `failure.conflict`, rien d'exécuté ; seconde confirmation sans effet.

**S2 — conflit d'intérêts (07 ; important).** Retrait du badge d'un compte tenu par le confirmant : 403, issue
`conflict_of_interest`, tracé (RG36) ; `failureOf` dit « Rôle requis : administrateur » à un administrateur. 07 lit
l'issue, phrase seule, sans R ni « Réessayer » : « Ce retrait vise un compte dont vous êtes le responsable : vous ne
pouvez pas le confirmer. La tentative a été enregistrée. »

**E21-Q05.** Objet en liste : niveau, réseau, rôle, pays, réglage, prénom d'équipe ; ni raison sociale, ni message au
membre, ni adresse invitée (écran de l'action) ; jamais un identifiant.

## 3. Lectures journalisées, C62 (RUK-T4) — S3, S4
**S3 — comptage** (build de production). Fiche (`15` RG40) : un `GET /v1/bo/accounts/:id` par ouverture, « Voir
plus » ou écriture qui la change ; zéro au survol, au préchargement, à un repli. Visuel (RU-42) : un `GET …/visuals/:id`
par geste et par visuel, jamais en double ; paire bloquée : aucun. Recherche (`10` RG78) : un `POST /v1/bo/creator-search`
par état envoyé. Campagne : un `GET /v1/bo/campaigns/:id` par ouverture et par acte. Onglet d'aperçu : zéro.

**S4 — canal des aperçus (01, 03, 04 ; important).** Accord à A §3 si : `src/lib/preview-channel.ts` seul nomme
`BroadcastChannel` (`CHANNEL_OWNER` de `T/guards.test.ts` mis à jour par 01) ; un nom par sorte ; la fiche ne répond
que pour son objet, canal fermé au démontage ; clés exactes, `preview` validé par le schéma zod de la vue servie, jamais
identité C62, contact, bloc interne, motif, commentaire ni saisie ; images : `Blob` `image/*` d'un visuel nommé par la
vue et déjà tenu par la fiche, aucun lu pour le canal ; l'onglet : `me`, `overview` seuls, rien stocké, `blob:`
révoquées. Tests : autre objet, autre sorte, clé en trop, schéma faux : rien rendu.

**C62 (RUCS-5 soldé).** Nom, `@`, URL de profil, contact, raison sociale, immatriculation, chiffre exact : E06.1
Interlocuteur et bloc interne (01, 02), E06.2 identité, réseaux (03), cartes E13 (05) ; E17 : aucun. **RG71** :
`row.blockedPhrase` seule, ni motif, ni auteur, ni geste.

## 4. Textes retenus
- **E21-Q15** : adresse entière, telle que servie (`06b` l. 121) ; S11 non écrite (faux masquage) ; « Réinviter »
  préremplit en mémoire, jamais par l'adresse.
- **E21-Q23** : « Aucune personne n'apparaît ici » est faux. `health.lead` : « Lecture seule,
  administrateurs seulement. Une erreur est nettoyée avant d’être enregistrée : ni adresse, ni code, ni jeton ; son
  détail peut porter l’identifiant d’un compte, jamais son nom. » Avis RGPD au Lot 6.
- **E21-Q26** : texte de la maquette (§1) : le TOTP est le seul second facteur du backoffice.

## 5. Administrateur et agent (RUK-T7) — S5 à S7
Agent : aucune entrée d'administrateur au rail ; à l'adresse directe, **un** appel (la lecture principale), et le
refus, tracé (CA63) sauf `/reglages/recherche` (S6). Sources de registre : lecture seule.

**S5 — une trace par tentative (07 à 09 ; important).** `useTeamNames`, invitations internes, demandes d'Apollo et de
la recherche : seulement si `useMe().role === "admin"`. Aujourd'hui, un agent sur `/double-validation` écrit un second
refus, `identity.internal_invitation`, jamais tenté. Appels d'un administrateur inchangés.

**S6 — refus de la recherche (09 ; important).** Le 403 de `/v1/bo/settings/search` n'est pas tracé (EC-L3G-10-1) :
`failure.forbidden` (« La tentative a été enregistrée ») y est faux. Texte : « Cet écran est réservé aux
administrateurs. » (remplacé au Lot 5 avec la trace).

**S7 — invitations, secours (08).** Invitation d'administrateur utilisable après sa double validation (`adminPending`) ;
lien affiché une fois, en mémoire, jamais dans l'adresse, un stockage, la console ni une annonce, effacé au démontage.
Secours : toujours listé, encadré au-dessus, aucun geste sur sa ligne.

## 6. 06a (FA a)
Accordé : `setting` = `syncStatusOf(…).setting` de l'appel de `causeOf`, nul hors `configuration_missing` ; un nom de
`SYNC_SETTINGS`, jamais une valeur ; ni requête, `GRANT`, migration ni journal ; même public que la fiche. Test :
`list_not_configured` selon le rôle, autre cause → `null` ; RUD-T08.1 vert.

## 7. I-4
Aucun commit n'exige `security-reviewed:` : I-4 (`03` l. 2019) vise les migrations, RUK n'en a aucune (06a compris) ;
07 et 08, attendus par la fiche, sont du front. R relit d'abord 06a (seul diff serveur), 07, 08 ; les autres sans
marqueur. Attestation (R, RUKS-1 ; `check-security-review.ts` l. 224 exige la ligne simple), commit
`docs(mvp): RUK security review`, corps à deux lignes (06a, 07, 08, 09) :
`security-reviewed: 2026-12-18`
`security-reviewed: 2026-12-18 covers 5a26cf4f 864a1dd6 cd4d86a1 adcd8db7`

## 8. À surveiller
EC-L3G-10-1 (S6) ; `BroadcastChannel` et script de même origine (CSP à nonce) ; RUDS-6 à F1 ; EC-RUD-S-2 ; avis RGPD
de E21-Q15, E21-Q23 (Lot 6).
