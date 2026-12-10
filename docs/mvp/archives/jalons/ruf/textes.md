# RUF-01 — Textes des profils créateur et marque, en français et en anglais
> 2026-12-05 · commit `docs(mvp): RUF texts in French and English` · fiche `../ruf-fiche.md` · modèles P, A, B, S (clés gelées) lus · consommateurs : 02 à 09, U, F1 (relecture EN, RU-14)

**Mode d'emploi.** Chaque écran porte ses clés, FR et EN, dans son commit ; ce document n'écrit aucune locale. Lire le commun de son espace et la seule section de son écran (`Grep "^## E03.4"`). Clé : `fichier:chemin` ; `creator` = `creator-profile.json`, `brand` = `brand-profile.json`, les autres du nom du fichier (`apps/web/src/locales/{fr,en}/`). Une clé figure une fois, sous le premier écran qui la montre. Les noms de clés neuves peuvent être ajustés au commit, pas les textes.
- **Statuts.** « gardée » : clé et valeur de l'existant ; « nouvelle » : à créer ; « modifiée » : clé existante, valeur nouvelle ; « gelée RU-30 » : valeur de l'ouverture (`2533fdde`), sans changement (16 clés, `modele-secu.md` §1, base de RUF-T1) ; « retirée » : supprimée dans le commit nommé, avec son dernier appelant (la garder s'il en reste un). Une clé absente d'ici reste inchangée.
- **Typographie.** Celle des fichiers existants. EN : orthographe britannique, guillemets “ ” dans les textes neufs, « INFLUXX account manager » pour « commercial INFLUXX ».
- **Bornes tenues.** Aucun montant, taux, net, tarif ni « € » (D48, D78) ; aucun délai de traitement chiffré (D94) ; aucune mémoire après rechargement promise (P E10-Q6) ; jamais un nom de fichier.

## Maquettes non reprises
Déjà arbitrées (P, B, S, `06b` §8) : « sous 1 jour ouvré » ; « jamais votre nom » ; phrases de manques propres à la maquette ; « Public : visible des créateurs… » et « Visible des agents INFLUXX seulement » (clés `layer.*` gelées) ; zone « vous et l'équipe INFLUXX » côté marque ; phrase D46 de la maquette ; SVG, nom du fichier du logo ; « Secteurs réglementés » ; « Choisir… » et « Ajouter » de C23 ; « Trois au plus » et « 1 500 caractères » ; phrase du badge « Un agent INFLUXX vérifie l'existence de la société » ; « En cours de validation ».

**Textes de maquette contraires à une règle, non arbitrés : à signaler à P, non écrits** (choix le plus sûr, relus à F1) :
| ID | Maquette | Règle | Écrit |
|---|---|---|---|
| EC-RUF-01-1 | « Vous reprendrez à cette étape » | RU-32 : reprise à la première étape incomplète | « Vous pourrez reprendre… » |
| EC-RUF-01-2 | Bio : « sans coordonnées » seul | `07` RG27 : ni pseudo ni lien | les trois interdits |
| EC-RUF-01-3 | « Les marques n'en voient que des tranches » | `07`, couche révélée : exacts après la mise en relation | « Avant toute mise en relation, … » |
| EC-RUF-01-4 | « personne d'autre que vous ne le voit avant la publication » | `06` RG7 : INFLUXX relit avant de publier | « aucun créateur ne le voit avant la publication » |
| EC-RUF-01-5 | « jamais le site web ni l'interlocuteur » | `06` RG35 : la fonction est publique | « … ni les coordonnées de l'interlocuteur » |
| EC-RUF-01-6 | « contreparties en produits » | `06` bloc 2 : contrepartie non monétaire | « non monétaires (produits, services, invitations) » |

## EC-L2C-15-1 : verdict par clé (sens de RG9 et RG10 gardé, relus à F1)
| Clé (`brand:`) | Verdict FR et EN |
|---|---|
| `status.revisionRefused` | gardée |
| `review.regime` | gardée ; variante `review.regimeWebsite` pour le site |
| `review.pending` | gardée ; variante `review.pendingWebsite` |
| `logo.review.regime`, `.set`, `.clear` | gardées |
| `fieldErrors.emptied` | gardée |
| `statusText.published` | modifiée : « avant d'être visibles » devient « avant d'être pris en compte » (site interne) |
| `statusText.suspended` | gardée |

E10-Q12 : la phrase sous la zone est `contactBlock.notice` ; la fonction porte `layer.public`. E03-Q17, E10-Q21 : `state.pending_review` partout. AP4 : `state.rejected` « À corriger » / « To correct », créateur et marque.

## À constater par les écrans (aucun texte ne le règle)
- **09, E10.4** : l'aperçu ne sert rien avant la publication (`brand: null`, `06` RG73) : « Voir la page complète » mène alors à l'état vide.
- **09, E10.5** : « Chercher des créateurs » mène à une recherche fermée tant que le profil n'est pas publié (`06` RG8, `search.blockedUntilPublished`) : à montrer à F1.
- **04, 05** : le pseudo qui distingue deux comptes d'un réseau est composé par l'écran, sans clé.

## Compte par écran et par statut
| Écran | gardée | nouvelle | modifiée | gelée RU-30 | retirée |
|---|---|---|---|---|---|
| Créateur, commun aux assistants | 23 | 22 | 3 | 3 | 0 |
| E03.1 Vous présenter | 29 | 3 | 5 | 0 | 1 |
| E03.2 Votre ligne éditoriale | 21 | 2 | 0 | 0 | 0 |
| E03.3 Vos réseaux et vos chiffres | 77 | 12 | 3 | 0 | 0 |
| E03.4 Votre audience | 21 | 11 | 2 | 0 | 0 |
| E03.5 Votre offre et votre travail | 147 | 24 | 0 | 5 | 2 |
| E03.6 Vérifier et publier | 22 | 16 | 2 | 3 | 2 |
| E03.7 Mon profil | 27 | 14 | 3 | 0 | 5 |
| E03.8 Modifier une étape | 1 | 1 | 0 | 0 | 0 |
| Marque, commun aux assistants | 30 | 30 | 0 | 3 | 0 |
| E10.1 Votre marque | 48 | 12 | 5 | 0 | 3 |
| E10.2 Ce que vous cherchez | 42 | 9 | 3 | 0 | 0 |
| E10.3 Votre interlocuteur | 15 | 3 | 2 | 1 | 0 |
| E10.4 Vérifier et envoyer | 14 | 22 | 3 | 1 | 8 |
| E10.5 Profil envoyé | 0 | 9 | 0 | 0 | 0 |
| E10.6 Mon profil de marque | 8 | 9 | 2 | 0 | 0 |
| E10.7 Modifier une étape | 0 | 1 | 1 | 0 | 0 |
| Aperçu de marque | 17 | 4 | 1 | 0 | 0 |
| **Total** | 542 | 204 | 35 | 16 | 21 |

## Créateur, commun aux assistants (02 ; E03.1 à E03.8)
Cadre C41, enregistrement, états. `{minutes}` : 12, puis la somme des étapes restantes (3, 1, 3, 2, 3).
| Clé | FR | EN | Statut | Note |
|---|---|---|---|---|
| `creator:page.title` | `Mon profil` | `My profile` | gardée | `h1` d'E03.7, retour d'E03.8 |
| `creator:page.loading` | `Chargement de votre profil…` | `Loading your profile…` | gardée |  |
| `creator:page.unavailable` | `Nous ne parvenons pas à afficher votre profil pour le moment. Réessayez dans quelques minutes.` | `We can't display your profile right now. Please try again in a few minutes.` | gardée |  |
| `creator:page.retry` | `Réessayer` | `Try again` | gardée | aussi « Réessayer » de C25 |
| `creator:page.noStorefront` | `Votre profil n'est pas encore ouvert à la saisie. Revenez plus tard : rien ne vous est demandé pour l'instant.` | `Your profile isn't open for editing yet. Please come back later: nothing is asked of you for now.` | gardée | sans alias : seule notice |
| `account:offline` | `Vous êtes hors ligne. Reconnectez-vous à Internet pour enregistrer vos modifications.` | `You are offline. Reconnect to the Internet to save your changes.` | gardée |  |
| `account:hub.backPrefix` | `Retour à` | `Back to` | gardée | retour « ‹ Compte » sous 1 024 px (B §1) |
| `account:hub.back` | `Mon compte` | `My account` | gardée |  |
| `creator:wizard.title` | `Création de votre profil` | `Creating your profile` | nouvelle |  |
| `creator:wizard.editTitle` | `Modifier votre profil` | `Edit your profile` | nouvelle | E03.8 (07) |
| `creator:wizard.progress` | `Étape {step, number} sur {total, number}` | `Step {step, number} of {total, number}` | nouvelle |  |
| `creator:wizard.stepsLabel` | `Étapes` | `Steps` | nouvelle |  |
| `creator:wizard.segment` | `Étape {step, number} : {title}, {state, select, current {en cours} done {faite} gap {à compléter} other {à venir}}` | `Step {step, number}: {title}, {state, select, current {current} done {done} gap {to complete} other {to come}}` | nouvelle | états de B §1 : `current`, `done`, `gap`, `todo` (= `other`) |
| `creator:wizard.totalTime` | `Environ {minutes, number} min au total` | `About {minutes, number} min in all` | nouvelle |  |
| `creator:wizard.timeLeft` | `Environ {minutes, number} min restantes` | `About {minutes, number} min left` | nouvelle |  |
| `creator:wizard.toComplete` | `{count, plural, one {# étape à compléter} other {# étapes à compléter}}` | `{count, plural, one {# step to complete} other {# steps to complete}}` | nouvelle | F0 Q6 ; absent à 0 |
| `creator:wizard.leave` | `Enregistrer et reprendre plus tard` | `Save and finish later` | nouvelle |  |
| `creator:wizard.leaveNotice` | `C'est enregistré. Vous pourrez reprendre depuis votre accueil ou depuis « Mon profil ».` | `It is saved. You can pick it up again from your home page or from “My profile”.` | nouvelle | maquette « à cette étape » non reprise (EC-RUF-01-1) ; jamais montré sur un échec d'enregistrement |
| `creator:wizard.leaveAnnounce` | `Votre profil est enregistré. Vous pourrez le reprendre plus tard.` | `Your profile is saved. You can pick it up later.` | nouvelle | EC-RUF-01-1 |
| `creator:wizard.previous` | `Précédent` | `Previous` | nouvelle |  |
| `creator:wizard.next` | `Continuer` | `Continue` | nouvelle |  |
| `creator:wizard.toReview` | `Vérifier mes réponses` | `Check my answers` | nouvelle | pied de l'étape 5 |
| `creator:wizard.backToReview` | `Revenir à la vérification` | `Back to the review` | nouvelle | correction (07) |
| `creator:wizard.backToProfile` | `Revenir à mon profil` | `Back to my profile` | nouvelle | E03.8 (07) |
| `creator:wizard.announceStep` | `Étape {step, number} sur {total, number} : {title}.` | `Step {step, number} of {total, number}: {title}.` | nouvelle |  |
| `creator:wizard.announceGaps` | `Il reste {count, plural, one {# information indispensable} other {# informations indispensables}} à cette étape : vous pourrez y revenir.` | `{count, plural, one {# essential detail is} other {# essential details are}} still missing on this step: you can come back to it.` | nouvelle | compte les seuls codes de `missingRequired` (P E03-Q7) |
| `creator:wizard.fold` | `Facultatif ({count, number})` | `Optional ({count, number})` | modifiée : AP6, F1 | C26, toutes les étapes |
| `creator:save.saving` | `Enregistrement…` | `Saving…` | gardée |  |
| `creator:save.idle` | `Enregistré automatiquement` | `Saved automatically` | modifiée | pied (C25) |
| `creator:save.saved` | `Enregistré à {time}` | `Saved at {time}` | modifiée |  |
| `creator:save.retry` | `Non enregistré — nouvelle tentative dans 5 s` | `Not saved — trying again in 5 s` | modifiée | annoncé par C25 |
| `creator:save.done` | `Enregistré` | `Saved` | nouvelle | statut court sous 768 px (E03.1-S07) |
| `creator:save.recovered` | `Modifications enregistrées.` | `Changes saved.` | nouvelle | annonce : réussite après un échec |
| `creator:field.required` | `obligatoire` | `required` | gardée |  |
| `creator:field.choose` | `Choisir…` | `Choose…` | gardée |  |
| `creator:field.limit` | `{max, plural, one {# choix au maximum} other {# choix au maximum}}` | `Up to {max}` | gardée |  |
| `creator:field.count` | `{count} sur {max}` | `{count} of {max}` | gardée |  |
| `creator:field.limitReached` | `Maximum atteint : décochez un choix pour en prendre un autre.` | `Limit reached: untick a choice to pick another.` | gardée |  |
| `creator:field.characters` | `{count, number} / {max, number} caractères` | `{count, number} / {max, number} characters` | gardée |  |
| `creator:field.remove` | `Retirer {label}` | `Remove {label}` | gardée |  |
| `creator:field.selected` | `Choix retenus` | `Your choices` | gardée |  |
| `creator:field.yes` | `Oui` | `Yes` | gardée |  |
| `creator:field.no` | `Non` | `No` | gardée |  |
| `creator:field.removed` | `Retiré : {label}.` | `Removed: {label}.` | nouvelle | annonce de C23 |
| `creator:layer.public` | `Visible de toutes les marques inscrites.` | `Visible to every registered brand.` | gelée RU-30 | étiquette d'étape 1, 2, 5 (C14 `wrap`) |
| `creator:layer.revealed` | `Visible uniquement après l'ouverture d'une mise en relation.` | `Visible only after an introduction is opened.` | gelée RU-30 | étapes 3 et 4 |
| `creator:layer.internal` | `Visible uniquement par vous et l'équipe INFLUXX.` | `Visible only to you and the INFLUXX team.` | gelée RU-30 | titre de C24, point gardé (S §1) ; légende de « (privé) » |
| `creator:state.draft` | `En cours de saisie` | `In progress` | gardée |  |
| `creator:state.pending_review` | `En attente de validation` | `Awaiting review` | gardée | « En attente de validation » partout (P E03-Q17) |
| `creator:state.published` | `Publié` | `Published` | gardée |  |
| `creator:state.suspended` | `Suspendu` | `Suspended` | gardée |  |

## E03.1 Vous présenter (02)
| Clé | FR | EN | Statut | Note |
|---|---|---|---|---|
| `creator:wizard.steps.1.title` | `Vous présenter` | `About you` | nouvelle |  |
| `creator:wizard.steps.1.intro` | `Ce que les marques lisent en premier. Environ 3 min.` | `What brands read first. About 3 min.` | nouvelle |  |
| `creator:alias.explain` | `Les marques vous voient sous le nom {alias} : jamais votre pseudo avant une mise en relation.` | `Brands see you as {alias}: never your handle before an introduction.` | modifiée | S §1 ; `{alias}` = `alias.name`, en gras par le composant |
| `creator:alias.name` | `Profil {alias}` | `Profile {alias}` | gardée |  |
| `creator:alias.reveal` | `Votre pseudo, vos liens et vos chiffres exacts ne leur sont communiqués qu'à ce moment-là, et à elles seules.` | `Your handle, your links and your exact figures are only shared with them at that point, and with them alone.` | gardée | sous la phrase d'alias (sens gardé, S §1) |
| `creator:alias.forLife` | `L'alias est attribué à vie : ni vous, ni INFLUXX ne pouvez le changer.` | `Your alias is assigned for life: neither you nor INFLUXX can change it.` | gardée | sous la phrase d'alias ; assertion e2e existante |
| `creator:alias.none` | `Votre alias vous sera attribué avec l'ouverture de votre profil.` | `Your alias will be assigned when your profile opens.` | gardée |  |
| `creator:fields.headline.label` | `Titre court` | `Short title` | gardée |  |
| `creator:fields.headline.help` | `Votre activité en une ligne, de 20 à 120 caractères. Sans pseudo, sans lien, sans nom de marque.` | `Your activity in one line, 20 to 120 characters. No handle, no link, no brand name.` | modifiée |  |
| `creator:fields.bio.label` | `Bio` | `Bio` | gardée |  |
| `creator:fields.bio.help` | `De 150 à 800 caractères, sans pseudo, sans lien, sans coordonnées.` | `150 to 800 characters, with no handle, link or contact details.` | modifiée | EC-RUF-01-2 |
| `creator:errors.identifierInText` | `Votre texte contient ce qui ressemble à un pseudo, un lien ou un identifiant. Retirez-le : il sera partagé une fois la mise en relation ouverte.` | `Your text contains what looks like a handle, a link or an identifier. Please remove it: it will be shared once the introduction is opened.` | gardée | avertissement non bloquant (RG27) |
| `creator:fields.collaborationExperience.label` | `Expérience de collaborations avec des marques` | `Experience of brand collaborations` | gardée | gardée pour l'aperçu E15 |
| `creator:fields.collaborationExperience.shortLabel` | `Collaborations avec des marques` | `Brand collaborations` | nouvelle | légende de l'étape et libellé du récapitulatif |
| `creator:fields.collaborationExperience.help` | `Une tranche suffit : ne citez aucune marque.` | `A range is enough: don't name any brand.` | gardée |  |
| `creator:fields.legalFirstName.label` | `Prénom légal` | `Legal first name` | gardée |  |
| `creator:fields.legalLastName.label` | `Nom légal` | `Legal last name` | gardée |  |
| `creator:fields.contactPhone.label` | `Téléphone` | `Phone` | gardée |  |
| `creator:fields.contactPhone.help` | `Format international.` | `International format.` | modifiée |  |
| `creator:fields.contactEmail.label` | `E-mail de contact` | `Contact e-mail` | gardée |  |
| `creator:fields.contactEmail.help` | `Sinon, votre adresse de connexion est utilisée.` | `Otherwise, your sign-in address is used.` | modifiée |  |
| `creator:fields.city.label` | `Ville de résidence` | `City of residence` | gardée |  |
| `creator:fields.city.help` | `Elle n'est jamais communiquée aux marques.` | `It is never shared with brands.` | retirée | 02 ; la zone interne le dit (S §1) |

Gardées sans changement, valeurs aux locales : `creator:experience.*` (4) ; `creator:issues.*` (11, messages de champ, toutes étapes).

## E03.2 Votre ligne éditoriale (03)
C23 livré, sans bouton « Ajouter » (`06b` §8) : première option actuelle.
| Clé | FR | EN | Statut | Note |
|---|---|---|---|---|
| `creator:wizard.steps.2.title` | `Votre ligne éditoriale` | `Your editorial line` | nouvelle |  |
| `creator:wizard.steps.2.intro` | `Ce dont vous parlez, et dans quelle langue. Environ 1 min.` | `What you talk about, and in which language. About 1 min.` | nouvelle |  |
| `creator:fields.primaryTopic.label` | `Thématique principale` | `Main topic` | gardée |  |
| `creator:fields.publicationLanguages.label` | `Langues de publication` | `Publication languages` | gardée |  |
| `creator:field.addLanguage` | `Ajouter une langue…` | `Add a language…` | gardée |  |
| `creator:fields.secondaryTopics.label` | `Thématiques secondaires` | `Secondary topics` | gardée |  |
| `creator:field.addTopic` | `Ajouter une thématique…` | `Add a topic…` | gardée |  |
| `creator:fields.tones.label` | `Ton éditorial` | `Editorial tone` | gardée |  |
| `creator:fields.residenceCountry.label` | `Pays de résidence` | `Country of residence` | gardée |  |
| `creator:fields.residenceCountry.help` | `Repris de votre compte.` | `Taken from your account.` | gardée |  |
| `creator:fields.residenceCountry.change` | `Modifier dans Mon compte` | `Change it in My account` | gardée |  |
| `creator:fields.accountLanguage.label` | `Langue de votre espace` | `Language of your space` | gardée |  |
| `creator:fields.travelScope.label` | `Déplacements possibles` | `Travel possible` | gardée |  |

Gardées sans changement, valeurs aux locales : `creator:reference.tone.*` (7, « Expert et technique » gardé (maquette « Expert »)) ; `creator:travel.*` (3).

## E03.3 Vos réseaux et vos chiffres (04)
| Clé | FR | EN | Statut | Note |
|---|---|---|---|---|
| `creator:wizard.steps.3.title` | `Vos réseaux et vos chiffres` | `Your networks and figures` | nouvelle |  |
| `creator:wizard.steps.3.intro` | `Les comptes sur lesquels vous publiez, et trois chiffres par compte. Environ 3 min.` | `The accounts you post on, and three figures per account. About 3 min.` | nouvelle |  |
| `creator:networks.intro` | `Les marques voient le réseau et des tranches. Pseudo, lien et chiffres exacts : seulement après une mise en relation.` | `Brands see the network and bands. Handle, link and exact figures: only after an introduction.` | modifiée | S §1, sens gardé |
| `creator:priorityMetrics.explain` | `Les marques lisent d'abord la tranche de ces trois chiffres ; le chiffre exact vient après une mise en relation.` | `Brands first read the band of these three figures; the exact figure comes after an introduction.` | modifiée | S §1, sens gardé |
| `creator:networks.metrics.title` | `Vos trois chiffres clés` | `Your three key figures` | gardée |  |
| `creator:networks.primary.help` | `Compte principal : le premier que lisent les marques. Touchez l'étoile d'un autre réseau pour le changer.` | `Main account: the first one brands read. Select the star of another network to change it.` | modifiée | légende de l'étoile |
| `creator:networks.primary.label` | `Compte principal` | `Main account` | gardée |  |
| `creator:networks.primary.current` | `Compte principal : {network}` | `Main account: {network}` | nouvelle | nom et infobulle de l'étoile pleine ; `{network}` suivi du pseudo si le réseau est en double |
| `creator:networks.primary.make` | `Faire de {network} le compte principal` | `Make {network} the main account` | nouvelle |  |
| `creator:networks.primary.already` | `{network} est déjà votre compte principal.` | `{network} is already your main account.` | nouvelle |  |
| `creator:networks.primary.moved` | `{to} est maintenant votre compte principal ; {from} ne l'est plus.` | `{to} is now your main account; {from} no longer is.` | gardée |  |
| `creator:summary.complete` | `Complet` | `Complete` | gardée | état de ligne « Complet » |
| `creator:networks.state.wrongLink` | `Lien à corriger` | `Link to correct` | nouvelle |  |
| `creator:networks.state.stale` | `Chiffres du {date}` | `Figures from {date}` | nouvelle | périmés, ligne fermée ; `figures.stale` dans le corps |
| `creator:networks.state.completed` | `{network} est complet. Bravo !` | `{network} is complete. Well done!` | nouvelle | annonce ; jamais au chargement |
| `creator:networks.fields.handle.label` | `Pseudo sur le réseau` | `Handle on the network` | gardée |  |
| `creator:networks.fields.handle.help` | `Votre identifiant public sur ce réseau.` | `Your public identifier on this network.` | gardée |  |
| `creator:networks.fields.profileUrl.label` | `Lien de votre profil` | `Link to your profile` | gardée |  |
| `creator:networks.fields.profileUrl.help` | `Il commence par https:// et mène au réseau choisi.` | `It starts with https:// and leads to the chosen network.` | gardée |  |
| `creator:networks.fields.followers.label` | `Abonnés` | `Followers` | gardée |  |
| `creator:networks.fields.followers.help` | `Le nombre d'abonnés de ce compte aujourd'hui.` | `How many followers this account has today.` | gardée |  |
| `creator:networks.fields.posts.label` | `Publications des 30 derniers jours` | `Posts in the last 30 days` | gardée | nom accessible |
| `creator:networks.fields.posts.short` | `Publications (30 j)` | `Posts (30 days)` | nouvelle | libellé visible |
| `creator:posts30d.hint` | `Comptez vos publications des 30 derniers jours : publications, Reels, vidéos, Shorts. Ne comptez ni les stories ni les directs.` | `Count your posts from the last 30 days: posts, Reels, videos, Shorts. Do not count stories or live streams.` | gardée |  |
| `creator:networks.fields.comments.label` | `Commentaires moyens par publication` | `Average comments per post` | gardée | nom accessible |
| `creator:networks.fields.comments.short` | `Commentaires moyens` | `Average comments` | nouvelle | libellé visible |
| `creator:comments.hint` | `Faites la moyenne des commentaires sur vos 12 dernières publications, sans compter les jeux-concours.` | `Average the comments on your last 12 posts, leaving out giveaways.` | gardée |  |
| `creator:networks.fields.reach.label` | `Portée moyenne par publication` | `Average reach per post` | gardée |  |
| `creator:networks.fields.reach.help` | `Le nombre moyen de personnes touchées par publication.` | `The average number of people reached by a post.` | gardée |  |
| `creator:networks.fields.engagement.label` | `Taux d'engagement (%)` | `Engagement rate (%)` | gardée | nom accessible |
| `creator:networks.fields.engagement.short` | `Taux d'engagement` | `Engagement rate` | nouvelle | libellé visible, « % » après le champ |
| `creator:networks.fields.engagement.help` | `Entre 0 et 100, jusqu'à deux décimales.` | `Between 0 and 100, up to two decimals.` | gardée |  |
| `creator:engagement.unverified` | `Votre taux d'engagement n'est pas affiché aux marques tant qu'il n'a pas été constaté par INFLUXX.` | `Your engagement rate is not shown to brands until INFLUXX has verified it.` | gardée |  |
| `creator:networks.fields.pseudonym.label` | `Pseudonyme` | `Pseudonym` | gardée |  |
| `creator:networks.fields.pseudonym.help` | `Votre nom de scène, s'il diffère de votre pseudo.` | `Your stage name, if it differs from your handle.` | gardée |  |
| `creator:networks.bands.seen` | `Les marques voient : {band}` | `Brands see: {band}` | gardée | compte principal seul (P E03-Q5) |
| `creator:networks.bands.notYet` | `Les marques ne voient encore aucune tranche : renseignez ce chiffre.` | `Brands don't see a band yet: fill in this figure.` | gardée |  |
| `creator:networks.add.label` | `Ajouter un réseau` | `Add a network` | gardée |  |
| `creator:networks.add.placeholder` | `Choisir un réseau…` | `Choose a network…` | gardée |  |
| `creator:networks.add.help` | `Une ligne par compte : deux comptes sur le même réseau sont possibles, jamais deux fois le même pseudo.` | `One line per account: two accounts on the same network are fine, never the same handle twice.` | gardée |  |
| `creator:networks.loading` | `Chargement de vos réseaux…` | `Loading your networks…` | gardée |  |
| `creator:networks.unavailable` | `Nous ne parvenons pas à afficher vos réseaux pour le moment. Réessayez dans quelques minutes.` | `We cannot show your networks right now. Please try again in a few minutes.` | gardée |  |
| `creator:networks.empty` | `Aucun réseau pour l'instant. Ajoutez d'abord votre réseau principal : c'est là que vos abonnés sont comptés.` | `No network yet. Start with your main network: that is where your followers are counted.` | gardée |  |
| `creator:networks.failed` | `Cette action n'a pas abouti. Réessayez dans un instant.` | `This action did not go through. Please try again in a moment.` | gardée |  |
| `creator:networks.remove` | `Retirer` | `Remove` | gardée |  |
| `creator:networks.removeNamed` | `Retirer le réseau {network}` | `Remove the {network} network` | gardée |  |
| `creator:networks.removeConfirm` | `Retirer {network} et son audience ?` | `Remove {network} and its audience?` | gardée |  |
| `creator:networks.removeKeep` | `Garder` | `Keep` | gardée |  |
| `creator:networks.removeKeepNamed` | `Garder le réseau {network}` | `Keep the {network} network` | gardée |  |
| `creator:networks.removeNow` | `Retirer {network} maintenant` | `Remove {network} now` | gardée |  |
| `creator:networks.removed` | `Réseau {network} retiré.` | `{network} network removed.` | nouvelle | annonce |
| `verification:line.title` | `Vérification de ce compte` | `Verification of this account` | gardée | ligne d'état, en lecture (B §4) |
| `verification:line.loading` | `Lecture de l'état de la vérification…` | `Reading the state of the verification…` | gardée |  |
| `verification:line.unavailable` | `L'état de la vérification n'a pas pu être lu. Rien n'est perdu.` | `The state of the verification could not be read. Nothing is lost.` | gardée |  |
| `verification:line.retry` | `Réessayer` | `Try again` | gardée |  |
| `verification:line.account` | `Propriété du compte` | `Account ownership` | gardée |  |
| `verification:line.audience` | `Audience` | `Audience` | gardée |  |
| `verification:line.needIdentifier` | `Renseignez d'abord le pseudo et le lien de ce compte : sans eux, l'agent ne sait pas où chercher le code.` | `First fill in the handle and the link of this account: without them, the agent does not know where to look for the code.` | gardée |  |
| `verification:line.cta.fillIdentifier` | `Renseigner le pseudo et le lien` | `Fill in the handle and the link` | gardée |  |
| `verification:line.cta.on` | `pour {network}` | `for {network}` | gardée |  |
| `verification:verif.request.expired` | `Votre code a expiré. Vous pouvez en générer un nouveau.` | `Your code has expired. You can generate a new one.` | gardée |  |
| `verification:hub.revokedOn` | `Badge retiré le {date}` | `Badge removed on {date}` | gardée |  |
| `account:nav.accountVerifications` | `Mes vérifications` | `My verifications` | gardée | lien « Mes vérifications » |

Gardées sans changement, valeurs aux locales : `creator:reference.audience_band.*` (5) ; `creator:reference.publication_frequency.*` (5) ; `creator:reference.comment_band.*` (5) ; `creator:figures.*` (8, confirmation, source, date, péremption) ; `verification:line.absent.*` (3) ; `verification:state.*` (3, demande en cours, non envoyée, refusée).

## E03.4 Votre audience (05)
Chaque groupe garde sa légende visible nommant l'audience ; libellé court visible, nom accessible = clé complète (P E03-Q11).
| Clé | FR | EN | Statut | Note |
|---|---|---|---|---|
| `creator:wizard.steps.4.title` | `Votre audience` | `Your audience` | nouvelle |  |
| `creator:wizard.steps.4.intro` | `Qui vous suit, réseau par réseau. Avant toute mise en relation, les marques n'en voient que des tranches. Environ 2 min.` | `Who follows you, network by network. Before any introduction, brands only see bands of it. About 2 min.` | nouvelle | EC-RUF-01-3 |
| `creator:audience.intro` | `Ces pourcentages décrivent votre audience, pas vous. Vos pourcentages exacts ne sont communiqués aux marques qu'une fois la mise en relation ouverte. Ce qui manque pour atteindre 100 % s'affiche comme « autres » : INFLUXX ne complète jamais à votre place.` | `These percentages describe your audience, not you. Your exact percentages are only shared with brands once an introduction is opened. What is missing to reach 100 % shows as “others”: INFLUXX never fills it in for you.` | modifiée | la consigne dit déjà les tranches |
| `creator:audience.network` | `Réseau` | `Network` | nouvelle | choix C22 |
| `creator:audience.countries.legend` | `Pays de votre audience` | `Countries of your audience` | gardée |  |
| `creator:audience.countries.main` | `Pays principal de votre audience` | `Main country of your audience` | gardée | nom accessible |
| `creator:audience.countries.mainShort` | `Pays principal` | `Main country` | nouvelle | visible ; aussi au récapitulatif |
| `creator:audience.countries.mainShare` | `Part de votre audience dans ce pays (%)` | `Share of your audience in this country (%)` | gardée | nom accessible |
| `creator:audience.countries.mainShareShort` | `Part dans ce pays` | `Share in this country` | nouvelle | visible |
| `creator:audience.countries.other` | `Autre pays {index} de votre audience` | `Other country {index} of your audience` | gardée |  |
| `creator:audience.countries.otherShare` | `Part de votre audience dans l'autre pays {index} (%, 10 au minimum)` | `Share of your audience in other country {index} (%, 10 at least)` | gardée |  |
| `creator:audience.countries.add` | `Ajouter un pays` | `Add a country` | gardée |  |
| `creator:audience.countries.full` | `Quatre autres pays au plus.` | `Four other countries at most.` | gardée |  |
| `creator:audience.countries.removeOther` | `Retirer l'autre pays {index}` | `Remove other country {index}` | gardée |  |
| `creator:audience.total` | `Total saisi : {sum, number} %` | `Total entered: {sum, number} %` | nouvelle |  |
| `creator:audience.remainder` | `Autres : {share, number} %` | `Others: {share, number} %` | gardée |  |
| `creator:audience.ages.legend` | `Âges de votre audience` | `Ages of your audience` | gardée |  |
| `creator:audience.ages.short.18_24` | `18 à 24 ans` | `18 to 24` | nouvelle |  |
| `creator:audience.ages.short.25_34` | `25 à 34 ans` | `25 to 34` | nouvelle |  |
| `creator:audience.ages.short.35_44` | `35 à 44 ans` | `35 to 44` | nouvelle |  |
| `creator:audience.ages.short.45_plus` | `45 ans et plus` | `45 and over` | nouvelle |  |
| `creator:audience.genders.legend` | `Femmes, hommes et autres dans votre audience` | `Women, men and others in your audience` | gardée |  |
| `creator:preview.gender.female` | `Femmes` | `Women` | gardée | libellé visible |
| `creator:preview.gender.male` | `Hommes` | `Men` | gardée |  |
| `creator:preview.gender.other` | `Autres ou non déclaré` | `Other or not declared` | gardée |  |
| `creator:audience.noLines` | `Ajoutez d'abord un réseau à l'étape 3 : l'audience se renseigne réseau par réseau.` | `First add a network at step 3: the audience is filled in network by network.` | modifiée |  |
| `creator:audience.noLinesLink` | `Aller à l'étape 3` | `Go to step 3` | nouvelle |  |

Gardées sans changement, valeurs aux locales : `creator:audience.ages.band.*` (4, noms accessibles) ; `creator:audience.genders.share.*` (3, noms accessibles).

## E03.5 Votre offre et votre travail (06)
Aucun montant (D48, D78). Formats : `brand:reference.format.*` actuels (E03-Q8).
| Clé | FR | EN | Statut | Note |
|---|---|---|---|---|
| `creator:wizard.steps.5.title` | `Votre offre et votre travail` | `Your offer and your work` | nouvelle |  |
| `creator:wizard.steps.5.intro` | `Ce que vous proposez, quand, et trois exemples de vos contenus. Environ 3 min.` | `What you offer, when, and three examples of your content. About 3 min.` | nouvelle |  |
| `creator:fields.formats.label` | `Formats proposés` | `Formats offered` | gardée |  |
| `creator:fields.formats.help` | `Cochez les formats que vous proposez, réseau par réseau.` | `Tick the formats you offer, network by network.` | gardée |  |
| `creator:offer.ugcGroup` | `UGC (contenu livré à la marque)` | `UGC (content delivered to the brand)` | gardée |  |
| `creator:offer.otherNetworks` | `Autres réseaux ({count, plural, =0 {aucun format coché} one {# format coché} other {# formats cochés}})` | `Other networks ({count, plural, =0 {no format ticked} one {# format ticked} other {# formats ticked}})` | gardée |  |
| `creator:offer.noList` | `Aucun choix disponible pour le moment.` | `No choice available for now.` | gardée |  |
| `creator:fields.availability.label` | `Disponibilité` | `Availability` | gardée |  |
| `creator:fields.availability.help` | `Elle est toujours affichée avec sa date de déclaration.` | `It is always shown with the date it was declared.` | gardée |  |
| `creator:offer.availabilityShort.lt_2w` | `Sous moins de 2 semaines` | `Within 2 weeks` | nouvelle |  |
| `creator:offer.availabilityShort.lt_1m` | `Sous moins d'un mois` | `Within a month` | nouvelle |  |
| `creator:offer.availabilityDeclared` | `Déclarée le {date}. Mettez-la à jour quand elle change.` | `Declared on {date}. Update it when it changes.` | gardée |  |
| `creator:sections.portfolio` | `Portfolio` | `Portfolio` | gardée | titre de C45 |
| `creator:portfolio.count` | `{count, plural, one {# visuel déposé} other {# visuels déposés}} sur 8` | `{count, plural, one {# of 8 visual uploaded} other {# of 8 visuals uploaded}}` | gardée | dès 3 visuels |
| `creator:portfolio.countBelowMinimum` | `{count, plural, =0 {Aucun visuel} one {# visuel} other {# visuels}} sur 3 au minimum` | `{count, plural, =0 {No visual} one {# visual} other {# visuals}} out of 3 at least` | nouvelle | sous 3 visuels |
| `creator:portfolio.notice` | `Vos visuels approuvés sont visibles de toutes les marques inscrites, avant toute mise en relation.` | `Your approved visuals are visible to every registered brand, before any introduction.` | gelée RU-30 | sous la grille, hors repli |
| `creator:portfolio.faceNotice` | `Un visage est admis, mais il peut permettre de vous retrouver par une recherche d'image.` | `A face is allowed, but it can let someone find you through an image search.` | gelée RU-30 |  |
| `creator:portfolio.brandConsent` | `Je confirme être autorisé à citer cette marque et à publier ce visuel.` | `I confirm I am allowed to name this brand and publish this visual.` | gelée RU-30 | dialogue du visuel |
| `creator:portfolio.brandConsentHelp` | `Sans cette case, la légende est publiée sans le nom de la marque, ou refusée.` | `Without this box, the caption is published without the brand name, or refused.` | gelée RU-30 |  |
| `creator:portfolio.help` | `PNG, JPEG ou WebP, 8 Mo au plus, 320 px au moins sur le plus grand côté. Les informations cachées du fichier (lieu, appareil) sont retirées au dépôt.` | `PNG, JPEG or WebP, 8 MB at most, 320 px at least on the longest side. Hidden information in the file (location, device) is removed when you upload.` | gardée |  |
| `creator:portfolio.add` | `Déposer un visuel` | `Upload a visual` | gardée | case en tirets |
| `creator:portfolio.uploading` | `Envoi…` | `Sending…` | nouvelle |  |
| `creator:portfolio.item` | `Visuel {position}` | `Visual {position}` | gardée | titre du dialogue |
| `creator:portfolio.thumb` | `Visuel {position}, {state}` | `Visual {position}, {state}` | nouvelle | nom de vignette, jamais un nom de fichier |
| `creator:portfolio.approved` | `Approuvé` | `Approved` | gardée |  |
| `creator:portfolio.state.pending` | `En modération` | `Being reviewed` | nouvelle |  |
| `creator:portfolio.state.change` | `Modification en modération` | `Change being reviewed` | nouvelle |  |
| `creator:portfolio.state.rejected` | `Refusé` | `Rejected` | nouvelle |  |
| `creator:portfolio.state.unsaved` | `Légende non enregistrée` | `Caption not saved` | nouvelle |  |
| `creator:portfolio.close` | `Fermer` | `Close` | nouvelle |  |
| `creator:portfolio.short.moveUp` | `Monter` | `Move up` | nouvelle | visible ; nom accessible = `portfolio.moveUp` |
| `creator:portfolio.short.moveDown` | `Descendre` | `Move down` | nouvelle |  |
| `creator:portfolio.short.replace` | `Remplacer` | `Replace` | nouvelle |  |
| `creator:portfolio.short.remove` | `Retirer` | `Remove` | nouvelle |  |
| `creator:portfolio.status.moved` | `Visuel déplacé en position {position} sur {total}.` | `Visual moved to position {position} of {total}.` | nouvelle |  |
| `creator:portfolio.pending` | `Ce visuel est en cours de modération. Il n'est pas encore visible des marques.` | `This visual is being reviewed. It is not visible to brands yet.` | gardée |  |
| `creator:portfolio.rejected` | `Refusé : {reason}` | `Rejected: {reason}` | gardée |  |
| `creator:portfolio.replacementPending` | `Remplacement en cours de modération : le visuel actuel reste affiché.` | `Replacement being reviewed: the current visual stays shown.` | gardée |  |
| `creator:portfolio.captionPending` | `Légende en cours de validation : la précédente reste affichée.` | `Caption being reviewed: the previous one stays shown.` | gardée |  |
| `creator:portfolio.full` | `Vous avez déposé 8 visuels, le maximum : remplacez-en un pour en changer.` | `You have uploaded 8 visuals, the maximum: replace one to change it.` | gardée |  |
| `creator:portfolio.minimum` | `Un profil publié garde au moins 3 visuels : remplacez celui-ci plutôt que de le retirer.` | `A published profile keeps at least 3 visuals: replace this one rather than removing it.` | gardée |  |
| `creator:portfolio.caption` | `Légende (facultative, 200 caractères au plus)` | `Caption (optional, 200 characters at most)` | gardée |  |
| `creator:portfolio.empty` | `Aucun visuel déposé pour l'instant. Il en faut au moins 3.` | `No visual uploaded yet. At least 3 are needed.` | gardée |  |
| `creator:portfolio.loading` | `Chargement de votre portfolio…` | `Loading your portfolio…` | gardée |  |
| `creator:portfolio.unavailable` | `Nous ne parvenons pas à afficher votre portfolio pour le moment. Réessayez dans quelques minutes.` | `We cannot show your portfolio right now. Please try again in a few minutes.` | gardée |  |
| `creator:portfolio.reload` | `Recharger le portfolio` | `Reload the portfolio` | gardée |  |
| `creator:portfolio.replace` | `Remplacer ce visuel` | `Replace this visual` | gardée |  |
| `creator:portfolio.remove` | `Retirer ce visuel` | `Remove this visual` | gardée |  |
| `creator:portfolio.removeNamed` | `Retirer le visuel {position}` | `Remove visual {position}` | gardée |  |
| `creator:portfolio.removeNow` | `Retirer le visuel {position} maintenant` | `Remove visual {position} now` | gardée |  |
| `creator:portfolio.removeConfirm` | `Retirer ?` | `Remove?` | gardée |  |
| `creator:portfolio.removeKeep` | `Garder` | `Keep` | gardée |  |
| `creator:portfolio.removeKeepNamed` | `Garder le visuel {position}` | `Keep visual {position}` | gardée |  |
| `creator:portfolio.replaceNamed` | `Remplacer le visuel {position}` | `Replace visual {position}` | gardée |  |
| `creator:portfolio.saveCaptionNamed` | `Enregistrer la légende du visuel {position}` | `Save the caption of visual {position}` | gardée |  |
| `creator:portfolio.unsaved` | `Modification non enregistrée` | `Unsaved change` | gardée |  |
| `creator:portfolio.retry` | `Réessayer le dépôt` | `Try the upload again` | gardée |  |
| `creator:portfolio.moveUp` | `Monter le visuel {position}` | `Move visual {position} up` | gardée |  |
| `creator:portfolio.moveDown` | `Descendre le visuel {position}` | `Move visual {position} down` | gardée |  |
| `creator:portfolio.saveCaption` | `Enregistrer la légende` | `Save the caption` | gardée |  |
| `creator:portfolio.imageLoading` | `Chargement du visuel…` | `Loading the visual…` | gardée |  |
| `creator:portfolio.replacementAlt` | `Aperçu du visuel de remplacement, en cours de modération` | `Preview of the replacement visual, being reviewed` | gardée |  |
| `creator:portfolio.refusedTitle` | `Visuels refusés` | `Rejected visuals` | gardée |  |
| `creator:portfolio.refusedItem` | `Visuel refusé {position}` | `Rejected visual {position}` | gardée |  |
| `creator:portfolio.deleteAfter` | `Le fichier refusé sera supprimé le {date}.` | `The rejected file will be deleted on {date}.` | gardée |  |
| `creator:offer.negotiation` | `Les coûts se négocient avec votre commercial.` | `Costs are negotiated with your sales contact.` | gelée RU-30 |  |
| `creator:offer.rights.legend` | `Droits d'usage` | `Usage rights` | nouvelle |  |
| `creator:offer.rights.names.organic_repost` | `Republication sur les réseaux de la marque` | `Reposting on the brand's networks` | nouvelle |  |
| `creator:offer.rights.names.paid_whitelisting` | `Publicité sponsorisée` | `Sponsored advertising` | nouvelle |  |
| `creator:offer.rights.names.media_buy` | `Achat média` | `Media buy` | nouvelle |  |
| `creator:offer.rights.choice.none` | `Non proposé` | `Not offered` | nouvelle |  |
| `creator:offer.rights.choice.included` | `Inclus` | `Included` | nouvelle |  |
| `creator:offer.rights.choice.optional` | `En option` | `Optional extra` | nouvelle |  |
| `creator:fields.usageIncluded.label` | `Droits d'usage inclus` | `Usage rights included` | gardée | aperçu E15 et récapitulatif |
| `creator:fields.usageOptional.label` | `Droits d'usage en option` | `Usage rights as an option` | gardée | idem |
| `creator:fields.usageIncluded.help` | `Les droits que vous accordez d'emblée. Aucune case cochée : aucun droit n'est accordé d'emblée.` | `The rights you grant from the start. No box ticked: no right is granted from the start.` | retirée | 06 ; un droit n'a qu'une issue |
| `creator:fields.usageOptional.help` | `Les droits que vous pouvez accorder en plus, à discuter avec votre commercial. Un droit ne figure que dans une des deux listes.` | `The rights you can grant on top, to discuss with your sales contact. A right is in one of the two lists only.` | retirée | 06 |
| `creator:fields.deliveryLead.label` | `Délai de livraison habituel` | `Usual delivery time` | gardée |  |
| `creator:fields.refusedSectors.label` | `Secteurs refusés` | `Sectors you refuse` | gardée |  |
| `creator:fields.refusedSectors.help` | `Aucune marque ni aucun message n'en est informé, et rien n'est compté : ce choix reste entre vous et l'équipe INFLUXX.` | `No brand and no message is told of it, and nothing is counted: this choice stays between you and the INFLUXX team.` | gardée | porte l'étiquette interne |
| `creator:offer.sectorsFold` | `Choisir les secteurs refusés ({count, plural, =0 {aucun choix} one {# choix} other {# choix}})` | `Choose the refused sectors ({count, plural, =0 {none chosen} one {# chosen} other {# chosen}})` | gardée |  |
| `creator:fields.maxExclusivity.label` | `Exclusivité sectorielle acceptée` | `Sector exclusivity accepted` | gardée |  |
| `creator:fields.maxExclusivity.help` | `La durée maximale pendant laquelle vous acceptez de ne pas travailler avec une marque concurrente.` | `The longest period during which you agree not to work with a competing brand.` | gardée |  |
| `creator:fields.acceptsNonMonetary.label` | `Contrepartie non monétaire acceptée` | `Non-monetary counterpart accepted` | gardée |  |
| `creator:fields.acceptsNonMonetary.help` | `Produits, services ou invitations en échange de contenus. Cela n'évite pas la discussion avec votre commercial.` | `Products, services or invitations in exchange for content. It does not replace the discussion with your sales contact.` | gardée |  |

Gardées sans changement, valeurs aux locales : `brand:reference.format.*` (24) ; `creator:offer.availability.*` (3, « Agenda plein » à l'étape ; les deux autres restent à l'aperçu) ; `creator:portfolio.reason.*` (9) ; `creator:portfolio.status.*` (6, annonces existantes) ; `creator:portfolio.errors.*` (17) ; `creator:offer.delivery.*` (4) ; `brand:reference.sector.*` (26) ; `brand:exclusivity.*` (4).

## E03.6 Vérifier et publier (07)
Manques = `required.*` des codes de `missingRequired` (P E03-Q7), jamais les phrases de la maquette. Aucun délai (D94).
| Clé | FR | EN | Statut | Note |
|---|---|---|---|---|
| `creator:wizard.review.count` | `Vérification` | `Review` | nouvelle |  |
| `creator:wizard.review.remaining` | `Plus que la relecture` | `Only the review left` | nouvelle |  |
| `creator:wizard.review.title` | `Vérifier et publier` | `Check and publish` | nouvelle |  |
| `creator:wizard.review.intro` | `Relisez vos réponses. Un commercial INFLUXX relit votre profil avant de le publier.` | `Read your answers again. An INFLUXX account manager reviews your profile before publishing it.` | nouvelle |  |
| `creator:publish.review` | `Un commercial INFLUXX relit votre profil avant de le publier.` | `An INFLUXX salesperson reviews your profile before publishing it.` | retirée | 07 ; remplacée par `wizard.review.intro` |
| `creator:publish.missingTitle` | `{count, plural, one {Il manque # information pour publier votre profil} other {Il manque # informations pour publier votre profil}}` | `{count, plural, one {# detail is missing to publish your profile} other {# details are missing to publish your profile}}` | nouvelle | titre de C20 ; annoncé avec un point |
| `creator:publish.missingItem` | `Étape {step, number} — {missing}` | `Step {step, number} — {missing}` | nouvelle |  |
| `creator:publish.missingAccount` | `Mes vérifications — un compte vérifié par INFLUXX` | `My verifications — an account verified by INFLUXX` | nouvelle | manque sans étape |
| `creator:publish.missing` | `Il manque {count, plural, one {# information} other {# informations}} pour publier votre profil : {fields}.` | `{count, plural, one {# piece of information is} other {# pieces of information are}} missing to publish your profile: {fields}.` | retirée | 07 ; remplacée par C20 |
| `creator:recap.sectionTitle` | `{step, number}. {title}` | `{step, number}. {title}` | nouvelle | aussi lignes d'E03.7 |
| `creator:recap.edit` | `Modifier` | `Edit` | nouvelle | C42 ajoute « : {étape} » |
| `creator:recap.toComplete` | `À compléter : {missing}` | `To complete: {missing}` | nouvelle |  |
| `creator:recap.private` | `{value} (privé)` | `{value} (private)` | nouvelle | légende `layer.internal`, une fois (S §7) |
| `creator:recap.identity` | `Identité légale` | `Legal identity` | nouvelle |  |
| `creator:recap.languages` | `Langues` | `Languages` | nouvelle |  |
| `creator:recap.formats` | `Formats` | `Formats` | nouvelle |  |
| `creator:recap.primaryNetwork` | `{network} (principal)` | `{network} (main)` | nouvelle |  |
| `creator:recap.countryShare` | `{country}, {share, number} %` | `{country}, {share, number} %` | nouvelle |  |
| `creator:publish.action` | `Publier mon profil` | `Publish my profile` | gardée |  |
| `creator:publish.failed` | `Votre profil n'a pas pu être soumis. Réessayez dans un instant.` | `Your profile could not be submitted. Please try again in a moment.` | gardée |  |
| `creator:trust.verified` | `Votre compte est vérifié par INFLUXX.` | `Your account is verified by INFLUXX.` | gardée |  |
| `creator:trust.missing` | `Un compte vérifié par INFLUXX est nécessaire pour publier votre profil. Vous le demandez depuis « Mes vérifications ».` | `An account verified by INFLUXX is needed to publish your profile. You ask for it from “My verifications”.` | modifiée | plus de « bloc » ; aussi C17 d'E03.7 |
| `creator:trust.go` | `Aller à Mes vérifications` | `Go to My verifications` | modifiée |  |
| `creator:visibility.label` | `Visible dans la recherche` | `Visible in search` | gelée RU-30 |  |
| `creator:visibility.on` | `Les marques pourront vous trouver dans la recherche, une fois votre profil publié.` | `Brands will be able to find you in search, once your profile is published.` | gelée RU-30 |  |
| `creator:visibility.off` | `Vous êtes retiré de la recherche : vous ne recevrez plus de demande de marque.` | `You are hidden from search: you will no longer receive requests from brands.` | gelée RU-30 |  |
| `creator:visibility.saved` | `Enregistré` | `Saved` | gardée |  |
| `creator:visibility.failed` | `Ce réglage n'a pas pu être enregistré. Réessayez dans un instant.` | `This setting could not be saved. Please try again in a moment.` | gardée |  |

Gardées sans changement, valeurs aux locales : `creator:required.*` (17).

## E03.7 Mon profil (07)
État de ligne, le premier qui vaut : « À compléter », chiffres périmés, « À enrichir : … », « Complet » (B §3).
| Clé | FR | EN | Statut | Note |
|---|---|---|---|---|
| `creator:preview.title` | `Ce que voit une marque` | `What a brand sees` | gardée | « Ce que voit une marque » |
| `creator:state.rejected` | `À corriger` | `To correct` | modifiée | AP4 ; colonne et accueil compris |
| `creator:publish.submitted` | `Profil envoyé. Un commercial INFLUXX le relit avant de le publier.` | `Profile sent. An INFLUXX account manager reviews it before publishing it.` | modifiée | RU-29 : sans délai |
| `creator:publish.sentAnnounce` | `Profil envoyé.` | `Profile sent.` | nouvelle |  |
| `creator:summary.incomplete` | `À compléter` | `To complete` | gardée | état « À compléter » |
| `creator:lines.enrich` | `À enrichir : {field}` | `To enrich: {field}` | nouvelle |  |
| `creator:lines.enrichField.secondaryTopics` | `thématiques secondaires` | `secondary topics` | nouvelle |  |
| `creator:lines.enrichField.tones` | `ton éditorial` | `editorial tone` | nouvelle |  |
| `creator:lines.enrichField.travelScope` | `déplacements` | `travel` | nouvelle |  |
| `creator:lines.enrichField.reach` | `portée moyenne` | `average reach` | nouvelle |  |
| `creator:lines.enrichField.otherCountries` | `autres pays de l'audience` | `other audience countries` | nouvelle |  |
| `creator:lines.enrichField.ages` | `âges de l'audience` | `audience ages` | nouvelle |  |
| `creator:lines.enrichField.genders` | `genres de l'audience` | `audience genders` | nouvelle |  |
| `creator:lines.enrichField.usageRights` | `droits d'usage` | `usage rights` | nouvelle |  |
| `creator:lines.enrichField.maxExclusivity` | `exclusivité` | `exclusivity` | nouvelle |  |
| `creator:lines.staleFigures` | `Chiffres {network} du {date}` | `{network} figures from {date}` | nouvelle |  |
| `creator:lines.help` | `Chaque ligne rouvre son étape seule ; vos modifications s'enregistrent au fil de la saisie.` | `Each line reopens its own step; your changes are saved as you type.` | nouvelle | absent si le profil est gelé |
| `creator:visibility.row` | `Visibilité dans la recherche` | `Visibility in search` | nouvelle | titre de la sixième ligne |
| `creator:status.published` | `Votre profil est publié. Avant toute mise en relation, les marques n'en voient que la version anonyme, sous votre alias.` | `Your profile is published. Before any introduction, brands only see its anonymous version, under your alias.` | modifiée | S §1, sens gardé |
| `creator:status.pendingWithPublished` | `Vos modifications sont en cours de validation. Votre profil reste visible dans sa version précédente.` | `Your changes are being reviewed. Your profile remains visible in its previous version.` | gardée |  |
| `creator:status.pendingFields` | `En cours de validation : {fields}.` | `Being reviewed: {fields}.` | gardée |  |
| `creator:status.rejected` | `Votre profil n'a pas été publié : {reason}` | `Your profile was not published: {reason}` | gardée |  |
| `creator:status.revisionRejected` | `Votre modification n'a pas été publiée : {reason}` | `Your change was not published: {reason}` | gardée |  |
| `creator:status.revisionKept` | `Votre profil reste visible dans sa version précédente.` | `Your profile stays visible in its previous version.` | gardée |  |
| `creator:summary.title` | `Sommaire de votre profil` | `Your profile at a glance` | retirée | 07, avec la page transitoire |
| `creator:summary.soon` | `Bientôt disponible` | `Coming soon` | retirée | 07 ; une assertion e2e la lit : la remplacer au commit |
| `creator:blocks.missing` | `À compléter : {fields}.` | `To complete: {fields}.` | retirée | 07 |
| `creator:blocks.missingCount` | `{count, plural, one {# information à compléter} other {# informations à compléter}}` | `{count, plural, one {# item to complete} other {# items to complete}}` | retirée | 07 |
| `creator:blocks.allSet` | `Toutes les informations demandées sont renseignées.` | `All the information asked for is filled in.` | retirée | 07 |

Gardées sans changement, valeurs aux locales : `creator:refusal.*` (2) ; `creator:rejection.*` (10) ; `creator:revisionField.*` (6) ; `creator:frozen.*` (2).

## E03.8 Modifier une étape (07)
Titre, pied et retour : `wizard.editTitle`, `wizard.backToProfile`, `wizard.backToReview`, étapes.
| Clé | FR | EN | Statut | Note |
|---|---|---|---|---|
| `creator:preview.back` | `Mon profil` | `My profile` | gardée | retour « ‹ Mon profil » |
| `creator:wizard.profileAnnounce` | `Mon profil.` | `My profile.` | nouvelle | annonce au retour sur E03.7 |

## Marque, commun aux assistants (08 ; E10.1 à E10.7)
`brand:save.*` reste inchangé (lu par la campagne, RUG) : le profil a ses clés `wizard.save.*`. `{minutes}` : 8, 5, 1.
| Clé | FR | EN | Statut | Note |
|---|---|---|---|---|
| `brand:page.title` | `Mon profil de marque` | `My brand profile` | gardée | `h1` d'E10.5, E10.6 ; retour d'E10.7 |
| `brand:page.loading` | `Chargement de votre profil…` | `Loading your profile…` | gardée |  |
| `brand:page.unavailable` | `Nous ne parvenons pas à afficher votre profil pour le moment. Réessayez dans quelques minutes.` | `We can't display your profile right now. Try again in a few minutes.` | gardée |  |
| `brand:page.retry` | `Réessayer` | `Try again` | gardée |  |
| `brand:wizard.title` | `Création de votre profil de marque` | `Creating your brand profile` | nouvelle |  |
| `brand:wizard.editTitle` | `Modifier votre profil de marque` | `Edit your brand profile` | nouvelle | E10.7 (09) |
| `brand:wizard.progress` | `Étape {step, number} sur {total, number}` | `Step {step, number} of {total, number}` | nouvelle |  |
| `brand:wizard.stepsLabel` | `Étapes` | `Steps` | nouvelle |  |
| `brand:wizard.segment` | `Étape {step, number} : {title}, {state, select, current {en cours} done {faite} gap {à compléter} other {à venir}}` | `Step {step, number}: {title}, {state, select, current {current} done {done} gap {to complete} other {to come}}` | nouvelle |  |
| `brand:wizard.totalTime` | `Environ {minutes, number} min au total` | `About {minutes, number} min in all` | nouvelle |  |
| `brand:wizard.timeLeft` | `Environ {minutes, number} min restantes` | `About {minutes, number} min left` | nouvelle |  |
| `brand:wizard.toComplete` | `{count, plural, one {# étape à compléter} other {# étapes à compléter}}` | `{count, plural, one {# step to complete} other {# steps to complete}}` | nouvelle | F0 Q6 |
| `brand:wizard.toCheck` | `{count, plural, one {Il manque # information} other {Il manque # informations}} · voir la liste` | `{count, plural, one {# detail missing} other {# details missing}} · see the list` | nouvelle | E10.1-S07 |
| `brand:wizard.allFilled` | `Tout est renseigné · voir la liste` | `Everything is filled in · see the list` | nouvelle |  |
| `brand:wizard.leave` | `Enregistrer et reprendre plus tard` | `Save and finish later` | nouvelle |  |
| `brand:wizard.leaveNotice` | `C'est enregistré. Vous pourrez reprendre depuis « Mon profil de marque ».` | `It is saved. You can pick it up again from “My brand profile”.` | nouvelle | EC-RUF-01-1 |
| `brand:wizard.leaveAnnounce` | `Votre profil est enregistré. Vous pourrez le reprendre plus tard.` | `Your profile is saved. You can pick it up later.` | nouvelle |  |
| `brand:wizard.previous` | `Précédent` | `Previous` | nouvelle |  |
| `brand:wizard.next` | `Continuer : {step}` | `Continue: {step}` | nouvelle |  |
| `brand:wizard.toReview` | `Vérifier mon profil` | `Check my profile` | nouvelle | pied de l'étape 3 |
| `brand:wizard.backToReview` | `Revenir à la vérification` | `Back to the review` | nouvelle |  |
| `brand:wizard.backToProfile` | `Revenir à mon profil` | `Back to my profile` | nouvelle | E10.7 (09) |
| `brand:wizard.announceStep` | `Étape {step, number} sur {total, number} : {title}.` | `Step {step, number} of {total, number}: {title}.` | nouvelle |  |
| `brand:wizard.announceGaps` | `Il reste {count, plural, one {# information} other {# informations}} à cette étape : vous pourrez y revenir.` | `{count, plural, one {# detail is} other {# details are}} still missing on this step: you can come back to it.` | nouvelle |  |
| `brand:wizard.fold` | `Facultatif ({count, number})` | `Optional ({count, number})` | modifiée : AP6, F1 |  |
| `brand:save.saving` | `Enregistrement…` | `Saving…` | gardée |  |
| `brand:wizard.save.idle` | `Enregistré automatiquement` | `Saved automatically` | nouvelle |  |
| `brand:wizard.save.saved` | `Enregistré à {time}` | `Saved at {time}` | nouvelle |  |
| `brand:wizard.save.failed` | `Non enregistré — nouvelle tentative dans 5 s` | `Not saved — trying again in 5 s` | nouvelle |  |
| `brand:wizard.save.done` | `Enregistré` | `Saved` | nouvelle |  |
| `brand:wizard.save.recovered` | `Modifications enregistrées.` | `Changes saved.` | nouvelle |  |
| `brand:field.required` | `obligatoire` | `required` | gardée |  |
| `brand:field.optional` | `(facultatif)` | `(optional)` | nouvelle |  |
| `brand:field.choose` | `Choisir…` | `Choose…` | gardée |  |
| `brand:field.limit` | `{max, plural, one {# choix au maximum} other {# choix au maximum}}` | `Up to {max}` | gardée |  |
| `brand:field.limitFree` | `Plusieurs choix possibles.` | `Several choices possible.` | gardée |  |
| `brand:field.count` | `{count} sur {max}` | `{count} of {max}` | gardée |  |
| `brand:field.limitReached` | `Maximum atteint : décochez un choix pour en prendre un autre.` | `Limit reached: untick a choice to pick another.` | gardée |  |
| `brand:field.characters` | `{count, number} / {max, number} caractères` | `{count, number} / {max, number} characters` | gardée |  |
| `brand:field.add` | `Ajouter un pays…` | `Add a country…` | gardée | pays |
| `brand:field.addOne` | `Ajouter un secteur…` | `Add a sector…` | gardée | secteurs |
| `brand:field.addTopic` | `Ajouter une thématique…` | `Add a topic…` | nouvelle |  |
| `brand:field.addLanguage` | `Ajouter une langue…` | `Add a language…` | nouvelle |  |
| `brand:field.remove` | `Retirer {label}` | `Remove {label}` | gardée |  |
| `brand:field.removed` | `Retiré : {label}.` | `Removed: {label}.` | nouvelle |  |
| `brand:field.selected` | `Choix retenus` | `Your choices` | gardée |  |
| `brand:field.chosen` | `{count, plural, =0 {Aucun choix} one {# choix} other {# choix}}` | `{count, plural, =0 {No choice yet} one {# choice} other {# choices}}` | gardée |  |
| `brand:field.yes` | `Oui` | `Yes` | gardée |  |
| `brand:field.no` | `Non` | `No` | gardée |  |
| `brand:layer.public` | `Visible de tous les créateurs.` | `Visible to all creators.` | gelée RU-30 | étapes 1 et 2 ; ligne « fonction » (maquette E10.1-S12 non reprise) |
| `brand:layer.revealed` | `Visible uniquement après l'ouverture d'une mise en relation.` | `Visible only after an introduction is opened.` | gelée RU-30 | prénom |
| `brand:layer.internal` | `Visible uniquement par l'équipe INFLUXX.` | `Visible only to the INFLUXX team.` | gelée RU-30 | site, zone interne (maquette « Visible des agents INFLUXX seulement » non reprise) |
| `brand:state.label` | `État : {state}` | `Status: {state}` | gardée |  |
| `brand:state.draft` | `Brouillon` | `Draft` | gardée |  |
| `brand:state.pending_review` | `En attente de validation` | `Awaiting review` | gardée | P E10-Q21 |
| `brand:state.published` | `Publié` | `Published` | gardée |  |
| `brand:state.suspended` | `Suspendu` | `Suspended` | gardée |  |

Gardées sans changement, valeurs aux locales : `brand:fieldErrors.*` (6, `emptied` relue : voir EC-L2C-15-1).

## E10.1 Votre marque (08)
| Clé | FR | EN | Statut | Note |
|---|---|---|---|---|
| `brand:wizard.steps.1.title` | `Votre marque` | `Your brand` | nouvelle |  |
| `brand:wizard.steps.1.intro` | `Ce qu'un créateur lit en premier sur votre page. Environ 3 min.` | `What a creator reads first on your page. About 3 min.` | nouvelle |  |
| `brand:wizard.draftNote` | `aucun créateur ne le voit avant la publication` | `no creator sees it before it is published` | nouvelle | après le badge `state.draft` (EC-RUF-01-4) |
| `brand:preview.toggle` | `Aperçu` | `Preview` | nouvelle |  |
| `brand:preview.heading` | `Ce que voit un créateur` | `What a creator sees` | nouvelle | aussi E10.4, E10.6, page d'aperçu |
| `brand:preview.never` | `jamais le site web ni les coordonnées de l'interlocuteur` | `never the website or your contact person's contact details` | nouvelle | EC-RUF-01-5 |
| `brand:preview.presentationPlaceholder` | `Votre présentation apparaîtra ici.` | `Your presentation will appear here.` | nouvelle |  |
| `brand:logo.label` | `Logo` | `Logo` | gardée |  |
| `brand:logo.help` | `Facultatif, mais recommandé : sans logo, les créateurs voient une pastille neutre. Formats PNG, JPEG ou WebP, 2 Mo au plus, 256 px au moins sur le plus grand côté. L'image est ramenée à un carré, sans les informations cachées de la photo.` | `Optional but recommended: without a logo, creators see a neutral badge. PNG, JPEG or WebP, 2 MB at most, at least 256 px on the longest side. The image is made square, and the hidden information of the photo is removed.` | gardée | formats du code (P E10-Q3) |
| `brand:logo.recommended` | `Recommandé : sans logo, une page de marque inspire moins confiance` | `Recommended: without a logo, a brand page inspires less trust` | nouvelle |  |
| `brand:logo.choose` | `Déposer un logo` | `Upload a logo` | gardée |  |
| `brand:logo.replace` | `Remplacer le logo` | `Replace the logo` | gardée |  |
| `brand:logo.remove` | `Retirer le logo` | `Remove the logo` | gardée |  |
| `brand:logo.retry` | `Réessayer le dépôt` | `Try the upload again` | gardée |  |
| `brand:logo.reload` | `Recharger le logo` | `Reload the logo` | gardée |  |
| `brand:logo.none` | `Aucun logo pour le moment.` | `No logo yet.` | gardée |  |
| `brand:logo.alt` | `Aperçu de votre logo` | `Preview of your logo` | gardée |  |
| `brand:logo.pendingAlt` | `Aperçu du logo proposé, en cours de validation` | `Preview of the proposed logo, being reviewed` | gardée |  |
| `brand:logo.pendingCaption` | `En cours de validation` | `Being reviewed` | gardée |  |
| `brand:logo.review.regime` | `Un nouveau logo est examiné par l'équipe INFLUXX avant d'être visible ; le logo actuel reste affiché d'ici là.` | `A new logo is reviewed by the INFLUXX team before it is visible; the current logo stays displayed until then.` | gardée | EC-L2C-15-1 |
| `brand:logo.review.set` | `Votre nouveau logo est en cours de validation. Le logo actuel reste affiché.` | `Your new logo is being reviewed. The current logo stays displayed.` | gardée | EC-L2C-15-1 |
| `brand:logo.review.clear` | `Le retrait de votre logo est en cours de validation. Le logo actuel reste affiché.` | `The removal of your logo is being reviewed. The current logo stays displayed.` | gardée | EC-L2C-15-1 |
| `brand:fields.companyName.label` | `Nom de la marque` | `Brand name` | modifiée | aussi nom du manque et repère de la carte vivante |
| `brand:fields.companyName.help` | `Repris de votre inscription. Le modifier met aussi à jour votre compte.` | `Taken from your sign-up. Changing it also updates your account.` | gardée | P E10-Q10 |
| `brand:fields.country.label` | `Pays du siège` | `Head office country` | modifiée |  |
| `brand:fields.country.help` | `Repris de votre compte ; il se modifie dans « Mes informations ».` | `Taken from your account; change it in “My details”.` | gardée |  |
| `brand:fields.country.change` | `Modifier dans Mes informations` | `Change it in My details` | nouvelle |  |
| `brand:fields.primarySector.label` | `Secteur principal` | `Main sector` | gardée | groupe « Secteurs réglementés » non repris (`06b` §8) |
| `brand:fields.companySize.label` | `Taille de l'entreprise` | `Size of the company` | modifiée |  |
| `brand:fields.presentation.label` | `Présentation` | `Presentation` | gardée |  |
| `brand:fields.presentation.help` | `Ce que vous faites, votre ton, ce qui vous rend singulier. De 120 à 1 000 caractères, sans coordonnée ni lien : tout passe par INFLUXX.` | `What you do, your tone, what makes you stand out. 120 to 1,000 characters, with no contact details or link: everything goes through INFLUXX.` | modifiée | reprend `presentation.hint` |
| `brand:fields.presentation.hint` | `Pas d'adresse, de numéro ni de lien dans ce texte : les échanges avec les créateurs se font dans INFLUXX.` | `No address, number or link in this text: conversations with creators take place in INFLUXX.` | retirée | 08 |
| `brand:errors.contactInPublicText` | `Votre texte contient ce qui ressemble à une coordonnée directe. Retirez-la : les échanges avec les créateurs se font dans INFLUXX.` | `Your text contains what looks like direct contact details. Please remove them: conversations with creators take place in INFLUXX.` | gardée |  |
| `brand:fields.secondarySectors.label` | `Secteurs secondaires` | `Secondary sectors` | gardée |  |
| `brand:fields.website.label` | `Site web` | `Website` | gardée |  |
| `brand:fields.website.placeholder` | `exemple.com` | `example.com` | gardée |  |
| `brand:fields.website.help` | `Il aide votre commercial à vérifier la marque. Il n'est jamais montré à un créateur.` | `It helps your INFLUXX account manager check the brand. It is never shown to a creator.` | nouvelle |  |
| `brand:website.normalized` | `Nous avons conservé le domaine {domain}. Une page de contact se renseigne à l'étape 3, « Votre interlocuteur ».` | `We kept the domain {domain}. A contact page belongs in step 3, “Your contact person”.` | modifiée |  |
| `brand:review.regime` | `Une modification est examinée par l'équipe INFLUXX avant d'être visible ; la version actuelle reste affichée d'ici là.` | `A change is reviewed by the INFLUXX team before it is visible; the current version stays displayed until then.` | gardée | EC-L2C-15-1 ; nom, présentation, fonction, secteur principal |
| `brand:review.pending` | `En cours de validation : votre version n'est pas encore visible, la version précédente reste affichée.` | `Being reviewed: your version is not visible yet, the previous version stays displayed.` | gardée | EC-L2C-15-1 |
| `brand:review.regimeWebsite` | `Une modification est examinée par l'équipe INFLUXX avant d'être prise en compte ; la version actuelle est conservée d'ici là.` | `A change is reviewed by the INFLUXX team before it takes effect; the current version is kept until then.` | nouvelle | site (P E10-Q16) |
| `brand:review.pendingWebsite` | `En cours de validation : votre modification n'est pas encore prise en compte.` | `Being reviewed: your change has not taken effect yet.` | nouvelle | site |
| `brand:completeness.label` | `Complétude du profil` | `Profile completeness` | retirée | 08 ; aucune jauge |
| `brand:completeness.value` | `{score, number} %` | `{score, number}%` | retirée | 08 |

Gardées sans changement, valeurs aux locales : `brand:logo.status.*` (7, « Logo ajouté : {fichier} » non repris : jamais le nom du fichier) ; `brand:logo.errors.*` (12) ; `brand:companySize.*` (5).

## E10.2 Ce que vous cherchez (08)
« Choisir… » et « Ajouter » non repris : C23 livré.
| Clé | FR | EN | Statut | Note |
|---|---|---|---|---|
| `brand:wizard.steps.2.title` | `Ce que vous cherchez` | `What you are looking for` | nouvelle |  |
| `brand:wizard.steps.2.intro` | `Les créateurs et les contenus qui vous intéressent, en général. Chaque campagne précise ensuite. Environ 4 min.` | `The creators and content that interest you, in general. Each campaign then specifies. About 4 min.` | nouvelle |  |
| `brand:fields.topics.label` | `Thématiques` | `Topics` | modifiée |  |
| `brand:formats.legend` | `Réseaux et formats` | `Networks and formats` | nouvelle | aussi au récapitulatif |
| `brand:formats.help` | `Cochez un réseau : ses formats apparaissent dessous. Les formats d'un réseau décoché sont masqués et ne sont pas envoyés ; ils reviennent si vous le recochez sans quitter la page.` | `Tick a network: its formats appear below. The formats of an unticked network are hidden and are not sent; they come back if you tick it again without leaving the page.` | nouvelle | P E10-Q6 |
| `brand:formats.empty` | `Cochez au moins un réseau pour choisir des formats.` | `Tick at least one network to choose formats.` | nouvelle |  |
| `brand:formats.ugc` | `UGC (contenu livré à la marque)` | `UGC (content delivered to the brand)` | nouvelle | surtitre du groupe |
| `brand:formats.shown` | `Formats {network} affichés.` | `{network} formats shown.` | nouvelle | annonce |
| `brand:formats.hidden` | `Formats {network} masqués, gardés tant que la page reste ouverte.` | `{network} formats hidden, kept while the page stays open.` | nouvelle | annonce |
| `brand:fields.networks.label` | `Réseaux visés` | `Target networks` | gardée | nom du manque |
| `brand:fields.formats.label` | `Formats attendus` | `Expected formats` | gardée | nom du manque |
| `brand:fields.audienceCountries.label` | `Pays d'audience recherchés` | `Audience countries you look for` | modifiée |  |
| `brand:fields.targetMarkets.label` | `Marchés visés` | `Target markets` | gardée | nom du manque et page de marque |
| `brand:fields.targetMarkets.ownLabel` | `Vos marchés` | `Your markets` | nouvelle | légende de l'étape |
| `brand:fields.workingLanguages.label` | `Langues de travail` | `Working languages` | gardée |  |
| `brand:fields.usageRights.label` | `Droits d'usage habituels` | `Usual usage rights` | gardée |  |
| `brand:fields.exclusivityBand.label` | `Exclusivité habituelle` | `Usual exclusivity` | gardée |  |
| `brand:fields.collaborationRhythm.label` | `Rythme de collaboration` | `Collaboration rhythm` | gardée |  |
| `brand:fields.offersNonMonetary.label` | `Proposez-vous des contreparties non monétaires (produits, services, invitations) ?` | `Do you offer non-monetary compensation (products, services, invitations)?` | modifiée | EC-RUF-01-6 |

Gardées sans changement, valeurs aux locales : `brand:reference.topic.*` (17) ; `brand:reference.network.*` (10) ; `brand:workingLanguage.*` (2) ; `brand:reference.usage_right.*` (3) ; `brand:rhythm.*` (3).

## E10.3 Votre interlocuteur (08)
Titre de zone : `layer.internal`. Maquette S02 non reprise : la phrase est `contactBlock.notice` (E10-Q12, D46).
| Clé | FR | EN | Statut | Note |
|---|---|---|---|---|
| `brand:wizard.steps.3.title` | `Votre interlocuteur` | `Your contact person` | nouvelle |  |
| `brand:wizard.steps.3.intro` | `La personne qui suit les collaborations chez vous. Environ 1 min.` | `The person who follows collaborations on your side. About 1 min.` | nouvelle |  |
| `brand:contactBlock.notice` | `Le prénom est visible du seul créateur concerné, après l'ouverture d'une mise en relation. L'e-mail, le téléphone et la page de contact restent visibles de l'équipe INFLUXX uniquement, jamais d'un créateur.` | `The first name is visible only to the creator concerned, once an introduction is opened. The e-mail, phone and contact page stay visible to the INFLUXX team only, never to a creator.` | gelée RU-30 | avant les champs |
| `brand:fields.contactRole.label` | `Fonction` | `Role` | gardée | étiquette `layer.public` |
| `brand:fields.contactFirstName.label` | `Prénom` | `First name` | gardée | suivi de `field.optional` ; étiquette `layer.revealed` |
| `brand:wizard.salesFold` | `Pour votre commercial, facultatif ({count, number})` | `For your INFLUXX account manager, optional ({count, number})` | nouvelle |  |
| `brand:fields.contactEmail.label` | `E-mail professionnel` | `Work e-mail` | gardée |  |
| `brand:fields.contactEmail.help` | `S'il est vide, l'adresse de connexion est utilisée.` | `If left empty, your sign-in address is used.` | gardée | dit « Celui de votre compte, si vide » |
| `brand:fields.contactPhone.label` | `Téléphone` | `Phone` | gardée |  |
| `brand:fields.contactPhone.help` | `Format international, par exemple +33612345678.` | `International format, for example +33612345678.` | gardée |  |
| `brand:fields.contactUrl.label` | `Page de contact` | `Contact page` | gardée |  |
| `brand:fields.contactUrl.help` | `Adresse complète, en https.` | `Full address, in https.` | gardée |  |
| `brand:submit.label` | `Envoyer à INFLUXX pour validation` | `Send to INFLUXX for review` | modifiée | page transitoire (08), E10.4 |
| `brand:submit.done` | `Profil envoyé. Un commercial INFLUXX le relit.` | `Profile sent. An INFLUXX account manager reviews it.` | modifiée | RU-29 ; page transitoire (08), retirée en 09 |

Gardées sans changement, valeurs aux locales : `brand:contactRole.*` (7).

## E10.4 Vérifier et envoyer (09)
| Clé | FR | EN | Statut | Note |
|---|---|---|---|---|
| `brand:wizard.review.count` | `Vérification` | `Review` | nouvelle |  |
| `brand:wizard.review.remaining` | `Plus que la relecture` | `Only the review left` | nouvelle |  |
| `brand:wizard.review.title` | `Vérifier et envoyer` | `Check and send` | nouvelle |  |
| `brand:wizard.review.intro` | `Relisez votre profil. Un commercial INFLUXX le relit avant de le publier. En attendant, vous pouvez déjà préparer une campagne en brouillon.` | `Read your profile again. An INFLUXX account manager reviews it before publishing it. In the meantime, you can already prepare a draft campaign.` | nouvelle | RG8 ; sans délai |
| `brand:publish.missing` | `Il manque {count, plural, one {# information} other {# informations}} pour soumettre votre profil : {fields}.` | `{count, plural, one {# piece of information is} other {# pieces of information are}} missing to submit your profile: {fields}.` | gardée | clé de `06` RG84, testée |
| `brand:publish.missingTitle` | `{count, plural, one {Il manque # information pour envoyer votre profil} other {Il manque # informations pour envoyer votre profil}}` | `{count, plural, one {# detail is missing to send your profile} other {# details are missing to send your profile}}` | nouvelle |  |
| `brand:publish.missingItem` | `Étape {step, number} — {field}` | `Step {step, number} — {field}` | nouvelle |  |
| `brand:preview.fullPage` | `Voir la page complète, comme un créateur` | `See the full page, as a creator does` | nouvelle | voir « À constater » |
| `brand:preview.newTab` | `(nouvel onglet)` | `(opens in a new tab)` | nouvelle | masqué visuellement |
| `brand:recap.sectionTitle` | `{step, number}. {title}` | `{step, number}. {title}` | nouvelle | aussi lignes d'E10.6 |
| `brand:recap.edit` | `Modifier` | `Edit` | nouvelle |  |
| `brand:recap.toComplete` | `À compléter : {field}` | `To complete: {field}` | nouvelle |  |
| `brand:recap.private` | `{value} (privé)` | `{value} (private)` | nouvelle |  |
| `brand:recap.logoAdded` | `ajouté` | `added` | nouvelle |  |
| `brand:recap.logoMissing` | `pas encore ajouté (recommandé)` | `not added yet (recommended)` | nouvelle |  |
| `brand:recap.name` | `Nom` | `Name` | nouvelle |  |
| `brand:recap.countrySectorSize` | `Pays · secteur · taille` | `Country · sector · size` | nouvelle |  |
| `brand:recap.audienceCountries` | `Pays d'audience` | `Audience countries` | nouvelle |  |
| `brand:recap.markets` | `Marchés` | `Markets` | nouvelle |  |
| `brand:wizard.backToStep` | `Revenir à l'étape {step, number}` | `Back to step {step, number}` | nouvelle |  |
| `brand:wizard.review.afterNote` | `Vous pourrez modifier votre profil après sa publication, depuis « Mon profil de marque ».` | `You will be able to edit your profile once it is published, from “My brand profile”.` | nouvelle |  |
| `brand:submit.busy` | `Envoi en cours…` | `Sending…` | gardée |  |
| `brand:submit.unavailable` | `Nous n'avons pas pu soumettre votre profil. Vos informations sont conservées ; réessayez dans quelques instants.` | `We couldn't submit your profile. Your information is kept; try again in a moment.` | gardée |  |
| `brand:submit.unsaved` | `Vos dernières modifications ne sont pas encore enregistrées. Réessayez dans quelques secondes.` | `Your latest changes are not saved yet. Try again in a few seconds.` | gardée |  |
| `brand:submit.locked` | `Votre profil ne peut pas être soumis dans cet état.` | `Your profile can't be submitted in this state.` | gardée |  |
| `brand:submit.explain` | `Le bouton reste actif : s'il manque des informations, elles sont nommées ci-dessus.` | `The button stays active: if information is missing, it is named above.` | retirée | 09 ; colonne « Pour soumettre » |
| `brand:progress.title` | `Pour soumettre` | `To submit` | retirée | 09 |
| `brand:progress.allSet` | `Toutes les informations requises sont renseignées.` | `All the required information is filled in.` | retirée | 09 |
| `brand:badgeLine.title` | `Badge « Marque vérifiée »` | `“Brand verified” badge` | nouvelle | ligne E10.4 et E10.6 |
| `brand:badgeLine.toRequest` | `À demander` | `To request` | nouvelle |  |
| `verification:brandBlock.affirms` | `Ce que le badge affirme : le domaine de votre site vous appartient et votre société est immatriculée dans un registre public. Il n'affirme ni solvabilité, ni sérieux, ni qualité.` | `What the badge states: the domain of your website belongs to you and your company is registered in a public register. It states nothing about solvency, seriousness or quality.` | gelée RU-30 | ligne sans badge (maquette E10.6-S05 non reprise, D34) |
| `verification:brandBlock.optional` | `Le badge n'est pas nécessaire pour envoyer votre profil. Le demander ne promet rien sur sa validation ni sur sa publication.` | `The badge is not needed to send your profile. Requesting it promises nothing about its review or its publication.` | modifiée | S §1 ; aussi le parcours « Marque vérifiée » |
| `verification:brandBlock.noDomain` | `Votre profil peut être publié sans domaine, mais le badge ne peut pas être demandé : renseignez d'abord le site de votre marque, à l'étape 1, « Votre marque ».` | `Your profile can be published without a domain, but the badge cannot be requested: first fill in your brand's website at step 1, “Your brand”.` | modifiée | S §1 |
| `verification:brandBlock.status.none` | `Badge « Marque vérifiée » : non demandé.` | `"Brand verified" badge: not requested.` | retirée | 09 ; remplacée par `badgeLine.*` |
| `verification:brand.sent.state` | `L'état de la demande est visible sur « Mon profil de marque », à la ligne du badge.` | `The state of the request is shown on “My brand profile”, on the badge line.` | modifiée | le bloc « Vérification » disparaît |
| `verification:brand.loading` | `Chargement de la vérification…` | `Loading the verification…` | gardée |  |
| `verification:brand.unavailable` | `Nous ne parvenons pas à afficher la vérification pour le moment. Rien n'est perdu : réessayez dans quelques minutes.` | `We cannot display the verification right now. Nothing is lost: try again in a few minutes.` | gardée |  |
| `brand:badge.label` | `Marque vérifiée le {date} — domaine et immatriculation contrôlés.` | `Brand verified on {date} — domain and company registration checked.` | gardée | date du badge ; gelée par RUI-T1 |
| `brand:badge.toRefresh` | `Marque vérifiée le {date} — vérification à rafraîchir.` | `Brand verified on {date} — verification needs refreshing.` | gardée | gelée par RUI-T1 |
| `brand:section.identity` | `1. Identité publique` | `1. Public identity` | retirée | 09, avec la page transitoire ; assertions e2e à remplacer |
| `brand:section.expectations` | `2. Ce que je cherche` | `2. What I am looking for` | retirée | 09 |
| `brand:section.contact` | `3. Votre interlocuteur` | `3. Your contact person` | retirée | 09 |
| `brand:section.verification` | `4. Vérification` | `4. Verification` | retirée | 09 |

Gardées sans changement, valeurs aux locales : `verification:brandBlock.cta.*` (5).

## E10.5 Profil envoyé (09)
| Clé | FR | EN | Statut | Note |
|---|---|---|---|---|
| `brand:sent.at` | `envoyé aujourd'hui à {time}` | `sent today at {time}` | nouvelle | fuseau du navigateur (E10-Q23) |
| `brand:sent.notice` | `Votre profil est envoyé à INFLUXX. Un commercial le relit ; vous recevrez un e-mail à la publication ou s'il faut le corriger.` | `Your profile has been sent to INFLUXX. An account manager reviews it; you will receive an e-mail when it is published or if it needs correcting.` | nouvelle | RU-29 : sans délai |
| `brand:sent.announce` | `Profil envoyé à INFLUXX.` | `Profile sent to INFLUXX.` | nouvelle |  |
| `brand:sent.next.title` | `La suite` | `What happens next` | nouvelle |  |
| `brand:sent.next.review` | `Un commercial INFLUXX relit votre profil : nom, logo, présentation, secteur.` | `An INFLUXX account manager reviews your profile: name, logo, presentation, sector.` | nouvelle |  |
| `brand:sent.next.published` | `Une fois publié, il est visible des créateurs, et vos campagnes peuvent être envoyées.` | `Once published, it is visible to creators, and your campaigns can be sent.` | nouvelle |  |
| `brand:sent.next.badge` | `Vous pouvez aussi demander le badge « Marque vérifiée » depuis « Mon profil de marque ».` | `You can also request the “Brand verified” badge from “My brand profile”.` | nouvelle | P E10-Q20 : pas « ensuite » |
| `brand:sent.prepareCampaign` | `Préparer une campagne en attendant` | `Prepare a campaign in the meantime` | nouvelle |  |
| `brand:sent.searchCreators` | `Chercher des créateurs` | `Search for creators` | nouvelle | voir « À constater » |

## E10.6 Mon profil de marque (09)
État de ligne : « À compléter », sinon « À enrichir : {champ} » (logo, droits), sinon « Complet ».
| Clé | FR | EN | Statut | Note |
|---|---|---|---|---|
| `brand:state.rejected` | `À corriger` | `To correct` | modifiée | AP4 ; colonne et accueil compris |
| `brand:lines.complete` | `Complet` | `Complete` | nouvelle |  |
| `brand:lines.incomplete` | `À compléter` | `To complete` | nouvelle |  |
| `brand:lines.enrich` | `À enrichir : {field}` | `To enrich: {field}` | nouvelle |  |
| `brand:lines.enrichField.logo` | `logo` | `logo` | nouvelle |  |
| `brand:lines.enrichField.usageRights` | `droits d'usage` | `usage rights` | nouvelle |  |
| `brand:lines.help` | `Chaque ligne rouvre son étape seule ; vos modifications s'enregistrent au fil de la saisie.` | `Each line reopens its own step; your changes are saved as you type.` | nouvelle | absent si suspendu |
| `brand:status.pending` | `Votre profil est en cours de validation par l'équipe INFLUXX.` | `Your profile is being reviewed by the INFLUXX team.` | gardée |  |
| `brand:statusText.pendingSince` | `Soumis le {date}. Un commercial INFLUXX le relit. Vous pouvez encore modifier votre profil.` | `Submitted on {date}. An INFLUXX account manager reviews it. You can still edit your profile.` | modifiée | RU-29 |
| `brand:status.pendingWithPublished` | `Vos modifications sont en cours de validation. Votre profil reste visible dans sa version précédente.` | `Your changes are being reviewed. Your profile remains visible in its previous version.` | gardée |  |
| `brand:status.pendingFields` | `En cours de validation : {fields}.` | `Being reviewed: {fields}.` | nouvelle | `pendingChanges` |
| `brand:status.revisionRefused` | `Vos modifications n'ont pas été publiées : {reason} Votre profil reste visible dans sa version précédente.` | `Your changes were not published: {reason} Your profile remains visible in its previous version.` | gardée | EC-L2C-15-1 |
| `brand:status.rejected` | `Votre profil n'a pas été publié : {reason}` | `Your profile was not published: {reason}` | gardée |  |
| `brand:statusText.rejectedReason` | `le motif vous est précisé par l'équipe INFLUXX. Corrigez votre profil puis soumettez-le de nouveau.` | `the INFLUXX team will tell you why. Fix your profile, then submit it again.` | gardée |  |
| `brand:statusText.rejectedNext` | `Corrigez votre profil puis soumettez-le de nouveau.` | `Fix your profile, then submit it again.` | gardée |  |
| `brand:statusText.draft` | `Non visible des créateurs.` | `Not visible to creators.` | gardée |  |
| `brand:statusText.suspended` | `Votre profil est suspendu : il ne peut plus être modifié. Contactez l'équipe INFLUXX pour en savoir plus.` | `Your profile is suspended: it can no longer be edited. Contact the INFLUXX team to find out more.` | gardée | EC-L2C-15-1 |
| `brand:status.fix` | `Corriger mon profil` | `Correct my profile` | nouvelle | marque refusée (B §1) |
| `brand:wizard.profileAnnounce` | `Mon profil de marque.` | `My brand profile.` | nouvelle |  |

## E10.7 Modifier une étape (09)
Titre, pied et retour : `wizard.editTitle`, `wizard.backToProfile`. Publié : badge `state.published`, jamais « Brouillon ».
| Clé | FR | EN | Statut | Note |
|---|---|---|---|---|
| `brand:wizard.editNote` | `Modification enregistrée au fil de la saisie` | `Changes are saved as you type` | nouvelle |  |
| `brand:statusText.published` | `Votre profil est publié. Vous pouvez le modifier ici : le nom, le logo, la présentation, le site, la fonction de l'interlocuteur et le secteur principal sont examinés par l'équipe INFLUXX avant d'être pris en compte ; le reste s'applique tout de suite.` | `Your profile is published. You can edit it here: the name, logo, presentation, website, contact role and main sector are reviewed by the INFLUXX team before they take effect; everything else applies at once.` | modifiée | EC-L2C-15-1 : le site n'est plus « visible » ; aussi E10.6 et accueil |

## Aperçu de marque, `/compte/profil/apercu` (09)
E05b.1 en aperçu (A §7). Titre : `preview.heading` ; retour : `page.title` ; « Réessayer » : `page.retry`. Les libellés de `campaign.brandPage` sont ceux que lit un créateur : gardés mot pour mot.
| Clé | FR | EN | Statut | Note |
|---|---|---|---|---|
| `brand:preview.explain` | `Exactement ce que la plateforme sert à un créateur, rien de plus.` | `Exactly what the platform serves a creator, nothing more.` | nouvelle |  |
| `brand:preview.loading` | `Chargement de l'aperçu…` | `Loading the preview…` | nouvelle |  |
| `brand:preview.unavailable` | `Nous ne parvenons pas à afficher l'aperçu pour le moment. Réessayez dans quelques minutes.` | `We cannot show the preview right now. Try again in a few minutes.` | nouvelle |  |
| `brand:preview.empty` | `Aucun créateur ne voit votre page pour le moment. L'aperçu s'affiche une fois votre profil publié.` | `No creator sees your page for now. The preview appears once your profile is published.` | nouvelle | `brand: null` |
| `account:meta.profilePreview` | `Aperçu de mon profil — INFLUXX` | `My profile preview — INFLUXX` | modifiée | `<title>` sans rôle (A §7) |
| `campaign:brandPage.glance.title` | `En bref` | `At a glance` | gardée |  |
| `campaign:brandPage.glance.size` | `Taille` | `Size` | gardée |  |
| `campaign:brandPage.glance.badgeTerm` | `Contrôle INFLUXX` | `INFLUXX check` | gardée |  |
| `member:shell.accountState.state` | `Profil : {state}` | `Profile: {state}` | gardée | colonne, inchangée |

Gardées sans changement, valeurs aux locales : `campaign:brandPage.presentation.*` (2) ; `campaign:brandPage.looking.*` (5) ; `campaign:brandPage.work.*` (6).
