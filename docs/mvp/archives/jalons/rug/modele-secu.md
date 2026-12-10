# RUG-S — Arbitrage `expert-cybersecurite` : sécurité
> 2026-12-07 · P, A, B lus · **aucun veto** ; aucun cas `db-tests` hors CA2-bis (06), rien au serveur · consommateurs :
> 00, 01 à 09, R. `CV` `campaigns-creator-view-route.test.ts`, `FR` `campaign-feed-route.test.ts`, `CF`
> `campaigns-creator-feed.test.ts` (`apps/api/db-tests/`).

## 1. RU-30 : clés gelées (base de RUG-T1)
`fixtures/frozen-keys-rug.json`, écrit par 02 avec l'espace `campaign` dans `frozen-keys.test.ts`, format de RUF, valeurs
de l'ouverture (`70c12594`, locales inchangées depuis) : **8 clés**, mêmes en FR et EN, toutes présentes (vérifié).

| Famille (règle) | Clés `campaign:` | Nb |
|---|---|---|
| Couches (`09` RG110, RG83) | `layer.public`, `layer.internal` | 2 |
| Zone interne (RG83, D78) | `form.internalNotice` | 1 |
| Commission incluse, aucun montant (D48, D78) | `budget.bandBrand`, `budget.negotiate` | 2 |
| Notices (`09` RG40, RG32) | `usageRights.warning`, `disclosure.notice` | 2 |
| Candidature (`09` RG80) | `application.validationNotice` | 1 |

- **Déclaration RG85** : aucune clé ; texte de la base (`references.authorizationDeclarations`, haché à l'envoi), nom de
  la case mot pour mot ; case **décochée à chaque arrivée** sur E07.6 (état local, jamais en adresse ni en stockage) ;
  `declarationLocale` envoyé coché seulement (`campaign-api.ts:56-66`). Spec 05 : non cochée au chargement, libellé semé.
- **Badge** : `brand-profile:badge.label` (gelée, RUI-T1) seul texte du badge sur C48 (fil, E07.6) et E08.2 ; aucun
  libellé neuf (D34 ouverte).
- **Rendu** (RUF §1) : clé visible sans geste dès que son champ l'est, avant lui dans le DOM, dans son repli s'il est
  replié ; C14 `wrap`, jamais `iconOnly` ni infobulle ; texte entier, jamais « Public » ni « Interne » seul (RG83 :
  interne = jamais publié). Chaque C24 : titre `layer.internal`, corps `form.internalNotice`. RG32, RG40 : C17 jamais
  repliées. RG80 : S-4.
- **Non gelées**, 01 réécrit, sens gardé : `publish.sensitiveNotice` (« relecture plus attentive ») : ni chiffre ni
  durée, côté marque seul (E07.6 ; E07.7, E12, E18 si `sectorIsSensitive`), jamais dans C48, l'aperçu ni E08 (RG98),
  sans second avis ni validateur ; `record.noApplication` sans date ; `preview.banner` garde « exactement » et « rien
  n'est envoyé ni publié » (RG102) ; phrase du bouton inerte (S-6) ; `form.blocks.internal`, `budget.internalPilot`,
  `fields.{internalReference,productValueBand}.help` (jamais « visible d'un créateur ») ; `rejection.*`,
  `refusal.*` (RG90, inchangées). Sans appelant après 04 : `budget.{creatorSees,noNature,creatorNature}` (RG102).

## 2. D78, RUBS-4 : valeurs jamais lues par un créateur (RUG-T6, RUG-T7)
| Valeur | Preuve serveur | Verdict |
|---|---|---|
| `budgetBand`, `productValueBand`, `currency` | `CV` CA75 l. 382 ; fil CA10 `FR` l. 188 ; fiche CA4, CA10 l. 381 ; porte `CF` l. 513 | suffisant |
| `totalBudgetMinor` | `CV` CA41 l. 368 ; CA10 | suffisant |
| `internalReference`, `maxApplications` | `CV` l. 412 ; `FR` l. 381 | suffisant |
| notes, commercial, validateur | `CF` TM5.6 l. 1225, l. 513 ; non servis à la marque (`campaign.ts:419-485`) | suffisant |
| caractère sensible, déclaration RG85 | `CV` l. 429 | suffisant |
| contact, site (RG81, RU-23) | `FR` CA5 l. 408 ; `CV` CA64 l. 451, RUD-T10 l. 484-490 ; T1.6 | suffisant |
| candidatures reçues (RG82) | aucune colonne servie ; TM5.6 | suffisant |

**Aucun cas D78 à ajouter** : RUG-T6 = le seul cas CA2-bis de 06 (F0 Q8). RUG-T7 : T16 vert ; aucune arithmétique sur
une valeur monétaire (tranche par son libellé `price_band.*`, `{currency}` en paramètre) ; les contrôles « € », « EUR »,
« commission », « net créateur », « @ » (`creator-campaigns.spec.ts:189, 428, 631`, `campaign-record.spec.ts:91`) gardés
et posés sur E08.1, E08.2, l'aperçu et la région de la carte C48 de E07.6.

## 3. RG24, F0 Q6 (fiche close) : **accord**
Réponse unique prouvée : `CF` l. 1147 (inconnue, en pause, close par l'échéance, marque suspendue : un corps), l. 708
(`closed`, brouillon, en examen, refusée : même corps) ; 404 `FR` l. 426-469. Écran : un seul état « n'est plus ouverte »
pour tout 404, sans titre ni marque, même tenus en mémoire du fil ; carte close sans lien (RG26). Côté marque,
`/campagnes/[id]` d'autrui ou inconnue : un seul état (T14.3, `t14-campaigns-route.test.ts`).

## 4. RG81, RU-37, RU-23, fichiers
- Aucun contact de la marque ; aucun commercial nommé (« votre commercial », pause `influx` = « INFLUXX ») ; aucun
  `owner` servi à la marque.
- **C53 membre** : `actor` et `reads` **sortent du type des props**, pas seulement inutilisés (test de catalogue) ;
  lignes de `campaignHistoryOf` faites de clés et de dates servies, jamais d'un texte libre ; `reviews` sans agent
  (`campaign.ts:472-477`, RUD-S E18-Q5) ; `memberMessage` pour `illicit_content` et `other` seuls, tel que servi.
- Site jamais servi au créateur ; lien de la marque de l'aperçu en texte ; logo `data:image/webp` de `{contentType,
  data}` validé ; `alt` = nom de la marque, jamais un nom de fichier.

## 5. RUBS-5, journaux, serveur, domaine
- RUBS-5 (A §7) : **accord**. Liens de `campaign.id` servi, de l'étape et de la langue ; `?from=` lu par énumération
  (`previewOriginOf`, puis `stepOfQuery`), jamais recopié en lien ; chaque spec : aucun `a[href^="http"]` dans `main` (+0 s).
- D60 : aucune ligne serveur ; web : ni `console` ni outil tiers ; `?step` = `1` à `5`, `verifier`, `review` ;
  `history.state` sans valeur de champ ; drapeau E07.7, mode correction, formats décochés, case RG85 : état React,
  jamais stockage ni adresse.
- RUG-T3 : mêmes appels, mêmes corps ; `PATCH` sans format décoché ni `totalBudgetMinor` ; `flush()` n'envoie que le
  brouillon en attente ; une soumission à la fois ; admis : `GET …/creator-view` relu à chaque arrivée sur E07.6.
- Exception `packages/domain` **non employée** (A §2 (b)) : diff vide exigé. RUG-T2 lie la table aux codes du serveur ;
  le web ne juge jamais qu'une campagne est complète (`…/submit`, CA3).

## 6. I-4 (`security-reviewed:`)
| Commit | I-4 | Motif |
|---|---|---|
| 02 | **oui (ajouté)** | `?step=`, historique (§5) ; C24 de la référence (§1) ; bloc produit transitoire ; `flush` |
| 04 | oui (plan) | C24 valeur, devise, tranche (D78, RU-31) ; S-1 ; bloc créateur retiré, S-7 |
| 05 | oui (plan) | RG85 (§1) ; notice D86 (`suspended` neutre) ; carte S-5 ; badge daté S-2 |
| 07 | **oui (ajouté)** | Valeurs internes de la marque S-3 ; C53 (§4) ; pause INFLUXX sans nom (RU-37) |
| 08 | oui (plan) | Aucun montant (§2) ; RG24 (§3) ; S-2 ; S-4 ; aucun contact |
| 09 | oui (plan) | Aperçu : `creator-view` seul, S-6, lien de marque en texte |
| 00, 01, X1 | non | Documents ; X1 à comportement constant |
| 03, 06 | non | Mêmes appels (RUG-T3) ; 06 : liste propre, `missingCount`, `db-tests` non livré |

Attestation de R : `security-reviewed: <date> covers <02> <04> <05> <07> <08> <09>`.

## 7. Conditions ; relecture de P, A, B
- **S-1** (B §2 E07-Q12) : nature et nombre de créateurs sont **publics** (RG98) : hors C24, sous `layer.public`
  (invariant 7, A §2) ; B, qui les range dans « Interne », est corrigé (00).
- **S-2** (P E08-Q4, B §3 E07-Q23, §6) : la **date du badge reste** sur la carte (fil, E07.6) : `06` RG53, `08` RG4 (« sans
  exception », défaut bloquant), `verification:brand.affirm.byHand` gelée (« la date s'affiche à côté du badge ») ;
  texte `brand-profile:badge.label`, icône décorative, jamais tronqué avant la date. 00 : RG15 garde badge **et** date.
- **S-3** (P E18-Q6) : sur E18, référence, tranche, valeur et devise sous C24 ; « notes » : non servies à la marque,
  rien à montrer ; budget total (`totalBudgetMinor`) non affiché : jamais saisi au pilote (EC-L3B-10-1), sa mise en
  unités serait un calcul (T16.1) : Lot 5, `architecte`.
- **S-4** (B E08-Q7, P E07-Q9) : « Pour candidater » porte `application.validationNotice` puis `budget.negotiate`, mot pour
  mot ; la mention D48 **reste aussi** avec la nature partout où elle est montrée (carte, « L'essentiel », aperçu ; RG98
  « avec »). De 04 à 08, RG80 sans appelant : admis sur `main`, aucun tag entre les deux.
- **S-5** (A §4, B §3) : carte de E07.6 de `creator-view` seul, jamais `GET /v1/me/brand-profile` (nom en brouillon, site,
  contact) ; plaque « Votre marque » neutre admise.
- **S-6** (B §6) : le bouton inerte de l'aperçu n'est **pas une commande** : réplique ni `button`, `a`, `input`, `[href]`
  ni `tabindex`, lue comme texte, suivie de sa phrase (clé neuve, sans chiffre, ne promet rien de la candidature) ;
  `brand-campaign.spec.ts:975` (aucune commande dans `[data-creator-preview]`) gardé ; C66 et retour hors région.
- **S-7** (A §6) : contrôles D78 de `data-creator-box` (`brand-campaign.spec.ts:585-596`) portés sur l'aperçu existant en
  04, puis sur la carte de E07.6 en 05, listés dans le corps du commit.
- **S-8** (P E08-Q4) : « réservée aux profils vérifiés » : aucun champ servi (`open-campaigns.ts:55-75`, `campaign.ts`) :
  jamais rendue, aucune reconstitution ni changement serveur (00).

| Décision | Avis | Condition |
|---|---|---|
| P E07-Q4, Q6 | accord | Aucun tarif (D78) ; décoché jamais envoyé (§5) |
| P E07-Q9, Q12 | accord | S-4 ; S-1 ; clés entières (§1) |
| P E07-Q16, E12-Q4 | accord | `suspended` : ni motif ni lien ; le serveur refuse (CA2) |
| P E07-Q17 | accord | §1 : texte de base, case décochée ; phrase non gelée |
| P E07-Q20 | accord | Internes du récapitulatif marqués `layer.internal`, une légende en `aria-describedby` (RUF E03-Q19) |
| P E12-Q3, Q5 ; E18-Q7 | accord | §4 |
| P E18-Q6 | accord | S-3 |
| P E08-Q4 | accord, **sauf la date** (laissée à S) | S-2, S-8 |
| P E08-Q5 | accord | §3 |
| A §1, §2, §7 | accord | §5 |
| A §4 ; §5 | accord | S-5, S-3 ; §4 |
| A §6 | accord | S-6, S-7 |
