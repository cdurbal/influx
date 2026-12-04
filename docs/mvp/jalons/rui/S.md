# RUI-S — `docs(mvp): RUI arbitration, security`
Grille `expert-cybersecurite`. Skill : `security-rgpd-audit`.
**Lire :** fiche ; `modele-po.md`, `modele-archi.md`, `modele-ux.md` ; `E14` l. 12-21, 163-175 ; `E05b` l. 13-19,
146-169 ; `08` RG1, RG2, RG10 (l. 140-211), §I (l. 633-708) ; `18` T1 (l. 286-332), T9.9 (l. 662), TM11
(l. 1012-1020) ; `rud/modele-secu.md` l. 41-48, 99 ; `apps/web/tests/frozen-keys.test.ts`,
`fixtures/frozen-keys-rue.json` (modèle) ; locales `verification.json`, `brand-profile.json` (clés citées, `Grep`).
**Livrer :** `docs/mvp/jalons/rui/modele-secu.md`, 10 Ko au plus :
- E14-Q2 : aucune demande ni code créés par une visite ; ouverture au seul geste ; reprise sans doublon ;
- E14-Q3, RU-30 : liste exacte des clés réglementaires FR et EN gelées (affirmations, négations, mention RG10,
  mot de passe, dépôt privé, libellés « Marque vérifiée », contestation sans coordonnées) : base de RUI-T1 ;
- E14-Q5 : nom du fichier jamais envoyé (RUI-T2) ; affichage local ou non pendant l'envoi ; ce que voit le DOM ;
- page de marque : `website`, contact, identifiant de marque absents de l'URL, du DOM et des réponses lues (RUI-T3) ;
  404 unique ; une lecture du seau par affichage ; aucun lien du backoffice vers `apps/web` ;
- contestation : 1 000 caractères, aucune coordonnée, aucune pièce jointe ;
- journaux : aucune donnée personnelle de plus (D60) ;
- I-4 : commits qui exigent `security-reviewed:` (03, 05 attendus ; ajouter ou retirer, motivé) ;
- relecture de P et A : veto ou accord, une ligne par décision qui touche une demande, une pièce ou la page de marque.
**Ne pas toucher :** code ; spécifications ; décisions du fondateur.
**Prouver :** chaque point a sa ligne ; veto éventuel motivé (règle, scénario).
**Arrêt si :** veto ; une décision exige un changement serveur (RUI n'en a pas).
