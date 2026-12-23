# L4D-A — arbitrage : formes de base, d'API, d'e-mail et d'écran de L4D
Grilles `architecte`, `expert-cybersecurite`, `product-owner`. Aucun code. Écrit `l4d/modele.md` (6 Ko au plus).
**Tranches :** `docs/mvp/archives/jalons/l4a/modele.md#3.` · `docs/mvp/archives/jalons/l4a/modele.md#10.` · `13:549-680` · `13:759-816` · `13@RG87` · `13@RG88` · `13@RG106` · `13@RG111` · `16:804-811` · `16@RG93` · `17:2334-2468` · `D78` · `D128+`
**Code :** `0408:335-923`, `0406:60-130`, `0406:247-300`, `0419:165-232`, `0420:1033-1100`, `0401:120-140` ;
`connectors/brevo/index.ts:180-215`, `:1480-1520` ; `leads/repository.ts:480-500` ; `introductions/routes.ts:95-120` ;
`queues/entry-alerts.ts` ; maquette `ecran-23-mise-en-relation.html` (« Acceptation »).
**Livrer :** `modele.md`, `## 1.` à `## 9.`, « Décision » puis « Motif » :
1. Invitation : champs servis (RG69 n° 1 à 5, 8, 10), sans coordonnée ni montant (D78, D128) ; motif lu par l'autre
   partie (texte de l'initiateur, ou reformulation : ligne `fondateur` avant 01 si elle exige colonne et écran).
2. Acceptation : confirmation et version de CGU reçues et contrôlées au serveur (RG70, RG68, L4AS-4) ; enveloppe ou
   fonction de `0408` inchangée.
3. Profil révélé (RG76, RG77) : objets, politiques, colonnes servies à chaque côté ; jamais `10` RG79.
4. Délais en table : départ de chaque partie (aucune colonne d'invitation), J+3, J+6, J+7 ; sous-motifs RG95.
5. A4 et A8 (AL10) : mécanisme d'alertes d'état existant ou nouveau ; destinataires.
6. E-mails : rendu de chaque `intro.*`, contenu RG78, lien (détail, pas de fil avant L4F), `messageId` et statut vers
   `introduction_emails`, droits du worker ; accusé EC-L4B-1 (valeur d'enum ou `transactional_sends`).
7. Routes, corps, codes (404 unique T18 e, 409, 400) ; liste B, `other` sans commentaire (RG89 contre D128.3).
8. Écrans : chemins FR et EN, entrée « Invitations », états de `17` §7.2 ; écran 23 suffit ou ligne `fondateur`.
9. Numéros libres de migration à ce jour (Lot 6.1 en parallèle), I-4 ; écarts à consigner (`17` §7.2, RG69 n° 3).

**Ne pas toucher :** aucun code ; `13`, `17` : une ligne de renvoi par écart D78, D128.
**Arrêt si :** une fonction de `0408` doit être réécrite ; une forme sert une identité ou une coordonnée hors RG76.
