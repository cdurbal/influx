# RUF-S — Arbitrage `expert-cybersecurite` : sécurité
> 2026-12-05 · P, A, B lus · **aucun veto** ; un cas `db-tests` demandé (F0 Q8), rien d'autre au serveur ·
> consommateurs : 00, 01 à 09, R. `t1` = `apps/api/db-tests/t1-anonymisation.test.ts`.

## 1. RU-30 : clés gelées (base de RUF-T1)
`fixtures/frozen-keys-ruf.json`, format de RUI, valeurs de l'ouverture (`2533fdde` ; locales inchangées jusqu'à
`01c4c3d2`) : **16 clés**, mêmes en FR et EN, toutes présentes (vérifié).

| Famille (règle) | Clés | Nb |
|---|---|---|
| Couches, zone interne (`07` RG21, `06` RG62, RG85) | `creator-profile:layer.{public,revealed,internal}`, `brand-profile:layer.{public,revealed,internal}` | 6 |
| Interlocuteur (D46, `06` RG35, RG38) | `brand-profile:contactBlock.notice` | 1 |
| Consentement de marque (`07` RG83) | `creator-profile:portfolio.{brandConsent,brandConsentHelp}` | 2 |
| Visuels publics, visage (RG85, RG79-6) | `creator-profile:portfolio.{notice,faceNotice}` | 2 |
| Aucun tarif (D48, D78) | `creator-profile:offer.negotiation` | 1 |
| Visibilité (`07` RG8) | `creator-profile:visibility.{label,on,off}` | 3 |
| Badge (D34, `06` RG49, RG50) | `verification:brandBlock.affirms` ; libellés datés : RUI-T1 inchangé, rendus par `BadgeLine`, `BrandBadgeLine` | 1 |

- **Zone interne (C24)** : titre = `layer.internal` de l'espace, mot pour mot, **aucune clé neuve** ; E03.1-S16 le
  dessine sans point : le point reste (écart `R06b` §7, 00). Étiquette d'étape : la clé `layer.*`, C14 `wrap`, jamais
  `iconOnly` ni infobulle.
- **Ouvert, jamais replié** (notes de B) : clé gelée visible sans geste, avant son champ dans le DOM, `toBeVisible` dans
  la spec. Admis : étiquette propre d'un champ en repli, **dans le même repli**, avant le champ (langue du compte,
  secteurs refusés, pseudonyme) ; e-mail et ville en repli **dans** la zone, dont le titre reste hors repli ;
  `brandConsent` (nom visible et accessible de la case) et son aide dans le dialogue C27 où vit la case. Hors repli :
  `notice`, `faceNotice` (sous la grille ; la case de dépôt les porte en `aria-describedby`, RG85 « avant le premier
  dépôt »), `offer.negotiation` (E03.5), `visibility.*` (E03.6, E03.7, conséquence affichée sans bascule),
  `contactBlock.notice` (E10.3, avant les champs), `brandBlock.affirms` (ligne du badge sans badge).
- **Non gelées**, 01 réécrit, sens gardé : `alias.*` — la phrase d'E03.1-S12 ne dit **pas** « jamais votre nom avant une
  mise en relation » (le nom légal n'est jamais révélé, RG20) : « votre pseudo » ; `brandBlock.{optional,noDomain,status}`
  — `noDomain` ne range plus le site sous « Identité publique » (RU-23), `optional` ne promet rien sur la publication ;
  `networks.intro`, `priorityMetrics.explain`, `status.published`, `fields.city.help` (la zone le dit). Jamais rendu :
  `contact.revealNotice` (seconde phrase retirée par `06` RG42) ; la phrase D46 est `contactBlock.notice`.

## 2. RUBS-4 : champs « INFLUXX seulement » (RUF-T6)
| Champ | Preuve serveur | Verdict |
|---|---|---|
| `identity.legalFirstName`, `legalLastName`, `contactEmail`, `contactPhone` | droits : T1-R `profiles-creator-identity.test.ts:544-700` (aal2 l. 663), L2D-D6 l. 1999-2031 ; valeur : `t1` T1.1, T1.4 l. 3677-3772, T1.6 l. 3773, marqueurs l. 599-611 ; nom : TM11.1, TM11.2 (`zod-fields.ts:122-168`) | suffisant |
| `identity.city` | idem ; L2DT-5 `t1` l. 2374 (villes de L3E, balayées) | suffisant |
| `refusedSectors` (E03.5, interne) | `NEVER_EXCEPTED` l. 71-93 ; TM11 dérivé ; `t1` l. 2158 | suffisant |
| langue du compte (E03.2, lue) | `/v1/me` seul ; clés exactes de la carte `creator-search-route.test.ts:164-187`, profil = carte `creator-profile-route.test.ts:232-238` | suffisant |
| `contact.email`, `phone`, `url` | T1.6 (`t1` l. 630-636, L3D l. 850-859) ; RUD-T07.4, T11, T07.8 (`rud-brand-page-route.test.ts:147, 270, 350`) ; TM11 (`tm11-identifying-fields.test.ts:162-163, 176`) | suffisant |
| `contact.firstName` (révélé) | T1.6 (L3D) ; après révélation : Lot 4 (T1.3) | suffisant |
| `website` | schéma strict, RUD-T10 `campaigns-creator-view-route.test.ts:484-490`, RUD-T07.4, T11, T07.8 ; **pas un marqueur de T1** (`t1` l. 1001 l'écrit sans le chercher) | **cas à ajouter** |

**Cas RUF-T6 (08, seul diff `apps/api`)** : dans `t1`, le domaine de la marque M (l. 1001) et celui de la marque P (L3D)
rejoignent les marqueurs de T1.1, T1.4, T1.6 et C-1 : aucun trouvé ; contre-test, M le lit sur `GET /v1/me/brand-profile`.
Plancher relevé. Le site part vers Apollo (D33, `apps/api/tests/apollo-connector.test.ts:659`) : l'étiquette parle des
membres ; transfert relu au Lot 6 (avis RGPD d'E03-Q4).

## 3. RUBS-5 : liens et sources (A §7 relue : accord)
`profileUrl`, `website`, `contact.url` : texte ou valeur de champ, jamais `href`, `src`, `srcset`, `action`, ni lien
automatique. Liens internes seuls : `?step=`, `#reseau-{code}` (code, jamais pseudo), « Mon compte ». Chaque spec du jalon
vérifie l'absence de `a[href^="http"]` dans `main` (+0 s). Premier lien servi (RUJ) : contrat, filtre `https:` en
sortie, test serveur, I-4.

## 4. Logo et visuels
- Du fichier, `size` seule (`use-brand-logo.ts:128`, `use-creator-portfolio.ts:167`) ; corps en octets bruts
  `application/octet-stream`, ni nom ni type (`packages/web-platform/src/browser/relay-client.ts:105-141`) ; tout
  `input type=file`, dépôt et remplacement : `hidden`, valeur remise à `""` (`LogoField.tsx:48`,
  `CreatorPortfolioBlock.tsx:60`).
- `src` : `data:` fait par le front de `{contentType, data}` validé par zod (`z.literal("image/webp")`,
  `packages/contracts/src/brand-profile.ts:508`, `creator-portfolio.ts:217`) ; jamais `createObjectURL` ni adresse.
- Nom du fichier nulle part : `alt`, nom de vignette (« Visuel {n}, {état} »), dialogue, récapitulatif, annonces, URL,
  stockage, console. Preuves : logo `brand-profile.spec.ts:381-393` gardé (08) ; portfolio : **06 ajoute** le même
  contrôle à `creator-portfolio.spec.ts` (requête, `main`, dialogue, sans `logo-geotagged`), +0 s ; serveur `t1` l. 1768,
  1818, 1842.
- **Aperçu de marque** (F0 Q7 a) : lit `GET /v1/me/brand-profile/creator-view` et le seul `logo` (`hasLogo`, jamais
  `pendingLogo`) ; l'écran d'aperçu ne lit jamais `GET /v1/me/brand-profile` (site, contact) ; la lecture d'état de la
  coquille (`summaryOf`, réduite à l'état) est admise (RUFS-2, 2026-12-07) ; rôle de la session, jamais de l'URL ; 404
  pour un créateur (RUD-T07.9). 09 : site, e-mail, téléphone, page et prénom semés absents de `main`. Carte vivante
  d'E10.1-S13 : clés du schéma seules, même nourrie du brouillon.

## 5. Serveur, journaux
- RUF-T3 : mêmes appels, mêmes corps ; clés exclues (`residenceRegion`, `identity.addressLine`, `postalCode`,
  `addressCountry`) jamais envoyées, l'assistant n'efface rien ; `flush()` n'envoie que le brouillon en attente.
- D60 : aucune ligne serveur ; web : ni `console`, ni outil tiers ; `?step` ne porte que `1` à `5`, `verifier`, `review` ;
  `history.state` sans valeur de champ ; brouillon et mémoire de correction en état React, jamais en stockage ni en URL.

## 6. I-4 (`security-reviewed:`)
| Commit | I-4 | Motif |
|---|---|---|
| 02 | oui (plan) | Zone interne C24 (§2), `?step=` et historique (§5), liens réécrits, `useCreatorVerification` en GET |
| 04 | **oui (ajouté)** | Couche I (pseudo, lien, chiffres exacts) ; `profileUrl` jamais `href` (§3) ; ligne de vérification en lecture, aucun `POST` depuis le profil (RUI §1) |
| 06 | oui (plan) | Dépôt, nom jamais lu (§4), RG83, RG85, visage ; aucun montant |
| 08 | oui (plan) | Site interne (RU-23), C24, logo, carte vivante (§4) ; cas RUF-T6 |
| 09 | **oui (ajouté)** | Aperçu de marque (§4), route par rôle ; ligne du badge (D34) |
| 00, 01 | non | Documents (01 tenu par RUF-T1) |
| 03, 05, 07 | non | Mêmes appels ; R relit le récapitulatif d'E03.6 (internes, aucun nom de fichier) |

Attestation de R : `security-reviewed: <date> covers <02> <04> <06> <08> <09>`.

## 7. Relecture de P et A
| Décision | Avis | Condition |
|---|---|---|
| P E03-Q5, Q6 | accord | Tranches servies, jamais calculées (RG22) ; « Lien à corriger » sans domaine ni URL |
| P E03-Q7, Q1 | accord | `accountVerified` : lien vers E14.1, aucun geste de vérification au profil |
| P E03-Q3, Q4 ; E10-Q9 | accord | §1 : étiquette dans le repli de son champ ; prénom révélé, e-mail, téléphone, page, site internes (D46) |
| P E03-Q8 | accord | Dialogue : `brandConsent`, aide, `faceNotice` (§1) ; aucun nom de fichier |
| P E03-Q15 | accord | `visibility.*` mot pour mot, hors repli |
| P E03-Q19, E10.4 | accord | « (privé) » renvoie à une légende visible = `layer.internal`, une fois par récapitulatif, en `aria-describedby` |
| P E10-Q3 | accord | §4 |
| P E10-Q16, EC-L2C-15-1 | accord | Variante du site sans « visible » ni « affichée » (RU-23) |
| P E10-Q20 | accord | `brandBlock.affirms` gelée ; la ligne n'empêche ni ne promet l'envoi |
| P E10-Q22 | accord | « À enrichir » ne nomme jamais un champ interne |
| A §1 `?step=`, segments | accord | §5 ; écouteur sur `clientNavigationOf` (`href` résolu, même origine et chemin), jamais un préfixe brut |
| A §1 crochets, `flush` | accord | Vérifications en GET au montage ; `flush` sans appel neuf |
| A §2 table, exclusions | accord | §5, RUF-T3 |
| A §3 liens | accord | Ancres au code du réseau, jamais au pseudo |
| A §4 C45 ; §5 retraits | accord | Aucun `File` ni nom reçu ; `brandBlock.affirms` suit la ligne du badge (09) |
| A §7 aperçu, RU-23 | accord | §4 |
| A §7 RUBS-5 ; RUBS-4 | accord | §3 ; §2, complété du cas RUF-T6 |
