# L4C — Modèle de la file 8 et de la décision (arbitrage)

> 2026-12-23 · `architecte`, grilles `expert-cybersecurite`, `product-owner`. Fait foi pour L4C-01 à 07 ; `13`, `17b`
> s'en écartent par renvoi. Compose L4A et L4B sans réécrire une fonction. Aucun montant (D48, D78).

## 1. Liste et compteurs

**Décision.** Portes `0421` en définisseur (`influx_intro_owner` ; EXECUTE agent, admin ;
`require_introduction_agent(false)` d'abord) : `list_introduction_queue`, `introduction_queue_counters`. RG35 en base :
masquée si une partie est l'appelant ou un compte dont il est `owner_agent_id`. Ligne : id, référence, origine, nom
commercial, alias, campagne (titre, référence), création, échéance, hors délai, titulaire (id ; prénom par l'API), fin
de prise. Jamais un id de compte, une raison sociale, un pseudo ni une coordonnée (S-7). Clé `(sla_due_at, created_at,
id)` : hors délai en tête ; 50 par page, sans taille paramétrable (RG109.8). Filtres : origine, hors délai, titulaire
(libre, moi), du, au. Compteurs de la file 9, même masque ; `introductions` entre dans `OVERVIEW_QUEUE_CODES`. Aucun
journal (C(43)).
**Motif.** L'agent n'a aucune colonne de partie (0401) : RG35 ne se lit que par une porte.

## 2. Dossier (RG32, RG33)

**Décision.** `POST …/:id/open`, une transaction : `open_introduction_review` (seule ligne : `introduction.reviewed`),
puis, si l'issue sert les comptes, les lectures RLS de l'agent, puis la porte `introduction_review_context` ; réponse
après COMMIT (S-8). Bloc 1 : porte et colonnes de file. Bloc 2 : requêtes de `brandRecordOf`, sans
`read_subject_history`. Bloc 3 : de `creatorRecordOf` (`EXACT_FIGURES_JOINS`, badges, disponibilité et date) ; ni ville
ni lien (RUD-03). Bloc 4 : `submissions`, texte brut. Contexte : CGU par partie ; historiques depuis l'ouverture du
compte, en nombres et motifs typés, jamais un secteur refusé ni un blocage (RG84). Retraits D78 : tarifs exacts, tarif
proposé, « Écart tarifaire », fourchette, tranche de budget ; filtres d'origine en L4K (EC-L4B-2). Alertes de l'API :
coordonnée (`detectDirectContact`, type et position), deux soumissions, compte suspendu, chiffres > 90 j, campagne
fermée ou dépubliée. Volume anormal, aspiration : admins seuls (AL21, E04-Q10).
**Motif.** L'identité n'est lue qu'après sa ligne de journal ; 0409 reste intact.

## 3. Second agent (RG29)

**Décision.** Issue `read_only` : dossier entier, sans action, « déjà prise en charge par {prénom} depuis {heure} ».
Journal : `introduction.reviewed {outcome: read_only}`. Action : 409 au nom du titulaire.
**Motif.** Ni erreur ni doublon (RG29) ; aucune lecture d'identité sans journal (RG109.10).

## 4. Mesures (`13` RG107, `11` RG98)

**Décision.** Porte `introduction_queue_measures`, masque RG35. Bloc 5 (soi) : décidées la semaine ISO, propositions et
taux, médiane de mes décisions (30 j). Bloc 6 (admin) : médiane et 9ᵉ décile de `seconds_to_claim`,
`seconds_to_decision`, part `sla_breached` (30 j glissants) ; escalades ouvertes ; validées sans acceptation > 3 j ;
décidées par agent et semaine ISO (8) ; campagnes à `max_applications` ; refus par motif et part de `other` par origine
(mois civil). A10 mesurée contre 10 %, non alertée (`product-owner` n'a pas de compte).
**Motif.** Calcul au chargement (`15` RG17) ; propositions à 0 jusqu'à L4E.

## 5. Alertes A1 à A3, escalade

**Décision.** Mécanisme existant : alertes d'état (`alerts.ts`, `alert_definitions`, `ALERT_CODES`), lues par la porte
des compteurs. `0421` charge AL1 (jamais prise à `business_deadline(…, created_at, target_claim_minutes)`, agents et
admins) et AL3 (prise échue sans libération ni décision ; titulaire, puis admins après le seuil en table, 30 min),
avec `lock_holder` aux destinataires (prévu par 0130). AL2 existe : filtre hors délai ; escalade admin à
`business_deadline(…, sla_due_at, escalate_after_minutes)`, comme les autres files. Ni tâche ni sortie de file (D49).
**Motif.** Une seule mécanique ; seuils en table.

## 6. Routes et codes

**Décision.** `/v1/bo/introductions` : `GET` liste, `counters`, `measures` ; `POST :id/open`, `release`, `extend`,
`approve {confirmReveal}`, `reject {reasonCode, comment?}`, `reassign {newOwnerId, reasonCode, comment?}` ; `GET
:id/reassign-candidates`. 42501 : un seul 404 `not_found` (inconnue, partie, RG35). 55P03 : 409, `holder` (prénom,
depuis) ou nul. `entry_closed`, `party_unavailable`, `reveal_confirmation_required` (avant écriture) : 409. Confirmation
par `withSensitiveAction` : R périmé, 403 `reauthentication_required`. 22023 : 400 avec chemin. `no-store`. T15 : liste
et ouverture limitées par adresse et par compte (en base, sur `reserveAccountSearch`), 429 journalisé avec le compte.
**Motif.** Aucun oracle ; R pour la seule révélation.

## 7. Réattribution

**Décision.** Entrée `approved` seulement (0410), depuis l'en-tête (issue `closed`, sans identité). Porte
`introduction_reassign_candidates` : agents et admins actifs, hors responsable, parties et responsables de leurs
comptes ; id et prénom, 200 au plus. Sept motifs RG47, `other` commenté, 1 000 caractères. Après révélation, affaire et
participant suivent (0410), avis RG48. Sans R (D84).
**Motif.** RG35 vaut jusque dans la liste.

## 8. Écrans

**Décision.** Ni maquette ni ligne `fondateur` : écrans 16 et 4 (colonnes et bloc Alertes dessinés), écran 5 et `17b`
§3.1 moins les retraits D78. Blocs 5 et 6 (`15` RG18, RG21) dans le gabarit de bloc, en tableaux, sans graphique.
**Motif.** Retirer n'est pas dessiner ; RUJ-00 (D109) prévoit ces blocs à leur livraison.

## 9. Migration, I-4, e2e

**Décision.** `0421` : cinq portes, AL1, AL3, `lock_holder`, clé de débit ; aucune table. I-4 signalé
(`security-reviewed:` avant `production`). Run 51185435090 (dernier à jouer les éclats) : 6:33 au pire, marge 57 s <
70 s ⇒ quatrième éclat navigateur, posé par 04 (`ci.yml`, `/4`).
**Motif.** Plan du Lot 4 ; 04 ajoute la première spec.
