# Jalon L4E — Le commercial propose une campagne à plusieurs créateurs en trois clics
> Source : `jalons/lot4-plan.md@L4E` · 2026-12-25 · Statut : à valider · Annexe : `l4e/annexe.md`

## Objectif et périmètre
Depuis une campagne publiée ou une entrée de la file 9, le commercial ouvre la recherche identifiée pré-remplie, coche
1 à 20 créateurs et envoie N propositions en trois clics (proposer, motif, envoyer), avec un compte rendu immédiat
(`13` §E, `17b` §3.2). Il retire une proposition non révélée avec un motif ; un administrateur peut autoriser un
renouvellement refusé sur la même campagne (RG63, RG64). La recherche identifiée gagne G4 à G6 (`10` RG16) ; la file 9
se clôt par une proposition au lieu de « traitée hors de l'outil » (L3GU-A4).
**Inchangé :** le cœur de `matching.open_proposal_batch` (0407 : plafonds, causes, création `approved`, registre) ;
acceptation, révélation, e-mails et relances (L4D) ; les vues membres de l'invitation (L4D), hors preuve ;
G7 (attend des données) ; e-mail à la marque à la clôture de la file 9 (Lot 5) ; aucune messagerie (L4F).

## Invariants
1. Aucune proposition hors campagne `published` ; le geste reste visible, désactivé avec son motif écrit (RG52, CA32).
2. Plafonds 20 par envoi et 60 par jour lus en table, appliqués au serveur, chaque atteinte journalisée (RG53, CA33).
3. N créateurs envoyés avec succès = N introductions `approved`, `influx_proposal`, références distinctes, motif copié,
   l'auteur responsable, `identity_revealed_at` nul (RG57, RG58, CA28, TM3.4).
4. Aucun objet « lot » à statut : `proposal_batch_id` et une ligne `introduction.batch_created`, rien d'autre (RG59, CA29).
5. Échec partiel : ce qui a réussi reste ; chaque écarté nommé avec la cause de RG60 mot pour mot ; un blocage n'est
   jamais motivé ni attribué (RG60, CA31, `04` §5.6).
6. Motif de 10 à 1 000 caractères contrôlé au serveur ; refus ou panne : sélection et saisie conservées (RG56, CA30).
7. Aucun montant ni taux : ni tarif dans le panneau ni « ⚑ », ni rémunération ni net côté créateur (D48, D78).
8. La marque ne reçoit rien d'identifiant du créateur, réponse d'API comprise ; le créateur aucune coordonnée (CA34, D45, D46).
9. Retrait avant révélation seulement, avec motif ; la partie qui avait accepté lit la seule phrase neutre (RG63, CA37).
10. Même campagne après refus d'une partie : refusé, sauf autorisation d'un administrateur motivée et journalisée (RG64, CA36).
11. Le front ne parle qu'à l'API ; toute écriture passe par une porte `SECURITY DEFINER` ; aucun droit de table neuf
    pour `influx_agent` ou `influx_admin` ; aucune clé Supabase côté backoffice.
12. G4 à G6 n'existent qu'en vue identifiée (agent, admin) et ne sortent jamais côté marque (`10` RG16).
13. Toute proposition, tout retrait, toute autorisation et toute clôture de la file 9 sont journalisés (CLAUDE.md §5.5).

## Lectures
- Tous : `13:442-542` (§E), `17b:781-916` (§3.2), `10@RG71`, `D78`.
- A : en plus `10:300-315`, `10@RG73`, `13:1229-1271`, `0407:628-846`, `0407:937-1030`, `0420:929-1030`,
  `0330:1-140`, `17b:1014-1020`.
- 01, 02 : `l4e/modele.md` ; 01 : `0407:628-846`, `0420:929-1030` ; 02 : `0328` (porte), `0330:473-560`.
- 03, 04 : `introductions/repository.ts:1-60`, `search/identified-search/routes.ts:71-216`,
  `team-selection-queue-routes.ts:333-378`.
- 05 à 07 : `17b:917-1020` (§3.3), `IdentifiedResults.tsx`, `IdentifiedSearchScreen.tsx`, `backoffice-api.ts`.

## Commits
| # | Titre imposé (Conventional Commits) | Contenu en une phrase |
|---|---|---|
| 01 | `feat(db): withdraw a proposal with a reason and authorise its renewal` | Retrait motivé (RG63), autorisation de renouvellement (RG64), motifs personnalisés et modèles selon le modèle ; I-4. |
| 02 | `feat(db): proposal facets and queue 9 closed by a proposal` | G4 à G6 dans la porte identifiée, clôture d'une entrée de file 9 par un lot ; I-4. |
| 03 | `feat(api): send an INFLUXX proposal batch from the backoffice` | Contexte du panneau (campagne, plafonds restants) et envoi d'un lot, compte rendu par cause. |
| 04 | `feat(api): withdraw a proposal, authorise a renewal, proposal facets` | Routes de retrait et d'autorisation, filtres G4 à G6, lien de la file 9. |
| 05 | `feat(backoffice): select creators and propose them in three clicks` | Cases sur les cartes (≤ 20), barre de sélection, panneau, compte rendu. |
| 06 | `feat(backoffice): propose from a campaign and from queue 9` | Bouton de la fiche de campagne (motif si non publiée), clôture de la file 9 par proposition, facettes G4 à G6. |
| 07 | `feat(backoffice): withdraw a proposal and authorise a renewal` | Retrait motivé sur la fiche de mise en relation, autorisation d'administrateur. |
| 08 | `test(e2e): an INFLUXX proposal from selection to invitations` | L4E-E1 : cinq propositions, un écarté, invitations des deux côtés, retrait ; budget mesuré. |
