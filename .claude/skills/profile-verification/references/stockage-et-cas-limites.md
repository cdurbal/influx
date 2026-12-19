# Stockage, effets du badge, cas limites, questions ouvertes

> Extrait de la skill `profile-verification`, lu à la demande.

## Étape 8 — Stockage des pièces et publication

### Stockage

24. Les pièces vivent dans un **compartiment privé**, séparé des données de profil.
25. **Règle non négociable : une pièce de vérification n'est jamais accessible à un annonceur, dans
    aucun cas** — y compris à sa demande, y compris via un commercial, y compris « juste pour
    rassurer ». Ce qu'INFLUXX transmet, c'est son constat, pas la pièce.
26. **Tout accès d'un agent à une pièce est journalisé** (cf. `backoffice-ops`).
27. **Conservation bornée** : durée écrite, suppression à l'échéance. Une pièce périmée n'a plus
    de raison d'être conservée. Modélisation avec `supabase-schema`, durée validée par
    `expert-conformite-rgpd`.

### Ce qui est publié, ce qui ne l'est jamais

| Publié | Jamais publié |
|---|---|
| Le niveau et le réseau concerné | **Les pièces**, sous aucune forme |
| **La date de vérification** | Le nom de l'agent vérificateur (interne uniquement) |
| Les valeurs constatées **en tranches** | Les valeurs exactes |
| L'état « à rafraîchir » | L'écart déclaré / constaté (interne, signal commercial) |

28. Les valeurs sont publiées **en tranches, jamais en valeurs exactes** — c'est aussi une
    exigence de la recherche anonymisée (cf. `matching-spec`).

---

## Étape 9 — Effet du badge sur le produit

Un badge qui ne sert à rien ne sera jamais demandé, et l'effort de vérification sera perdu. Ce que
le badge doit débloquer :

29. **Facette de recherche** côté marque et côté commercial.
30. **Campagnes réservables aux profils vérifiés** : c'est le levier qui rend le badge désirable et
    qui finance l'effort de vérification.
31. **Exclusion des non-vérifiés de certaines propositions INFLUXX**, à la main du commercial.
32. Affichage du badge partout où un profil apparaît : résultat de recherche, fiche, en-tête de
    conversation, candidature.

⚠️ **Tension à arbitrer** : réserver des campagnes aux profils vérifiés augmente la valeur du
badge mais réduit le vivier au démarrage, ce qui heurte D38 (masse critique avant d'ouvrir la
recherche). Question ouverte n° 4.

---

## Étape 10 — Données de tiers, et cas limites

### Les captures d'audience contiennent des données de tiers

Une capture d'un espace analytique montre presque toujours autre chose que des chiffres : noms de
commentateurs, messages, miniatures, visages, parfois des messages privés.

33. **Instructions de capture explicites** données au créateur au moment du dépôt : que montrer,
    que masquer, comment recadrer.
34. **Refus des pièces trop larges** : c'est un motif de refus à part entière (« pièce non
    conforme aux instructions de capture »), pas une tolérance.
35. L'agent qui constate une donnée de tiers inutile **demande une nouvelle pièce** et ne conserve
    pas la première.
36. Base légale, information des personnes et durée de conservation : **validation
    `expert-conformite-rgpd` (veto)** avant la mise en ligne du Lot 2.

### Cas limites

| Situation | Comportement attendu |
|---|---|
| **Compte partagé** entre plusieurs personnes | « Compte vérifié » refusé : la propriété n'est pas établie pour une personne identifiée. Renvoi vers le cas agence |
| **Compte géré par une agence** | Hors périmètre MVP (agences et multi-utilisateurs exclus) : refus avec motif dédié, demande inscrite pour la V2 |
| **Changement de pseudo** après vérification | Le badge reste, l'ancien et le nouveau pseudo sont conservés en interne, le commercial est alerté ; nouvelle preuve de propriété exigée si le doute persiste |
| **Chute brutale d'audience** | Le badge n'est pas retiré (il constate une date passée), mais l'écart alimente une alerte interne ; le rafraîchissement anticipé peut être demandé |
| **Créateur mineur détecté** | **Arrêt immédiat de la procédure**, aucun badge, compte traité selon D15 (mineurs exclus au MVP), escalade à un administrateur, journalisation |
| **Soupçon de faux abonnés** | Aucun outil de détection au MVP : le badge **ne dit rien** sur ce point. Le soupçon est une note interne et une alerte au commercial, jamais une mention publique |
| **Compte supprimé ou fermé** après vérification | Retrait immédiat du badge, motif typé, notification |
| **Nouvelle demande après refus** | Autorisée, avec un délai minimal entre deux demandes ; l'historique des refus est conservé et visible de l'agent |
| **Deux demandes simultanées** sur le même profil | Verrou, une seule prise en charge (cf. `backoffice-ops`) |
| **Pièce déposée dans la mauvaise langue** | Acceptée si lisible ; la langue n'est pas un motif de refus |

---

## Questions ouvertes

| # | Question | Arbitre |
|---|---|---|
| 1 | **D34 — libellé exact, niveaux et durée de péremption** ; relecture juridique du libellé avant affichage | `product-owner` + `expert-conformite-rgpd` + juriste |
| 2 | **Données de tiers dans les captures** : base légale, instructions, durée de conservation des pièces | `expert-conformite-rgpd` (**veto**) |
| 3 | **Détection de faux abonnés** : acquérir un outil tiers ou assumer durablement que le badge ne dit rien sur l'authenticité | **Fondateur** |
| 4 | **Campagnes réservées aux profils vérifiés** : levier de désirabilité en tension avec D38 (masse critique) | `chef-de-projet` + **Fondateur** |
| 5 | Durée de validité du code de propriété et délai de grâce après péremption | `product-owner` + `expert-ux` |
