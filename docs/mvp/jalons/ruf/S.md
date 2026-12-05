# RUF-S — `docs(mvp): RUF arbitration, security`
Grille `expert-cybersecurite`. Skill : `security-rgpd-audit`.
**Lire :** fiche ; modèles P, A, B ; `E03a` l. 9-22 ; `E03c` l. 9 ; `E10a` l. 11-16 ; `07` §B (l. 243-378), §H
(l. 750-798) ; `06` §D (l. 330-400), §E (l. 401-464) ; `18` T1 (l. 286-332), TM11 (l. 1012-1020) ;
`archives/jalons/rub/annexe.md` l. 126-133 ; `rue/modele-secu.md` l. 79 ; `rui/modele-secu.md` (clés gelées) ;
`apps/web/tests/frozen-keys.test.ts`, `fixtures/frozen-keys-rui.json` ; locales `creator-profile.json`,
`brand-profile.json` (clés citées, `Grep`).
**Livrer :** `docs/mvp/jalons/ruf/modele-secu.md`, 10 Ko au plus :
- RU-30 : liste exacte des clés FR et EN gelées (étiquettes de couche, zone interne, consentement de marque, visage,
  « aucun tarif », badge D34, visibilité RG8) : base de RUF-T1 ;
- RUBS-4 : pour chaque champ C24 (identité légale et contact du créateur ; site et interlocuteur de la marque), la
  preuve serveur existante (fichier, cas) ou le cas `db-tests` à ajouter (RUF-T6, F0 Q8) ;
- RUBS-5 : décision de A relue ; aucun `href` ni `src` venu d'une saisie sans filtre https ;
- logo et visuels : nom de fichier jamais montré ; `data:` fait par le front ; aperçu de marque (F0 Q7) sans site ni
  interlocuteur ;
- serveur inchangé (RUF-T3) ; journaux : aucune donnée personnelle de plus (D60) ;
- I-4 : commits qui exigent `security-reviewed:` (02, 06, 08 attendus ; ajouter ou retirer, motivé) ;
- relecture de P et A : veto ou accord, une ligne par décision qui touche une donnée interne, une pièce ou
  l'anonymat.
**Ne pas toucher :** code ; spécifications ; décisions du fondateur.
**Prouver :** chaque point a sa ligne ; veto éventuel motivé (règle, scénario).
**Arrêt si :** veto ; une décision exige un changement serveur hors F0 Q8.
