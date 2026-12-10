# RUI-P — Arbitrage `product-owner` : règles
> 2026-12-04 · fiche `../rui-fiche.md` · F0 « 1 oui, un seul fil ; 2 oui ; 3 oui ; 4 oui ; 5 a ; 6 OK ; 7 oui » ·
> relecture S : E14-Q2, E05b-Q6, §3 · consommateurs : A, B, S, 00 (amendements, D95), 01 à 06.

**Bornes.** Aucune réponse n'exige de route, de champ ni de migration ; aucune ne change la commission, l'anonymat
ni un texte réglementaire (RU-30, F0 Q4) : aucune ligne `fondateur` neuve. « F1 » : écart à une maquette validée,
soumis à F1, écrit en `R06b` §7 par la clôture s'il est accordé.

## 1. Bloquantes
| ID | Réponse | Règle touchée | Amendement en 00 |
|---|---|---|---|
| E14-Q1 (RU-40) | Entrée « Mes vérifications » au sous-menu et à la page-menu de « Compte » du **créateur seul**, **2e rang**, après « Mon profil » ; « Mes sessions » gardée, aucune entrée retirée ni réordonnée. Page réservée au créateur, même garde que ses autres pages. E14.1 est le parent des **trois** parcours (propriété, audience, contestation), à leurs adresses actuelles ; leur retour mène toujours à « Mes vérifications », même ouverts depuis le profil. « Marque vérifiée » reste enfant du profil de marque. Route : A | D74 ; `17` §5.3 | `17` §5.3, §6.0 ; R06a RU-40 : part E14 écrite, part E21 (E21-Q01) à son jalon |
| E14-Q2 (avec S) | **Aucune visite, relecture, retour arrière ou lien suivi n'ouvre une demande ni ne produit un code.** Depuis E14.1 : « Faire vérifier », « Redemander », « Reconfirmer », « Redéposer », « Rafraîchir » ouvrent la demande **au clic** (propriété : avec son code), puis montrent le parcours ; échec : motif dit sous le bouton, rien d'autre ne change. « Reprendre », « Voir la demande » et le renouvellement d'un code expiré ne font que naviguer ; le nouveau code reste un geste sur E14.2. Visite directe sans demande (propriété ou audience) : affirmation et bouton aux clés actuelles (`ownership.affirm.continue`, `audience.affirm.continue`, `.continueRefresh`), mot pour mot. Sans pseudo ni lien : « Renseigner le pseudo et le lien », aucune demande offerte | `08` RG22 inchangée | `17` §5.3 |
| E05b-Q4 | **Accroche et ancienneté retirées** (E05b.1-S06, S11) : aucun champ servi, RUI ne touche pas l'API ; rien n'est déduit d'une date ni de la présentation. Encadré « En bref » : **3 cases au plus** (badge, campagnes, taille), une case sans donnée est absente (largeurs : B, E05b-Q8). F1 | E05b.1-CA02, CA04 | `17` §5.6 |
| E05b-Q6 (RU-02) | `08` RG4 **sans exception** : S04 (en-tête) et S08 (case) portent `brandProfile.badge.label` **avec sa date**, mot pour mot ; ni « Marque vérifiée » seul, ni « par INFLUXX », aucun libellé court (D34) ; forme et retour à la ligne : B. **3e ligne de S12 retirée** (« a constaté son immatriculation et son site ») : ce n'est pas un des deux faits de RU-25 et elle reformule le badge. Badge non servi : S04, S08 absents. F1 | `08` RG4, RG10 ; `06` RG53 | R06a RU-02 : part E05b écrite |
| E05b-Q9 (RU-37) | S27 : « **Vous ne contactez pas la marque directement : votre commercial INFLUXX organise la mise en relation.** » (EN : 01). Ni nom, ni « vous propose aux campagnes », ni « vous candidatez » : la candidature n'existe pas encore (Lot 4, invariant 9), la phrase ne promet aucun geste ni aucune sélection. S24 inchangée | D45, D46 | `17` §5.6 |

## 2. Non bloquantes et parcours
| ID | Réponse | Règle touchée | Amendement en 00 |
|---|---|---|---|
| E14-Q6 | Consigne 1 = `ownership.code.where.{réseau}` mot pour mot (11 clés, `other` en repli) à la place de « modifiez sa biographie » ; consignes 2 et 3 : coller et enregistrer, revenir envoyer. La phrase de constat ne redit pas « biographie » (clé neuve en 01 ; `verif.ownership.instructions` n'est pas affichée sur E14.2). Libellés réels des réseaux : constatés à F1 | `08` RG51 | — |
| E05b-Q5 | Rythme : `brandProfile.rhythm.*` ; exclusivité : `brandProfile.exclusivity.*` ; contreparties : **Oui / Non** (`offersNonMonetary`), aucune description ; droits : libellés `usage_right` ; réseaux et formats : **deux groupes**, jamais appariés. Valeur nulle ou liste vide : ligne ou groupe absent | E05b.1-CA08, CA09 | — |
| E05b-Q11 | **Rien de visible ne disparaît** (RU-26) : fonction de l'interlocuteur, marchés visés et secteurs secondaires sont des lignes de « Façon de travailler », absentes si vides ; jamais le prénom ni un contact. Chaque champ de `campaignBrandViewSchema` est rendu (E05b.1-T04). F1 | `06` RG73, RG74 | `17` §5.6 |
| `17` §5.3 propriété | **Deux écrans** (« Étape n sur 2 ») : (1) affirme / n'affirme pas **avant** le code, code, consignes, garantie, repli, envoi ; (2) suivi, code encore visible. Code expiré : nouveau code, pas d'envoi. L'étape reste déduite de l'API (`ownershipJourneyOf`) ; badge déjà actif : état final actuel (`ownership.done.*`), retour « Mes vérifications ». L'envoi n'a lieu qu'au geste | `08` RG1, RG2, RG7 | `17` §5.3 (3 écrans → 2) |
| `17` §5.3 audience | **Une seule page**, une adresse : verrou sans propriété (RG12), puis sans demande, dépôt, examen, refus, octroi selon `audienceJourneyOf` ; « Étape n sur 3 » retirée. Ce que RG96 impose reste **sur la page avant la zone de dépôt** ; repli ou texte ouvert : S (RU-30). Capture de moins de 30 jours et cadrage dits avant le dépôt | `08` RG12, RG87, RG96 | `17` §5.3 |
| E18 §10 | Parcours « Marque vérifiée » : **règles inchangées** (`06` RG50 à RG56, amendements D83 compris), mêmes routes, champs demandés à la demande (RG47), ouverture au geste, textes mot pour mot ; seule la forme suit E14 | `06` §E | `17` §4.2 |
| F0 Q5 (**a**) | Lien texte « **Voir la page de la marque** » (EN : 01) au bloc « La marque » de la fiche créateur actuelle (`/campagnes/[id]`), vers la page de marque de **cette** campagne ; fiche servie seulement. **Absent de l'aperçu de la marque** (« Ce que voit un créateur ») et du backoffice. Seul point d'entrée, repris par RUG-08 ; aucun autre changement de la fiche | `06` RG73, RG75 | `17` §5.6 |

## 3. Précisions nécessaires aux écrans (trouvées à la lecture)
| ID | Réponse | Règle touchée | Amendement en 00 |
|---|---|---|---|
| RU-29 (E14) | Règle déjà écrite (RUE-P, D94), appliquée ici : **aucun délai de traitement chiffré**. E14.2-S08, E14.3-S07, E14.2-CA06 : la phrase dit qui examine, sans « 1 jour ouvré ». `verif.request.pending` perd sa seconde phrase chiffrée (FR et EN, 01 ; sert aussi au suivi « Marque vérifiée ») : **à ne pas geler**. Les durées de règle (30 jours, 90 jours, 12 mois, validité du code) restent. SLA du backoffice (`08` RG65) inchangé | `08` §J ; RU-29 | `08` §J (`verif.request.pending`) ; `17` §5.3 |
| RU-02 (E14) | Même règle qu'E05b-Q6 : les badges de E14 portent les libellés de `08` RG10 **mot pour mot** (`verif.badge.*`) ; pas de « Compte vérifié · le {date} » abrégé (E14.1-S05). F1 | `08` RG4, RG10 | R06a RU-02 |
| E14.1-CA02 | « Action due » au bandeau : une ligne (réseau, niveau) dont l'action est reprendre, nouveau code, redemander, reconfirmer ou rafraîchir (`ownershipActionOf`, `audienceActionOf`), ou dont la décision est encore contestable ; **jamais** « Faire vérifier » (offre) ni « Voir la demande » (attente d'INFLUXX). Une ligne compte une fois ; zéro : pas de bandeau | `08` RG13 | `17` §5.3 |
| E05b.1-CA05 | Nombre et liste viennent de la **même** lecture `brand-campaigns`, ancre comprise (donc 1 au moins, singulier ICU) ; `more` vrai : « 10+ », et la liste dit qu'elle montre les 10 échéances les plus proches. Lecture refusée (404) : toute la page répond `record.gone.*` (CA14) | `06` §H (D93) | — |
| E05b.1-S17 | `brand-campaigns` ne sert que titre, échéance, publication : la ligne **sans** « {réseau} · {format} · {pays} » ; aucune lecture par campagne pour la compléter (seau `brand_page`). F1 | invariant 8 | — |
| E05b.1-S04 « à rafraîchir » | La vue créateur ne sert que `badge.since` : libellé daté, comme la fiche actuelle ; distinguer « à rafraîchir » demanderait un champ, **hors RUI** (reliquat à inscrire à la clôture) | `06` RG54 | — |

## 4. Rappels (déjà tranchés, non rouverts)
| ID | Acquis |
|---|---|
| RU-24 (D87, D93) | Page sous une campagne visible ; ni annuaire ni identifiant de marque ; `brand-campaigns`, 10 au plus |
| RU-27 (D88) | États sans maquette : représentations de `E14` §5 acceptées (E14-Q8) ; ligne d'état du profil : RUF |
| RU-37 (D87) | « Votre commercial INFLUXX », sans nom |
| RU-40, part `architecte` (D93) | Aucune route d'API neuve pour « Mes vérifications » |
| RU-02, reste | Carte photo (D88) ; E02b-Q4 : RUH ; avis juriste (D34) à venir, ne bloque pas `main` |

## 5. Pour 00
- `17` : §0 règle 4 (rien à changer), §4.2 (E18 §10), §5.3 (2 écrans, une page, E14.1, ouverture au geste, sans
  délai, bandeau), §5.6 (page de marque, lien d'accès, S27), §6.0 (entrée de menu du créateur).
- `08` §J : `verif.request.pending` seul ; `08` §A inchangé. `06` §H : **aucun amendement** (RUD-00 suffit).
- `R06a` : RU-02 (part E05b et E14), RU-40 (part `product-owner` E14). `R06b` §7 : écart RU-29 accordé (D87) ; les
  lignes « F1 » ci-dessus attendent la recette.
- Hors de cet arbitrage : E14-Q3, Q5 (F0 Q4, S) ; E14-Q7 (`expert-marketing`) ; E14-Q10, E05b-Q8, Q10 (B).
