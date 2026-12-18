# RUK-FA — fondateur : réglage nommé dans la file des échecs (E21.1)
Type `fondateur`, **répondue : a** (fondateur, 2026-12-17 : « Ajoute le champ `setting` à l'API ») (posée par A, `modele-archi.md` §1). Seul point de RUK qui exige un champ d'API.

**Constat.** `05` RG160 point 4 : la cause d'un incident de configuration nomme le réglage manquant (liste Brevo
des annonceurs ou des créateurs, modèle Brevo, réglages ou clés Apollo). La file E21.1 lit
`POST /v1/bo/sync-failures/search` ; sa ligne (`packages/contracts/src/backoffice-actions.ts:160-170`) porte la
cause `configuration_missing`, pas le réglage. Chaque destination en a deux possibles
(`apps/api/src/domains/backoffice/sync-causes.ts:35-53`) : l'écran ne peut le déduire. La fiche du compte, elle, le
sert déjà (`syncStatusOf`, même fichier, l. 157-215).

**Question.** Comment la file nomme-t-elle le réglage manquant ?

a) **Champ additif** `setting: syncSettingSchema.nullable()` sur `syncFailureRowSchema`, rempli par le
   `syncStatusOf` que la route appelle déjà (`sync-failures-routes.ts:80-97`), nul hors `configuration_missing`.
   Un commit `feat(api)` neuf, ligne `06a` avant 06 (contrat, route, un cas de test de la route), relu par S.
   Dérogation à l'invariant 3 de `ruk-fiche.md` (diff vide sur `apps/api` et `packages/contracts`) pour ce seul
   champ ; ni route, ni migration, ni lecture journalisée nouvelle. *Recommandé.*
b) **Sans champ** : la cellule dit « Incident : réglage manquant » et la ligne mène à la fiche du compte, qui nomme
   le réglage. Écart à RG160 point 4 dans la file seule ; diff de RUK inchangé.

**Suite.** a : la séance qui consigne la réponse ajoute `06a` à `run.md` (commit, opus, high, `dev-react-node`,
prompt au gabarit de `jalon-prepare`) et l'écart à l'invariant 3 dans `ruk-fiche.md` ; 06 lit `setting`.
b : 00 consigne l'écart à RG160 point 4 ; 06 écrit la cellule et le lien.
