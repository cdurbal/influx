# RUH-fix-6 — `test(web): search to selection by keyboard alone, and no price on every RUH screen (RUHT-8, RUHT-9)`
Grille `testeur`.
**Constat :** RUHT-8 et RUHT-9 (annexe § Revue, avant production) : RUH-T6 sans appui clavier ni focus dans
`brand-creator-search.spec.ts` ; balayage « aucun tarif » du texte rendu limité à la recherche, au profil anonyme et à
« Mon profil ».
**Lire :** fiche invariants 7, 16 ; `brand-creator-search.spec.ts` l. 160-180 (balayage, modèle) ;
`brand-creator-shortlists.spec.ts` (E09.1 à E09.3) ; `creator-preview.spec.ts` (aperçu E15.1) ;
`creator-search/use-track-gesture.ts`, `CreatorSearchScreen.tsx` (ordre de tabulation de la carte).
**Livrer :**
- RUH-T6 : un parcours au seul clavier (`Tab`, `Shift+Tab`, `Enter`, `Space`, flèches de la piste), recherche →
  pastille ou dialogue des filtres → carte → profil → ajout à une sélection ; focus visible et rendu à chaque fermeture
  (dialogue, galerie), annonce de la région ; aucun `click` ni `focus()` forcé ;
- RUH-T7 : le balayage (`€`, `EUR`, `commission`, `budget`, `tarif`, et leurs équivalents anglais) sur le texte rendu
  de l'aperçu, d'E09.1, d'E09.2 (cartes et tableau) et d'E09.3, FR et EN là où la spec tourne déjà dans les deux ;
  une seule liste de mots, partagée par les specs (`e2e/support/`).
**Ne pas toucher :** code de produit ; assertions existantes (invariant 15).
**Prouver :** `pnpm check:fast` ; `pnpm --filter @influx/web exec playwright test brand-creator-search
brand-creator-shortlists creator-preview --reporter=line` ; planchers relevés. Budget +3 s au plus (balayages greffés
aux cas existants, un cas neuf pour le clavier).
**Arrêt si :** un élément du parcours n'est pas atteignable au clavier ou perd le focus (défaut WCAG : constat avec
fichier et ligne, pas de correctif ici) ; un montant paraît (D48, D78 : arrêt immédiat).
