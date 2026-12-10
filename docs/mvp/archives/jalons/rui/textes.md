# RUI-01 — Textes des écrans du jalon, en français et en anglais
> 2026-12-04 · commit `docs(mvp): RUI texts in French and English` · fiche `../rui-fiche.md` · modèles P, B, S (clés gelées) lus · consommateurs : 02 à 06, U, F1 (relecture EN, RU-14)

**Mode d'emploi.** Chaque écran porte ses clés, FR et EN, dans son commit (fiche, invariant 10) ; ce document n'écrit aucune locale. Lire la seule section de son écran, plus « Commun » pour E14. Clé : `fichier:chemin` ; `verification` = `apps/web/src/locales/{fr,en}/verification.json`, `campaign` = `campaign.json`, `account` = `account.json`, `brand` = `brand-profile.json`, `creator` = `creator-profile.json`. Une clé figure une fois, sous le premier écran qui la montre.
- **Statuts.** « gardée » : clé et valeur de l'existant ; « nouvelle » : à créer ; « modifiée » : clé existante, valeur nouvelle ; « gelée RU-30 » : valeur de l'ouverture (`fe1cfe8e`), recopiée sans changement (67 clés, `modele-secu.md` §2, base de RUI-T1) ; « retirée » : supprimée dans le commit nommé, avec son dernier appelant. Une clé existante absente d'ici reste inchangée.
- **Typographie.** Celle des fichiers existants (espace ordinaire avant `:` et dans « »). EN : orthographe britannique, guillemets “ ” dans les textes neufs.
- **Bornes tenues.** Aucun montant, taux, net, « € » ni score côté créateur (D48, D78) ; aucun délai de traitement chiffré (RU-29) ; « votre commercial INFLUXX » sans nom (RU-37), « INFLUXX account manager » en anglais ; aucun contact ni promesse de sélection (D46, D11).
- **Maquettes non reprises** (déjà arbitrées par P, B, S, aucun texte contraire à une règle écrit) : délai « 1 jour ouvré », « 6 fichiers au plus », affirmations raccourcies, « Marque vérifiée par INFLUXX », « a constaté son immatriculation et son site », « vous propose aux campagnes », accroche et ancienneté.

## Écarts de choix (micro-écarts, sans enjeu d'invariant)
| ID | Choix |
|---|---|
| EC-RUI-01-1 | Les lignes du bandeau de E14.1 disent le niveau (compte ou audience) : deux lignes d'un même réseau resteraient sinon identiques. |
| EC-RUI-01-2 | « Elle vise une audience en {pays} » devient « dans ce pays : {pays} » : « en » est faux devant plusieurs noms de pays (au Canada, aux États-Unis). |
| EC-RUI-01-3 | Droits d'usage de E05b.1 : libellés courts `brand:reference.usage_right.*` ; `campaign:usage_right.*` disent « vous » à la marque. |
| EC-RUI-01-4 | Page de marque : espace `campaign.brandPage` (A ne l'a pas nommé). |
| EC-RUI-01-5 | « Étape {current} sur {total} : {name} » gardée (la maquette sépare par « · ») : « Marque vérifiée » la partage. |

**À constater par 03 :** `GET /v1/me/verification` ne sert aucun chiffre (badges et demandes seuls). Les quatre libellés de chiffres de l'octroi supposent la ligne de réseau du profil créateur, lecture que `modele-archi.md` §2 ne prévoit que pour E14.1.

## Compte par écran et par statut
| Écran | gardée | nouvelle | modifiée | gelée RU-30 | retirée |
|---|---|---|---|---|---|
| Commun | 43 | 1 | 1 | 0 | 0 |
| Navigation | 6 | 3 | 0 | 0 | 0 |
| E14.1 | 36 | 17 | 0 | 7 | 0 |
| E14.2 | 43 | 5 | 1 | 14 | 5 |
| E14.3 | 53 | 7 | 4 | 28 | 5 |
| E14.4 | 35 | 5 | 2 | 3 | 2 |
| E05b.1 | 41 | 40 | 0 | 2 | 0 |
| Marque vérifiée | 62 | 1 | 0 | 13 | 0 |
| **Total** | 319 | 79 | 8 | 67 | 12 |

## Commun aux parcours E14 (02 ; « hub.return » aussi 03, 04)
| Clé | FR | EN | Statut | Note |
|---|---|---|---|---|
| `verification:hub.return` | `Revenir à mes vérifications` | `Back to my verifications` | nouvelle | S09 ; lien de fin de parcours (E14.2 à E14.4) |
| `verification:ownership.backPrefix` | `Retour à` | `Back to` | gardée | préfixe lu du retour « Mes vérifications » (`hub.title`) |
| `verification:ownership.loading` | `Chargement de la vérification…` | `Loading the verification…` | gardée | aussi E14.1 |
| `verification:ownership.unavailable` | `Nous ne parvenons pas à afficher la vérification pour le moment. Rien n'est perdu : réessayez dans quelques minutes.` | `We cannot show the verification right now. Nothing is lost: try again in a few minutes.` | gardée | aussi E14.1 |
| `verification:ownership.retry` | `Réessayer` | `Try again` | gardée | aussi E14.1 |
| `account:offline` | `Vous êtes hors ligne. Reconnectez-vous à Internet pour enregistrer vos modifications.` | `You are offline. Reconnect to the Internet to save your changes.` | gardée |  |
| `verification:failure.retryLater` | `Une demande a été refusée il y a peu. Vous pourrez en faire une nouvelle dans {delay}.` | `A request was refused a short while ago. You will be able to make a new one in {delay}.` | gardée | échec d'un geste (`ErrorNotice` sous le bouton) |
| `verification:failure.cap` | `Plusieurs demandes ont été refusées ces derniers jours : une nouvelle demande n'est pas possible pour le moment.` | `Several requests were refused in the last days: a new request is not possible for the moment.` | gardée | échec d'un geste (`ErrorNotice` sous le bouton) |
| `verification:failure.alreadyVerified` | `La propriété de ce compte est déjà vérifiée sur ce réseau.` | `The ownership of this account is already verified on this network.` | gardée | échec d'un geste (`ErrorNotice` sous le bouton) |
| `verification:failure.notDraft` | `Cette demande a déjà été envoyée ou n'est plus modifiable. L'écran vient d'être mis à jour.` | `This request has already been sent or can no longer be changed. The screen has just been updated.` | gardée | échec d'un geste (`ErrorNotice` sous le bouton) |
| `verification:failure.gone` | `Cette demande n'existe plus. L'écran vient d'être mis à jour.` | `This request no longer exists. The screen has just been updated.` | gardée | échec d'un geste (`ErrorNotice` sous le bouton) |
| `verification:failure.accountUnavailable` | `Votre demande ne peut pas être traitée tant que votre compte est suspendu.` | `Your request cannot be processed while your account is suspended.` | gardée | échec d'un geste (`ErrorNotice` sous le bouton) |
| `verification:failure.unavailable` | `Le service ne répond pas. Rien n'est perdu : réessayez dans un instant.` | `The service is not answering. Nothing is lost: try again in a moment.` | gardée | échec d'un geste (`ErrorNotice` sous le bouton) |
| `verification:failure.ownershipPrerequisite` | `Faites d'abord vérifier la propriété de ce compte sur ce réseau.` | `Have the ownership of this account verified on this network first.` | gardée | échec d'un geste (`ErrorNotice` sous le bouton) |
| `verification:failure.missingEvidence` | `Déposez au moins une capture avant d'envoyer la demande.` | `Upload at least one screenshot before sending the request.` | gardée | échec d'un geste (`ErrorNotice` sous le bouton) |
| `verification:failure.evidenceCap` | `Cette demande contient déjà le nombre maximal de captures : retirez-en une avant d'en ajouter.` | `This request already holds the maximum number of screenshots: remove one before adding another.` | gardée | échec d'un geste (`ErrorNotice` sous le bouton) |
| `verification:verif.request.duplicate` | `Une demande est déjà en cours pour ce réseau depuis le {date}.` | `A request for this network has been open since {date}.` | gardée |  |
| `verification:verif.request.expired` | `Votre code a expiré. Vous pouvez en générer un nouveau.` | `Your code has expired. You can generate a new one.` | gardée |  |
| `verification:verif.request.pending` | `Votre demande est en cours d'examen.` | `Your request is being reviewed.` | modifiée | 02 ; RU-29, `08` §J (D95) ; non gelée ; aussi suivi « Marque vérifiée » |
| `verification:state.requested` | `Demande en cours depuis le {date}` | `Request open since {date}` | gardée |  |
| `verification:state.started` | `Demande non envoyée, commencée le {date}` | `Request not sent, started on {date}` | gardée |  |
| `verification:state.refused` | `Demande refusée le {date}` | `Request refused on {date}` | gardée |  |
| `verification:refusal.agentMessage` | `Précision de l'équipe INFLUXX :` | `Note from the INFLUXX team:` | gardée |  |
| `verification:refusal.reason.missing_evidence` | `Aucune pièce n'a été jointe à votre demande.` | `No evidence was attached to your request.` | gardée |  |
| `verification:refusal.reason.evidence_too_old` | `La période affichée sur votre capture se termine il y a plus de 30 jours.` | `The period shown on your screenshot ended more than 30 days ago.` | gardée |  |
| `verification:refusal.reason.evidence_unreadable` | `Le compte ou la période ne sont pas lisibles sur votre capture.` | `The account or the period cannot be read on your screenshot.` | gardée |  |
| `verification:refusal.reason.evidence_wrong_source` | `Seules les statistiques officielles du réseau sont acceptées. Une capture issue d'un outil de mesure tiers ne peut pas être retenue.` | `Only the network's official statistics are accepted. A screenshot from a third-party measurement tool cannot be used.` | gardée |  |
| `verification:refusal.reason.evidence_too_wide` | `Votre capture montre des informations concernant d'autres personnes. Recadrez-la en suivant nos instructions.` | `Your screenshot shows information about other people. Crop it following our instructions.` | gardée |  |
| `verification:refusal.reason.ownership_not_proven` | `Le code de vérification n'a pas été trouvé sur votre profil.` | `The verification code was not found on your profile.` | gardée |  |
| `verification:refusal.reason.account_not_public` | `Nous n'avons pas pu consulter votre profil sans être connectés. Rendez-le public le temps du constat, ou renoncez à la vérification de ce réseau.` | `We could not view your profile without being logged in. Make it public for the time of the check, or give up verifying this network.` | gardée |  |
| `verification:refusal.reason.ownership_prerequisite` | `Nous vérifions d'abord que ce compte vous appartient, avant de constater vos chiffres.` | `We first check that this account belongs to you, before observing your figures.` | gardée |  |
| `verification:refusal.reason.evidence_inconsistent` | `Les informations fournies ne concordent pas.` | `The information provided does not match.` | gardée |  |
| `verification:refusal.reason.evidence_suspected_forgery` | `Nous ne pouvons pas retenir cette pièce.` | `We cannot accept this document.` | gardée |  |
| `verification:refusal.reason.shared_account` | `Ce compte semble géré par plusieurs personnes. Nous ne pouvons pas établir sa propriété pour une personne identifiée.` | `This account seems to be run by several people. We cannot establish its ownership for an identified person.` | gardée |  |
| `verification:refusal.reason.agency_managed` | `Les comptes gérés par une agence ne sont pas pris en charge pour le moment.` | `Accounts managed by an agency are not supported for the moment.` | gardée |  |
| `verification:refusal.reason.terms_breach` | `Votre profil ne respecte pas les conditions d'utilisation d'INFLUXX.` | `Your profile does not comply with the INFLUXX terms of use.` | gardée |  |
| `verification:refusal.reason.minor` | `INFLUXX est réservé aux personnes majeures : nous ne pouvons pas traiter votre demande.` | `INFLUXX is for adults only: we cannot process your request.` | gardée |  |
| `verification:refusal.reason.account_unavailable` | `Votre demande ne peut pas être traitée tant que votre compte est suspendu.` | `Your request cannot be processed while your account is suspended.` | gardée |  |
| `verification:refusal.reason.other` | `Votre demande n'a pas pu être acceptée en l'état. Le message de l'équipe INFLUXX :` | `Your request could not be accepted as it stands. The message from the INFLUXX team:` | gardée |  |
| `verification:refusal.next.redeposit` | `Vous pourrez déposer une nouvelle pièce, puis redemander la vérification.` | `You will be able to upload new evidence, then ask for the verification again.` | gardée |  |
| `verification:refusal.next.restartOwnership` | `Vous pouvez recommencer la preuve de propriété : un nouveau code vous sera donné.` | `You can start the proof of ownership again: you will be given a new code.` | gardée |  |
| `verification:refusal.next.makePublic` | `Rendez votre compte public le temps du constat, puis redemandez la vérification.` | `Make your account public for the time of the check, then ask for the verification again.` | gardée |  |
| `verification:refusal.next.askOwnershipFirst` | `Faites d'abord vérifier la propriété de ce compte.` | `First have the ownership of this account verified.` | gardée |  |
| `verification:refusal.next.contact` | `Pour en discuter, contactez INFLUXX depuis l'aide de l'écran de connexion.` | `To discuss it, contact INFLUXX from the help on the sign-in screen.` | gardée |  |
| `verification:refusal.next.none` | `Aucune nouvelle demande n'est possible pour le moment.` | `No new request is possible for the moment.` | gardée |  |

## Navigation et titres (02)
| Clé | FR | EN | Statut | Note |
|---|---|---|---|---|
| `account:nav.accountVerifications` | `Mes vérifications` | `My verifications` | nouvelle | E14-Q1 ; 2e rang de « Compte », créateur |
| `account:hub.items.accountVerifications` | `Faire vérifier vos comptes et votre audience, suivre vos demandes.` | `Get your accounts and audience verified, and follow your requests.` | nouvelle | page-menu C56 |
| `verification:meta.hub` | `Mes vérifications` | `My verifications` | nouvelle | titre de l'onglet (`PAGE_TITLES`) |
| `account:hub.back` | `Mon compte` | `My account` | gardée | E14.1 « ‹ Mon compte » sous 1 024 px |
| `account:hub.backPrefix` | `Retour à` | `Back to` | gardée | E14.1 « ‹ Mon compte » sous 1 024 px |
| `verification:meta.ownership` | `Faire vérifier mon compte` | `Verify my account` | gardée |  |
| `verification:meta.audience` | `Faire vérifier mon audience` | `Verify my audience` | gardée |  |
| `verification:meta.appeal` | `Contester une décision` | `Appeal a decision` | gardée |  |
| `verification:meta.brand` | `Faire vérifier ma marque` | `Verify my brand` | gardée |  |

## E14.1 — Mes vérifications (02)
| Clé | FR | EN | Statut | Note |
|---|---|---|---|---|
| `verification:hub.title` | `Mes vérifications` | `My verifications` | nouvelle | S02, `h1` ; aussi libellé du retour de E14.2 à E14.4 |
| `verification:hub.lead` | `Un badge dit ce qu'un agent INFLUXX a constaté lui-même, sur pièce, à une date donnée. Il s'affiche à côté du réseau concerné.` | `A badge states what an INFLUXX agent has observed first-hand, from evidence, on a given date. It is shown next to the network concerned.` | nouvelle | S02 |
| `verification:hub.due.title` | `{count, plural, one {# vérification demande votre attention} other {# vérifications demandent votre attention}}` | `{count, plural, one {# verification needs your attention} other {# verifications need your attention}}` | nouvelle | S03, bandeau |
| `verification:hub.due.resume` | `{network} : {level, select, audience {dépôt à reprendre} other {vérification du compte à reprendre}}` | `{network}: {level, select, audience {upload to resume} other {account verification to resume}}` | nouvelle | ligne du bandeau ; `level` = `audience` ou `account` |
| `verification:hub.due.renew` | `{network} : code expiré, à renouveler` | `{network}: code expired, to be renewed` | nouvelle |  |
| `verification:hub.due.reconfirm` | `{network} : compte à reconfirmer` | `{network}: account to be reconfirmed` | nouvelle |  |
| `verification:hub.due.refresh` | `{network} : audience à rafraîchir avant le {date}` | `{network}: audience to be refreshed before {date}` | nouvelle | S03 ; `date` = échéance servie |
| `verification:hub.due.restart` | `{network} : {level, select, audience {audience à vérifier de nouveau} other {compte à vérifier de nouveau}}` | `{network}: {level, select, audience {audience to be verified again} other {account to be verified again}}` | nouvelle | redemande sans contestation possible |
| `verification:hub.due.refused` | `{network} : {level, select, audience {demande d'audience refusée} other {demande sur le compte refusée}}, contestable jusqu'au {date}` | `{network}: {level, select, audience {audience request refused} other {account request refused}}, open to appeal until {date}` | nouvelle | S03 |
| `verification:hub.due.revoked` | `{network} : {level, select, audience {badge d'audience retiré} other {badge du compte retiré}}, contestable jusqu'au {date}` | `{network}: {level, select, audience {audience badge removed} other {account badge removed}}, open to appeal until {date}` | nouvelle |  |
| `verification:hub.section.noHandle` | `pseudo et lien à renseigner` | `handle and link to be added` | nouvelle | S04, sous le `h2` réseau quand le pseudo manque |
| `verification:hub.level.account` | `Propriété` | `Ownership` | nouvelle | S04, `h3` ; l'autre est `line.audience` |
| `verification:line.audience` | `Audience` | `Audience` | gardée | S04 |
| `verification:verif.badge.accountVerified.label` | `Compte vérifié — {network}, le {date}` | `Account verified — {network}, on {date}` | gelée RU-30 | S05 ; libellé entier (RU-02) ; aussi E14.2, E14.3 |
| `verification:verif.badge.accountVerified.help` | `INFLUXX a constaté que ce compte appartient au créateur inscrit.` | `INFLUXX confirmed this account belongs to the registered creator.` | gelée RU-30 | S05 ; libellé entier (RU-02) ; aussi E14.2, E14.3 |
| `verification:verif.badge.audienceVerified.label` | `Audience vérifiée — {network}, le {date}` | `Audience verified — {network}, on {date}` | gelée RU-30 | aussi E14.3 |
| `verification:verif.badge.audienceVerified.help` | `Chiffres constatés par INFLUXX sur le tableau de bord {network}, période du {start} au {end}. INFLUXX ne se prononce pas sur l'authenticité des abonnés.` | `Figures observed by INFLUXX in the {network} native dashboard, period {start} to {end}. INFLUXX makes no claim about follower authenticity.` | gelée RU-30 | aussi E14.3 |
| `verification:verif.badge.toRefresh` | `Audience vérifiée le {date} — vérification à rafraîchir.` | `Audience verified on {date} — verification needs refreshing.` | gelée RU-30 | C13 `warning` en texte |
| `verification:verif.badge.toReconfirm` | `Compte vérifié le {date} — à reconfirmer après un changement d'identifiant.` | `Account verified on {date} — to be reconfirmed after a handle change.` | gelée RU-30 | C13 `warning` en texte |
| `verification:verif.expiry.reminder` | `Votre audience vérifiée arrive à échéance le {date}. Déposez une capture récente pour la conserver.` | `Your verified audience expires on {date}. Upload a recent screenshot to keep it.` | gardée |  |
| `verification:verif.expiry.toRefresh` | `Votre audience vérifiée est à rafraîchir. Elle reste affichée avec sa date jusqu'au {date}.` | `Your verified audience needs refreshing. It stays visible with its date until {date}.` | gardée |  |
| `verification:verif.expiry.removed` | `Votre audience vérifiée a expiré. Vos chiffres sont de nouveau affichés comme déclarés.` | `Your verified audience has expired. Your figures are shown as declared again.` | gardée |  |
| `verification:verif.reconfirm.notice` | `Vous avez modifié l'identifiant de votre compte {network}. Pour conserver votre badge, refaites la preuve de propriété depuis votre espace INFLUXX.` | `You changed the handle of your {network} account. To keep your badge, prove ownership again from your INFLUXX space.` | gardée |  |
| `verification:line.absent.account` | `Pas encore vérifié. Un agent INFLUXX constate que ce compte vous appartient en lisant un code sur votre profil public.` | `Not verified yet. An INFLUXX agent confirms that this account is yours by reading a code on your public profile.` | gardée | S06, S10 |
| `verification:line.absent.audience` | `Pas encore vérifiée.` | `Not verified yet.` | gardée | S06, S10 |
| `verification:line.absent.audienceNeedsAccount` | `L'audience se vérifie une fois la propriété du compte constatée sur ce réseau.` | `The audience is verified once the ownership of the account is confirmed on this network.` | gardée | S06, S10 |
| `verification:line.needIdentifier` | `Renseignez d'abord le pseudo et le lien de ce compte : sans eux, l'agent ne sait pas où chercher le code.` | `First fill in the handle and the link of this account: without them, the agent does not know where to look for the code.` | gardée | S08 |
| `verification:line.cta.start` | `Faire vérifier ce compte` | `Verify this account` | gardée | `on` : suffixe lu « pour {network} » |
| `verification:line.cta.resume` | `Reprendre la vérification` | `Resume the verification` | gardée | `on` : suffixe lu « pour {network} » |
| `verification:line.cta.restart` | `Redemander la vérification` | `Ask for the verification again` | gardée | `on` : suffixe lu « pour {network} » |
| `verification:line.cta.renew` | `Générer un nouveau code` | `Generate a new code` | gardée | `on` : suffixe lu « pour {network} » |
| `verification:line.cta.reconfirm` | `Reconfirmer ce compte` | `Reconfirm this account` | gardée | `on` : suffixe lu « pour {network} » |
| `verification:line.cta.see` | `Voir la demande` | `See the request` | gardée | `on` : suffixe lu « pour {network} » |
| `verification:line.cta.on` | `pour {network}` | `for {network}` | gardée | `on` : suffixe lu « pour {network} » |
| `verification:line.cta.audienceStart` | `Faire vérifier mon audience` | `Verify my audience` | gardée | `on` : suffixe lu « pour {network} » |
| `verification:line.cta.audienceResume` | `Reprendre le dépôt` | `Resume the upload` | gardée | `on` : suffixe lu « pour {network} » |
| `verification:line.cta.audienceRestart` | `Redéposer une capture` | `Upload a screenshot again` | gardée | `on` : suffixe lu « pour {network} » |
| `verification:line.cta.audienceRefresh` | `Rafraîchir mon audience` | `Refresh my audience` | gardée | `on` : suffixe lu « pour {network} » |
| `verification:line.cta.fillIdentifier` | `Renseigner le pseudo et le lien` | `Fill in the handle and the link` | gardée | `on` : suffixe lu « pour {network} » |
| `verification:hub.revokedOn` | `Badge retiré le {date}` | `Badge removed on {date}` | nouvelle | retrait, titre du C13 `error` |
| `verification:verif.revoked.notice` | `Votre badge a été retiré : {reason}` | `Your badge was removed: {reason}` | gardée |  |
| `verification:revocation.reason.forged_evidence` | `Une pièce ou une information fournie pour cette vérification s'est révélée inexacte.` | `A document or piece of information provided for this verification turned out to be inaccurate.` | gardée |  |
| `verification:revocation.reason.account_closed` | `Le compte de réseau social concerné a été supprimé, fermé ou n'est plus accessible.` | `The social media account concerned has been deleted, closed or is no longer accessible.` | gardée |  |
| `verification:revocation.reason.owner_changed` | `Le compte de réseau social concerné a changé de titulaire.` | `The social media account concerned has changed hands.` | gardée |  |
| `verification:revocation.reason.terms_breach` | `Votre profil ne respecte pas les conditions d'utilisation d'INFLUXX.` | `Your profile does not comply with the INFLUXX terms of use.` | gardée |  |
| `verification:revocation.reason.influx_error` | `INFLUXX a accordé ce badge par erreur. Vous n'y êtes pour rien et nous vous présentons nos excuses.` | `INFLUXX granted this badge by mistake. You are not at fault, and we apologise.` | gardée |  |
| `verification:revocation.reason.company_dissolved` | `La société a été radiée du registre public.` | `The company has been struck off the public register.` | gardée |  |
| `verification:revocation.reason.domain_transferred` | `Le domaine de votre site a changé de titulaire.` | `Your website's domain has changed hands.` | gardée |  |
| `verification:appeal.cta` | `Contester cette décision` | `Appeal this decision` | gardée | S07 |
| `verification:appeal.see` | `Voir ma contestation` | `See my appeal` | gardée | S07 |
| `verification:appeal.window` | `Vous pouvez contester cette décision pendant {days, plural, one {# jour} other {# jours}}.` | `You can appeal this decision for {days, plural, one {# day} other {# days}}.` | gardée | S07 |
| `verification:appeal.until` | `Vous pouvez la contester jusqu'au {date}.` | `You can appeal it until {date}.` | gardée | S07 |
| `verification:appeal.state.open` | `Contestation envoyée le {date}. Elle est en cours d'examen.` | `Appeal sent on {date}. It is being reviewed.` | gardée | aussi E14.4 |
| `verification:appeal.state.decided` | `Contestation tranchée le {date}.` | `Appeal decided on {date}.` | gardée | aussi E14.4 |
| `verification:appeal.state.withdrawn` | `Cette contestation n'a plus d'objet : votre situation a changé depuis.` | `This appeal no longer applies: your situation has changed since.` | gardée | aussi E14.4 |
| `verification:hub.empty.title` | `Aucun réseau à vérifier` | `No network to verify yet` | nouvelle | C08 `empty` |
| `verification:hub.empty.text` | `Ajoutez un réseau à votre profil : sa vérification se demande ensuite ici.` | `Add a network to your profile: you can then ask for its verification here.` | nouvelle |  |
| `verification:hub.empty.cta` | `Compléter mon profil` | `Complete my profile` | nouvelle |  |
| `verification:hub.advertiserQuote` | `Ce qu'une marque lit à côté d'un badge : « {sentence} »` | `What a brand reads next to a badge: “{sentence}”` | nouvelle | S11 ; `sentence` = `verif.advertiser.disclaimer` |
| `verification:verif.advertiser.disclaimer` | `Ce badge indique qu'un chiffre a été constaté sur pièce par INFLUXX à la date affichée. Il ne garantit ni l'authenticité des abonnés, ni les résultats d'une campagne.` | `This badge means a figure was checked by INFLUXX against evidence on the date shown. It does not guarantee follower authenticity or campaign results.` | gelée RU-30 | E14-Q7 : citée telle quelle (« d'une campagne ») ; la maquette dit « d'une collaboration », non repris |

## E14.2 — Propriété du compte (02)
| Clé | FR | EN | Statut | Note |
|---|---|---|---|---|
| `verification:ownership.title` | `Faire vérifier mon compte {network}` | `Verify my {network} account` | gardée | S01 |
| `verification:ownership.steps.progress` | `Étape {current} sur {total} : {name}` | `Step {current} of {total}: {name}` | gardée | deux étapes ; `progress` sert aussi « Marque vérifiée » |
| `verification:ownership.steps.code` | `Copier le code` | `Copy the code` | gardée | deux étapes ; `progress` sert aussi « Marque vérifiée » |
| `verification:ownership.steps.confirm` | `Confirmation` | `Confirmation` | gardée | deux étapes ; `progress` sert aussi « Marque vérifiée » |
| `verification:ownership.affirm.title` | `Ce que ce badge affirme` | `What this badge states` | gelée RU-30 | `title` : `h2` hors écran |
| `verification:ownership.affirm.intro` | `Quand un agent INFLUXX aura constaté le code sur votre profil, le badge affirme quatre choses, et pas une de plus.` | `Once an INFLUXX agent has seen the code on your profile, the badge states four things, and not one more.` | gelée RU-30 | `title` : `h2` hors écran |
| `verification:ownership.affirm.yesTitle` | `Ce que le badge « Compte vérifié » affirme` | `What the “Account verified” badge states` | nouvelle | S02, `h3` de la colonne `yes` |
| `verification:ownership.affirm.items.fact` | `Qu'un fait précis a été constaté : ici, que ce compte appartient au créateur inscrit.` | `That a precise fact was observed: here, that this account belongs to the registered creator.` | gelée RU-30 | les puces courtes de la maquette ne sont pas reprises |
| `verification:ownership.affirm.items.evidence` | `Qu'il a été constaté sur pièce, pas sur déclaration : l'agent lit le code sur votre profil public.` | `That it was observed from evidence, not from a declaration: the agent reads the code on your public profile.` | gelée RU-30 | les puces courtes de la maquette ne sont pas reprises |
| `verification:ownership.affirm.items.agent` | `Qu'il a été constaté par un agent INFLUXX nommé. Son nom reste interne.` | `That it was observed by a named INFLUXX agent. The name stays internal.` | gelée RU-30 | les puces courtes de la maquette ne sont pas reprises |
| `verification:ownership.affirm.items.date` | `Qu'il a été constaté à une date donnée, depuis une source donnée : la date s'affiche à côté du badge.` | `That it was observed on a given date, from a given source: the date is shown next to the badge.` | gelée RU-30 | les puces courtes de la maquette ne sont pas reprises |
| `verification:ownership.affirm.not.title` | `Ce qu'il n'affirme pas` | `What it does not state` | gelée RU-30 | les 5 négations, ouvertes ; aussi E14.3 |
| `verification:ownership.affirm.not.authenticity` | `INFLUXX ne se prononce pas sur l'authenticité des abonnés.` | `INFLUXX makes no claim about follower authenticity.` | gelée RU-30 | les 5 négations, ouvertes ; aussi E14.3 |
| `verification:ownership.affirm.not.stability` | `Que l'audience restera stable.` | `That the audience will stay stable.` | gelée RU-30 | les 5 négations, ouvertes ; aussi E14.3 |
| `verification:ownership.affirm.not.performance` | `Quelle performance une campagne obtiendra.` | `What performance a campaign will get.` | gelée RU-30 | les 5 négations, ouvertes ; aussi E14.3 |
| `verification:ownership.affirm.not.quality` | `Que le créateur est sérieux, professionnel, fiable ou de qualité.` | `That the creator is serious, professional, reliable or of quality.` | gelée RU-30 | les 5 négations, ouvertes ; aussi E14.3 |
| `verification:ownership.affirm.not.commitments` | `Que le créateur respectera ses engagements.` | `That the creator will keep their commitments.` | gelée RU-30 | les 5 négations, ouvertes ; aussi E14.3 |
| `verification:ownership.affirm.todo` | `Pour l'obtenir, INFLUXX vous donne un code à coller dans la biographie de votre compte {network}. Un agent le lit en ligne, sans être connecté. Cela prend quelques minutes.` | `To get it, INFLUXX gives you a code to paste into the bio of your {network} account. An agent reads it online, without being logged in. It takes a few minutes.` | gardée | sans demande |
| `verification:ownership.affirm.continue` | `J'ai compris, obtenir mon code` | `I understand, get my code` | gardée | sans demande |
| `verification:ownership.affirm.preview.title` | `Ce que les marques verront` | `What brands will see` | gardée |  |
| `verification:ownership.affirm.preview.example` | `Exemple : la date affichée sera celle du constat.` | `Example: the date shown will be the date of the check.` | gardée |  |
| `verification:ownership.affirm.preview.never` | `Jamais affichés : le pseudo de votre compte, un lien vers votre profil, le nom de l'agent, les notes internes.` | `Never shown: the handle of your account, a link to your profile, the name of the agent, the internal notes.` | gelée RU-30 |  |
| `verification:ownership.code.label` | `Votre code` | `Your code` | gardée | `h2` « Votre code » et libellé de C52 ; aussi « Marque vérifiée » |
| `verification:ownership.code.copy` | `Copier` | `Copy` | gardée | S03 ; `copied` aussi annoncé ; aussi « Marque vérifiée » |
| `verification:ownership.code.copied` | `Code copié` | `Code copied` | gardée | S03 ; `copied` aussi annoncé ; aussi « Marque vérifiée » |
| `verification:ownership.code.copyFailed` | `La copie n'a pas fonctionné : sélectionnez le code et copiez-le à la main.` | `Copying did not work: select the code and copy it by hand.` | gardée | S03 ; `copied` aussi annoncé ; aussi « Marque vérifiée » |
| `verification:verif.ownership.codeExpiry` | `Ce code est valable jusqu'au {date}.` | `This code is valid until {date}.` | gardée | S03 |
| `verification:ownership.code.where.instagram` | `Où le coller : dans la biographie de votre profil Instagram.` | `Where to paste it: in the bio of your Instagram profile.` | gardée | consigne 1 (E14-Q6), `other` en repli ; à l'étape 2 aussi |
| `verification:ownership.code.where.tiktok` | `Où le coller : dans la biographie de votre profil TikTok.` | `Where to paste it: in the bio of your TikTok profile.` | gardée | consigne 1 (E14-Q6), `other` en repli ; à l'étape 2 aussi |
| `verification:ownership.code.where.youtube` | `Où le coller : dans la description de votre chaîne YouTube (rubrique À propos).` | `Where to paste it: in the description of your YouTube channel (About section).` | gardée | consigne 1 (E14-Q6), `other` en repli ; à l'étape 2 aussi |
| `verification:ownership.code.where.facebook` | `Où le coller : dans la présentation de votre page Facebook.` | `Where to paste it: in the intro of your Facebook page.` | gardée | consigne 1 (E14-Q6), `other` en repli ; à l'étape 2 aussi |
| `verification:ownership.code.where.linkedin` | `Où le coller : dans la section À propos de votre page LinkedIn.` | `Where to paste it: in the About section of your LinkedIn page.` | gardée | consigne 1 (E14-Q6), `other` en repli ; à l'étape 2 aussi |
| `verification:ownership.code.where.x` | `Où le coller : dans la biographie de votre profil X.` | `Where to paste it: in the bio of your X profile.` | gardée | consigne 1 (E14-Q6), `other` en repli ; à l'étape 2 aussi |
| `verification:ownership.code.where.snapchat` | `Où le coller : dans la description de votre profil public Snapchat.` | `Where to paste it: in the description of your public Snapchat profile.` | gardée | consigne 1 (E14-Q6), `other` en repli ; à l'étape 2 aussi |
| `verification:ownership.code.where.twitch` | `Où le coller : dans le panneau À propos de votre chaîne Twitch.` | `Where to paste it: in the About panel of your Twitch channel.` | gardée | consigne 1 (E14-Q6), `other` en repli ; à l'étape 2 aussi |
| `verification:ownership.code.where.pinterest` | `Où le coller : dans la description de votre profil Pinterest.` | `Where to paste it: in the description of your Pinterest profile.` | gardée | consigne 1 (E14-Q6), `other` en repli ; à l'étape 2 aussi |
| `verification:ownership.code.where.threads` | `Où le coller : dans la biographie de votre profil Threads.` | `Where to paste it: in the bio of your Threads profile.` | gardée | consigne 1 (E14-Q6), `other` en repli ; à l'étape 2 aussi |
| `verification:ownership.code.where.other` | `Où le coller : dans un champ public et modifiable de votre profil, comme la biographie ou la description.` | `Where to paste it: in a public, editable field of your profile, such as the bio or the description.` | gardée | consigne 1 (E14-Q6), `other` en repli ; à l'étape 2 aussi |
| `verification:ownership.code.steps.paste` | `Collez le code, puis enregistrez.` | `Paste the code, then save.` | nouvelle | S04, consigne 2 |
| `verification:ownership.code.steps.send` | `Revenez ici et envoyez votre demande.` | `Come back here and send your request.` | nouvelle | consigne 3 |
| `verification:ownership.code.observed` | `Nous le constatons nous-mêmes en ligne. Vous pourrez le retirer dès que le constat est enregistré.` | `We check it online ourselves. You can remove it as soon as the check is recorded.` | nouvelle | S04, phrase de constat, sans « biographie » |
| `verification:verif.ownership.instructions` | `Collez ce code dans la biographie de votre compte {network}. Nous le constatons nous-mêmes en ligne. Vous pourrez le retirer dès que le constat est enregistré.` | `Paste this code into your {network} bio. We check it online ourselves. You can remove it as soon as the check is recorded.` | gardée | plus affichée sur E14.2 ; clé de `08` §J, non retirée (assertion e2e remplacée) |
| `verification:verif.ownership.neverAsk` | `INFLUXX ne vous demandera jamais votre mot de passe, ni un accès à votre compte, ni un code reçu par message.` | `INFLUXX will never ask for your password, access to your account, or a code you received by message.` | gelée RU-30 | S05, C17 `info`, hors repli |
| `verification:ownership.code.fold` | `Ce qui ne suffit pas, et le compte privé` | `What is not enough, and private accounts` | nouvelle | S06, titre du repli C26 |
| `verification:ownership.code.public` | `Votre compte doit être consultable sans connexion : si le code n'est pas visible publiquement, la propriété n'est pas établie.` | `Your account must be viewable without logging in: if the code is not publicly visible, ownership is not established.` | gardée | dans le repli, entier |
| `verification:ownership.code.notAccepted.title` | `Ce que nous n'acceptons pas` | `What we do not accept` | gardée | dans le repli, entiers ; le résumé de la maquette n'est pas repris |
| `verification:ownership.code.notAccepted.intro` | `Seul le code lu en ligne par l'agent compte. Aucune de ces preuves n'est retenue :` | `Only the code read online by the agent counts. None of these is accepted as proof:` | gardée | dans le repli, entiers ; le résumé de la maquette n'est pas repris |
| `verification:ownership.code.notAccepted.dm` | `un message privé envoyé depuis le compte` | `a private message sent from the account` | gardée | dans le repli, entiers ; le résumé de la maquette n'est pas repris |
| `verification:ownership.code.notAccepted.connected` | `la capture d'un espace connecté` | `a screenshot of a logged-in space` | gardée | dans le repli, entiers ; le résumé de la maquette n'est pas repris |
| `verification:ownership.code.notAccepted.bio` | `la capture du champ de biographie` | `a screenshot of the bio field` | gardée | dans le repli, entiers ; le résumé de la maquette n'est pas repris |
| `verification:ownership.code.notAccepted.oath` | `une attestation sur l'honneur` | `a sworn statement` | gardée | dans le repli, entiers ; le résumé de la maquette n'est pas repris |
| `verification:ownership.code.notAccepted.link` | `un lien de profil seul` | `a profile link alone` | gardée | dans le repli, entiers ; le résumé de la maquette n'est pas repris |
| `verification:ownership.code.notAccepted.video` | `un appel vidéo` | `a video call` | gardée | dans le repli, entiers ; le résumé de la maquette n'est pas repris |
| `verification:ownership.code.notAccepted.credentials` | `la transmission d'identifiants` | `handing over credentials` | gardée | dans le repli, entiers ; le résumé de la maquette n'est pas repris |
| `verification:ownership.code.pasted` | `J'ai collé le code : envoyer ma demande` | `I have pasted the code: send my request` | modifiée | S07, bouton, à la ligne |
| `verification:ownership.code.renew` | `Nouveau code` | `New code` | gardée | aussi « Marque vérifiée » |
| `verification:ownership.code.renewExpired` | `Générer un nouveau code` | `Generate a new code` | gardée | aussi « Marque vérifiée » |
| `verification:ownership.code.renewHelp` | `Un nouveau code remplace aussitôt le précédent.` | `A new code replaces the previous one right away.` | gardée | aussi « Marque vérifiée » |
| `verification:ownership.cancel` | `Annuler la demande` | `Cancel the request` | gardée | aussi E14.3 et « Marque vérifiée » |
| `verification:ownership.confirm.body` | `Demande envoyée. Un agent INFLUXX vérifiera votre compte.` | `Request sent. An INFLUXX agent will verify your account.` | gardée | étape 2 ; aucun délai chiffré (RU-29) |
| `verification:ownership.confirm.keepCode` | `Laissez le code dans votre biographie jusqu'à ce que le constat soit enregistré. Vous pourrez alors le retirer.` | `Leave the code in your bio until the check is recorded. You can then remove it.` | gardée | étape 2 ; aucun délai chiffré (RU-29) |
| `verification:ownership.done.title` | `Compte vérifié` | `Account verified` | gardée | octroi ; retour par `hub.return` |
| `verification:ownership.done.removeCode` | `Le constat est enregistré : vous pouvez retirer le code de votre biographie.` | `The check is recorded: you can remove the code from your bio.` | gardée | octroi ; retour par `hub.return` |
| `verification:ownership.steps.affirm` | `Ce que le badge affirme` | `What the badge states` | retirée | 02 ; trois étapes devenues deux |
| `verification:ownership.code.title` | `Copiez votre code` | `Copy your code` | retirée | 02 ; remplacée par `ownership.code.label` |
| `verification:ownership.confirm.title` | `Demande envoyée` | `Request sent` | retirée | 02 ; pas de `h2` répété |
| `verification:ownership.confirm.state` | `L'état de la demande est visible dans la ligne de ce réseau de votre profil.` | `The state of the request is shown in the line of this network on your profile.` | retirée | 03, dernier appelant `AudienceScreen` |
| `verification:ownership.confirm.back` | `Voir l'état sur mon profil` | `See the state on my profile` | retirée | 03, dernier appelant ; remplacée par `hub.return` |

## E14.3 — Audience (03)
| Clé | FR | EN | Statut | Note |
|---|---|---|---|---|
| `verification:audience.title` | `Faire vérifier mon audience {network}` | `Verify my {network} audience` | gardée | S01 ; les étapes « n sur 3 » disparaissent |
| `verification:audience.conditionMet` | `condition remplie` | `requirement met` | nouvelle | S01, après le badge « Compte vérifié » daté |
| `verification:audience.locked.title` | `Faites d'abord vérifier la propriété du compte` | `Have the account ownership verified first` | gardée | verrou (RG12) |
| `verification:audience.locked.body` | `Un agent INFLUXX constate vos chiffres sur le tableau de bord d'un compte dont il sait qu'il vous appartient. La propriété de votre compte {network} doit donc être vérifiée avant son audience.` | `An INFLUXX agent reads your figures in the dashboard of an account they know is yours. The ownership of your {network} account must therefore be verified before its audience.` | gardée | verrou (RG12) |
| `verification:audience.locked.cta` | `Faire vérifier mon compte {network}` | `Verify my {network} account` | gardée | verrou (RG12) |
| `verification:audience.affirm.title` | `Ce que ce badge affirme` | `What this badge states` | gelée RU-30 | `title` : `h2` hors écran |
| `verification:audience.affirm.intro` | `Quand un agent INFLUXX aura constaté vos chiffres sur le tableau de bord de {network}, le badge affirme quatre choses, et pas une de plus.` | `Once an INFLUXX agent has checked your figures in the {network} dashboard, the badge states four things, and not one more.` | gelée RU-30 | `title` : `h2` hors écran |
| `verification:audience.affirm.yesTitle` | `Ce que le badge « Audience vérifiée » affirme` | `What the “Audience verified” badge states` | nouvelle | S02, colonne `yes` ; le paragraphe condensé de la maquette n'est pas repris |
| `verification:audience.affirm.items.fact` | `Que vos chiffres d'audience ont été constatés : abonnés, rythme de publication, commentaires moyens par publication.` | `That your audience figures were checked: followers, posting rhythm, average comments per post.` | gelée RU-30 |  |
| `verification:audience.affirm.items.evidence` | `Qu'ils l'ont été sur pièce, pas sur déclaration : une capture du tableau de bord natif de {network}.` | `That they were checked against evidence, not on your word: a screenshot of the native {network} dashboard.` | gelée RU-30 |  |
| `verification:audience.affirm.items.agent` | `Qu'ils l'ont été par un agent INFLUXX nommé. Son nom reste interne.` | `That they were checked by a named INFLUXX agent. The name stays internal.` | gelée RU-30 |  |
| `verification:audience.affirm.items.date` | `Qu'ils l'ont été à une date donnée, sur une période donnée : la date, la période et la source s'affichent à côté du badge.` | `That they were checked on a given date, over a given period: the date, the period and the source are shown beside the badge.` | gelée RU-30 |  |
| `verification:audience.affirm.refresh` | `Votre badge d'audience est à rafraîchir : déposez une capture récente pour en obtenir un nouveau, daté du jour du nouveau constat.` | `Your audience badge needs refreshing: upload a recent screenshot to get a new one, dated the day of the new check.` | gardée |  |
| `verification:audience.affirm.todo` | `Pour l'obtenir, vous déposez une ou plusieurs captures du tableau de bord natif de {network}. Un agent INFLUXX lit lui-même les chiffres : vous n'avez rien à saisir.` | `To get it, you upload one or more screenshots of the native {network} dashboard. An INFLUXX agent reads the figures themselves: you type nothing.` | gardée |  |
| `verification:audience.affirm.continue` | `J'ai compris, déposer mes captures` | `I understand, upload my screenshots` | gardée |  |
| `verification:audience.affirm.continueRefresh` | `Déposer une capture récente` | `Upload a recent screenshot` | gardée |  |
| `verification:audience.preview.title` | `Ce que les marques verront` | `What brands will see` | gardée |  |
| `verification:audience.preview.example` | `Exemple : la date affichée sera celle du constat.` | `Example: the date shown will be the date of the check.` | gardée |  |
| `verification:audience.preview.help` | `Chiffres constatés par INFLUXX sur le tableau de bord {network}, avec la période couverte par votre capture. INFLUXX ne se prononce pas sur l'authenticité des abonnés.` | `Figures observed by INFLUXX in the {network} native dashboard, with the period covered by your screenshot. INFLUXX makes no claim about follower authenticity.` | gelée RU-30 |  |
| `verification:audience.preview.public.title` | `Visible d'une marque` | `Visible to a brand` | gelée RU-30 |  |
| `verification:audience.preview.public.level` | `Le niveau du badge et le réseau concerné.` | `The badge level and the network concerned.` | gelée RU-30 |  |
| `verification:audience.preview.public.date` | `La date du constat.` | `The date of the check.` | gelée RU-30 |  |
| `verification:audience.preview.public.period` | `La période couverte par vos captures.` | `The period covered by your screenshots.` | gelée RU-30 |  |
| `verification:audience.preview.public.source` | `La source : le tableau de bord natif de {network}.` | `The source: the native {network} dashboard.` | gelée RU-30 |  |
| `verification:audience.preview.public.bands` | `Vos chiffres en tranches, jamais en valeurs exactes.` | `Your figures as ranges, never as exact values.` | gelée RU-30 |  |
| `verification:audience.preview.internal.title` | `Jamais affiché à une marque` | `Never shown to a brand` | gelée RU-30 |  |
| `verification:audience.preview.internal.pieces` | `Vos captures, sous aucune forme.` | `Your screenshots, in any form.` | gelée RU-30 |  |
| `verification:audience.preview.internal.exact` | `Les valeurs exactes constatées : une marque ne les lit qu'après la révélation des identités d'une mise en relation.` | `The exact figures observed: a brand reads them only once the identities of a connection have been revealed.` | gelée RU-30 |  |
| `verification:audience.preview.internal.gap` | `L'écart entre ce que vous avez déclaré et ce qui a été constaté.` | `The gap between what you declared and what was observed.` | gelée RU-30 |  |
| `verification:audience.preview.internal.handle` | `Le pseudo de votre compte et le lien vers votre profil.` | `Your account handle and the link to your profile.` | gelée RU-30 |  |
| `verification:audience.preview.internal.agent` | `Le nom de l'agent, ses notes internes et l'historique des refus.` | `The agent's name, their internal notes and the history of refusals.` | gelée RU-30 |  |
| `verification:audience.deposit.expected.title` | `La capture attendue` | `The screenshot we expect` | modifiée | S03, `h2` ; le réseau reste dit par la phrase suivante |
| `verification:audience.deposit.expected.instagram` | `Les statistiques du compte professionnel (« Insights »). Doivent être lisibles : l'identifiant du compte, le nombre d'abonnés, la couverture, la période affichée, les pays principaux.` | `The professional account statistics ("Insights"). These must be readable: the account name, the follower count, the reach, the period shown, the main countries.` | gardée | S03 |
| `verification:audience.deposit.expected.tiktok` | `L'espace analytique du compte. Doivent être lisibles : l'identifiant, les abonnés, les vues, la période, les territoires.` | `The account's analytics space. These must be readable: the account name, the followers, the views, the period, the territories.` | gardée | S03 |
| `verification:audience.deposit.expected.youtube` | `L'espace créateur (« YouTube Studio »). Doivent être lisibles : le nom de la chaîne, les abonnés, les vues, la période, les pays.` | `The creator space ("YouTube Studio"). These must be readable: the channel name, the subscribers, the views, the period, the countries.` | gardée | S03 |
| `verification:audience.deposit.expected.other` | `L'outil de statistiques natif de {network}, ou son équivalent. Mêmes exigences, sans dérogation : l'identifiant du compte, le nombre d'abonnés et la période affichée doivent être lisibles.` | `The native statistics tool of {network}, or its equivalent. The same requirements, no exception: the account name, the follower count and the period shown must be readable.` | gardée | S03 |
| `verification:audience.deposit.expected.thirdParty` | `Une capture issue d'un outil de mesure tiers ou d'un rapport d'agence, ou des chiffres retapés, ne sont jamais retenus.` | `A screenshot from a third-party measurement tool or an agency report, or figures retyped by hand, are never accepted.` | gardée | S03 |
| `verification:audience.deposit.instructions.see.title` | `Ce que nous devons voir` | `What we need to see` | gelée RU-30 | C65 `yes` |
| `verification:audience.deposit.instructions.see.text` | `Le nom de votre compte, la période affichée, le nombre d'abonnés.` | `Your account name, the period shown, your follower count.` | gelée RU-30 | C65 `yes` |
| `verification:audience.deposit.instructions.hide.title` | `Ce que vous devez masquer ou recadrer avant d'envoyer` | `What you must hide or crop before sending` | gelée RU-30 | C65 `hide` |
| `verification:audience.deposit.instructions.hide.text` | `Les noms et photos d'autres personnes, les commentaires, les messages, les notifications, tout ce qui ne concerne pas vos chiffres.` | `The names and photos of other people, comments, messages, notifications, anything that is not your figures.` | gelée RU-30 | C65 `hide` |
| `verification:audience.deposit.instructions.never.title` | `Ce que nous ne demandons jamais` | `What we never ask for` | gelée RU-30 | C65 `no` |
| `verification:audience.deposit.instructions.never.text` | `Votre mot de passe, un accès à votre compte, une capture de vos messages privés.` | `Your password, access to your account, a screenshot of your private messages.` | gelée RU-30 | C65 `no` |
| `verification:audience.deposit.instructions.why` | `Un espace analytique montre souvent des informations sur d'autres personnes : une capture trop large est refusée, puis supprimée aussitôt.` | `An analytics space often shows information about other people: a screenshot that is too wide is refused, then deleted at once.` | gelée RU-30 |  |
| `verification:verif.evidence.freshness` | `Votre capture doit couvrir une période se terminant il y a moins de 30 jours.` | `Your screenshot must cover a period ending less than 30 days ago.` | gardée |  |
| `verification:audience.deposit.pieces.title` | `Vos captures` | `Your screenshots` | gardée | S04, `h2` |
| `verification:audience.deposit.formats` | `PNG, JPEG ou WebP, {size} Mo au plus par image. Les PDF sont refusés : faites une capture d'écran.` | `PNG, JPEG or WebP, {size} MB at most per image. PDFs are refused: take a screenshot instead.` | gardée | aucun nombre maximal de fichiers écrit (EC-RUI-B-2) |
| `verification:audience.deposit.private` | `Vos captures ne sont lues que par les agents INFLUXX, jamais par une marque. Le nom du fichier n'est ni lu ni conservé, et les données cachées de l'image, comme le lieu de la prise de vue, sont supprimées.` | `Your screenshots are read by INFLUXX agents only, never by a brand. The file name is neither read nor kept, and the hidden data of the image, such as where it was taken, is removed.` | gelée RU-30 |  |
| `verification:audience.deposit.pieces.none` | `Aucune capture déposée pour le moment.` | `No screenshot uploaded yet.` | gardée | `item` ou `itemUnsized` = nom de la ligne C64 ; jamais le nom du fichier |
| `verification:audience.deposit.pieces.count` | `{count, plural, one {# capture déposée} other {# captures déposées}}` | `{count, plural, one {# screenshot uploaded} other {# screenshots uploaded}}` | gardée | `item` ou `itemUnsized` = nom de la ligne C64 ; jamais le nom du fichier |
| `verification:audience.deposit.pieces.item` | `Capture {number} : {width} × {height} px, {size}` | `Screenshot {number}: {width} × {height} px, {size}` | gardée | `item` ou `itemUnsized` = nom de la ligne C64 ; jamais le nom du fichier |
| `verification:audience.deposit.pieces.itemUnsized` | `Capture {number}` | `Screenshot {number}` | gardée | `item` ou `itemUnsized` = nom de la ligne C64 ; jamais le nom du fichier |
| `verification:audience.deposit.pieces.remove` | `Retirer` | `Remove` | gardée | `item` ou `itemUnsized` = nom de la ligne C64 ; jamais le nom du fichier |
| `verification:audience.deposit.pieces.removeLabel` | `Retirer la capture {number}` | `Remove screenshot {number}` | gardée | `item` ou `itemUnsized` = nom de la ligne C64 ; jamais le nom du fichier |
| `verification:audience.deposit.pieces.deposited` | `Déposé` | `Uploaded` | nouvelle | S04, détail d'une pièce déposée (C64) |
| `verification:audience.deposit.pieces.announce.added` | `Capture {number} déposée.` | `Screenshot {number} uploaded.` | nouvelle | `Announcer` |
| `verification:audience.deposit.pieces.announce.removed` | `Capture {number} retirée.` | `Screenshot {number} removed.` | nouvelle | `Announcer` |
| `verification:audience.deposit.pieces.announce.failed` | `Image de {size} non déposée : {reason}` | `{size} image not uploaded: {reason}` | nouvelle | `Announcer` ; `reason` = `audience.errors.*` |
| `verification:audience.deposit.attempt.name` | `Image de {size}` | `{size} image` | nouvelle | nom d'une tentative (scindé, S §3) |
| `verification:audience.deposit.attempt.waiting` | `En attente d'envoi` | `Waiting to be sent` | modifiée | détail |
| `verification:audience.deposit.attempt.sending` | `Envoi en cours` | `Sending` | modifiée | détail |
| `verification:audience.deposit.attempt.failed` | `Non déposée` | `Not uploaded` | modifiée | détail, suivi du motif en texte d'erreur |
| `verification:audience.deposit.attempt.retry` | `Réessayer l'envoi` | `Try sending again` | gardée |  |
| `verification:audience.deposit.attempt.dismiss` | `Écarter` | `Dismiss` | gardée |  |
| `verification:audience.deposit.choose` | `Ajouter des images` | `Add images` | gardée | S06 ; « Retirez le fichier refusé » de la maquette non repris (envoi permis, F1) |
| `verification:audience.deposit.chooseMore` | `Ajouter d'autres images` | `Add more images` | gardée | S06 ; « Retirez le fichier refusé » de la maquette non repris (envoi permis, F1) |
| `verification:audience.deposit.chooseHelp` | `Vous pouvez en choisir plusieurs à la fois : elles partent une par une.` | `You can pick several at once: they are sent one after the other.` | gardée | S06 ; « Retirez le fichier refusé » de la maquette non repris (envoi permis, F1) |
| `verification:audience.deposit.submit` | `Envoyer ma demande` | `Send my request` | gardée | S06 ; « Retirez le fichier refusé » de la maquette non repris (envoi permis, F1) |
| `verification:audience.deposit.submitHelp` | `Déposez au moins une capture pour envoyer la demande.` | `Upload at least one screenshot to send the request.` | gardée | S06 ; « Retirez le fichier refusé » de la maquette non repris (envoi permis, F1) |
| `verification:audience.errors.empty` | `Ce fichier est vide : choisissez-en un autre.` | `This file is empty: choose another one.` | gardée | S05 ; motif de la ligne en échec |
| `verification:audience.errors.unsupported_type` | `Ce fichier n'est pas une image PNG, JPEG ou WebP. Les PDF sont refusés : faites une capture d'écran du tableau de bord.` | `This file is not a PNG, JPEG or WebP image. PDFs are refused: take a screenshot of the dashboard.` | gardée | S05 ; motif de la ligne en échec |
| `verification:audience.errors.undecodable` | `Cette image n'a pas pu être lue. Choisissez-en une autre, ou refaites la capture.` | `This image could not be read. Choose another one, or take the screenshot again.` | gardée | S05 ; motif de la ligne en échec |
| `verification:audience.errors.too_many_pixels` | `Cette image compte trop de pixels. Réduisez sa taille et réessayez.` | `This image has too many pixels. Reduce its size and try again.` | gardée | S05 ; motif de la ligne en échec |
| `verification:audience.errors.too_small` | `Cette image est trop petite pour être lisible : son plus grand côté doit mesurer au moins {min} pixels.` | `This image is too small to be readable: its longest side must be at least {min} pixels.` | gardée | S05 ; motif de la ligne en échec |
| `verification:audience.errors.output_too_large` | `Cette image est trop lourde une fois traitée. Choisissez-en une plus légère.` | `This image is too heavy once processed. Choose a lighter one.` | gardée | S05 ; motif de la ligne en échec |
| `verification:audience.errors.tooLarge` | `Cette image dépasse {size} Mo. Choisissez-en une plus légère.` | `This image is over {size} MB. Choose a lighter one.` | gardée | S05 ; motif de la ligne en échec |
| `verification:audience.errors.quota` | `Vous avez atteint la limite de dépôts pour aujourd'hui.` | `You have reached today's upload limit.` | gardée | S05 ; motif de la ligne en échec |
| `verification:audience.errors.quotaDelay` | `Vous avez atteint la limite de dépôts pour aujourd'hui. Vous pourrez de nouveau déposer dans {delay}.` | `You have reached today's upload limit. You will be able to upload again in {delay}.` | gardée | S05 ; motif de la ligne en échec |
| `verification:audience.errors.cap` | `Cette demande contient déjà le nombre maximal de captures. Retirez-en une pour en ajouter une autre.` | `This request already holds the maximum number of screenshots. Remove one to add another.` | gardée | S05 ; motif de la ligne en échec |
| `verification:audience.errors.notDraft` | `Cette demande a déjà été envoyée ou n'est plus modifiable. L'écran vient d'être mis à jour.` | `This request has already been sent or can no longer be changed. The screen has just been updated.` | gardée | S05 ; motif de la ligne en échec |
| `verification:audience.errors.gone` | `Cette demande n'existe plus. L'écran vient d'être mis à jour.` | `This request no longer exists. The screen has just been updated.` | gardée | S05 ; motif de la ligne en échec |
| `verification:audience.errors.unavailable` | `Le service ne répond pas. Cette image n'est pas déposée, vos autres captures sont intactes : réessayez dans un instant.` | `The service is not answering. This image is not uploaded, your other screenshots are intact: try again in a moment.` | gardée | S05 ; motif de la ligne en échec |
| `verification:audience.sent.title` | `Demande envoyée` | `Request sent` | gardée | S07, examen |
| `verification:audience.sent.body` | `Demande envoyée. Un agent INFLUXX constatera vos chiffres sur vos captures.` | `Request sent. An INFLUXX agent will check your figures against your screenshots.` | gardée | S07, examen |
| `verification:audience.sent.private` | `Vos captures ne sont lues que par les agents INFLUXX.` | `Your screenshots are read by INFLUXX agents only.` | gelée RU-30 |  |
| `verification:audience.done.title` | `Audience vérifiée` | `Audience verified` | gardée | S09 à S11, octroi |
| `verification:audience.done.until` | `Ce badge arrive à échéance le {date}. Vous pourrez alors déposer une capture récente pour le conserver.` | `This badge expires on {date}. You will then be able to upload a recent screenshot to keep it.` | gardée | S09 à S11, octroi |
| `verification:audience.done.untilNow` | `Ce badge arrive à échéance le {date}. Vous pouvez dès maintenant déposer une capture récente pour le conserver.` | `This badge expires on {date}. You can upload a recent screenshot now to keep it.` | gardée | S09 à S11, octroi |
| `creator:networks.fields.followers.label` | `Abonnés` | `Followers` | gardée | chiffres C07 de l'octroi, sans « Déclaré par vous » |
| `creator:networks.fields.posts.label` | `Publications des 30 derniers jours` | `Posts in the last 30 days` | gardée | chiffres C07 de l'octroi, sans « Déclaré par vous » |
| `creator:networks.fields.comments.label` | `Commentaires moyens par publication` | `Average comments per post` | gardée | chiffres C07 de l'octroi, sans « Déclaré par vous » |
| `creator:preview.mainAudience` | `Pays principal de l'audience` | `Main audience country` | gardée | idem |
| `verification:audience.steps.affirm` | `Ce que le badge affirme` | `What the badge states` | retirée | 03 ; une seule page |
| `verification:audience.steps.deposit` | `Déposer vos captures` | `Upload your screenshots` | retirée | 03 ; une seule page |
| `verification:audience.steps.follow` | `Suivi` | `Follow-up` | retirée | 03 ; une seule page |
| `verification:audience.deposit.title` | `Déposez vos captures` | `Upload your screenshots` | retirée | 03 ; remplacée par les `h2` des deux sections |
| `verification:audience.deposit.instructions.title` | `Avant de capturer` | `Before you capture` | retirée | 03 ; les colonnes de C65 portent leurs titres gelés |

Reprises : `ownership.affirm.not.*` (E14.2, gelées), `verif.badge.*` (E14.1), refus et contestation (Commun, E14.1).

## E14.4 — Contestation (04)
| Clé | FR | EN | Statut | Note |
|---|---|---|---|---|
| `verification:appeal.title` | `Contester une décision` | `Appeal a decision` | gardée | S01 |
| `verification:appeal.badgeName.account_verified` | `Compte vérifié` | `Account verified` | gardée |  |
| `verification:appeal.badgeName.audience_verified` | `Audience vérifiée` | `Audience verified` | gardée |  |
| `verification:appeal.about.refusal` | `Votre demande de vérification « {badge} » sur {network} a été refusée le {date}.` | `Your "{badge}" verification request on {network} was refused on {date}.` | gardée | S01 |
| `verification:appeal.about.revocation` | `Votre badge « {badge} » sur {network} a été retiré le {date}.` | `Your "{badge}" badge on {network} was removed on {date}.` | gardée | S01 |
| `verification:appeal.about.reason` | `Motif : {reason}` | `Reason: {reason}` | nouvelle | S01, secondaire ; `reason` = `refusal.reason.*` ou `revocation.reason.*`, phrase entière |
| `verification:appeal.form.reasonLegend` | `Pourquoi contestez-vous cette décision ?` | `Why are you appealing this decision?` | gardée | S02, S03 |
| `verification:appeal.form.textLabel` | `Votre explication` | `Your explanation` | gardée | S02, S03 |
| `verification:appeal.form.textRequired` | `obligatoire` | `required` | gardée | S02, S03 |
| `verification:appeal.form.textOptional` | `Facultative pour cette raison.` | `Optional for this reason.` | gardée | S02, S03 |
| `verification:appeal.form.textRequiredOther` | `obligatoire pour « Autre raison »` | `required for “Another reason”` | nouvelle | S03, tant qu'aucune raison n'est choisie |
| `verification:appeal.reason.misread` | `Ma pièce ou mon profil a été mal lu` | `My evidence or profile was misread` | gardée | S02 |
| `verification:appeal.reason.evidence_valid` | `Ma pièce respectait les consignes` | `My evidence met the instructions` | gardée | S02 |
| `verification:appeal.reason.reason_wrong` | `Le motif ne correspond pas à ma situation` | `The reason does not fit my situation` | gardée | S02 |
| `verification:appeal.reason.other` | `Autre raison (à préciser)` | `Another reason (please explain)` | gardée | S02 |
| `verification:appeal.problem.reason` | `Choisissez la raison de votre contestation.` | `Choose the reason for your appeal.` | gardée |  |
| `verification:appeal.problem.text` | `Expliquez votre contestation avec vos propres mots.` | `Explain your appeal in your own words.` | gardée |  |
| `verification:appeal.form.textHelp` | `N'indiquez ni adresse e-mail, ni lien, ni numéro de téléphone : tout se passe dans INFLUXX.` | `Do not write an e-mail address, a link or a phone number: everything happens inside INFLUXX.` | gelée RU-30 | S03, S04 |
| `verification:appeal.form.noAttachment` | `Les pièces jointes ne sont pas acceptées ici. Pour apporter un nouveau justificatif, déposez une nouvelle demande de vérification.` | `Attachments are not accepted here. To provide new evidence, submit a new verification request.` | gelée RU-30 | S03, S04 |
| `verification:appeal.form.characters` | `{count} / {max} caractères` | `{count} / {max} characters` | gardée |  |
| `verification:appeal.form.submit` | `Envoyer ma contestation` | `Send my appeal` | gardée |  |
| `verification:appeal.form.sending` | `Envoi en cours…` | `Sending…` | gardée |  |
| `verification:appeal.form.secondReview` | `Votre contestation est réexaminée par une autre personne que celle qui a décidé, ou, tant que l'équipe ne compte qu'une personne, après un délai de réflexion de 24 heures au moins.` | `Your appeal is reviewed by someone other than the person who decided or, while the team has only one person, after a cooling-off period of at least 24 hours.` | nouvelle | S04 ; règle `08` RG77, pas un délai de traitement |
| `verification:appeal.form.cancel` | `Annuler` | `Cancel` | nouvelle | S05, lien vers E14.1 |
| `verification:appeal.sent.title` | `Contestation envoyée` | `Appeal sent` | gardée | S06 |
| `verification:appeal.sent.received` | `Nous avons bien reçu votre contestation concernant le badge « {badge} ». Nous la réexaminons et vous écrivons dès qu'elle est tranchée.` | `We have received your appeal about the "{badge}" badge. We are reviewing it and will write to you once it is decided.` | gardée | S06 |
| `verification:appeal.yours.reason` | `Votre raison` | `Your reason` | modifiée | S07, libellé C07 (le paramètre `reason` devient la valeur) |
| `verification:appeal.yours.text` | `Votre explication` | `Your explanation` | modifiée | S07, libellé C07, sans deux-points |
| `verification:appeal.outcome.title` | `Issue de votre contestation` | `Outcome of your appeal` | gardée | S08 |
| `verification:appeal.outcome.decision_confirmed` | `Après réexamen, la décision est maintenue pour son motif initial : {reason}` | `After review, the decision stands for its original reason: {reason}` | gardée | S08 |
| `verification:appeal.outcome.decision_confirmedBare` | `Après réexamen, la décision est maintenue.` | `After review, the decision stands.` | gardée | S08 |
| `verification:appeal.outcome.new_request_needed` | `Après réexamen, votre contestation ne peut aboutir en l'état : vous pouvez déposer une nouvelle demande depuis votre espace INFLUXX.` | `After review, your appeal cannot succeed as it stands: you can submit a new request from your INFLUXX space.` | gardée | S08 |
| `verification:appeal.outcome.other` | `Après réexamen, la décision est maintenue. Le message de l'équipe INFLUXX :` | `After review, the decision stands. The message from the INFLUXX team:` | gardée | S08 |
| `verification:appeal.outcome.decision_overturned` | `Après réexamen, INFLUXX revient sur sa décision et vous présente ses excuses : votre badge « {badge} » est accordé à la date du {date}.` | `After review, INFLUXX reverses its decision and apologises: your "{badge}" badge is granted as of {date}.` | gardée | S08 |
| `verification:appeal.goneTitle` | `Contestation impossible` | `Appeal not possible` | nouvelle | C08 `closed` |
| `verification:appeal.gone` | `Cette décision ne peut plus être contestée : le délai est écoulé, ou elle a déjà été contestée.` | `This decision can no longer be appealed: the time limit has passed, or it has already been appealed.` | gardée |  |
| `verification:appeal.failure.notDisputable` | `Cette décision ne peut pas être contestée.` | `This decision cannot be appealed.` | gardée |  |
| `verification:appeal.failure.alreadyDisputed` | `Cette décision a déjà été contestée.` | `This decision has already been appealed.` | gardée |  |
| `verification:appeal.failure.windowClosed` | `Le délai pour contester cette décision est écoulé.` | `The time limit to appeal this decision has passed.` | gardée |  |
| `verification:appeal.failure.gone` | `Cette décision n'existe plus. L'écran vient d'être mis à jour.` | `This decision no longer exists. The screen has just been updated.` | gardée |  |
| `verification:appeal.failure.directContact` | `Votre texte contient une adresse e-mail, un lien ou un numéro de téléphone. Retirez-les : tout se passe dans INFLUXX.` | `Your text contains an e-mail address, a link or a phone number. Remove them: everything happens inside INFLUXX.` | gelée RU-30 |  |
| `verification:appeal.failure.textRequired` | `Expliquez votre contestation avec vos propres mots.` | `Explain your appeal in your own words.` | gardée |  |
| `verification:appeal.failure.invalidText` | `Votre texte n'est pas accepté : il doit compter de 1 à 1 000 caractères, sans caractère de commande.` | `Your text is not accepted: it must be 1 to 1,000 characters long, with no control character.` | gardée |  |
| `verification:appeal.failure.invalidReason` | `Cette raison n'est pas acceptée : choisissez-en une dans la liste.` | `This reason is not accepted: choose one from the list.` | gardée |  |
| `verification:appeal.failure.unavailable` | `Le service ne répond pas. Rien n'est perdu : réessayez dans un instant.` | `The service is not responding. Nothing is lost: try again in a moment.` | gardée |  |
| `verification:ownership.back` | `Mon profil` | `My profile` | retirée | 04, dernier appelant ; retour `hub.title` |
| `verification:ownership.done.back` | `Voir mon profil` | `See my profile` | retirée | 04, dernier appelant ; remplacée par `hub.return` |

Reprises : `appeal.{window,until,state.*}` (E14.1), `line.cta.{restart,audienceRestart}` (E14.1), `hub.title`.

## E05b.1 — Page de la marque (05)
Espace `campaign.brandPage` (EC-RUI-01-4). « secteur · pays », nom de la marque, thèmes et pays sont des données ; le « · » est posé par le code ; listes par `Intl.ListFormat`, dates et pays selon la langue.

| Clé | FR | EN | Statut | Note |
|---|---|---|---|---|
| `campaign:meta.brandPage` | `Page de la marque` | `Brand page` | nouvelle | titre de l'onglet |
| `campaign:brandPage.title` | `Page de la marque` | `Brand page` | nouvelle | `h1` du chargement |
| `campaign:brandPage.loading` | `Chargement de la page de la marque…` | `Loading the brand page…` | nouvelle | phrase hors écran |
| `campaign:brandPage.back` | `Campagne « {title} »` | `Campaign “{title}”` | nouvelle | S01 |
| `campaign:form.backPrefix` | `Retour à` | `Back to` | gardée | préfixe lu du retour |
| `campaign:record.brandPageLink` | `Voir la page de la marque` | `See the brand page` | nouvelle | F0 5a ; lien de la fiche créateur |
| `brand:badge.label` | `Marque vérifiée le {date} — domaine et immatriculation contrôlés.` | `Brand verified on {date} — domain and company registration checked.` | gelée RU-30 | S04 et case de l'encadré, avec la date (E05b-Q6) ; « Marque vérifiée » seul et « par INFLUXX » non repris |
| `brand:badge.toRefresh` | `Marque vérifiée le {date} — vérification à rafraîchir.` | `Brand verified on {date} — verification needs refreshing.` | gelée RU-30 | gelée par S ; non affichée sur cette page (seul `since` est servi) |
| `campaign:brandPage.glance.title` | `En bref` | `At a glance` | nouvelle | S07, `h2` hors écran |
| `campaign:brandPage.glance.badgeTerm` | `Contrôle INFLUXX` | `INFLUXX check` | nouvelle | S08, terme hors écran de la case vérifiée |
| `campaign:brandPage.glance.campaigns` | `{count, plural, one {campagne ouverte} other {campagnes ouvertes}}` | `{count, plural, one {open campaign} other {open campaigns}}` | nouvelle | S09, libellé sous le nombre |
| `campaign:brandPage.countMore` | `{count}+` | `{count}+` | nouvelle | valeur quand `more` (« 10+ ») |
| `campaign:brandPage.glance.size` | `Taille` | `Size` | nouvelle | S10, libellé |
| `brand:companySize.1_10` | `1 à 10 personnes` | `1 to 10 people` | gardée | S10, valeur entière |
| `brand:companySize.11_50` | `11 à 50 personnes` | `11 to 50 people` | gardée | S10, valeur entière |
| `brand:companySize.51_250` | `51 à 250 personnes` | `51 to 250 people` | gardée | S10, valeur entière |
| `brand:companySize.251_1000` | `251 à 1 000 personnes` | `251 to 1,000 people` | gardée | S10, valeur entière |
| `brand:companySize.1001_plus` | `Plus de 1 000 personnes` | `More than 1,000 people` | gardée | S10, valeur entière |
| `campaign:brandPage.facts.title` | `Ce qui vous concerne` | `What relates to you` | nouvelle | S12, `h2` hors écran |
| `campaign:brandPage.facts.topic.title` | `{count, plural, one {Elle recherche votre thématique : {topics}} other {Elle recherche vos thématiques : {topics}}}` | `{count, plural, one {It is looking for your topic: {topics}} other {It is looking for your topics: {topics}}}` | nouvelle | S12 |
| `campaign:brandPage.facts.topic.detail` | `Parmi les thèmes qu'elle recherche.` | `Among the topics it is looking for.` | nouvelle |  |
| `campaign:brandPage.facts.country.title` | `Elle vise une audience dans ce pays : {country}` | `It targets an audience in this country: {country}` | nouvelle | S12 ; sans préposition devant le pays (EC-RUI-01-2) |
| `campaign:brandPage.facts.country.detail` | `Le pays principal de votre audience.` | `The main country of your audience.` | nouvelle |  |
| `campaign:brandPage.facts.notAScore` | `Ces points comparent la marque à votre profil ; ce n'est pas un score.` | `These points compare the brand with your profile; this is not a score.` | nouvelle | S13 |
| `brand:fields.presentation.label` | `Présentation` | `Presentation` | gardée | S14 |
| `campaign:brandPage.presentation.more` | `Lire la suite` | `Read more` | nouvelle | S15 |
| `campaign:brandPage.presentation.less` | `Réduire` | `Show less` | nouvelle |  |
| `campaign:brandPage.campaigns.title` | `Campagnes ouvertes` | `Open campaigns` | nouvelle | S16, `h2` ciblable |
| `campaign:feed.card.deadline` | `Candidatures avant le {date}` | `Apply before {date}` | gardée | S17 |
| `campaign:brandPage.campaigns.more` | `Cette liste montre les {count} campagnes aux échéances les plus proches.` | `This list shows the {count} campaigns with the nearest deadlines.` | nouvelle | quand `more` ; `count` = longueur servie |
| `campaign:brandPage.looking.title` | `Ce qu'elle recherche` | `What it is looking for` | nouvelle | S18 |
| `campaign:brandPage.looking.topics` | `Thématiques` | `Topics` | nouvelle | S19 |
| `campaign:brandPage.looking.networks` | `Réseaux` | `Networks` | nouvelle | S20, deux groupes (E05b-Q5) |
| `campaign:brandPage.looking.formats` | `Formats` | `Formats` | nouvelle |  |
| `campaign:brandPage.looking.audienceCountries` | `Audience visée` | `Target audience` | nouvelle | S21 |
| `brand:fields.workingLanguages.label` | `Langues de travail` | `Working languages` | gardée | S22 |
| `brand:workingLanguage.fr` | `Français` | `French` | gardée | valeurs |
| `brand:workingLanguage.en` | `Anglais` | `English` | gardée | valeurs |
| `campaign:brandPage.work.title` | `Façon de travailler` | `How it works` | nouvelle | S23 |
| `brand:fields.collaborationRhythm.label` | `Rythme de collaboration` | `Collaboration rhythm` | gardée | S23 |
| `brand:rhythm.one_off` | `Collaboration ponctuelle` | `One-off collaboration` | gardée |  |
| `brand:rhythm.recurring` | `Collaborations récurrentes` | `Recurring collaborations` | gardée |  |
| `brand:rhythm.ambassador` | `Programme ambassadeur` | `Ambassador programme` | gardée |  |
| `campaign:brandPage.work.usageRights` | `Droits d'usage` | `Usage rights` | nouvelle |  |
| `brand:reference.usage_right.organic_repost` | `Repost organique` | `Organic repost` | gardée | libellés courts ; jamais `campaign:usage_right.*`, adressées à la marque (EC-RUI-01-3) |
| `brand:reference.usage_right.paid_whitelisting` | `Whitelisting publicitaire` | `Paid whitelisting` | gardée | libellés courts ; jamais `campaign:usage_right.*`, adressées à la marque (EC-RUI-01-3) |
| `brand:reference.usage_right.media_buy` | `Achat média` | `Media buy` | gardée | libellés courts ; jamais `campaign:usage_right.*`, adressées à la marque (EC-RUI-01-3) |
| `campaign:brandPage.work.exclusivity` | `Exclusivité` | `Exclusivity` | nouvelle |  |
| `brand:exclusivity.none` | `Aucune exclusivité` | `No exclusivity` | gardée |  |
| `brand:exclusivity.le_1m` | `Jusqu'à 1 mois` | `Up to 1 month` | gardée |  |
| `brand:exclusivity.le_3m` | `Jusqu'à 3 mois` | `Up to 3 months` | gardée |  |
| `brand:exclusivity.negotiable` | `À discuter` | `To be discussed` | gardée |  |
| `campaign:brandPage.work.nonMonetary` | `Contreparties non monétaires` | `Non-monetary compensation` | nouvelle |  |
| `brand:field.yes` | `Oui` | `Yes` | gardée | valeur Oui / Non |
| `brand:field.no` | `Non` | `No` | gardée | valeur Oui / Non |
| `campaign:brandPage.work.contactRole` | `Fonction de votre interlocuteur` | `Your contact person's role` | nouvelle | E05b-Q11 ; jamais le prénom |
| `brand:contactRole.executive` | `Direction générale` | `General management` | gardée | valeurs |
| `brand:contactRole.marketing` | `Marketing` | `Marketing` | gardée | valeurs |
| `brand:contactRole.partnerships_influence` | `Partenariats et influence` | `Partnerships and influence` | gardée | valeurs |
| `brand:contactRole.communication` | `Communication` | `Communication` | gardée | valeurs |
| `brand:contactRole.ecommerce` | `E-commerce` | `E-commerce` | gardée | valeurs |
| `brand:contactRole.procurement` | `Achats` | `Procurement` | gardée | valeurs |
| `brand:contactRole.mandated_agency` | `Agence mandatée` | `Mandated agency` | gardée | valeurs |
| `brand:fields.targetMarkets.label` | `Marchés visés` | `Target markets` | gardée | E05b-Q11 |
| `brand:fields.secondarySectors.label` | `Secteurs secondaires` | `Secondary sectors` | gardée | E05b-Q11 |
| `campaign:brandPage.work.terms` | `Les conditions financières se négocient avec votre commercial INFLUXX, qui organise la mise en relation.` | `Financial terms are negotiated with your INFLUXX account manager, who organises the introduction.` | nouvelle | S24 |
| `campaign:brandPage.aside.label` | `Campagnes de la marque` | `The brand's campaigns` | nouvelle | nom de la région C39 et de la barre |
| `campaign:brandPage.aside.count` | `{count, plural, one {# campagne ouverte} other {# campagnes ouvertes}}` | `{count, plural, one {# open campaign} other {# open campaigns}}` | nouvelle | S25, S28 |
| `campaign:brandPage.aside.countMore` | `{count}+ campagnes ouvertes` | `{count}+ open campaigns` | nouvelle | quand `more` |
| `campaign:brandPage.aside.nearest` | `{count, plural, one {Candidatures avant le {date}.} other {La plus proche : candidatures avant le {date}.}}` | `{count, plural, one {Apply before {date}.} other {Nearest: apply before {date}.}}` | nouvelle | S25 |
| `campaign:brandPage.aside.barNearest` | `{count, plural, one {Avant le {date}} other {La plus proche : avant le {date}}}` | `{count, plural, one {Before {date}} other {Nearest: before {date}}}` | nouvelle | S28 |
| `campaign:brandPage.aside.see` | `Voir ses campagnes` | `See its campaigns` | nouvelle | S26 ; nom accessible de S28 |
| `campaign:brandPage.aside.seeShort` | `Voir` | `See` | nouvelle | S28, taille `bar` |
| `campaign:brandPage.noContact` | `Vous ne contactez pas la marque directement : votre commercial INFLUXX organise la mise en relation.` | `You do not contact the brand directly: your INFLUXX account manager organises the introduction.` | nouvelle | S27 (E05b-Q9, RU-37) ; encadré, ou fin de page sous 1 024 px |
| `campaign:brandPage.completeProfile` | `Compléter mon profil` | `Complete my profile` | nouvelle | S27 |
| `campaign:record.back` | `Campagnes` | `Campaigns` | gardée | formes actuelles de la fiche |
| `campaign:record.unavailable` | `Nous ne parvenons pas à afficher cette campagne pour le moment. Réessayez dans quelques minutes.` | `We cannot show this campaign right now. Please try again in a few minutes.` | gardée | formes actuelles de la fiche |
| `campaign:record.forbidden` | `Les campagnes ne sont pas accessibles avec l'état actuel de votre compte.` | `Campaigns are not available with your account's current state.` | gardée | formes actuelles de la fiche |
| `campaign:record.rateLimited` | `Vous consultez les campagnes très souvent. Réessayez dans un instant.` | `You are reading campaigns very often. Please try again in a moment.` | gardée | formes actuelles de la fiche |
| `campaign:record.rateLimitedWait` | `Vous consultez les campagnes très souvent. Réessayez dans {seconds, plural, one {# seconde} other {# secondes}}.` | `You are reading campaigns very often. Please try again in {seconds, plural, one {# second} other {# seconds}}.` | gardée | formes actuelles de la fiche |
| `campaign:record.retry` | `Réessayer` | `Try again` | gardée | formes actuelles de la fiche |
| `campaign:record.gone.title` | `Cette campagne n'est plus ouverte.` | `This campaign is no longer open.` | gardée | 404 unique |
| `campaign:record.gone.text` | `Elle a été close, mise en pause ou retirée. D'autres campagnes vous attendent.` | `It has closed, been paused or been withdrawn. Other campaigns are waiting for you.` | gardée | 404 unique |

Reprise : `account:offline` (Commun).

## Marque vérifiée (06)
Textes actuels gardés mot pour mot (D34) ; une seule clé neuve, de structure.

| Clé | FR | EN | Statut | Note |
|---|---|---|---|---|
| `verification:brand.title` | `Faire vérifier ma marque` | `Verify my brand` | gardée |  |
| `verification:brand.back` | `Mon profil de marque` | `My brand profile` | gardée |  |
| `verification:brand.backPrefix` | `Retour à` | `Back to` | gardée |  |
| `verification:brand.loading` | `Chargement de la vérification…` | `Loading the verification…` | gardée |  |
| `verification:brand.unavailable` | `Nous ne parvenons pas à afficher la vérification pour le moment. Rien n'est perdu : réessayez dans quelques minutes.` | `We cannot display the verification right now. Nothing is lost: try again in a few minutes.` | gardée |  |
| `verification:brand.retry` | `Réessayer` | `Try again` | gardée |  |
| `verification:brand.steps.affirm` | `Ce que le badge affirme` | `What the badge states` | gardée |  |
| `verification:brand.steps.publish` | `Publier le code` | `Publish the code` | gardée |  |
| `verification:brand.steps.follow` | `Suivi` | `Follow-up` | gardée |  |
| `verification:brand.affirm.title` | `Ce que ce badge affirme` | `What this badge states` | gelée RU-30 |  |
| `verification:brand.affirm.intro` | `Quand un agent INFLUXX aura contrôlé votre domaine et votre immatriculation, le badge « Marque vérifiée » affirme exactement deux choses, et pas une de plus.` | `Once an INFLUXX agent has checked your domain and your registration, the "Brand verified" badge states exactly two things, and not one more.` | gelée RU-30 |  |
| `verification:brand.affirm.byHand` | `Il est attribué à la main, par un agent INFLUXX nommé, à une date donnée : la date s'affiche à côté du badge.` | `It is granted by hand, by a named INFLUXX agent, on a given date: the date is shown next to the badge.` | gelée RU-30 |  |
| `verification:brand.affirm.yesTitle` | `Ce que le badge « Marque vérifiée » affirme` | `What the “Brand verified” badge states` | nouvelle | `h3` de la colonne `yes` ; clé de structure |
| `verification:brand.affirm.items.domain` | `Que le domaine de votre site est contrôlé par votre marque : l'agent retrouve en ligne un code que vous publiez sur ce domaine.` | `That the domain of your website is controlled by your brand: the agent finds online a code that you publish on that domain.` | gelée RU-30 |  |
| `verification:brand.affirm.items.registration` | `Que l'immatriculation déclarée existe dans un registre public : l'agent la consulte lui-même.` | `That the registration you declared exists in a public register: the agent looks it up himself.` | gelée RU-30 |  |
| `verification:brand.affirm.not.title` | `Ce qu'il n'affirme pas` | `What it does not state` | gelée RU-30 |  |
| `verification:brand.affirm.not.solvency` | `Que votre marque est solvable ou qu'elle paiera.` | `That your brand is solvent or that it will pay.` | gelée RU-30 |  |
| `verification:brand.affirm.not.serious` | `Qu'elle est sérieuse.` | `That it is serious.` | gelée RU-30 |  |
| `verification:brand.affirm.not.experience` | `Qu'elle a déjà travaillé avec des créateurs.` | `That it has already worked with creators.` | gelée RU-30 |  |
| `verification:brand.affirm.not.quality` | `Que ses campagnes sont de qualité.` | `That its campaigns are of good quality.` | gelée RU-30 |  |
| `verification:brand.affirm.preview.title` | `Ce que le badge affichera` | `What the badge will show` | gardée |  |
| `verification:brand.affirm.preview.example` | `Exemple : la date affichée sera celle du contrôle.` | `Example: the date shown will be the day of the check.` | gardée |  |
| `verification:brand.affirm.preview.never` | `Jamais affichés : la raison sociale, le pays et le numéro d'immatriculation de votre société, le nom de l'agent, les notes internes.` | `Never shown: your company's legal name, country and registration number, the agent's name, the internal notes.` | gelée RU-30 |  |
| `verification:brand.affirm.refresh` | `Votre badge est à rafraîchir : une nouvelle demande donnera un badge daté du jour du nouveau contrôle.` | `Your badge needs refreshing: a new request gives a badge dated the day of the new check.` | gardée |  |
| `verification:brand.affirm.todo` | `Pour l'obtenir, INFLUXX vous donne un code à publier sur votre domaine, puis vous indiquez la raison sociale, le pays et le numéro d'immatriculation de votre société. Ces trois informations restent internes : un créateur ne les voit jamais.` | `To obtain it, INFLUXX gives you a code to publish on your domain, then you give your company's legal name, country and registration number. These three details stay internal: a creator never sees them.` | gardée |  |
| `verification:brand.affirm.continue` | `J'ai compris, obtenir mon code` | `I understand, get my code` | gardée |  |
| `verification:brand.affirm.back` | `Retour à mon profil de marque` | `Back to my brand profile` | gardée |  |
| `verification:brandBlock.optional` | `Le badge n'est pas nécessaire pour soumettre votre profil : le demander compte dans la complétude, sans rien promettre sur la validation ni sur la publication du profil.` | `The badge is not needed to submit your profile: requesting it counts in the completeness, and promises nothing about the review or the publication of the profile.` | gardée |  |
| `verification:brandBlock.cta.refresh` | `Rafraîchir le badge` | `Refresh the badge` | gardée | octroi, renouvellement |
| `verification:brand.publish.title` | `Publiez votre code` | `Publish your code` | gardée |  |
| `verification:brand.publish.intro` | `Publiez ce code sur votre domaine, de l'une des deux façons ci-dessous. Nous le retrouvons nous-mêmes en ligne.` | `Publish this code on your domain, in one of the two ways below. We find it online ourselves.` | gardée |  |
| `verification:brand.publish.public` | `Le code doit pouvoir être lu sans connexion : s'il n'est pas visible publiquement, le domaine n'est pas contrôlé.` | `The code must be readable without signing in: if it is not publicly visible, the domain is not controlled.` | gardée |  |
| `verification:brand.publish.screenshot` | `Seul le code lu en ligne par l'agent compte : la capture d'écran d'un enregistrement ou d'une page ne vaut pas preuve.` | `Only the code the agent reads online counts: a screenshot of a record or of a page is not proof.` | gardée |  |
| `verification:brand.publish.submit` | `J'ai publié le code, envoyer ma demande` | `I published the code, send my request` | gardée |  |
| `verification:brand.publish.sending` | `Envoi en cours…` | `Sending…` | gardée |  |
| `verification:brand.publish.ways.title` | `Choisissez l'une des deux façons` | `Choose one of the two ways` | gardée |  |
| `verification:brand.publish.ways.dns.title` | `Un enregistrement DNS` | `A DNS record` | gardée |  |
| `verification:brand.publish.ways.dns.text` | `Chez le gestionnaire de votre domaine, ajoutez, à la racine de votre domaine, un enregistrement de type TXT qui contient le code. Il peut mettre un moment à devenir visible.` | `At your domain's registrar, add, at the root of your domain, a TXT record that contains the code. It can take a while to become visible.` | gardée |  |
| `verification:brand.publish.ways.page.title` | `Une page de votre site` | `A page of your website` | gardée |  |
| `verification:brand.publish.ways.page.text` | `Publiez sur votre domaine une page accessible sans connexion qui contient le code.` | `Publish on your domain a page, reachable without signing in, that contains the code.` | gardée |  |
| `verification:brand.publish.neverAsk` | `INFLUXX ne vous demandera jamais votre mot de passe, ni un accès à votre hébergement ou au gestionnaire de votre domaine.` | `INFLUXX will never ask for your password, nor for access to your hosting or to your domain registrar.` | gelée RU-30 |  |
| `verification:brand.details.title` | `Votre société` | `Your company` | gardée |  |
| `verification:brand.details.intro` | `Ces trois informations servent à contrôler l'immatriculation de votre société dans un registre public. Elles sont demandées maintenant, au moment de la demande du badge, et pas avant.` | `These three details are used to check your company's registration in a public register. They are asked now, when you request the badge, and not before.` | gardée |  |
| `verification:brand.details.required` | `Ce champ est obligatoire pour demander le badge.` | `This field is required to request the badge.` | gardée |  |
| `verification:brand.details.legalName.label` | `Raison sociale` | `Legal name` | gardée |  |
| `verification:brand.details.country.label` | `Pays d'immatriculation` | `Country of registration` | gardée |  |
| `verification:brand.details.number.label` | `Numéro d'immatriculation` | `Registration number` | gardée |  |
| `verification:brand.details.legalName.help` | `Le nom légal de votre société, tel qu'il figure au registre : ce n'est pas forcément votre nom commercial.` | `Your company's legal name, as it appears in the register: not necessarily your trading name.` | gardée |  |
| `verification:brand.details.country.help` | `Le pays dont le registre public sera consulté.` | `The country whose public register will be consulted.` | gardée |  |
| `verification:brand.details.number.help` | `Saisissez-le tel qu'il figure au registre de votre pays.` | `Enter it as it appears in your country's register.` | gardée |  |
| `verification:brand.sent.title` | `Demande envoyée` | `Request sent` | gardée |  |
| `verification:brand.sent.body` | `Demande envoyée. Un agent INFLUXX contrôlera votre domaine et votre immatriculation.` | `Request sent. An INFLUXX agent will check your domain and your registration.` | gardée |  |
| `verification:brand.sent.keepCode` | `Laissez le code en place sur votre domaine jusqu'à ce que le contrôle soit enregistré. Vous pourrez alors le retirer.` | `Leave the code in place on your domain until the check is recorded. You can then remove it.` | gardée |  |
| `verification:brand.sent.state` | `L'état de la demande est visible dans le bloc « Vérification » de votre profil de marque.` | `The state of the request is shown in the "Verification" block of your brand profile.` | gardée |  |
| `verification:brand.sent.back` | `Voir l'état sur mon profil de marque` | `See the state on my brand profile` | gardée |  |
| `verification:brand.done.title` | `Marque vérifiée` | `Brand verified` | gardée |  |
| `verification:brand.done.removeCode` | `Le contrôle est enregistré : vous pouvez retirer le code de votre domaine.` | `The check is recorded: you can remove the code from your domain.` | gardée |  |
| `verification:brand.done.until` | `Ce badge arrive à échéance le {date}. Vous pourrez alors le rafraîchir.` | `This badge expires on {date}. You can then refresh it.` | gardée |  |
| `verification:brand.done.untilNow` | `Ce badge arrive à échéance le {date}. Vous pouvez dès maintenant le rafraîchir.` | `This badge expires on {date}. You can refresh it now.` | gardée |  |
| `verification:brand.done.back` | `Voir mon profil de marque` | `See my brand profile` | gardée |  |
| `verification:brand.failure.alreadyVerified` | `Votre marque est déjà vérifiée.` | `Your brand is already verified.` | gardée |  |
| `verification:brand.failure.duplicate` | `Une demande est déjà en cours depuis le {date}.` | `A request has already been open since {date}.` | gardée |  |
| `verification:brand.refusal.reason.domain_code_not_found` | `Nous n'avons trouvé le code ni dans les enregistrements DNS de votre domaine, ni sur une page de votre site.` | `We found the code neither in your domain's DNS records nor on a page of your website.` | gardée |  |
| `verification:brand.refusal.reason.registration_not_found` | `Cette immatriculation est introuvable dans le registre public de votre pays.` | `This registration could not be found in your country's public register.` | gardée |  |
| `verification:brand.refusal.reason.registration_unverifiable_country` | `Immatriculation non vérifiable dans ce pays : INFLUXX n'y consulte encore aucun registre public gratuit. Vous pourrez redemander le badge dès qu'une source sera ajoutée.` | `Registration cannot be checked in this country: INFLUXX does not yet consult a free public register there. You can request the badge again once a source is added.` | gardée |  |
| `verification:brand.refusal.reason.name_mismatch` | `La raison sociale saisie ne correspond pas à celle du registre.` | `The legal name you entered does not match the register.` | gardée |  |
| `verification:brand.refusal.reason.account_unavailable` | `Votre demande ne peut pas être traitée tant que votre compte est suspendu.` | `Your request cannot be processed while your account is suspended.` | gardée |  |
| `verification:brand.refusal.reason.other` | `Votre demande n'a pas pu être acceptée en l'état. Le message de l'équipe INFLUXX :` | `Your request could not be accepted as it stands. The INFLUXX team's message:` | gardée |  |
| `verification:brand.refusal.next.retryCode` | `Vérifiez que le code est bien publié sur votre domaine, puis redemandez le badge : un nouveau code vous sera donné.` | `Check that the code is published on your domain, then request the badge again: you will be given a new code.` | gardée |  |
| `verification:brand.refusal.next.fixDetails` | `Vérifiez la raison sociale, le pays et le numéro d'immatriculation, corrigez-les si besoin, puis redemandez le badge.` | `Check the legal name, the country and the registration number, correct them if needed, then request the badge again.` | gardée |  |
| `verification:brand.refusal.next.retryLater` | `Revenez sur cet écran plus tard : le bouton « Redemander le badge » reste disponible.` | `Come back to this screen later: the "Request the badge again" button stays available.` | gardée |  |
| `verification:failure.websiteDomainRequired` | `Le badge ne peut pas être demandé sans domaine : renseignez d'abord le site de votre marque dans votre profil.` | `The badge cannot be requested without a domain: first fill in your brand's website in your profile.` | gardée |  |
| `verification:failure.internalDetailsRequired` | `Renseignez la raison sociale, le pays et le numéro d'immatriculation de votre société avant d'envoyer la demande.` | `Fill in your company's legal name, country and registration number before sending the request.` | gardée |  |
| `verification:failure.detailsInvalid` | `L'une des informations de votre société n'est pas acceptée. Vérifiez la raison sociale, le pays et le numéro d'immatriculation.` | `One of your company's details is not accepted. Check the legal name, the country and the registration number.` | gardée |  |
| `verification:verif.expiry.brandToRefresh` | `Votre badge « Marque vérifiée » est à rafraîchir. Il reste affiché avec sa date jusqu'au {date}.` | `Your "Brand verified" badge needs refreshing. It stays visible with its date until {date}.` | gardée |  |
| `verification:verif.badge.brandVerified.help` | `INFLUXX a constaté, à la date affichée, que cette marque contrôle son domaine et que son immatriculation existe dans un registre public. INFLUXX ne se prononce ni sur sa solvabilité, ni sur la qualité de ses campagnes.` | `INFLUXX checked, on the date shown, that this brand controls its domain and that its registration exists in a public register. INFLUXX does not speak to its solvency or to the quality of its campaigns.` | gelée RU-30 |  |

Reprises : `brand:badge.{label,toRefresh}` (E05b.1, gelées), `ownership.{steps.progress,cancel}`, `ownership.code.{label,copy,copied,copyFailed,renew,renewExpired,renewHelp}` (E14.2), `verif.ownership.codeExpiry`, `verif.request.{pending,expired,duplicate}`, `state.*`, `refusal.next.contact` (Commun).
