# L4E-A — arbitrage : formes de base, d'API et d'écran de la proposition INFLUXX
Grilles `architecte`, `expert-database`, `product-owner`. Aucun code. Écrit `l4e/modele.md` (6 Ko au plus).
**Tranches :** `13:442-542` · `13:1229-1271` · `10:300-315` · `10@RG73` · `17b:1014-1020` · `D78` · `D84` · `supabase/migrations/0407_matching_open_introduction.sql:628-846` · `supabase/migrations/0420_matching_attached_party_takes_its_place.sql:929-1030` · `supabase/migrations/0330_search_team_selection_queue.sql:1-80`
**Code :** `0328` (porte `search.search_creators_identified`, l. 957-1100), `0330:473-560` (clôture file 9),
`0421:556-720` (fiche d'une mise en relation), `introductions/repository.ts:1-60`, `TeamSelectionDecision.tsx`.
**Livrer :** `modele.md`, `## 1.` à `## 9.`, « Décision » puis « Motif » :
1. Retrait RG63 : colonne du motif, nouvelle signature ou porte agent distincte, lecteurs (jamais un membre), registre.
2. RG64 : forme de l'autorisation d'admin (ligne consommée une fois, ou paramètre de la porte), motif, registre, D84.
3. Motif personnalisé par créateur (RG54) : forme passée à la porte ; modèles enregistrés : table par agent, ou report
   motivé (ligne `fondateur` F si c'est un choix produit).
4. G4, G5, G6 : définition exacte (statuts comptés, campagne de référence), place dans `0328`, filtres et colonnes.
5. File 9 : clôture par un lot (motif `proposed`, `proposal_batch_id`), contrôle du lot, pré-sélection depuis la
   sélection jointe (RG61.2) ou non.
6. API : routes, corps, réponses fermées, codes ; plafonds restants lus pour le panneau ; message de chaque cause.
7. Écrans : entrées (fiche de campagne, file 9, recherche sans campagne), cible de « Voir les N mises en relation »,
   lieu du retrait et de l'autorisation, cases sur la grille de cartes (D111).
8. Écarts D78 : renvois dans `13` RG61, CA35 et `17b` §3.2 (une ligne chacun, dans ce commit de modèle).
9. Numéros de migration libres ce jour (Lot 6.1 en parallèle), I-4 de 01 et 02.

**Ne pas toucher :** aucun code ; le cœur de `open_proposal_batch` reste (plafonds, causes, ordre).
**Arrêt si :** la proposition doit révéler ou servir un montant ; une forme exige un droit de table à `influx_agent`.
