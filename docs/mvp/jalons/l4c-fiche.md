# Jalon L4C — Le commercial prend en charge, valide, refuse ou réattribue, dans le délai D39
> `jalons/lot4-plan.md@L4C` · 2026-12-22 · Statut : à valider · Annexe : `l4c/annexe.md`

## Objectif et périmètre
La file 8 « Mises en relation » (demandes de contact et candidatures, une seule file filtrée par origine, `11` RG88)
devient l'outil du commercial : liste au gabarit des files (écran 16, `17b` §2.2), ouverture qui prend en charge
(`13` RG27 à RG31), écran de décision en cinq blocs (`13` RG32 à RG37, `17b` §3.1), trois actions et trois seulement
(`13` RG38 à RG50), tableau de bord mesuré (`13` RG107, RG108 ; `11` RG98) et alertes A1 à A3 (`13` RG106).
Le cycle en base existe (L4A : `0409` prise, `0410` validation, refus, réattribution) ; L4C l'expose par l'API et
l'écran, plus ce qui manque en lecture (`0421`, forme fixée par A).
**Ne change pas :** les fonctions du cycle (`0401` à `0412`, `0418` à `0420`), sauf correction prouvée par un test
rouge ; l'acceptation de l'autre partie, les relances, le rendu des e-mails et la révélation vue des membres (L4D) ;
la proposition INFLUXX et la file 9 (L4E) ; la conversation et sa supervision (L4F, L4G) ; les écrans membres de L4B ;
aucun montant, tarif ni taux (D48, D78).

## Invariants
1. Deux agents, une entrée : la prise est une transition conditionnelle ; le second lit « déjà prise en charge par
   ⟨nom⟩ depuis ⟨heure⟩ », en lecture seule, jamais une erreur technique ni un doublon (TM3.1, `13` RG28, RG29).
2. Seul le titulaire du verrou vivant valide, refuse ou rend la main ; le verrou expire seul à 30 min, valeur en table
   (TM3.2, `13` RG30, RG109.4).
3. Un agent ne voit ni ne traite une entrée dont une partie est un compte qu'il détient ou représente (`13` RG35).
4. Trois actions seulement, aucune action de masse, aucune exportation de la file, même par pagination (`13` RG38,
   RG50, RG109.8).
5. Ouvrir l'écran de décision écrit `introduction.reviewed` une fois, avec l'agent ; la liste n'expose aucune identité
   non révélée hors des libellés déjà servis (alias, nom commercial, titre ; `13` RG34, S-7, `03` C(43)).
6. Valider n'est pas révéler ; avec deux acceptations, `‹v›` ouvre le récapitulatif irréversible, puis la confirmation
   exige un R frais (`archives/jalons/l4a/modele.md` §7, `13` RG42 à RG44).
7. Un refus porte un motif typé de la liste de son origine ; « autre » exige un commentaire ; l'initiateur seul en
   lit le message, la partie visée n'apprend rien (TM3.6, `03` C(18), `13` RG45, RG85).
8. Réattribuer exige un motif typé et conserve l'historique des responsables (`13` RG47, `03` C(22)).
9. Le délai restant est écrit en clair, calculé depuis `backoffice.sla_policies` ; hors délai, l'entrée reste et se
   marque (TM3.5, D39, D49).
10. Le texte d'un membre est rendu brut, jamais modifié ni tronqué ; le commentaire interne n'est servi à aucun membre
    (`13` RG41).
11. Aucun tarif, montant, fourchette ni écart tarifaire, à aucun écran ni dans aucune réponse (D78, T16).
12. Autorisation côté serveur, `aal2`, débit borné sur la liste et l'ouverture (T15, `13` RG110) ; FR et EN, KEO
    Emerald par tokens, WCAG AA, clavier seul (`13` RG36, RG37).

## Lectures
- Toutes les lignes : `docs/mvp/jalons/lot4-plan.md@L4C` ; `archives/jalons/l4a/modele.md` §2, §3, §7 ; `l4c/modele.md`
  (écrit par A).
- Base (01) : `supabase/migrations/0401_matching_introductions.sql:690-730`, `0409:60-200`, `0410:260-560`,
  `0420:1033-` (`introductions_of`) ; modèle de liste `apps/api/src/domains/backoffice/team-selection-queue/repository.ts`.
- API (02, 03) : `13:304-441`, `11:667-746`, `18:920-931`, `18:745-758` ; `identity/backoffice-session.ts:140-200`
  (R frais) ; modèles `team-selection-queue-routes.ts`, `search/identified-search/routes.ts` (débit),
  `queues-overview-routes.ts`.
- Écrans (04 à 06) : `17b:230-273` (tableau de bord), `17b:420-586` (gabarit de file), `17b:652-774` (§3.1),
  `17b:1967-2002` (R), `17b:2062-2129` (motif, confirmation) ; maquettes validées `docs/audit-ux-ui/prototypes/
  ecran-5-bo-decision.html`, `ecran-16-bo-listes.html`, `ecran-4-bo-tableau-de-bord.html` ; modèles
  `TeamSelection*.tsx`, `team-selection-view.ts`, `bo-nav.ts`.

## Commits
| # | Titre imposé (Conventional Commits) | Contenu en une phrase |
|---|---|---|
| A | — (arbitrage) | Formes de base, d'API et d'écran de L4C dans `l4c/modele.md` : liste masquée, dossier sans tarif, mesures, alertes, R, débit |
| 01 | `feat(db): 0421 queue 8 listed, masked and measured for agents` | Liste et compteurs de la file 8 (RG35, libellés S-7), dossier de décision, mesures RG107 ; **I-4** |
| 02 | `feat(api): agents list, open and measure the introductions queue` | Routes liste, compteurs, ouverture (prise, lecture seule), rendre la main, tableau de bord ; file 8 dans la vue d'ensemble ; T15 |
| 03 | `feat(api): agents approve, reject and reassign an introduction` | Routes des trois actions, révélation sous R frais, motifs par origine, candidats à la réattribution |
| 04 | `feat(backoffice): queue 8 in the rail, its list and its dashboard` | Entrée du rail, liste au gabarit de l'écran 16, filtre par origine, hors délai en tête, tableau de bord RG107 |
| 05 | `feat(backoffice): the decision screen of an introduction, five blocks` | Cinq blocs de `17b` §3.1 sans tarif, verrou affiché, lecture seule du second agent, rendre la main, raccourcis |
| 06 | `feat(backoffice): approve, reveal on confirmation, reject with a reason, reassign` | Colonne de décision, récapitulatif irréversible et R, sélecteur de motif avec message à l'initiateur, réattribution |
| U | — (constats `expert-ux`) | Écrans 04 à 06 contre les écrans 5, 16 et `17b` §3.1 : densité, AA, clavier, libellés RG85 |
| 07 | `test(e2e): two agents, one entry, one decides; the refusal reaches its author alone` | Parcours e2e, budget 20 s ; script `staging` `--decide` joué à la clôture |
