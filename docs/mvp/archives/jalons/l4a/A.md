# L4A-A — arbitrage : modèle du Lot 4 en base (`l4a/modele.md`)
Grilles `architecte` (décide), `expert-database`, `product-owner` (point 4). Skill `supabase-schema`. Aucun code.
**Tranches :** `docs/mvp/jalons/lot4-plan.md:6-25` · `03:555-641` · `04:616-675` · `04:3184-3245` · `04:4402-4465` · `04:6706-6715` · `D84`
**Écrire `modele.md` (10 Ko au plus), une décision et son motif par point :**
1. **P1** : numéros `0401` à `0411` de la fiche ; suite du lot en `0412`+, pris à l'écriture ; `04` §11.2 amendé.
2. `introductions` : verrou (patron `0215`, `claim_expires_at`), `sla_due_at` d'une proposition, FK
   d'`ownership_assignments` ; file `introductions` : 240, 480, escalade J+1 ; codes par migration.
3. Lecture membre (invariant 4) : colonnes et politiques, ou projection ; l'annonceur ne lit jamais
   `creator_account_id` (T1-R) ; lecture agent journalisée.
4. **P4** : l'autre partie s'exprime : effet si l'entrée est en file, validée ou révélée ; vaut-il acceptation
   (C(21a), RG43) ? Même partie deux fois : refus.
5. **P3** : C(21a) à C(21d) confirmées ; `13` Q5, `11` Q1 closes. `is_suspended`, version de CGU par langue.
6. D78 : aucune colonne de tarif dans soumissions et brouillons ; affaire : montants saisis, nuls.
7. RG43, RG44 : confirmation et second facteur frais du même agent (D84).
8. **P2, D112** : `kind`, déclencheurs, messages système d'ouverture ; droits d'un agent avant L4G.
9. Plafonds : clés, valeurs (`11` RG61), P2 glissant, seconde chance RG67, compteur P3 sur `campaigns`.
10. E-mails : `email_code`, charge, clé d'idempotence ; ligne non rendue avant L4D.
11. Export et effacement : actes de l'autre partie jamais exportés ; effacement en cours de cycle.

**Aussi :** P1 à P4 et la colonne « Migrations » à jour dans `lot4-plan.md`.
**Arrêt si :** un point touche `CLAUDE.md` §2, D45 à D47, D78 ou une réponse du fondateur ; le découpage casse.
