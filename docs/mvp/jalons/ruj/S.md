# RUJ-S — `docs(mvp): RUJ arbitration, security`
Grille `expert-cybersecurite`. Skill : `security-rgpd-audit`.
**Lire :** fiche ; F0 ; modèles P, A, B ; `rud/modele-secu.md` l. 15-62, 99-142 (archives) ; `05` RG145 ; `15` §E (RG97,
RG101) ; `BO/HomeScreen.tsx` l. 109-175 ; `BO/AccountsScreen.tsx` ; `apps/web/tests/frozen-keys.test.ts` (modèle).
**Livrer :** `ruj/modele-secu.md`, 10 Ko au plus :
- RU-30 : clés gelées de `apps/backoffice/src/messages/fr.ts` (motifs, messages, journal, double validation), base de
  RUJ-T1 ;
- **« Ce n'était pas moi » (F0 8)** : texte fait des seuls gestes existants (se déconnecter, faire désactiver le compte
  par un autre administrateur) ; pas de changement de mot de passe, il n'existe pas ; alerte vue des administrateurs
  seuls, pour toute l'équipe ;
- entrées et totaux d'un agent (invariant 8) ; S-2 dans Inscrits (invariant 9) ; mention « suspendu » ;
- version soumise en nouvel onglet : verrou, journal, `noopener`, aucun identifiant de marque dans l'adresse au-delà de
  l'entrée, site web traité selon RU-23 ;
- X1 : preuves exigées sur verrou, jeton, levée, conflit d'intérêts ;
- étendue de C62 (E05c-Q03, Q05 ; RUCS-5) ; I-4 : commits qui exigent `security-reviewed:`, motivés.
**Ne pas toucher :** code ; spécifications ; décisions du fondateur.
**Prouver :** chaque point a sa ligne ; veto motivé (règle, scénario).
**Arrêt si :** veto ; changement serveur nécessaire.
