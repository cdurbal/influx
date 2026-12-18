# RUK-S — `docs(mvp): RUK arbitration, security`
Grille `expert-cybersecurite`. Skill : `security-rgpd-audit`.
**Lire :** fiche ; F0 ; modèles P, A, B ; tranches « S » ; `15` l. 844-909 (§J) ; `17b` §3.13, §3.15 ;
`BO/DualControlScreens.tsx`, `ActionFeedback.tsx`, `InternalAccountsScreen.tsx`, `HealthErrors.tsx` ;
`BT/frozen-keys.test.ts` (modèle de RUJ).
**Livrer :** `ruk/modele-secu.md`, 10 Ko au plus :
- RU-30 : clés gelées des écrans du jalon (`apps/backoffice/src/messages/fr.ts` : double validation, comptes internes,
  secours, demandes « mes données », Apollo, santé), base de RUK-T1 ;
- double validation : PD1 à PD7, B-5 (mot de passe et code, E21-Q07), 60 s, justification, aucun mode dégradé pour la
  recherche (`0332`), conflit ; preuves exigées pour RUK-T3 ;
- lectures journalisées (RUK-T4) : fiche, visuel au geste, recherche, campagne ; C62 sur chaque donnée identifiée
  (RUCS-5) ; paire bloquée (RG71) ;
- E21-Q15 (adresse d'une invitation, D93 : entière), E21-Q23 (phrase de la santé), E21-Q26 (secours) : texte retenu ;
- invitation d'admin, compte de secours, refus tracé de la santé, adresse directe d'un agent (RUK-T7) ;
- I-4 : commits qui exigent `security-reviewed:` (07, 08 attendus ; autres motivés), attestation préparée pour R.
**Ne pas toucher :** code ; spécifications ; décisions du fondateur.
**Prouver :** chaque point a sa ligne ; veto motivé (règle, scénario).
**Arrêt si :** veto ; changement serveur nécessaire.
