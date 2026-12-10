# RUG-fix-7 — `feat(db): the photos of a campaign, three at most, under RLS`
Grille `expert-database`. Skill : `supabase-schema`.
**Décision du fondateur (2026-12-08) :** « Photos : jusqu'à 3, facultatives, même stockage (R2) et même contrôle que les
visuels des créateurs… » (annexe § Recette du fondateur (F1), mot pour mot) ; lectures (b), (c). Lève les invariants 2 et
5 de la fiche pour cette ligne.
**Lire :** annexe § Recette du fondateur (F1) ; `decisions-detail.md` § D99 ; `09` RG45 amendée ; `0242` l. 1-108,
145-211, 311-500, 719-790, 936-1408, 1469-fin (modèle : clé générée, quotas, créneau, rétention, portes, purge) ;
`0205` ; `0303` l. 563-593 (gel) ; `0306`, `0310` (export, effacement) ; migration de fix-5 ; `23` l. 257-306.
**Livrer :**
- migration relue : `campaigns.campaign_photos` (campagne, position 1 à 3, clé `campaign/<photo>.webp` générée par la
  base, taille, dimensions, état de dépôt au modèle de 0242, dates) ; RLS forcée ; portes de la marque au modèle de
  `begin_portfolio_upload` et suivantes : début (3 places, quotas journaliers et créneau partagés), pose, abandon,
  retrait ; écriture en brouillon et refusée seulement (gel de 0303) ; ordre de dépôt, le retrait compacte ;
- stockage : **compartiment `portfolio` réutilisé** (décision (d)) ; clé `campaign/<photo>.webp` : ni compte, ni marque,
  ni campagne dans la clé, aucune collision possible avec `<compte>/<visuel>.webp` ; quotas et créneau du seau
  `portfolio`, sans valeur neuve dans `storage_quotas_bucket` ni dans `operational_settings` ;
- campagne retirée (fix-5) ou effacée : photos retirées, objets purgés par la purge de 0242/0205 (même rétention) ;
  export : photos listées sans clé ; aucun droit créateur ni agent ici (fix-9) ;
- une note datée D99 dans `04` §5.4 ;
- db-tests : 4e refusée ; campagne soumise, publiée, retirée ou d'une autre marque refusée ; quotas, créneau ; retrait,
  purge ; export ; effacement ; rôles sans droit (T2) ; planchers relevés.
**Ne pas toucher :** API, contrats, web ; `campaign_creator_view()` et l'instantané (fix-9) ; RG3.
**Prouver :** toute la suite base `pnpm --filter @influx/api test:db -- --reporter=dot` ; `pnpm check:fast`. I-4 dû
(table, politiques, portes, `GRANT`).
**Arrêt si :** un rôle `BYPASSRLS` ou un droit direct sur la table est nécessaire ; une politique créateur ou agent est
requise ici ; la purge de 0242 ne peut servir sans changer son contrat ; un compartiment ou une valeur de quota neufs
semblent nécessaires (question au fondateur).
