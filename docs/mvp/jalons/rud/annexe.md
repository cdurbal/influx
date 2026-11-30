# Jalon RUD — annexe

## Tests
| Identifiant | Niveau | Ce qu'il prouve | Commit |
|---|---|---|---|
| RUD-T01 | base, route | Compteurs et retards par file filtrés par rôle (CA63) ; un `asOf` ; agent sans file admin | 01 |
| RUD-T02 | base, route | `me` sert prénom et initiale, jamais le nom complet d'un autre agent | 01 |
| RUD-T03 | base | Alerte AL21 : nom public servi sans `history.account_read` ni lecture de fiche (E04-Q10, selon A) | 01 |
| RUD-T04 | base, route | Par compte : entrées de toutes les files, droits de chaque file ; campagnes paginées sans montant | 02 |
| RUD-T05 | base | Activité : auteur et objet ; une ouverture de fiche = un `history.account_read` (RG40) | 02 |
| RUD-T06 | base, route | Fiche créateur : nom légal, pseudos servis sous RG40 ; `next` porte son libellé pour les 9 files | 03 |
| RUD-T07 | base, TM12 | Recherche identifiée : visuels publiés seuls, non publié = neutre ; campagnes liables plafonnées ; responsables lisibles par un agent | 04 |
| RUD-T08 | base, route | Campagne BO : échéance, détenteur du verrou, logo ; `missingCount` = `missingCampaignFields` | 05 |
| RUD-T09 | T1, TM11 | Sélections et audience par réseau : tranches seules, aucun champ identifiant sur la charge brute | 06 |
| RUD-T10 | route | Réponse créateur sans `website` (schéma strict, cas négatif) | 07a |
| RUD-T11 | T1, T2, TM11 | Page de marque : campagnes que ce créateur voit seulement, aucun identifiant de marque, aucun contact ; aperçu par la marque elle-même | 07 |
| RUD-T12 | unitaire | Faits comparés : fonction pure, deux faits fermés, aucun score, vide sans fait | 07 |
| RUD-T13 | base | Échecs par ligne (compte, destination), 20 par page ; sélection jointe figée si F0 (RG61.1 à RG61.6) | 08 |
| RUD-T14 | T14 | Chaque route nouvelle dans l'inventaire ; IDOR refusé (autre compte, autre marque) | 01-08 |

Planchers : chaque fichier touché garde ou relève son plancher (`db-tests/case-floors.ts`) ; T1,
T2, TM11, TM12, T14 relevés du nombre de cas ajoutés. **Budget e2e : 0 s** (aucun parcours) ; 07a
peut modifier une assertion existante sans en retirer.

## Critère de fin
- [ ] Chaque question de `R06a` l. 51 (21 questions RU-21) a une réponse écrite : servie (route,
      champ) ou retirée de l'écran. Preuve : `R06a`, `modele-archi.md`.
- [ ] Aucun champ retiré ni renommé hors `website` créateur. Preuve : `git diff <ouverture>..HEAD --
      packages/contracts` sans ligne `-` de champ de réponse hors 07a.
- [ ] Droits prouvés : RUD-T14 et `t2-rls-matrix` verts, inventaire complet.
- [ ] Journal prouvé : RUD-T03, T05, T06 ; `t8-backoffice-screen-reads`, `t3-audit-chain` verts.
- [ ] Anonymat prouvé : RUD-T09, T11 ; T1 vert deux fois de suite (RUB-CI-1 surveillé).
- [ ] `pnpm check`, `pnpm test:e2e` verts en local ; CI verte ; migration éventuelle appliquée sur
      `staging` (« Migrate staging » vert, lecture seule).
- [ ] Revue soldée ; attestation `security-reviewed:` couvrant les commits I-4.

## Écarts, décisions ouvertes, risques
- **Ouvertes, tranchées en F0** : RU-22 (sélection jointe ; désactivation) ; avis RGPD de RUD-03 et
  E16-Q06 (`expert-conformite-rgpd` n'intervient qu'au Lot 6, `CLAUDE.md` §7.5).
- **Parts d'arbitre restantes** (D87) : RU-24 (`architecte`, `expert-cybersecurite`) en A et S ; RU-25
  (`expert-matching`) en M ; RU-42 (`product-owner`, `expert-cybersecurite`) en S ; RU-34 : seule
  l'audience par réseau ici, pastille et ancienneté retirées (D87) ; RU-40 (routes) en A.
- **Non bloquantes rattachées** : E05-Q08, E05-Q10, E16-Q10 (total), E21-Q05 : A répond.
- **Risques** : lectures transverses (01, 02) coûteuses : plafond et index nommés par A ;
  T1 intermittent (RUB-CI-1) ; une lecture identifiée cachée dans une liste (invariant 5) ;
  `verification.ts` (2 066 l.) : lire par `Grep`, jamais en entier.

## Revue
(rempli par `/jalon-run` : RUDT-n, RUDS-n, une ligne chacun)
