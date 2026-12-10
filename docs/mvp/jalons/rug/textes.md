# RUG-01 — Textes des campagnes (assistant, liste, fiches, fil, aperçu), en français et en anglais
> 2026-12-07 · commit `docs(mvp): RUG texts in French and English` · fiche `../rug-fiche.md` · modèles P, B, S (clés gelées) lus · consommateurs : 02 à 09, U, F1 (relecture EN, RU-14)

**Mode d'emploi.** Chaque écran porte ses clés, FR et EN, dans son commit ; ce document n'écrit aucune locale. Lire le commun de l'assistant et la seule section de son écran (`Grep "^## E07.4"`). Clé : `fichier:chemin` ; `campaign:` = `campaign.json`, `brand-profile:` = `brand-profile.json`, `member:` = `member.json` (`apps/web/src/locales/{fr,en}/`). Une clé figure une fois, sous le premier écran qui la montre (E07.1 à E07.7, E12.1, E18.1, E08.1, E08.2, aperçu) ; les clés de lecture partagées par E18, E08.2 et l'aperçu sont écrites sous E18.1 (`record.*`) et E07.6 (`feed.card.*`, `preview.rows.*`). Les noms de clés neuves peuvent être ajustés au commit, pas les textes.
- **Statuts.** « gardée » : clé et valeur de l'existant ; « nouvelle » : à créer ; « modifiée » : clé existante, valeur nouvelle ; « gelée RU-30 » : valeur de l'ouverture (`70c12594`, locales inchangées depuis), sans changement (8 clés de `campaign:`, `modele-secu.md` §1, base de RUG-T1, plus `brand-profile:badge.label`, gelée par RUI-T1) ; « retirée » : supprimée dans le commit nommé, avec son dernier appelant (la garder s'il en reste un). Une clé absente d'ici reste inchangée.
- **Typographie.** Celle des fichiers existants. EN : orthographe britannique, guillemets “ ” dans les textes neufs, « INFLUXX account manager » pour « commercial INFLUXX ». `{date}` : date mise en forme par l'écran dans la langue (courte au récapitulatif, jj/mm/aaaa en FR et dd/mm/yyyy en EN, D25 ; en toutes lettres ailleurs) ; `{time}` : heure par l'écran ; listes (`{items}`, `{countries}`, `{topics}`) : `Intl.ListFormat`.
- **Bornes tenues.** Aucun montant, taux, net, tarif ni « € » (D48, D78) ; aucun délai de traitement chiffré (D94, RU-29 : ni « sous 1 jour ouvré » ni durée de revue) ; aucun nom de commercial avant la relation (RU-37) ; aucune promesse du Lot 4 (candidature, messagerie, « votre commercial vous présente les candidatures », F0 Q7) ; aucune mémoire après rechargement promise (P E07-Q6) ; jamais un nom de fichier ; le mot « soumettre » devient « envoyer » côté marque (S24 de `E07b`).
- **Jours restants** (E18-Q12, `record.daysLeft`, `feed.card.daysLeft*`) : différence de dates civiles, calculée par l'écran ; 0 = « Dernier jour ». Ce sont des échéances de candidature, jamais un délai de traitement.

## Compte par écran et par statut
| Écran | gardées | nouvelles | modifiées | gelées | retirées |
|---|---|---|---|---|---|
| Commun, assistant de campagne (02 ; E07.1 à E07.5) | 49 | 31 | 6 | 3 | 13 |
| E07.1 L'offre (02 ; fix-11) | 25 | 37 | 2 | 0 | 0 |
| E07.2 Le travail attendu (03) | 27 | 9 | 1 | 0 | 4 |
| E07.3 Pour qui (03) | 25 | 8 | 0 | 0 | 1 |
| E07.4 Le budget (04) | 31 | 2 | 0 | 2 | 4 |
| E07.5 Calendrier et candidature (04 ; fix-3) | 16 | 9 | 0 | 0 | 0 |
| E07.6 Vérifier et envoyer (05) | 42 | 33 | 8 | 1 | 9 |
| E07.7 Campagne envoyée (05) | 1 | 7 | 0 | 0 | 0 |
| E12.1 Mes campagnes (06 ; fix-6) | 31 | 30 | 1 | 0 | 3 |
| E18.1 Fiche de campagne de la marque (07) | 19 | 54 | 1 | 0 | 4 |
| E08.1 Fil des campagnes (08) | 16 | 3 | 1 | 0 | 0 |
| E08.2 Fiche de campagne du créateur (08 ; fix-12) | 12 | 16 | 1 | 3 | 0 |
| Aperçu « Ce que voit un créateur » (09) | 13 | 1 | 0 | 0 | 7 |
| **Total** | 307 | 205 | 21 | 9 | 45 |

## Clés gelées (RU-30, base de RUG-T1)
Recopiées sans changement, FR et EN, sous l'écran qui les montre ; texte entier, visible sans geste, jamais « Public » ni « Interne » seul (`modele-secu.md` §1). La déclaration RG85 n'a pas de clé (texte de la base, case décochée à chaque arrivée).
| Clé | Montrée par | Famille |
|---|---|---|
| `campaign:layer.public`, `layer.internal` | commun, E07.1 à E07.5 (une étiquette par bloc, S-1) | Couches (RG110, RG83) |
| `campaign:form.internalNotice` | commun, titre `layer.internal` de chaque C24 | Zone interne |
| `campaign:budget.bandBrand`, `budget.negotiate` | E07.4 ; `budget.negotiate` aussi sur la carte, E18, E08.2, aperçu (S-4) | Commission incluse, aucun montant |
| `campaign:usageRights.warning`, `disclosure.notice` | E08.2, aperçu (RG32, RG40, jamais repliées) | Notices |
| `campaign:application.validationNotice` | E08.2, aperçu, bloc « Pour candidater » (S-4) | Candidature (RG80) |
| `brand-profile:badge.label` | carte C48 (fil, E07.6), E08.2 (S-2, avec sa date) | Badge (RUI-T1) |

## Maquettes non reprises
Déjà arbitrées (P, B, S, `06b` §8) ; aucun de ces textes n'est écrit :
- « sous 1 jour ouvré » et « réponse sous 1 jour ouvré » (E07b S03, S04, E07.7-S03 ; E12 S09, S20 ; E18 S08, S22) : RU-29, D94 ; remplacés par des formules sans chiffre.
- « Public : visible des créateurs une fois la campagne ouverte » (E07a S17, E07c) : clé `layer.public` gelée ; « Visible uniquement par vous et l'équipe INFLUXX, jamais par un créateur » (E07c, E18 S20) : `layer.internal` et `form.internalNotice` gelées ; « Commission incluse, précisée par votre commercial. Les montants se négocient avec lui. » (E07c, E18 S14, S20) : `budget.bandBrand` et `budget.negotiate` gelées.
- « montant à négocier avec votre commercial », « Montant à négocier avec votre commercial INFLUXX. » (E08 S05, S11) : `budget.negotiate` (D48).
- « {prénom I.} · votre commercial INFLUXX » (E18 S23) : aucun nom avant la relation (RU-37, E18-Q2).
- « Votre commercial vous présente les candidatures… », « Les mises en relation arrivent avec la messagerie » (E07.7-S04, E18 S24), « La candidature ouvrira avec la messagerie » (E08.2-S11) : promesses du Lot 4, retirées (F0 Q7, E07-Q25) ; remplacées par `record.noApplication`, `application.validationNotice`, `budget.negotiate`.
- « Voir mon profil de marque » (E07b S05, profil en validation) : pas de lien en `pending_review` (B §3). « Votre commercial a demandé une correction : {champ} » (E18 S21) : le champ n'est pas servi, phrase sans champ.
- « Close », « clos » (E07b, E18 S04, S22, S32) : « Clôturée » partout (E18-Q3). « En relecture » (E18 S22) : « En cours de validation » (E18-Q9). « Closes le {date} » (E18 S11, E08 S05) : « Candidatures closes depuis le {date} » (E18-Q12, RG72).
- « Plus que {n} jours » en un seul gabarit, « Candidatures : plus que {n} jours » : écrit en deux clés (ton d'alerte sous 3 jours).
- Bascule « Aperçu » des étapes 1 et 3 (E07a S18, S19 : « Ce que voit un créateur dans le fil · jamais le budget · Titre de la campagne · Votre résumé public apparaîtra ici… ») : non construite (EC-RUG-B-1).
- Filtres du fil (E08.1-S04, S11 : « Ma thématique », « Mes réseaux », « Aucune campagne ne répond à ces filtres », « Retirer les filtres ») : hors jalon (D87). « Les marques publient de nouvelles campagnes chaque semaine » (E08.1-S12) : invérifiable, `feed.empty.*` gardé (E08-Q8).
- Faits « Vous publiez dans la langue demandée » et « Le réseau demandé est votre réseau principal », « {25} % de votre audience {Instagram} y est » (E08.2-S06) : non servis, une part serait un score (RU-25, D11) ; seuls les faits de thématique et de pays sont écrits (`record.facts.*`).
- Fiche close (E08.2-S12, S13 : « Cette campagne n'accepte plus de candidature », « Closes ») : non construite, réponse unique (RG24, E08-Q5). « Réservée aux profils vérifiés » : aucun champ servi, jamais rendue (S-8).
- « Facultatif, à compléter plus tard ({n}) » (E07a S26) : `wizard.fold`, forme de RUF (AP6, F1). « Candidatures · livraison des contenus · période de publication » (E07c E07.5-S01) : redondant avec la phrase d'étape. « À vérifier : … » (E07c E07.5-S06) : l'ordre et les 12 mois sont des erreurs C19, pas « À vérifier » (P E07-Q11). « Chercher des créateurs en attendant » garde le lien, sans promesse.
- Options de listes de la maquette (types, durées, délais, tailles) : jamais reprises ; `campaign-options.ts` sur les codes servis.

**Textes de maquette contraires à une règle, non arbitrés : à signaler à P, non écrits** (choix le plus sûr, relus à F1) :
| ID | Maquette | Règle | Écrit |
|---|---|---|---|
| EC-RUG-01-1 | « personne d'autre que vous ne le voit avant l'envoi » (E07a S06 ; E12 S19) | RG7 : INFLUXX relit avant de publier (précédent EC-RUF-01-4) | « aucun créateur ne le voit » (`status.draft`, `list.draftHint`) |
| EC-RUG-01-2 | « Vous reprendrez à cette étape » (E07a S11) | RU-32 : reprise à la première étape incomplète | « Vous pourrez reprendre depuis “Mes campagnes” » (`wizard.leaveNotice`) |
| EC-RUG-01-3 | « Un {format} de moins · de plus » (E07a E07.2-S03) | genre grammatical des formats, non traduisible par morceaux (RU-14) | « Diminuer · Augmenter le nombre de {format} » |
| EC-RUG-01-4 | « Choisir une thématique… » (E07a E07.3) | existant et RUF : « Ajouter … » pour les listes à puces | « Ajouter une thématique… » |
| EC-RUG-01-5 | « Voir ce qu'il reste » (P E07-Q15) et « Il manque {n} informations · voir la liste » (maquette S09) | même lien permanent, deux textes | le texte de la maquette (B §1 : « reste à toute largeur ») |
| EC-RUG-01-6 | `refusal.fix` : « …puis soumettez-la de nouveau » | S : `refusal.*` inchangées (RG90) ; S24 de `E07b` : « soumettre » devient « envoyer » | gardée telle quelle ; à aligner à F1 si le fondateur le veut |
| EC-RUG-01-7 | « Voir la fiche complète, comme un créateur » mène à un aperçu dont le bouton est inerte | S-6 : ni commande ni promesse | phrase `preview.inertButton` sans chiffre, ne promet rien de la candidature |

## À constater par les écrans (aucun texte ne le règle)
- **05, E07.6** : la carte C48 montre la date de l'échéance (`feed.card.deadline`), le fil (08) les jours restants (`feed.card.daysLeft*`) : même composant, deux propriétés ; le badge garde sa date (S-2).
- **06, E12.1** : la ligne d'un brouillon ne porte ni « Reprendre » ni « Consulter » (la ligne entière est le lien, E12-Q9) : `list.resume`, `list.view` partent.
- **07, E18.1** : la pause d'INFLUXX sans nom et la pause sans origine servie n'ont aucun bouton ; la barre basse n'est pas dessinée.
- **Limites des lectures** : `creator-view` ne sert aucun commercial, aucun contact, aucun site, aucun nom de fichier ; aucun texte ci-dessous ne les suppose.

## Commun, assistant de campagne (02 ; E07.1 à E07.5)
Cadre C41, enregistrement, états. `{minutes}` : 15, puis la somme des étapes restantes (5, 3, 2, 2, 3 ; table des étapes de A). Le titre de bloc de chaque étape est `layer.public` ; l'encadré interne porte `layer.internal` en titre et `form.internalNotice` en corps (C24).
| Clé | FR | EN | Statut | Note |
|---|---|---|---|---|
| `campaign:form.back` | `Mes campagnes` | `My campaigns` | gardée | retour « ‹ Mes campagnes » ; entrée « Campagnes » de la colonne (EC-RUG-A-2) |
| `campaign:form.backPrefix` | `Retour à` | `Back to` | gardée |  |
| `campaign:form.loading` | `Chargement de votre campagne…` | `Loading your campaign…` | gardée |  |
| `campaign:form.unavailable` | `Nous ne parvenons pas à afficher cette campagne pour le moment. Réessayez dans quelques minutes.` | `We cannot show this campaign right now. Try again in a few minutes.` | gardée |  |
| `campaign:form.retry` | `Réessayer` | `Try again` | gardée |  |
| `campaign:form.stepsLabel` | `Étapes de la campagne` | `Campaign steps` | gardée | nom du repère des segments et de la colonne |
| `campaign:form.stepName` | `{number}. {title}` | `{number}. {title}` | gardée | « 1. L'offre » : récapitulatif de E07.6 et colonne |
| `campaign:wizard.title` | `Création de votre campagne` | `Creating your campaign` | nouvelle | `h1` d'une campagne `draft` |
| `campaign:wizard.completeTitle` | `Compléter votre campagne` | `Complete your campaign` | nouvelle | retour depuis E07.6 (mode correction) |
| `campaign:wizard.correctTitle` | `Corriger votre campagne` | `Correct your campaign` | nouvelle | `h1` d'une campagne `rejected` (E07-Q18) |
| `campaign:wizard.untitled` | `Sans titre` | `Untitled` | nouvelle | nom du brouillon sans titre (tête, colonne) |
| `campaign:status.label.draft` | `Brouillon` | `Draft` | gardée |  |
| `campaign:status.label.rejected` | `À corriger` | `To correct` | gardée | badge C13 « À corriger » (E07-Q18) |
| `campaign:status.draft` | `Brouillon enregistré automatiquement. Aucun créateur ne le voit tant que vous ne l'avez pas envoyé à INFLUXX.` | `Draft saved automatically. No creator sees it until you send it to INFLUXX.` | modifiée | EC-RUG-01-1 ; « soumis » devient « envoyé » |
| `campaign:status.rejected` | `Votre campagne n'a pas été publiée : {reason}` | `Your campaign was not published: {reason}` | gardée | motif en C17 sous la tête ; `{reason}` : `rejection.*` |
| `campaign:status.rejectedNoReason` | `Votre campagne n'a pas été publiée. Corrigez-la, puis envoyez-la de nouveau à INFLUXX.` | `Your campaign was not published. Correct it, then send it to INFLUXX again.` | modifiée | « soumettre » devient « envoyer » |
| `campaign:wizard.progress` | `Étape {step, number} sur {total, number}` | `Step {step, number} of {total, number}` | nouvelle | E07a S04 |
| `campaign:wizard.review` | `Vérification` | `Review` | nouvelle | suite de la jauge sur E07.6 ; ligne de la colonne : `review.title` |
| `campaign:wizard.segment` | `Étape {step, number} : {title}, {state, select, current {en cours} done {faite} gap {à compléter} other {à venir}}` | `Step {step, number}: {title}, {state, select, current {current} done {done} gap {to complete} other {to come}}` | nouvelle | états de B §1 : `current`, `done`, `gap`, `todo` (= `other`) ; E07a S07 |
| `campaign:wizard.totalTime` | `Environ {minutes, number} min au total` | `About {minutes, number} min in all` | nouvelle | E07a S08 |
| `campaign:wizard.timeLeft` | `Environ {minutes, number} min restantes` | `About {minutes, number} min left` | nouvelle |  |
| `campaign:wizard.reviewOnly` | `Plus que la relecture` | `Only the review left` | nouvelle | E07a S08, E07b S02 |
| `campaign:wizard.toComplete` | `{count, plural, one {# étape à compléter} other {# étapes à compléter}}` | `{count, plural, one {# step to complete} other {# steps to complete}}` | nouvelle | méta de la colonne ; absent à 0 |
| `campaign:wizard.toCheck` | `{count, plural, one {Il manque # information} other {Il manque # informations}} · voir la liste` | `{count, plural, one {# detail missing} other {# details missing}} · see the list` | nouvelle | E07.1-S09 ; lien permanent vers E07.6 (EC-RUG-01-5) |
| `campaign:wizard.allFilled` | `Tout est renseigné · voir la liste` | `Everything is filled in · see the list` | nouvelle |  |
| `campaign:wizard.leave` | `Enregistrer et reprendre plus tard` | `Save and finish later` | nouvelle | E07a S10 |
| `campaign:wizard.leaveNotice` | `C'est enregistré. Vous pourrez reprendre depuis « Mes campagnes ».` | `It is saved. You can pick it up again from “My campaigns”.` | nouvelle | EC-RUG-01-2 ; jamais montré sur un échec d'enregistrement |
| `campaign:wizard.leaveAnnounce` | `Votre campagne est enregistrée. Vous pourrez la reprendre plus tard.` | `Your campaign is saved. You can pick it up later.` | nouvelle | annonce C29 |
| `campaign:wizard.previous` | `Précédent` | `Previous` | nouvelle | E07a S14 |
| `campaign:wizard.next` | `Continuer` | `Continue` | nouvelle |  |
| `campaign:wizard.nextTo` | `Continuer : {step}` | `Continue: {step}` | nouvelle |  |
| `campaign:wizard.toReview` | `Vérifier ma campagne` | `Check my campaign` | nouvelle | pied de l'étape 5 |
| `campaign:wizard.backToReview` | `Revenir à la vérification` | `Back to the review` | nouvelle | mode correction venu de E07.6 |
| `campaign:wizard.announceStep` | `Étape {step, number} sur {total, number} : {title}.` | `Step {step, number} of {total, number}: {title}.` | nouvelle | annonce du changement d'étape ; focus sur le `h2` |
| `campaign:wizard.announceGaps` | `Il reste {count, plural, one {# information indispensable} other {# informations indispensables}} à cette étape : vous pourrez y revenir.` | `{count, plural, one {# essential detail is} other {# essential details are}} still missing on this step: you can come back to it.` | nouvelle | compte les seuls codes de `missingRequired` (jamais recalculés) ; annonce C29, E07-Q7 |
| `campaign:wizard.fold` | `Facultatif ({count, number})` | `Optional ({count, number})` | nouvelle | C26 ; forme de RUF (AP6, F1) ; repli ouvert sur lien, erreur ou manque |
| `campaign:form.steps.1.lead` | `Ce que vous proposez, et sur quel produit. Environ {minutes, number} min.` | `What you offer, and for which product. About {minutes, number} min.` | nouvelle | E07a S16 ; `{minutes}` lu de la table des étapes (5) |
| `campaign:form.steps.2.lead` | `Les contenus demandés et ce que vous ferez de ces contenus. Environ {minutes, number} min.` | `The content you ask for and what you will do with it. About {minutes, number} min.` | nouvelle | 3 |
| `campaign:form.steps.3.lead` | `Les créateurs que vous cherchez, par leur audience. Environ {minutes, number} min.` | `The creators you are looking for, through their audience. About {minutes, number} min.` | nouvelle | 2 |
| `campaign:form.steps.4.lead` | `Le produit envoyé, puis votre budget, qui reste entre vous et INFLUXX. Environ {minutes, number} min.` | `The product you send, then your budget, which stays between you and INFLUXX. About {minutes, number} min.` | nouvelle | 2 |
| `campaign:form.steps.5.lead` | `Les dates, dans l'ordre où elles arrivent. Environ {minutes, number} min.` | `The dates, in the order they come. About {minutes, number} min.` | nouvelle | 3 |
| `campaign:save.saving` | `Enregistrement…` | `Saving…` | gardée |  |
| `campaign:save.failedTitle` | `Votre saisie n'est pas encore enregistrée` | `Your entry is not saved yet` | gardée |  |
| `campaign:save.failedText` | `Elle reste dans cette page : vous pouvez continuer. Une nouvelle tentative a lieu dans quelques secondes.` | `It stays on this page: you can carry on. A new attempt is made in a few seconds.` | gardée |  |
| `campaign:save.retryNow` | `Réessayer maintenant` | `Try again now` | gardée |  |
| `campaign:save.idle` | `Enregistré automatiquement` | `Saved automatically` | modifiée | pied C25 ; E07a S12 |
| `campaign:save.saved` | `Enregistré à {time}` | `Saved at {time}` | modifiée |  |
| `campaign:save.retry` | `Non enregistré — nouvelle tentative dans 5 s` | `Not saved — trying again in 5 s` | modifiée | annoncé par C25 |
| `campaign:save.done` | `Enregistré` | `Saved` | nouvelle | statut court sous 768 px |
| `campaign:save.recovered` | `Modifications enregistrées.` | `Changes saved.` | nouvelle | annonce : réussite après un échec |
| `campaign:field.optional` | `facultatif` | `optional` | gardée |  |
| `campaign:field.characters` | `{count, number} / {max, number} caractères` | `{count, number} / {max, number} characters` | gardée |  |
| `campaign:field.quantity` | `Quantité` | `Quantity` | gardée |  |
| `campaign:field.network` | `Réseau` | `Network` | gardée |  |
| `campaign:field.format` | `Format` | `Format` | gardée |  |
| `campaign:layer.public` | `Publié : visible des créateurs.` | `Published: visible to creators.` | gelée RU-30 | titre de chaque bloc public des étapes 1, 2, 3, 5 et du bloc produit de 4 (C14 `wrap`, `aria-describedby`) |
| `campaign:layer.internal` | `Interne : jamais publié.` | `Internal: never published.` | gelée RU-30 | titre de chaque C24 (référence, valeur du produit, devise, tranche) |
| `campaign:form.internalNotice` | `Cet encart n'est jamais publié : seuls vous et votre commercial INFLUXX le voient.` | `This box is never published: only you and your INFLUXX account manager see it.` | gelée RU-30 | corps de chaque C24 |
| `campaign:fieldErrors.required` | `À renseigner ou à corriger avant d'envoyer la campagne.` | `To fill in or correct before sending the campaign.` | modifiée | « soumettre » devient « envoyer » |
| `account:offline` | `Vous êtes hors ligne. Reconnectez-vous à Internet pour enregistrer vos modifications.` | `You are offline. Reconnect to the Internet to save your changes.` | gardée | C17 en tête du cadre (B §7) |
| `campaign:form.step` | `Étape {step} sur {total}` | `Step {step} of {total}` | retirée | 02 : remplacée par `wizard.progress` |
| `campaign:form.stepMissing` | `{count, plural, =0 {tout est renseigné} one {# information à compléter} other {# informations à compléter}}` | `{count, plural, =0 {everything is filled in} one {# piece of information to complete} other {# pieces of information to complete}}` | retirée | 02 : remplacée par `wizard.toComplete`, `wizard.toCheck` |
| `campaign:form.previous` | `Étape précédente` | `Previous step` | retirée | 02 : remplacée par `wizard.previous` |
| `campaign:form.next` | `Étape suivante` | `Next step` | retirée | 02 : remplacée par `wizard.next` |
| `campaign:form.intro` | `Une campagne est l'offre que vous proposez à des créateurs. Commencez par l'essentiel : le reste se complète plus tard, tout est enregistré au fur et à mesure.` | `A campaign is the offer you make to creators. Start with the essentials: the rest can be completed later, everything is saved as you go.` | retirée | 02 : phrase d'accueil sans équivalent dans la maquette |
| `campaign:form.newTitle` | `Nouvelle campagne` | `New campaign` | retirée | 02 : remplacée par `wizard.title` |
| `campaign:form.errorsTitle` | `À corriger dans cette étape` | `To correct in this step` | retirée | 02 : `StepErrors` remplacé par C19 sous le champ (E07-Q7) |
| `campaign:form.steps.1.question` | `Qu'est-ce que vous proposez, et sur quoi ?` | `What are you offering, and what is it about?` | retirée |  |
| `campaign:form.steps.2.question` | `Qu'est-ce que le créateur doit produire, et qu'en ferez-vous ?` | `What must the creator produce, and what will you do with it?` | retirée |  |
| `campaign:form.steps.3.question` | `Quelle audience visez-vous ?` | `Which audience are you aiming at?` | retirée |  |
| `campaign:form.steps.4.question` | `Combien payez-vous par créateur, commission INFLUXX incluse ?` | `How much do you pay per creator, INFLUXX commission included?` | retirée |  |
| `campaign:form.steps.5.question` | `Quand, et que doit envoyer un créateur ?` | `When, and what must a creator send?` | retirée |  |
| `campaign:form.locked` | `Cette campagne n'est plus modifiable : elle est en cours d'examen ou déjà publiée.` | `This campaign can no longer be edited: it is under review or already published.` | retirée | 07 : avec la fiche transitoire (campagne figée = E18) |

Gardées sans changement, valeurs aux locales : `campaign:form.steps.1.title` (1) ; `campaign:form.steps.2.title` (1) ; `campaign:form.steps.3.title` (1) ; `campaign:form.steps.4.title` (1) ; `campaign:form.steps.5.title` (1). Titres d'étape (E07a S16), FR et EN de la maquette ; `form.steps.n.question` part.

Gardées sans changement, valeurs aux locales : `campaign:form.blocks.identification` (1) ; `campaign:form.blocks.product` (1) ; `campaign:form.blocks.internal` (1) ; `campaign:form.blocks.deliverables` (1) ; `campaign:form.blocks.rights` (1) ; `campaign:form.blocks.review` (1) ; `campaign:form.blocks.audience` (1) ; `campaign:form.blocks.remuneration` (1) ; `campaign:form.blocks.calendar` (1) ; `campaign:form.blocks.application` (1). Titres de bloc : l'écran qui n'en garde plus un le retire avec son dernier appelant ; `form.blocks.internal` ne dit jamais « visible d'un créateur » (S §1).

Gardées sans changement, valeurs aux locales : `campaign:fieldErrors.invalid` (1) ; `campaign:fieldErrors.unknown` (1) ; `campaign:fieldErrors.tooLong` (1) ; `campaign:fieldErrors.duplicate` (1) ; `campaign:fieldErrors.formatNetworkMismatch` (1) ; `campaign:fieldErrors.ugcRequiresRights` (1) ; `campaign:fieldErrors.giftRequiresProduct` (1) ; `campaign:fieldErrors.notApplicable` (1) ; `campaign:fieldErrors.dateOrder` (1) ; `campaign:fieldErrors.windowTooLong` (1). Erreurs C19 sous le champ (E07-Q7).

Gardées sans changement, valeurs aux locales : `campaign:errors.contactInText` (1) ; `campaign:errors.linkInText` (1) ; `campaign:errors.amountInText` (1) ; `campaign:errors.datesOrder` (1). `errors.datesOrder` : `{first}` et `{second}` sont les noms des deux dates.

## E07.1 L'offre (02)
Titres, aide et minimums par champ. Les minimums sont ceux du domaine (`limits.ts` : 10, 120, 300, 20 caractères), lus et passés en paramètre ICU, jamais ceux de la maquette (P E07-Q10).
| Clé | FR | EN | Statut | Note |
|---|---|---|---|---|
| `campaign:field.choose` | `Choisir…` | `Choose…` | nouvelle | listes déroulantes (type, catégorie, durée, délai…) |
| `campaign:field.minLength` | `Au moins {min, number} caractères.` | `At least {min, number} characters.` | nouvelle | après l'aide du titre, du résumé, du brief et du produit ; `{min}` du domaine |
| `campaign:fields.title.label` | `Titre de la campagne` | `Campaign title` | gardée |  |
| `campaign:fields.title.help` | `Décrivez l'offre, pas la marque : votre nom figure déjà sur votre profil. Ni montant, ni coordonnée, ni lien.` | `Describe the offer, not the brand: your name is already on your profile. No amount, contact detail or link.` | gardée | aucun montant, coordonnée ni lien : garde de RG21 |
| `campaign:fields.campaignType.label` | `Type de campagne` | `Campaign type` | gardée |  |
| `campaign:fields.publicSummary.label` | `Résumé public` | `Public summary` | gardée |  |
| `campaign:fields.publicSummary.help` | `Ce que vous cherchez, pour qui et sur quel réseau. C'est le seul texte lu avant d'ouvrir la campagne.` | `What you are looking for, for whom and on which network. It is the only text read before the campaign is opened.` | gardée |  |
| `campaign:fields.brief.label` | `Brief détaillé` | `Detailed brief` | gardée |  |
| `campaign:fields.brief.help` | `Le contexte, les attentes créatives, le ton, ce qui doit apparaître et ce qui est laissé libre.` | `The context, the creative expectations, the tone, what must appear and what is left free.` | gardée |  |
| `campaign:fields.productDescription.label` | `Produit ou service concerné` | `Product or service concerned` | gardée |  |
| `campaign:fields.productDescription.help` | `Un créateur juge une campagne sur le produit, pas sur un secteur.` | `A creator judges a campaign on the product, not on a sector.` | gardée |  |
| `campaign:fields.productSector.label` | `Catégorie du produit` | `Product category` | gardée |  |
| `campaign:fields.keyMessages.label` | `Messages clés` | `Key messages` | gardée |  |
| `campaign:fields.keyMessages.help` | `Jusqu'à {items, number} phrases de {min, number} à {max, number} caractères.` | `Up to {items, number} sentences of {min, number} to {max, number} characters.` | modifiée | E07a S27 ; bornes du domaine ; facultatif (repli) |
| `campaign:field.keyMessageLabel` | `Message clé {number}` | `Key message {number}` | gardée |  |
| `campaign:field.addKeyMessage` | `Ajouter un message clé` | `Add a key message` | gardée |  |
| `campaign:field.removeKeyMessage` | `Retirer le message clé {number}` | `Remove key message {number}` | gardée |  |
| `campaign:field.keyMessageLimit` | `{max} messages au plus` | `{max} messages at most` | gardée |  |
| `campaign:fields.restrictions.label` | `Interdits et points de vigilance` | `Prohibitions and points of attention` | gardée |  |
| `campaign:fields.restrictions.help` | `Ce que vous refusez de voir : termes interdits, concurrents à ne pas citer, allégations à ne pas faire. Jamais un critère sur la personne du créateur.` | `What you refuse to see: forbidden terms, competitors not to be named, claims not to be made. Never a criterion about the creator as a person.` | gardée | la maquette (« concurrents, alcool, conduite… ») perdrait la garde « jamais un critère sur la personne du créateur » (RG21) |
| `campaign:fields.internalReference.label` | `Référence interne` | `Internal reference` | gardée |  |
| `campaign:fields.internalReference.help` | `Votre code de projet ou de bon de commande, pour vous y retrouver. Elle n'est jamais publiée.` | `Your project or purchase-order code, to tell your campaigns apart. It is never published.` | modifiée | dans le C24 ; jamais « visible d'un créateur » (S §1) |

Gardées sans changement, valeurs aux locales : `campaign:campaign_type.*` (7). Les sept types servis ; jamais ceux de la maquette.

Photos de la campagne (fix-11, D99) : clés `campaign:photos.*`, toutes nouvelles, aucune gelée ; le pli de l'étape 1 compte une entrée de plus (`wizard.fold` à 4). *fix-13 (2026-12-09) : les photos sortent du pli, juste après le résumé public, titre suivi de `campaign:field.optional` ; le pli revient à 3.*
| Clé | FR | EN | Statut | Note |
|---|---|---|---|---|
| `campaign:photos.title` | `Photos de la campagne` | `Campaign photos` | nouvelle (fix-11) | étiquette du groupe, après le résumé public, suivie de « (facultatif) » (fix-13) |
| `campaign:photos.notice` | `Les photos sont examinées avec la campagne par l'équipe INFLUXX. N'y montrez ni coordonnées ni prix.` | `The photos are reviewed with the campaign by the INFLUXX team. Show no contact details and no price in them.` | nouvelle (fix-11) | RG45, D78 ; lue par la tuile de dépôt |
| `campaign:photos.help` | `PNG, JPEG ou WebP, 8 Mo au plus, 320 px au moins sur le plus grand côté. Les informations cachées du fichier (lieu, appareil) sont retirées au dépôt.` | `PNG, JPEG or WebP, 8 MB at most, 320 px at least on the longest side. The hidden information of the file (place, device) is removed on upload.` | nouvelle (fix-11), modifiée (fix-13) | formats et retrait des métadonnées ; « Facultatif. » retiré, dit par le titre |
| `campaign:photos.count` | `{count, plural, =0 {Aucune photo déposée} one {# photo déposée} other {# photos déposées}} sur 3` | `{count, plural, =0 {No photo uploaded} one {# photo uploaded} other {# photos uploaded}} of 3` | nouvelle (fix-11) | trois au plus (D99) |
| `campaign:photos.full` | `Vous avez déposé 3 photos, le maximum : retirez-en une pour en changer.` | `You have uploaded 3 photos, the maximum: remove one to change it.` | nouvelle (fix-11) | tuile absente à trois |
| `campaign:photos.add / uploading / imageLoading` | `Déposer une photo / Envoi… / Chargement de la photo…` | `Upload a photo / Sending… / Loading the photo…` | nouvelle (fix-11) | tuile, état du dépôt, image en lecture |
| `campaign:photos.thumb / item / state.stored` | `Photo {position}, {state} / Photo {position} / Déposée` | `Photo {position}, {state} / Photo {position} / Uploaded` | nouvelle (fix-11) | nom accessible de la vignette, titre du dialogue C27 ; aucun nom de fichier |
| `campaign:photos.removeNamed / removeNow / removeConfirm / removeKeep / removeKeepNamed / short.remove` | `Retirer la photo {position} / … maintenant / Retirer ? / Garder / Garder la photo {position} / Retirer` | `Remove photo {position} / … now / Remove? / Keep / Keep photo {position} / Remove` | nouvelle (fix-11) | retrait en deux gestes, comme un visuel du portfolio |
| `campaign:photos.close / retry` | `Fermer / Réessayer le dépôt` | `Close / Try the upload again` | nouvelle (fix-11) | seul un service muet laisse le même fichier à renvoyer |
| `campaign:photos.status.uploaded / status.removed` | `Photo déposée. / Photo retirée.` | `Photo uploaded. / Photo removed.` | nouvelle (fix-11) | annonce polie C29 |
| `campaign:photos.errors.*` | `12 clés : empty, tooLarge, unsupported_type, undecodable, too_many_pixels, too_small, output_too_large, quota, campaign_photos_full, campaign_not_editable, conflict, unavailable` | `les 12 mêmes` | nouvelle (fix-11) | les motifs d'un visuel (T9.4) et les deux conflits de 0340 |
| `campaign:photos.recapLabel / recapCount` | `Photos / {count, plural, one {# photo} other {# photos}}` | `Photos / {count, plural, one {# photo} other {# photos}}` | nouvelle (fix-11) | E07.6 : ligne de l'étape 1, omise sans photo |

## E07.2 Le travail attendu (03)
Un `fieldset` par réseau coché ; le groupe « Contenus livrés à la marque » (UGC) en dernier. Forme par le nombre de choix servis (B §2) : radios C21 de 4 à 6, liste au-delà ; libellés courts de E07-Q3 pour les droits d'usage (`usage_right.*` garde ses phrases longues, lues par E18, E08.2 et l'aperçu).
| Clé | FR | EN | Statut | Note |
|---|---|---|---|---|
| `campaign:fields.deliverables.label` | `Livrables` | `Deliverables` | gardée |  |
| `campaign:fields.deliverables.help` | `Cochez un réseau, puis indiquez le nombre de contenus par format. Les formats UGC (vidéo, photo) sont livrés à la marque, qui les diffuse elle-même.` | `Tick a network, then give the number of pieces of content per format. UGC formats (video, photo) are delivered to the brand, which publishes them itself.` | modifiée | E07.2-S01 ; la phrase sur l'UGC est gardée (RG16) |
| `campaign:fields.deliverables.ugcGroup` | `Contenus livrés à la marque` | `Content delivered to the brand` | nouvelle | groupe UGC, visible dès un réseau coché ou un format UGC choisi (E07-Q6) |
| `campaign:fields.deliverables.hiddenKept` | `Formats {network} masqués, gardés tant que la page reste ouverte.` | `{network} formats hidden, kept while this page stays open.` | nouvelle | annonce d'un réseau décoché ; ne promet aucune mémoire après rechargement (E07-Q6) |
| `campaign:fields.deliverables.noNetwork` | `Cochez d'abord un réseau pour choisir les formats.` | `Tick a network first to choose the formats.` | nouvelle | aide C18, sans erreur avant l'examen |
| `campaign:field.quantityLess` | `Diminuer le nombre de {format}` | `Decrease the number of {format}` | nouvelle | EC-RUG-01-3 ; nom accessible du − |
| `campaign:field.quantityMore` | `Augmenter le nombre de {format}` | `Increase the number of {format}` | nouvelle | nom accessible du + |
| `campaign:fields.usageRights.label` | `Droits d'usage demandés` | `Usage rights requested` | gardée |  |
| `campaign:usage_right_short.none` | `Aucun` | `None` | nouvelle | E07-Q3, libellé court (maquette : « Aucun ») |
| `campaign:usage_right_short.organic_repost` | `Republication sur vos comptes` | `Republication on your accounts` | nouvelle | maquette : « Republication sur vos réseaux » |
| `campaign:usage_right_short.paid_whitelisting` | `Publicité depuis le compte du créateur` | `Advertising from the creator's account` | nouvelle | maquette : « Publicité sponsorisée » (trop vague pour RG38) |
| `campaign:usage_right_short.media_buy` | `Achat média` | `Media buy` | nouvelle | la phrase longue `usage_right.media_buy` suit en aide de la radio |
| `campaign:fields.usageRightsDuration.label` | `Durée des droits d'usage` | `Duration of the usage rights` | gardée |  |
| `campaign:fields.usageRightsTerritoryScope.label` | `Territoire des droits d'usage` | `Territory of the usage rights` | gardée |  |
| `campaign:fields.usageRightsTerritories.label` | `Pays des droits d'usage` | `Countries of the usage rights` | gardée |  |
| `campaign:fields.usageRightsTerritories.add` | `Ajouter un pays…` | `Add a country…` | gardée |  |
| `campaign:fields.exclusivity.label` | `Exclusivité sectorielle demandée` | `Sector exclusivity requested` | gardée |  |
| `campaign:fields.contentReviewDelay.label` | `Délai de validation des contenus` | `Time to review the content` | gardée |  |
| `campaign:fields.contentReviewDelay.help` | `Vous vous engagez à répondre sous ce délai. INFLUXX ne reçoit et ne valide aucun livrable.` | `You commit to answer within this time. INFLUXX does not receive or validate any deliverable.` | gardée | dit que INFLUXX ne reçoit aucun livrable ; la phrase de la maquette ne le dit pas |
| `campaign:field.line` | `Ligne {number}` | `Line {number}` | retirée | 03 : avec `DeliverablesField` |
| `campaign:field.addLine` | `Ajouter un livrable` | `Add a deliverable` | retirée | 03 |
| `campaign:field.removeLine` | `Retirer le livrable {number}` | `Remove deliverable {number}` | retirée | 03 |
| `campaign:field.lineLimit` | `{max} lignes au plus` | `{max} lines at most` | retirée | 03 |

Gardées sans changement, valeurs aux locales : `campaign:usage_right.*` (4). Phrases longues : aide de chaque radio, lignes de E18, E08.2 et aperçu.

Gardées sans changement, valeurs aux locales : `campaign:usage_duration.*` (5) ; `campaign:usage_territory.*` (2). Libellés déjà courts.

Gardées sans changement, valeurs aux locales : `brand-profile:exclusivity.*` (4). Vocabulaire du profil de marque (RG42, une liste), quatre valeurs servies.

Gardées sans changement, valeurs aux locales : `campaign:review_delay.*` (3)

## E07.3 Pour qui (03)
Listes à puces C23 (pays, langues, thématiques), tailles, âges, genre. Description de l'audience, jamais du créateur (RG21, RG110).
| Clé | FR | EN | Statut | Note |
|---|---|---|---|---|
| `campaign:fields.audienceCountries.label` | `Pays visés` | `Countries aimed at` | gardée |  |
| `campaign:fields.audienceCountries.help` | `Les pays où vit l'audience que vous visez. Cela décrit l'audience, jamais le créateur.` | `The countries where the audience you aim at lives. It describes the audience, never the creator.` | gardée |  |
| `campaign:fields.audienceCountries.add` | `Ajouter un pays…` | `Add a country…` | gardée |  |
| `campaign:fields.audienceLanguages.label` | `Langues de publication attendues` | `Languages of publication expected` | gardée |  |
| `campaign:fields.audienceLanguages.add` | `Ajouter une langue…` | `Add a language…` | gardée |  |
| `campaign:fields.audienceTopics.label` | `Thématiques visées` | `Topics aimed at` | gardée |  |
| `campaign:fields.audienceTopics.add` | `Ajouter une thématique…` | `Add a topic…` | nouvelle | EC-RUG-01-4 |
| `campaign:field.add` | `Ajouter` | `Add` | nouvelle | bouton de C23 |
| `campaign:field.remove` | `Retirer {label}` | `Remove {label}` | nouvelle | « × » de C23 et de C46, zone de 44 px |
| `campaign:field.removed` | `Retiré : {label}.` | `Removed: {label}.` | nouvelle | annonce de C23 |
| `campaign:field.selected` | `Choix retenus` | `Your choices` | nouvelle |  |
| `campaign:field.limit` | `{max, plural, one {# choix au maximum} other {# choix au maximum}}` | `Up to {max}` | nouvelle |  |
| `campaign:field.limitReached` | `Maximum atteint : retirez un choix pour en ajouter un autre.` | `Limit reached: remove a choice to add another.` | nouvelle | plafond de C23 |
| `campaign:field.indifferent` | `Indifférent` | `No preference` | nouvelle | genre : sans choix, indifférent |
| `campaign:field.clearChoice` | `Effacer mon choix` | `Clear my choice` | gardée |  |
| `campaign:fields.audienceBands.label` | `Taille d'audience souhaitée` | `Audience size wished` | gardée |  |
| `campaign:fields.audienceBands.help` | `En tranches, jamais un nombre exact.` | `As bands, never an exact number.` | gardée |  |
| `campaign:fields.audienceAgeBands.label` | `Tranches d'âge de l'audience` | `Age bands of the audience` | gardée |  |
| `campaign:fields.audienceAgeBands.help` | `Aucune tranche en dessous de 18 ans : INFLUXX n'ouvre pas ce sujet.` | `No band under 18: INFLUXX does not open this subject.` | gardée | aucune tranche sous 18 ans |
| `campaign:fields.audienceGender.label` | `Répartition de genre de l'audience` | `Gender split of the audience` | gardée |  |
| `campaign:fields.audienceGender.help` | `Facultatif. Elle décrit l'audience, jamais le créateur ; sans choix, elle est indifférente.` | `Optional. It describes the audience, never the creator; without a choice, it is no preference.` | gardée |  |
| `campaign:form.blocks.audienceMore` | `Précisions facultatives` | `Optional details` | retirée | 03 : remplacée par `wizard.fold` |

Gardées sans changement, valeurs aux locales : `campaign:audience_band.*` (5) ; `campaign:age_band.*` (4) ; `campaign:audience_gender.*` (3)

## E07.4 Le budget (04)
Produit envoyé (bloc public), nature de la rémunération et nombre de créateurs (publics, S-1, RG98 : hors C24, sous `layer.public`), puis le C24 « Interne » : devise, valeur du produit, tranche (D78, RU-31). Aucun montant côté créateur ; la maquette « Commission incluse… » n'est pas reprise.
| Clé | FR | EN | Statut | Note |
|---|---|---|---|---|
| `campaign:field.yes` | `Oui` | `Yes` | nouvelle |  |
| `campaign:field.no` | `Non` | `No` | nouvelle |  |
| `campaign:fields.productIsSent.label` | `Un produit est-il envoyé au créateur ?` | `Is a product sent to the creator?` | gardée |  |
| `campaign:fields.creatorKeepsProduct.label` | `Le créateur conserve-t-il le produit ?` | `Does the creator keep the product?` | gardée |  |
| `campaign:fields.creatorKeepsProduct.help` | `Un produit à rendre n'est pas une rémunération.` | `A product to be returned is not a payment.` | gardée |  |
| `campaign:fields.shippingCostsBorneBy.label` | `Frais d'envoi et de retour` | `Shipping and return costs` | gardée |  |
| `campaign:fields.productValueBand.label` | `Valeur du produit envoyé` | `Value of the product sent` | gardée |  |
| `campaign:fields.productValueBand.help` | `En tranche, jamais une valeur exacte. Seul votre commercial INFLUXX la voit.` | `As a band, never an exact value. Only your INFLUXX account manager sees it.` | gardée | relue : jamais « visible d'un créateur » (S §1) |
| `campaign:fields.currency.label` | `Devise de la campagne` | `Campaign currency` | gardée |  |
| `campaign:fields.currency.help` | `Une seule devise pour toute la campagne : elle sert à la valeur du produit et au budget.` | `One currency for the whole campaign: it serves the value of the product and the budget.` | gardée |  |
| `campaign:fields.remunerationKind.label` | `Nature de la rémunération` | `Nature of the compensation` | gardée |  |
| `campaign:fields.budgetBand.label` | `Tranche de budget par créateur` | `Budget band per creator` | gardée |  |
| `campaign:budget.bandBrand` | `Tranche de budget par créateur : ce que vous payez au total, commission INFLUXX incluse. Seul votre commercial INFLUXX la voit.` | `Budget band per creator: the total amount you pay, INFLUXX commission included. Only your INFLUXX account manager sees it.` | gelée RU-30 | dans le C24 ; remplace « Commission incluse, précisée par votre commercial. Les montants se négocient avec lui. » |
| `campaign:budget.negotiate` | `À négocier avec votre commercial.` | `To be negotiated with your account manager.` | gelée RU-30 | aussi sur la carte, E18, E08.2, aperçu (S-4) |
| `campaign:budget.internalPilot` | `Votre budget n'est jamais publié : seul votre commercial INFLUXX le voit.` | `Your budget is never published: only your INFLUXX account manager sees it.` | gardée | relue : « n'est jamais publié » (S §1) |
| `campaign:budget.giftOnly` | `Dotation seule : aucune tranche de budget n'est demandée. La valeur du produit se renseigne à l'étape 1.` | `Gifted product only: no budget band is asked. The value of the product is entered in step 1.` | gardée | C17 information à la place de la tranche (dotation seule) |
| `campaign:budget.chooseCurrency` | `Choisissez d'abord la devise.` | `Choose the currency first.` | gardée | aide liée à la liste désactivée |
| `campaign:fields.creatorsWanted.label` | `Nombre de créateurs recherchés` | `Number of creators wanted` | gardée |  |
| `campaign:fields.creatorsWanted.help` | `De {min} à {max}. Au-delà, un accompagnement commercial est plus adapté.` | `From {min} to {max}. Beyond that, a sales-assisted engagement fits better.` | gardée |  |
| `campaign:budget.creatorSees` | `Un créateur voit la nature de la rémunération, suivie de la mention ci-dessous. Aucun montant ni aucune tranche ne lui est montré.` | `A creator sees the nature of the compensation, followed by the line below. No amount and no band is shown to them.` | retirée | 04 : bloc « Ce que voit un créateur » retiré (RG102) |
| `campaign:budget.noNature` | `Choisissez la nature de la rémunération : elle s'affichera ici.` | `Choose the nature of the compensation: it will show here.` | retirée | 04 |
| `campaign:budget.creatorNature` | `Rémunération : {kind}` | `Compensation: {kind}` | retirée | 04 |
| `campaign:form.blocks.creatorSees` | `Ce que voit un créateur` | `What a creator sees` | retirée | 04 |

Gardées sans changement, valeurs aux locales : `campaign:shipping.*` (2)

Gardées sans changement, valeurs aux locales : `campaign:remuneration.*` (4)

Gardées sans changement, valeurs aux locales : `campaign:price_band.*` (10). Tranches par libellé, `{currency}` en paramètre : aucune arithmétique (RUG-T7).

## E07.5 Calendrier et candidature (04)
Dates par C47 ; ordre (RG70) et 12 mois (RG74) en erreur C19 liée au champ ; date passée (RG71) en avertissement non bloquant, refusée à l'examen (P E07-Q11). Un seul message à la fois sous la date fautive.
| Clé | FR | EN | Statut | Note |
|---|---|---|---|---|
| `campaign:fields.applicationsCloseOn.label` | `Date limite de candidature` | `Application deadline` | gardée |  |
| `campaign:fields.applicationsCloseOn.help` | `Après cette date, la campagne n'accepte plus de candidature, mais reste lisible.` | `After this date the campaign no longer accepts applications, but stays readable.` | gardée |  |
| `campaign:fields.contentDueOn.label` | `Date de livraison des contenus` | `Content delivery date` | gardée | « facultatif » par `field.optional` ; E07c E07.5-S03 |
| `campaign:fields.contentDueOn.help` | `Recommandé : ce que le créateur doit tenir. Elle suit la date limite de candidature.` | `Recommended: what the creator must meet. It follows the application deadline.` | gardée |  |
| `campaign:fields.startsOn.label` | `Début de la période de publication` | `Start of the publication period` | gardée |  |
| `campaign:fields.startsOn.help` | `Elle suit la livraison des contenus.` | `It follows the content delivery.` | gardée |  |
| `campaign:fields.endsOn.label` | `Fin de la période de publication` | `End of the publication period` | gardée |  |
| `campaign:fields.endsOn.help` | `La période de publication dure 12 mois au plus.` | `The publication period lasts 12 months at most.` | gardée |  |
| `campaign:field.dateFormat` | `jj/mm/aaaa` | `dd/mm/yyyy` | nouvelle | gabarit du champ ; EN dd/mm/yyyy (D25) |
| `campaign:errors.dateFormat` | `Écrivez la date au format {format}, par exemple {example}.` | `Write the date as {format}, for example {example}.` | nouvelle | erreur de format ; `{format}` : `field.dateFormat` |
| `campaign:errors.datePast` | `Cette date est déjà passée : la campagne sera refusée à l'examen si elle n'est pas corrigée.` | `This date has already passed: the campaign will be refused at review unless it is corrected.` | nouvelle | avertissement, non bloquant (RG71) |
| `campaign:field.datePicker.open` | `Choisir la date : {label}` | `Choose the date: {label}` | nouvelle (fix-3) | nom du bouton calendrier ; `{label}` : libellé du champ |
| `campaign:field.datePicker.previousMonth` | `Mois précédent` | `Previous month` | nouvelle (fix-3) | flèche du dialogue |
| `campaign:field.datePicker.nextMonth` | `Mois suivant` | `Next month` | nouvelle (fix-3) | flèche du dialogue |
| `campaign:field.datePicker.today` | `aujourd'hui` | `today` | nouvelle (fix-3) | dit au lecteur d'écran avec l'anneau |
| `campaign:field.datePicker.selected` | `date choisie` | `selected date` | nouvelle (fix-3) | dit au lecteur d'écran avec le disque |
| `campaign:field.datePicker.cancel` | `Annuler` | `Cancel` | nouvelle (fix-3) | ferme sans choisir |
| `campaign:fields.requestedItems.label` | `Éléments que vous aimeriez trouver dans une candidature` | `Items you would like to find in an application` | gardée |  |
| `campaign:fields.requestedItems.help` | `Facultatif. Ils orientent le créateur, sans ajouter ni retirer de champ à sa candidature.` | `Optional. They guide the creator, and add or remove no field of their application.` | gardée | dit que les éléments n'ajoutent aucun champ à la candidature (RG77) |
| `campaign:fields.maxApplications.label` | `Plafond de candidatures` | `Ceiling of applications` | gardée |  |
| `campaign:fields.maxApplications.help` | `Facultatif, de {min} à {max}. Une fois atteint, la campagne n'accepte plus de candidature ; le nombre reçu n'est jamais montré aux créateurs.` | `Optional, from {min} to {max}. Once reached, the campaign no longer accepts applications; the number received is never shown to creators.` | gardée | dit que le nombre reçu n'est jamais montré aux créateurs (RG82) |

Gardées sans changement, valeurs aux locales : `campaign:requested_item.*` (4). Quatre cases C21, liste fermée, jamais de texte libre (P E07-Q4).

## E07.6 Vérifier et envoyer (05)
Ordre : tête, notice D86, manques C20, carte, récapitulatif, déclaration RG85 (si sensible, case jamais cochée), actions. La carte vient de `creator-view` seul (S-5) ; sans marque publiée : plaque en tirets et nom neutre. « Envoyer » toujours actif ; profil non publié : remplacé par la notice D86. La déclaration RG85 n'a pas de clé (texte de la base). Aucun délai chiffré.
| Clé | FR | EN | Statut | Note |
|---|---|---|---|---|
| `campaign:review.title` | `Vérifier et envoyer` | `Review and send` | nouvelle | `h1` et ligne de la colonne ; E07b S03 |
| `campaign:review.lead` | `Relisez votre campagne. Un commercial INFLUXX la relit avant de l'ouvrir aux créateurs.` | `Read your campaign through. An INFLUXX account manager reviews it before it opens to creators.` | nouvelle | sans « sous 1 jour ouvré » (RU-29) |
| `campaign:review.profile.unpublished` | `Vous pourrez faire valider cette campagne une fois votre profil publié.` | `You will be able to have this campaign validated once your profile is published.` | nouvelle | D86 (3) ; `draft`, `rejected` : C17 avertissement, avec le lien ci-dessous |
| `campaign:review.profile.complete` | `Compléter mon profil de marque` | `Complete my brand profile` | nouvelle | lien C11 vers les manques du profil |
| `campaign:review.profile.pending` | `Votre profil de marque est en cours de validation. Vous pourrez faire valider cette campagne une fois votre profil publié.` | `Your brand profile is being reviewed. You will be able to have this campaign validated once your profile is published.` | nouvelle | `pending_review` : C17 information, sans lien, sans délai |
| `campaign:review.profile.suspended` | `Votre profil de marque n'est pas publié pour le moment : cette campagne ne peut pas être envoyée.` | `Your brand profile is not published for now: this campaign cannot be sent.` | nouvelle | `suspended` : neutre, ni motif ni lien |
| `campaign:publish.profileRequired` | `Publiez votre profil de marque avant d'envoyer une campagne.` | `Publish your brand profile before sending a campaign.` | modifiée | refus du serveur (course) : C17 erreur au-dessus des actions, puis la notice D86 |
| `campaign:review.missing` | `{count, plural, one {Il manque # information} other {Il manque # informations}} pour envoyer votre campagne` | `{count, plural, one {# detail is} other {# details are}} missing to send your campaign` | nouvelle | C20 permanent ; E07b S06 |
| `campaign:review.missingAnnounce` | `{count, plural, one {Il manque # information} other {Il manque # informations}} pour envoyer votre campagne.` | `{count, plural, one {# detail is} other {# details are}} missing to send your campaign.` | nouvelle | annonce C29 au clic sur « Envoyer » |
| `campaign:review.missingItem` | `Étape {step, number} — {field}` | `Step {step, number} — {field}` | nouvelle | un lien par champ ; `{field}` : `fields.*.label` ; ordre servi intact |
| `campaign:review.card.title` | `Ce que voit un créateur dans le fil` | `What a creator sees in the feed` | nouvelle | titre de la région de la carte |
| `campaign:review.card.link` | `Voir la fiche complète, comme un créateur` | `See the full record, as a creator does` | nouvelle | même adresse que la carte (`?from=verifier`) |
| `campaign:review.brandPlaceholder` | `Votre marque` | `Your brand` | nouvelle | nom neutre sans marque publiée ; jamais « Marque inconnue » |
| `campaign:feed.card.deadline` | `Candidatures jusqu'au {date}` | `Applications until {date}` | modifiée | E07b S09 ; remplace « Candidatures avant le {date} » |
| `campaign:feed.card.productSent` | `produit envoyé` | `product sent` | nouvelle | ligne des contenus de C48 |
| `campaign:feed.card.daysLeft` | `{days, plural, =0 {Candidatures : dernier jour} one {Candidatures : # jour} other {Candidatures : # jours}}` | `{days, plural, =0 {Applications: last day} one {Applications: # day} other {Applications: # days}}` | nouvelle | fil (08) ; E08.1-S08 |
| `campaign:feed.card.daysLeftSoon` | `{days, plural, =0 {Candidatures : dernier jour} one {Candidatures : plus qu'un jour} other {Candidatures : plus que # jours}}` | `{days, plural, =0 {Applications: last day} one {Applications: only # day left} other {Applications: only # days left}}` | nouvelle | ton d'alerte sous 3 jours (E18-Q12) |
| `campaign:feed.card.countries` | `Audience visée : {countries}` | `Target audience: {countries}` | gardée | « Audience visée : {countries} » |
| `campaign:feed.card.logoAlt` | `Logo de {name}` | `Logo of {name}` | gardée | `alt` = nom de la marque, jamais un nom de fichier |
| `campaign:feed.card.open` | `Voir la campagne` | `View the campaign` | gardée |  |
| `campaign:feed.card.publishedOn` | `Publiée le {date}` | `Published on {date}` | gardée |  |
| `campaign:feed.closed` | `Candidatures closes` | `Applications closed` | gardée | C13 « Candidatures closes » |
| `brand-profile:badge.label` | `Marque vérifiée le {date} — domaine et immatriculation contrôlés.` | `Brand verified on {date} — domain and company registration checked.` | gelée RU-30 | seul texte du badge sur C48 et E08.2, avec sa date (S-2) ; icône décorative ; jamais tronqué avant la date |
| `brand-profile:badge.toRefresh` | `Marque vérifiée le {date} — vérification à rafraîchir.` | `Brand verified on {date} — verification needs refreshing.` | gardée |  |
| `campaign:review.edit` | `Modifier` | `Edit` | nouvelle | E07b S12 |
| `campaign:review.editLabel` | `Modifier : {step}` | `Edit: {step}` | nouvelle | nom accessible de chaque « Modifier » |
| `campaign:review.rows.title` | `Titre` | `Title` | nouvelle | ligne du récapitulatif (les autres : `preview.rows.*`, `fields.*.label`) |
| `campaign:review.productLine` | `{sent, select, yes {Produit envoyé, {keeps, select, yes {conservé par le créateur} other {à rendre par le créateur}}, {shipping, select, brand {envoi à votre charge} other {envoi à la charge du créateur}}} other {Aucun produit envoyé}}` | `{sent, select, yes {Product sent, {keeps, select, yes {kept by the creator} other {to be returned by the creator}}, {shipping, select, brand {shipping at your cost} other {shipping at the creator's cost}}} other {No product sent}}` | nouvelle | E07-Q22 : une phrase ICU entière, jamais composée par morceaux |
| `campaign:review.perCreator` | `{band} par créateur` | `{band} per creator` | nouvelle | `{band}` : `price_band.*` (devise incluse) ; ligne interne |
| `campaign:review.creatorsCount` | `{count, plural, one {# créateur} other {# créateurs}}` | `{count, plural, one {# creator} other {# creators}}` | nouvelle |  |
| `campaign:review.internalLegend` | `Les lignes marquées « Interne » ne sont jamais publiées : seuls vous et votre commercial INFLUXX les voient.` | `Lines marked “Internal” are never published: only you and your INFLUXX account manager see them.` | nouvelle | légende en `aria-describedby` des lignes `layer.internal` (S §7) |
| `campaign:review.dates.applications` | `Candidatures` | `Applications` | nouvelle | E07b S18 |
| `campaign:review.dates.delivery` | `Livraison` | `Delivery` | nouvelle |  |
| `campaign:review.dates.publication` | `Publication` | `Publication` | nouvelle |  |
| `campaign:review.dates.until` | `jusqu'au {date}` | `until {date}` | nouvelle |  |
| `campaign:review.dates.range` | `du {from} au {to}` | `from {from} to {to}` | nouvelle |  |
| `campaign:review.dates.unspecified` | `non précisée` | `not specified` | nouvelle | date de livraison facultative |
| `campaign:review.toComplete` | `À compléter : {field}` | `To complete: {field}` | nouvelle | `{field}` : nom du champ à initiale minuscule, par l'écran |
| `campaign:publish.sensitiveNotice` | `La catégorie de ce produit appelle une relecture plus attentive par INFLUXX avant l'ouverture aux créateurs.` | `This product category calls for a closer review by INFLUXX before the campaign opens to creators.` | modifiée | S §1 : ni chiffre ni durée ni second avis ; côté marque seul (E07.6, E07.7, E12, E18), jamais dans C48, l'aperçu ni E08 (RG98) |
| `campaign:publish.declarationRequired` | `Cochez cette déclaration pour envoyer la campagne.` | `Tick this declaration to send the campaign.` | modifiée | RG85 ; erreur de la case |
| `campaign:publish.busy` | `Envoi en cours…` | `Sending…` | gardée | libellé du bouton pendant l'envoi, `aria-disabled` |
| `campaign:publish.unavailable` | `La campagne n'a pas pu être envoyée pour le moment. Réessayez dans un instant.` | `The campaign could not be sent right now. Try again in a moment.` | modifiée | S24 |
| `campaign:publish.unsaved` | `Votre dernière saisie n'est pas encore enregistrée. Attendez la fin de l'enregistrement, puis envoyez à nouveau.` | `Your last entry is not saved yet. Wait for the save to finish, then send again.` | modifiée |  |
| `campaign:publish.invalid` | `Corrigez d'abord {count, plural, one {le champ refusé} other {les champs refusés}}, puis envoyez à nouveau :` | `First correct {count, plural, one {the field that was refused} other {the fields that were refused}}, then send again:` | modifiée |  |
| `campaign:publish.locked` | `Cette campagne n'est plus modifiable : elle ne peut pas être envoyée à nouveau.` | `This campaign can no longer be edited: it cannot be sent again.` | modifiée |  |
| `campaign:review.send` | `Envoyer à INFLUXX pour validation` | `Send to INFLUXX for review` | nouvelle | E07b S21 |
| `campaign:review.back` | `Revenir à l'étape 5` | `Back to step 5` | nouvelle | seul retour avec profil non publié |
| `campaign:review.afterSend` | `Après l'envoi, la campagne n'est plus modifiable pendant la relecture.` | `Once sent, the campaign can no longer be edited during the review.` | nouvelle | E07b S23 |
| `campaign:review.draftKept` | `Votre brouillon reste enregistré et modifiable.` | `Your draft stays saved and editable.` | nouvelle |  |
| `campaign:publish.title` | `Soumettre ma campagne` | `Submit my campaign` | retirée | 05 |
| `campaign:publish.missing` | `Il manque {count, plural, one {# information} other {# informations}} pour soumettre votre campagne : {fields}.` | `{count, plural, one {# piece of information is} other {# pieces of information are}} missing to submit your campaign: {fields}.` | retirée | 05 : remplacée par `review.missing` |
| `campaign:publish.ready` | `Toutes les informations obligatoires sont renseignées : vous pouvez soumettre votre campagne.` | `All the required information is filled in: you can submit your campaign.` | retirée | 05 |
| `campaign:publish.listTitle` | `À compléter avant de soumettre` | `To complete before submitting` | retirée | 05 |
| `campaign:publish.button` | `Soumettre ma campagne` | `Submit my campaign` | retirée | 05 : remplacée par `review.send` |
| `campaign:publish.explain` | `Un commercial INFLUXX relit la campagne avant sa publication. Une fois soumise, elle n'est plus modifiable pendant l'examen.` | `An INFLUXX account manager reviews the campaign before it is published. Once submitted, it cannot be edited during the review.` | retirée | 05 : remplacée par `review.lead` |
| `campaign:publish.submittedTitle` | `Votre campagne est soumise.` | `Your campaign is submitted.` | retirée | 05 : remplacée par E07.7 |
| `campaign:publish.submittedText` | `Elle n'est plus modifiable pendant l'examen.` | `It cannot be edited during the review.` | retirée | 05 |
| `campaign:publish.backToList` | `Retour à mes campagnes` | `Back to my campaigns` | retirée | 05 |

Gardées sans changement, valeurs aux locales : `campaign:feed.card.period.*` (3)

Gardées sans changement, valeurs aux locales : `campaign:preview.rows.*` (32). Libellés de ligne lus par E07.6, E18, E08.2 et l'aperçu (RG102 : une même source) ; ceux sans appelant après 09 partent avec lui.

## E07.7 Campagne envoyée (05)
Affichée une fois après l'envoi, adresse nue, `h1` focalisé ; rechargée ou quittée : E18 (E07-Q21). C17 succès sans chiffre. La notice de revue renforcée (`publish.sensitiveNotice`) suit si la catégorie est sensible. La troisième ligne de la maquette (« Votre commercial vous présente les candidatures… ») est retirée jusqu'au Lot 4 (F0 Q7).
| Clé | FR | EN | Statut | Note |
|---|---|---|---|---|
| `campaign:status.label.pending_review` | `En cours de validation` | `Being reviewed` | gardée | `h1` focalisé (E07.7-S02) |
| `campaign:sent.at` | `Envoyée aujourd'hui à {time}` | `Sent today at {time}` | nouvelle | méta du `h1` |
| `campaign:sent.text` | `Votre campagne est envoyée à INFLUXX. Un commercial la relit ; vous recevrez un e-mail à l'ouverture ou s'il faut la corriger.` | `Your campaign has been sent to INFLUXX. An account manager reviews it; you will receive an e-mail when it opens or if it needs correcting.` | nouvelle | sans délai chiffré ; l'e-mail de décision existe (`campaign-decision-email.ts`) |
| `campaign:sent.next.title` | `La suite` | `What happens next` | nouvelle |  |
| `campaign:sent.next.review` | `Un commercial INFLUXX relit la campagne : titre, résumé, brief, budget.` | `An INFLUXX account manager reviews the campaign: title, summary, brief and budget.` | nouvelle |  |
| `campaign:sent.next.open` | `Une fois validée, elle s'ouvre aux créateurs et apparaît dans leur fil jusqu'au {date}.` | `Once approved, it opens to creators and appears in their feed until {date}.` | nouvelle | `{date}` : date limite de candidature |
| `campaign:sent.searchLink` | `Chercher des créateurs en attendant` | `Look for creators in the meantime` | nouvelle |  |
| `campaign:sent.listLink` | `Voir mes campagnes` | `See my campaigns` | nouvelle |  |

## E12.1 Mes campagnes (06)
Trois groupes (« À faire », « En cours », « Terminées »), compteur tertiaire. Brouillon avant publication (D86) : « Créer » toujours vert ; notice C17 information dès que le profil n'est pas publié, quel que soit le contenu de la liste, lien pour `draft` et `rejected` seulement. `contact` : `refusal.contact` à la place de « Corriger ».
| Clé | FR | EN | Statut | Note |
|---|---|---|---|---|
| `campaign:list.title` | `Mes campagnes` | `My campaigns` | gardée |  |
| `campaign:list.create` | `Créer une campagne` | `Create a campaign` | gardée |  |
| `campaign:list.creating` | `Création…` | `Creating…` | gardée |  |
| `campaign:list.createFailed` | `La campagne n'a pas pu être créée. Réessayez dans un instant.` | `The campaign could not be created. Try again in a moment.` | gardée |  |
| `campaign:list.loading` | `Chargement de vos campagnes…` | `Loading your campaigns…` | gardée |  |
| `campaign:list.unavailable` | `Nous ne parvenons pas à afficher vos campagnes pour le moment. Réessayez dans quelques minutes.` | `We cannot show your campaigns right now. Try again in a few minutes.` | gardée |  |
| `campaign:list.retry` | `Réessayer` | `Try again` | gardée |  |
| `campaign:list.untitled` | `Campagne sans titre` | `Untitled campaign` | gardée |  |
| `campaign:list.updatedOn` | `Modifiée le {date}` | `Changed on {date}` | gardée | sous 768 px ; la date seule n'a pas de clé |
| `campaign:list.groups.todo` | `À faire` | `To do` | nouvelle | E12 S04 |
| `campaign:list.groups.running` | `En cours` | `In progress` | nouvelle |  |
| `campaign:list.groups.done` | `Terminées` | `Finished` | nouvelle |  |
| `campaign:list.row.missing` | `{count, plural, one {# information manquante} other {# informations manquantes}}` | `{count, plural, one {# detail missing} other {# details missing}}` | nouvelle | `missingCount` servi, jamais recalculé |
| `campaign:list.row.pending` | `relue par un commercial INFLUXX` | `being reviewed by an INFLUXX account manager` | nouvelle | à la place de « réponse sous 1 jour ouvré » (RU-29) |
| `campaign:list.row.until` | `candidatures jusqu'au {date}` | `applications until {date}` | nouvelle |  |
| `campaign:list.row.paused` | `candidatures suspendues` | `applications on hold` | nouvelle |  |
| `campaign:list.row.reason` | `Motif : {reason}` | `Reason: {reason}` | nouvelle | `{reason}` : `rejection.*` ; jamais « motif de votre commercial » (E12-Q5) |
| `campaign:list.row.fix` | `Corriger` | `Correct` | nouvelle | zone de 44 px, au-dessus du lien étiré (`fix` seulement) |
| `campaign:list.row.fixLabel` | `Corriger : {title}` | `Correct: {title}` | nouvelle | nom accessible, titre complet jamais tronqué (E12-Q7) |
| `campaign:list.withdraw.action` | `Supprimer` | `Delete` | nouvelle (fix-6) | bouton texte sous le titre d'une ligne `draft`, `rejected`, `pending_review` (D99) ; jamais publiée, en pause, clôturée |
| `campaign:list.withdraw.actionLabel` | `Supprimer la campagne {title}` | `Delete the campaign {title}` | nouvelle (fix-6) | nom accessible, titre complet |
| `campaign:list.withdraw.title` | `Supprimer cette campagne ?` | `Delete this campaign?` | nouvelle (fix-6) | titre du dialogue C27 |
| `campaign:list.withdraw.lead` | `« {title} » disparaît de vos campagnes : vous ne pourrez plus l'ouvrir ni la modifier. La suppression est définitive.` | `“{title}” leaves your campaigns: you will no longer be able to open or change it. Deleting is final.` | nouvelle (fix-6) | ce qui disparaît, définitif (retrait journalisé, D99) |
| `campaign:list.withdraw.pending` | `Elle est en cours de validation : elle sort aussi de l'examen de votre commercial INFLUXX.` | `It is being reviewed: it also leaves the review of your INFLUXX account manager.` | nouvelle (fix-6) | `pending_review` seulement ; sans nom ni délai (RU-29, RU-37) |
| `campaign:list.withdraw.cancel` | `Annuler` | `Cancel` | nouvelle (fix-6) | premier bouton, focus à l'ouverture |
| `campaign:list.withdraw.confirm` | `Supprimer` | `Delete` | nouvelle (fix-6) | bouton danger, dernier |
| `campaign:list.withdraw.busy` | `Suppression…` | `Deleting…` | nouvelle (fix-6) | pendant l'appel |
| `campaign:list.withdraw.done` | `La campagne « {title} » est supprimée.` | `The campaign “{title}” is deleted.` | nouvelle (fix-6) | annonce polie C29 ; focus au titre de la page |
| `campaign:list.withdraw.failed` | `La campagne n'a pas pu être supprimée. Réessayez dans un instant.` | `The campaign could not be deleted. Try again in a moment.` | nouvelle (fix-6) | C17 dans le dialogue, rien de retiré |
| `campaign:list.withdraw.notAllowed` | `Cette campagne ne peut plus être supprimée : son état a changé. Rechargez la page pour le voir.` | `This campaign can no longer be deleted: its state has changed. Reload the page to see it.` | nouvelle (fix-6) | 409 `campaign_not_withdrawable` ; C17 dans le dialogue |
| `campaign:list.draftHint` | `Un brouillon reste le vôtre tant que vous ne l'avez pas envoyé à INFLUXX : aucun créateur ne le voit.` | `A draft stays yours until you send it to INFLUXX: no creator sees it.` | nouvelle | EC-RUG-01-1 |
| `campaign:list.profile.unpublished` | `Vous pouvez préparer vos campagnes dès maintenant. Vous pourrez les faire valider une fois votre profil de marque publié.` | `You can prepare your campaigns right now. You will be able to have them validated once your brand profile is published.` | nouvelle | `draft`, `rejected` : avec le lien `list.profile.complete` ; sans délai (RU-29) |
| `campaign:list.profile.complete` | `Compléter mon profil de marque` | `Complete my brand profile` | nouvelle | lien C11 |
| `campaign:list.profile.pending` | `Votre profil de marque est en cours de validation. Vous pouvez préparer vos campagnes dès maintenant ; vous pourrez les faire valider une fois votre profil publié.` | `Your brand profile is being reviewed. You can prepare your campaigns right now; you will be able to have them validated once your profile is published.` | nouvelle | `pending_review` : sans lien |
| `campaign:list.profile.suspended` | `Votre profil de marque n'est pas publié pour le moment.` | `Your brand profile is not published for now.` | nouvelle | `suspended` : neutre, ni motif ni lien |
| `campaign:list.empty.text` | `Une campagne décrit ce que vous proposez à des créateurs. Elle s'enregistre au fil de la saisie ; un commercial INFLUXX la relit avant de l'ouvrir.` | `A campaign describes what you offer to creators. It saves as you go; an INFLUXX account manager reviews it before it opens.` | modifiée | E12 S22 ; sans le détail des cinq éléments (portés par les lignes ci-dessous) |
| `campaign:list.empty.title` | `Votre première campagne` | `Your first campaign` | gardée |  |
| `campaign:list.empty.offer` | `L'offre et le travail attendu` | `The offer and the work expected` | nouvelle |  |
| `campaign:list.empty.audience` | `Les créateurs visés et votre budget, qui reste entre vous et INFLUXX` | `The creators you aim at and your budget, which stays between you and INFLUXX` | nouvelle |  |
| `campaign:list.empty.calendar` | `Le calendrier, puis l'envoi à INFLUXX` | `The calendar, then sending it to INFLUXX` | nouvelle |  |
| `campaign:list.empty.duration` | `Environ {minutes, number} minutes.` | `About {minutes, number} minutes.` | nouvelle | `{minutes}` : somme de la table des étapes (15) |
| `member:shell.accountState.state` | `Profil : {state}` | `Profile: {state}` | gardée |  |
| `member:shell.accountState.complete` | `Compléter mon profil` | `Complete my profile` | gardée | E12 S23 ; EN « Complete my profile » confirmé |
| `campaign:list.resume` | `Reprendre` | `Resume` | retirée | 06 : la ligne entière est le lien (E12-Q9) |
| `campaign:list.view` | `Consulter` | `View` | retirée | 06 |
| `campaign:list.profileLink` | `Aller à mon profil de marque` | `Go to my brand profile` | retirée | 06 : remplacée par `list.profile.complete` |

Gardées sans changement, valeurs aux locales : `campaign:status.label.published` (1) ; `campaign:status.label.paused` (1) ; `campaign:status.label.closed` (1). « Clôturée » partout (E18-Q3), historique compris ; « Close » et « clos » retirés de la maquette ; « Candidatures closes » reste le seul libellé de la date limite passée (`feed.closed`).

Gardées sans changement, valeurs aux locales : `campaign:rejection.*` (14) ; `campaign:refusal.*` (2). RG90, inchangées (S §1). `illicit_content` et `other` finissent par « Le message de l'équipe INFLUXX : » ; le message de l'agent n'est montré que pour ces deux motifs. EC-RUG-01-6 pour `refusal.fix`.

## E18.1 Fiche de campagne de la marque (07)
Fiche de la maquette complétée par l'aperçu (E18-Q6) ; clés de lecture partagées avec E08.2 sous `record.*`. Aucun nom de commercial (RU-37) ; « Reprendre » seulement si la marque a mis en pause (E18-Q7) ; « Clôturée » partout. Valeurs internes (référence, tranche, valeur du produit, devise) sous C24 : `layer.internal`, `form.internalNotice`, `budget.bandBrand` ; nature et créateurs recherchés sont publics (S-1).
| Clé | FR | EN | Statut | Note |
|---|---|---|---|---|
| `campaign:brandRecord.publishedOn` | `publiée le {date}` | `published on {date}` | nouvelle | méta de la tête ; E18 S05 |
| `campaign:brandRecord.sentOn` | `envoyée le {date} à {time}` | `sent on {date} at {time}` | nouvelle |  |
| `campaign:brandRecord.reviewedOn` | `relue le {date} par votre commercial` | `reviewed on {date} by your account manager` | nouvelle | sans nom (RU-37) |
| `campaign:lifecycle.published` | `Votre campagne est visible des créateurs. En pause, elle n'accepte plus de candidature ; les échanges déjà ouverts ne sont pas touchés.` | `Your campaign is visible to creators. Paused, it no longer accepts applications; conversations already open are not affected.` | gardée |  |
| `campaign:lifecycle.paused` | `Votre campagne est en pause : elle n'accepte plus de candidature. Reprenez-la quand vous voulez, sans nouvelle validation.` | `Your campaign is paused: it no longer accepts applications. Resume it whenever you like, with no new review.` | gardée |  |
| `campaign:lifecycle.closed` | `Cette campagne est terminée : elle ne se rouvre pas. Aucune donnée n'est effacée.` | `This campaign is over: it cannot be reopened. Nothing is erased.` | modifiée | E18 S07 |
| `campaign:lifecycle.pausedByInflux` | `Votre campagne est en pause : INFLUXX l'a mise en pause. Elle n'accepte plus de candidature.` | `Your campaign is paused: INFLUXX paused it. It no longer accepts applications.` | nouvelle | `pauseOrigin = influx` : phrase fixe, sans nom, sans bouton (E18-Q7) |
| `campaign:lifecycle.pausedNoOrigin` | `Votre campagne est en pause : elle n'accepte plus de candidature.` | `Your campaign is paused: it no longer accepts applications.` | nouvelle | pause sans origine servie : phrase neutre, aucun bouton |
| `campaign:brandRecord.pending` | `Un commercial INFLUXX la relit ; vous recevrez un e-mail à l'ouverture ou s'il faut la corriger. Pendant la relecture, elle n'est plus modifiable.` | `An INFLUXX account manager is reviewing it; you will receive an e-mail when it opens or if it needs correcting. While it is under review, it can no longer be edited.` | nouvelle | E18 S08, sans « sous 1 jour ouvré » |
| `campaign:brandRecord.rejectedLead` | `Votre campagne n'a pas été publiée :` | `Your campaign was not published:` | nouvelle | gras, suivi du motif typé (E18 S09) ; `status.rejected` reste pour l'assistant |
| `campaign:brandRecord.fix` | `Corriger ma campagne` | `Correct my campaign` | nouvelle | mène à la reprise (`campaignResumeOf`) |
| `campaign:brandRecord.fixShort` | `Corriger` | `Correct` | nouvelle | barre basse |
| `campaign:record.essentials` | `L'essentiel` | `The essentials` | nouvelle | `dl` valide ; aussi E08.2 |
| `campaign:record.applications` | `Candidatures` | `Applications` | nouvelle |  |
| `campaign:record.until` | `Jusqu'au {date}` | `Until {date}` | nouvelle |  |
| `campaign:record.daysLeft` | `{days, plural, =0 {Dernier jour} one {# jour} other {# jours}}` | `{days, plural, =0 {Last day} one {# day} other {# days}}` | nouvelle | E18-Q12 ; encadré et barre ; ton d'alerte sous 3 jours |
| `campaign:record.closedSince` | `Candidatures closes depuis le {date}` | `Applications closed since {date}` | nouvelle | RG72 ; remplace « Closes le {date} » ; aussi E08.2 |
| `campaign:record.suspended` | `Suspendues` | `On hold` | nouvelle | campagne en pause |
| `campaign:record.untilResume` | `jusqu'à la reprise` | `until it resumes` | nouvelle |  |
| `campaign:record.publication` | `Publication` | `Publication` | nouvelle |  |
| `campaign:record.dueBefore` | `contenus livrés avant le {date}` | `content delivered before {date}` | nouvelle |  |
| `campaign:record.work.title` | `Contenus demandés` | `Content requested` | nouvelle |  |
| `campaign:record.work.line` | `{network} : {items}` | `{network}: {items}` | nouvelle | `{items}` : « 2 Reels, 1 story » par l'écran |
| `campaign:record.reviewBy.brand` | `validation par vous sous {delay}` | `reviewed by you within {delay}` | nouvelle | `{delay}` : `review_delay.*` |
| `campaign:record.reviewBy.creator` | `validation par la marque sous {delay}` | `reviewed by the brand within {delay}` | nouvelle | voix du créateur (E08.2) |
| `campaign:record.counterpart` | `Contrepartie` | `Compensation` | nouvelle | valeur : `remuneration.*` puis `budget.negotiate` |
| `campaign:record.brief.title` | `Le brief` | `The brief` | nouvelle |  |
| `campaign:record.brief.more` | `Lire la suite` | `Read more` | nouvelle | C40 : bouton seulement si plus de 5 lignes (RUB U-11) |
| `campaign:record.brief.less` | `Réduire` | `Show less` | nouvelle |  |
| `campaign:record.expected.title` | `Ce qui est attendu` | `What is expected` | nouvelle | messages clés, interdits (`preview.rows.*`) |
| `campaign:record.conditions.title` | `Droits et conditions` | `Rights and conditions` | nouvelle | droits d'usage, exclusivité, produit, langue de publication |
| `campaign:brandRecord.history.title` | `Historique` | `History` | nouvelle | C53 membre, variante `brand` (RU-18) ; ni acteur ni lectures |
| `campaign:brandRecord.history.created` | `Vous avez créé la campagne.` | `You created the campaign.` | nouvelle | `createdAt` |
| `campaign:brandRecord.history.sent` | `Vous avez envoyé la campagne à INFLUXX pour validation.` | `You sent the campaign to INFLUXX for review.` | nouvelle |  |
| `campaign:brandRecord.history.published` | `Votre commercial INFLUXX a publié la campagne.` | `Your INFLUXX account manager published the campaign.` | nouvelle | sans nom |
| `campaign:brandRecord.history.rejected` | `Votre commercial a demandé une correction de la campagne.` | `Your account manager asked for a correction to the campaign.` | nouvelle | sans champ : non servi ; le motif est au-dessus (C17) |
| `campaign:brandRecord.history.paused` | `Vous avez mis la campagne en pause.` | `You paused the campaign.` | nouvelle | `pauseOrigin = brand` |
| `campaign:brandRecord.history.pausedByInflux` | `INFLUXX a mis la campagne en pause.` | `INFLUXX paused the campaign.` | nouvelle | `pauseOrigin = influx`, sans nom |
| `campaign:brandRecord.history.closed` | `Vous avez clôturé la campagne.` | `You closed the campaign.` | nouvelle | « Clôturée » partout (E18-Q3) |
| `campaign:brandRecord.aside.caption` | `de candidatures, jusqu'au {date}` | `of applications, until {date}` | nouvelle | sous `record.daysLeft` |
| `campaign:brandRecord.aside.since` | `depuis le {date}` | `since {date}` | nouvelle | sous « En pause » |
| `campaign:brandRecord.aside.toCorrect` | `puis à renvoyer à INFLUXX` | `then to send back to INFLUXX` | nouvelle | sous « À corriger » |
| `campaign:brandRecord.aside.review` | `relue par un commercial INFLUXX` | `reviewed by an INFLUXX account manager` | nouvelle | sous « En cours de validation » ; sans délai |
| `campaign:brandRecord.follow.title` | `Suivi` | `Follow-up` | nouvelle | repère nommé ; E18 S30 |
| `campaign:brandRecord.follow.who` | `Votre commercial INFLUXX` | `Your INFLUXX account manager` | nouvelle | sans nom (RU-37) |
| `campaign:brandRecord.follow.text` | `Les conditions financières de cette campagne se négocient avec lui.` | `The financial terms of this campaign are negotiated with them.` | nouvelle | D48 ; ne promet rien du Lot 4 |
| `campaign:brandRecord.search` | `Chercher des créateurs` | `Look for creators` | nouvelle | E18 S26 |
| `campaign:brandRecord.pauseText` | `Elle n'accepte plus de candidature ; les échanges déjà ouverts ne sont pas touchés. Vous la reprenez quand vous voulez, sans nouvelle validation.` | `It no longer accepts applications; conversations already open are not affected. You can resume it whenever you like, with no new review.` | nouvelle | E18 S27 |
| `campaign:brandRecord.pauseTextShort` | `Elle n'accepte plus de candidature ; vous la reprenez quand vous voulez.` | `It no longer accepts applications; you can resume it whenever you like.` | nouvelle | version téléphone |
| `campaign:brandRecord.resumeText` | `Elle accepte de nouveau les candidatures, sans nouvelle validation.` | `It accepts applications again, with no new review.` | nouvelle | E18 S28 |
| `campaign:brandRecord.resumeButton` | `Reprendre la campagne` | `Resume the campaign` | nouvelle |  |
| `campaign:brandRecord.closeCheck` | `Je comprends que c'est définitif` | `I understand this is final` | nouvelle | case C21 de la clôture, même texte à toutes les largeurs (E18-Q10) |
| `campaign:brandRecord.closeCheckRequired` | `Cochez pour confirmer.` | `Tick to confirm.` | nouvelle | C19 sous la case, focus à la case (E18-Q11) |
| `campaign:brandRecord.bar.days` | `{days, plural, =0 {Dernier jour de candidatures} one {# jour de candidatures} other {# jours de candidatures}}` | `{days, plural, =0 {Last day of applications} one {# day of applications} other {# days of applications}}` | nouvelle | barre basse (E18 S30) |
| `campaign:brandRecord.bar.manage` | `Gérer` | `Manage` | nouvelle |  |
| `campaign:brandRecord.notFound.title` | `Campagne introuvable` | `Campaign not found` | nouvelle | un seul état pour une campagne d'autrui ou inconnue (T14.3) |
| `campaign:brandRecord.notFound.text` | `Elle n'existe pas, ou elle n'est pas accessible depuis votre compte.` | `It does not exist, or it is not available from your account.` | nouvelle |  |
| `campaign:lifecycle.pause` | `Mettre en pause` | `Pause campaign` | gardée |  |
| `campaign:lifecycle.pausing` | `Mise en pause…` | `Pausing…` | gardée |  |
| `campaign:lifecycle.resume` | `Reprendre` | `Resume campaign` | gardée |  |
| `campaign:lifecycle.resuming` | `Reprise…` | `Resuming…` | gardée |  |
| `campaign:lifecycle.close` | `Clôturer` | `Close campaign` | gardée |  |
| `campaign:lifecycle.closing` | `Clôture…` | `Closing…` | gardée |  |
| `campaign:lifecycle.closeWarning` | `Clôturer est définitif : la campagne ne pourra plus être rouverte, vous pourrez seulement en créer une nouvelle. Aucune donnée n'est effacée et les échanges déjà ouverts ne sont pas touchés.` | `Closing is final: the campaign can never be reopened, you can only create a new one. Nothing is erased and conversations already open are not affected.` | gardée | même texte à toutes les largeurs ; la version téléphone de la maquette n'est pas reprise (E18-Q10) |
| `campaign:lifecycle.closeConfirm` | `Oui, clôturer définitivement` | `Yes, close it for good` | gardée |  |
| `campaign:lifecycle.cancel` | `Annuler` | `Cancel` | gardée |  |
| `campaign:status.paused` | `Campagne en pause — les candidatures sont suspendues.` | `Campaign paused — applications are on hold.` | gardée | phrase de suivi d'une pause sans bouton ; E18 S32 |
| `campaign:preview.link` | `Voir ce que voit un créateur` | `See what a creator sees` | gardée | E18 S25 |
| `campaign:lifecycle.title` | `Vie de la campagne` | `Campaign life` | retirée | 07 : panneau « Vie de la campagne » remplacé par C39 et les replis |
| `campaign:status.pending` | `Votre campagne est en cours de validation par l'équipe INFLUXX.` | `Your campaign is being reviewed by the INFLUXX team.` | retirée | 07 |
| `campaign:status.published` | `Votre campagne est publiée : les créateurs peuvent la lire.` | `Your campaign is published: creators can read it.` | retirée | 07 |
| `campaign:status.closed` | `Cette campagne est clôturée.` | `This campaign is closed.` | retirée | 07 |

Gardées sans changement, valeurs aux locales : `campaign:lifecycle.done.*` (3) ; `campaign:lifecycle.failed.*` (3)

## E08.1 Fil des campagnes (08)
Carte C48 : titre `h2` contenant le lien, marque (nom, logo, badge `brand-profile:badge.label` avec sa date), échéance, réseau et contenus avec la nature de la rémunération et `budget.negotiate` sur la même ligne, pays d'audience, thématiques ; aucun montant ; aucun compteur de candidatures (RG25). Tri : `recent` par défaut, deux tris, aucun filtre (D87). Les textes de carte sont écrits sous E07.6.
| Clé | FR | EN | Statut | Note |
|---|---|---|---|---|
| `campaign:feed.title` | `Campagnes` | `Campaigns` | gardée |  |
| `campaign:feed.loading` | `Chargement des campagnes…` | `Loading campaigns…` | gardée |  |
| `campaign:feed.count` | `{count, plural, one {# campagne ouverte} other {# campagnes ouvertes}}` | `{count, plural, one {# open campaign} other {# open campaigns}}` | modifiée | E08.1-S02 |
| `campaign:feed.sort.label` | `Trier par` | `Sort by` | gardée |  |
| `campaign:feed.sort.recent` | `Plus récentes` | `Most recent` | gardée |  |
| `campaign:feed.sort.deadline` | `Date limite la plus proche` | `Nearest deadline` | gardée | nom accessible du tri (clé complète actuelle, P E08-Q2) |
| `campaign:feed.sort.deadlineShort` | `Date limite proche` | `Deadline soon` | nouvelle | libellé court affiché |
| `campaign:feed.sort.announce` | `Tri : {sort}.` | `Sorted by: {sort}.` | nouvelle | annonce |
| `campaign:feed.more` | `Voir la suite` | `Show more` | gardée |  |
| `campaign:feed.moreLoading` | `Chargement…` | `Loading…` | gardée |  |
| `campaign:feed.capReached` | `Liste limitée : {count} campagnes affichées sur {total}.` | `List limited: {count} campaigns shown out of {total}.` | gardée | C17 information |
| `campaign:feed.moreFailed` | `La suite n'a pas pu être chargée. Réessayez dans un instant.` | `More campaigns could not be loaded. Try again in a moment.` | nouvelle | C17 erreur + « Réessayer » (B §6) |
| `campaign:feed.empty.title` | `Aucune campagne ouverte pour le moment.` | `No open campaign for now.` | gardée |  |
| `campaign:feed.empty.text` | `Complétez votre profil : c'est ce que regarde un commercial INFLUXX quand il rapproche une marque d'un créateur.` | `Complete your profile: it is what an INFLUXX account manager looks at when matching a brand with a creator.` | gardée | garde de E08-Q8 ; la phrase de la maquette est invérifiable |
| `campaign:feed.empty.profileLink` | `Aller à mon profil` | `Go to my profile` | gardée |  |
| `campaign:feed.unavailable` | `Nous ne parvenons pas à afficher les campagnes pour le moment. Réessayez dans quelques minutes.` | `We cannot show the campaigns right now. Please try again in a few minutes.` | gardée |  |
| `campaign:feed.forbidden` | `Les campagnes ne sont pas accessibles avec l'état actuel de votre compte.` | `Campaigns are not available with the current state of your account.` | gardée |  |
| `campaign:feed.rateLimited` | `Vous consultez les campagnes très souvent. Réessayez dans un instant.` | `You are reading campaigns very often. Please try again in a moment.` | gardée |  |
| `campaign:feed.rateLimitedWait` | `Vous consultez les campagnes très souvent. Réessayez dans {seconds, plural, one {# seconde} other {# secondes}}.` | `You are reading campaigns very often. Please try again in {seconds, plural, one {# second} other {# seconds}}.` | gardée |  |
| `campaign:feed.retry` | `Réessayer` | `Try again` | gardée |  |

## E08.2 Fiche de campagne du créateur (08)
Aucun montant, aucune tranche, aucune valeur, aucun contact, aucun site (D48, D78, RG81, RU-23). Notices RG32 et RG40 sous la tête, jamais repliées. Réponse unique pour une campagne inconnue, en pause, close ou d'une marque suspendue (RG24, E08-Q5). Bloc « Pour candidater » : `record.noApplication`, `application.validationNotice` puis `budget.negotiate`, mot pour mot (S-4).
| Clé | FR | EN | Statut | Note |
|---|---|---|---|---|
| `campaign:record.back` | `Campagnes` | `Campaigns` | gardée |  |
| `campaign:record.campaign` | `La campagne` | `The campaign` | gardée |  |
| `campaign:record.loading` | `Chargement de la campagne…` | `Loading the campaign…` | gardée |  |
| `campaign:record.unavailable` | `Nous ne parvenons pas à afficher cette campagne pour le moment. Réessayez dans quelques minutes.` | `We cannot show this campaign right now. Please try again in a few minutes.` | gardée |  |
| `campaign:record.forbidden` | `Les campagnes ne sont pas accessibles avec l'état actuel de votre compte.` | `Campaigns are not available with your account's current state.` | gardée |  |
| `campaign:record.rateLimited` | `Vous consultez les campagnes très souvent. Réessayez dans un instant.` | `You are reading campaigns very often. Please try again in a moment.` | gardée |  |
| `campaign:record.rateLimitedWait` | `Vous consultez les campagnes très souvent. Réessayez dans {seconds, plural, one {# seconde} other {# secondes}}.` | `You are reading campaigns very often. Please try again in {seconds, plural, one {# second} other {# seconds}}.` | gardée |  |
| `campaign:record.retry` | `Réessayer` | `Try again` | gardée |  |
| `campaign:record.gone.title` | `Cette campagne n'est plus ouverte.` | `This campaign is no longer open.` | gardée |  |
| `campaign:record.gone.text` | `D'autres campagnes vous attendent.` | `Other campaigns are waiting for you.` | modifiée | sans autre détail (P E08-Q5) ; la liste « close, mise en pause ou retirée » partait |
| `campaign:record.gone.link` | `Voir les campagnes ouvertes` | `See open campaigns` | nouvelle | E08 S12 |
| `campaign:record.facts.title` | `Ce qui vous concerne` | `What concerns you` | nouvelle | section absente sans fait servi (`comparedFacts.campaign`) |
| `campaign:record.facts.topic.title` | `{count, plural, one {La campagne vise votre thématique : {topics}} other {La campagne vise vos thématiques : {topics}}}` | `{count, plural, one {The campaign aims at your topic: {topics}} other {The campaign aims at your topics: {topics}}}` | nouvelle | fait `topic` |
| `campaign:record.facts.topic.detail` | `Parmi les thèmes demandés par la marque.` | `Among the topics the brand asks for.` | nouvelle |  |
| `campaign:record.facts.country.title` | `La campagne vise une audience dans ce pays : {country}` | `The campaign aims at an audience in this country: {country}` | nouvelle | fait `audience_country` |
| `campaign:record.facts.country.detail` | `Le pays principal de votre audience.` | `The main country of your audience.` | nouvelle |  |
| `campaign:record.facts.notAScore` | `Des faits tirés de votre profil, jamais une note.` | `Facts drawn from your profile, never a score.` | nouvelle | D11 |
| `campaign:record.productLine` | `{sent, select, yes {Envoyé{keeps, select, yes {, vous le conservez} other {, à rendre}} ; envoi à la charge {shipping, select, brand {de la marque} other {du créateur}}} other {Aucun produit envoyé}}` | `{sent, select, yes {Sent{keeps, select, yes {, you keep it} other {, to be returned}}; shipping paid by {shipping, select, brand {the brand} other {the creator}}} other {No product sent}}` | nouvelle | voix du créateur (E08.2-S09) ; E18 et E07.6 : `review.productLine` |
| `campaign:record.noApplication` | `La candidature n'est pas encore disponible : cette page sert à découvrir la campagne.` | `Applying is not available yet: this page lets you read the campaign.` | gardée | relue : sans date ni promesse (S §1) ; ouvre le bloc « Pour candidater » |
| `campaign:record.apply.title` | `Pour candidater` | `To apply` | nouvelle | `section` + `h2`, clôt la colonne à toute largeur (B §6) |
| `campaign:application.validationNotice` | `Candidater n'ouvre pas de conversation : la candidature est examinée par un commercial INFLUXX.` | `Applying does not open a conversation: the application is reviewed by an INFLUXX account manager.` | gelée RU-30 | mot pour mot, suivi de `budget.negotiate` |
| `campaign:record.aside.caption` | `pour candidater, jusqu'au {date}` | `to apply, until {date}` | nouvelle | sous `record.daysLeft` dans l'encadré ≥ 1 024 px |
| `campaign:record.bar.caption` | `pour candidater` | `to apply` | nouvelle | barre sous 1 024 px |
| `campaign:record.profileButton` | `Voir mon profil` | `See my profile` | nouvelle | bouton ; inerte dans l'aperçu |
| `campaign:usageRights.warning` | `Ce que devient votre contenu : cette campagne demande un achat média illimité et mondial. Votre contenu pourra être diffusé sans limite de durée ni de pays. Vérifiez ces conditions avant de vous engager.` | `What becomes of your content: this campaign requires unlimited worldwide paid media rights. Your content may be used with no time or country limit. Check these conditions before you commit.` | gelée RU-30 | RG32, jamais repliée |
| `campaign:disclosure.notice` | `Votre publication devra indiquer son caractère commercial, selon les règles de votre pays et de celui de l'audience. INFLUXX vous rappelle cette obligation sans en garantir la conformité locale.` | `Your post must state that it is commercial, under the rules of your country and of your audience's. INFLUXX reminds you of this obligation without guaranteeing local compliance.` | gelée RU-30 | RG40, jamais repliée |
| `campaign:preview.brandTitle` | `La marque` | `The brand` | gardée | « La marque » : présentation et lien de la marque |
| `campaign:record.brandPageLink` | `Voir la page de la marque` | `See the brand page` | gardée | lien vers la page de la marque ; rendu en texte simple dans l'aperçu |
| `campaign:record.gallery.label` | `Photos de la campagne` | `Campaign photos` | nouvelle (fix-12) | nom de la galerie C34 et titre de son dialogue, sur E08.2 et l'aperçu ; la galerie n'est pas montée sans photo |
| `campaign:record.gallery.photo` | `Photo {position} sur {total}` | `Photo {position} of {total}` | nouvelle (fix-12) | nom de chaque photo (texte de l'image et du bouton) ; aucun nom de fichier |
| `campaign:record.gallery.all` | `Voir les {count} photos` | `See all {count} photos` | nouvelle (fix-12) | bouton de la mosaïque, dès deux photos |
| `campaign:record.gallery.close` | `Fermer la galerie` | `Close the gallery` | nouvelle (fix-12) | chevron du dialogue |

## Aperçu « Ce que voit un créateur » (09)
Composition d'E08.2 sur `creator-view` seul (RG102) ; bandeau C66 avant le `h1`. Le bouton « Voir mon profil » est une réplique inerte : ni `button`, ni lien, ni `tabindex`, lue comme texte et suivie de sa phrase (S-6). Sans marque publiée : `preview.brandUnpublished` en C17 information dans « La marque ».
| Clé | FR | EN | Statut | Note |
|---|---|---|---|---|
| `campaign:preview.title` | `Ce que voit un créateur` | `What a creator sees` | gardée |  |
| `campaign:preview.banner` | `Aperçu : voici votre campagne telle qu'un créateur la verrait, exactement comme INFLUXX la lui présente. Rien n'est envoyé ni publié depuis cette page.` | `Preview: this is your campaign as a creator would see it, exactly as INFLUXX presents it to them. Nothing is sent or published from this page.` | gardée | garde « exactement » et « rien n'est envoyé ni publié » (RG102) |
| `campaign:preview.back` | `Retour à la campagne` | `Back to the campaign` | gardée |  |
| `campaign:preview.loading` | `Chargement de l'aperçu…` | `Loading the preview…` | gardée |  |
| `campaign:preview.unavailable` | `Nous ne parvenons pas à afficher cet aperçu pour le moment. Réessayez dans quelques minutes.` | `We can't show this preview right now. Please try again in a few minutes.` | gardée |  |
| `campaign:preview.retry` | `Réessayer` | `Try again` | gardée |  |
| `campaign:preview.empty` | `Rien à montrer pour l'instant : complétez les étapes de la campagne, l'aperçu se mettra à jour.` | `Nothing to show yet: complete the steps of the campaign and the preview will follow.` | gardée |  |
| `campaign:preview.brandUnpublished` | `Votre profil de marque n'est pas encore publié : un créateur ne verrait ni votre nom ni votre présentation.` | `Your brand profile is not published yet: a creator would see neither your name nor your presentation.` | gardée |  |
| `campaign:preview.deliverable` | `{quantity} × {network} · {format}` | `{quantity} × {network} · {format}` | gardée |  |
| `campaign:preview.inertButton` | `Ce bouton est inactif dans l'aperçu : un créateur y voit son propre profil.` | `This button is inactive in the preview: a creator would see their own profile there.` | nouvelle | S-6 : sans chiffre, ne promet rien de la candidature (EC-RUG-01-7) |
| `campaign:preview.logoAlt` | `Logo de la marque` | `Brand logo` | retirée | 09 : `alt` = nom de la marque (`feed.card.logoAlt`) |
| `campaign:preview.sections.offer` | `L'offre` | `The offer` | retirée | 09 |
| `campaign:preview.sections.product` | `Le produit` | `The product` | retirée | 09 |
| `campaign:preview.sections.work` | `Le travail attendu` | `The work expected` | retirée | 09 |
| `campaign:preview.sections.audience` | `L'audience visée` | `The audience aimed at` | retirée | 09 |
| `campaign:preview.sections.remuneration` | `La rémunération` | `The remuneration` | retirée | 09 |
| `campaign:preview.sections.calendar` | `Le calendrier` | `The calendar` | retirée | 09 |

Gardées sans changement, valeurs aux locales : `campaign:meta.*` (4)

