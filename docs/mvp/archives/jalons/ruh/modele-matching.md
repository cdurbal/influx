# RUH-M — Arbitrage `expert-matching` : tranches, libellés, badge de photo, vigilance
> 2026-12-10 · fiche `../ruh-fiche.md` · F0 « oui à tout » · `modele-po.md` · consommateurs : A, B, S, 00 (D101), 01 à 09.
> `C/` = `packages/contracts/src/`, `CP` = `locales/fr/creator-profile.json`, `CS` = `locales/fr/creator-search.json` (EN : mêmes clés).

**Bornes.** Aucune route, aucun champ, aucun score (D11), aucun calcul de règle dans le front : chaque réponse lit un champ
servi. k-anonymat (RG57 à RG59, TM12.1) intact : aucun filtre neuf, aucun compteur. Le front affiche, il ne déduit pas.

## 1. Part d'audience (E02-Q3)
- Filtre : `filters.F6.shareBands` (`C/creator-search.ts:59, 70-75`), tranches **`ge_80`, `50_80`, `lt_50`** seules
  (bornes `0218:106-119` : [80, 100], [50, 80), [0, 50)), **choix multiple** (1 à 3), dans l'objet `F6` qui exige `country` :
  les cases n'existent qu'**un pays choisi** ; retirer le pays retire la part. Libellés `CP preview.share.*` (l. 669-671).
  « Tous » du pays = aucun `F6` (`CS filters.all`, l. 22). Trois cases cochées ne valent pas « aucune » (un profil sans part
  servie n'y répond pas) : le front envoie ce qui est coché, sans normaliser.
- Raisons : `audience_country_match`, `campaign_audience_country`, `main_audience` portent la part du **pays principal**
  (`0320:216` `main_audience_share_band`, l. 369-371, 404-406, 445-447) : mêmes trois tranches, mêmes libellés.
  « 10 à 30 % » et « 30 à 50 % » n'existent nulle part : retirés.

## 2. Libellés courts (E02-Q4, E09-Q6)
| Code (`reference.audience_bands`, `0201:476-481`) | Bornes | FR proposé | EN proposé |
|---|---|---|---|
| `nano` | 0 – 9 999 | Moins de 10 k | Under 10K |
| `micro` | 10 000 – 49 999 | 10 à 50 k | 10K–50K |
| `mid` | 50 000 – 499 999 | 50 à 500 k | 50K–500K |
| `macro` | 500 000 – 999 999 | 500 k à 1 M | 500K–1M |
| `mega` | 1 000 000 et plus | 1 M et plus | 1M+ |

Clés neuves `reference.audience_band_short.<code>` (`CP`, à côté de `reference.audience_band`, l. 248-254), texte final
en 01. Emploi : carte C31, pastille F4, tableau C54/C55 ; l'unité (« abonnés ») vient du libellé de la ligne. Le profil E02b
garde les libellés longs. Aucune tranche ajoutée ni fusionnée ; « 1–10 k » de la maquette est faux (nano n'a pas de plancher).
`reach_band` lit les mêmes codes (`0218:164`) : même règle.
E09-Q6 : rythme `reference.publication_frequency.*` (l. 255-261), commentaires `reference.comment_band.*` (l. 262-268),
tels quels ; « 200–499 », « Tous les jours », « Environ une par semaine » retirés.

## 3. Badge de photo (E02-Q6)
Sources : `creator.networks[]` (`C/creator-projection.ts:48-60`), `creator.availability` (`:100`), `vigilance`
(`C/creator-search.ts:191`). Deux objets distincts :
1. **Icône de vérification** (RU-02, D88 ; exception de P E02b-Q4) : badge de la ligne `isPrimary` seule (la tranche montrée
   est la sienne ; un badge d'une autre ligne à côté tromperait, `07` RG53), niveau le plus haut (`audience_verified` >
   `account_verified`, RG35 palier 3) ; nom accessible `verif.badge.*` daté par `badges[].since`. Pas de badge sur la
   ligne principale : pas d'icône.
2. **Étiquette de photo**, une au plus, dans cet ordre :
   1. `availability` ∈ {`lt_2w`, `lt_1m`} → `CP offer.availability.<code>` (l. 409-410) ; jamais « Disponible » seul (promesse
      d'immédiateté non déclarée). `lt_1m` ajouté à la proposition : la carte perd la disponibilité (P E02-Q8) et la raison
      `available` (`0320:423-425`) doit rester vérifiable sur la carte (RG41 règle 2) ;
   2. sinon `vigilance === "recent_profile"` → `CS vigilance.recent_profile` « Profil récent. » (RG45.2) ; la ligne de
      vigilance n'est alors **pas répétée** (un fait servi, dit une fois).
   3. sinon rien.

**Jamais « Nouveau profil »** : RG45.2 et RG42 disent « Profil récent », neutre ; « Nouveaux profils » reste le nom du tri
(RG43). La vérification n'est **jamais** une étiquette de texte : non datée, elle violerait `08` RG4 ; datée, elle doublerait
l'icône. `recent_profile` peut manquer quand `stale_figures` passe avant (`0320:461-464`, une note au plus) : le front ne
le reconstitue pas (date de publication non servie).

## 4. Vigilance et date des chiffres sur les cartes (E02-Q5, E09-Q11 ; forme : B)
| Écran | Vigilance (RG42) | Date des chiffres |
|---|---|---|
| E02.1 carte | `vigilance` servi (`C/creator-search.ts:191`), une ligne `CS reasons.vigilance` + `vigilance.<code>` (l. 84, 101-106), sous les raisons, à toute largeur, jamais masquée ; sauf `recent_profile` porté par l'étiquette (§3) | ligne `isPrimary` : `figuresSource`, `figuresMeasuredAt` (`creator-projection.ts:57-58`), `CP preview.figuresAt` (l. 661), en texte accessible (P E02-Q8) ; nulle : `preview.figuresUndated` (l. 662), comme aujourd'hui |
| E02b.1 | `vigilance` de la réponse (`C/creator-search-profile.ts:64`), même ligne, après les raisons | visible, par ligne (§6) |
| E09.2 carte C31 | **absente** : `shortlistItemSchema` (`C/shortlists.ts:103-106`) ne sert ni raisons ni note ; aucune déduction de la date ou de la disponibilité (RG39, `07` RG50 sont des règles de la base ; les recopier = défaut) | comme E02.1 |
| E09.2 tableau C54/C55 | absente, même motif | **visible** dans la ligne : le tableau montre trois métriques, et tout chiffre affiché porte source et date (`07` RG49) |

Écart préexistant, non créé par RUH : « chiffres à rafraîchir » (`07` RG50) n'est pas servi aux sélections ; à inscrire en
`R06b` §7, sans champ neuf (invariant 5 de la fiche).

## 5. Raisons vérifiables (conséquence de P E02-Q8, amendement en 00)
La carte résumée perd langues, formats et lignes secondaires ; or `language_match`, `format_match`, `campaign_format`,
`network_match` et le badge d'une ligne non principale (`0320:407-419`) sont servis. **RG41 règle 2** devient : « vérifiables
sur la carte **ou sur le profil qu'elle ouvre** (E02b.1) ». Aucune raison n'est retirée, reformulée ni recalculée.

## 6. Profil anonyme (E02b-Q1, E02b-Q11, E02b-Q12)
- **Q1, barres.** Pays principal : `mainAudienceCountry`, `mainAudienceShareBand` (`creator-projection.ts:91-92`), tranches
  de §1. Autres pays et âges : `audienceBands[]` (`:69-73, 94`), tranches **`10_25`, `25_50`, `gt_50`** (`0218:86-99` :
  [10, 25), [25, 50], ]50, 100]), libellés `CP preview.share.*` (l. 672-674), `preview.age.*`. **Sous 10 % : jamais servi**
  (`0218:94`) donc jamais dessiné ; ni barre « Autres », ni reste à 100 % (ce serait un chiffre reconstitué). Une barre
  dessine l'**intervalle** de la tranche ou son rang, jamais un point (milieu ou borne seule) ; texte de la tranche toujours
  écrit. Genre : `audienceGenderBand` → `preview.gender.*` (l. 677-679), sans barre ni « plus de 50 % ». Audience de la
  seule ligne principale (`:65-68`), réseau nommé (E02b-Q2 : A).
- **Q11, portée et engagement.** Après les trois métriques (`07` RG113 l. 573-575), dans l'ordre de
  `creator-preview-view.ts:356-405` : abonnés, rythme, commentaires, **portée** (`reachBand`, `reference.audience_band`,
  `preview.metrics.reach`), **engagement** (`engagementBand`, `preview.engagementBand.*`, `preview.metrics.engagement`),
  ce dernier présent **seulement s'il est servi** (non nul tant qu'un badge d'audience tient, `creator-projection.ts:55-56`,
  `07` RG48) ; jamais « non vérifié ».
- **Q12.** S18 lit **`figuresMeasuredAt` et `figuresSource` de la ligne** (`:57-58`) : `preview.figuresAt` (« Constatés par
  INFLUXX » ou « Déclarés par le créateur », l. 657-661). La date d'un badge (`badges[].since`) date le badge, jamais les
  chiffres ; aucune date dans le texte d'une raison (`10` l. 455).

## 7. « Proposé car » de l'aperçu (E15-Q2) : RUD-M §4 confirmé, amendé sur deux points
Confirmé : exemple annoncé (« Exemple : … »), codes et libellés existants (`C/creator-search.ts:139-153`, `CS reason.*`),
seules valeurs de `before` ; aucune clé ajoutée à `GET /v1/me/creator-profile/preview` ; région, ancienneté, critère d'une
marque jamais reconstitués. Lignes : `account_verified`/`audience_verified` ← niveau le plus haut de la ligne `isPrimary`
(`network` = son code) ; `primary_topic` ← `primaryTopic` ; `main_audience` ← `mainAudienceCountry` **et**
`mainAudienceShareBand`, les deux non nuls (`0320:440`).
Amendé :
1. **Ordre** : badge, puis `primary_topic`, puis `main_audience` (et non thème d'abord) — la base écrit le badge au rang 8,
   les faits de repli aux rangs 11 et 12 (`0320:407, 435, 440`) ; RG41 règle 1 : ordre des paliers.
2. **Plancher** : section E15.1-S14 présente **à deux lignes au moins**, absente sinon — une carte servie porte 2 à 4
   raisons (`C/creator-search.ts:190`) ; une seule ligne montrerait une carte qui n'existe pas (RG104).

*Amendé à la clôture (R1, `e95befa5`, ordre du fondateur : « la maquette fait foi ») : l'ordre des sections et des raisons de ce §7 est remplacé par celui de `proto-apercu`.*

## 8. Notes
- RG16 déplacée à l'approbation (P G5, mécanisme : A) : tout profil publié a au moins un « Compte vérifié » ;
  `account_verified` (F17, palier 3, raison) devient peu discriminant. Aucune règle changée à RUH ; matière de D11.
- Amendements pour 00 : RG41 règle 2 (§5) ; `R06b` §7 : étiquette « Profil récent » au lieu de « Nouveau profil »,
  disponibilité datée absente (non servie), écart de §4.

**Arrêts : aucun.** Aucune réponse n'exige une donnée non servie, un score ni un affaiblissement du k-anonymat.
