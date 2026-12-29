# L4J-A — arbitrage : P12, responsable et file, portes élargies, montants, récapitulatif
Grilles `architecte`, `expert-database`, `product-owner` (P12), `expert-cybersecurite` (**veto**, RG164 à RG166).
Aucun code ; `l4j/modele.md`, 10 Ko au plus.
**Tranches :** `12:1632-1794` · `04:4502-4549` · `04:4595-4632` · `03:700-718` · `03:506` · `15:310-326` · `17b:1157-1175` · `20:300-325`
**Code :** en-têtes de 0404 (584-650), 0405, 0433 à 0437, 0440, 0442, 0445 (740-990, 1298-1310) ;
`conversations/contact-check.ts` ; `packages/domain/src/messaging/` ; maquette
`docs/audit-ux-ui/prototypes/assets/messagerie.js` (115-160, 215-290, 326-330).
**Livrer :** `modele.md`, `## 1.` à `## 9.`, « Décision » puis « Motif » :
1. **P12** : RG148 (un seul non clos, geste qui ramène) ; RG152 (signal à 12 mois : mécanisme, destinataire).
2. Responsable : où il s'écrit, RG149 à l'ouverture, file `15` n° 16 (code, SLA, verrou, prise = participant),
   départ du seul agent.
3. `open_direct()` : signature, appelants, retour de l'existant, message système, registre.
4. Portes à élargir (0433, 0434, 0436, 0437, 0440, 0442, 0445) et ce qui ne change pas ; scinder 03 au-delà de six.
5. Montants : règle RG166 (devises, séparateurs, normalisation, CA90), code TypeScript et SQL, corpus partagé ;
   `private_amount_source()` et les canaux de RG162.
6. Avertissement : jeton (modèle `contact-check.ts`), 409, RG163 face à L4H (agent jamais averti d'une coordonnée),
   `amount_warning.overridden` dans la transaction de l'envoi.
7. Récapitulatif : tables, déclencheurs, portes, paramètres servis aux membres (EC-L4F-01-7), refus d'un montant,
   préremplissage depuis la campagne.
8. Routes, erreurs, débits, numéros de migration (après 0446), I-4 de 02 à 05 ; écrans selon la maquette.
9. Questions pour F, mot pour mot, options, recommandation, effet ; « aucune » sinon.
**Ne pas toucher :** aucun code ; journal de L4G ; détecteur de L4H.
**Arrêt si :** veto refusé ; une option ferait lire à un membre un agent non participant, un montant ou une alerte.
