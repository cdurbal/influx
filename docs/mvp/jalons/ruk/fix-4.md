# RUK-fix-4 — `test(web): the personal-data gestures of an administrator on a record`
Grille `dev-react-node`. **Tests seuls : aucun code d'écran ni d'API.**
**Constat :** annexe § Revue, RUKT-2 (jalon) ; nomme E06.1-CA16 (RUKT-1).
**Lire :** `E06a` §6 et §7 (l. 118-148) ; code : `BO/AccountRareGestures.tsx` l. 264-362 (`DataRequestLines`), 364-445
(`SuppressionLift`), `use-account-record.ts` l. 200-214 (`more`), `AccountActivity.tsx` ; `PW/account-record.spec.ts`
l. 185-246 ; `PW/support/account.ts` l. 152 (`dataRequestFacts`) ; `PW/support/backoffice.ts` l. 90-170, 355
(`dualControlFacts`) ; `PW/support/database.ts`.
**Livrer :** un test administrateur, à part du test existant (sa scission reste RUKT-10), sur une marque avec une
demande « mes données » ouverte, une suppression Brevo et plus de 50 événements :
- levée : un seul `POST …/brevo-suppression/lift`, motif dans le corps, issue annoncée ;
- approbation : arrivée sur `/double-validation/:id`, demande en attente du pair (`dualControlFacts`) ;
- « Événements plus anciens » : 50 de plus, bouton occupé pendant la lecture ; lignes `history.account_read` comptées
  par ouverture (RUK-T4) ;
- échec de la page suivante (500 routé) : événements déjà lus gardés, bouton de nouveau actif ;
- titre : `E06.1-CA16`, `RUK-T2`, `RUK-T4` et l'identifiant T de `E06a` §7 qui couvre ces gestes.
**Ne pas toucher :** écrans, API, assertions et planchers existants, tolérances.
**Prouver :** `pnpm --filter @influx/web exec playwright test account-record.spec.ts --reporter=line` deux fois vert ;
`pnpm check:fast` ; e2e +3 s au plus, déclaré au corps.
**Arrêt si :** « Événements plus anciens » écrit une seconde ligne `account_read` (décision à écrire : le serveur ne
change pas, invariant 3) ; `E06a` exige un message à l'échec de page (défaut à signaler, pas à masquer) ; une donnée
exige une route ou une migration.
