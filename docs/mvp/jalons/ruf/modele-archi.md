# RUF-A — Arbitrage `architecte` : architecture
> 2026-12-05 · F0 « oui à tout, 2 à F1, 7a, pile disponible » · P `modele-po.md` · `CP` `W/creator-profile`, `BP`
> `W/brand-profile`, `U` `W/member/ui`, `V` `W/verification`.

**Bornes.** Aucune route, aucun champ, aucune migration, aucune adresse : aucune ligne `fondateur`.

## 1. `?step=` (E03-Q2, E10-Q11, RU-32)
- Valeurs `1` à `5` (créateur), `1` à `3` (marque), relecture `verifier` · `review` (`E10b` l. 7) : les deux lus, celui
  de la langue écrit ; première valeur si répétée. Pur : `lib/member-paths.ts` (`stepQueryOf`, `stepOfQuery`, repris par
  RUG) ; hors `ops` (`member-paths.ts:211`).
- Source : l'adresse (`useSearchParams`), `page.tsx` intactes. Geste d'étape (segment, Continuer, Précédent, liens de
  C42, C06, C20) : `history.pushState`, correction : `replaceState`, jamais `router.push` (ni aller-retour serveur, ni
  perte hors ligne ; Next 16 suit `useSearchParams`, retour : étape d'avant). Segments de C41 en liens (R02c intact) :
  écouteur natif sur l'enveloppe (`W/member/use-same-page-links.ts`, pur sur `clientNavigationOf`) pour un lien de même
  chemin, avant `ClientLinks` (qui laisse un clic `defaultPrevented`) ; autre page, clic modifié : inchangés.
- Résolution pure (`CP/creator-profile-steps.ts`, `BP/brand-profile-steps.ts`), P E03-Q13, `E10b` §5 :

| État | sans `?step` | `?step=n` | `verifier` |
|---|---|---|---|
| créateur `draft` | 1re étape incomplète, sinon E03.6 | étape n | E03.6 |
| créateur `rejected` | E03.6, motif en tête | étape n | E03.6 |
| créateur `published` | E03.7 | E03.8 | E03.7 |
| créateur `pending_review`, `suspended` | E03.7 | E03.7 | E03.7 |
| marque `draft` | 1re étape incomplète, sinon E10.4 | étape n | E10.4 |
| marque `rejected` | E10.6 (B confirme) | E10.7 | E10.4 |
| marque `pending_review`, `published` | E10.6 | E10.7 | E10.6 |
| marque `suspended` | E10.6 lecture seule | E10.6 | E10.6 |

  1re étape incomplète : celle du premier code de `missingRequired` hors `accountVerified` (E03-Q7). Sans alias :
  notice seule. Valeur illisible = absente ; étape résolue écrite, `?step` effacé sur un écran d'état (`replaceState`).
  E10.5 : après envoi, adresse nue (rechargé : E10.6) ; créateur publié : E03.7.
- Crochets à l'écran, au-dessus de l'aiguillage ; une étape ne lit rien : 02 remonte `useCreatorVerification`
  (`CP/CreatorNetworksFields.tsx:136`), 08 `useBrandVerification` (`V/BrandVerificationBlock.tsx:34`).
- `use-creator-profile`, `-networks`, `-audience`, `use-brand-profile` exposent `flush()`, appelé sans attente par un
  effet à chaque changement d'écran, retour compris. C25 par `W/member/save-status-view.ts` (`retrying` → `failed`,
  « Réessayer » = `flush()`).
- Focus : `h2` par C41 ; manque : son champ (`creator-profile-<clé>`, `brand-profile-<code>`), effet de l'écran après
  celui de C41 (`CampaignFormScreen.tsx:206-242`) ; E10.5, E03.7, E10.6 : `h1`. Haut du cadre sans animation (AN-1).

## 2. Table étape par champ (E10-Q5, base de RUF-T2)
`Record` exhaustifs des `*-steps.ts` (`packages/domain` intact), au lieu de `SECTION_OF_KEY` (`brand-profile-view.ts:329`)
et de `SECTION_OF_REQUIRED` (`creator-profile-view.ts:325`, gardé pour l'accueil).

| Étape | Créateur : champs (replis) | Manques |
|---|---|---|
| 1 | headline, bio, collaborationExperience ; C24 : les cinq champs `identity` actuels | headline, bio |
| 2 | primaryTopic, secondaryTopics, tones, publicationLanguages (pays et langue du compte lus, travelScope) | primaryTopic, publicationLanguages, residenceCountry |
| 3 | lignes `networks`, `POST figures`, état de vérification lu (pseudonym, avgReachPerPost, engagementRateBp) | networkLines, primaryAccount, handle, profileUrl, followers, figuresDate |
| 4 | `PUT audience`, un réseau à la fois (otherCountries) | mainAudienceCountry, mainAudienceShare |
| 5 | formats, availability, deliveryLead, refusedSectors, portfolio (maxExclusivity, acceptsNonMonetary, usageRights) | formats, availability, portfolio |
| — | isSearchable (E03.7) ; accountVerified (résumé d'E03.6, lien E14.1) | accountVerified |

| Étape | Marque : champs (replis) | Manques |
|---|---|---|
| 1 | companyName, logo, primarySector, companySize, presentation, pays lu (secondarySectors, website) | legalName, primarySector, companySize, country, presentation |
| 2 | topics, networks, formats (C46), audienceCountries, targetMarkets, workingLanguages (usageRights, exclusivityBand, collaborationRhythm, offersNonMonetary) | les six premiers |
| 3 | contactRole (public), contact.firstName (révélé) ; C24 (contact.email, phone, url) | contactRole |
| — | badge : ligne d'E10.4 et d'E10.6 | — |

RUF-T2 (`tests/profile-steps.test.ts`) : toute clé des corps `PATCH`/`PUT` des deux profils a son étape, sauf
l'exclusion nommée `residenceRegion`, `identity.addressLine`, `postalCode`, `addressCountry` (hors formulaire actuel et
`E03a` l. 24-46). Entière en 02, 08.

## 3. Transition (invariant 11)
- **02 à 06** : cadre C41 pour les cinq étapes, étape non refondue = ses composants actuels. E03.6 à E03.8 = page
  transitoire : `PageHeader`, refus, notices, gel, `PublicationCard`, `TrustFields` (RG8), sommaire des étapes en liens
  `?step=n` (`Summary` actuel), lien d'aperçu ; on y publie (Continuer de l'étape 5). `?step=n` sert l'étape pour tout
  état (gel comme aujourd'hui ; de même en 08). 07 la remplace.
- **Marque** intacte jusqu'à 08 : cadre, E10.1 à E10.3, page transitoire (notice d'état, retour d'envoi, manques nommés,
  bouton jamais désactivé, `BrandVerificationBlock`, liens d'étapes) ; 09 : E10.4 à E10.7.
- **Liens** : 02 remplace toute ancre `#creator-section-*` par `?step=n` (`CreatorHome.tsx:229`, `:499`,
  `V/OwnershipScreen.tsx:418`, `V/VerificationHubScreen.tsx:69`, celles du profil ; `trust` → `accountVerifications`),
  supprime `sectionAnchorOf`. Adresse nue inchangée (`BrandHome.tsx:183`, `:562`, colonne). Ids `brand-profile-<code>`
  gardés, sans ancre. Specs adaptées : 02 (profil créateur, liens), 08 (marque).

## 4. C44, C45, C46
- **C44** `U/NetworkAccordion` (04), R02c l. 63 : `complete`, `summary`, `error` par `creator-networks-view.ts`
  (P E03-Q6) ; étoile → `PATCH isPrimary` actuel ; retrait, chiffres, replis, état de vérification en `children`.
- **C45** `U/PortfolioGrid` (06), variante `edit` (`thumbs`, `stack` à leur premier écran), états de
  `creator-portfolio-view.ts` ; dialogue d'édition (P E03-Q8) par `U/Dialog`, hors C45 ; aucun nom de fichier reçu.
- **C46** `U/DeliverablesPicker` (08), mode `choice` (RUG ajoute `quantity`, retire `DeliverablesField`) ; reçoit les
  réseaux cochés et le groupe UGC. Réseau d'un format de marque : plus long code de `references.networks` suivi de `_`,
  sinon UGC (`networkOfFormat`, `BP/brand-profile-options.ts`), sûr par `formats_network_prefix` (`0201:94-95`) ; cas
  des codes de `0201:413`. Chacun : `nom-classes.ts`, planche dans un `state-board/*.board.tsx` existant.
- **Format décoché** (P E10-Q6) : `planPatch` de la marque compare `visibleFormats` (réseaux cochés, UGC) des deux
  côtés et n'envoie qu'elle : rien au chargement ni au seul décochage ; le brouillon garde les masqués. RUF-T3.

## 5. Retraits (avec le dernier appelant)
| Commit | Supprimés |
|---|---|
| 02 | `Summary`, `ProfileSection`, `ProfileProgress`, copie `SaveStatus`, grille, `sectionAnchorOf`, `firstMissingAnchorOf`, `SECTION_IDS`, `BUILT_SECTIONS` ; `Wizard`, `InternalZone` quittent `UNCALLED_MODULES` |
| 03 à 06 | badges de couche par champ ; `ErrorNotice` sous un champ → C19 (reste pour une action) |
| 04 | `V/VerificationLineState` (`verification-view.ts` gardé) |
| 06 | `CreatorPortfolioBlock`, `PortfolioItemCard`, `<details>` de `CreatorOfferFields` (→ C26) |
| 07 | `CreatorPublicationCard`, `CreatorTrustBlock`, page transitoire ; `Recap` quitte `UNCALLED_MODULES` |
| 08 | accordéon, jauge, copie `SaveStatus`, `ScoreGauge` et ses cas (`brand-profile-form.test.ts:319`, `member-pass-through.test.ts:430`, `catalogue-data.ts:63`) |
| 09 | `ProfileStateNotice`, `V/BrandVerificationBlock` (→ ligne du badge), `SubmitFeedback`, page transitoire |

Gardés : blocs d'état de la colonne (`MemberShell.tsx:448-449`) ; `SAVE_STATUS_CLASSES`, `formatSavedTime` jusqu'à RUG
(`CampaignFormScreen.tsx:31`). Entrée périmée de `TRANSITIONAL_COPIES` : même commit.

## 6. Attributs (invariant 14)
Ceux de `E03a` l. 186, `E03c` l. 81, `E10b` l. 128 restent, plus `data-publication`, `data-publish-missing`, sauf :
marque, `data-section="verification"` seul (ligne du badge) ; `data-missing-fold` part en 02 (`creator-profile.spec.ts:300`
→ « à compléter » de C41, F0 Q6) ; `creator-profile.spec.ts:514` → étiquette d'étape (04) ; `data-action-bar` part avec
la barre (02, 08), sans spec profil.

## 7. Aperçu de marque (F0 Q7 a), RUBS-5, RUBS-4
- 09 : `apercu/` et `preview/page.tsx` rendent `account/AccountProfilePreviewScreen.tsx` (rôle → `CreatorPreviewScreen`
  ou `BP/BrandPreviewScreen.tsx`). Lit `GET /v1/me/brand-profile/creator-view`, logo validé si
  `hasLogo` (jamais `pendingLogo`) ; rend d'E05b.1 ce qui est servi (tête, coup d'œil sans campagnes, présentation,
  attentes, conditions), `brand: null` : état vide. `brandPreviewViewOf` partage `brandPageViewOf`. `<title>` sans
  rôle : 01 rend `account.meta.profilePreview` neutre.
- RU-23 : aucun site servi (`campaign-creator-view.ts:89-112`, `tm11-identifying-fields.test.ts:176`) ; carte vivante
  d'E10.1-S13 : champs de ce schéma seuls.
- RUBS-5 : aucun `href` ni `src` servi (`profileUrl`, `website` en texte ; images en `data:` du front) : report au
  premier lien servi (RUJ) ; un lien voulu par B exige un contrat (ligne `fondateur`).
- RUBS-4 (S) : C24 = `identity.*`, `website`, `contact.email|phone|url` ; preuves `tm11-identifying-fields.test.ts:162-176`,
  `t1-anonymisation.test.ts`.

## 8. Écarts pour `R06b` §7 (00)
- E10.1-S19 : groupe « Secteurs réglementés » non servi au profil (campagne seule, `campaign.ts:375`), liste sans groupe.
- C41 sans mémoire de visite : `gap` = un manque dans l'étape, sinon `done` ; B fixe `todo`.
