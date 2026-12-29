# Lot 4 — Mise en relation courtée et messagerie à trois : découpage en jalons

> 2026-12-19 · Claude Code (`/lot-decoupe`, D77) · Statut : **validé par le fondateur le 2026-12-19 (D113)**
> Sources : `00` §7, `21` §7, `12`, `13`, `11` §E à §J, `04` §5.6, §5.7, §5.9, `18` §10. Durée cadrée : 4 à 5 semaines (`00`).

## Préalables

| Décision ou question | Arbitre | Bloque | État |
|---|---|---|---|
| **P1. Ordre des migrations.** `04` §11.2 place la révélation (`0402`) avant les tables qu'elle remplit : conversations (`0403`), e-mails (`0402c`). Les suffixes `a`, `b`, `c` n'existent pas dans le dépôt, où un numéro est un ordre d'application (EC-37). Proposé : la renumérotation de la colonne « Migrations » ci-dessous | `expert-database`, `architecte` | L4A | ✅ Close 2026-12-21 (`archives/jalons/l4a/modele.md` §1 ; migrations `0401` à `0411`) |
| **P2.** Modèle D112 (`04` §5.7.2) ; fonctions `assert_message_writable`, `on_message_inserted` (`04` §5.7.1 A2) | `expert-database` ; `expert-cybersecurite` (veto) | L4A | ✅ Close 2026-12-21 (`archives/jalons/l4a/modele.md` §8 ; `0404`, `0405`) ; veto de L4A-S : avis rendu avec conditions, L4AS-1 corrigé par `0412`, relecture de `0412` due avant `production` |
| **P3.** `13` Q5 et `11` Q1 : écrites comme ouvertes, réglées par `03` C(21a) à C(21d) (2026-09-19). À clore dans les textes | `architecte` | L4A | ✅ Closes 2026-12-21 (`archives/jalons/l4a/modele.md` §5 ; `13` Q5, `11` Q1) |
| **P4.** `11` Q9 : candidature sur un triplet déjà en file ; `04:3184-3245` propose le support | `expert-database`, `product-owner` | L4A | ✅ Close 2026-12-21 (`archives/jalons/l4a/modele.md` §4 ; `11` Q9 ; `0407`) |
| **P5.** Plafond de demandes actives par marque (`13` Q9) | `chef-de-projet`, `product-owner` | L4B | ✅ Close 2026-12-22 (fondateur : 10, en table ; `archives/jalons/l4b/modele.md` §1 ; `0418`) |
| **P6.** `13` Q3 (CGU modifiées entre-temps), Q4 (retrait d'une acceptation), Q11 (conservation) | Veto `expert-conformite-rgpd` ; juriste | L4D ; `production` | Hypothèses codées (L4D : ré-acceptation si la version de CGU change, aucun retrait d'acceptation, conservation inchangée) ; revue au Lot 6 |
| **P7. Arrivée des messages à l'écran** : aucun document ne fixe le transport. Proposé : relecture périodique par l'API, sans connexion permanente, jamais Supabase depuis le front | `architecte` | L4F | ✅ Close 2026-12-25 (D132 : sondage par l'API ; `archives/jalons/l4f/modele.md` §1) |
| **P8.** Lecture hors journal par un administrateur Supabase (`12` Q9) | `expert-cybersecurite` (veto) | L4G | ✅ Close 2026-12-26 (D113 ; avis `expert-cybersecurite` : autorisé sous conditions C1 X3 et AL74 actifs, C2 accès Supabase et Railway de production limités à 2 personnes sous MFA, C3 CGU du juriste, avant `production` ; `archives/jalons/l4g/modele.md` §8) |
| **P9.** Réouverture d'un fil clos `affaire_signee` (`12` Q7) | `product-owner`, `expert-paiement-facturation` | L4G | ✅ Close 2026-12-26 (réouverture par l'agent participant ou l'admin, motif typé ; après `affaire_signee`, seuls `nouvelle_affaire` et `autre` ; affaire signée jamais touchée, la suivante est une nouvelle affaire ; `archives/jalons/l4g/modele.md` §4) |
| **P10.** Blocage entre parties : motifs, information, recours (`12` Q11) ; `block_reasons` est vide | `product-owner`, `expert-conformite-rgpd` | L4H | ✅ Close 2026-12-27 au titre de `product-owner` (blocage silencieux, motif typé par côté, recours par l'aparté, levée par le côté qui a posé ou un admin ; `archives/jalons/l4h/modele.md` §6) ; hypothèse codée, veto `expert-conformite-rgpd` au Lot 6 |
| **P11.** Documents sans antivirus (`12` Q5) ; 10 Mo demandés contre 8 Mio relayés (`04` §5.7.2) | `expert-cybersecurite` (veto) ; `architecte` | L4I | ✅ Close 2026-12-28 (avis accepté sous six conditions vérifiables, aucun antivirus, seul le WebP ré-encodé stocké et servi ; 8 Mio reçus et stockés, 20 dépôts et 80 Mio par jour ; `archives/jalons/l4i/modele.md` §1, §2) |
| **P12.** Échange direct : un seul non clos, signalement à 12 mois (`12` Q16) | `product-owner`, `expert-conformite-rgpd` | L4J | ✅ Close 2026-12-29 (`archives/jalons/l4j/modele.md` §1 ; `0447`) ; durée de 12 mois à confirmer par `expert-conformite-rgpd` au Lot 6 |
| **P13.** Session du backoffice sur téléphone (D58), annoncée « avant le Lot 4 » | `architecte`, `expert-cybersecurite` | L4K | ✅ Close 2026-12-29 (conditions du poste tenues par le serveur pour toute session, aucun code ; D58 complétée ; `archives/jalons/l4k/modele.md` §1) |
| **P14.** Maquettes des écrans de demande, de candidatures, de suivi et d'acceptation | `expert-ux` ; fondateur | L4B, L4D | ✅ Part L4B close 2026-12-22 (écran 23, validé en F ; `archives/jalons/l4b/`) ; part acceptation close 2026-12-24 (L4D, `archives/jalons/l4d/`) |

D30, D39, D45 à D49, D112 : tranchées. Portée du récapitulatif (`12` Q18) : juriste, avant `production`.

## Jalons

| ID | Objectif | Spécifications | Migrations | Écrans | Tests porteurs | Dépend de | Commits estimés | Critère de fin |
|---|---|---|---|---|---|---|---|---|
| **L4A** ✅ clos 2026-12-21 (`0401` à `0412`) | Le cycle complet existe en base : création, décision, deux acceptations, révélation tout ou rien | `04:2494-3314`, `04:3423-3658`, `04:3969-4465`, `04:4956-5295` ; `03:481-717`, `03:1065-1263` | `0401` introductions · `0402` soumissions, brouillons, plafonds · `0403` affaires · `0404` conversations (`kind`) · `0405` messages par canal · `0406` e-mails · `0407` ouverture · `0408` révélation · `0409` verrou · `0410` décisions · `0411` export et effacement (`archives/jalons/l4a/modele.md` §1) | Aucun | **T18**, TM2, T19 a) à c), T2, TB4 | P1 à P4 | 9 | Migrations appliquées sur `staging` ; le cycle y est rejoué par script jusqu'à la révélation |
| **L4B** ✅ clos 2026-12-23 (`0418` à `0420`) | Une marque demande un contact, un créateur candidate ; chacun suit sa demande | `11:422-666`, `13:226-303`, `09@RG8`, `17:1112-1224`, `17:1846-2020` | — | Profil anonyme (action), fiche de campagne (« Candidater »), Mes candidatures, Mes demandes | TM3.3, T14, `11` CA plafonds | L4A, P5, P14 | 9 | Une demande et une candidature déposées sur `staging`, en file, rien chez l'autre partie |
| **L4C** ✅ 2026-12-23 (`0421` à `0424`, e2e 385/385, CI verte ; `--decide` sur `staging` et captures au reliquat : `archives/jalons/l4c/annexe.md` § Critère de fin) | Le commercial prend en charge, valide, refuse ou réattribue, dans le délai D39 | `13:304-441`, `13:874-926`, `11:667-746`, `17b:652-774` | — | File 8, décision, tableau de bord (délai mesuré) | **TM3**, T15 | L4B | 8 | Deux agents, une entrée : un seul décide ; délai affiché ; refus motivé reçu par son seul auteur |
| **L4D** ✅ 2026-12-24 (`0426` à `0430` ; CI verte ; `--accept` sur `staging` au reliquat : `archives/jalons/l4d/annexe.md` § Critère de fin) | Les deux parties acceptent, l'identité est révélée, la preuve part par e-mail | `13:543-873`, `17:2334-2468`, `16:771-953` | — | Acceptation, attente, refus, détail d'une mise en relation | **T1** (T1.3, T1.6), TM2, T18 d) à g) | L4C, P6, P14 | 9 | Révélation de bout en bout ; deux e-mails reçus ; relances et clôture à 7 jours constatées |
| **L4E** ✅ 2026-12-25 (`0431`, `0432` ; chrono fondateur sur `staging` au reliquat) | Le commercial propose une campagne à plusieurs créateurs en trois clics | `13:442-542`, `17b:775-1017`, `10:300-315` | — | Recherche identifiée (sélection, « Proposer »), compte rendu d'envoi, clôture de la file 9 | TM3.4, `13` CA27 à CA37 | L4D | 7 | Cinq propositions envoyées en moins de temps qu'un appel, chronométrées par le fondateur |
| **L4F** ✅ 2026-12-26 (`0433`, `0434` ; P7 close, D132) | Marque et créateur lisent et écrivent dans le fil commun et dans leur aparté | `12:163-515`, `12:641-737`, `12:1208-1437`, `17:1225-1326`, `20:159-337` | — | Conversations (liste), fil, information préalable, préférences de notification | **T19** d) e), TA1 à TA8, T14 | L4D, P7 | 10 | Un message d'aparté ne change pas un octet des réponses servies à l'autre partie |
| **L4G** ✅ 2026-12-27 (`0435` à `0438` ; P8 et P9 closes) | Le commercial tient la conversation ; toute lecture d'agent est journalisée | `12:244-310`, `12:439-515`, `03:1374-1513`, `17b:1018-1175`, `12:1652-1667` | Supervision, `0412`+ pris à l'écriture (aucun `SELECT` d'agent avant elle) | Conversations, fil à trois espaces, motif de lecture, ajout d'un agent, journal des lectures | **T5**, X1 à X4, T19 | L4F, P8, P9 | 9 | Conversation à trois tenue sur `staging` ; T5.1 vert ; lecture hors participant motivée et visible au journal |
| **L4H** ✅ 2026-12-27 (`0439` à `0443` ; P10 close) | Coordonnées repérées, signalements et blocages traités | `12:351-438`, `12:592-640`, `18:1120-1268`, `04:3759-3834`, `04:4319-4365` | Alertes d'événement · détections et signalements (`0412`+, pris à l'écriture) | Avertissement avant envoi, signaler, bloquer ; file 10, détections à classer | TM7 et corpus, T19 f) | L4G, P10 | 9 | Corpus vert, rappel consigné ; un signalement suit son parcours ; empreinte de tête envoyée hors base (I-3) |
| **L4I** ✅ 2026-12-28 (`0444` à `0446` ; P11 close) | Une image se joint depuis la saisie, contrôlée avant transmission dans le commun | `12:516-591`, `04:3835-3968`, `04:4466-4513`, `17:1327-1355` | Documents (`0412`+, pris à l'écriture) | Dépôt et carte, file 11 | **T20**, TB1 à TB3, TB7, T9 | L4H, P11 | 6 | Document invisible de l'autre partie avant contrôle, reçu après |
| **L4J** ✅ 2026-12-29 (`0447` à `0451` ; P12 close) | Échange direct avec INFLUXX, récapitulatif d'accord, alerte sur un montant confié | `12:1623-1771`, `04:4427-4465`, `04:4514-4549` | Récapitulatif, alerte sur un montant, `open_direct()` (`0412`+, pris à l'écriture) | « Écrire à INFLUXX », file sans commercial, carte récapitulative, alerte | **T20**, TB4 à TB6, `12` CA85 à CA90 | L4H, P12 | 8 | Les trois parcours joués sur `staging` ; aucun montant stocké ni affiché aux membres |
| **L4K** ✅ 2026-12-29 (`0452` à `0455` ; P13 close) | Les deux gestes sur téléphone ; accueils, campagne corrigée après publication ; clôture du lot | `17b:339-368`, `17b:1143-1175`, `17:649-700`, `17:1397-1452`, `17:2192-2206`, `09:200-235` | Selon `09` RG7 | File 8 et conversation du backoffice sur téléphone ; accueils, cloche, correction d'une campagne publiée | `18:1581-1597`, suite complète, revue groupée | L4I, L4J, P13 | 8 | Définition du « prêt » du Lot 4 cochée ; recette du fondateur |

Lecture d'une ligne : `jalon.mjs read docs/mvp/jalons/lot4-plan.md@L4A`.

**Total : 92 commits estimés**, hors revues et clôtures. Ordre : L4A à L4K ; L4E peut passer après L4G sans rien bloquer.
Si un jalon doit sortir du lot : L4J d'abord, puis L4I.

**Dette skill : aucune.** Seule `apollo-lead-sync` dépasse 12 Ko, hors du domaine du lot.

## Reliquat repris (`21` §8)

| # | Jalon qui le traite |
|---|---|
| L2GT-3 (T1.3, T1.6 « après » la révélation) | ✅ L4D 2026-12-24 (T1.3 et T1.6 nommés en base et à la route). Les deux traces « avant production » restent au §8 |
| L3GU-A4 (clôture de la file 9 qui pousse hors plateforme) | ✅ L4E 2026-12-25 (L4E-S2, L4E-T5 : file 9 close par un lot) |
| EC-L4B-1 : accusé par e-mail d'une demande ou d'une candidature (`11` CA56), rendu des e-mails de mise en relation (L4B : accusé à l'écran seulement) | ✅ L4D 2026-12-24 (rendu des sept codes `intro.*` ; `acknowledgement` : valeur d'énumération ajoutée, `archives/jalons/l4d/modele.md`) |
| EC-L4B-2 : « depuis la sélection » livré tel quel par L4B ; reste RG54 (`source_search_query_id`), qui n'entre pas par la porte | ✅ L4K 2026-12-29 (`0453`, RG54 écrit à la création) |
| RUCS-4 (bandeaux obligatoires sur une vue téléphone qui agit) | ✅ L4K 2026-12-29 (bande d'environnement et identité sur les vues et feuilles qui agissent) |
| Hors §8, dus au Lot 4 : `09` RG7, RG8, Q12 (campagne corrigée, lecture « en pause ») | ✅ L4K 2026-12-29 (`0452`, Q12 close) ; lecture « en pause » par les candidats : L4B |
| Hors §8 : I-3 · I-11 (`03` §9) | I-3 : L4H ; I-11 ✅ L4G 2026-12-27 |
| Hors §8 : filtres G4 à G7 de la recherche identifiée (`10`) | L4E pour G4 à G6 ; G7 attend des données |
| Remises de L4A (`archives/jalons/l4a/annexe.md` § Écarts) : purge des brouillons, campagne « candidatures closes » retirée du fil (`11` RG65), plafond de `brand_contact_request` (L4AS-8, P5) | L4B |
| Remises de L4A : relances, expiration à 7 jours, deux politiques de lecture du profil révélé, rendu des e-mails (`template_not_supported` jusqu’alors), rendu du motif neutre depuis `introductions_of()` (jamais `rejection_reason_code`) |✅ L4D 2026-12-24 |

L3GU-A1 à A3, A5, A7 : échéance « avant production », non repris.

## Risques et budget

- **E2e et CI :** cible de 20 s par jalon à écrans (`21` §8, L2D-E2E), soit environ 200 s sur dix jalons, réparties sur
  trois éclats. Plafond : 7 min 30 par éclat. RUH et RUJ ont dépassé leur cible : mesurer la marge à l'ouverture de L4B,
  et prévoir un quatrième éclat si elle est inférieure à 70 s.
- **Anonymisation (D45) :** exposée en L4B, L4C et surtout L4D. Le créateur visé n'apprend jamais un refus (`03` C(18)).
- **RLS et apartés (D47) :** exposés en L4A, L4F, L4G. La charge utile brute est comparée, pas une liste de champs.
- **Coordonnées (D46) :** e-mails de L4D et L4F, vue après révélation, nom des fichiers de L4I.
- **Montants (D48, D78) :** affaire créée vide en L4A, sans taux ni calcul (T16) ; récapitulatif de L4J sans montant.
- **Irréversible :** après la première affaire réelle, `0403` ne s'annule plus (`04` §11.3).
- **Le plus gros risque est L4A** : onze migrations avant le premier écran. Elles partent ensemble parce que la
  révélation écrit dans toutes.
- **`18` §10 exige TM7, absent de `21` §7** : repris en L4H.

## Réponses du fondateur (2026-12-19, D113)

« Oui à toutes tes recommandations » :

1. **Maquettes** de la demande de contact, de « Mes candidatures », du suivi des demandes et de l'acceptation : avant L4B
   et L4D (P14).
2. **Récapitulatif et alerte sur un montant** (`12` RG156 à RG166) : gardés, en L4J.
3. **Gestes de la maquette** : « À répondre », non-lus par espace et émojis en L4G (émojis aussi en L4F), ouverture sur
   l'espace qui a du nouveau en L4F et L4G. Reportés après le lot : épingler, saisie en cours, « marquer non lu ».
4. **Lecture hors journal** par un administrateur Supabase : acceptée par écrit, détenteurs de l'accès limités.
5. **Valeurs de départ** (`13` Q6, `11` Q8) : validées, toutes en table.
6. **Nouvelle proposition après un refus** : par un administrateur, au cas par cas, journalisée.
7. **Liens dans un message** : en clair, non cliquables.
