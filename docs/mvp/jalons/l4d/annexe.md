# Jalon L4D — annexe

## Tests
| Identifiant | Niveau | Ce qu'il prouve | Ligne |
|---|---|---|---|
| T18 d) | base + intégration | Une partie accepte : son horodatage seul, rien révélé ; la réponse (porte, puis route) ne contient aucun élément identifiant de l'autre partie | 01, 06 |
| T18 e) | base + intégration | Tiers, agent, administrateur qui lisent, acceptent ou refusent : même refus qu'une mise en relation inexistante (42501 en base, 404 à la route) | 01, 06 |
| T18 f), g) | intégration | Seconde acceptation par la route : révélation entière ; deux acceptations concurrentes, une seule révélation | 06 |
| T1.3 | base + intégration | Contre-test : après révélation, le champ attendu apparaît (pseudo, réseaux, chiffres datés pour la marque ; prénom pour le créateur) | 02, 06 |
| T1.6 « après » | base + intégration | Après révélation, aucune coordonnée directe dans aucun sens ; seul le prénom de l'interlocuteur | 02, 06 |
| TM2.2 | worker | Les deux e-mails de confirmation partent et gardent leur `messageId` | 04 |
| L4D-C1 | intégration | Acceptation sans confirmation, ou avec une version de CGU qui n'est plus en vigueur : refusée, rien écrit (RG70, RG68) | 01, 06 |
| L4D-D1 | intégration | Refus : motif de la liste B exigé, `other` sans commentaire admis ; l'autre partie lit le seul message neutre | 06 |
| L4D-X1 | base | Relances J+3 et J+6 à la seule partie silencieuse, une fois chacune ; clôture J+7, sous-motif juste ; délais lus en table modifiée en test ; bords à ±1 s | 03 |
| L4D-X2 | base | A4 au commercial responsable à J+3 et J+6 ; A8 (AL10) sur échec définitif de `reveal_confirmation` | 03 |
| L4D-W1 | worker | Chaque code `intro.*` rendu FR et EN ; contenu RG78 exact ; aucun interdit (coordonnée, pièce jointe, extrait, montant, vocabulaire de preuve) ; aucun lien hors INFLUXX | 04 |
| L4D-W2 | worker | Tâche périodique idempotente : deux passages, une relance ; arrêt propre ; bornée | 05 |
| L4D-E1 | e2e | Marque et créateur acceptent ; attente sans indice sur l'autre ; révélation des deux côtés ; aucune coordonnée à l'écran | 09 |
| T16 | intégration | Aucun champ de montant, tarif ou taux dans les réponses de L4D | 06 |

Planchers : T18 d) et e), T1.3, T1.6 nommés dans un titre ; aucun attendu antérieur affaibli
(`matching-intro-reveal`, `introductions-member-reads`, `introductions-member-routes`, `introductions-emails`,
`t1-anonymisation`, `t2-rls-matrix`, `t4-roles`, `t16-commission`).
**Budget e2e : 20 s pour le jalon** (07 : un cas, 6 s ; 08 : un cas, 4 s ; 09 : le parcours à deux, 10 s), mesuré par 09.

## Critère de fin
- [ ] Révélation de bout en bout — L4D-E1 vert dans la suite e2e ; T18 d) à g), T1.3, T1.6 verts en base.
- [ ] Deux e-mails reçus — script `--accept` joué sur `staging` à la clôture, deux réceptions constatées. Depuis le VPS de
      développement (`CLAUDE.local.md` : aucun accès direct à `staging`), la case reste ouverte avec son motif, comme le
      `--decide` de L4C ; en local : L4D-W1 et TM2.2 verts.
- [ ] Relances et clôture à 7 jours constatées — L4D-X1, L4D-W2 verts ; script local à horloge simulée (J+3, J+6, J+7),
      sortie collée dans `run.md`.
- [ ] `pnpm check` puis `pnpm test:e2e` verts ; CI du dernier commit de code verte, quatre éclats sous 7 min 30.

## Écarts, décisions ouvertes, risques
- **D48, D78, D128 contre `17` §7.2 et `13` RG69 n° 3 :** bloc « La marque paie au total », commission et net estimé
  retirés ; la campagne montre titre, livrables, période et « commission incluse, précisée par votre commercial ».
- **EC-L4B-1 :** l'accusé `intro.acknowledgement` n'a pas de valeur dans `matching.introduction_email_kind` (`0406`) ;
  A choisit entre une valeur ajoutée ou `leads.transactional_sends`.
- **Lien de RG78 :** le fil n'existe qu'en L4F ; d'ici là, le lien mène au détail de la mise en relation dans INFLUXX.
- **RG89 contre D128.3 :** le motif reste obligatoire ; `other` sans commentaire vaut « je préfère ne pas dire ».
- **Tâche « appeler » à J+6 (RG92) :** aucune table de tâches avant le Lot 5 ; c'est l'alerte A4.
- **Motif lu par l'autre partie (RG69 n° 5) :** la maquette montre une reformulation du commercial, absente de la base ;
  A tranche (texte de l'initiateur tel quel, ou ligne `fondateur` si une colonne et un écran du backoffice s'imposent).
- **P6 :** ré-acceptation si la version de CGU a changé (RG68), retrait d'une acceptation (Q4, non permis), conservation
  (Q11) : hypothèses codées, revue au Lot 6 (`expert-conformite-rgpd`).
- **Numéros de migration :** le Lot 6.1 avance en parallèle ; A prend les numéros libres à son passage.
- **Relectures dues, prises par R :** `0420` (L4BS-1 = L4CS-6) ; `reject_introduction` et `export_document` (L4AS-1).
- **Risque D45, D46 :** L4D est le premier jalon qui sert une identité révélée à un membre : la politique en base est le
  contrôle, le test porte sur la réponse brute (RG77).

## Revue
(rempli par `/jalon-run` : L4DT-n, L4DS-n, L4DU-n, une ligne chacun)

### L4DU — `expert-ux`, ligne U (2026-12-24)
Revue **statique** : code de 07 et 08, libellés FR/EN, `17` §7.2, RG69/85/88, D128, maquette `ecran-23`. Sans shell : aucune
capture (`captures/` non créé), aucun passage clavier ni contraste calculé ; à faire par un agent doté d'un shell.
- L4DU-1 · **jalon** · `AcceptanceScreen.tsx` 439-471 : « Refuser » démonte la rangée Accepter/Refuser pour monter `DeclineForm`, sans déplacer le focus ; « Annuler » démonte le formulaire. Le focus tombe sur `body` (WCAG 2.4.3). Correctif : focus sur le titre `h2` du formulaire (ou le premier choix) à l'ouverture, sur « Refuser » à l'annulation ; un cas e2e clavier.
- L4DU-2 · **jalon** · `AcceptanceScreen.tsx` 146-158 : le retour mène toujours à « Demandes » (marque) ou « Mes candidatures » (créateur), alors que `member-paths.ts` 232 déclare « Invitations » comme parent de l'écran. Un créateur invité par une marque ou par INFLUXX n'a aucune candidature ; une marque qui reçoit une proposition n'a pas fait de demande. Correctif : retour vers `introductionInvitations` (créateur : « Mes relations »), sauf quand l'entrée vient de sa propre demande ou candidature.
- L4DU-3 · **jalon** (ligne `fondateur` si la phrase RG88 ne convient pas à une expiration) · `acceptance.json` : refus de partie (`not_opened`) lit « INFLUXX n'a pas pu ouvrir cette mise en relation. », clôture (`closed`) lit « Cette mise en relation est clôturée. ». Celui qui a accepté et attend distingue donc refus et silence, alors que la maquette (l. 65, 82, 85) promet « le même libellé : indiscernables » et que le brief U demande un refus neutre. EC-L4D-08-1 a codé le contraire. Correctif : une seule phrase pour tout état clos sans révélation, FR et EN, sur l'écran et sur les cartes de 08.
- L4DU-4 · avant production · états `closed` et `withdrawn` : ni la date ni « Rien n'a été communiqué » de `17` §7.2 ; une partie qui a accepté doit être rassurée.
- L4DU-5 · avant production · bouton inactif : la phrase « Cochez la case ci-dessus… » est après « Refuser » (`AcceptanceScreen.tsx` 465-469) ; à 375 px elle n'est plus à côté d'« Accepter » (`17` §7.2 : expliqué à côté du bouton). `aria-describedby` est bon ; seul l'ordre visuel est à corriger.
- L4DU-6 · avant production · les trois issues sont côte à côte dès 768 px (`ACCEPTANCE_OUTCOMES_CLASSES`) comme la maquette (`.acc__out`), contre « une seule colonne » de `17` §7.2. La maquette fait foi (D109, D111), donc pas d'arrêt ; mais le texte « Si j'accepte » (45 mots) dans un tiers de `container-narrow` est à juger sur capture à 1 280 px, avant de figer.
- L4DU-7 · plus tard · bloc campagne en une seule ligne « titre · livrables · période » ; `17` en fait trois lignes, lisibles à 375 px. « Marque vérifiée le… » et « Interlocuteur : partenariats » de `17` ④ absents (API de 06 à interroger).
- L4DU-8 · plus tard · attribution du motif « Écrit par INFLUXX » : nommer le commercial (« Thomas, INFLUXX », `ownerFirstName` est servi), comme `17` ⑥ et le principe du commercial nommé.
- L4DU-9 · plus tard · attente (RG73) : la note dit « dans le délai » ; la maquette donne la date. Même date pour les deux parties : aucun indice, donc ajoutable.
- L4DU-10 · plus tard · révélation : « tout se passe dans la conversation » sans bouton « Ouvrir la conversation » (L4F) ; une phrase « elle s'ouvrira dans votre espace » évite l'impasse d'ici là.
- L4DU-11 · plus tard · issue « Si je refuse » : « sur une autre campagne » dit à une marque est faux (elle serait sollicitée pour un autre créateur) ; cartes d'Invitations : `h3` directement sous le `h1`.
- Conforme (lu dans le code) : onze points dans l'ordre de RG69, une colonne de page, bandeau RG66 à huit variantes, case non pré-cochée au libellé imposé (FR et EN identiques en sens), libellé entier cliquable (`label` englobant, 2,75 rem), bouton `aria-disabled` focalisable et décrit, refus aussi visible (même taille `lg`), refus inline sans modale, liste B obligatoire avec « je préfère ne pas dire », aucun libellé n'attribue la décision à l'autre partie, aucun montant ni coordonnée, supervision annoncée, un `h1`, issues en `section` titrées `h2`, `dl` pour les faits, focus au titre après attente, révélation et refus, lien CGU annoncé « nouvel onglet », badge « À examiner » doublé d'une icône et d'un texte, `aria-label` du bouton Examiner contenant son texte visible.

### L4DT — `testeur`, ligne R (2026-12-24)
Exécuté sur la pile locale (aucun service externe) : 8 fichiers base du jalon + `matching-intro-reveal`, `introductions-emails`
(99 cas, planchers atteints exactement), `t1-anonymisation`, `t2-rls-matrix`, `t4-roles`, `t16-commission`,
`introductions-member-reads|routes`, `profiles-creator-identity` (320 cas verts) ; `pnpm test:unit` 2 468 cas verts ; e2e
`introduction-acceptance` + `introductions` 4 verts (L4D-07 3,2 s, L4D-E1 4,6 s, L4D-08 2,7 s : ~10,5 s pour 20 s). Chaque
identifiant de § Tests est dans un titre (T1.3 et T1.6 : base ; T18 f, g : route). Aucun attendu antérieur affaibli (`git diff` :
`expected-rights` additif ; `introductions-emails` passe de « aucun code rendu » à « les sept rendus », renforcé ; `t1` : le
« 88 » devient une recherche sur les feuilles, D129 ; planchers jamais abaissés). Mutations annulées, toutes rougies : confirmation
retirée de `accept_introduction` (L4D-C1) ; politique `creator_social_accounts_…_revealed_select` en `using (true)` (4 cas rouges,
dont le garde T1-R) ; `p.silent` retiré de `send_acceptance_reminders` (4 cas rouges, dont `--clock`) ; « preuve légale », un
montant, une adresse et un numéro ajoutés au rendu FR de la confirmation (rouge à chaque fois). Base locale restaurée après chaque
mutation (fonction et politique d'origine remises, vérifiées).
- L4DT-1 · **bloquant** (CI, pas de migration) · `apps/api/db-tests/shards.ts` : `db-tests/introductions-member-routes-invitation.test.ts` (10 cas, ligne 06) n'est dans aucun éclat. `node scripts/check-db-shards.ts` l'écrit : « in no shard » ; le job « Database tests, merged » échoue au push de clôture, donc rouge avant « Migrate staging ». Correctif : l'ajouter à l'éclat 1 avec ses voisins L4 (le plancher de 10 existe déjà dans `case-floors.ts`).
- L4DT-2 · clôture (à constater au push, rien à corriger) · 12 commits locaux non poussés : aucune CI n'a rejoué le code de L4D ; le dernier vert distant (`5361f434`, quatre éclats) est un autre commit, éclat le plus long 5 min 56 s pour 7 min 30, avant les 3 cas e2e et les 4 fichiers base de L4D. `db63d595` (docs) était rouge sur `ci-production-job.test.ts`, corrigé en 09 (EC-L4D-09-1). `pnpm format:check` et `lint` signalent seulement `CLAUDE.local.md` et `playwright.local.config.ts`, fichiers locaux hors CI.
- L4DT-3 · avant production · `e2e/introduction-acceptance.spec.ts` : l'écran d'acceptation n'est joué qu'en FR à 1 280 px, sans `expectNoAxeViolation` ; l'invariant 12 demande FR/EN, 375 px, clavier, AA. Vérifié à la main par un spec temporaire, retiré : axe WCAG 2.1 AA 0 violation sur l'invitation et le formulaire de refus en FR 375, EN 375, EN 1 280 ; aucun débordement horizontal ; ordre de tabulation case, Accepter, Refuser ; bouton Accepter 52 px de haut. Correctif : un cas 375 px EN avec axe et clavier (~5 s ; la marge du budget est d'environ 9 s).
- L4DT-4 · avant production · concurrence non couverte : clôture J+7 contre acceptation dans la même seconde, refus contre seconde acceptation (T18 g ne joue que deux acceptations). Le code verrouille la ligne (`for update`, `skip locked` puis re-jugement) : aucun défaut vu, mais aucun test. Un cas à deux connexions chacun, comme T18 g.
- L4DT-5 · avant production · `connectors/brevo/mapping.ts` `LINK_PATTERN` (voir L4DS-6) : le contrôle de sortie ne refuse que liens, `@` et noms en forme de domaine. Sondé : un nom de marque « Maison 06 12 34 56 78 », « Maison 0612345678 » ou « contact (at) lumen » passe dans `reveal_confirmation` ; le test W1 ne couvre que les gabarits, jamais un nom saisi. Correctif : refuser une suite de 7 chiffres ou plus et « (at) » dans les noms, et un cas de nom piégé en W1.
- L4DT-6 · plus tard · `use-acceptance.ts` `accept()` : `invitation.terms === null` retourne sans message (bouton muet) ; aucun test de hook ni e2e des retours 409 (CGU changée, état passé) ni de « Réessayer » : seules les fonctions pures de `acceptance-view.ts` sont testées.
- L4DT-7 · plus tard · bords exacts non testés : l'instant précis J+3 / J+7 (`now() >=`) n'est vu qu'à ±1 s dans une transaction (déterministe, mais le `=` n'est pas isolé) ; le motif d'expiration reste indiscernable de `not_opened` à l'écran mais pas dans l'API (voir L4DS-4).
- Non couvert, dit : « deux e-mails reçus » (script `--accept` sur `staging`, hors de ce poste, case ouverte comme prévu) ; revue sur capture des écrans 07 et 08 (L4DU, seulement axe et clavier ici) ; quatre éclats sous 7 min 30 (CI).
- **Verdict testeur** : non livrable en l'état pour la clôture à cause de L4DT-1 seul (une ligne). Le reste n'empêche ni `main` ni `staging` ; L4DT-3 à L4DT-5 sont à lever avant `production`.

### L4DS — `expert-cybersecurite`, ligne R (2026-12-24)
Revue statique de `b0e16011..HEAD` : `0426` à `0429`, `domains/introductions/*`, `connectors/brevo/{index,mapping}.ts`, `leads/{queue,repository}.ts`, `maintenance/{periodic,repository}.ts`, `member-rate.ts`, contrats, `components/introductions/*` ; relectures `0420`, `reject_introduction` et `export_document`. Aucun test lancé (le `testeur` rejoue les suites).
- L4DS-1 · **jalon** (veto `production`) · `0429` l. 184 et 188-189, `introduction-email.ts` l. 203-221 : l'e-mail `rejection_motivated` que `reject_introduction` (`0412` b) envoie aussi à la partie **rattachée en file** reçoit l'origine de la mise en relation et le vrai motif de liste A de l'initiateur, pas sa propre projection (promis par l'en-tête de `0412` : « reason read at sending from the recipient's projection (L4D) »). Scénario : une marque demande le créateur A sur la campagne X, A postule à X (rattaché), le commercial refuse avec `off_brief` ; A reçoit « Votre demande de mise en relation n'a pas été transmise. Ce créateur ne correspond pas à ce que vous décrivez. » Symétrique côté marque : « Votre candidature n'a pas été transmise : son contenu ne respecte pas les conditions d'utilisation ». Impact : existence d'une demande de l'autre partie avant validation et jugement du commercial sur un tiers, par un e-mail qu'on ne peut pas rappeler (D45, C(18), L4AS-1 rouvert) ; probable dès qu'un rattachement est refusé. Aucun test ne couvre ce cas (`introductions-email-context.test.ts` l. 294-347 : initiateur seul). Correctif : migration `0430`, `introduction_email_context` recréée à signature égale : pour `rejection_motivated`, origine et motif lus dans `matching.introductions_of(destinataire, côté, id)` (rattaché : son type, `not_retained` ou `application_not_retained`) ; clés neutres ajoutées dans `email.json` (sinon `generic`) ; cas « rattaché » des deux côtés en base et au worker. Effort : environ 0,5 j.
- L4DS-2 · avant production (à joindre à `0430`) · `0408` l. 658-661, laissé par `0426` l. 36 : `influx_advertiser` et `influx_creator` gardent EXECUTE sur `record_introduction_acceptance`, un second chemin sans case (RG70) ni contrôle de la version de CGU affichée (RG68). Révoquer (le propriétaire `influx_intro_owner` le garde pour `accept_introduction`) ; tests de `0408` et `replay-introduction-cycle.ts` l. 433 passent par `accept_introduction`. 0,5 j.
- L4DS-3 · avant production · `0426` l. 247-264 : le motif de l'initiateur (`pitch`, `origin_reason`) est servi tel quel avant la révélation (ligne F, b) avec un seul contrôle, la lecture du commercial. Ajouter une détection automatique (e-mail, téléphone, URL, `@pseudo`) au dépôt et à la proposition : refus `contact_details_in_text`, ou drapeau dans la file 8. 1 j.
- L4DS-4 · plus tard (à surveiller) · `0420` l. 1127 et 1135, `email.json` `declineNeutral`/`expiryNeutral` : depuis `fix-3`, l'écran ne sépare plus refus et clôture, mais l'état brut de l'API (`not_opened`, `closed`), l'e-mail et le moment de l'envoi (avant l'échéance) le font encore. C'est conforme à RG88 et RG94 ; au fondateur de dire si « indiscernables » (L4DU-3) vaut aussi pour l'API et les e-mails.
- L4DS-5 · à surveiller (risque accepté, `l4b/modele.md` §10 c) · `0420` l. 1134-1135 et 1178-1181 : `closed` à l'initiateur quand le rattaché retire, et `counts_as_attempt = false` dit au créateur que la marque a retiré son rattachement.
- L4DS-6 · plus tard · `mapping.ts` `LINK_PATTERN` : un nom légal ou un alias en forme de domaine (« Acme.io SAS ») fait échouer `reveal_confirmation` pour les deux parties (AL10) ; RG78 est alors non tenu. Retirer les noms exacts lus en base avant le contrôle, comme le lien de D130.
- L4DS-7 · plus tard · `0428` l. 168-172 : `introduction_emails_intro_owner_system_select` ouvre toutes les lignes à toute fonction de `influx_intro_owner` appelée par un agent ou un admin ; le masquage repose sur chaque fonction. Restreindre la politique aux mises en relation possédées ou non masquées.
- Sans écart : invariants 1 à 3 (portes DEFINER, politiques en base qui portent la révélation, aucun GRANT annonceur sur `profiles.creator_%`, assertions de fin) ; 4 et 5 (contrats stricts, aucune coordonnée ni aucun montant servis, rendus ou envoyés ; `profile_url` en `https` contrôlé, non lié à l'écran) ; 6 (`z.literal(true)` puis la porte, seule appelée par la route) ; 7 (404 unique, 409 seulement si la projection montre la mise en relation, rôle et CGU jugés avant l'id) ; 8 (motif, côté et `declined_at` jamais servis à l'autre partie) ; 10 (contexte lu en base à l'envoi, un seul lien validé, échappement HTML, `messageId`, AL10, code d'échec normalisé) ; 11 (accepté, refusé, relance, clôture journalisés ; lecture du worker journalisée sur le destinataire). Worker : EXECUTE sur deux portes et le contexte, aucun droit de table ; `influx_leads_definer` sur l'issue seule. Débits 60/10/10/60, `no-store`. `4d96e247` : sharding seul.
- Relectures : `0420` sans écart hors L4DS-5 (réponse `submitted` identique, place prise sous verrou, retrait du rattaché, `closed` neutre) ; `reject_introduction` (`0412`) sans écart en base, son e-mail complété par L4D donne L4DS-1 ; `export_document` (texte courant `0425`, `activity_log` identique à `0412`) sans écart (actes de l'autre partie, relances et échecs jamais exportés). Hors périmètre, sans marqueur : `c4a65b07` (`0425`) et les commits SA ou D129 fusionnés (`80a1f274`, `8f9b3b5c`, `de2c0773`, `f1e9697a`, `d6e88278`, `856cba82`, `07e54bc5`).
- **I-4** (commit d'attestation à part, non créé ici) : `security-reviewed: 2026-12-24 covers da45f1844e88596a828f8821772d864c7bc5191b 980a547335893d193d8c41264d46bd333905c370 58750e32d7b1a4e101a1a7d9150b96314dc185fd 584ed3c89c43c21d5f1ea7c257673c1f33c6603d 4d96e2474aec0ecd7c6d8c0ba0a35d5d7c889236 fba71a076505a3afc9e80486b93297ac3808044f 7f392c5382a85aeb4016be13356604587f91a820`. L'attestation couvre la revue faite et ne lève pas le veto de L4DS-1 : la migration de son `fix` aura sa propre relecture.
- **Veto `production`** : L4DS-1, jusqu'à la relecture de son correctif. Les veto L4BS-1/L4CS-6 (`0420`) et L4AS-1 (`reject_introduction`, `export_document`) sont **levés**. Rien de bloquant pour `main` ni `staging` (D71).

### Suite donnée (ligne R, 2026-12-24)
- `fix-4` ← L4DT-1 (bloquant) : le fichier dans l'éclat 1 ; préalable du push de clôture.
- `fix-5` ← L4DS-1 (jalon) avec L4DS-2 jointe : migration `0430` (libre sur `main` et les branches locales au 2026-12-24 ; les numéros du Lot 6.1 restent provisoires). Seule la relecture `expert-cybersecurite` de ce correctif lève le veto `production` ; l'attestation de la clôture couvre les sept SHA ci-dessus, pas `fix-5`.
- L4DT-5 et L4DS-6 (`LINK_PATTERN`) gardent leur grade : le contrôle de sortie double la saisie du nom ; un numéro dans un nom de marque est un contournement par la marque elle-même, qui se ferme à la saisie (même détection que L4DS-3), et l'échec de L4DS-6 est visible (AL10), sans rien au membre (invariant 10).
- Au reliquat de la clôture : avant production L4DT-3, L4DT-4, L4DT-5, L4DS-3 ; plus tard ou à surveiller L4DT-6, L4DT-7, L4DS-4 à L4DS-7 ; L4DT-2 constaté au push.
