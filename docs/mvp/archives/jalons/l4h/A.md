# L4H-A — arbitrage : détection, signalement, blocage (P10), alertes, I-3
Grilles `architecte`, `expert-database`, `product-owner` (P10), `expert-matching` (N2, N3), `expert-cybersecurite`.
Aucun code ; `l4h/modele.md`, 8 Ko au plus.
**Tranches :** `12:351-438` · `12:592-643` · `12:877-905` · `12:966-985` · `12@RG140` · `18:1145-1195` · `18:1226-1268` · `04:3365-3425` · `04:3828-3880` · `04:4386-4430` · `03:510-525` · `03:675-700` · `03:1300-1316` · `10:396-412` · `15:584-600` · `15@RG69` · `D30` · `D112` · `D113`
**Code :** 0130 (alertes), 0317, `0405:243-330`, `0433:1000-1180`, `0436:689-800`, `0006:189-235`, `0006:398-560`,
`periodic.ts:1-60`, `platform/internal-email.ts`, `04:5376-5378`, `17:1299-1330`, `17b:587-640`, `17b:1115-1125`.
**Livrer :** `modele.md`, `## 1.` à `## 9.`, « Décision » puis « Motif » :
1. Détecteur : `packages/domain`, version, contexte de marque N2, N3 (source en base) ; corpus (format, chemin,
   empreinte des cas figés) ; type de l'« invitation à changer de canal ».
2. Contrôle préalable et envoi : indicateurs non forgeables ; détections passées aux portes 0433, 0436.
3. `contact_detections` : classement, lecteurs (admin seul sur un message d'agent).
4. `alert_closure_reasons`, `alert_instances` ; AL9, AL11, alerte de blocage (RG87) ; destinataires.
5. `report_reasons`, `reports`, file 10, SLA, plafond en table, C(27), administrateur unique.
6. **P10** : qui bloque et lève, `block_reasons` par côté, information de la partie bloquée, recours ; effet dans
   `assert_message_writable` ; `blocage_impose`, `suspension_de_compte` (Lot 5).
7. I-3 : tâche, droits du worker (P7), destinataire, contenu de l'e-mail, AL36.
8. Routes, codes, débits ; écrans, chemins ; migrations libres ce jour ; I-4 de 02 à 04.
9. Questions pour F, mot pour mot (`F.md`).
P10 : `lot4-plan.md`.
**Ne pas toucher :** aucun code ; exclusion de 0317, 0319 ; journal de L4G.
**Arrêt si :** un indicateur ne tient que par la parole du client ; le texte détecté est recopié.
