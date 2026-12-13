# RUH-01 — Textes de la recherche, du profil anonyme, des sélections, de l'aperçu, des réseaux et de l'envoi groupé, en français et en anglais
> 2026-12-10 · commit `docs(mvp): RUH texts in French and English` · fiche `../ruh-fiche.md` · modèles P, M, B, S (clés gelées) lus · consommateurs : 02 à 12, U, F1 (relecture EN, RU-14)

**Mode d'emploi.** Chaque écran porte ses clés, FR et EN, dans son commit ; ce document n'écrit aucune locale. Lire le commun et la seule section de son écran. Clé : `espace:chemin` ; `cs:` = `creator-search.json` (espace `creatorSearch`), `cp:` = `creator-profile.json`, `ve:` = `verification.json`, `ac:` = `account.json` (`apps/web/src/locales/{fr,en}/`). Une clé figure une fois, sous le premier écran qui la montre. Les noms des clés neuves peuvent être ajustés au commit, pas les textes.
- **Statuts.** « gardée » : clé et valeur de l'existant (listée par ligne de section, sans texte) ; « nouvelle » : à créer ; « modifiée » : clé existante, valeur nouvelle (l'ancienne valeur figure en note) ; « gelée RU-30 » : texte réglementaire, recopié sans changement (clés de A, ouverture `b93716c6`) ou né ici (B de S §1) ; « retirée » : supprimée dans le commit nommé, avec son dernier appelant (la garder s'il en reste un). Une clé absente d'ici reste inchangée.
- **Gelée, mode de calcul.** Une phrase réglementaire d'un élément de B est gelée ; le titre ou le bouton voisin est « nouvelle » (`profile.selection.title`, `profile.bar.add`). Le texte en vigueur l'emporte sur la maquette (RU-30) : `list.note.help`, `offer.availability.*`, `vigilance.recent_profile`.
- **Typographie.** Celle des fichiers existants : espaces simples, apostrophe droite, « » en FR. EN : orthographe britannique, guillemets “ ” dans les textes neufs, « INFLUXX account manager » pour « commercial INFLUXX », deux-points sans espace. ICU complètes : pluriels des créateurs, des sélections, des visuels et des captures (`=0`, `one`, `other`) ; `{date}` et `{time}` formées par l'écran selon la langue ; « Page {page} » sans total (existant).
- **Bornes tenues.** Aucun montant, taux, net, tarif ni « € » (D48, D78) ; aucun délai chiffré de traitement (D94, RU-29) ; aucun nom de commercial (RU-37) ; aucune promesse du Lot 4 ; aucun « Profil vérifié » (`08` RG13) ; aucun nom de fichier (D95) ; aucune vérification affirmée sans date (RG4).

## Compte par écran et par statut
| Écran | gardées | nouvelles | modifiées | gelées | retirées |
|---|---|---|---|---|---|
| Commun : tranches courtes, ligne de réseau, annonces de sélection | 19 | 8 | 0 | 0 | 0 |
| E02.1 Recherche de créateurs (lignes 02, 03) | 102 | 13 | 0 | 7 | 12 |
| E02b.1 Profil anonyme (lignes 04, 05) | 71 | 43 | 0 | 5 | 2 |
| E09.1 Mes sélections (ligne 06) | 19 | 3 | 1 | 1 | 2 |
| E09.2 Ma sélection : cartes, tableau, notes (ligne 07) | 26 | 30 | 0 | 3 | 6 |
| E09.3 Demande à l'équipe dans la sélection, et page `/createurs/demande-de-selection` (ligne 08) | 23 | 2 | 0 | 6 | 0 |
| E15.1 Ce que voit une marque (ligne 09) | 22 | 10 | 0 | 12 | 0 |
| Réseaux en pages (D100, ligne 11b) | 24 | 3 | 0 | 0 | 0 |
| Demande groupée : étape « Réseaux » et bouton unique (ligne 12) | 81 | 20 | 3 | 1 | 0 |
| **Total** | 387 | 132 | 4 | 35 | 22 |

Les clés gardées listées plusieurs fois (partagées entre écrans) comptent une fois par écran qui les montre.

## Clés gelées (RU-30, base de RUH-T1)
**A, à l'ouverture** (17 clés, `fixtures/frozen-keys-ruh.json` écrit par 02 ; valeurs de ce document) : `cs:` tooNarrow.title, tooNarrow.text, bands.5_9, bands.10_24, bands.25_49, bands.50_plus, page.explain, list.delete.confirm, selectionRequest.messageHelp, selectionRequest.sent.note ; `cp:` preview.explain, .beforeIntro, .afterIntro, .afterEmpty.noNetwork, .afterEmpty.nothingIdentified, .notPublished, .observed. Aucune n'est modifiée ici.

**B, nées en 01** (18 clés, ajoutées au fichier par la ligne qui les écrit ; valeur de ce document) :
| Clé | Élément | Texte (début) | Ligne |
|---|---|---|---|
| `cs:profile.anonymous` | S04 | Profil anonyme : aucune identité visible avant la mise en relation. | 04 |
| `cs:profile.networksNote` | S22, sous le titre « Réseaux » (`cp:preview.sections.networks`) | Les marques voient des tranches. Pseudo, liens et chiffres exacts :… | 05 |
| `cs:profile.selection.private` | S36 | Ajouter ce profil ne prévient aucun créateur. | 05 |
| `cs:profile.costs` | S40 | Les coûts se négocient avec votre commercial INFLUXX, qui organise … | 05 |
| `cs:profile.bar.private` | S42 | Privé : aucun créateur prévenu | 05 |
| `cs:lists.private` | S03 | Privées : aucun créateur n'est prévenu et rien ne sort d'INFLUXX. | 06 |
| `cs:list.summary` | S06 | {count, plural, =0 {Aucun créateur} one {# créateur} other {# créat… | 07 |
| `cs:list.note.help` | S15 | Lue par vous seul. Laissez vide pour effacer la note. | 07 |
| `cs:selectionRequest.next.text` | S01 | Envoyez cette sélection à l'équipe INFLUXX : elle verra les profils… | 08 |
| `cs:selectionRequest.attach` | S03 | Joindre cette sélection : {name} ({count, plural, one {# créateur} … | 08 |
| `cs:selectionRequest.reassure` | S06 | L'équipe INFLUXX verra les profils de cette sélection ; votre comme… | 08 |
| `cs:selectionRequest.frozen` | S09 | Les profils joints sont figés dans la demande : vous pouvez continu… | 08 |
| `cp:preview.mode.before` | S09 | Profil anonyme : aucune identité visible avant la mise en relation. | 09 |
| `cp:preview.mode.after` | S09 | Mise en relation ouverte : pseudo, liens et chiffres exacts visible… | 09 |
| `cp:preview.example` | S14 | Exemple : ce que lit une marque qui cherche la thématique « {topic}… | 09 |
| `cp:preview.networksNote` | S16 | Les marques voient des tranches. Pseudo, liens et chiffres exacts :… | 09 |
| `cp:preview.decor` | S21 (E15-Q1, RU-43) | Ici, la marque garde votre profil dans une sélection privée. Dans l… | 09 |
| `cp:publish.refused.title` | `ErrorNotice` en tête du bloc, focus dessus | Rien n'a été envoyé. | 12 |

Reprises sans changement, déjà gelées : `ve:verif.badge.accountVerified.label`, `.audienceVerified.label`, `.help`, `ve:verif.advertiser.disclaimer`, `ve:ownership.affirm.*`, `ve:verif.ownership.neverAsk`, `ve:audience.deposit.*` (RUI-T1) ; `cp:layer.revealed`, `cp:offer.negotiation` (RUF-T1, EN « sales contact » inchangé : à relire à F1 avec « INFLUXX account manager »). Sur chaque écran, le texte entier, visible sans geste ; badge toujours daté, sauf l'icône de la carte photo (nom accessible daté, D88). `verif.badge.audienceVerified.help` n'est pas montrée à une marque (période non servie).

## Commun : tranches courtes, ligne de réseau, annonces de sélection
Écrits en 03 (carte), relus par 07 (tableau), 04 (profil). Tranches : `modele-matching.md` §2 ; la tranche longue du profil reste `cp:reference.audience_band.*`.

| Clé | FR | EN | Statut | Ligne · élément · note |
|---|---|---|---|---|
| `cp:reference.audience_band_short.nano` | Moins de 10 k | Under 10K | nouvelle | 03 · M §2 |
| `cp:reference.audience_band_short.micro` | 10 à 50 k | 10K–50K | nouvelle | 03 |
| `cp:reference.audience_band_short.mid` | 50 à 500 k | 50K–500K | nouvelle | 03 |
| `cp:reference.audience_band_short.macro` | 500 k à 1 M | 500K–1M | nouvelle | 03 |
| `cp:reference.audience_band_short.mega` | 1 M et plus | 1M+ | nouvelle | 03 |
| `cs:card.network` | {network} · {band} abonnés | {network} · {band} followers | nouvelle | 03 · E02.1-S27, E09.2-S12 ; la source et la date sont dites par `cp:preview.figuresAt` (accessible, P E02-Q8) |
| `cs:announce.added` | Profil {alias} ajouté à « {name} » ({count, plural, =0 {aucun créateur} one {# créateur} other {# créateurs}}). | Profile {alias} added to “{name}” ({count, plural, =0 {no creator} one {# creator} other {# creators}}). | nouvelle | 03 · E02.1-S46, E02b.1-S44 (communes) |
| `cs:announce.removed` | Profil {alias} retiré de « {name} » ({count, plural, =0 {aucun créateur} one {# créateur} other {# créateurs}}). | Profile {alias} removed from “{name}” ({count, plural, =0 {no creator} one {# creator} other {# creators}}). | nouvelle | 03 |

**Gardées (19) :** `cp:reference.audience_band.{nano,micro,mid,macro,mega}`, `cp:reference.publication_frequency.{daily,several_per_week,weekly,biweekly,monthly_or_less}`, `cp:reference.comment_band.{0_9,10_49,50_199,200_999,1000_plus}`, `cp:preview.figuresAt`, `cp:preview.figuresUndated`, `cp:preview.source.{declared,agent_observed}`.

## E02.1 Recherche de créateurs (lignes 02, 03)
`E02t` ; clés de `creator-search.json`. Le texte de la maquette cède au texte en vigueur quand il existe (RU-30) : « Disponible sous 2 semaines » devient `cp:offer.availability.*`.

| Clé | FR | EN | Statut | Ligne · élément · note |
|---|---|---|---|---|
| `cs:filters.topic` | Thématique | Topic | nouvelle | 02 · S08 |
| `cs:filters.closeDialog` | Fermer | Close | nouvelle | 02 · S36 |
| `cs:page.explain` | La recherche se fait par critères, pour protéger l'anonymat des créateurs. | Search works by criteria, to protect creators' anonymity. | gelée RU-30 | 02 · S37, dans le dialogue, visible à l'ouverture (P E02-Q12), jamais en `title` |
| `cs:filters.close` | — | — | retirée | 02 · remplacée par `filters.closeDialog` avec le panneau |
| `cs:filters.noFreeText` | — | — | retirée | 02 · plus affichée (E02-Q12) ; `page.explain` la remplace |
| `cs:campaign.linkedShort` | Liée à | Linked to | nouvelle | 03 · S13 (`campaign.label` reste le nom accessible) |
| `cs:sort.notAScore` | Ce n'est pas un score | It is not a score | nouvelle | 03 · S15, bouton C26 ; `sort.explain` en dessous |
| `cs:sort.explainToggle` | — | — | retirée | 03 · remplacée par `sort.notAScore` |
| `cs:selectionBar.title` | Ma sélection privée | My private selection | nouvelle | 03 · S16, S35 (sans compteur) |
| `cs:selectionBar.see` | Voir | See | nouvelle | 03 · S35, vers la sélection active (Q10) |
| `cs:request.linkShort` | Demander une sélection | Request a selection | nouvelle | 03 · S34, S35 ; `meta.request` reste le titre d'onglet |
| `cs:card.visual` | Visuel {n} sur {total} du portfolio de Profil {alias} | Visual {n} of {total} from the portfolio of Profile {alias} | nouvelle | 03 · S18, nom de la région du carrousel (visuels en `alt=""`, Q9) |
| `cs:card.selectionName` | Ma sélection : Profil {alias} | My selection: Profile {alias} | nouvelle | 03 · S20 (nom constant du cœur, `aria-pressed` seul porte l'état ; RUH-fix-1) |
| `cs:card.previousVisual` | Visuel précédent | Previous visual | nouvelle | 03 · S21 |
| `cs:card.nextVisual` | Visuel suivant | Next visual | nouvelle | 03 · S21 |
| `cs:card.recentProfile` | Profil récent | Recent profile | nouvelle | 03 · S19, étiquette de photo (M §3) ; sans point final (EC-RUH-01-1) |
| `cs:panel.title` | — | — | retirée | 03 · avec `SelectionPanel` (ligne 03) ; gardée s'il reste un appelant |
| `cs:panel.open` | — | — | retirée | 03 · avec `SelectionPanel` (ligne 03) ; gardée s'il reste un appelant |
| `cs:panel.close` | — | — | retirée | 03 · avec `SelectionPanel` (ligne 03) ; gardée s'il reste un appelant |
| `cs:panel.choose` | — | — | retirée | 03 · avec `SelectionPanel` (ligne 03) ; gardée s'il reste un appelant |
| `cs:panel.members` | — | — | retirée | 03 · avec `SelectionPanel` (ligne 03) ; gardée s'il reste un appelant |
| `cs:panel.empty` | — | — | retirée | 03 · avec `SelectionPanel` (ligne 03) ; gardée s'il reste un appelant |
| `cs:panel.createName` | — | — | retirée | 03 · avec `SelectionPanel` (ligne 03) ; gardée s'il reste un appelant |
| `cs:panel.create` | — | — | retirée | 03 · avec `SelectionPanel` (ligne 03) ; gardée s'il reste un appelant |
| `cs:panel.all` | — | — | retirée | 03 · avec `SelectionPanel` (ligne 03) ; gardée s'il reste un appelant |
| `cs:tooNarrow.title` | Votre recherche est trop précise pour être affichée. | Your search is too narrow to be displayed. | gelée RU-30 | 02/03 · S12, S32 · oracle de décompte (RG58, RG59) |
| `cs:tooNarrow.text` | Élargissez un critère, ou demandez une sélection à l'équipe INFLUXX. | Widen a criterion, or ask the INFLUXX team for a selection. | gelée RU-30 | 02/03 · S12, S32 · oracle de décompte (RG58, RG59) |
| `cs:bands.5_9` | Environ 5 à 9 profils correspondent à votre recherche. | About 5 to 9 profiles match your search. | gelée RU-30 | 02/03 · S12, S32 · oracle de décompte (RG58, RG59) |
| `cs:bands.10_24` | Environ 10 à 24 profils correspondent à votre recherche. | About 10 to 24 profiles match your search. | gelée RU-30 | 02/03 · S12, S32 · oracle de décompte (RG58, RG59) |
| `cs:bands.25_49` | Environ 25 à 49 profils correspondent à votre recherche. | About 25 to 49 profiles match your search. | gelée RU-30 | 02/03 · S12, S32 · oracle de décompte (RG58, RG59) |
| `cs:bands.50_plus` | Plus de 50 profils correspondent à votre recherche. | More than 50 profiles match your search. | gelée RU-30 | 02/03 · S12, S32 · oracle de décompte (RG58, RG59) |

**Gardées (102) :** `cs:meta.{search,request}`, `cs:page.title`, `cs:request.link`, `cs:filters.{title,apply,clear,all,open,openCount,referencesFailed,referencesRetry}`, `cs:filters.badge.{account_verified,audience_verified}`, `cs:facets.{F1,F3,F4,F6,F6s,F8,F11,F17}`, `cs:criteria.{title,country,share,remove}`, `cs:campaign.{label,none,untitled,current,failed}`, `cs:sort.{label,default,audience,verified_first,new_profiles,explain}`, `cs:results.{title,loading,pager,page,previous,next,capReached,endOfResults,backToFirst}`, `cs:reasons.{title,vigilance}`, `cs:reason.{topic_match,primary_topic,network_match,audience_country_match,campaign_audience_country,main_audience,language_match,format_match,campaign_format,audience_verified,account_verified,figures_fresh,available}`, `cs:vigilance.{stale_figures,recent_profile,audience_badge_to_renew,declared_full}`, `cs:closed.{title,notice}`, `cs:notPublished.action`, `cs:tooNarrow.{widen,remove,loosen}`, `cs:rateLimited.{text,waitMinutes,waitHours,kept}`, `cs:pageCap.text`, `cs:forbidden.{text,action}`, `cs:failed.{text,retry}`, `cs:shortlist.{add,remove,inList,defaultName}`, `cs:shortlist.refusal.{not_found,limit,full,invalid_name,invalid_note,invalid_message,rate_limited,unavailable}`, `cs:panel.{private,failed,retry}`, `cp:offer.availability.{lt_2w,lt_1m}`, `cp:preview.share.{ge_80,50_80,lt_50}`, `ve:verif.badge.{accountVerified,audienceVerified}.label`.

## E02b.1 Profil anonyme (lignes 04, 05)
`E02b` §4. Le corps est partagé avec E15 (09) et lit les mêmes clés `cs:profile.*` ; si le front créateur ne charge pas l'espace `creatorSearch`, la ligne 09 les déplace dans un espace commun sans changer un texte. Aucune pastille d'alias, aucun « Sur INFLUXX depuis » (E02b-Q5).

| Clé | FR | EN | Statut | Ligne · élément · note |
|---|---|---|---|---|
| `cs:profile.anonymous` | Profil anonyme : aucune identité visible avant la mise en relation. | Anonymous profile: no identity is visible before an introduction. | gelée RU-30 | 04 · S04 · B §1 de S, née en 01 |
| `cs:profile.explain` | — | — | retirée | 04 · remplacée par `profile.anonymous` |
| `cs:profile.visual` | Visuel {n} : {caption} | Visual {n}: {caption} | nouvelle | 04 · S06 (légende modérée du créateur) |
| `cs:profile.visuals` | Visuels du portfolio | Portfolio visuals | nouvelle | 04 · S08 |
| `cs:profile.showAllVisuals` | {count, plural, one {Afficher le visuel} other {Afficher les # visuels}} | {count, plural, one {Show the visual} other {Show all # visuals}} | nouvelle | 04 · S07 |
| `cs:profile.gallery.title` | Portfolio · Profil {alias} | Portfolio · Profile {alias} | nouvelle | 04 · S43 |
| `cs:profile.gallery.close` | Fermer la galerie | Close the gallery | nouvelle | 04 · S43 |
| `cs:profile.headline` | Créateur · {topic} · {region}, {country} | Creator · {topic} · {region}, {country} | nouvelle | 04 · S10 |
| `cs:profile.headlineNoRegion` | Créateur · {topic} · {country} | Creator · {topic} · {country} | nouvelle | 04 · S10, région non servie : pays seul (S §2) |
| `cs:profile.summary.networks` | {count, plural, one {# réseau} other {# réseaux}} | {count, plural, one {# network} other {# networks}} | nouvelle | 04 · S11 ; langues : `Intl.ListFormat`, séparateur « · » posé par l'écran |
| `cs:profile.summary.collab` | {range} collaborations avec des marques | {range} brand collaborations | nouvelle | 04 · S11 ; `{range}` = `cp:experience.1_5`, `6_20`, `gt_20` |
| `cs:profile.summary.collabNone` | Aucune collaboration avec des marques | No brand collaboration | nouvelle | 04 · S11, `experience.none` |
| `cs:profile.keyFigures` | Chiffres clés du réseau principal, {network} | Key figures of the main network, {network} | nouvelle | 04 · S12 |
| `cs:profile.metrics.followers` | Abonnés | Followers | nouvelle | 04 · S14, S24 |
| `cs:profile.metrics.rhythm` | Rythme | Rhythm | nouvelle | 04 · S15, S24 ; valeur `cp:reference.publication_frequency.*` (unité « publications par semaine » non écrite, EC-RUH-01-6) |
| `cs:profile.metrics.comments` | Commentaires | Comments | nouvelle | 04 · S24 |
| `cs:profile.metrics.perPost` | par publication | per post | nouvelle | 04 · S24 |
| `cs:profile.metrics.commentsPerPost` | commentaires par publication | comments per post | nouvelle | 04 · S16 ; valeur `cp:reference.comment_band.*` |
| `cs:profile.figuresUpdated` | Chiffres mis à jour le {date} | Figures updated on {date} | nouvelle | 04 · S17, `figuresMeasuredAt` de la ligne principale (E02b-Q5) |
| `cs:profile.reasonDetail.topic_match` | Elle correspond à votre critère « Thématique ». | It matches your “Topic” criterion. | nouvelle | 05 · S18, précision de `reason.topic_match` |
| `cs:profile.reasonDetail.audience_country_match` | Le pays d'audience de votre recherche. | The audience country of your search. | nouvelle | 05 · S18, précision de `reason.audience_country_match` |
| `cs:profile.notAScore` | Proposé car : ce n'est pas un score. Le tri « Pertinence » compte les critères satisfaits. | Suggested because: it is not a score. The “Relevance” sort counts the criteria met. | nouvelle | 05 · S19 |
| `cs:profile.presentation` | Présentation | Presentation | nouvelle | 05 · S20 |
| `cs:profile.readMore` | Lire la suite | Read more | nouvelle | 05 · S21 |
| `cs:profile.readLess` | Réduire | Show less | nouvelle | 05 · S21 |
| `cs:profile.networksNote` | Les marques voient des tranches. Pseudo, liens et chiffres exacts : après la mise en relation. | Brands see ranges. Handle, links and exact figures: after an introduction. | gelée RU-30 | 05 · S22, sous le titre « Réseaux » (`cp:preview.sections.networks`) · B §1 de S |
| `cs:profile.audience.network` | Réseau | Network | nouvelle | 05 · S26 (réseau nommé, E02b-Q2) |
| `cs:profile.audience.countries` | Pays | Countries | nouvelle | 05 · S27 |
| `cs:profile.audience.ages` | Âges | Ages | nouvelle | 05 · S28 |
| `cs:profile.editorial` | Ligne éditoriale et offre | Editorial line and offer | nouvelle | 05 · S30 |
| `cs:profile.topics` | Thématiques | Topics | nouvelle | 05 · S31 |
| `cs:profile.tone` | Ton | Tone | nouvelle | 05 · S32 |
| `cs:profile.formats` | Formats | Formats | nouvelle | 05 · S33 |
| `cs:profile.conditions` | Conditions | Terms | nouvelle | 05 · S34 |
| `cs:profile.delivery` | Délai habituel | Usual delivery time | nouvelle | 05 · S34 ; valeurs `cp:offer.delivery.*` |
| `cs:profile.travel` | Déplacements | Travel | nouvelle | 05 · S34 ; valeurs `cp:travel.*` |
| `cs:profile.exclusivity` | Exclusivité | Exclusivity | nouvelle | 05 · E02b-Q10, ligne de C07 |
| `cs:profile.nonMonetary` | Contrepartie non monétaire | Non-monetary counterpart | nouvelle | 05 · E02b-Q10, ligne de C07 |
| `cs:profile.selection.title` | Ma sélection privée | My private selection | nouvelle | 05 · S36 (encadré dès 1 024, bloc « Ma sélection privée » en dessous, B Q8) |
| `cs:profile.selection.private` | Ajouter ce profil ne prévient aucun créateur. | Adding this profile does not tell any creator. | gelée RU-30 | 05 · S36 · B §1 de S ; remplace `profile.private` |
| `cs:profile.private` | — | — | retirée | 05 · remplacée par `profile.selection.private` |
| `cs:profile.selection.label` | Sélection | Selection | nouvelle | 05 · S37 |
| `cs:profile.selection.option` | {name} ({count, plural, =0 {aucun créateur} one {# créateur} other {# créateurs}}) | {name} ({count, plural, =0 {no creator} one {# creator} other {# creators}}) | nouvelle | 05 · S37 |
| `cs:profile.selection.new` | Nouvelle sélection… | New selection… | nouvelle | 05 · S37 ; champ, « Créer la sélection », « Annuler » : clés gardées |
| `cs:profile.selection.in` | Dans « {name} » · {count, plural, one {# créateur} other {# créateurs}} | In “{name}” · {count, plural, one {# creator} other {# creators}} | nouvelle | 05 · S39 |
| `cs:profile.selection.elsewhere` | Ce profil est déjà dans « {name} » | This profile is already in “{name}” | nouvelle | 05 · B Q6 (profil déjà dans une autre sélection) |
| `cs:profile.costs` | Les coûts se négocient avec votre commercial INFLUXX, qui organise la mise en relation. | Costs are negotiated with your INFLUXX account manager, who organises the introduction. | gelée RU-30 | 05 · S40 · formule de D95 (2), sans nom (RU-37) · B §1 de S |
| `cs:profile.bar.private` | Privé : aucun créateur prévenu | Private: no creator is told | gelée RU-30 | 05 · S42 · B §1 de S |
| `cs:profile.bar.add` | Ajouter | Add | nouvelle | 05 · S42 |
| `cs:profile.bar.added` | Ajouté | Added | nouvelle | 05 · S42 |

**Gardées (71) :** `cs:profile.{back,title,loading,gone,rateLimited,waitMinutes,waitHours,failed,open}`, `cs:shortlist.{add,remove}`, `cs:request.link`, `cs:lists.form.{name,create}`, `cs:lists.problem.empty`, `cs:list.delete.cancel`, `cs:reasons.{title,vigilance}`, `cs:reason.{topic_match,primary_topic,network_match,audience_country_match,campaign_audience_country,main_audience,language_match,format_match,campaign_format,audience_verified,account_verified,figures_fresh,available}`, `cs:vigilance.{stale_figures,recent_profile,audience_badge_to_renew,declared_full}`, `cp:alias.name`, `cp:preview.sections.{networks,audience}`, `cp:preview.metrics.{reach,engagement}`, `cp:preview.engagementBand.{under_1,1_3,3_6,6_plus}`, `cp:preview.gender.{female_majority,male_majority,mixed,female,male,other}`, `cp:preview.age.{18_24,25_34,35_44,45_plus}`, `cp:preview.share.{ge_80,50_80,lt_50,10_25,25_50,gt_50}`, `cp:preview.mainAudience`, `cp:networks.primary.label`, `cp:offer.rights.legend`, `cp:offer.availability.{lt_2w,lt_1m}`, `ve:verif.badge.{accountVerified,audienceVerified}.{label,help}`, `ve:verif.advertiser.disclaimer`, `ve:ownership.affirm.not.authenticity`.

## E09.1 Mes sélections (ligne 06)
`E09t`. Dernier ajout : jamais « modifiée » (le serveur sert `lastAddedAt`) ; donnée absente : ligne omise.

| Clé | FR | EN | Statut | Ligne · élément · note |
|---|---|---|---|---|
| `cs:lists.private` | Privées : aucun créateur n'est prévenu et rien ne sort d'INFLUXX. | Private: no creator is told and nothing leaves INFLUXX. | gelée RU-30 | 06 · S03 · B §1 de S ; remplace `lists.explain` |
| `cs:lists.explain` | — | — | retirée | 06 · remplacée par `lists.private` |
| `cs:lists.emptyState.title` | Gardez ici les créateurs qui vous plaisent | Keep the creators you like here | nouvelle | 06 · S13 |
| `cs:lists.emptyState.text` | Touchez le cœur d'un profil dans la recherche : il rejoint votre sélection. Vous pourrez comparer les profils, y ajouter vos notes et demander l'avis de l'équipe INFLUXX. | Select the heart on a profile in the search: it joins your selection. You will be able to compare the profiles, add your notes to them and ask the INFLUXX team for its view. | nouvelle | 06 · S13 ; aucune promesse de contact ni de lot (RG61.6) |
| `cs:lists.empty` | — | — | retirée | 06 · remplacée par `lists.emptyState.*` |
| `cs:lists.lastAdded` | {when, select, now {Dernier ajout à l'instant} today {Dernier ajout aujourd'hui} yesterday {Dernier ajout hier} other {Dernier ajout le {date}}} | {when, select, now {Last added just now} today {Last added today} yesterday {Last added yesterday} other {Last added on {date}}} | nouvelle | 06 · S12 ; `{date}` courte selon la langue, calculée par l'écran |
| `cs:lists.form.created` | Sélection « {name} » créée. | Selection “{name}” created. | modifiée | 06 · annonce ; la valeur ne portait pas le nom ; avant : « Sélection créée. » |

**Gardées (19) :** `cs:lists.{title,loading,failed,closed,notPublished,toSearch,count,campaign,campaignOther,noCampaign,open}`, `cs:lists.form.{title,name,campaign,campaignHelp,create}`, `cs:lists.problem.{empty,too_long}`, `cs:list.delete.cancel`.

## E09.2 Ma sélection : cartes, tableau, notes (ligne 07)
Tableau C54 sans export (RG63). Cellule non servie : « — » visible, texte `list.table.notServed` pour les lecteurs d'écran. La note ne s'envoie jamais ailleurs (D60).

| Clé | FR | EN | Statut | Ligne · élément · note |
|---|---|---|---|---|
| `cs:list.summary` | {count, plural, =0 {Aucun créateur} one {# créateur} other {# créateurs}} · privée : aucun créateur n'est prévenu, vos notes ne sont lues que par vous. | {count, plural, =0 {No creator} one {# creator} other {# creators}} · private: no creator is told, only you read your notes. | gelée RU-30 | 07 · S06 · B §1 de S ; remplace `list.explain` |
| `cs:list.explain` | — | — | retirée | 07 · remplacée par `list.summary` |
| `cs:list.rename` | Renommer la sélection | Rename the selection | nouvelle | 07 · S02 |
| `cs:list.changeCampaign` | Changer la campagne | Change the campaign | nouvelle | 07 · S04 |
| `cs:list.edit.campaign` | Campagne | Campaign | nouvelle | 07 · S05 |
| `cs:list.addFromSearch` | Ajouter depuis la recherche | Add from the search | nouvelle | 07 · S07 |
| `cs:list.view.label` | Affichage | View | nouvelle | 07 · S08, C22 `radio` |
| `cs:list.view.cards` | Cartes | Cards | nouvelle | 07 · S08 |
| `cs:list.view.table` | Tableau | Table | nouvelle | 07 · S08 |
| `cs:list.removeNamed` | Retirer Profil {alias} de la sélection | Remove Profile {alias} from the selection | nouvelle | 07 · S11 |
| `cs:list.remove` | — | — | retirée | 07 · remplacée par `list.removeNamed` |
| `cs:list.note.edit` | Modifier la note | Edit the note | nouvelle | 07 · S13 |
| `cs:list.note.add` | Ajouter une note privée | Add a private note | nouvelle | 07 · S14 ; le « + » de la maquette est une icône (EC-RUH-01-3) |
| `cs:list.note.help` | Lue par vous seul. Laissez vide pour effacer la note. | Only you read it. Leave empty to clear the note. | gelée RU-30 | 07 · S15 · aide de la note · B §1 de S ; texte en vigueur gardé (RU-30), la maquette dit « vous seule » |
| `cs:list.note.saving` | Enregistrement… | Saving… | nouvelle | 07 · S15, C25 |
| `cs:list.note.savedAt` | Enregistrée à {time} | Saved at {time} | nouvelle | 07 · S15 ; `{time}` formée par l'écran |
| `cs:list.note.done` | Terminer | Done | nouvelle | 07 · S15 |
| `cs:list.note.unsaved` | Modifications non enregistrées | Changes not saved | nouvelle | 07 · B §4 (échec, sans compte à rebours) ; « Réessayer » = `failed.retry` |
| `cs:list.note.save` | — | — | retirée | 07 · enregistrement par « Terminer » |
| `cs:list.note.saved` | — | — | retirée | 07 · remplacée par `list.note.savedAt` |
| `cs:list.table.caption` | Comparaison des créateurs de la sélection | Comparison of the creators in the selection | nouvelle | 07 · S16, légende masquée |
| `cs:list.table.creator` | Créateur | Creator | nouvelle | 07 · S16, `th scope` |
| `cs:list.table.mainNetwork` | Réseau principal | Main network | nouvelle | 07 · S16, `th scope` |
| `cs:list.table.followers` | Abonnés | Followers | nouvelle | 07 · S16, `th scope` |
| `cs:list.table.rhythm` | Rythme | Rhythm | nouvelle | 07 · S16, `th scope` |
| `cs:list.table.comments` | Commentaires | Comments | nouvelle | 07 · S16, `th scope` |
| `cs:list.table.country` | Pays | Country | nouvelle | 07 · S16, `th scope` |
| `cs:list.table.topic` | Thématique | Topic | nouvelle | 07 · S16, `th scope` |
| `cs:list.table.note` | Votre note | Your note | nouvelle | 07 · S16, `th scope` |
| `cs:list.table.perPost` | {band} / publ. | {band} / post | nouvelle | 07 · S16 ; `{band}` = `cp:reference.comment_band.*` |
| `cs:list.table.notServed` | Non disponible | Not available | nouvelle | 07 · cellule « — » (EC-RUH-01-2) |
| `cs:list.manage` | Gérer la sélection | Manage the selection | nouvelle | 07 · S18 |
| `cs:list.delete.confirm` | Supprimer cette sélection ? Elle ne pourra pas être récupérée. Aucun créateur n'est prévenu. | Delete this selection? It cannot be recovered. No creator is told. | gelée RU-30 | 07 · S19 · oracle « rien ne sort, nul n'est prévenu » |
| `cs:list.announce.removed` | Profil {alias} retiré de la sélection. | Profile {alias} removed from the selection. | nouvelle | 07 · annonce |
| `cs:list.announce.renamed` | Sélection renommée. | Selection renamed. | nouvelle | 07 · annonce |
| `cs:list.announce.campaignSaved` | Campagne enregistrée. | Campaign saved. | nouvelle | 07 · annonce |
| `cs:list.announce.deleted` | Sélection supprimée. | Selection deleted. | nouvelle | 07 · annonce |
| `cs:list.edit.title` | — | — | retirée | 07 · deux gestes séparés (C55) |
| `cs:list.edit.saved` | — | — | retirée | 07 · remplacée par `list.announce.renamed`, `.campaignSaved` |

**Gardées (26) :** `cs:list.{title,back,members,gone,empty}`, `cs:list.note.{label,counter}`, `cs:list.edit.save`, `cs:list.delete.{action,yes,cancel}`, `cs:lists.campaign`, `cs:lists.form.name`, `cs:lists.problem.empty`, `cs:failed.retry`, `cs:shortlist.refusal.{not_found,limit,full,invalid_name,invalid_note,invalid_message,rate_limited,unavailable}`, `ac:offline`, `ve:verif.badge.{accountVerified,audienceVerified}.label`.

## E09.3 Demande à l'équipe dans la sélection, et page `/createurs/demande-de-selection` (ligne 08)
RG61.6 mot pour mot : aucun nombre garanti, aucune promesse de contact ni de lot, aucun nom de commercial (RU-37). `selectionRequest.explain` reste sur la page sans sélection.

| Clé | FR | EN | Statut | Ligne · élément · note |
|---|---|---|---|---|
| `cs:selectionRequest.next.title` | Et ensuite ? | What happens next? | nouvelle | 08 · S01 |
| `cs:selectionRequest.next.text` | Envoyez cette sélection à l'équipe INFLUXX : elle verra les profils de cette sélection, et votre commercial revient vers vous avec une proposition. | Send this selection to the INFLUXX team: it will see the profiles in this selection, and your INFLUXX account manager will get back to you with a proposal. | gelée RU-30 | 08 · S01 · B §1 de S |
| `cs:selectionRequest.attach` | Joindre cette sélection : {name} ({count, plural, one {# créateur} other {# créateurs}}). Vos notes restent privées. | Attach this selection: {name} ({count, plural, one {# creator} other {# creators}}). Your notes stay private. | gelée RU-30 | 08 · S03 · B §1 de S ; case absente si `list` invalide ou vide (E09-Q9) |
| `cs:selectionRequest.reassure` | L'équipe INFLUXX verra les profils de cette sélection ; votre commercial revient vers vous avec une proposition. Aucun créateur n'est prévenu. | The INFLUXX team will see the profiles in this selection; your INFLUXX account manager will get back to you with a proposal. No creator is notified. | gelée RU-30 | 08 · S06 · B §1 de S |
| `cs:selectionRequest.frozen` | Les profils joints sont figés dans la demande : vous pouvez continuer à modifier votre sélection. | The attached profiles are fixed in the request: you can keep editing your selection. | gelée RU-30 | 08 · S09 · B §1 de S |
| `cs:selectionRequest.messageHelp` | Le type de profils, le ton, le calendrier. N'indiquez ni e-mail ni téléphone : tout passe par INFLUXX. | The kind of profiles, the tone, the schedule. Give no e-mail or phone number: everything goes through INFLUXX. | gelée RU-30 | 08 · S05 · aucun e-mail ni téléphone (D46) |
| `cs:selectionRequest.sent.note` | Ce délai est celui de la réponse de l'équipe, pas un nombre de profils garanti. Aucun créateur n'est prévenu. | This is the team's time to answer, not a guaranteed number of profiles. No creator is told. | gelée RU-30 | 08 · S08 · reste entière (S-1) : « Aucun créateur n'est prévenu » n'est pas retiré |
| `cs:selectionRequest.sent.announce` | Votre demande est transmise à l'équipe INFLUXX. Réponse d'ici le {date}. | Your request has been passed to the INFLUXX team. Answer by {date}. | nouvelle | 08 · annonce C29 ; `{date}` servie, jamais un délai chiffré |

**Gardées (23) :** `cs:request.link`, `cs:selectionRequest.{title,explain,recap,recapNone,back,campaign,message,counter,submit,sending}`, `cs:selectionRequest.sent.{title,text,back}`, `cs:selectionRequest.refusal.{not_found,limit,full,invalid_name,invalid_note,rate_limited,unavailable}`, `cs:campaign.none`, `cs:list.delete.cancel`.

## E15.1 Ce que voit une marque (ligne 09)
`E15` §4. Le corps lit `cs:profile.*` (Abonnés, Commentaires, « par publication » : `cs:profile.metrics.*`). Décor inerte : une phrase visible, hors du `div inert`, aucune donnée (RG104). Aucun lien de réseau (E15-Q4).

| Clé | FR | EN | Statut | Ligne · élément · note |
|---|---|---|---|---|
| `cp:preview.explain` | Exactement ce que la plateforme sert à une marque, rien de plus. | Exactly what the platform serves a brand, nothing more. | gelée RU-30 | 09 · aperçu exact, couches (RG104, D45, D46) |
| `cp:preview.beforeIntro` | Avant la mise en relation, une marque ne voit que des tranches : ni pseudo, ni lien, ni chiffre exact. | Before an introduction, a brand sees ranges only: no handle, no link, no exact figure. | gelée RU-30 | 09 · aperçu exact, couches (RG104, D45, D46) |
| `cp:preview.afterIntro` | Après la mise en relation, la marque lit en plus votre pseudo, le lien de votre profil et vos chiffres exacts, avec leur source et leur date. Jamais votre e-mail ni votre téléphone. | After an introduction, the brand also reads your handle, the link to your profile and your exact figures, with their source and date. Never your e-mail or your phone number. | gelée RU-30 | 09 · aperçu exact, couches (RG104, D45, D46) |
| `cp:preview.afterEmpty.noNetwork` | Pour l'instant, une marque mise en relation avec vous verrait la même carte qu'avant : votre carte ne présente encore aucun réseau. Dès qu'un réseau y figure, elle lira en plus son pseudo, son lien et vos chiffres exacts. Jamais votre e-mail ni votre téléphone. | For now, a brand introduced to you would see the same card as before: your card does not show any network yet. Once a network is on it, the brand will also read its handle, its link and your exact figures. Never your e-mail or your phone number. | gelée RU-30 | 09 · aperçu exact, couches (RG104, D45, D46) |
| `cp:preview.afterEmpty.nothingIdentified` | Pour l'instant, une marque mise en relation avec vous verrait la même carte qu'avant : les réseaux de votre carte n'ont encore ni pseudo, ni lien, ni chiffre exact à montrer. Jamais votre e-mail ni votre téléphone. | For now, a brand introduced to you would see the same card as before: the networks on your card have no handle, link or exact figure to show yet. Never your e-mail or your phone number. | gelée RU-30 | 09 · aperçu exact, couches (RG104, D45, D46) |
| `cp:preview.notPublished` | Votre profil n'est pas encore publié : aucune marque ne le voit. Voici ce qu'elle verrait une fois qu'il le sera. | Your profile is not published yet: no brand sees it. This is what a brand would see once it is. | gelée RU-30 | 09 · aperçu exact, couches (RG104, D45, D46) |
| `cp:preview.observed` | Chiffres constatés par INFLUXX : ils ne s'affichent pas dans cet aperçu. | Figures observed by INFLUXX: they are not shown in this preview. | gelée RU-30 | 09 · aperçu exact, couches (RG104, D45, D46) |
| `cp:preview.mode.before` | Profil anonyme : aucune identité visible avant la mise en relation. | Anonymous profile: no identity is visible before an introduction. | gelée RU-30 | 09 · S09 · B §1 de S |
| `cp:preview.mode.after` | Mise en relation ouverte : pseudo, liens et chiffres exacts visibles. Jamais votre e-mail ni votre téléphone. | Introduction open: handle, links and exact figures visible. Never your e-mail or your phone number. | gelée RU-30 | 09 · S09 · B §1 de S |
| `cp:preview.example` | Exemple : ce que lit une marque qui cherche la thématique « {topic} » et une audience en {country}. Ces raisons changent avec la recherche de chaque marque. | Example: what a brand reads when it searches for the topic “{topic}” and an audience in {country}. These reasons change with each brand's search. | gelée RU-30 | 09 · S14 · B §1 de S ; section absente sous deux raisons (M §7) |
| `cp:preview.exampleTag` | Exemple | Example | nouvelle | 09 · étiquette du bloc « Proposé car » |
| `cp:preview.networksNote` | Les marques voient des tranches. Pseudo, liens et chiffres exacts : après la mise en relation. | Brands see ranges. Handle, links and exact figures: after an introduction. | gelée RU-30 | 09 · S16 · B §1 de S |
| `cp:preview.decor` | Ici, la marque garde votre profil dans une sélection privée. Dans l'aperçu, ses boutons sont inactifs. | Here, the brand keeps your profile in a private selection. In the preview, its buttons are inactive. | gelée RU-30 | 09 · S21 (E15-Q1, RU-43) · B §1 de S |
| `cp:preview.frameTitle` | Aperçu · la page de votre profil, vue par une marque | Preview · your profile page, as a brand sees it | nouvelle | 09 · S06 |
| `cp:preview.line.followers` | {count, plural, one {# abonné} other {# abonnés}} | {count, plural, one {# follower} other {# followers}} | nouvelle | 09 · S13 (après la mise en relation) |
| `cp:preview.line.posts30` | {count, plural, one {# publication} other {# publications}} en 30 jours | {count, plural, one {# post} other {# posts}} in 30 days | nouvelle | 09 · S13 |
| `cp:preview.line.comments` | {count, plural, one {# commentaire par publication} other {# commentaires par publication}} | {count, plural, one {# comment per post} other {# comments per post}} | nouvelle | 09 · S13 |
| `cp:preview.metrics.posts` | Publications | Posts | nouvelle | 09 · S18 |
| `cp:preview.metrics.last30` | en 30 jours | in 30 days | nouvelle | 09 · S18 |
| `cp:preview.sharesLine` | Femmes {female} %, hommes {male} %, autres ou non déclaré {other} %. | Women {female}%, men {male}%, other or not declared {other}%. | nouvelle | 09 · S19 ; source et date : `preview.figuresAt` |
| `cp:preview.gallery.title` | Portfolio · aperçu de ce que voit une marque | Portfolio · preview of what a brand sees | nouvelle | 09 · S22 |
| `cp:preview.gallery.close` | Fermer la galerie | Close the gallery | nouvelle | 09 · S22 |

**Gardées (22) :** `cp:preview.{back,title,tabs,before,after,noVisual,loading,unavailable,shares,exact}`, `cp:preview.sections.{networks,audience}`, `cp:preview.source.{declared,agent_observed}`, `cp:preview.{figuresAt,figuresUndated}`, `cp:preview.gender.{female,male,other}`, `cp:layer.revealed`, `ve:verif.badge.{accountVerified,audienceVerified}.label`.

## Réseaux en pages (D100, ligne 11b)
Au plus deux clés neuves (`rur-reseaux-en-pages.md`) ; le lien de retour reprend `wizard.steps.3.title`. Pseudo tel que saisi, jamais un lien (H3).

| Clé | FR | EN | Statut | Ligne · élément · note |
|---|---|---|---|---|
| `cp:networks.page.title` | {network} · {handle} | {network} · {handle} | nouvelle | 11b · titre de la page, `h2`, à la ligne, jamais tronqué |
| `cp:networks.page.titleNoHandle` | {network} | {network} | nouvelle | 11b · pseudo non saisi |
| `cp:networks.row.open` | Ouvrir la page du réseau {network} | Open the {network} network page | nouvelle | 11b · nom accessible du lien étiré de la ligne (C06 `row`) |

**Gardées (24) :** `cp:wizard.steps.3.{title,short,intro}`, `cp:networks.intro`, `cp:layer.revealed`, `cp:networks.primary.{label,help,moved,current,make,already}`, `cp:networks.empty`, `cp:networks.add.{label,placeholder,help}`, `cp:networks.{remove,removeNamed,removeConfirm,removeKeep,removeKeepNamed,removeNow,removed}`, `cp:networks.verif.{requested,resume}`.

## Demande groupée : étape « Réseaux » et bouton unique (ligne 12)
Statuts en mots avec icône neutre, jamais `badge-check` ni bleu (B §7). Messages de refus : ceux de D95 et RG57, aucun libellé réglementaire neuf (P G6). Bouton « Publier » d'une révision : inchangé.

| Clé | FR | EN | Statut | Ligne · élément · note |
|---|---|---|---|---|
| `cp:networks.check.toRequest` | À demander | To request | nouvelle | 12 · statut de réseau, `circle-dashed` ; ne bloque pas l'envoi |
| `cp:networks.check.readyNoCapture` | Prêt, sans capture | Ready, no screenshot | nouvelle | 12 · `circle-check` |
| `cp:networks.check.ready` | {count, plural, one {Prêt, # capture} other {Prêt, # captures}} | {count, plural, one {Ready, # screenshot} other {Ready, # screenshots}} | nouvelle | 12 · `circle-check` ; `count` ≥ 1 |
| `cp:networks.check.codeExpired` | Code expiré | Code expired | nouvelle | 12 · `triangle-alert` ; action : `ve:ownership.code.renewExpired` (EC-RUH-01-4) |
| `cp:networks.check.captureFailed` | Capture en échec | Screenshot failed | nouvelle | 12 · statut, avec « Réessayer l'envoi » (`ve:audience.deposit.attempt.retry`) |
| `cp:networks.code.stepSend` | À la fin de l'assistant, un seul bouton envoie votre profil et vos vérifications. | At the end of the wizard, one button sends your profile and your verifications. | nouvelle | 12 · 3e consigne du code ; remplace `ve:ownership.code.steps.send` sur la page du réseau seulement |
| `cp:publish.contents.title` | Ce qui part avec votre profil | What is sent with your profile | nouvelle | 12 · C07, une ligne par réseau : nom, statut |
| `cp:publish.contents.getCode` | Obtenir mon code | Get my code | nouvelle | 12 · lien de « À demander » et du manque RG4, vers la page du compte principal |
| `cp:publish.submitAll` | Envoyer mon profil et mes vérifications | Send my profile and my verifications | nouvelle | 12 · bouton unique, pleine largeur sous 480 px |
| `cp:publish.submitProfile` | Envoyer mon profil | Send my profile | nouvelle | 12 · sans demande à envoyer |
| `cp:publish.sending` | Envoi en cours… | Sending… | nouvelle | 12 · `aria-disabled` au clic |
| `cp:publish.refused.title` | Rien n'a été envoyé. | Nothing has been sent. | gelée RU-30 | 12 · `ErrorNotice` en tête du bloc, focus dessus · B §1 de S (tout ou rien, S-6) |
| `cp:publish.refused.profileLine` | Profil : {message} | Profile: {message} | nouvelle | 12 · une ligne par refus ; message = `publish.missing*` ou D95 |
| `cp:publish.refused.line` | {network} : {message} | {network}: {message} | nouvelle | 12 · message = `ve:failure.*`, `ve:refusal.reason.*` (D95, RG57) |
| `cp:publish.refused.fix` | Corriger | Fix | nouvelle | 12 · C11, 44 px, vers la page du réseau |
| `cp:publish.sentAll.title` | Votre profil et vos vérifications sont envoyés | Your profile and your verifications have been sent | nouvelle | 12 · C17 succès, focus au titre, sans chiffre |
| `cp:publish.sentAll.text` | L'équipe INFLUXX examine d'abord la propriété de chacun de vos comptes, puis l'audience là où vous avez déposé une capture. Vous suivez chaque demande dans « Mes vérifications ». | The INFLUXX team first checks the ownership of each of your accounts, then the audience where you added a screenshot. You follow each request in “My verifications”. | nouvelle | 12 · aucun délai (RU-29) ; lien `ve:meta.hub` |
| `cp:publish.sentAll.profileReview` | Un commercial INFLUXX relit votre profil avant de le publier. | An INFLUXX account manager reviews your profile before publishing it. | nouvelle | 12 · profil en file 2 |
| `cp:publish.sentAll.awaitsOwnership` | Votre profil sera relu dès que la propriété de l'un de vos comptes aura été constatée. | Your profile will be reviewed as soon as the ownership of one of your accounts has been confirmed. | nouvelle | 12 · profil qui attend la propriété (P G5) |
| `cp:publish.sentAll.announce` | Profil et vérifications envoyés. | Profile and verifications sent. | nouvelle | 12 · annonce C29 |
| `cp:status.backToDraft` | Votre profil est revenu en brouillon : aucun de vos comptes n'a pu être vérifié. Obtenez un nouveau code, puis renvoyez votre profil d'un clic. | Your profile is back to draft: none of your accounts could be verified. Get a new code, then send your profile again in one click. | nouvelle | 12 · P G5 (retour en brouillon par conséquence) ; e-mail éventuel : hors 01 |
| `cp:publish.missingAccount` | Réseaux et chiffres — obtenez le code d'un de vos réseaux | Networks and figures — get the code for one of your networks | modifiée | 12 · manque RG4 (P G5) ; avant : « Mes vérifications — un compte vérifié par INFLUXX » |
| `cp:trust.missing` | Un compte vérifié par INFLUXX est nécessaire pour publier votre profil. Obtenez le code d'un de vos réseaux dans l'étape « Réseaux et chiffres » : il part avec votre profil. | An account verified by INFLUXX is needed to publish your profile. Get the code for one of your networks in the “Networks and figures” step: it is sent with your profile. | modifiée | 12 · RG16 tient à l'issue, plus à l'envoi ; avant : « Un compte vérifié par INFLUXX est nécessaire pour publier votre profil. Vous le demandez d » |
| `cp:trust.go` | Aller à l'étape Réseaux et chiffres | Go to the Networks and figures step | modifiée | 12 ; avant : « Aller à Mes vérifications » |

**Gardées (81) :** `cp:publish.{action,submitted,sentAnnounce,failed,missingTitle,missingItem}`, `cp:trust.verified`, `ve:meta.hub`, `ve:ownership.affirm.continue`, `ve:ownership.affirm.{title,intro,yesTitle,todo}`, `ve:ownership.affirm.items.{fact,evidence,agent,date}`, `ve:ownership.affirm.not.{title,authenticity,stability,performance,quality,commitments}`, `ve:verif.ownership.neverAsk`, `ve:verif.ownership.codeExpiry`, `ve:verif.request.expired`, `ve:ownership.code.{label,copy,copied,copyFailed,observed,renew,renewHelp,renewExpired,pasted}`, `ve:ownership.code.steps.{paste,send}`, `ve:ownership.code.where.{instagram,tiktok,youtube,facebook,linkedin,x,snapchat,twitch,pinterest,threads,other}`, `ve:audience.locked.{title,body,cta}`, `ve:audience.deposit.instructions.{see.title,see.text,hide.title,hide.text,never.title,never.text,why}`, `ve:audience.deposit.{private,formats,choose,chooseMore}`, `ve:audience.deposit.pieces.{item,itemUnsized,remove,removeLabel}`, `ve:audience.deposit.attempt.{retry,dismiss}`, `ve:failure.{retryLater,cap,alreadyVerified,notDraft,gone,accountUnavailable,unavailable,ownershipPrerequisite,missingEvidence,evidenceCap}`, `ve:refusal.reason.{missing_evidence,ownership_prerequisite,account_unavailable}`.

## Aperçu du profil de marque et page de la marque (recette 4b, R4e)
`ca:` = `campaign.json` (espace `campaign`), `bp:` = `brand-profile.json` (espace `brandProfile`). Maquette `proto-marque.html` (état `createur`), arbitrage R4d (`recette-fondateur-4b.md`). Clés neuves non gelées ; badge court : libellé de D34, au juriste avant `production`. Aucune clé gelée touchée (`ve:verif.badge.brandVerified.help` et `bp:badge.label` mot pour mot, dans l'infobulle).

| Clé | FR | EN | Statut | Ligne · élément · note |
|---|---|---|---|---|
| `bp:preview.banner` | <b>Ce que voit un créateur.</b> Exactement ce que la plateforme sert à un créateur, rien de plus. | <b>What a creator sees.</b> Exactly what the platform serves a creator, nothing more. | nouvelle | R4e · bandeau C66 `strip` de l'aperçu, riche (`<b>`) |
| `ca:brandPage.badgeShort` | Marque vérifiée | Verified brand | nouvelle | R4e · badge court de l'en-tête ; infobulle : `bp:badge.label` daté puis `ve:verif.badge.brandVerified.help` (D34) |
| `ca:brandPage.glance.verified` | Marque vérifiée par INFLUXX | Brand verified by INFLUXX | nouvelle | R4e · `dt` de la case vérifiée ; `dd` daté lu, hors écran ; remplace `glance.badgeTerm` |
| `ca:brandPage.glance.people` | personnes | people | nouvelle | R4e · libellé de la case taille ; remplace `glance.size` |
| `ca:brandPage.glance.sizeBand.{1_10,11_50,51_250,251_1000,1001_plus}` | 1–10 · 11–50 · 51–250 · 251–1 000 · 1 000+ | 1–10 · 11–50 · 51–250 · 251–1,000 · 1,000+ | nouvelle | R4e · valeur courte de la tranche ; FR : espace fine insécable U+202F |
| `ca:brandPage.looking.networksFormats` | Réseaux et formats | Networks and formats | nouvelle | R4e · groupe réuni ; remplace `looking.networks` et `looking.formats` |
| `ca:brandPage.glance.since` | sur INFLUXX depuis | on INFLUXX since | nouvelle | R4g (D106) · libellé de la dernière case ; valeur : l'année UTC de la première publication, sans séparateur, absente avant |
| `bp:fields.tagline.label` | Accroche | Tagline | nouvelle | R4g (D106) · champ d'une ligne de l'étape 1, juste avant la présentation, suivi de `bp:field.optional` (gardée) ; récapitulatif et champ en attente |
| `bp:fields.tagline.help` | Une phrase qui dit ce que fait votre marque, affichée sous son nom. Ni coordonnée, ni lien : tout passe par INFLUXX. | One sentence that says what your brand does, shown under its name. No contact details or links: everything goes through INFLUXX. | nouvelle | R4g (D106) · aide du champ ; compteur `bp:field.characters` (gardée) sur 120 |

**Retirées (orphelines) :** `ca:brandPage.glance.{badgeTerm,size}`, `ca:brandPage.looking.{networks,formats}`, `ca:brandPage.work.contactRole`. **Écartées (F-R4d-1 à 4, recommandations appliquées) :** accroche sous le nom, « sur INFLUXX depuis », « Ce qui vous concerne » dans l'aperçu, phrase de non-contact de la maquette (D45 : `ca:brandPage.noContact` gardée). *Accroche et « sur INFLUXX depuis » reprises par D106 (R4f, fondateur, 2026-12-13 ; réalisées en R4g, clés ci-dessus).* **Modifiées hors `apps/web` (R4g) :** API `email.json` (phrase `edit` de la publication et motif `contact_in_public_field`, qui nomment l'accroche) et `data-export.json` (« accroche » / « tagline » après le nom) ; backoffice `messages/fr.ts`, « Accroche » aux trois tables. Gardée sans changement : `bp:statusText.published` (liste des champs examinés sans l'accroche, `EC-RUH-R4g-3`).

## Étape 4 en liste, une page par réseau (recette 6, R6c, D107)
Clés neuves non gelées (`recette-fondateur-6.md` § Conception a et b) ; le lien de retour reprend `cp:wizard.steps.4.title`, le titre de la page `cp:networks.page.title*`.

| Clé | FR | EN | Statut | Ligne · élément · note |
|---|---|---|---|---|
| `cp:audience.state.empty` | Non renseignée | Not filled in | nouvelle | R6c · état de l'audience d'un compte autre que le principal, vide (RG141) ; badge neutre |
| `cp:audience.state.emptyTip` | Facultative pour ce compte : seule l'audience du compte principal est demandée. | Optional for this account: only the main account's audience is required. | nouvelle | R6c écrite, lue en R6e · infobulle du badge « Non renseignée » au rang Audience de « Mes réseaux » |
| `cp:audience.row.open` | Ouvrir l'audience {network} | Open the {network} audience | nouvelle | R6c · nom accessible du lien étiré de la ligne de l'étape 4 (RG142) |

**Retirée (orpheline) :** `cp:audience.network` (choix segmenté C22 retiré). **Gardées :** `cp:audience.{intro,noLines,noLinesLink}` (`intro` déplacée sur la page), `cp:summary.{complete,incomplete}`, `cp:networks.primary.label`, `cp:networks.page.{title,titleNoHandle}`, `cp:layer.revealed`.

## « Mes vérifications » devient « Mes réseaux » (recette 6, R6e, D107)
Clés de `recette-fondateur-6.md` § Conception a, non gelées ; les phrases gelées `ve:verif.badge.*`, `ve:verif.expiry.*`, `ve:verif.reconfirm.notice` et `ve:verif.advertiser.disclaimer` sont lues mot pour mot, en infobulle (D34).

| Clé | FR | EN | Statut | Ligne · élément · note |
|---|---|---|---|---|
| `ve:meta.hub`, `ve:hub.title`, `ac:nav.accountVerifications` | Mes réseaux | My networks | modifiée | R6e · onglet, `h1`, sous-entrée et lien du haut des pages d'un réseau (R6d) |
| `ve:hub.lead` | Modifiez vos comptes et leur audience, faites-les vérifier. | Edit your accounts and their audience, and get them verified. | modifiée | R6e · chapô d'action ; ce qu'affirme un badge reste dans `*.help` |
| `ve:hub.return` | Revenir à mes réseaux | Back to my networks | modifiée | R6e · pied des parcours et des pages d'un réseau |
| `ve:hub.empty.title` | Aucun réseau pour l'instant | No network yet | modifiée | R6e · état vide |
| `ve:hub.empty.text` | Ajoutez votre compte principal : c'est là que vos abonnés sont comptés. | Add your main account: that is where your followers are counted. | modifiée | R6e · état vide |
| `ac:hub.items.accountVerifications` | Vos comptes, leur audience et leurs vérifications | Your accounts, their audience and their verifications | modifiée | R6e · sous-titre de la page-menu |
| `cp:publish.sentAll.text` | … dans « Mes réseaux ». | … in “My networks”. | modifiée | R6e · le reste de la phrase inchangé |
| `ve:hub.add` | Ajouter un réseau | Add a network | nouvelle | R6e · bouton-lien secondaire et action de l'état vide → `?step=3&from=networks` |
| `ve:hub.row.account` | Compte | Account | nouvelle | R6e · libellé du rang ; `ve:line.audience` reprise pour l'autre |
| `ve:hub.edit` | Modifier | Edit | nouvelle | R6e · lien de chaque rang |
| `ve:hub.editAccount` | Modifier le compte {network} | Edit the {network} account | nouvelle | R6e · nom accessible de « Modifier » (rang Compte) |
| `ve:hub.editAudience` | Modifier l'audience {network} | Edit the {network} audience | nouvelle | R6e · nom accessible de « Modifier » (rang Audience) |
| `ve:hub.frozen` | Profil suspendu : vos réseaux ne se modifient pas. · Profil en cours de validation : vos réseaux se modifient après la décision. | Profile suspended: your networks cannot be edited. · Profile under review: you can edit your networks after the decision. | nouvelle | R6e · `Notice` info, ICU `select` sur le statut |
| `ve:hub.inReview` | En relecture | In review | nouvelle | R6e · badge du rang Compte ; infobulle `ve:hub.inReviewTip` |
| `ve:hub.inReviewTip` | Modification relue par INFLUXX. Les marques voient la version validée d'ici là. | Change being reviewed by INFLUXX. Brands see the approved version until then. | nouvelle | R6e · infobulle |
| `ve:hub.badge.{requested,started,refused,expired}` | En examen · Non envoyée · Refusée · Code expiré | Under review · Not sent · Refused · Code expired | nouvelle | R6e · infobulles `ve:state.{requested,started,refused}` datées, `ve:verif.request.expired` |
| `ve:hub.badge.{toRefresh,toReconfirm,revoked}` | À rafraîchir · À reconfirmer · Badge retiré | Refresh due · Reconfirm due · Badge removed | nouvelle | R6e · infobulles : libellé daté, avis et aide du badge (gelés) ; `ve:hub.revokedOn` |
| `ve:hub.badge.notVerified` | Non vérifié · Non vérifiée (audience) | Not verified | nouvelle | R6e · infobulle `ve:line.absent.*` ou `ve:line.needIdentifier` |
| `cp:networks.state.staleShort` | À actualiser | Update due | nouvelle | R6e · état du rang Compte ; infobulle `cp:networks.state.stale` datée |

**Retirées (orphelines) :** `ve:hub.empty.cta`, `ve:hub.level.account`. **Reprises :** `ve:appeal.badgeName.*` (badge vérifié court), `cp:summary.{complete,incomplete}`, `cp:networks.primary.label`, `ve:line.audience`, `cp:audience.state.{empty,emptyTip}` (écrites en R6c). Badges du créateur au juriste (D34, `21` §8).

## Visuels en attente dans l'aperçu (recette 7, R7a)
Aucune clé neuve : le terme déjà servi pour cet état d'un visuel (grille de l'étape 5) est repris, FR et EN inchangés.

| Clé | FR | EN | Statut | Ligne · élément · note |
|---|---|---|---|---|
| `cp:portfolio.state.pending` | En modération | Being reviewed | gardée | R7a · badge (horloge) de chaque visuel en attente sous la galerie de l'aperçu (`EC-RUH-R7a-1` : « En modération », non « En examen ») |
| `cp:portfolio.pending` | Ce visuel est en cours de modération. Il n'est pas encore visible des marques. | This visual is being reviewed. It is not visible to brands yet. | gardée | R7a · infobulle du badge |
| `cp:portfolio.item` | Visuel {position} | Visual {position} | gardée | R7a · `alt` du visuel en attente, sa place dans l'ordre du créateur |

## Aperçu de la marque avant validation (recette 7, R7b)
Aucune clé neuve : le badge de R7a, et des phrases existantes de « Mon profil de marque » en infobulle, FR et EN inchangés.

| Clé | FR | EN | Statut | Ligne · élément · note |
|---|---|---|---|---|
| `cp:portfolio.state.pending` | En modération | Being reviewed | gardée | R7b · badge (horloge) de ce qui attend la modération, dans la ligne du badge de la page de marque |
| `bp:status.pending` | Votre profil est en cours de validation par l'équipe INFLUXX. | Your profile is being reviewed by the INFLUXX team. | gardée | R7b · infobulle du badge, profil envoyé non validé |
| `bp:logo.review.set` | Votre nouveau logo est en cours de validation. Le logo actuel reste affiché. | Your new logo is being reviewed. The current logo stays displayed. | gardée | R7b · infobulle du badge, nouveau logo en attente d'un profil publié |
| `bp:logo.pendingAlt` | Aperçu du logo proposé, en cours de validation | Preview of the proposed logo, being reviewed | gardée | R7b · `alt` du logo en attente |

## Textes en attente dans l'aperçu de la marque publiée (recette 7, R7c)
Aucune clé neuve : le badge de R7a à côté de chaque texte proposé, des phrases existantes en infobulle, FR et EN inchangés.

| Clé | FR | EN | Statut | Ligne · élément · note |
|---|---|---|---|---|
| `cp:portfolio.state.pending` | En modération | Being reviewed | gardée | R7c · badge à côté du nom, du secteur, de l'accroche ou du titre « Présentation » proposés |
| `bp:review.pending` | En cours de validation : votre version n'est pas encore visible, la version précédente reste affichée. | Being reviewed: your version is not visible yet, the previous version stays displayed. | gardée | R7c · infobulle de la première marque d'un texte proposé, seule |
| `bp:status.pendingFields` | En cours de validation : {fields}. | Being reviewed: {fields}. | gardée | R7c · infobulle de la marque des retraits en attente, dans la ligne du badge |
| `bp:logo.review.clear` | Le retrait de votre logo est en cours de validation. Le logo actuel reste affiché. | The removal of your logo is being reviewed. The current logo stays displayed. | gardée | R7c · infobulle de la marque d'un retrait du logo en attente, initiales affichées |

## Maquettes non reprises
Déjà arbitrées (P, M, B, S) ; aucun de ces textes n'est écrit :
- « Profil vérifié » (E02.1-S24, E02b.1-S03, E09.2-S12) : `08` RG13 (aucun badge global) ; le badge est le libellé daté `ve:verif.badge.*` (icône seule sur la carte photo, nom accessible daté). *Annulé par D102 (fondateur, 2026-12-11, RUH-09b) :* clés neuves non gelées `cs:profile.verified` (« Profil vérifié » / « Verified profile », nom de l'icône suivi du badge daté) et `cs:profile.onInfluxxSince` (« Sur INFLUXX depuis {month} » / « On INFLUXX since {month} », mois servi, UTC) ; libellé au juriste (D34) avant `production`.
- « Nouveau profil » (E02.1-S19) : « Profil récent » (RG45.2) ; « Disponible sous 2 semaines » : valeurs en vigueur `cp:offer.availability.*` (RU-30).
- « Part : 10 % et plus ; 30 % et plus » (E02.1-S41) : faux (M §1), `cp:preview.share.{ge_80,50_80,lt_50}` ; « 1–10 k », « 200–499 », « Tous les jours » : tranches de `reference.*` (M §2).
- « Sur INFLUXX depuis {mois} » (E02b.1-S17) : date d'inscription exclue (E02b-Q5). « Audience vérifiée {réseau} » sans date (S13) : libellé daté.
- E02b.1-S29 (« majoritairement féminine (plus de 50 %) », « chiffres d'audience vérifiés par INFLUXX sur {réseau} ») : M §6 (ni « plus de 50 % », ni genre en barre) et RG4 (vérification non datée) ; source et date : `cp:preview.figuresAt`. E02b.1-S18 « Chiffres constatés par INFLUXX le {date}, sur le tableau de bord du réseau » : date dans une raison (M §6 Q12), remplacée par `preview.figuresAt`.
- E15.1-S17 « (ouvre {réseau} hors INFLUXX) » : le pseudo n'est pas un lien (E15-Q4, S §5). E09.1-S15 « Proposée par INFLUXX » : hors lot (E09-Q3).
- E09.3-S08, fusion des trois clés en une phrase : `sent.title`, `.text`, `.note` restent trois clés, `.note` entière (S-1) ; « Visuel du portfolio de Profil {alias} » (E09.2-S09) : vignette `alt=""`.

## Micro-écarts (sans invariant)
- **EC-RUH-01-1** : étiquette « Profil récent » sans point final (`card.recentProfile`) ; `vigilance.recent_profile` (« Profil récent. ») reste la phrase de la ligne de vigilance.
- **EC-RUH-01-2** : cellule non servie du tableau : « — » visible, « Non disponible » pour les lecteurs d'écran.
- **EC-RUH-01-3** : « + Ajouter une note privée » : le « + » est une icône décorative.
- **EC-RUH-01-4** : « Code expiré » propose `ve:ownership.code.renewExpired` (« Générer un nouveau code », en vigueur) au lieu de « Obtenir un nouveau code » (prose de B §7).
- **EC-RUH-01-5** : `selectionBar.see` EN « See » (« View » est pris par `list.view.label`).
- **EC-RUH-01-6** : l'unité « publications par semaine » (E02b.1-S15) n'est pas écrite : la valeur `reference.publication_frequency.*` la porte déjà.
- **EC-RUH-01-7** : `status.backToDraft` écrit pour P G5 (sans texte de maquette) ; relue à F1.

## Pour la suite
- 02 : écrit `fixtures/frozen-keys-ruh.json` (A, 17 clés) et ajoute les espaces `creator-search` et `creator-profile` à `frozen-keys.test.ts` ; chaque ligne ajoute ses clés B gelées.
- 09 : vérifie que le corps partagé atteint `cs:profile.*` depuis le front créateur (sinon espace commun, textes inchangés). 12 : `ownership.code.pasted` et `audience.deposit.submit` restent pour « Mes vérifications » (E14), pas pour la page du réseau.
- F1 relit l'anglais (F0 Q2, RU-14) : pas d'arrêt à valider après ce commit.
