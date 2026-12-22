# Jalon L4B — annexe

## Tests
| Identifiant | Niveau | Ce qu'il prouve | Plancher |
|---|---|---|---|
| L4B-T1 | base (01) | P5 : N-ième demande active passe, N+1 refusée en résultat, `cap_reached` journalisé une fois ; deux connexions simultanées ; place rendue au refus, au retrait, à la révélation | 10 |
| L4B-T2 | base (01) | Compteurs lus par leur seul titulaire ; une marque, un agent, un autre créateur : même refus que l'inconnu | 6 |
| L4B-T3 | base (01) | Purge : brouillon d'une campagne fermée, en pause non, inactif 30 j (clé en table), jamais une soumission | 6 |
| L4B-T4 | base (02) | Projection : alias pour la marque, titre et marque pour le créateur, campagne close comprise (`11` RG81) ; rien d'autre de l'autre partie (charge brute comparée) | 8 |
| L4B-T5 | base (02) | RG65 : campagne à son plafond absente du fil, lisible par ses candidats ; RG8 : « en pause » lisible du seul candidat | 6 |
| TM3.3 | API (03) | Demande et candidature par les routes : une entrée `pending_review`, 0 conversation, participant, affaire | 2 |
| T14.1 à T14.5 | API (03, 04) | Chaque route nouvelle : lecture et écriture d'autrui refusées comme l'inconnu, même code et corps ; T14.5 sur une demande refusée | 12 |
| `11` CA19 à CA21, CA29 à CA36, CA48 | API (03, 04) | Champs exacts, objet créé, brouillon hors plafond, P1 à P4, seconde chance, retrait | 14 |
| `11` CA63, `17` §4.6 | web (07, 08) | Huit états, libellés imposés, 2 et 3 confondus, aucune attribution à la marque | 8 |
| L4B-E1 | e2e (09) | Une demande et une candidature déposées à l'écran ; l'autre partie ne voit rien | 1 test série, 2 dépôts (EC-L4B-09-1) |

**Budget e2e :** 20 s pour le jalon (09 seul ajoute des parcours, les écrans 05 à 08 ont leurs cas de rendu en
Vitest). La marge des éclats est mesurée par A ; sous 70 s, un quatrième éclat (plan du lot § Risques).

## Critère de fin
- [x] Une demande de contact et une candidature déposées sur `staging`, en file (`pending_review`), lues par leur
      auteur, absentes de la projection de l'autre partie — preuve : sortie du script de 09 collée dans `run.md` § Mesures de clôture.
- [x] P5 en table, appliqué et journalisé — preuve : L4B-T1 vert (`pnpm check`, CI 51185435090) ; clé `contact_request_max_active_per_advertiser` lue par le dépôt sur `staging` (compteur de la marque, `0418` appliquée).
- [x] Brouillons purgés à la fermeture et à 30 jours — preuve : L4B-T3 vert, tâche de purge du worker (`0418`) ; bord « 30 j moins une minute » : L4BT-3, avant production.
- [x] Écrans conformes à la maquette validée en F — preuve : `captures/` (20 PNG, cinq écrans, FR et EN, 375 et 1 280). AA et clavier non couverts automatiquement : L4BT-4, avant production.
- [x] Aucun montant ni taux — preuve : T16 vert, `expectNoPrice` dans L4B-E1 ; `grep` des clés de `introductions.json` (FR, EN) : seules `rateLimited` (débit) correspondent.
- [x] `pnpm check` puis `pnpm test:e2e` verts ; CI verte, éclats sous 7:30 — voir `run.md` § Mesures de clôture (rouges isolés d'environnement, verts rejoués seuls ; CI 51185435090 verte, éclats au plus 6:33).

## Écarts, décisions ouvertes, risques
- **P5 (`13` Q9)** : **10 demandes actives par marque** (en file ou validées non révélées), symétrique de P1, en
  table, journalisé, message nommant le plafond sans offre payante. Confirmé par le fondateur le 2026-12-22.
- **P14** : U dessine les cinq écrans, acceptation de L4D comprise (fondateur, 2026-12-22) ; F les fait valider. Les
  écrans 05 à 08 attendent F. Consigne du fondateur : « inspire-toi de la maquette `proto-messagerie-3-ecrans.html`
  pour les conversations ».
- **EC-L4B-1** : `11` CA56 (accusé par e-mail) : le rendu des e-mails de mise en relation vient avec L4D
  (`template_not_supported`) ; L4B rend l'accusé à l'écran seulement, l'e-mail est remis à L4D (fondateur, 2026-12-22).
- **EC-L4B-2** : M5 « depuis la sélection » (plusieurs créateurs, `17` §4.5) n'est pas dans le plan de L4B ; A dit si
  la porte le permet sans changement, sinon remis à L4K.
- **Risques** : D45 (projection, état de paire RG53, erreurs) ; consentement CGU (05, 06) ; `0407` (1 319 lignes) ne
  se recrée pas en entier : 01 remplace la seule fonction touchée.

## Revue
(rempli par `/jalon-run` : L4BT-n, L4BS-n, une ligne chacun)
- L4B-R (2026-12-22, `da8851fb^..89701b28`, CI verte) — `testeur` : prêt à livrer sous réserve, aucun bloquant, 2 jalon
  (`fix-1`). `expert-cybersecurite` : non bloquant pour `main` et `staging` (D71), **veto explicite sur `production`
  tant que L4BS-1 n'est pas corrigé (`fix-2` arbitrage, `fix-3` correctif) ou arbitré par le fondateur**.
- L4BT-1 — **JALON** (`fix-1`) — ligne T14.1 à T14.5 : plancher 12, mais 9 tests seulement portent un titre T14.x (5
  dans `introductions-member-reads`, 4 dans `introductions-member-routes`). Le plancher est une promesse de revue, un
  test non titré est invisible à `case-floors`. Correctif : titrer T14.x les tests qui couvrent déjà les routes liste,
  détail, retrait, compteurs et paire, ou ramener le plancher à ce qui est titré.
- L4BT-2 — **JALON** (`fix-1`) — L4B-E1 (« 2 parcours ») contre `apps/web/e2e/case-floors.ts` (plancher 1) : un seul
  test série couvre les deux dépôts ; écart noté dans `run.md` (EC-L4B-09-1), pas dans l'annexe. Correctif : réécrire
  la ligne en « 1 test série, 2 dépôts ».
- L4BT-3 — avant production — purge à 30 jours testée à 29 j et 31 j seulement (`0418` l. 1008, 1070, 1078 ; T3
  l. 1232) : ajouter 30 j moins et plus une minute dans L4B-T3.
- L4BT-4 — avant production — 375 px, anglais, clavier et AA non couverts automatiquement sur M5, C6, C7, C8, M6 : spec
  courte à 375 px FR/EN avec axe et clavier, ou « non couvert » explicite ici ; captures 375/1 280 FR/EN attendues à la
  clôture.
- L4BT-5 — plus tard — course de l'autosave (`use-application.ts` l. 244-283 et 320-338, `0418` l. 822-905) : un
  `saveDraft` en vol pendant l'envoi peut recréer un brouillon avec le texte jusqu'à la purge ; refuser l'enregistrement
  en base si une candidature active existe, ou faire attendre l'envoi.
- L4BT-6 — plus tard — retrait de place P5 par effacement de compte non titré dans T1 ; CA36 sans cas au niveau route.
- L4BT-7 — plus tard (renvoi sécurité, = L4BS-3) — `repository.ts` l. 212 : `delete` direct sur
  `matching.application_drafts`.
- `testeur`, mutations annulées : toutes rougissent (P5 retiré de la porte, filtre C(18), libellé 3 distinct du 2).
  Bords couverts sauf « brouillon à 30 j moins une minute » (L4BT-3). Exécuté : 107 tests web verts (35 + 23 + 29 + 20) ;
  suites base et e2e non rejouées (lecture) ; e2e mesuré 6,7 s sur le budget de 20 s.
- L4BS-1 — **JALON, veto `production`** (`fix-2` arbitrage, `fix-3` correctif) — oracle (invariant 2, C(18)) : une
  marque peut savoir qu'un créateur a postulé avant validation, et le créateur qu'une marque l'a demandé. La porte
  `open_member_introduction` rattache une soumission à la mise en relation ouverte par l'autre partie sur le même
  triplet (`0418` l. 578-591, mode `queued`) : ce rattachement ne prend aucune place dans les plafonds (P5 `0418`
  l. 187-189 ; P1/P2 `0402` l. 731-733 ; `modele.md` §1 « Rattachement… jamais comptés ») et ne se retire pas
  (`withdraw_introduction` n'accepte que l'initiateur, `0407` l. 967-974, le rattaché reçoit 404). L4AS-2 l'avait
  relevé ; L4B le rend visible : `GET /v1/me/counters` (`routes.ts` l. 313-320), compteurs C8 et M6, bouton « Retirer »
  proposé au rattaché (`applications-view.ts` l. 84-86, `requests-view.ts` l. 63-70) qui répond « gone », et L4B-T1
  (`introductions-brand-cap-counters-drafts.test.ts` l. 679-727, `afterBoth: null`) fige ce comportement.
  Scénario marque : `POST /v1/me/contact-requests {creatorAliases:[A], campaignId:X}` répond `submitted` dans les deux
  cas ; `GET /v1/me/counters` (P5 immobile) ou le retrait (404 si rattaché, 200 si créé) révèle si A a une candidature
  en file sur X ; 10 requêtes/min/adresse, la sonde positive ne consomme rien. Scénario créateur : A postule à X alors
  que B l'a déjà demandé : le compteur ne bouge pas et « Retirer » échoue ; A apprend la demande de B avant validation
  et ne peut pas retirer (RG76). Impact : fuite de l'existence d'une file pour une paire (y compris refusée par le
  commercial), D45 contourné, levier de négociation hors plateforme (critère de rejet). Probabilité moyenne.
  Correctif : migration `0420`, arbitrée par `architecte` dans `modele.md`, deux options : (a) la soumission rattachée
  prend la place de son auteur (P5, ou P1 et P2) par le même `UPDATE` conditionnel sous verrou et la rend avec la mise
  en relation ; le rattaché peut retirer et son retrait ferme la mise en relation comme celui d'un initiateur
  (~1,5 j) ; (b) aucun rattachement entre types différents avant décision : une entrée de file par origine, liées pour
  le commercial (~2 j, touche l'index de paire active et D45). Dans les deux cas : inverser L4B-T1 l. 679-727 et
  ajouter un cas T14 « rattaché ». À défaut, le fondateur accepte explicitement le risque.
- L4BS-2 — avant production (dans `fix-3` si `fix-2` le règle) — quand la marque retire la demande sur laquelle le
  créateur s'est rattaché, elle clôt la candidature et consomme sa tentative P4 (`0418` l. 522-537) : le créateur ne
  peut plus jamais postuler à X (`application_attempt`, `cap_reached`, `member-reads.ts` l. 221-231). Correctif : ne pas
  compter en P4 une tentative close par l'autre partie (L4BS-1 (b) règle aussi ce cas).
- L4BS-3 — plus tard — `repository.ts` l. 207-218 : `DELETE … RETURNING` direct sur `matching.application_drafts`
  (contredit `routes.ts` l. 17-18) : porte `discard_application_draft(uuid)` ou commentaire corrigé.
- L4BS-4 — plus tard — les formats d'une candidature ne sont pas rapportés au terrain commun campagne/profil dans
  `apply()` (`introductions.ts` l. 135-159 ; porte `0418` l. 409-426), alors que le brouillon l'est (`member-reads.ts`
  l. 333-350).
- L4BS-5 — plus tard — aucun débit par adresse sur `GET /v1/me/introductions[/:id]` et `POST …/withdraw`
  (`member-rate.ts` l. 46-58) : ajouter 60, 60, 30.
- L4BS-6 — plus tard — `influx_intro_owner` a `SELECT` sur tout le payload des instantanés (`0419` l. 79-90), seul le
  titre est servi : exposer le titre seul.
- L4BS-7 — à surveiller (risque accepté, `modele.md` §5) — RG65 grise une campagne pleine dans le fil : le créateur voit
  P3 atteint.
- `expert-cybersecurite`, vérifié sans écart : T14 sur les neuf routes ; oracles exclus (P5 jugé après l'appelant et
  avant la cible, `unavailable` confondu, `read_pair_state`, projection enrichie) ; coordonnées jamais stockées,
  journalisées ni servies ; T16, aucun montant ni taux ; purge limitée aux brouillons ; RLS forcée sur
  `contact_request_quotas` ; CGU non pré-cochées et versionnées ; aucune clé Supabase côté web ; script `--file` refuse
  la production.
- Reliquats L4A : L4AS-8 levé par `0418` ; L4AS-1 sans écart sur `introductions_of` (`0412`), mais
  `reject_introduction` et `export_document` non relus : **veto `production` ouvert pour ces deux fonctions**.
- **I-4** — attestation prête pour le commit à part de la clôture (non créé ici) : `security-reviewed: 2026-12-22 covers
  b9c72a34da7d13d77211b24ac23c15eed8824e4c 446fcd7c17dc6bf8ad7fb004ff1b82915243eadc
  b693db0bdd3d3890184d3464c89bb674af35af4f ec07301394261cbd2ca82091f8d80b643b0066e1
  7e76bbc9ef78a82ecb5ebaf82d4defe13eeaa1e5 c7798f54e0a174fc8d68f8f1b6a8be42a7e0f485
  4e052689fb57ec6594bd8955d4ab824ee4653163 11c19bec804ad9cb12791ba71d739819d75b2bfe
  89701b28024ea11a568376f09a34e15c4ed098c1 8ad97f1b7f9aa9554e770086127a7688f67c5c8b
  231b8944cfcc40195f8afc1b01e07f9897d86c57 faf40210289cb2b9891e88834f5ee936d4885ef3`. Elle couvre la revue faite et
  ne lève pas le veto L4BS-1 ; le commit de `fix-3` aura sa propre relecture `expert-cybersecurite` avant `production`.
