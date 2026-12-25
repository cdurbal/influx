# Jalon L4E — annexe

## Tests
| Identifiant | Niveau | Ce qu'il prouve | Ligne |
|---|---|---|---|
| L4E-T1 | base | Retrait motivé par l'auteur ou un admin avant révélation ; 42501 unique après, ou pour un tiers ; registre (RG63) | 01 |
| L4E-T2 | base | Renouvellement sur même campagne : refusé à l'agent, admis une fois après autorisation motivée d'un admin, journalisée (RG64, CA36) | 01 |
| L4E-T3 | base | Motif personnalisé copié dans la seule introduction visée ; commun dans les autres ; 10 à 1 000 (RG54, RG56) | 01 |
| L4E-T4 | base | G4 charge, G5 déjà proposé à la campagne, G6 jamais proposé : valeurs exactes, refusés hors vue identifiée (RG16) | 02 |
| L4E-T5 | base | File 9 close par un lot de l'appelant sur la campagne de la demande ; jamais par le lot d'un autre (A4) | 02 |
| TM3.4 | base | Cinq créateurs → cinq introductions, rien révélé avant deux acceptations | 01 (rejoué) |
| L4E-R1 | route | Contexte et envoi : 400 motif court (saisie rendue), 409 campagne non publiée, plafonds, compte rendu par cause, réponse fermée sans montant (CA30 à CA33) | 03 |
| L4E-R2 | route | Retrait, autorisation (admin seul), filtres G4 à G6, clôture de la file 9 ; 404 unique hors droits | 04 |
| L4E-S1 | e2e | Trois clics depuis une sélection, compte rendu, focus et `role="status"` (CA27) | 05 |
| L4E-S2 | e2e | Campagne en pause : bouton désactivé avec motif ; file 9 proposée puis close (CA32, A4) | 06 |
| L4E-S3 | e2e | Retrait motivé ; la marque qui avait accepté lit « INFLUXX a retiré cette proposition » (CA37) | 07 |
| L4E-E1 | e2e | Bout en bout : 5 propositions dont 1 écartée, invitation marque anonyme (CA34), créateur sans montant ni coordonnée (CA35 amendé D78) | 08 |
| L4E-U1 | unité | Constats UX J1 à J8 : fonctions pures de `proposal-view.ts` (manque du motif, plafond du jour, focus après retrait, écartés gardés), assertions ajoutées à L4E-S1 sans cas neuf : focus à l'ouverture et dans le motif, `Échap`/✕/« Annuler » inertes pendant « Envoi… » (J4), pied collant sur fenêtre de 500 px (J1, `toBeInViewport`) ; J1 pied collant à 20 créateurs non prouvé, au reliquat | fix-1 à fix-3, fix-5 |
| L4E-U2 | unité | Motif commun et motifs personnels disent « lu tel quel par la marque et le créateur », ni nom réel, ni pseudo, ni coordonnée, ni montant (L4ES-1) | fix-4 |

Planchers : T1 (anonymisation) et T16 (aucun montant) restent verts ; `t1-anonymisation` reçoit l'inventaire des routes neuves.
Budget e2e : **20 s** pour le jalon (05 : 6 s, 06 : 4 s, 07 : 4 s, 08 : 6 s), mesuré en suite et noté au `run.md`.

## Critère de fin
- [ ] Cinq propositions envoyées depuis une sélection en trois clics (L4E-S1, L4E-E1).
- [ ] CA27 à CA37 prouvés, CA35 selon D78 (tableau ci-dessus, identifiants verts).
- [ ] TM3.4 vert en base.
- [ ] L3GU-A4 soldé : aucune clôture de file 9 « traitée hors de l'outil » (capture ou e2e L4E-S2).
- [ ] G4 à G6 servis en vue identifiée (L4E-T4, L4E-R2) ; G7 laissé au reliquat.
- [ ] `pnpm check` puis `pnpm test:e2e` verts ; CI verte, `staging` migré.
- [ ] Cinq propositions chronométrées par le fondateur sur `staging` (ligne F2), ou reliquat explicite.
- [ ] Constats UX J1 à J8 corrigés (fix-1 à fix-3, commits cités) ; P1 à P9 et « plus tard » de `ux.md` au reliquat.
- [ ] Constats de revue L4ET-1, L4ET-2, L4ES-1 corrigés (fix-4, fix-5, commits cités) ; attestation I-4 (§ Revue) ;
  L4ET-3 à 8 et L4ES-2 à 7 au reliquat, L4ES-2 à 4 avant l'ouverture de `production`.

## Écarts, décisions ouvertes, risques
- **D78, D48 contre `17b` §3.2 et `13` RG61, CA35** : ni tarif ni « ⚑ » dans le panneau, ni rémunération ni net côté
  créateur. Ligne de renvoi dans `13` et `17b` (A).
- **Modèles de motif enregistrés (RG54)** : aucun modèle de données. A tranche (table par agent, ou report au Lot 5 avec
  écart) ; s'il faut une décision produit : ligne F.
- **Forme de l'autorisation RG64** : aucune n'existe (EC-L4A-07-12 refuse toujours). A tranche ; D84 : aucune double
  validation obligatoire en métier.
- **Motif de retrait RG63** : aucune colonne (EC-L4A-07-7). A tranche colonne, signature et lecteurs (jamais aux membres).
- **Causes hors des cinq de RG60** : `conflict_of_interest`, `declined_on_campaign` ; messages fixés par A (17b : « Refusée
  le … Un administrateur peut autoriser un renouvellement. »).
- **Jour du plafond** : RG53 dit « jour ouvré », 0407 compte le jour civil UTC (EC-L4A-07-6) ; reste tel quel, écart cité.
- **Maquette** : aucune pour le panneau (branche `demo` non lue) ; gabarit E21 et `17b` §3.2 (D111). Ligne U.
- **Numéros de migration** : le Lot 6.1 prend des numéros `04xx` en parallèle ; A relève les libres le jour même.
- **Risque D45** : la réponse de la recherche identifiée ne doit jamais atteindre une route membre ; T1 le garde.
- **EC-L4E-U-1 (J2, plafond du jour)**, tranché au plus sûr (fondateur : J1 à J8 corrigés dans L4E) : serveur inchangé, il
  juge (RG53) ; l'écran ne désactive rien. Si `sélection > remainingToday`, l'encadré dit « au plus » `remainingToday`
  créations et une ligne d'avertissement (icône et phrase) dit qu'au moins `sélection − remainingToday` créateurs seront
  écartés, le plafond écartant les derniers de la liste : ordre d'écart = ordre du panneau (ordre des cases cochées), que
  0431 parcourt tel quel (`foreach … in array`) ; aucun tri ni choix ajouté. « Au moins » : une autre cause de RG60 peut
  en écarter d'autres. FR seul (D36). Aucun montant (D78), alias seuls (D45).
- **EC-L4E-U-2 (J7, rejeu)**, tranché au plus sûr : aucun changement de contrat ni d'API, aucun identifiant ajouté à
  `failures`. Le panneau rapproche par alias (unique en base, `creator_public_profiles_alias_unique`, 0216) les écartés
  `replayable` de la sélection **envoyée** (copie prise à l'envoi) ; un écarté sans alias, ou dont l'alias n'y figure pas
  exactement une fois, n'est pas gardé. « Retour à la recherche » remplace la sélection par les gardés et l'annonce ;
  envoyés et non rejouables quittent la sélection. Rien d'identifiant ne sort vers une marque (D45, D46).

## Revue

### L4EU — `expert-ux`, ligne U (2026-12-25)
Revue statique du code (`ux.md`, détail complet) : 0 bloquant, 8 jalon, 9 avant production, 3 plus tard ; D45, D46, D78
tenus. Fondateur : J1 à J8 corrigés dans L4E ; J2 et J7 tranchés au plus sûr (EC-L4E-U-1, EC-L4E-U-2).
- L4EU-1 (J1) · jalon · `fix-1` : à 20 créateurs, motif et envoi sous le pli, focus sur le titre ; liste repliée au-delà de 5, pied collant, focus dans le motif.
- L4EU-2 (J2) · jalon · `fix-2` : l'aperçu annonce N créations quand le plafond du jour en laisse moins (EC-L4E-U-1).
- L4EU-3 (J3) · jalon · `fix-1` : envoi refusé muet, « trop court » non écrit en erreur ; compteur d'erreur commun avec `ProposalActDialog`.
- L4EU-4 (J4) · jalon · `fix-1` : `Échap` et ✕ actifs pendant « Envoi… » ; inertes comme « Annuler ».
- L4EU-5 (J5) · jalon · `fix-2` : retrait dans le panneau : focus perdu, rien d'annoncé, état « 0 » absurde.
- L4EU-6 (J6) · jalon · `fix-3` : ‹Espace› ne coche pas la carte focalisée (`17b`:1014) ; ligne d'aide ‹?›.
- L4EU-7 (J7) · jalon · `fix-2` : « Rejouable. » sans geste, la sélection est vidée (EC-L4E-U-2).
- L4EU-8 (J8) · jalon · `fix-3` : « ouvrez la recherche depuis une campagne » affiché sous une recherche déjà liée.
- L4EU-P1 à P9 · avant production · une ligne chacun dans `ux.md` § Avant production ; au reliquat (`21` §8) à la clôture.
- L4EU-L1 à L3 · plus tard · « Reprendre un modèle » (report de Q1, F), panneau FR seul (D36), `Échap` hors panneau ; au reliquat.

### L4ER — `testeur` et `expert-cybersecurite`, ligne R (2026-12-25), plage `ab70d576..67bb6629`
`testeur` : 0 bloquant, 2 jalon, 4 avant production, 2 plus tard ; 107 unitaires et 139 cas base verts, e2e non rejoués
(note 08). `expert-cybersecurite` : 0 bloquant, 1 jalon, 3 avant production, 3 plus tard ; I-4 de 0431 et 0432 conforme ;
D45, D46, D78, RG63, RG64, file 9 et journalisation tenus. `production` permise sous conditions : L4ES-1 corrigé,
attestation I-4, L4ES-2 à 4 au reliquat et traités avant l'ouverture. Correctifs à valider par le fondateur.
- L4ET-1 · jalon · `fix-5` : `L4E-R2` et `L4E-U1` absents sous leur nom (`proposal-routes.test.ts` l. 644+, préfixes `L4E-04`/`L4E-07` ; `proposal-view.test.ts` l. 368, `L4E-fix-2`) ; `L4E-R1` sur un seul `describe` (l. 285).
- L4ET-2 · jalon · `fix-5` : `L4E-U1` promet plus que prouvé : J4 (`Échap`, ✕ pendant « Envoi… ») sans test ; J1 pied collant sans test (focus à l'ouverture prouvé, S1 l. 719).
- L4ES-1 · jalon · `fix-4` : motif personnel (RG54) sans avertissement, copié dans `origin_reason` et lu par la marque avant révélation (0426 `read_invitation`) : nom réel, pseudo, coordonnée ou montant y passeraient (D45, D46, D78).
- L4ET-3 · avant production : messages RG60 mot pour mot en EN (un seul vérifié, l. 506) ; `account_unavailable` au route par identifiant inconnu seulement.
- L4ET-4 · avant production : plafonds lus en table, mais ni frontière exacte (20/21, 60/61), ni valeur variée en table, ni remise à zéro du jour au route.
- L4ET-5 · avant production : concurrence non couverte (deux envois à la limite du jour, deux autorisations simultanées) ; autorisation d'un créateur non consommée par un autre : non prouvé.
- L4ET-6 · avant production : budget e2e 25,2 s pour 20 s (S3 10,8 s), accepté par le fondateur, au reliquat ; éclat sous 7 min 30 non remesuré.
- L4ET-7 · plus tard : réponse perdue après succès en base (`ProposalPanel.tsx` l. 280-314) : « n'est pas parti » trompeur, rejeu sûr (`active_introduction`).
- L4ET-8 · plus tard : jour du plafond civil UTC contre « jour ouvré » (RG53, déjà cité) ; motifs de retrait et d'autorisation non effacés (voir L4ES-4).
- L4ES-2 · avant production : second contrôle serveur des motifs commun et personnels (e-mail, téléphone, URL, `@pseudo`), 400 sur `reason` (`backoffice-proposals.ts:25`, 0431 l. 447-471).
- L4ES-3 · avant production : aucune limite de débit par adresse sur les cinq routes neuves (`member-rate.ts:69-74`) ; `POST /v1/bo/proposals` à 10/min environ, puis retrait, renouvellement, clôture.
- L4ES-4 · avant production : l'effacement (0411) ne vide ni `withdrawal_reason` ni `proposal_renewals.reason` (EC-L4E-01-7) ; revue confidentialité du Lot 6, avec `expert-conformite-rgpd`.
- L4ES-5 · plus tard : renouvellement retiré, `authorisable` revient (0431 l. 958-968) ; alerte dès 2 autorisations par (campagne, créateur).
- L4ES-6 · plus tard : `open_introduction` `influx_proposal` (0431 l. 699-706) ne vérifie pas `agent_profiles.is_active` ; à aligner avec la désactivation d'agent (Lot 5).
- L4ES-7 · plus tard : G4 compte aussi les mises en relation masquées pour l'appelant (EC-L4E-02-1), un nombre seul ; risque accepté.
- I-4 · clôture : aucun `security-reviewed:` dans la plage ; attestation séparée couvrant `5a8dae67 3900ef27 faee9a7c 485f5942 ca22d6d1 11feb51a eda29542 9f186b78 44633bd8 ed973c56 67bb6629`, plus les sha de fix-4 et fix-5.
- Reliquat (`21` §8, clôture) : L4ET-3 à 8 et L4ES-2 à 7, une ligne chacun ; L4ES-2 à 4 avant l'ouverture de `production`.
