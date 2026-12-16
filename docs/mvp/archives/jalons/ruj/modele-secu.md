# RUJ-S — sécurité (`expert-cybersecurite`), 2026-12-14
> Relit F0, P, A, B (`cfc6d968`) · `B/` = `apps/backoffice/src/components/`, `fr` = `apps/backoffice/src/messages/fr.ts` ·
> un écart à S1 à S6 bloque `production` (D71), relevé en R.

## 0. Verdict
**Aucun veto** : ni route, champ, migration ni droit (invariant 3) ; lectures de A accordées par RUD (RUD-S §1) ; chaque
geste prescrit existe. **Accordé sous S1 à S6.**

## 1. Clés gelées (RU-30, RUJ-T1)
Base : `fr` à l'ouverture `f3f5a5f8` (inchangé à `cfc6d968`). Espaces : `home alert shell common failure peerControlBanner
queueList queueSummary accounts replay`, `*Queue`, `*Review` et ceux de A, hors `disputeQueue.lead`, `campaignQueue.lead`.
Union de (décompte dans cet ordre) :
- **A** (82) authentification, F0 10 : espaces `login enroll password recoveryCodes recoveryBanner reauth errors errorPages
  session logout` entiers ;
- **M** (89) motifs : feuilles sous un segment `reasons`, `reasonLabels` ou `reexamineReasons` ;
- **J** (27) journal : texte qui contient « enregistrée » ou « journalisé » ;
- **V** (36) ce que reçoit le membre : `/jamais d.une marque|jamais de la marque|jamais d.un créateur|tel quel|Visible des
  (seuls )?agents|ne passent pas|informée? par e-mail|ni dans l.e-mail/` ;
- **D** (26) double validation : `peerControlBanner`, `home.degraded.*`, `/second avis|double validation|contrôle par les
  pairs|mode différé|une autre personne doit trancher|délai de réflexion|confirm\w* seule?/` ;
- **L** (8) verrou : `queueReview.banner.{byOther,byOtherUnknown,readOnly}`, `queueReview.decision.{readOnly,lateMark}`,
  `*.errors.conflictOfInterest`.

**268 clés.** 01 écrit `apps/backoffice/tests/fixtures/frozen-keys-ruj.json` (chemin → texte ; fonction : rendu aux
arguments `{0}`, `{1}`…), test au patron de `apps/web/tests/frozen-keys.test.ts` ; sélection jamais recalculée.
Remplacements accordés (faits gardés ; avis RGPD au Lot 6), fichier mis à jour par la ligne :

| Clé | Texte | Ligne |
|---|---|---|
| `accounts.lead` | Membres inscrits et état de leur synchronisation. L’ouverture d’une fiche est enregistrée à votre nom ; la liste ne s’exporte pas, quel que soit le rôle. | 04 (`accounts.noExport`, non gelée, part) |
| `accounts.searchHelp` | Une adresse complète : recherche exacte, non enregistrée. Un fragment de 3 caractères au moins : recherche partielle, enregistrée à votre nom (20 par quart d’heure). Le terme n’apparaît jamais dans l’adresse de la page. | 04 |
| `accounts.searchExact` · `searchJournaled` | recherche exacte, non enregistrée · recherche partielle, enregistrée à votre nom (après « · », P §6) | 04 |
| `queueReview.contact.lead` | Visible des agents INFLUXX seuls, jamais d’une marque ni d’un créateur. | 05 |
| `queueReview.decision.publishedNotice` | Profil publié à {heure}. La marque est prévenue par e-mail. | 05 |

Naissances gelées : six clés de §2 (01b), chapeau C62 de §7 (05). **Fin : 275.** Une clé gelée ne part qu'avec son
dernier usage, listée au corps du commit, si une clé gelée du même écran dit le même fait (« Consultation enregistrée »
sous le chapeau, B §4). Autre écart : `ETAT: arret decision`.

## 2. « Ce n'était pas moi » (F0 8) — S1
Alerte servie aux seuls administrateurs, pour toute l'équipe (`actions-alerts-routes.ts:180-183`) ; `me` sans identifiant
de compte : un texte pour soi et pour un collègue. Existent : « Se déconnecter » (session courante seule,
`revokeOwnSession`) ; désactivation par le fondateur (`runbooks/production.md` §10), `identity.resolve_session()` refusant
alors toute session du compte (`0004` l. 283-287). N'existent pas (Lot 5) : sessions d'autrui, second facteur (RG102), mot
de passe. **Important** : la fin de `alert.newBrowser.body` (« révoquez ses sessions… ») prescrit des gestes absents ; elle part.

| Clé (01b) | Texte |
|---|---|
| ligne | Connexion de {nom} depuis un nouveau navigateur ({navigateur}). |
| lien, titre | Ce n’était pas moi |
| chapeau | {nom} s’est connecté le {date} à {heure} depuis {navigateur}, un navigateur jamais utilisé sur ce compte au cours des 30 derniers jours. Aucune mesure automatique n’a été prise. |
| étape 1 | S’il ne s’agit pas de votre compte, vérifiez auprès de son titulaire, par téléphone ou en visioconférence, jamais par e-mail seul. |
| étape 2 | Si la connexion ne vient pas du titulaire, ou s’il reste injoignable, demandez sans attendre au fondateur de désactiver le compte : toutes ses sessions sont alors refusées. |
| étape 3 | Vous déconnecter ne ferme que votre propre session, jamais celle de l’autre navigateur. |

Ni appel, ni route, ni journal. {nom} : prénom servi, sinon `alert.newBrowser.unnamed` ; {navigateur} : résumé servi ;
jamais IP, pays, lieu ni « suspecte » (`05` RG144) ; rien d'automatique (RG145). F1a : le fondateur relit, dont le libellé à
la première personne sur la ligne d'un collègue.

## 3. Entrées et totaux d'un agent (invariant 8) — S2
Serveur : `dualControl` nul et `totals` des lignes servies pour l'agent (`queues-overview-routes.ts:368-386`), alertes
d'équipe vides (`actions-alerts-routes.ts:180-187`), revue `adminOnly` (CA63). Front :
1. « Files » = `totals.pending` servi ; « Actions à valider » absente si `dualControl` est nul, jamais « 0 » ;
2. aucune lecture réservée sans `me.role === "admin"` (revue, état des services) : l'appel d'un agent écrirait un refus au
   registre, faux signal d'abus (important) ; une lettre (`g a`…) ne mène qu'à une entrée que le rôle voit ;
3. RUJ-T5 lit le DOM **et le réseau** d'une session agent : ni requête ni texte réservés, total égal au servi.

## 4. Inscrits (invariant 9, S-2 de RUD) — S3
1. **Important** : nom = `publicName` de la réponse qui porte la ligne, jamais complété par une réponse antérieure (état,
   cache, page sans filtre) : le front referait la ré-identification que S-2 interdit. Nul : « Ouvrir la fiche » seul.
2. Terme : mémoire et corps du `POST` seuls (J8S-7) ; champ sans `name` (soumission non hydratée) et `autoComplete="off"` ;
   jamais dans l'adresse, l'historique, une annonce, un `aria-*`, la console ni la ligne de nombre (E16-Q15).
3. Aucune adresse, même masquée, ni dans un attribut (`title`, `aria-label`, `data-*`).
4. « suspendu », « supprimé » : `status` déjà servi (`B/AccountsScreen.tsx:536-540`), en mots ; échecs : causes codées seules.
RUJ-T6 ajoute : liste sans filtre, puis recherche exacte d'une adresse affichée : aucun nom au DOM.

## 5. Version soumise (E05b.2) — S4
Accord à A §5 si :
1. adresse : identifiant d'entrée seul ; `target="_blank"` `rel="noopener"` (`no-referrer` global ; COOP `same-origin`
   n'arrête pas `BroadcastChannel`) ; l'onglet n'appelle ni `…/open`, `…/extend`, `…/logo`, ni ne lie l'entrée ;
2. canal ouvert au montage de l'écran de décision, fermé au démontage ; réponse à **son** seul `entryId` ; jamais contact,
   `reviewToken`, motif, commentaire, brouillon ni identifiant de compte ; la page valide (zod, `entryId`), ne stocke rien ;
3. logo : `Blob` d'un type image, rendu par `<img>`, URL `blob:` révoquée au démontage ; site web (RU-23) en texte, « interne ».
Tests : E05b.2-T01, T02 ; autre `entryId` sans réponse ; charge brute sans contact ni `reviewToken`.

## 6. X1 et 05 : verrou, jeton, levée, conflit — S5
RUJ-T3, build de production, requêtes comptées :
- **verrou** : un `POST …/open` par geste ; zéro au survol, au préchargement (ligne, « Entrée suivante », fiche), à
  l'horloge de 10 s, au fil d'Ariane ; un pour « Reprendre », un `…/release` (confirmé si saisie), un `…/extend` ;
- **jeton** : `reviewToken` de la vue affichée, charge égale à celle d'avant X1 ; périmé : 409, relecture (suite du geste,
  en vigueur), rien enregistré, saisie gardée ;
- **isolement (important)** : cadre monté par identifiant d'entrée ; après « Entrée suivante », ni brouillon, ni
  commentaire, ni motif, ni logo, ni réponse de canal de la précédente ;
- **levée** : bouton à l'administrateur, en lecture seule, entrée ouverte, file qui la permet ; motif de la liste fermée ;
  un `…/force-release` ; jamais à l'agent (le refus serveur reste le contrôle) ;
- **conflit** : 403 `conflict_of_interest` : la phrase seule ; ni dossier, issues, levée, « Réessayer », logo ni canal.

## 7. C62 (E05c-Q03, Q05 ; RUCS-5) — S6
C62 sur tout bloc qui porte un identifiant de personne ou de compte (nom, `@`, URL de profil, contact, raison sociale,
immatriculation) ou un chiffre exact : E05.1 Interlocuteur (05) ; E05.2 Réseaux et chiffres (06) ; E05.5 Demande, Pièces,
Ce que je constate, Écarts (08) ; E05.6 Demande, Ce que je constate (08b) ; E05.7 Contestation, Décision contestée, Pièces du
refus, E05.8 Changement, Badges (09). E05.3, .4, .9 : aucun. Chapeau « Vue identifiée · lecture enregistrée à {heure} »
(P E05-Q14), heure servie de l'ouverture, visible sans geste ; lectures journalisées inchangées. RUCS-5 soldé par 05, 06,
09 (le reste : RUK). E05c-Q05 accordé : la fiche lit sous ses droits et son journal, après le clic (S5).

## 8. I-4
Aucun commit n'exige `security-reviewed:` : I-4 (`03` l. 1925) vise RLS, `GRANT`, audit, `SECURITY DEFINER`, absents
(invariant 3 ; qui y toucherait s'arrête). R relit sans marqueur 01, 01b (S1, S2), 04 (S3), X1, 05 (S5, S6), 05b (S4), 06 à 09.

## 9. À surveiller
- RUDT-4 : `overview` par navigation : compteurs, `no-store`, sans journal ni limite de débit (EC-RUD-S-2) ; mesure à F1a.
- `BroadcastChannel` : un script de même origine lirait la charge comme l'écran (CSP à nonce).
- « Pas moi » : endiguement au délai du fondateur jusqu'au Lot 5 ; réactiver après nouveaux mot de passe et second facteur
  seulement (`production.md` §10.6).
- 00 : `17b` §3.14.e (ligne SÉCU, dialogue), §4.9 (blocs de S6).
