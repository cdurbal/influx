# Jalon L4D — annexe

## Tests
| Identifiant | Niveau | Ce qu'il prouve | Ligne |
|---|---|---|---|
| T18 d) | base + intégration | Une partie accepte : son horodatage seul, rien révélé ; la réponse (porte, puis route) ne contient aucun élément identifiant de l'autre partie | 01, 06 |
| T18 e) | base + intégration | Tiers, agent, administrateur qui lisent, acceptent ou refusent : même refus qu'une mise en relation inexistante (42501 en base, 404 à la route) | 01, 06 |
| T18 f), g) | intégration | Seconde acceptation par la route : révélation entière ; deux acceptations concurrentes, une seule révélation | 06 |
| T1.3 | base + intégration | Contre-test : après révélation, le champ attendu apparaît (pseudo, réseaux, chiffres datés pour la marque ; prénom pour le créateur) | 02, 06 |
| T1.6 « après » | base + intégration | Après révélation, aucune coordonnée directe dans aucun sens ; seul le prénom de l'interlocuteur | 02, 06 |
| TM2.2 | worker | Les deux e-mails de confirmation partent et gardent leur `messageId` | 04 |
| L4D-C1 | intégration | Acceptation sans confirmation, ou avec une version de CGU qui n'est plus en vigueur : refusée, rien écrit (RG70, RG68) | 01, 06 |
| L4D-D1 | intégration | Refus : motif de la liste B exigé, `other` sans commentaire admis ; l'autre partie lit le seul message neutre | 06 |
| L4D-X1 | base | Relances J+3 et J+6 à la seule partie silencieuse, une fois chacune ; clôture J+7, sous-motif juste ; délais lus en table modifiée en test ; bords à ±1 s | 03 |
| L4D-X2 | base | A4 au commercial responsable à J+3 et J+6 ; A8 (AL10) sur échec définitif de `reveal_confirmation` | 03 |
| L4D-W1 | worker | Chaque code `intro.*` rendu FR et EN ; contenu RG78 exact ; aucun interdit (coordonnée, pièce jointe, extrait, montant, vocabulaire de preuve) ; aucun lien hors INFLUXX | 04 |
| L4D-W2 | worker | Tâche périodique idempotente : deux passages, une relance ; arrêt propre ; bornée | 05 |
| L4D-E1 | e2e | Marque et créateur acceptent ; attente sans indice sur l'autre ; révélation des deux côtés ; aucune coordonnée à l'écran | 09 |
| T16 | intégration | Aucun champ de montant, tarif ou taux dans les réponses de L4D | 06 |

Planchers : T18 d) et e), T1.3, T1.6 nommés dans un titre ; aucun attendu antérieur affaibli
(`matching-intro-reveal`, `introductions-member-reads`, `introductions-member-routes`, `introductions-emails`,
`t1-anonymisation`, `t2-rls-matrix`, `t4-roles`, `t16-commission`).
**Budget e2e : 20 s pour le jalon** (07 : un cas, 6 s ; 08 : un cas, 4 s ; 09 : le parcours à deux, 10 s), mesuré par 09.

## Critère de fin
- [ ] Révélation de bout en bout — L4D-E1 vert dans la suite e2e ; T18 d) à g), T1.3, T1.6 verts en base.
- [ ] Deux e-mails reçus — script `--accept` joué sur `staging` à la clôture, deux réceptions constatées. Depuis le VPS de
      développement (`CLAUDE.local.md` : aucun accès direct à `staging`), la case reste ouverte avec son motif, comme le
      `--decide` de L4C ; en local : L4D-W1 et TM2.2 verts.
- [ ] Relances et clôture à 7 jours constatées — L4D-X1, L4D-W2 verts ; script local à horloge simulée (J+3, J+6, J+7),
      sortie collée dans `run.md`.
- [ ] `pnpm check` puis `pnpm test:e2e` verts ; CI du dernier commit de code verte, quatre éclats sous 7 min 30.

## Écarts, décisions ouvertes, risques
- **D48, D78, D128 contre `17` §7.2 et `13` RG69 n° 3 :** bloc « La marque paie au total », commission et net estimé
  retirés ; la campagne montre titre, livrables, période et « commission incluse, précisée par votre commercial ».
- **EC-L4B-1 :** l'accusé `intro.acknowledgement` n'a pas de valeur dans `matching.introduction_email_kind` (`0406`) ;
  A choisit entre une valeur ajoutée ou `leads.transactional_sends`.
- **Lien de RG78 :** le fil n'existe qu'en L4F ; d'ici là, le lien mène au détail de la mise en relation dans INFLUXX.
- **RG89 contre D128.3 :** le motif reste obligatoire ; `other` sans commentaire vaut « je préfère ne pas dire ».
- **Tâche « appeler » à J+6 (RG92) :** aucune table de tâches avant le Lot 5 ; c'est l'alerte A4.
- **Motif lu par l'autre partie (RG69 n° 5) :** la maquette montre une reformulation du commercial, absente de la base ;
  A tranche (texte de l'initiateur tel quel, ou ligne `fondateur` si une colonne et un écran du backoffice s'imposent).
- **P6 :** ré-acceptation si la version de CGU a changé (RG68), retrait d'une acceptation (Q4, non permis), conservation
  (Q11) : hypothèses codées, revue au Lot 6 (`expert-conformite-rgpd`).
- **Numéros de migration :** le Lot 6.1 avance en parallèle ; A prend les numéros libres à son passage.
- **Relectures dues, prises par R :** `0420` (L4BS-1 = L4CS-6) ; `reject_introduction` et `export_document` (L4AS-1).
- **Risque D45, D46 :** L4D est le premier jalon qui sert une identité révélée à un membre : la politique en base est le
  contrôle, le test porte sur la réponse brute (RG77).

## Revue
(rempli par `/jalon-run` : L4DT-n, L4DS-n, L4DU-n, une ligne chacun)
