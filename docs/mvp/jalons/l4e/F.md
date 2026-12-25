# L4E — ligne F (fondateur) : écarts ouverts par le modèle

Posée par la ligne A, avant 01. **Ignorée** si `modele.md` n'ouvre aucune question produit (A le note au `run.md`).

**Question.** A recopie ici, mot pour mot, chaque question qu'il n'a pas pu trancher (attendu au plus : modèles de motif
enregistrés, RG54 ; forme de l'autorisation de renouvellement, RG64), avec les options, sa recommandation et l'effet de
chaque réponse sur les prompts 01 à 07.

**Effet.** La réponse est recopiée dans la note de la ligne, mot pour mot ; `modele.md` et les prompts touchés sont
repris avant 01.

## Questions posées par A (2026-12-25)

**Q1. Modèles de motif enregistrés (RG54) : les livre-t-on au Lot 4 ?**
- **a. Reportés** (recommandé) : le motif commun et les motifs personnels se saisissent à chaque lot ; on rouvre la
  question si la mesure F2 montre que la saisie du motif est le goulot. Effet : aucun ; `modele.md` §3 tel quel.
- **b. Une table de modèles par agent** (privés, lus et écrits par portes, aucun droit de table à `influx_agent`).
  Effet : 01 ajoute la table et trois portes (créer, lister, supprimer) ; 03 et 04 ajoutent les routes ; 05 ajoute
  une liste déroulante au panneau ; 02, 06 et 07 inchangés.
Motif de la recommandation : RG56 veut un rapprochement réfléchi ; un modèle réutilisé pousse au motif générique.

**Q2. Autorisation de renouvellement (RG64) face à D84 (« aucune double validation obligatoire en métier »).**
- **a. Un administrateur seul l'autorise, motif écrit, consommée une fois, sans pair ni réauthentification**
  (recommandé). Effet : `modele.md` §2 tel quel.
- **b. Le commercial renouvelle seul**, avec un motif personnel obligatoire pour ce créateur. Effet : 01 retire
  `proposal_renewals` et `authorise_proposal_renewal`, `declined_on_campaign` cède devant un motif personnel ;
  04 retire la route `renewal` ; 05 remplace la phrase de refus par une saisie de motif ; 07 retire l'autorisation
  de la fiche ; 02, 03 et 06 inchangés.
- **c. Seul un administrateur peut proposer à nouveau** (paramètre de la porte d'envoi, sans ligne d'autorisation).
  Effet : 01 remplace la table par un paramètre réservé à l'admin ; l'admin devient commercial responsable (RG57) ;
  05 et 07 adaptés ; les autres inchangés.
Motif de la recommandation : RG64 et CA36 exigent l'administrateur ; c'est une validation unique, pas une double
validation, et la fiche (invariant 10) la retient ; le commercial garde l'auteur de la proposition.
