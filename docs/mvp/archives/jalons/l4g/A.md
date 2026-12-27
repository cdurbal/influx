# L4G-A — arbitrage : lecture journalisée, gestes, supervision, P8, P9
Grilles `architecte`, `expert-database`, `expert-cybersecurite` (P8, X1, X3), `product-owner` et
`expert-paiement-facturation` (P9). Aucun code. Écrit `l4g/modele.md` (8 Ko au plus).
**Tranches :** `03:1378-1517` · `12:244-310` · `12:439-515` · `12:1321-1350` · `12:1652-1680` · `12:1143-1148` · `04:3732-3834` · `04:4326-4370` · `17b:1030-1175` · `18:529-556` · `15:250-262` · `D112` · `D113`
**Code :** `0404:1-80`, `0404:188-226`, `0405:600-640`, `0433:688-1000`, `archives/jalons/l4f/modele.md`,
`periodic.ts:1-60`, `backoffice/alerts.ts`, `expected-rights.ts:8970-9060`.
**Livrer :** `modele.md`, `## 1.` à `## 9.`, « Décision » puis « Motif » :
1. `read_conversation()` : canal, motif, commentaire, écran, `read_session_id`, pagination (forme de 0433) ;
   `access_reasons` (9 codes) ; X1 sur `messages` et `conversations` (droit par colonne de 0404, assertion, lecteurs).
2. Liste et en-tête : « À répondre », non-lus par espace, dernier message sans extrait, montant ou non (D78).
3. Envoi d'agent (porte ou politique de 0405, idempotence, plafonds) ; curseur d'agent.
4. Gestes, ajout d'un agent : portes, motifs, messages système ; **P9** écrit.
5. Journal et classement X4 journalisés (T5.7, `15` RG23) ; seuil RG61 en table, code d'alerte.
6. X3 sur Supabase hébergé (droit du worker), forme, alerte ; archivage à 90 jours.
7. Routes, codes, débits ; écrans, chemins, entrées « Lire ce fil (lecture journalisée) ».
8. **P8** : avis `expert-cybersecurite` ; numéros de migration libres ce jour ; I-4 de 01 à 04.
9. Questions pour F, mot pour mot dans `F.md` (options, recommandation, effet) ; aucune : `F.md` le dit.
P8, P9 : `lot4-plan.md` à jour.

**Ne pas toucher :** aucun code ; portes et réponses membres de 0433, 0434.
**Arrêt si :** une forme exige un `SELECT` d'agent sur `messages` ; un écran lit un droit que X1 retire sans porte
de remplacement.
