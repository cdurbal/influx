# L4I-A — arbitrage : P11 (antivirus, taille), stockage, modèle des documents
Grilles `architecte`, `expert-cybersecurite` (**veto**, `12` Q5, `03` E1-11), `expert-database`. Aucun code ;
écrit `l4i/modele.md`, 8 Ko au plus.
**Tranches :** `12:528-604` · `04:3910-4040` · `04:4545-4593` · `04:4612-4627` · `03:702-720` · `03:1823-1833` · `18:645-668` · `15:324` · `12:779-815` · `D90` · `D112+`
**Code :** `platform/storage.ts:30-75`, `platform/images.ts:40-280`, 0242 (compartiment, clé), `0405:120-160`,
`0440:80-95`, `0435:341-420`, `0434:263-400`, `profiles/creator/routes.ts:425-473`.
**Livrer :** `modele.md`, `## 1.` à `## 9.`, « Décision » puis « Motif » :
1. **P11 antivirus** : avis signé `expert-cybersecurite` (accepté, sous conditions vérifiables, refusé).
2. **P11 taille** : 10 Mo (RG68) contre 8 Mio (relais) ; `byte_size` reçu ou stocké ; quotas par jour (E1-10).
3. Stockage : compartiment R2 neuf ou existant, clé (T9.3, T9.9), ligne puis objet, orphelins.
4. Tables : `documents` (§5.7.2), libellés, motifs de refus, `document_downloads` sans URL ; plafond ; RLS par canal.
5. Portes : dépôt (membre, agent), lecture, contrôle unique, mise à disposition, lecture non participante (C(24)),
   téléchargement journalisé avant service, fil clos.
6. `document.available`, `document.shared` : paramètres, non-lus, activité, notification sans libellé.
7. File 11 : `backoffice.queues`, SLA, alerte de dépassement, prise exclusive.
8. Routes, erreurs, débits, `nosniff`, `Content-Disposition` ; migrations libres (après 0443) ; I-4 de 01 et 02.
9. Questions pour F, mot pour mot, options, recommandation, effet ; « aucune » sinon. Y vont : veto refusé, risque
   résiduel renvoyé au fondateur, compartiment à créer sur `staging` ou `production`.
**Ne pas toucher :** aucun code ; journal de L4G ; détecteur de L4H.
**Arrêt si :** le veto est refusé ; une option exposerait le nom d'origine ou l'existence d'un dépôt à l'autre partie.
