# L4C-A — arbitrage : formes de base, d'API et d'écran de L4C
Grilles `architecte`, `expert-cybersecurite`, `product-owner`. Aucun code. Écrit `l4c/modele.md` (6 Ko au plus).
**Tranches :** `docs/mvp/archives/jalons/l4a/modele.md#2.` · `docs/mvp/archives/jalons/l4a/modele.md#3.` · `docs/mvp/archives/jalons/l4a/modele.md#7.` · `13:304-441` · `13:874-926` · `11:667-746` · `17b:652-774` · `13@RG83` · `D78` · `D109`
**Code :** `0401:690-730`, `0409:60-200`, `0410:260-560` ; `backoffice/team-selection-queue/repository.ts`,
`queues-overview-routes.ts:1-60`, `queues/entry-alerts.ts`, `identity/backoffice-session.ts:140-200`,
`search/identified-search/routes.ts`.
**Livrer :** `modele.md`, `## 1.` à `## 9.`, « Décision » puis « Motif » :
1. Liste et compteurs de la file 8 : porte ou RLS ; RG35 ; libellés S-7 (jamais nom réel, pseudo, coordonnée) ;
   hors délai en tête ; pagination bornée (RG109.8) ; filtres.
2. Dossier : source de chaque bloc RG32 ; retraits D78 ; alertes RG33 tenues et leur source ; historique (RG84) ;
   `introduction.reviewed` seul au journal.
3. Second agent en lecture seule (RG29) : ce qu'il voit, ce qu'il journalise.
4. Mesures RG107, RG98 : liste, fenêtres, fonction ; A10 mesuré ou alerté.
5. Alertes A1 à A3, escalade J+1 (D49) : mécanisme des files existant ou nouveau.
6. Routes, corps, codes (409 au titulaire, 403 R, `reveal_confirmation_required`), une erreur confondue ; T15.
7. Réattribution : candidats servis, motifs, après révélation.
8. Écran : écrans 5, 16, 4 et `17b` §3.1 suffisent, ou maquette ⇒ ligne `fondateur` avant 04.
9. Migration `0421`, I-4 ; marge e2e (éclats du dernier run vert de `main`, à défaut `l4b/run.md`) contre 7 min 30.

**Ne pas toucher :** aucun code ; `13`, `17b` : une ligne de renvoi par écart D78.
**Arrêt si :** il faut réécrire une fonction de L4A ou L4B ; une forme expose une identité non révélée sans journal.
