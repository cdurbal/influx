# RUH-S — Arbitrage `expert-cybersecurite` : sécurité
> 2026-12-10 · P, M, A, B lus · **aucun veto** · consommateurs : 00, 01 à 12, R. `CS`, `CP`, `V` : locales
> `creator-search`, `creator-profile`, `verification`.

## 1. RU-30 : clés gelées (base de RUH-T1)
**A, à l'ouverture** (`b93716c6`, locales inchangées depuis) : `fixtures/frozen-keys-ruh.json`, écrit par 02 avec les espaces
`creator-search` et `creator-profile` dans `frozen-keys.test.ts`, format de RUG : **17 clés**, FR et EN présentes (vérifié).

| Famille (règle) | Clés | Nb |
|---|---|---|
| Oracle de décompte (`10` RG58, RG59) | `CS tooNarrow.title`, `.text` ; `bands.5_9`, `.10_24`, `.25_49`, `.50_plus` | 6 |
| Critères, pas de recherche libre (RG6, RG70) | `CS page.explain` (dialogue, P E02-Q12) | 1 |
| Rien ne sort, nul n'est prévenu (RG51, RG61.5, D46) | `CS list.delete.confirm`, `selectionRequest.messageHelp`, `selectionRequest.sent.note` | 3 |
| Aperçu exact, couches (`07` RG104, D45, D46) | `CP preview.explain`, `.beforeIntro`, `.afterIntro`, `.afterEmpty.noNetwork`, `.afterEmpty.nothingIdentified`, `.notPublished`, `.observed` | 7 |

- **S-1** : `selectionRequest.sent.note` reste **entière** sur la confirmation (E09.3-S08 retire « Aucun créateur n'est
  prévenu », RG61.5) ; écart `R06b` §7 (00).
- **B, nées en 01**, « gelée RU-30 » dans `textes.md`, ajoutées au fichier par la ligne qui les écrit (valeur de `textes.md`) :
  E02b.1-S04, S22, S36, S40, S42 ; E09.1-S03 ; E09.2-S06, aide de la note ; E09.3-S01, S03, S06, S09 ; E15.1-S09, S14, S16,
  S21 ; « Rien n'a été envoyé. » (12). RG61.6 mot pour mot, plus « Aucun créateur n'est prévenu » ; ni nombre, délai chiffré,
  promesse de contact ou de lot, ni nom de commercial (RU-37).
- **S-2, badge** (gelées par RUI-T1) : texte `V verif.badge.accountVerified.label`, `.audienceVerified.label`
  ({network}, {date} de `badges[].since`) sur E02b (S13, S23), C54, E15 ; carte photo C31 : icône dont le **nom accessible** est ce
  libellé (D88, RU-02). Au même endroit (`08` RG7) : `verif.badge.accountVerified.help` ; sous S22, une fois dès qu'un badge est
  montré, jamais replié : `verif.advertiser.disclaimer` puis `V ownership.affirm.not.authenticity` (RG10 mot pour mot).
  `verif.badge.audienceVerified.help` exclue côté marque : sa période n'est pas servie (`creator-projection.ts:39-42`).
  **« Profil vérifié » (E02.1-S24, E02b-S03, E09.2-S12, X2) jamais écrit** : `08` RG13 (aucun badge global), RG6.
- Page du réseau (11b, 12) : `V ownership.affirm.*` (affirmations, cinq négations) avant le geste ; `verif.ownership.neverAsk`
  avec le code ; `audience.deposit.instructions.*`, `audience.deposit.private` avec les captures ; `CP layer.*` (RUF).

## 2. Anonymat (base de RUH-T2) : D45, D46, RG48, RG65, `17` §7.1, RUBS-3
- E02b-Q5 : **accord** (pastille de l'alias, « Sur INFLUXX depuis » retirées ; règle 2, RG49). *Annulé par le fondateur
  (2026-12-11) : pastille et ancienneté au mois selon S2 (`modele-secu-anciennete.md`), dont la forme de RUH-T2 remplace
  ci-dessous l'assertion des deux premiers caractères de l'alias.*
- Rendu de la seule couche A servie (carte, `residenceRegion`, raisons, vigilance) ; l'alias, seul segment dynamique d'un nom ;
  `alt=""` partout ; aucun `title` ; aucun accord de genre tiré d'une donnée (RG49) ; région nulle : pays seul. Adresse :
  alias, critères en codes, `list` d'une liste de la marque ; jamais un id de compte ou de visuel.
- **S-3** (A §5) : la variante de marque du corps partagé est typée sur `CreatorProjectionBefore` ; pseudo, lien, chiffres
  exacts : emplacement rempli par E15 seul (test unitaire de type).
- **RUH-T2** (e2e, écrans de marque, FR et EN) : `main.innerHTML`, adresse, `history.state`, `localStorage`, `sessionStorage`
  sans marqueur de T1 semé dans la couche identifiante ; aucun élément au texte égal aux deux premiers caractères de l'alias ;
  dans `main` : aucun `img[alt]` non vide, `[title]`, `a[href^="http"]` ; `img[src]` en `data:` ; `data-*` : codes, booléens,
  alias, id de liste ; jamais id de compte, clé d'objet, URL, nom de fichier.

## 3. Lectures (base de RUH-T3) : RG66, RG59, RG63, images, CA39.5
- RG66 : un `GET …/profiles/:alias` par montage et alias (`AnonymousProfileScreen.tsx:79-105` gardé) ; ni préchargement,
  survol, focus, retour en ligne, `router.replace` de `list`, galerie ni carrousel n'en relisent. E15 : `GET /v1/me/creator-profile/preview`
  et ses images propres, aucune route de recherche ni de sélection.
- Une recherche par geste d'application (P E02-Q2) ; aucun réessai seul, 429 compris.
- RG59 : ni nombre exact, ni total de pages ; `bands.*` seules. RG63 : ni export, « tout sélectionner », `download`, `Blob`,
  copie ou impression de C54, ni ajout groupé.
- Images (A §3) : **accord**. Ids déjà servis (`visuals` ≤ 8, approuvés, CA6) ; octets par le relais (`0327:534-591` :
  alias listé pour l'appelant, visuel approuvé), sans journal ni décompte (L3F). 36 lectures par page au pire (150 si
  `page_size` = 50) ; au-delà de 240/min par adresse (`member-rate.ts:39`), 429 : visuel retiré **sans réessai** (T15.3).
- CA39.5 : `shortlistId` = id d'une liste lue chez la marque (A §4), jamais recopié de l'adresse sans lecture ; corps sans
  alias, nom de liste ni note ; liste d'autrui : 404 du serveur (RG61.4), case absente.
- **RUH-T3** : appels et corps interceptés par écran contre A §3, §4, §6 ; tout appel hors liste échoue.
- D60 : note, message et brouillons en mémoire de page seule (ni stockage, adresse, `history.state`) ; ni `console`, ni tiers.

## 4. D48, D78 : aucun montant
- RUH-T7, T16 ; « € », « EUR », « commission », « net », « tarif », « budget » absents de `main` (contrôles de RUG).
- **E02b.1-S40 : accord** (formule de D95 (2)) : ni chiffre, devise, taux, délai, nom, coordonnée ni appel à contacter.

## 5. E15-Q4, RG104, ligne 10
- **E15-Q4 : texte non cliquable** : ni `a`, `href`, ni « (ouvre … hors INFLUXX) » (S17) ; adresse saisie (RUBS-5), sans usage.
- **RG104, décor** (P E15-Q1, B §5) : **accord**. `span` dans un `div inert` : ni `button`, `a`, `input`, `[href]`,
  `[tabindex]`, rôle interactif, ni donnée (nom de liste, compteur) ; S21 hors du `inert`. « Proposé car » (M §7) : `before` seul.
- **Ligne 10** (F0 Q5 = a) : **accord**. `joinedSelection` déjà servi (`backoffice-queues.ts:749`) : alias en ordre de
  `position`, lien interne vers la fiche dont la lecture est journalisée (`15` RG40) ; ni id de compte écrit, nom de liste
  ni note (RG61.3) ; alias nul : libellé neutre ; aucune lecture neuve.

## 6. Demande groupée (F0 Q12 ; P §3, A §7) : accord sous conditions
- **S-4 Route** : corps `strictObject` (`requestIds` uuid distincts, 40 au plus, absent `[]`), 400 avant la session ; autre
  rôle : 404 de `asCreator` ; id inconnu **ou d'autrui** : même 404, même corps (T14.3, T14.4), rien d'écrit ni renvoyé.
  `member-rate.ts` inchangé : ses propres demandes, bornées, une transaction (T15.2 vise l'annuaire) ; RG60 au geste, T9.8.
- **S-5 Porte** : compte de `influx.current_account_id()`, jamais un paramètre ; `search_path = ''`, `REVOKE ALL FROM PUBLIC`,
  `EXECUTE` à `influx_creator` seul ; aide de profil : compte du contexte, `EXECUTE` au seul propriétaire de la porte ;
  `submit_own_creator_profile()` retirée à `influx_creator` (un chemin) ; `awaits_ownership()` jamais à un membre, `anon` ni
  `authenticated` ; ni `BYPASSRLS`, ni droit neuf sur `verification.evidence_files` ou `storage` d'un propriétaire atteint (T9.6).
- **S-6 Tout ou rien** : tout contrôlé avant d'écrire ; un refus laisse demandes, profil, `audit` et `outbox` inchangés (RUH-T8
  les compte) ; verrous : vitrine, puis demandes par `id` croissant ; un échec de verrou annule tout, `unavailable` sans
  détail ; double clic : rien d'écrit, même réponse (G7).
- **S-7 Examen** (G3, G4) : la garantie est **à l'examen**. Audience à propriété ouverte : ni listée, ni comptée, ni ouvrable
  (A), **et** `open_request()`, `read_request_dossier()`, `read_evidence()` la refusent comme un id inconnu : aucune ligne
  `verification.evidence_viewed` avant la propriété (RUH-T8). Close par conséquence : journal par demande, sans agent ; pièces
  purgées comme une demande close sans décision (`0223`). RG60 ne la compte pas : accord (les refus de propriété comptent).
- **S-8 Code et captures** (12, D95 (5)) : code au seul bouton ; ni visite de `?step=3&network=`, ni ajout de ligne, ni focus
  n'appellent `open_own_request` (RUH-T9) ; code dans son bloc et au presse-papiers au geste « Copier », jamais en adresse,
  stockage, `history.state`, `data-*`, `title` ni journal ; `network` lu par énumération (A §8). Captures : routes actuelles,
  octets bruts ; assertions RUI-T2 (`verification-creator.spec.ts:740-777`) portées sur la page du réseau.
- G5 : **accord** ; `publish_creator_review_entry` refuse sans badge actif même appelée seule (RUH-T8). Statuts neutres (B §7) :
  accord (RG6, RG13).

## 7. I-4 (`security-reviewed:`)
| Commit | I-4 | Motif |
|---|---|---|
| 02, 06, 07 | **oui (ajoutés)** | 02 : adresse lue, une recherche par geste (RG63), 429 ; 06 : 1re lecture de `visuals` ; 07 : notes, C54 sans export |
| 03 à 05, 08 à 12 | oui (plan) | RUH-T2, RG66, §3, S-2 ; CA39.5, S-1 ; S-3, §5 ; ligne 10 ; S-4 à S-8 |
| 00, 01, 11b | non | Documents ; 11b : présentation, aucun appel neuf |

Attestation de R : `security-reviewed: <date> covers <02> <03> <04> <05> <06> <07> <08> <09> <09b> <09c> <10> <11> <12>`
(09b, 09c ajoutés par S2).

## 8. Relecture de P, M, A, B : accord partout
| Décision | Condition |
|---|---|
| P E02-Q2, Q7, E02b-Q3 ; A §2, §3, §9 ; B §2 | §3 ; `onFirstGesture` ni au focus ni au clic |
| P E02-Q8 ; M §5 | RG50 tient par l'API : carte et profil au même schéma (CA6) ; un champ au profil seul = veto |
| P E02b-Q4, Q5 ; M §3 ; B §3, §4 | S-2 ; §2 |
| P E09-Q9 ; A §1, §4 | CA39.5 ; liens portant le seul `list` de l'adresse |
| P E15-Q1 ; M §7 ; B §5 | §5 |
| M §1, §6 | Aucun filtre neuf ; barre en intervalle, ni « Autres » ni reste (RG81) |
| A §5, §6 | S-3 ; note : D60, un envoi en vol |
| P §3 ; A §7, §8 ; B §6, §7 | S-4 à S-8 ; `network` code fermé ; EC-RUH-A-3 : 11, 11b, 12 au même push (R) |

**Arrêts : aucun.** Aucun veto ; aucune décision n'exige de serveur hors F0 Q9 et Q12.
