# Jalon L4F — annexe

## Tests
| Identifiant | Niveau | Ce qu'il prouve | Ligne |
|---|---|---|---|
| L4F-T1 | base | Liste et fil d'un membre : non-lus, dernière activité, ordre et état tirés de ses canaux visibles ; un aparté adverse écrit ou lu ne change aucune ligne servie (RG118, RG146, T19 b) | 01 |
| L4F-T2 | base | Envoi : canal obligatoire, idempotence par clé et canal (second appel = premier message), 1 à 10 000 caractères, plafonds 20/min et 300/jour lus en table, alerte (RG35, RG40, RG120, cas 3) | 01 |
| L4F-T3 | base | Accusé : la marque lit le curseur commun du créateur et réciproquement ; jamais un curseur d'agent ni d'aparté (RG53, RG54, RG133) ; nom d'agent « Prénom », jamais `sender_account_id` (RG5, RG6) | 01 |
| L4F-T4 | base | Notification : un événement par destinataire et canal, jamais vers l'autre partie pour un aparté ; troisième e-mail d'un cycle refusé par l'unicité (TA8) ; rappel à 24 h unique ; lecture qui réarme (RG93, RG94, RG136, RG138) | 02 |
| L4F-T5 | base | Information : une prise de connaissance par compte et par version, `acknowledgement`, version et langue, rien d'autre (RG104, `04` §5.1) ; préférence si F la retient (CA52) | 02 |
| TA1 à TA4, TA6 | base | Rejoués tels quels (L4A, `t19-private-channels.test.ts`) : aucun cas retiré | 01 (rejoué) |
| L4F-R1 | route | Liste, fil, curseur, envoi : 404 unique pour un canal interdit, un fil d'autrui ou inconnu, corps identique (T14.1 à T14.4) ; 400 sans canal ; 409 par état avec code ; 429 plafond ; aucune coordonnée ni montant (T1, T16) | 03 |
| L4F-R2 | route | E-mails : ni texte ni extrait, nom selon RG5, campagne, référence, lien vers le fil ou l'espace privé, rappel de supervision ; envoyé malgré un retrait de consentement (CA47 à CA53, CA73, CA74) | 04 |
| L4F-R3 | route | T19 d) : réponses brutes de liste, fil commun, fil de son aparté et compteurs identiques octet pour octet (hors horodatage de réponse) avant et après écriture et lecture de l'aparté adverse ; T19 e) à la route | 09 |
| L4F-S1 | e2e | Liste des deux espaces, ordre, non-lus en chiffres, ouverture sur l'espace qui a du nouveau | 05 |
| L4F-S2 | e2e | Fil : en-tête visible sans défiler, bandeau, `tablist`, message système distinct, accusé dans le commun seulement, encart de pause qui renvoie vers le privé | 06 |
| L4F-S3 | e2e | Saisie : phrase d'audience reliée au champ, « Envoyer en privé », brouillon gardé par espace, échec « non envoyé » et « Réessayer » | 07 |
| L4F-S4 | e2e | Écran d'information au premier fil, absent au second ; « Qui peut lire ? » sans mot interdit ; préférence (si F) | 08 |
| L4F-E1 | e2e | Bout en bout : révélation, message commun, réponse en aparté, l'autre partie ne voit rien (réponse d'API comprise), e-mail en file sans texte, 375 px et EN | 10 |

Planchers : T1, T14, T16 et T19 restent verts ; `t1-anonymisation` reçoit l'inventaire des routes neuves.
Budget e2e : **20 s** pour le jalon (05 : 3 s, 06 : 5 s, 07 : 4 s, 08 : 3 s, 10 : 5 s), mesuré en suite et noté au
`run.md` ; éclats sous 7 min 30.

## Critère de fin
- [ ] Un message d'aparté ne change pas un octet des réponses servies à l'autre partie (L4F-R3, L4F-T1).
- [ ] T19 d) et e) verts ; TA1 à TA4, TA6 rejoués ; TA8 vert (L4F-T4).
- [ ] T14 vert sur les routes neuves (L4F-R1) ; T1 et T16 verts.
- [ ] CA17 à CA19, CA26 à CA28, CA47 à CA53, CA55 à CA57, CA59 à CA65, CA69 à CA75 prouvés ou renvoyés à leur jalon
  (L4G, L4H) par une ligne de l'annexe.
- [ ] Les deux espaces lus et écrits par la marque et le créateur, FR et EN, 375 px et 1 440 px (L4F-E1, captures).
- [ ] Constats UX « bloquant » et « jalon » corrigés (lignes `fix`) ; le reste au reliquat.
- [ ] `pnpm check` puis `pnpm test:e2e` verts ; CI verte, `staging` migré.
- [ ] Constats de revue soldés ou au reliquat ; attestation I-4 de 01 et 02.

## Écarts, décisions ouvertes, risques
- **P7, transport** : aucun document ne le fixe. Proposé : relecture périodique par l'API (sondage), sans connexion
  permanente, jamais Supabase depuis le front. A tranche et l'écrit en décision (D131 si libre).
- **CA52 contre `17` §6.5** : `12` CA52 et RG97 offrent « immédiat » ou « récapitulatif quotidien » ; `17` §6.5 dit
  « ni préférences par type ». A propose ; la ligne F tranche (produit).
- **Texte de `supervision_notice`** : aucune version publiée. A fixe la forme (version FR et EN depuis RG103 et RG141,
  sans les mots de RG105 et RG142) ; rédaction définitive : juriste et veto `expert-conformite-rgpd`, porte
  `production` (RG107, `12` Q1).
- **Idempotence et plafond** : aucune colonne ni compteur en base (0405). A tranche (clé en table ou en colonne,
  compteur lu en table, alerte).
- **Accusé entre parties** : la politique de 0405 ne sert que son propre curseur ; il faut une porte qui lit le
  curseur commun de l'autre partie seulement.
- **Nom de l'agent** : `sender_account_id` n'est jamais lu par un membre ; il faut une porte qui rend « Prénom » par
  message.
- **Lien du fil dans l'e-mail** : le contrôle de sortie du connecteur n'admet que le lien de la fiche (D130) ; A
  dit comment ouvrir le lien du fil et de l'espace privé sans élargir le contrôle.
- **Ouverture sur l'espace qui a du nouveau** (D113, point 3) : règle de choix à fixer par A quand les deux en ont.
- **Émojis** (D113, point 3) : saisis comme du texte, aucun champ ; sélecteur ou clavier du système, A tranche.
- **Hors ligne** (`17` §4.7) : bandeau et saisie conservée en mémoire seulement (aucun stockage navigateur, D37).
- **Agent écrivant** : aucun écran agent avant L4G ; les tests écrivent ses messages par la porte agent de 0405.
- **Numéros de migration** : le Lot 6.1 prend des `04xx` en parallèle ; A relève les libres le jour même.
- **Risque D47** : une donnée dérivée qui bouge avec l'aparté adverse (tri, compteur, état, e-mail) est un défaut
  bloquant ; L4F-R3 compare la charge utile, pas une liste de champs.

## Revue

### L4FU — `expert-ux`, ligne U (2026-12-26)
Revue statique (code, locales, tokens, maquette `proto-messagerie.html`) ; hauteurs à 375 px calculées. Détail : `l4f/ux.md`.
Aucun constat bloquant ne touche D46, D47 ni D78. Arbitrage du fondateur le 2026-12-26 (destination en fin de ligne).
- L4FU-B1 · **bloquant** · fil mobile en page qui défile : en-tête et onglets sortent de l'écran, saisie sous la flottaison (`ThreadScreen.tsx` 263-425, `thread-classes.ts` 43-48 ; RG28, D112) → `UX-fix`.
- L4FU-J1 · **jalon** · l'encart d'état remplace la saisie sans annonce ni focus et cache le brouillon gardé (RG39) → `UX-fix`.
- L4FU-J2 · **jalon** · cadre fermé de l'aparté absent, fond à 1,07:1 seul (`20` §7.5) → `UX-fix`.
- L4FU-J3 · **jalon** · deux liens « Qui peut lire ? » au même nom dans l'aparté, deux fenêtres différentes → `UX-fix`.
- L4FU-J4 · **jalon** · `role="log"` lit tout l'historique à l'ouverture et au changement d'onglet → `UX-fix`.
- L4FU-J5 · jalon, **reporté plus tard** par le fondateur · aucun avatar (`20` §7.5, maquette `.av`) : non ajouté → reliquat.
- L4FU-J6 · **jalon** (D78) · `empty.private*` sollicitait « budget maximum » et « tarif plancher » : variante « une hésitation, une contrainte, une question », FR et EN ; `20` §7.7 aligné le 2026-12-26 → `UX-fix`.
- L4FU-A1 à A5 · avant production · icône d'agent égale à celle de « Vérifié » ; « lu » avancé sans voir le dernier message ; brouillon perdu en quittant le fil ; `max-w-[85%]` en dur ; mesure sur téléphone après B1 → reliquat.
- L4FU-P1 à P4 · plus tard · Ctrl+Entrée non dit ; invite permanente sous un champ vide ; un bouton primaire par carte de la liste ; aucune annonce d'un aparté reçu pendant la lecture du commun → reliquat.

### L4FR — `testeur` et `expert-cybersecurite`, ligne R (2026-12-26), plage `8fe62559..3b1b50cf`
`testeur` : 0 bloquant, 1 jalon, 2 avant production, 5 plus tard. `expert-cybersecurite` : 0 bloquant, 1 jalon,
2 avant production (dont un au Lot 5), 3 plus tard. Correctifs « jalon » : `fix-1` (L4FS-1, couvre L4FT-3) et `fix-2`
(L4FT-1), à valider par le fondateur ; le reste au reliquat (`21` §8, à la clôture).
- L4FS-1 · **jalon** · `fix-1` : les plafonds RG40 de `messaging.send_message` se contournent par envois simultanés
  (`0433_messaging_member_conversation_doors.sql` l. 1066-1081, comptage ; l. 1137-1144, insertion). Scénario : un compte
  à 19 messages dans la minute envoie depuis deux sessions à la fois ; en READ COMMITTED, chacune compte 19 sans voir
  l'insertion non validée de l'autre et les deux passent : 21 messages dans la minute (CA26) ; N envois parallèles
  dépassent de N − 1, de même pour 300 par jour. Correctif : juste après le contrôle de l'information (l. 1040-1043),
  `perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('messaging.send_message:' || v_account::text, 0));`
  (motif de `0314` l. 521) : rejeu de clé, comptage et insertion d'un même compte en une étape. 0433 n'est pas poussée :
  modifiée sur place. Preuve : deux sessions concurrentes au 20e message (une seule passe) ; deux envois simultanés de
  même clé (un message, l'autre rejoué).
- L4FT-1 · **jalon** · `fix-2` : l'annexe n'a aucune table CA → test ; la case « CA17 à CA19, CA26 à CA28, CA47 à CA53,
  CA55 à CA57, CA59 à CA65, CA69 à CA75 prouvés ou renvoyés » du critère de fin n'a pas de preuve. Correctif : un tableau
  CA → identifiant du test ou renvoi (CA28 à L4G ; CA51 et CA52 au Lot 5, CA52 acté par le fondateur le 2026-12-26).
- L4FT-2 · avant production : budget e2e de 33,5 s accepté (ligne 10) contre 20 s écrits au § Tests ; aligner l'annexe,
  remesurer après UX-fix.
- L4FT-3 · avant production, couvert par `fix-1` : deux envois simultanés de même clé et canal (branche
  `unique_violation` de `send_message`) sans test.
- L4FT-4 · plus tard : bornes des plafonds `message_max_per_minute` et `message_max_per_day` non éprouvées.
- L4FT-5 · plus tard : le sondage `apps/web/src/components/conversations/use-poll.ts` (D131) sans test propre.
- L4FT-6 · plus tard : CA19 prouvé en base seule ; aux routes, PATCH, PUT et DELETE d'un message → 404 non éprouvés.
- L4FT-7 · plus tard : nettoyage des fixtures des tests du jalon.
- L4FT-8 · plus tard : rappels au-delà de 48 h (cycle de non-lecture) non éprouvés.
- L4FS-2 · Lot 5 au plus tard : l'alerte AL73 (`messaging.message_cap_alerts()`) servie par `GET /v1/bo/alerts`.
- L4FS-3 · avant production : texte de `supervision_notice` à rédiger par le juriste, veto `expert-conformite-rgpd`,
  tenu par `assertReadyForProduction`.
- L4FS-4 · plus tard : `security.message_channel_forbidden` (`apps/api/src/domains/conversations/member-routes.ts`
  l. 220-224) sans identifiant de conversation ; l'ajouter, jamais un compte ni un texte.
- L4FS-5 · plus tard : `body` sans `.max(20_000)` dans `sendMessageBodySchema` (`packages/contracts/src/conversations.ts`
  l. 101-105) ; la base seule borne à 10 000.
- L4FS-6 · plus tard : politiques `influx_intro_owner` de 0434 sans garde explicite « sans session »
  (`influx.current_account_id() is null`, l. 127, 159, 167, 234) ; condition `identity_revealed_at is not null` à
  rendre explicite.
- I-4 · clôture : aucun `security-reviewed:` dans la plage ; après `fix-1`, attestation séparée
  `security-reviewed: 2026-12-26 covers c75dfdc5 dba4c89c 6d1cf0ff 190b82e8 a7850a9a 1a3608b4 c7c96ee2 86a3abb2 90d89ad2
  7e2ae546 3b1b50cf`, plus le sha de `fix-1`.
- Reliquat (`21` §8, clôture) : L4FT-2, L4FT-4 à 8, L4FS-2 à 6, une ligne chacun ; L4FT-3 soldé par `fix-1`.
