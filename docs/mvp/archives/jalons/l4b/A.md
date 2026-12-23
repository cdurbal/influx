# L4B-A — arbitrage : formes de base et d'API de L4B
Grilles `architecte`, `product-owner`. Aucun code. Écrit `docs/mvp/jalons/l4b/modele.md` (6 Ko au plus).
**Tranches :** `docs/mvp/archives/jalons/l4a/modele.md` · `11:522-570` · `11@RG52` · `11@RG65` · `09@RG8` · `13:1589-1589` · `10:620-655` · `04:3274-3305` · `supabase/migrations/0402_matching_submissions_and_caps.sql:40-70`
**Code :** `0407_matching_open_introduction.sql:242-627`, `0412:79-263`,
`0408` l. 480-500, `0317:292`,
`maintenance/periodic.ts:1-40`.
**Livrer :** `modele.md`, sections `## 1.` à `## 9.`, « Décision » puis « Motif » :
1. P5 : 10 demandes actives par marque (fondateur, 2026-12-22), clé, compteur, états comptés, place rendue ; une seule
   fonction remplacée (`0418`).
2. Lecture des compteurs par leur titulaire : fonction, forme de la réponse, refus.
3. Purge des brouillons : `expires_at` ou `updated_at`, clé de durée, tâche du worker, campagne fermée (pas « en
   pause »), journal.
4. Projection membre : alias du créateur pour la marque, titre de campagne et nom commercial de la marque pour le
   créateur, campagne close comprise ; fonction remplacée ou enveloppe (`0419`).
5. RG65 et RG8 : où le fil filtre « candidatures closes » ; lecture « en pause » par le seul candidat.
6. État d'une paire pour RG53 (en file, en relation, marque dépubliée) sans rien apprendre de l'autre partie.
7. Routes : chemins, corps, codes, une erreur confondue ; détection de coordonnées au serveur (réutiliser
   `apps/api/src/domains/backoffice/queues/entry-alerts.ts`), jamais stockée.
8. EC-L4B-2 : M5 depuis la sélection, possible tel quel ou remis.
9. Marge e2e : trois éclats du dernier run vert de `main` (`gh run view`) contre 7:30 ; quatrième éclat ou non.

**Ne pas toucher :** aucune migration, aucun code ; `13` Q9 se clôt dans le texte de `13` (une ligne), rien d'autre.
**Arrêt si :** un point exige de réécrire une fonction de L4A hors des remises ; une
forme révèle à une partie un acte de l'autre.
