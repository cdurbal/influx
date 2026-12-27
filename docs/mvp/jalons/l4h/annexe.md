# Jalon L4H — annexe

## Tests
| Id | Niveau | Ce qu'il prouve | Commit |
|---|---|---|---|
| L4H-T1 | Unitaire (`packages/domain`) | TM7.1 à TM7.4 sur le corpus figé (120 cas, ≥ 40 % par langue) ; seuils bloquants de `18` §6.5 ; rappel global et par obfuscation écrit dans la sortie ; un cas modifié ou supprimé fait échouer (empreinte des cas existants) | 01 |
| L4H-T2 | Base | Détection écrite dans la transaction d'envoi, membre et agent ; type et positions seuls, aucune colonne ni ligne d'audit portant le texte (CA23) ; cohérence des indicateurs (CHECK) ; classement journalisé, une fois ; détection d'un message d'agent lue de l'admin seul (CA25) ; AL9 ouverte une fois, classée avec motif | 02 |
| L4H-T3 | Base | Signalement : liste fermée, `autre` sans commentaire refusé, 6e actif refusé (CA44), personne visée sans ligne lisible (RG83) ; **T19 f)** : sous `influx_agent`, signalement visant un message d'agent invisible ; sous `influx_admin` auteur, invisible ; le signalant ne lit pas `agent_author_account_id` ; blocage : motif du côté, écriture refusée aux deux (RG39), lecture conservée, message système, fil non clos, rien supprimé (CA45) ; levée ; AL11 | 03 |
| L4H-T4 | Base + worker | Tâche nocturne : une ligne `chain_checks` par période, rejouable sans doublon ; e-mail rendu avec empreinte, séquence, instant et rien d'autre ; chaîne altérée en base de test → `broken`, AL36 ; sans destinataire configuré, tâche non réclamée et signalée | 04 |
| L4H-R1 | Route (base) | Contrôle préalable : zéro ligne écrite, aucune trace du texte dans pino (CA21) ; CA20, CA22 ; indicateur non forgeable ; réponses brutes du destinataire identiques avec et sans détection (CA24, RG50) ; agent (CA25) ; 404 unique, débit | 05 |
| L4H-R2 | Route (base) | CA42 à CA46 ; réponses brutes de la personne visée identiques avant et après un signalement (RG83) ; levée par l'auteur seul ; T14 (inventaire), T15 (débits) | 06 |
| L4H-R3 | Route (base) | File 10 : prise exclusive, décision typée, information du signalant sans mesure (RG84) ; C(27) à la route ; classement des détections et des alertes ; `aal2` ; inventaire T14 | 07 |
| Vues | Unitaire (`apps/*/tests`) | Avertissement (surlignage, deux actions, aucun mot de sanction), dialogues, file, listes | 08 à 10 |
| L4H-E1 | E2e | Créateur : numéro → avertissement → « Envoyer quand même » ; marque ne voit rien ; signalement → file 10 → décision ; blocage → encart d'écriture fermée chez les deux | 11 |

Planchers : L4H-T1 ≥ 8 cas de test ; T2 ≥ 8 ; T3 ≥ 12 ; T4 ≥ 4 ; R1 ≥ 8 ; R2 ≥ 8 ; R3 ≥ 8.
**Budget e2e :** L4H-E1 ≤ 10 s ; jalon ≤ 20 s (`lot4-plan.md` § Risques) ; éclats sous 7 min 30.

## Critère de fin
- [ ] Corpus vert : L4H-T1 en CI, seuils bloquants tenus ; rappel global et par obfuscation consigné dans `18` §6.5
      (preuve : sortie de L4H-T1, ligne datée dans `18`).
- [ ] Une détection n'existe qu'à l'envoi, sans texte (L4H-T2, L4H-R1, CA21, CA23).
- [ ] Un signalement suit son parcours : émis, en file 10, instruit, signalant informé, visé jamais informé
      (L4H-R2, L4H-R3, L4H-E1).
- [ ] T19 f) vert (L4H-T3).
- [ ] Blocage : écriture fermée aux deux, commercial alerté, exclusion de recherche inchangée (L4H-T3, CA46 par les
      tests de 0319).
- [ ] I-3 : tâche verte en local (L4H-T4) ; e-mail de tête reçu sur `staging` après configuration du destinataire
      par le fondateur (reliquat sinon, mot pour mot).
- [ ] P10 close dans `lot4-plan.md` ; `10` Q11 et `12` Q11 renvoient à `l4h/modele.md`.
- [ ] `pnpm check` et `pnpm test:e2e` verts ; CI verte après le push de clôture.

## Écarts, décisions ouvertes, risques
- **P10** (`10` Q11, `12` Q11) : tranché par A au titre de `product-owner` ; veto `expert-conformite-rgpd` au Lot 6
  (hypothèse codée, comme P6). Une question qui exige le fondateur va en F.
- **Destinataire de I-3** : boîte hors de nos bases ; valeur de configuration, jamais dans le code (`env-secrets`).
  Sa pose sur `staging` est hors de ce poste (`CLAUDE.local.md`) : reliquat au fondateur si absente.
- **Bruit du détecteur** (`18` §6.1) : le faux positif tue le signal ; N2 et N3 exigent le domaine et les comptes
  connus de la marque de la conversation.
- **Invitation à changer de canal** : sans coordonnée, hors des types de `detection_type` ; A fixe son type.
- **Suspension de compte** : table du Lot 5 ; la décision `suspension_de_compte` est tracée, son effet selon A.
- Commits I-4 : 02, 03, 04 (portes, `GRANT`, `audit.*`) ; marqueur `security-reviewed:` à la clôture.
- **L4HU-J3** : Blocage posé et levé par un agent depuis le fil : routes `POST /v1/bo/conversations/:id/block` et `…/block/lift` (`modele.md` §8, non livrées), gestes d'en-tête du fil agent, motifs `influx` et `lift_reason_code` ; portes 0440 prêtes (L4H-T3) ; d'ici là, un blocage `influx` n'est levable par personne dans l'application. Échéance : Lot 5.

## Revue
### UX (`l4h/ux.md`, ligne U ; le fondateur approuve, le 2026-12-27, la correction par des lignes `fix`)
- **L4HU-B1** (bloquant) : la file « Coordonnées détectées » ne mène ni au message ni au fil
  (`DetectionsQueueScreen.tsx:111-138` ; `messageId` porté, jamais utilisé) : classement RG50 à l'aveugle. → fix-1
  (identifiants du fil servis par `backoffice.list_event_alerts()`), fix-2 (colonne « Fil », lien ancré).
- **L4HU-J1** : AL75 et AL36 ne montrent que 8 caractères d'un UUID (`EventAlertsScreen.tsx:242`) ; AL75 n'ouvre pas le
  fil que RG87 demande de trancher. → fix-1, fix-2 (« Blocage · MER-… » en lien ; AL36 « Chaîne d'audit », sans lien).
- **L4HU-J2** : un signalement de message ouvre le fil, pas le message (`reports-view.ts:154-158`). → fix-2
  (`#message-<id>`, défilement, filet, « Message signalé »).
- **L4HU-J3** : aucun geste du backoffice pour poser ou lever un blocage ; les routes `POST /v1/bo/conversations/:id/block`
  et `…/block/lift` de `modele.md` §8 n'ont pas été livrées par 07 ; un blocage `influx` (`blocage_impose`) n'est
  donc levable par personne dans l'application. **Proposé au Lot 5** (fix-5, à valider), plutôt qu'une route et un
  écran neufs maintenant : (1) aucun membre réel avant l'ouverture de `production` (Lot 6), l'impasse ne touche que les
  données synthétiques de `staging` ; (2) `block_conversation_pair` et `lift_conversation_block` (0440) acceptent déjà
  agent et admin et sont prouvées (L4H-T3) : le Lot 5 n'ajoute que deux routes et l'écran, sans migration ; (3) le Lot 5
  porte l'autre mesure du backoffice, `suspension_de_compte` (`modele.md` §6) : les deux se conçoivent ensemble ;
  (4) maintenant, deux lignes de plus (routes privilégiées, gestes d'en-tête du fil agent), au-delà de 6 fichiers.
  Refus du fondateur : fix-5 `ignoré`, et deux lignes `fix` à écrire (routes, écran).
- **L4HU-J4** : « Signaler » et « Bloquer » sont derrière « Voir la fiche » (`ThreadScreen.tsx:313-338, 556-566`).
  → fix-3 (lien d'en-tête « Un souci ? » vers la section).
- **L4HU-J5** : `role="alert"` sur tout le panneau d'avertissement lit le brouillon (`Composer.tsx:152-158`). → fix-4.
- **L4HU-J6** : l'avertissement « lien » ne dit pas que les liens ne sont pas cliquables (RG41). → A2 (`product-owner`
  amende RG43 pour le type `url`, à valider), fix-6 (le texte arrêté, FR et EN).
- **L4HU-P1 à P4** (avant production) : panneau trop haut sur petit téléphone ; contraste du surlignage 4,7:1 ; focus
  perdu après un classement ; dialogue de signalement sans rappel du message. → `21` §8 à la clôture.
- **L4HU-L1 à L5** (plus tard) : filtres et tri ; `lead` repliés ; poids des deux actions (fondateur) ; « Annuler »
  dix secondes ; « Vous avez bloqué cet échange ». → `21` §8 à la clôture.
- I-4 : fix-1 redéfinit une porte `SECURITY DEFINER` (`DROP`, `GRANT EXECUTE`) : son sha entre dans l'attestation.
