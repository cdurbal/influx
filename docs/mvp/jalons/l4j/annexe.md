# Jalon L4J — annexe

## Tests
| Identifiant | Ligne | Niveau | Ce qu'il prouve | Plancher |
|---|---|---|---|---|
| L4J-T0 | 01 | route | L4HS-9 : coordonnée détectée dans un fil sans contexte de marque (marque effacée) ; fil illisible : même réponse qu'avant ; aucun texte journalisé | 4 |
| L4J-T1 | 02 | base | TB4, CA85 ; RG148 (le geste rend l'existant ; après clôture, un nouveau) ; RG149 trois cas (agent qui ouvre, commercial de la mise en relation ouverte la plus récente, file) ; prise exclusive ; signal à 12 mois (modèle §1) ; objet absent du registre ; aucune écriture `matching` ni `billing` | 12 |
| L4J-T2 | 03 | base | Membre : liste, lecture, envoi dans son aparté seul, compte suspendu lit sans écrire ; agent : liste et recherche sur l'objet (CA86, CA87), clôture `demande_traitee`, pause refusée ; notification sans l'objet ; document d'échange direct en règle d'aparté, aucune file ; détection active | 14 |
| L4J-T3 | 04 | base + unité | TB6 ; RG162 (canaux lus ; montant déjà écrit en commun par la partie : rien) ; corpus partagé identique en TypeScript et en SQL ; `amount_warning.overridden` sans montant | 12 base, corpus entier |
| L4J-T4 | 05 | base | TB5, CA88, CA89 ; remplacé (RG159) ; fil en pause ou clos, aparté, échange direct refusés ; affaire et état du fil inchangés ; deux accords simultanés : un seul `recap.agreed` | 14 |
| L4J-T5 | 06 | route | Ouverture membre et agent ; listes ; file : prise, libération ; T14 (404 unique) ; T15 (débits) ; objet absent des journaux pino et des e-mails | 10 |
| L4J-T6 | 07 | route | CA90 : 409 nommant la partie, envoi malgré l'alerte, réponses membres identiques octet pour octet (liste, fil, activité) ; CA88, CA89 ; route d'alerte introuvable pour un membre | 12 |
| L4J-T7 | 08 | vue | Geste et objet (3 à 80), retour à l'existant, ligne « Hors campagne », fil direct sans bandeau d'aparté, carte, accord, « remplacé », mention RG161, FR/EN | 10 |
| L4J-T8 | 09 | vue | Lignes directes, recherche dont le champ dit qu'elle ne lit pas les messages, file et ses états, ouverture depuis la fiche, aucun geste de pause | 8 |
| L4J-T9 | 10 | vue | Dialogue prérempli, refus d'un montant expliqué, carte sans bouton d'accord pour l'agent, alerte et ses deux actions, limite RG166 dite | 8 |
| L4J-E1 à E3 | 11 | e2e | Les trois parcours (critère du plan) | budget 15 s au total |

T20 (part échange direct, récapitulatif, alerte) = L4J-T1 + L4J-T4 + L4J-T3. Suite base complète à 02 à 05.

## Critère de fin
- [ ] P12 close : `modele.md` §1 ; `12` Q16 close — preuve : commit de A, clôture.
- [ ] Dette L4HS-9 soldée — L4J-T0.
- [ ] Échange direct : TB4, CA85, CA86, CA87 — L4J-T1, L4J-T2, L4J-E1.
- [ ] Récapitulatif sans montant, accord une fois par partie : TB5, CA88, CA89 — L4J-T4, L4J-T6, L4J-E2.
- [ ] Alerte : TB6, CA90, corpus partagé — L4J-T3, L4J-T6, L4J-E3.
- [ ] Aucun montant stocké ni affiché aux membres — L4J-T4, L4J-T6, revue `testeur`.
- [ ] `pnpm check` puis `pnpm test:e2e` verts ; e2e ≤ 15 s ; CI de `main` verte au push de clôture.
- [ ] I-4 : migrations de 02 à 05 couvertes par la revue de sécurité ; attestation `security-reviewed:` séparée.
- [ ] Les trois parcours joués sur `staging` : recette du fondateur (aucun agent n'accède à `staging`), au reliquat.

## Écarts, décisions ouvertes, risques
- **P12** (`12` Q16) : arbitre `product-owner`, durée sous veto `expert-conformite-rgpd` au Lot 6 (comme P10).
- **Tranches du plan** : `04:4427-4465` porte sur les signalements ; lues à la place `04:4502-4549` et
  `04:4595-4632` (EC-L4J-0).
- **RG163 contre L4H** : un agent n'est jamais averti d'une coordonnée (`contact-check.ts`, `17b`) ; RG163 parle d'un
  avertissement unique « montant et coordonnée ». Tranché par A (§6), sans relâcher l'un ni l'autre.
- **Q18** (portée du récapitulatif) : juriste, avant `production` ; mention de RG161 affichée d'ici là.
- **Vetos** : `expert-cybersecurite` sur RG164 à RG166 (revue R) ; `expert-conformite-rgpd` sur RG152, RG161 (Lot 6).
- **Taille** : 03 réécrit de grosses portes (0433, 0436, 0437) ; si le modèle en touche plus de six, A scinde 03.
- **Commits** : 11 au lieu de 8 estimés (dette, base scindée en quatre, backoffice en deux).
- **E2e** : cible du plan 20 s par jalon ; L4I a dépassé 10 s ; mesurer la marge des éclats à 11.

## Revue
*(rempli par `/jalon-run` : L4JT-n, L4JS-n, L4JU-n, une ligne chacun)*
