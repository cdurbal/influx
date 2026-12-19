# Statut juridique, conservation, cas limites, questions ouvertes

> Extrait de la skill `messaging-spec`, lu à la demande.

## Étape 9 — Statut juridique, conservation et suppression

32. **Les échanges ne sont pas des correspondances privées : ce sont des échanges hébergés et
    supervisés.** Cette qualification doit figurer dans les CGU **et** être rappelée dans le
    produit avant le premier message, pas seulement dans un document que personne n'ouvre.
33. L'information doit couvrir : la présence permanente d'un commercial nommé, la possibilité de
    lecture par un autre agent INFLUXX, la journalisation de ces lectures, et la durée de
    conservation.
34. **Validation obligatoire par `expert-conformite-rgpd` (veto) et par un juriste** avant la mise
    en ligne. Une supervision non annoncée est une supervision illicite.

### Conservation et suppression de compte

35. **Hypothèse conservatrice retenue, à faire valider** : une demande de suppression de compte
    entraîne une **suppression logique et l'anonymisation des données personnelles** du demandeur,
    mais **la conversation, l'affaire et le journal sont conservés sous forme pseudonymisée**, au
    titre de la constatation, de l'exercice et de la défense de droits en justice.
36. **Cette conservation doit figurer dans la politique de confidentialité dès le Lot 1.** Sans
    mention explicite, le droit de conserver la preuve n'existe pas — et le dispositif
    d'intermédiation perd son fondement.
37. La durée de conservation est bornée et écrite, jamais « indéfinie ».
38. Arbitre : `expert-conformite-rgpd` (**veto**), avec `expert-paiement-facturation` pour le sort
    d'une affaire en cours.

---

## Étape 10 — Traiter les cas limites

| Situation | Comportement attendu |
|---|---|
| Une partie supprime son compte | Le fil reste, pseudonymisé ; l'autre partie voit « Compte supprimé » ; le commercial est alerté ; l'affaire suit son état propre |
| Une partie est suspendue | Écriture fermée pour elle, lecture conservée, fil visible par le commercial, motif de suspension non divulgué à l'autre partie |
| Le commercial responsable est absent | Un autre agent peut lire (journalisé) et **s'ajouter** au fil, visiblement ; l'affaire peut être réattribuée (cf. `backoffice-ops`) |
| Le commercial quitte l'entreprise | Réattribution obligatoire avant désactivation du compte ; les messages passés conservent son nom |
| Conversation ouverte, aucune réponse | Relance automatique après un délai à fixer, puis mise en pause avec motif ; le silence prolongé alimente les alertes |
| Deux messages simultanés | Ordonnancement par horodatage serveur ; aucun message perdu ; affichage cohérent pour les trois participants |
| Service e-mail indisponible | **Le message existe malgré tout** ; la notification part en file et est rejouée (cf. `lead-pipeline`) ; l'échec est visible au backoffice |
| Conversation ouverte par erreur | Clôture avec motif « ouverture erronée » ; **la révélation d'identité, elle, reste** : elle a eu lieu et le journal le dit |
| Le créateur refuse après révélation | Le fil se clôt avec motif ; ce qui a été révélé reste révélé ; aucune donnée n'est « dé-révélée » |
| Une partie demande le contenu du fil | Traité comme une demande d'accès RGPD, par le backoffice, pas par un export sauvage |

---

## Questions ouvertes

| # | Question | Arbitre |
|---|---|---|
| 1 | **D39 — SLA de la file de validation** : une conversation qui met 48 h à s'ouvrir tue la négociation | **Fondateur** + `product-owner` |
| 2 | **D30 — signalement des coordonnées et interdiction des pièces jointes** : confirmer « signaler, ne pas masquer » | `product-owner` + `expert-ux` + **Fondateur** |
| 3 | **Statut juridique des échanges** et lecture par tout agent au MVP | `expert-conformite-rgpd` (**veto**) + juriste |
| 4 | **Canal de documents** décrit à l'étape 7 : périmètre, qui peut déposer, délai de contrôle | **Fondateur** + `product-owner` |
| 5 | **Suppression de compte pendant une affaire en cours** : hypothèse conservatrice à confirmer | `expert-conformite-rgpd` (**veto**) + `expert-paiement-facturation` |
| 6 | Seuils de relance, de mise en pause et de regroupement des notifications | `product-owner` + `expert-ux` |
