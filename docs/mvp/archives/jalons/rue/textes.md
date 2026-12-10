# RUE-01 — Textes des 16 écrans, en français et en anglais
> 2026-12-02 · commit `docs(mvp): RUE texts in French and English` · fiche `../rue-fiche.md` · modèles P, B, S (clés gelées) lus · consommateurs : X1, 02 à 09, U, F1 (relecture EN, RU-14)

**Mode d'emploi.** Chaque écran porte ses clés, FR et EN, dans son commit (fiche, invariant 8) ; ce document n'écrit aucune locale. Clé : `fichier:chemin`, avec `auth`, `account`, `member`, `errors` = `apps/web/src/locales/{fr,en}/<fichier>.json` ; `brand` = `brand-profile.json`, `creator` = `creator-profile.json`, `campaign` = `campaign.json`, `search` = `creator-search.json`, `verification` = `verification.json`. Valeurs entre accents graves ; paramètres et pluriels en ICU ; `<strong>` = balise riche de `t.rich`.
- **Statuts.** « gardée » : clé et valeur de l'existant (FR et EN lus dans les locales) ; « nouvelle » : clé à créer ; « modifiée » : clé existante, valeur nouvelle (FR et EN) ; « gelée RU-30 » : valeur FR et EN de l'ouverture (`78d36cc6`), recopiée sans changement ; « retirée » : clé supprimée dans le commit nommé, avec son dernier appelant (RUE-A §4). Une clé existante qui n'apparaît pas ici reste inchangée.
- **Typographie.** FR : espace insécable (U+00A0) avant `?` `:` `;` `!` `%` et dans « » ; apostrophe droite ; EN : orthographe britannique (« organises », comme « authorisations » dans le reste des locales), guillemets “ ”. Un « · » entre groupes de méta ou de ligne est posé par le code (élément `aria-hidden`), jamais écrit dans une clé.
- **Bornes tenues.** Aucun montant, taux, net, « € », « gratuit » ni score côté membre (D48, D78) ; aucun délai chiffré dans un texte neuf (RU-29) ; « Votre commercial INFLUXX » sans nom (RU-37) ; aucun mot de RG144 dans une clé neuve de session ou de signal (« pays » n'apparaît que dans deux clés du formulaire d'inscription, le pays déclaré, qui n'est pas le signal « nouveau navigateur »). Les clés existantes qui disent « 1 jour ouvré » (`brand-profile.json`, `creator-profile.json`, `verification.json`) ne sont pas des écrans de RUE : elles changent à leur jalon (RUF, RUG, RUI), même règle (RUE-P RU-29).
- **Anglais.** « commercial INFLUXX » se dit « INFLUXX account manager » dans les clés neuves (landing, campagne, profil) ; les clés gardées de `auth.json` disent « INFLUXX salesperson » et ne changent pas (EC-RUE-01-4).

## Écarts de choix (micro-écarts, sans enjeu d'invariant)
| ID | Choix |
|---|---|
| EC-RUE-01-1 | `step2.notReceived.messageLabel` garde « 500 caractères au plus » : la maquette retire la limite, aucun compteur ne la dit. |
| EC-RUE-01-2 | E01-Q18 : « votre commercial INFLUXX vous propose à celles qui vous correspondent » devient « peut vous proposer » (D11 : pas d'algorithme, aucune garantie de proposition ; A9). |
| EC-RUE-01-3 | « les marques voient un point de vigilance » devient « peuvent voir » : le point (`search:vigilance.stale_figures`) ne vise que le réseau principal. |
| EC-RUE-01-4 | Anglais : « account manager » pour les clés neuves, « salesperson » conservé dans les clés gardées de `auth.json` ; l'harmonisation relève de F1 (RU-14). |
| EC-RUE-01-5 | `details.autosave.failed` ne promet pas de nouvelle tentative : RUE-A §2 n'en fait aucune automatique. |
| EC-RUE-01-6 | `roleMismatch.notice` : un seul paramètre `role` (rôle réel du compte) donne les deux sens, le rôle voulu étant le complémentaire. |

## E11.1 — Porte (`/inscription`, `/signup`)
Deux cartes-boutons (RUE-A) ; « Déjà inscrit ? » absent après un code vérifié (adresse inconnue en connexion).

| Clé | FR | EN | Statut | Note |
|---|---|---|---|---|
| `auth:door.title` | `Vous êtes une marque ou un créateur ?` | `Are you a brand or a creator?` | gardée |  |
| `auth:door.lead` | `Choisissez votre espace. Vous pourrez encore changer jusqu'à la création de votre compte.` | `Choose your space. You can still change it until your account is created.` | gardée |  |
| `auth:door.advertiser.action` | `Je suis une marque` | `I am a brand` | gardée |  |
| `auth:door.advertiser.audience` | `Vous cherchez des créateurs pour vos campagnes.` | `You are looking for creators for your campaigns.` | gardée |  |
| `auth:door.creator.action` | `Je suis créateur` | `I am a creator` | gardée |  |
| `auth:door.creator.audience` | `Vous cherchez des campagnes rémunérées.` | `You are looking for paid campaigns.` | gardée |  |
| `auth:door.haveAccount` | `Déjà inscrit ?` | `Already have an account?` | nouvelle | S09 ; aussi E11.2 |
| `auth:door.signIn` | `Me connecter` | `Sign in` | nouvelle | lien, à la suite de `door.haveAccount` |

## E11.2 — E-mail, inscription (`/inscription/marque`, `/createur`)
Méta : « Étape 1 sur 3 », puis « Inscription marque » ou « Inscription créateur », puis « Changer » ; les groupes sont des éléments distincts, le « · » est un élément `aria-hidden` du code, jamais d'une clé (E11-Q11).

| Clé | FR | EN | Statut | Note |
|---|---|---|---|---|
| `auth:progress` | `Étape {current} sur {total}` | `Step {current} of {total}` | gardée | commune à E11.4, E11.5 : « Étape {current} sur {total} » ; inscription seulement (E11-Q3) |
| `auth:context.signup.advertiser` | `Inscription marque` | `Brand sign-up` | nouvelle | commune E11.4, E11.7 ; même registre que `meta.signupAdvertiserTitle` |
| `auth:context.signup.creator` | `Inscription créateur` | `Creator sign-up` | nouvelle | commune E11.4, E11.7 |
| `auth:step1.roleChange` | `Changer` | `Change` | gardée | S02 ; aussi E11.5 (E11-Q18) |
| `auth:step1.title` | `Continuer avec votre e-mail` | `Continue with your email` | gardée |  |
| `auth:step1.lead` | `Pas de mot de passe : nous vous envoyons un code à 6 chiffres.` | `No password: we send you a 6-digit code.` | gardée |  |
| `auth:step1.emailLabel` | `Adresse e-mail` | `Email address` | gardée |  |
| `auth:emailErrors.required` | `Indiquez votre adresse e-mail.` | `Enter your email address.` | gardée |  |
| `auth:emailErrors.format` | `Cette adresse e-mail n'a pas un format valide (exemple : nom@exemple.com).` | `This email address is not valid (example: name@example.com).` | gardée | valeur actuelle gardée (E11-Q8) : la maquette omet « e-mail » ; aussi E20.3 |
| `auth:emailErrors.tooLong` | `Cette adresse e-mail est trop longue : 254 caractères au maximum.` | `This email address is too long: 254 characters maximum.` | gardée |  |
| `auth:step1.submit` | `Recevoir mon code` | `Send me a code` | gardée |  |
| `auth:step1.submitBusy` | `Envoi du code…` | `Sending the code…` | gardée |  |
| `auth:privacy.title` | `Ce que nous faisons de votre adresse` | `What we do with your address` | gelée RU-30 | RG6, visible, non repliée (S, E11-Q1) |
| `auth:privacy.notice` | `Votre adresse sert à vous envoyer un code et à gérer votre compte. À l'inscription, avec votre accord, elle est enregistrée dans Brevo (e-mails) et peut l'être dans Apollo.io (prospection commerciale). Elle est conservée tant que votre compte est ouvert. Vous pouvez y accéder, la corriger, la supprimer ou retirer votre accord à tout moment.` | `Your address is used to send you a code and to manage your account. When you sign up, with your consent, it is recorded in Brevo (emails) and may be recorded in Apollo.io (commercial prospecting). It is kept while your account is open. You can access it, correct it, delete it or withdraw your consent at any time.` | gelée RU-30 | RG6, mot pour mot |
| `auth:privacy.link` | `Politique de confidentialité (nouvel onglet)` | `Privacy policy (new tab)` | gelée RU-30 | RG6, « (nouvel onglet) » conservé |
| `auth:step1.mediation` | — | — | retirée | 02 · dernier appelant `EmailStep.tsx:120` (E11-Q4, écart du fondateur) |
| `auth:step1.role.advertiser` | — | — | retirée | 02 · `EmailStep.tsx:113` (pastille de rôle, E11-Q4) |
| `auth:step1.role.creator` | — | — | retirée | 02 · `EmailStep.tsx:113` |

- `door.haveAccount` et `door.signIn` sont deux éléments d'une même ligne : phrase, puis lien. Le lien ne porte aucun paramètre d'adresse (S : ni `?email=`).

## E11.3 — E-mail, connexion (`/connexion`, `/sign-in`)
Ni étape, ni rôle, ni « Changer » ; aucun élément de méta vide (E11-Q11). Phrase, champ, bouton et mention : clés de E11.2.

| Clé | FR | EN | Statut | Note |
|---|---|---|---|---|
| `auth:signIn.title` | `Me connecter` | `Sign in` | nouvelle | `h1`, S01 |
| `auth:signIn.noAccount` | `Pas encore de compte ?` | `No account yet?` | nouvelle | S03 |
| `auth:signIn.join` | `Rejoindre INFLUXX` | `Join INFLUXX` | nouvelle | lien vers E11.1 |

## E11.4 — Code (même adresse que l'étape e-mail)
Méta : « Étape 2 sur 3 · Inscription marque », ou « Connexion » seul. Phrase de correspondance en bloc compact, consigne gelée au-dessus du champ (E11-Q8).

| Clé | FR | EN | Statut | Note |
|---|---|---|---|---|
| `auth:context.signIn` | `Connexion` | `Sign in` | nouvelle | méta de la connexion, sans étape (E11-Q3) |
| `auth:step2.title` | `Entrez le code` | `Enter the code` | gardée |  |
| `auth:step2.sentTo` | `Nous avons écrit à {email}.` | `We have sent it to {email}.` | gardée | identique pour toute adresse (S E11-Q6) |
| `auth:step2.changeEmail` | `Modifier` | `Change` | gardée | = `restart()` (RUE-P E11-Q5) |
| `auth:code.sent` | `Si un compte peut être créé ou retrouvé avec cette adresse, un code à 6 chiffres vient d'être envoyé. Vérifiez aussi vos indésirables.` | `If an account can be created or found with this address, a 6-digit code has just been sent. Please also check your spam folder.` | gelée RU-30 | RG112, gardée visible pour toute réponse `ok` de `request-code` (S E11-Q6) |
| `auth:step2.phrase.label` | `Phrase de correspondance, à retrouver dans l'e-mail` | `Matching phrase, to find in the email` | modifiée | S04 ; E11-Q8 : la maquette prime pour le libellé |
| `auth:step2.phrase.help` | `Vérifiez qu'elle est identique dans l'e-mail reçu. Si elle est différente, ne saisissez pas le code.` | `Check that it is identical in the email you received. If it is different, do not enter the code.` | gelée RU-30 | consigne de sécurité, dans le bloc de la phrase, au-dessus du champ (S E11-Q8, RG48) ; remplace la consigne de la maquette |
| `auth:step2.codeLabel` | `Code à 6 chiffres` | `6-digit code` | gardée |  |
| `auth:code.errors.required` | `Saisissez le code à 6 chiffres reçu par e-mail.` | `Enter the 6-digit code you received by email.` | gardée |  |
| `auth:code.errors.format` | `Le code comporte 6 chiffres.` | `The code is 6 digits long.` | gardée |  |
| `auth:code.errors.invalid` | `Ce code est incorrect. Il vous reste {remaining, plural, one {# essai} other {# essais}}.` | `This code is incorrect. You have {remaining, plural, one {# attempt} other {# attempts}} left.` | gardée |  |
| `auth:code.errors.expired` | `Ce code n'est plus valide. Demandez-en un nouveau.` | `This code is no longer valid. Request a new one.` | gardée | état E11-Q12 : C19 sous le champ, ou avec « Demander un nouveau code » à la place du champ |
| `auth:code.errors.tooManyAttempts` | `Trop d'essais avec ce code. Demandez un nouveau code.` | `Too many attempts with this code. Request a new code.` | gardée | état E11-Q12 : C19 sous le champ, ou avec « Demander un nouveau code » à la place du champ |
| `auth:code.errors.sessionLost` | `Votre demande a expiré ou a été ouverte dans un autre navigateur. Recommencez depuis votre adresse e-mail.` | `Your request has expired or was opened in another browser. Start again with your email address.` | gardée | état E11-Q12 : C19 sous le champ, ou avec « Demander un nouveau code » à la place du champ |
| `auth:code.errors.tooManyRequests` | `Trop de tentatives de connexion depuis ce réseau. Réessayez plus tard, au plus tard dans une heure.` | `Too many sign-in attempts from this network. Please try again later, within an hour at most.` | gardée | état E11-Q12 : C19 sous le champ, ou avec « Demander un nouveau code » à la place du champ |
| `auth:code.errors.verifyUnavailable` | `Nous ne parvenons pas à vérifier votre code pour le moment. Réessayez dans quelques instants.` | `We cannot check your code right now. Please try again in a moment.` | gardée | état E11-Q12 : C19 sous le champ, ou avec « Demander un nouveau code » à la place du champ |
| `auth:step2.stayInTab` | `Restez dans cet onglet : le code ne fonctionne qu'ici.` | `Stay in this tab: the code only works here.` | gardée | sens imposé RG47, valeur gardée (S) |
| `auth:step2.autoSubmitHint` | `Le sixième chiffre envoie le code.` | `The sixth digit sends the code.` | nouvelle | S08, suite de `stayInTab` |
| `auth:step2.continueSignup` | `Continuer mon inscription` | `Continue my sign-up` | nouvelle | S09 ; remplace `step2.submit` (U63) à l'inscription |
| `auth:step2.signIn` | `Me connecter` | `Sign in` | nouvelle | S09 ; en connexion |
| `auth:step2.submit` | — | — | retirée | 03 · `CodeStep.tsx:250` (U63 : un libellé par geste) |
| `auth:step2.submitBusy` | `Vérification…` | `Checking…` | gardée |  |
| `auth:step2.resendIn` | `Nouveau code possible dans {seconds} s` | `New code available in {seconds} s` | nouvelle | S10, chiffre visible `aria-hidden` à la seconde (E11-Q10) |
| `auth:code.resend.countdown` | `Vous pourrez demander un nouveau code dans {seconds} secondes.` | `You can request a new code in {seconds} seconds.` | gardée | annonce par la région `aria-live` toutes les 10 s (E11-Q10), hors écran |
| `auth:code.resend.limit` | `Vous avez demandé plusieurs codes. Utilisez le dernier code reçu : il reste valide.` | `You have requested several codes. Use the last code you received: it is still valid.` | gardée | C19 (E11-Q12) |
| `auth:step2.resend` | `Recevoir un nouveau code` | `Send me a new code` | gardée |  |
| `auth:step2.newCode` | `Demander un nouveau code` | `Request a new code` | gardée |  |
| `auth:step2.notReceived.label` | `Je ne reçois pas le code` | `I haven't received the code` | gardée |  |
| `auth:step2.notReceived.title` | `Vous ne recevez pas le code ?` | `Not receiving the code?` | gardée |  |
| `auth:step2.notReceived.checklist` | `Regardez vos courriers indésirables et les onglets « Promotions » ou « Notifications ».` | `Look in your spam folder and the “Promotions” or “Updates” tabs.` | modifiée | S13, point 1 ; l'exactitude de l'adresse devient le point 2 |
| `auth:step2.notReceived.addressCheck` | `L'adresse est-elle exacte ? {email}` | `Is the address correct? {email}` | gardée |  |
| `auth:step2.notReceived.fixAddress` | `Corriger mon adresse` | `Correct my address` | gardée |  |
| `auth:step2.notReceived.stillNothing` | `Toujours rien au bout de 2 minutes : signalez-le à l'équipe INFLUXX.` | `Still nothing after 2 minutes: let the INFLUXX team know.` | gardée |  |
| `auth:step2.notReceived.contactLabel` | `Une autre adresse e-mail, où vous répondre` | `Another email address where we can reply` | gardée |  |
| `auth:step2.notReceived.contactSame` | `Indiquez une autre adresse que celle qui ne reçoit pas le code.` | `Enter a different address from the one that does not receive the code.` | gardée |  |
| `auth:step2.notReceived.messageLabel` | `Précisions (facultatif, 500 caractères au plus)` | `Details (optional, 500 characters at most)` | gardée | EC-RUE-01-1 : la limite de 500 caractères reste écrite dans le libellé (la maquette la retire, aucun compteur ne la remplace) |
| `auth:step2.notReceived.submit` | `Signaler que je ne reçois pas le code` | `Report that I'm not receiving the code` | gardée |  |
| `auth:step2.notReceived.submitBusy` | `Envoi…` | `Sending…` | gardée |  |
| `auth:step2.notReceived.promise` | `Un commercial INFLUXX vous répondra à cette autre adresse. Ce formulaire ne donne jamais accès à un compte et ne délivre aucun code.` | `An INFLUXX salesperson will reply at this other address. This form never gives access to an account and never delivers a code.` | gardée | RG65 : ne donne jamais accès à un compte |
| `auth:step2.notReceived.received` | `Votre signalement est enregistré. Un commercial INFLUXX vous répondra à l'adresse indiquée.` | `Your report has been recorded. An INFLUXX salesperson will reply at the address you gave.` | gardée | annonce |
| `auth:step2.notReceived.rateLimited` | `Trop de signalements depuis ce réseau. Réessayez plus tard.` | `Too many reports from this network. Please try again later.` | gardée |  |
| `auth:email.errors.undeliverable` | `Nous ne parvenons pas à envoyer d'e-mail à cette adresse. Vérifiez-la, ou utilisez une autre adresse.` | `We cannot deliver email to this address. Check it, or use another address.` | gardée | C19 sous le champ (E11-Q12) |
| `auth:email.errors.rateLimited` | `Trop de codes ont été demandés en peu de temps. Réessayez dans quelques minutes.` | `Too many codes have been requested in a short time. Please try again in a few minutes.` | gardée |  |
| `auth:errors.serviceUnavailable` | `Nous ne parvenons pas à envoyer votre code pour le moment. Réessayez dans quelques minutes.` | `We cannot send your code right now. Please try again in a few minutes.` | gardée |  |
| `auth:offline` | `Vous êtes hors ligne. Vos réponses sont conservées : reconnectez-vous à Internet pour continuer.` | `You are offline. Your answers are kept: reconnect to the Internet to continue.` | gardée | C17 `warning` au-dessus de la carte, toute l'entrée |

## E11.5 — Détails, marque (`/inscription/marque`, étape 3)
Marque : ni statut ni 18 ans, corps limité à `advertiserSignupBodySchema` (E11-Q15). Les clés communes à E11.6 sont listées ici.

| Clé | FR | EN | Statut | Note |
|---|---|---|---|---|
| `auth:signup.verifiedMeta` | `{email}, adresse vérifiée` | `{email}, address verified` | nouvelle | S01 ; la méta porte « Étape 3 sur 3 », cette ligne puis « Changer » (E11-Q18) |
| `auth:signup.verifiedEmail` | — | — | retirée | 04 · `SignupDetailsStep.tsx:252` |
| `auth:signup.title.advertiser` | `Créer votre compte marque` | `Create your brand account` | gardée |  |
| `auth:signup.requiredNote` | `Tous les champs sont obligatoires, sauf la dernière question.` | `All fields are required, except the last question.` | nouvelle | S03 ; remplace `requiredLegend`, plus d'astérisque |
| `auth:signup.requiredLegend` | — | — | retirée | 04 · `SignupDetailsStep.tsx:269` |
| `auth:signup.summary.title` | `{count, plural, one {Il manque # réponse pour créer votre compte} other {Il manque # réponses pour créer votre compte}}` | `{count, plural, one {# answer is missing to create your account} other {# answers are missing to create your account}}` | nouvelle | S04, résumé C20 qui reçoit le focus (E11-Q21) |
| `auth:signup.errors.summary` | — | — | retirée | 04 · `SignupDetailsStep.tsx:272` |
| `auth:signup.summary.item.company` | `Le nom de votre entreprise` | `Your company name` | nouvelle | lien du résumé (E11-Q20) |
| `auth:signup.summary.item.country` | `Votre pays` | `Your country` | nouvelle | lien du résumé ; pays déclaré du formulaire, hors du signal de session de RG144 |
| `auth:signup.summary.item.status` | `Particulier ou professionnel` | `Individual or business` | nouvelle | créateur seul |
| `auth:signup.summary.item.adult` | `L'attestation de 18 ans ou plus` | `The confirmation that you are 18 or over` | nouvelle | créateur seul |
| `auth:signup.summary.item.terms` | `L'acceptation des conditions générales` | `The acceptance of the terms of use` | nouvelle |  |
| `auth:signup.summary.item.consent` | `L'accord pour l'enregistrement de vos coordonnées` | `The consent to record your contact details` | nouvelle |  |
| `auth:signup.group.you` | `Vous` | `You` | nouvelle | légende du groupe, avant les champs |
| `auth:signup.group.commitments` | `Vos engagements` | `Your commitments` | nouvelle | légende du groupe : CGU, filet (RG23), consentement |
| `auth:signup.company.label` | `Nom de l'entreprise` | `Company name` | gardée | marque seule ; erreur : C19 reliée |
| `auth:signup.company.errors.required` | `Indiquez le nom de votre entreprise.` | `Enter your company name.` | gardée |  |
| `auth:signup.company.errors.tooLong` | `Le nom de l'entreprise ne peut pas dépasser 120 caractères.` | `The company name cannot exceed 120 characters.` | gardée |  |
| `auth:signup.company.errors.invalid` | `Le nom de l'entreprise contient un caractère invisible (tabulation ou retour à la ligne) : retirez-le.` | `The company name contains an invisible character (tab or line break): remove it.` | gardée |  |
| `auth:signup.country.label.advertiser` | `Pays de l'entreprise` | `Company country` | gardée |  |
| `auth:signup.country.help` | `L'inscription est ouverte partout ; les mises en relation s'ouvrent pays par pays.` | `Sign-up is open everywhere; introductions open country by country.` | gardée | aide au-dessus du champ |
| `auth:signup.country.emptyOption` | `Choisir…` | `Choose…` | modifiée | S06 ; remplace « — Sélectionnez — » |
| `auth:signup.country.errors.required` | `Choisissez votre pays.` | `Choose your country.` | modifiée | S07 (E11-Q23) ; pays déclaré du formulaire, hors du signal de session de RG144 |
| `auth:signup.language.legend` | `Langue de communication` | `Communication language` | gardée |  |
| `auth:signup.language.help` | `La langue de vos e-mails et de votre espace.` | `The language of your emails and of your space.` | gardée |  |
| `auth:language.fr` | `Français` | `Français` | gardée | segment de C22 (S08) |
| `auth:language.en` | `English` | `English` | gardée | segment de C22 (S08) |
| `auth:signup.heardFrom.label` | `Comment avez-vous connu INFLUXX ? (facultatif)` | `How did you hear about INFLUXX? (optional)` | gardée |  |
| `auth:signup.heardFrom.emptyOption` | `Choisir…` | `Choose…` | modifiée | S13 |
| `auth:signup.heardFrom.options.online_search` | `Un moteur de recherche` | `A search engine` | modifiée | E11-Q19 : six clés gardées, libellés de la maquette |
| `auth:signup.heardFrom.options.social_media` | `Les réseaux sociaux` | `Social media` | modifiée | FR modifié, EN inchangé |
| `auth:signup.heardFrom.options.word_of_mouth` | `Le bouche-à-oreille` | `Word of mouth` | modifiée | FR modifié, EN inchangé |
| `auth:signup.heardFrom.options.event` | `Un événement` | `An event` | gardée | valeur déjà celle de la maquette |
| `auth:signup.heardFrom.options.influx_salesperson` | `Un commercial INFLUXX` | `An INFLUXX salesperson` | gardée | sixième réponse absente de la maquette, gardée (RG120, contrat) |
| `auth:signup.heardFrom.options.other` | `Autre` | `Other` | gardée |  |
| `auth:signup.terms.label` | `J'accepte les conditions générales d'utilisation.` | `I accept the terms of use.` | gelée RU-30 | RG23, CGU non pré-cochées |
| `auth:signup.terms.read` | `Lire les CGU` | `Read the terms` | gardée | lien dans la ligne, ouvre C27 (dialogue) |
| `auth:signup.terms.errors.required` | `Vous devez accepter les conditions générales d'utilisation pour créer votre compte.` | `You must accept the terms of use to create your account.` | gardée | C19 reliée à la case en erreur (E11-Q20) |
| `auth:signup.terms.errors.outdated` | `Les conditions générales viennent d'être mises à jour. Relisez-les, puis cochez à nouveau la case pour les accepter.` | `The terms of use have just been updated. Read them again, then tick the box again to accept them.` | gardée | C19 reliée à la case en erreur (E11-Q20) |
| `auth:signup.consent.advertiser.label` | `J'accepte que mes coordonnées professionnelles soient enregistrées dans Brevo et Apollo.io, les outils d'INFLUXX, pour recevoir les e-mails commerciaux d'INFLUXX destinés aux marques et être contacté à des fins de prospection commerciale. Cet accord est requis pour créer un compte ; je pourrai le retirer à tout moment depuis mon espace.` | `I agree to my business contact details being recorded in Brevo and Apollo.io, INFLUXX's tools, to receive INFLUXX's marketing emails for brands and to be contacted for commercial prospecting. This consent is required to create an account; I can withdraw it at any time from my space.` | gelée RU-30 | RG31, RG32 : texte de la case = `consentWording` envoyé ; la maquette est écartée (voir « Textes de maquette non repris ») |
| `auth:signup.consent.errors.required` | `Pour créer votre compte, vous devez accepter que vos coordonnées soient enregistrées dans nos outils Brevo et Apollo.io. Vous pourrez retirer cet accord à tout moment depuis votre espace.` | `To create your account, you must agree to your contact details being recorded in our tools Brevo and Apollo.io. You can withdraw this consent at any time from your account.` | gardée | C19 reliée à la case ; consentement non pré-coché (D63) |
| `auth:signup.submit` | `Créer mon compte` | `Create my account` | gardée |  |
| `auth:signup.submitBusy` | `Création du compte…` | `Creating your account…` | gardée |  |
| `auth:signup.next` | `Vous arrivez ensuite directement sur votre accueil.` | `You then go straight to your home page.` | nouvelle | S15 ; remplace `signup.success` |
| `auth:signup.errors.countryBlocked` | `L'inscription n'est pas ouverte depuis ce pays pour le moment.` | `Sign-up is not open from this country at the moment.` | gardée | après `signup.summary.*` : erreurs de service (C19) |
| `auth:signup.errors.unavailable` | `Nous ne parvenons pas à créer votre compte pour le moment. Vos réponses sont conservées : réessayez dans quelques minutes.` | `We cannot create your account right now. Your answers are saved: please try again in a few minutes.` | gardée | après `signup.summary.*` : erreurs de service (C19) |
| `auth:signup.success.title` | — | — | retirée | 04 · `AuthFlow.tsx:343` (E11-Q24 : `router.replace` vers l'accueil) |
| `auth:signup.success.lead` | — | — | retirée | 04 · `AuthFlow.tsx:347` |
| `auth:step1.roleRecap.advertiser` | — | — | retirée | 04 · dernier appelant `SignupDetailsStep.tsx:255` (rappel de porte, E11-Q18) |
| `auth:step1.roleRecap.creator` | — | — | retirée | 04 · `SignupDetailsStep.tsx:255` |

## E11.6 — Détails, créateur (`/inscription/createur`, étape 3)
Mêmes clés que E11.5, plus celles-ci ; 18 ans au créateur seul (D15) ; statut déclaré au créateur seul.

| Clé | FR | EN | Statut | Note |
|---|---|---|---|---|
| `auth:signup.title.creator` | `Créer votre compte créateur` | `Create your creator account` | gardée |  |
| `auth:signup.country.label.creator` | `Pays de résidence` | `Country of residence` | gardée |  |
| `auth:signup.status.legend` | `Vous vous inscrivez en tant que` | `You are signing up as` | gardée | S09 ; créateur seul |
| `auth:signup.status.individual` | `Particulier` | `An individual` | gardée |  |
| `auth:signup.status.business` | `Professionnel (société, entreprise individuelle, agence)` | `A business (company, sole trader, agency)` | gardée |  |
| `auth:signup.status.errors.required` | `Indiquez si vous êtes particulier ou professionnel.` | `Tell us whether you are an individual or a business.` | modifiée | E11.6-S05 (E11-Q23) |
| `auth:signup.adult.label` | `Je certifie avoir 18 ans ou plus.` | `I confirm that I am 18 or older.` | gelée RU-30 | D15, case non pré-cochée |
| `auth:signup.adult.help` | `Les personnes de moins de 18 ans ne peuvent pas utiliser INFLUXX.` | `People under 18 cannot use INFLUXX.` | gardée |  |
| `auth:signup.adult.errors.required` | `Vous devez certifier avoir 18 ans ou plus pour créer un compte créateur.` | `You must confirm that you are 18 or older to create a creator account.` | gardée |  |
| `auth:signup.consent.creator.label` | `J'accepte que mes coordonnées soient enregistrées dans Brevo et Apollo.io, les outils d'INFLUXX, pour recevoir les e-mails commerciaux d'INFLUXX destinés aux créateurs et être contacté à des fins de prospection commerciale. Cet accord est requis pour créer un compte ; je pourrai le retirer à tout moment depuis mon espace.` | `I agree to my contact details being recorded in Brevo and Apollo.io, INFLUXX's tools, to receive INFLUXX's marketing emails for creators and to be contacted for commercial prospecting. This consent is required to create an account; I can withdraw it at any time from my space.` | gelée RU-30 | RG31, RG32 ; la maquette est écartée |

## E11.7 — Autre rôle, après le code (`autre-role`)
Session ouverte (RG67) : le titre et la notice sont identiques dans les deux sens, par le paramètre `role` (rôle réel du compte). Sens marque vers créateur : « … un compte marque … créer un compte créateur » ; sens inverse : « … un compte créateur … créer un compte marque ». Méta : `context.signup.*` de la porte empruntée.

| Clé | FR | EN | Statut | Note |
|---|---|---|---|---|
| `auth:roleMismatch.title` | `Vous avez déjà un compte INFLUXX` | `You already have an INFLUXX account` | gardée |  |
| `auth:roleMismatch.notice` | `Cette adresse est déjà associée à un compte <strong>{role, select, advertiser {marque} other {créateur}}</strong>. Un compte INFLUXX porte un seul rôle : utilisez une autre adresse pour créer un compte {role, select, advertiser {créateur} other {marque}}.` | `This address is already linked to a <strong>{role, select, advertiser {brand} other {creator}}</strong> account. An INFLUXX account holds a single role: use another address to create a {role, select, advertiser {creator} other {brand}} account.` | modifiée | S03 ; `role` = rôle réel ; remplace « … un second compte. » |
| `auth:roleMismatch.goToSpace` | `Accéder à mon espace {role, select, advertiser {marque} other {créateur}}` | `Go to my {role, select, advertiser {brand} other {creator}} space` | nouvelle | S04, principal ; accueil du rôle réel (RUE-P E11-Q22) |
| `auth:roleMismatch.otherAddress` | `Utiliser une autre adresse` | `Use another address` | nouvelle | S05, bouton texte : `POST /v1/auth/logout` puis étape e-mail de la porte, champ vide (S E11-Q22) |
| `auth:roleMismatch.otherAddressBusy` | `Déconnexion…` | `Signing out…` | nouvelle | bouton occupé, un seul appel |
| `auth:roleMismatch.signOutError` | `Nous ne parvenons pas à vous déconnecter pour le moment. Votre session reste ouverte : réessayez dans un instant.` | `We cannot sign you out right now. Your session is still open: please try again in a moment.` | nouvelle | échec de la déconnexion : l'écran reste, jamais l'étape e-mail avec une session ouverte |
| `auth:roleMismatch.retry` | `Réessayer` | `Try again` | nouvelle | logout idempotent |
| `auth:goToSpace` | — | — | retirée | 04 · `AuthFlow.tsx:354` ; assertions `signup-nominal.spec.ts:51,111`, `account.spec.ts:206` |

## E01.1 — Accueil marque (`/marque`, `/brand`)
Bascule au statut servi (RUE-P E01-Q1) : première visite pour `draft`, `pending_review`, `rejected` ; vue active pour `published` ; `suspended` : notice neutre seule. Aucun délai chiffré (RU-29), aucun montant, taux ni net (D48, D78). Les jointures « · » sont posées par le code (`aria-hidden`). Clés communes à E01.2 (`member:home.*` hors `brand`, `creator`) listées ici.

| Clé | FR | EN | Statut | Note |
|---|---|---|---|---|
| `member:home.title` | `Accueil` | `Home` | nouvelle | `h1`, S01 ; aussi E01.2 ; remplace `auth.home.*.title` |
| `member:home.welcome` | `Bienvenue sur INFLUXX` | `Welcome to INFLUXX` | nouvelle | première visite ; aussi E01.2 |
| `member:home.brand.intro` | `Trouvez des créateurs crédibles pour vos campagnes : vous les découvrez sous forme de profils anonymes, et votre commercial INFLUXX organise la mise en relation.` | `Find credible creators for your campaigns: you discover them as anonymous profiles, and your INFLUXX account manager organises the introduction.` | nouvelle | S03 ; « votre commercial INFLUXX » sans nom (RU-37) ; D45, D11 |
| `member:home.guide.title` | `Bien démarrer` | `Get started` | nouvelle | titre de C43 ; aussi E01.2 |
| `member:home.guide.progress` | `{done} sur {total}` | `{done} of {total}` | nouvelle | valeur écrite de la barre (E01-Q16) ; aussi E01.2 |
| `member:home.guide.state.todo` | `À faire` | `To do` | nouvelle | texte pour lecteur d'écran de la ligne ; aussi E01.2 |
| `member:home.guide.state.done` | `Fait` | `Done` | nouvelle | coche et mot, jamais la couleur seule ; aussi E01.2 |
| `member:home.guide.state.waiting` | `En cours d'examen` | `Under review` | nouvelle | ligne en attente, sans délai ni lien (RU-29) ; aussi E01.2 |
| `member:home.guide.state.locked` | `Verrouillée` | `Locked` | nouvelle | ligne verrouillée : la condition est écrite dans son texte ; aussi E01.2 |
| `member:home.guide.account` | `Créer votre compte` | `Create your account` | nouvelle | tâche 1, toujours faite ; aussi E01.2 |
| `member:home.brand.profile.title` | `Compléter votre profil de marque` | `Complete your brand profile` | nouvelle | tâche 2, S08 |
| `member:home.brand.profile.text` | `{count, plural, one {# information} other {# informations}} : {fields}{rest, plural, =0 {} other { et # autres}}.` | `{count, plural, one {# detail} other {# details}}: {fields}{rest, plural, =0 {} other { and # more}}.` | nouvelle | `fields` = trois libellés de `fields.*.label` joints par une virgule, `rest` = le reste (`missingRequired`) |
| `member:shell.accountState.complete` | `Compléter mon profil` | `Complete my profile` | gardée | S09 ; aussi bloc d'état E01.0 |
| `member:home.brand.review.title` | `Faire valider votre profil` | `Have your profile reviewed` | nouvelle | tâche 3, S10 |
| `member:home.brand.review.locked` | `Après le profil complet. Il est ensuite examiné par l'équipe INFLUXX.` | `After the profile is complete. The INFLUXX team then reviews it.` | nouvelle | RU-29 : aucun délai ; remplace « sous 8 heures ouvrées » |
| `member:home.brand.review.ready` | `Votre profil est complet : envoyez-le à INFLUXX pour validation.` | `Your profile is complete: send it to INFLUXX for review.` | nouvelle | E01-Q4 ; le lien est `shell.accountState.submit`, l'accueil n'envoie rien |
| `member:shell.accountState.submit` | `Envoyer à INFLUXX pour validation` | `Send to INFLUXX for review` | modifiée | E01-Q4 : une clé avec E10 (RUF) ; remplace « Soumettre mon profil » ; aussi tâche 4 créateur et bloc d'état |
| `member:home.brand.review.pending` | `En cours d'examen par l'équipe INFLUXX.` | `Being reviewed by the INFLUXX team.` | nouvelle | `pending_review` : sans lien ni chiffre (RUE-P E01-Q1) |
| `member:home.brand.review.rejected` | `Votre profil a été refusé. Corrigez-le, puis renvoyez-le à INFLUXX.` | `Your profile was rejected. Correct it, then send it back to INFLUXX.` | nouvelle | `rejected` : le motif servi s'affiche à la suite, sans clé neuve |
| `member:home.brand.review.fix` | `Corriger mon profil` | `Correct my profile` | nouvelle | lien vers `/compte/profil` |
| `member:home.brand.campaign.title` | `Préparer votre première campagne` | `Prepare your first campaign` | nouvelle | tâche 4, S11 |
| `member:home.brand.campaign.text` | `Possible dès maintenant. Le brouillon s'enregistre au fur et à mesure ; il part en validation une fois votre profil publié.` | `Available now. The draft saves as you go; it goes for review once your profile is published.` | nouvelle | D86 ; RU-29 : aucun délai |
| `member:home.brand.campaign.create` | `Créer un brouillon` | `Create a draft` | nouvelle | S12 ; échec : `campaign:list.createFailed` |
| `member:home.brand.campaign.see` | `Voir mes campagnes` | `See my campaigns` | nouvelle | tâche 4 faite dès qu'une campagne existe (E01-Q6) |
| `brand:home.locked.search.title` | `Rechercher des créateurs` | `Search for creators` | gardée | tâche 5, S13 |
| `member:home.brand.search.locked` | `Après la validation de votre profil.` | `After your profile is validated.` | nouvelle | tâche 5 verrouillée, jamais « Fait » (E01-Q6) |
| `member:home.brand.toDo.title` | `À traiter` | `To do` | nouvelle | S15 ; campagnes `rejected` seules (E01-Q3) |
| `member:home.brand.toDo.rejected` | `« {title} » est à corriger. {reason}` | `“{title}” needs correcting. {reason}` | nouvelle | S16 ; `reason` = `campaign:rejection.*` ou le message servi ; `title` nul : `campaign:list.untitled` |
| `member:home.brand.toDo.fix` | `Corriger` | `Correct` | nouvelle | S17, seule pilule verte de la notice |
| `member:home.brand.toDo.fixNamed` | `Corriger « {title} »` | `Correct “{title}”` | nouvelle | nom accessible : commence par le libellé visible (WCAG 2.5.3) |
| `campaign:list.title` | `Mes campagnes` | `My campaigns` | gardée | S18 |
| `campaign:list.create` | `Créer une campagne` | `Create a campaign` | gardée | S19 ; échec : `list.createFailed` |
| `campaign:list.createFailed` | `La campagne n'a pas pu être créée. Réessayez dans un instant.` | `The campaign could not be created. Try again in a moment.` | gardée |  |
| `campaign:list.untitled` | `Campagne sans titre` | `Untitled campaign` | gardée |  |
| `campaign:list.updatedOn` | `Modifiée le {date}` | `Changed on {date}` | gardée | S23 ; la date suit `modele-ux.md` §5 (ligne jour et mois) |
| `campaign:status.label.draft` | `Brouillon` | `Draft` | gardée | S22 |
| `campaign:status.label.pending_review` | `En cours de validation` | `Being reviewed` | gardée | S22 |
| `campaign:status.label.published` | `Publiée` | `Published` | gardée | S22 |
| `campaign:status.label.paused` | `En pause` | `Paused` | gardée | S22 |
| `campaign:status.label.closed` | `Clôturée` | `Closed` | gardée | S22 |
| `campaign:status.label.rejected` | `À corriger` | `To correct` | gardée | S22 |
| `campaign:list.empty.title` | `Votre première campagne` | `Your first campaign` | gardée | publié sans campagne |
| `campaign:list.empty.text` | `Une campagne INFLUXX décrit ce que vous proposez à des créateurs : l'offre, le travail attendu, l'audience visée, le budget et le calendrier. Elle s'enregistre au fur et à mesure, et un commercial INFLUXX la relit avant sa publication.` | `An INFLUXX campaign describes what you offer to creators: the offer, the work expected, the audience aimed at, the budget and the calendar. It saves as you go, and an INFLUXX account manager reviews it before it is published.` | gardée |  |
| `member:home.brand.campaigns.seeAll` | `Voir les {count} campagnes` | `See all {count} campaigns` | nouvelle | S24, au-delà de trois (CA09) |
| `member:home.brand.search.title` | `Trouver des créateurs` | `Find creators` | nouvelle | S25 |
| `member:home.brand.search.lead` | `Recherche par critères, sur des profils anonymes.` | `Search by criteria, across anonymous profiles.` | nouvelle | S25 ; aucun tarif (D78) |
| `member:home.brand.search.go` | `Rechercher` | `Search` | nouvelle | S26, sans pilule verte |
| `search:meta.request` | `Demander une sélection` | `Request a selection` | gardée | S27 |
| `search:meta.shortlists` | `Mes sélections` | `My selections` | gardée | S28 |
| `member:home.brand.shortlists.count` | `{count, plural, one {# créateur} other {# créateurs}}` | `{count, plural, one {# creator} other {# creators}}` | nouvelle | S28 |
| `member:home.brand.shortlists.attached` | `rattachée à « {campaign} »` | `attached to “{campaign}”` | nouvelle | S28 ; absente sans titre de campagne (RUE-A §3) |
| `member:home.brand.shortlists.seeAll` | `Voir toutes mes sélections` | `See all my selections` | nouvelle | E01-Q7 : au-delà de trois, vers « Mes sélections » |
| `brand:page.title` | `Mon profil de marque` | `My brand profile` | gardée | S29 |
| `brand:state.draft` | `Brouillon` | `Draft` | gardée | bloc d'état et pilule |
| `brand:state.pending_review` | `En attente de validation` | `Awaiting review` | gardée |  |
| `brand:state.published` | `Publié` | `Published` | gardée | S30 |
| `brand:state.rejected` | `Refusé` | `Rejected` | gardée |  |
| `brand:state.suspended` | `Suspendu` | `Suspended` | gardée |  |
| `brand:badge.label` | `Marque vérifiée le {date} — domaine et immatriculation contrôlés.` | `Brand verified on {date} — domain and company registration checked.` | gardée | E01-Q20 : phrase entière sous le statut, mot pour mot, date « fait daté » ; aucun libellé court (D34) |
| `brand:badge.toRefresh` | `Marque vérifiée le {date} — vérification à rafraîchir.` | `Brand verified on {date} — verification needs refreshing.` | gardée | E01-Q20 ; si la vérification est à rafraîchir |
| `brand:statusText.suspended` | `Votre profil est suspendu : il ne peut plus être modifié. Contactez l'équipe INFLUXX pour en savoir plus.` | `Your profile is suspended: it can no longer be edited. Contact the INFLUXX team to find out more.` | gardée | notice neutre seule de `suspended`, ni tâche ni bouton (RUE-P E01-Q1) |
| `member:home.brand.profile.edit` | `Modifier mon profil` | `Edit my profile` | nouvelle | S31 |
| `auth:home.loading` | `Chargement de votre espace…` | `Loading your space…` | gardée | C09 ; aussi E01.2 |
| `auth:home.unavailable` | `Votre espace est momentanément indisponible. Réessayez dans quelques instants.` | `Your space is temporarily unavailable. Please try again in a moment.` | gardée | C08 par zone ; aussi E01.2 |
| `auth:home.advertiser.title` | — | — | retirée | 05 · `BrandHome.tsx:48-70` (le `h1` « Espace marque » et « Comment ça marche » partent) |
| `auth:home.advertiser.steps.one` | — | — | retirée | 05 · `BrandHome.tsx:48-70` (le `h1` « Espace marque » et « Comment ça marche » partent) |
| `auth:home.advertiser.steps.two` | — | — | retirée | 05 · `BrandHome.tsx:48-70` (le `h1` « Espace marque » et « Comment ça marche » partent) |
| `auth:home.advertiser.steps.three` | — | — | retirée | 05 · `BrandHome.tsx:48-70` (le `h1` « Espace marque » et « Comment ça marche » partent) |
| `brand:home.locked.campaign.title` | — | — | retirée | 05 · `BrandHome.tsx:155` (cartes verrouillées) |
| `brand:home.locked.campaign.text` | — | — | retirée | 05 · `BrandHome.tsx:156` |
| `brand:home.locked.soon` | — | — | retirée | 05 · si aucun appelant ne reste |

- `shell.accountState.submit` change aussi le bloc d'état de la coquille E01.0 ; le commit 05 adapte les assertions qui lisent « Soumettre mon profil ».

## E01.2 — Accueil créateur (`/createur`, `/creator`)
Bascule au statut servi (RUE-P E01-Q11). Tâches 3 et 5 toujours ouvertes, jamais « Fait » ; aucun délai chiffré (RU-29), aucun montant (D78). E01-Q18 : la promesse « vous propose » est relue (D11, A9) : « peut vous proposer », sans garantie de proposition.

| Clé | FR | EN | Statut | Note |
|---|---|---|---|---|
| `member:home.creator.lead` | `Les campagnes ouvertes sont déjà consultables. Un profil complet aide votre commercial INFLUXX à vous proposer aux marques.` | `Open campaigns are already available to browse. A complete profile helps your INFLUXX account manager to put you forward to brands.` | nouvelle | S02, vue active seulement (CA01) ; remplace `auth.home.creator.lead` |
| `member:home.creator.welcome` | `Découvrez les campagnes des marques ; votre commercial INFLUXX peut vous proposer à celles qui vous correspondent.` | `Discover the brands' campaigns; your INFLUXX account manager can put you forward for the ones that suit you.` | nouvelle | S03 ; E01-Q18 : « vous propose » devient « peut vous proposer » ; RU-37 : sans nom ; EC-RUE-01-2 |
| `member:home.creator.profile.title` | `Compléter votre profil` | `Complete your profile` | nouvelle | tâche 2, S07 |
| `member:home.creator.profile.text` | `Complété à {percent, number} %. {count, plural, one {Il reste # information :} other {Il reste # informations :}}` | `{percent, number}% complete. {count, plural, one {# detail left:} other {# details left:}}` | nouvelle | S07 ; remplace `creatorProfile.home.remaining` (« … à compléter ») ; le nombre n'est repris qu'ici (E01-Q15) |
| `creator:home.leftIn` | `{section} ({count})` | `{section} ({count})` | gardée | S08 ; une ligne par rubrique de `missingRequired` |
| `creator:sections.presentation` | `Présentation` | `Presentation` | gardée | S08 : noms des rubriques |
| `creator:sections.editorial` | `Ligne éditoriale` | `Editorial line` | gardée | S08 : noms des rubriques |
| `creator:sections.networks` | `Réseaux sociaux` | `Social networks` | gardée | S08 : noms des rubriques |
| `creator:sections.audience` | `Audience` | `Audience` | gardée | S08 : noms des rubriques |
| `creator:sections.offer` | `Mon offre` | `My offer` | gardée | S08 : noms des rubriques |
| `creator:sections.portfolio` | `Portfolio` | `Portfolio` | gardée | S08 : noms des rubriques |
| `creator:sections.trust` | `Confiance` | `Trust` | gardée | S08 : noms des rubriques |
| `creator:home.complete` | `Compléter mon profil` | `Complete my profile` | gardée | S09 |
| `member:home.creator.preview.title` | `Voir votre profil comme une marque le voit` | `See your profile as a brand sees it` | nouvelle | tâche 3, S10 |
| `member:home.creator.preview.text` | `Les marques lisent votre alias, {alias}, et des tranches : jamais votre nom.` | `Brands read your alias, {alias}, and bands: never your name.` | nouvelle | S10 ; `alias` reçoit `creator:alias.name` (« Profil 6PRGS4 ») |
| `member:home.creator.preview.textNoAlias` | `Les marques lisent un alias et des tranches : jamais votre nom.` | `Brands read an alias and bands: never your name.` | nouvelle | sans alias servi, aucune phrase avec alias vide (CA05) |
| `member:home.creator.preview.open` | `Ouvrir l'aperçu` | `Open the preview` | nouvelle | S11 |
| `member:home.creator.publish.title` | `Publier votre profil` | `Publish your profile` | nouvelle | tâche 4, S12 |
| `member:home.creator.publish.locked` | `Quand toutes les informations sont renseignées. Un commercial INFLUXX le relit ensuite.` | `Once all the details are filled in. An INFLUXX account manager then reviews it.` | nouvelle | RU-29, E01-Q19 : aucun délai ; verrou écrit (E01-Q15) |
| `member:home.creator.publish.ready` | `Votre profil est complet : envoyez-le à INFLUXX pour validation.` | `Your profile is complete: send it to INFLUXX for review.` | nouvelle | le lien est `member:shell.accountState.submit` |
| `member:home.creator.publish.pending` | `En cours d'examen : un commercial INFLUXX relit votre profil.` | `Under review: an INFLUXX account manager is reading your profile.` | nouvelle | `pending_review`, sans lien ni chiffre |
| `member:home.creator.publish.rejected` | `Votre profil a été refusé. Corrigez-le, puis renvoyez-le à INFLUXX.` | `Your profile was rejected. Correct it, then send it back to INFLUXX.` | nouvelle | motif servi à la suite, sans clé neuve |
| `member:home.creator.publish.fix` | `Corriger mon profil` | `Correct my profile` | nouvelle | lien vers `/compte/profil` |
| `member:home.creator.browse.title` | `Parcourir les campagnes ouvertes` | `Browse open campaigns` | nouvelle | tâche 5, S13 |
| `member:home.creator.browse.text` | `Elles sont consultables dès maintenant, sans attendre la publication de votre profil.` | `You can browse them right now, without waiting for your profile to be published.` | nouvelle | CA07 |
| `member:home.creator.browse.go` | `Voir les campagnes` | `See the campaigns` | nouvelle | S14 |
| `member:home.creator.toDo.title` | `À faire` | `To do` | nouvelle | S15 ; bloc absent sans entrée (CA08) |
| `member:home.creator.toDo.verify.title` | `Faites vérifier votre compte {network}` | `Get your {network} account verified` | nouvelle | S16 ; une ligne par réseau sans badge de propriété ni demande en cours (E01-Q12) |
| `member:home.creator.toDo.verify.text` | `Le badge « Compte vérifié » s'affiche sur votre profil anonyme.` | `The “Account verified” badge appears on your anonymous profile.` | nouvelle | libellé du badge : `verification:` « Compte vérifié » / « Account verified » (D34 ouvert) |
| `member:home.creator.toDo.verify.action` | `Vérifier` | `Verify` | nouvelle | S16, texte de la ligne `cover` (un seul arrêt) |
| `member:home.creator.toDo.stale.title` | `Vos chiffres {network} datent du {date}` | `Your {network} figures date from {date}` | nouvelle | S17 ; `areFiguresStale` (90 jours, E01-Q10) ; date : ligne jour et mois, année si elle diffère |
| `member:home.creator.toDo.stale.text` | `Tant qu'ils ne sont pas mis à jour, les marques peuvent voir un point de vigilance.` | `Until they are updated, brands may see a point of attention.` | nouvelle | S17 ; EC-RUE-01-3 : « peuvent voir » (le point ne vise que le réseau principal) ; `search:vigilance.stale_figures` |
| `member:home.creator.toDo.stale.action` | `Mettre à jour` | `Update` | nouvelle | S17 |
| `member:home.creator.campaigns.title` | `Dernières campagnes ouvertes` | `Latest open campaigns` | nouvelle | S18 |
| `member:home.creator.campaigns.seeAll` | `Voir toutes les campagnes` | `See all campaigns` | nouvelle | S19, S20 |
| `campaign:feed.card.deadline` | `Candidatures avant le {date}` | `Apply before {date}` | gardée | S24 ; date : ligne jour et mois (E01-Q17) |
| `creator:page.title` | `Mon profil` | `My profile` | gardée | S26 |
| `creator:alias.name` | `Profil {alias}` | `Profile {alias}` | gardée | S27 |
| `creator:state.draft` | `En cours de saisie` | `In progress` | gardée | bloc d'état |
| `creator:state.pending_review` | `En attente de validation` | `Awaiting review` | gardée |  |
| `creator:state.published` | `Publié` | `Published` | gardée | S27 |
| `creator:state.rejected` | `Refusé` | `Refused` | gardée |  |
| `creator:state.suspended` | `Suspendu` | `Suspended` | gardée |  |
| `creator:completeness.label` | `Complétude du profil` | `Profile completeness` | gardée | S28 |
| `creator:completeness.value` | `{score, number} %` | `{score, number}%` | gardée | S28 |
| `creator:home.review` | `Voir mon profil` | `View my profile` | gardée | S29 |
| `creator:preview.title` | `Ce que voit une marque` | `What a brand sees` | gardée | S30 |
| `creator:frozen.suspended` | `Votre profil est suspendu : il ne peut pas être modifié pour le moment.` | `Your profile is suspended: it cannot be edited for now.` | gardée | notice neutre seule de `suspended`, sans fil ni campagne (RUE-P E01-Q11) |
| `auth:home.creator.title` | — | — | retirée | 06 · `MemberHome.tsx:59` (RUE-A §4 : `MemberHome` part en 06) |
| `auth:home.creator.lead` | — | — | retirée | 06 · `MemberHome.tsx:60` |
| `auth:home.creator.steps.one` | — | — | retirée | 06 · `MemberHome.tsx:68` |
| `auth:home.creator.steps.two` | — | — | retirée | 06 · `MemberHome.tsx:68` |
| `auth:home.creator.steps.three` | — | — | retirée | 06 · `MemberHome.tsx:68` |
| `auth:home.howItWorks` | — | — | retirée | 06 · dernier appelant `MemberHome.tsx:64` (`BrandHome.tsx:66` part en 05) |
| `account:homeLink` | — | — | retirée | 06 · dernier appelant `MemberHome.tsx:80` (`BrandHome.tsx:79` part en 05, RUE-A §4) |
| `creator:home.remaining` | — | — | retirée | 06 · `CreatorHomeCard.tsx:89` |

- Badge de marque sur une carte de campagne (S22) : `brand:badge.label` et `brand:badge.toRefresh`, mot pour mot, avec la date « fait daté » (E01-Q20) ; aucune clé neuve. Logo : `campaign:feed.card.logoAlt`.

## E20.1 — Mon compte, page-menu (`/compte`, `/account`)
Page-menu sous 1 024 px ; « Se déconnecter » sous `lg` seulement (E20-Q4). Créateur : mêmes lignes, `accountProfileCreator` (E20-Q5).

| Clé | FR | EN | Statut | Note |
|---|---|---|---|---|
| `account:hub.title` | `Mon compte` | `My account` | gardée |  |
| `account:hub.items.accountProfile` | `Votre marque, ce que vous cherchez, votre interlocuteur` | `Your brand, what you look for, your contact person` | gardée |  |
| `account:hub.items.accountProfileCreator` | `Votre alias, votre présentation, votre ligne éditoriale` | `Your alias, your presentation, your editorial line` | gardée |  |
| `account:hub.items.accountDetails` | `Adresse e-mail, pays, langue` | `Email address, country, language` | gardée |  |
| `account:hub.items.accountPreferences` | `Les e-mails que vous recevez` | `The emails you receive` | gardée |  |
| `account:hub.items.accountSessions` | `Les appareils connectés à votre compte` | `The devices signed in to your account` | gardée |  |
| `account:hub.items.accountData` | `Exporter ou supprimer vos données` | `Export or delete your data` | gardée |  |
| `account:nav.accountDetails` | `Mes informations` | `My details` | gardée |  |
| `account:nav.accountProfile` | `Profil de marque` | `Brand profile` | gardée |  |
| `account:nav.accountProfileCreator` | `Mon profil` | `My profile` | gardée |  |
| `account:nav.accountPreferences` | `Mes préférences` | `My preferences` | gardée |  |
| `account:nav.accountSessions` | `Mes sessions` | `My sessions` | gardée |  |
| `account:nav.accountData` | `Mes données` | `My data` | gardée |  |
| `auth:home.signedInAs` | `Connecté avec {email}` | `Signed in as {email}` | gardée | S02 ; aussi E01.0 et E20.2 |
| `member:shell.footer.signOut` | `Se déconnecter` | `Sign out` | gardée | S06 ; `POST /v1/auth/logout` (RUE-P E20-Q14) |
| `account:meta.hub` | `Mon compte — INFLUXX` | `My account — INFLUXX` | gardée |  |
| `account:signedOut.title` | `Vous êtes déconnecté` | `You are signed out` | gardée | page autonome C50 après la déconnexion |
| `account:signedOut.signInAgain` | `Se reconnecter` | `Sign in again` | gardée |  |

## E20.2 — Mes informations (`/compte/informations`, `/account/details`)
Enregistrement au fil, pays 1 500 ms, langue et statut 600 ms (RUE-A §2), aucune tentative automatique : « nouvelle tentative dans 5 s » de la maquette est donc écarté. Nom commercial en lecture seule pour la marque (E20-Q1), statut déclaré au créateur seul (E20-Q2).

| Clé | FR | EN | Statut | Note |
|---|---|---|---|---|
| `account:hub.back` | `Mon compte` | `My account` | gardée | S01 ; `hub.backPrefix` pour lecteur d'écran, retour masqué dès 1 024 px (E20-Q6) |
| `account:hub.backPrefix` | `Retour à` | `Back to` | gardée |  |
| `account:details.title` | `Mes informations` | `My details` | gardée |  |
| `account:details.lead` | `Les informations de votre compte. Elles servent à votre commercial INFLUXX et à nos e-mails.` | `The details of your account. Your INFLUXX account manager and our emails use them.` | gardée |  |
| `account:details.privacy` | `Comment nous utilisons ces informations` | `How we use these details` | gardée |  |
| `account:details.autosave.idle` | `Enregistré automatiquement` | `Saved automatically` | nouvelle | C25 `idle`, S03 |
| `account:details.saving` | `Enregistrement…` | `Saving…` | gardée | C25 `saving` |
| `account:details.autosave.saved` | `Enregistré à {time}` | `Saved at {time}` | nouvelle | C25 `saved` ; heure : format de la langue |
| `account:details.autosave.failed` | `Non enregistré. Vos réponses sont conservées.` | `Not saved. Your answers are kept.` | nouvelle | C25 `failed`, avec « Réessayer » (`account:retry`), un appel ; remplace « nouvelle tentative dans 5 s » |
| `account:details.autosave.recovered` | `Modifications enregistrées.` | `Changes saved.` | nouvelle | annonce C29 après « Réessayer » (E20.2 §5), seule annonce de succès (U31) |
| `account:retry` | `Réessayer` | `Try again` | gardée |  |
| `account:details.messages.unavailable` | `Nous ne parvenons pas à enregistrer vos informations pour le moment. Vos réponses sont conservées : réessayez dans quelques minutes.` | `We can't save your details right now. Your answers are kept: please try again in a few minutes.` | gardée | annonce de l'échec |
| `account:details.messages.countryUnavailable` | `Ce pays ne peut pas être choisi pour le moment. Votre pays précédent est conservé.` | `This country can't be chosen at the moment. Your previous country is kept.` | gardée | C19 sous le champ du pays ; pays servi rétabli (RUE-A §2) |
| `account:details.group.account` | `Votre compte` | `Your account` | nouvelle | S05, légende de groupe |
| `account:details.company.label` | `Nom commercial` | `Trading name` | modifiée | E20-Q1 : jamais « raison sociale » (`06` RG47) ; marque seule, lecture seule ; même mot que `brand:fields.companyName.label` |
| `account:details.company.help` | `Le nom que lisent les créateurs se change dans votre profil de marque.` | `The name creators read is changed in your brand profile.` | nouvelle | S06 sans « La raison sociale. » |
| `account:details.company.edit` | `Modifier dans mon profil` | `Edit in my profile` | nouvelle | lien vers `/compte/profil` |
| `account:details.company.pending` | `Nouveau nom en attente de relecture par l'équipe INFLUXX : « {name} ».` | `New name awaiting review by the INFLUXX team: “{name}”.` | nouvelle | `companyNamePending`, aide sous le nom (E20-Q13) |
| `account:details.messages.companyRequired` | — | — | retirée | 07 · `companyName` sort de `DetailsDraft` (RUE-A §2, E20-Q1) |
| `account:details.messages.companyInvalid` | — | — | retirée | 07 · idem |
| `account:details.country.label` | `Pays` | `Country` | gardée |  |
| `account:details.country.help` | `Les mises en relation s'ouvrent pays par pays.` | `Introductions open country by country.` | gardée |  |
| `account:details.language.label` | `Langue de vos e-mails et de votre espace` | `Language of your emails and your space` | gardée |  |
| `account:details.language.fr` | `Français` | `Français` | gardée |  |
| `account:details.language.en` | `English` | `English` | gardée |  |
| `account:details.status.legend` | `Vous êtes inscrit en tant que` | `You signed up as` | gardée | créateur seul |
| `account:details.status.individual` | `Particulier` | `Individual` | gardée |  |
| `account:details.status.business` | `Professionnel (société, entreprise individuelle, agence)` | `Professional (company, sole trader, agency)` | gardée |  |
| `account:details.save` | — | — | retirée | 07 · bouton « Enregistrer » (`DetailsScreen.tsx:207`) |
| `account:details.messages.saved` | — | — | retirée | 07 · remplacé par `details.autosave.*` |
| `account:details.messages.unchanged` | — | — | retirée | 07 · remplacé par `details.autosave.*` |
| `account:email.title` | `Adresse e-mail de connexion` | `Sign-in email address` | gardée | S10 |
| `account:email.current` | `Vous vous connectez avec {email}.` | `You sign in with {email}.` | gardée | S11 |
| `account:email.start` | `Changer d'adresse` | `Change address` | gardée | S12 |
| `account:email.how` | `Pour changer d'adresse, nous vérifions d'abord que c'est bien vous. Un code part ensuite à chacune des deux adresses : votre adresse ne change qu'une fois les deux codes saisis, dans les 24 heures.` | `To change your address, we first check that it's really you. Then a code goes to each of the two addresses: your address only changes once both codes are entered, within 24 hours.` | gelée RU-30 | RG58, « dans les 24 heures » conservé (RUE-P E20-Q9) ; le texte de la maquette est écarté |
| `account:loading` | `Chargement…` | `Loading…` | gardée |  |
| `account:unavailable` | `Nous ne parvenons pas à afficher cette page pour le moment. Réessayez dans quelques minutes.` | `We can't show this page right now. Please try again in a few minutes.` | gardée |  |
| `account:offline` | `Vous êtes hors ligne. Reconnectez-vous à Internet pour enregistrer vos modifications.` | `You are offline. Reconnect to the Internet to save your changes.` | gardée | C17 `warning` sous l'en-tête |
| `account:cancel` | `Annuler` | `Cancel` | gardée |  |

- CGU en attente sur cette page (exemptée) : `account:terms.pendingNotice`, `account:terms.pendingLink` (C17 `info`), listées avec les écrans sans maquette.

## E20.3 — Changement d'adresse (E20.3, étapes 1 à 3) et code frais
Étape 1 : validation locale seule (format, adresse différente), aucun appel avant le code frais (S §3). Code frais : destinataire = adresse de session (`FreshCode`). `FreshCode` sert aussi E20.6 (export, téléchargement) et E20.7 (suppression) : un libellé de validation par geste (U63).

| Clé | FR | EN | Statut | Note |
|---|---|---|---|---|
| `account:email.steps.label` | `Étapes du changement d'adresse` | `Steps to change your address` | nouvelle | nom de la liste C51 |
| `account:email.steps.address` | `Saisir la nouvelle adresse` | `Enter the new address` | nouvelle | étape 1 |
| `account:email.steps.verify` | `Confirmer que c'est bien vous` | `Confirm it is you` | nouvelle | étape 2 |
| `account:email.steps.codes` | `Saisir les deux codes reçus` | `Enter the two codes you received` | nouvelle | étape 3 |
| `account:email.steps.state.todo` | `à venir` | `upcoming` | nouvelle | `stateLabels.todo` de C51, texte pour lecteur d'écran |
| `account:email.steps.state.current` | `étape en cours` | `current step` | nouvelle | `stateLabels.current` |
| `account:email.steps.state.done` | `étape faite` | `step done` | nouvelle | `stateLabels.done`, avec l'icône `check` (E20-Q11) |
| `account:email.newLabel` | `Nouvelle adresse e-mail` | `New email address` | gardée | S03 |
| `account:email.checkLocal` | `Nous vérifions l'adresse ici, avant de vous demander un code : une faute de frappe ne vous coûte rien.` | `We check the address here, before asking you for a code: a typing mistake costs you nothing.` | nouvelle | S05 ; vérification locale seule, aucune disponibilité dite (S, RG58 J7) |
| `account:email.messages.sameAsCurrent` | `C'est déjà votre adresse de connexion. Saisissez une autre adresse.` | `This is already your sign-in address. Enter another address.` | gardée | S04 |
| `account:email.continue` | `Continuer` | `Continue` | nouvelle | S06 |
| `account:email.send` | — | — | retirée | 08 · `EmailChange.tsx:187` (« Envoyer les deux codes » : l'envoi part au `onVerified`) |
| `account:freshCode.title` | `Vérifions que c'est bien vous` | `Let's check it's really you` | gardée | titre de l'étape 2, focus au titre |
| `account:freshCode.lead` | `Nous envoyons un code à 6 chiffres à {email}. Il confirme cette seule action, pendant 5 minutes.` | `We send a 6-digit code to {email}. It confirms this one action only, for 5 minutes.` | gardée | aucun envoi automatique (RG44) |
| `account:freshCode.send` | `Recevoir un code` | `Get a code` | gardée |  |
| `account:freshCode.sending` | `Envoi…` | `Sending…` | gardée |  |
| `account:freshCode.sent` | `Un code à 6 chiffres vient d'être envoyé à {email}. Vérifiez aussi vos indésirables.` | `A 6-digit code has just been sent to {email}. Check your spam folder too.` | gardée |  |
| `account:freshCode.phraseLabel` | `Phrase de correspondance, à retrouver dans l'e-mail` | `Matching phrase, to find in the email` | modifiée | même libellé que `auth:step2.phrase.label` |
| `account:freshCode.phraseHelp` | `Vérifiez qu'elle est identique dans l'e-mail reçu. Si elle est différente, ne saisissez pas le code.` | `Check that it is the same in the email you received. If it is different, don't enter the code.` | gelée RU-30 | consigne de sécurité (S E11-Q8), dans le bloc de la phrase, au-dessus du champ |
| `account:freshCode.codeLabel` | `Code à 6 chiffres` | `6-digit code` | gardée |  |
| `account:freshCode.submit` | — | — | retirée | 08 pour le geste d'adresse, 09 pour les trois autres · `FreshCode.tsx:240` : remplacé par `freshCode.submitFor.*` |
| `account:freshCode.submitFor.emailChange` | `Valider et continuer` | `Verify and continue` | nouvelle | changement d'adresse (08) |
| `account:freshCode.submitFor.export` | `Valider et demander l'export` | `Verify and request the export` | nouvelle | demande d'export (09) |
| `account:freshCode.submitFor.download` | `Valider et télécharger` | `Verify and download` | nouvelle | téléchargement (09) |
| `account:freshCode.submitFor.deletion` | `Valider et supprimer mon compte` | `Verify and delete my account` | nouvelle | suppression (09) ; part après le mot tapé (S §3) |
| `account:freshCode.submitBusy` | `Vérification…` | `Checking…` | gardée |  |
| `account:freshCode.stayInTab` | `Restez dans cet onglet : le code ne fonctionne qu'ici.` | `Stay in this tab: the code only works here.` | gardée | sens imposé RG47 (S) |
| `account:freshCode.autoSubmitHint` | `Le sixième chiffre envoie le code.` | `The sixth digit sends the code.` | nouvelle | comme `auth:step2.autoSubmitHint` |
| `account:freshCode.countdown` | `Vous pourrez demander un nouveau code dans {seconds} secondes.` | `You can ask for a new code in {seconds} seconds.` | gardée | annonce, hors écran |
| `account:freshCode.resendIn` | `Nouveau code possible dans {seconds} s` | `New code available in {seconds} s` | nouvelle | chiffre visible à la seconde |
| `account:freshCode.resend` | `Recevoir un nouveau code` | `Get a new code` | gardée |  |
| `account:freshCode.messages.required` | `Saisissez le code à 6 chiffres reçu par e-mail.` | `Enter the 6-digit code you received by email.` | gardée | C19 sous le champ ; code clos ou expiré : « Demander un nouveau code » |
| `account:freshCode.messages.format` | `Le code comporte 6 chiffres.` | `The code has 6 digits.` | gardée | C19 sous le champ ; code clos ou expiré : « Demander un nouveau code » |
| `account:freshCode.messages.invalid` | `Ce code est incorrect. Il vous reste {remaining, plural, one {# essai} other {# essais}}.` | `This code is incorrect. You have {remaining, plural, one {# attempt} other {# attempts}} left.` | gardée | C19 sous le champ ; code clos ou expiré : « Demander un nouveau code » |
| `account:freshCode.messages.expired` | `Ce code n'est plus valide. Demandez-en un nouveau.` | `This code is no longer valid. Ask for a new one.` | gardée | C19 sous le champ ; code clos ou expiré : « Demander un nouveau code » |
| `account:freshCode.messages.tooManyAttempts` | `Trop d'essais avec ce code. Demandez un nouveau code.` | `Too many attempts with this code. Ask for a new code.` | gardée | C19 sous le champ ; code clos ou expiré : « Demander un nouveau code » |
| `account:freshCode.messages.sessionLost` | `Cette vérification a expiré. Demandez un nouveau code.` | `This check has expired. Ask for a new code.` | gardée | C19 sous le champ ; code clos ou expiré : « Demander un nouveau code » |
| `account:freshCode.messages.tooManyRequests` | `Trop de tentatives depuis ce réseau. Réessayez plus tard, au plus tard dans une heure.` | `Too many attempts from this network. Please try again later, within an hour at most.` | gardée | C19 sous le champ ; code clos ou expiré : « Demander un nouveau code » |
| `account:freshCode.messages.verifyUnavailable` | `Nous ne parvenons pas à vérifier votre code pour le moment. Réessayez dans quelques instants.` | `We can't check your code right now. Please try again in a moment.` | gardée | C19 sous le champ ; code clos ou expiré : « Demander un nouveau code » |
| `account:freshCode.messages.undeliverable` | `Nous ne parvenons pas à envoyer d'e-mail à votre adresse. Écrivez-nous depuis l'aide de l'écran de connexion.` | `We can't send an email to your address. Write to us from the help on the sign-in screen.` | gardée | C19 sous le champ ; code clos ou expiré : « Demander un nouveau code » |
| `account:freshCode.messages.rateLimited` | `Trop de codes ont été demandés en peu de temps. Réessayez dans quelques minutes.` | `Too many codes have been requested in a short time. Please try again in a few minutes.` | gardée | C19 sous le champ ; code clos ou expiré : « Demander un nouveau code » |
| `account:freshCode.messages.sendUnavailable` | `Nous ne parvenons pas à envoyer votre code pour le moment. Réessayez dans quelques minutes.` | `We can't send your code right now. Please try again in a few minutes.` | gardée | C19 sous le champ ; code clos ou expiré : « Demander un nouveau code » |
| `account:email.pending.sent` | `Un code vient de partir à chacune des deux adresses.` | `A code has just been sent to each of the two addresses.` | nouvelle | S08, avant `pending.stays` |
| `account:email.pending.stays` | `Votre adresse de connexion reste {email} tant que les deux codes n'ont pas été saisis.` | `Your sign-in address remains {email} until both codes have been entered.` | gardée | S08 ; valeur de la clé |
| `account:email.pending.confirmed` | `Code confirmé` | `Code confirmed` | modifiée | S09 ; l'adresse est déjà dite par `oldLabel` ou `newLabel` |
| `account:email.pending.oldLabel` | `Code reçu à {email} (adresse actuelle)` | `Code received at {email} (current address)` | gardée |  |
| `account:email.pending.newLabel` | `Code reçu à {email} (nouvelle adresse)` | `Code received at {email} (new address)` | gardée |  |
| `account:email.messages.format` | `Le code comporte 6 chiffres.` | `The code has 6 digits.` | gardée | S11 |
| `account:email.pending.confirm` | `Confirmer ce code` | `Confirm this code` | modifiée | S12 ; FR modifié (U63), EN inchangé |
| `account:email.pending.confirming` | `Vérification…` | `Checking…` | gardée |  |
| `account:email.pending.status` | `En attente de confirmation : {confirmed} sur 2 · expire le {date}` | `Awaiting confirmation: {confirmed} of 2 · expires on {date}` | gardée | S13 ; échéance avec l'heure (`modele-ux.md` §5) |
| `account:email.pending.cancel` | `Annuler la demande` | `Cancel the request` | gardée | S14 |
| `account:email.pending.cancelled` | `Demande annulée. Votre adresse de connexion n'a pas changé.` | `Request cancelled. Your sign-in address has not changed.` | gardée | annonce |
| `account:email.completed` | `C'est fait : vous vous connectez désormais avec {email}. Vos autres sessions ont été fermées.` | `Done: you now sign in with {email}. Your other sessions have been closed.` | gardée | S15 |
| `account:email.announce.verified` | `Vérification faite. Un code part à chacune des deux adresses.` | `Check complete. A code is on its way to each of the two addresses.` | nouvelle | annonce au passage à l'étape 3 |
| `account:email.announce.changed` | `Adresse changée. Vos autres sessions ont été fermées.` | `Address changed. Your other sessions have been closed.` | nouvelle | annonce à la fin |
| `account:email.messages.undeliverable` | `Nous ne parvenons pas à envoyer d'e-mail à cette nouvelle adresse. Vérifiez-la, puis recommencez.` | `We can't send an email to this new address. Check it, then start again.` | gardée | états de service, plafond, non délivrable, demande close, code invalide (E20-Q10, E20-Q13) |
| `account:email.messages.unavailable` | `Nous ne parvenons pas à envoyer les codes pour le moment. Rien n'a changé : recommencez dans quelques minutes.` | `We can't send the codes right now. Nothing has changed: start again in a few minutes.` | gardée | états de service, plafond, non délivrable, demande close, code invalide (E20-Q10, E20-Q13) |
| `account:email.messages.freshCodeRequired` | `La vérification a expiré. Recommencez : nous vous envoyons un nouveau code.` | `The check has expired. Start again: we will send you a new code.` | gardée | états de service, plafond, non délivrable, demande close, code invalide (E20-Q10, E20-Q13) |
| `account:email.messages.rateLimited` | `Trop de codes ont été demandés en peu de temps. Rien n'a changé : réessayez dans quelques minutes.` | `Too many codes have been requested in a short time. Nothing has changed: please try again in a few minutes.` | gardée | états de service, plafond, non délivrable, demande close, code invalide (E20-Q10, E20-Q13) |
| `account:email.messages.addressUnavailable` | `Cette adresse ne peut pas être utilisée pour votre compte. Votre adresse de connexion n'a pas changé.` | `This address can't be used for your account. Your sign-in address has not changed.` | gardée | états de service, plafond, non délivrable, demande close, code invalide (E20-Q10, E20-Q13) |
| `account:email.messages.tooManyAttempts` | `Trop d'essais avec ce code. La demande est close : votre adresse n'a pas changé. Vous pouvez recommencer.` | `Too many attempts with this code. The request is closed: your address has not changed. You can start again.` | gardée | états de service, plafond, non délivrable, demande close, code invalide (E20-Q10, E20-Q13) |
| `account:email.messages.expired` | `Le délai de 24 heures est passé. La demande est close : votre adresse n'a pas changé. Vous pouvez recommencer.` | `The 24 hours have passed. The request is closed: your address has not changed. You can start again.` | gardée | états de service, plafond, non délivrable, demande close, code invalide (E20-Q10, E20-Q13) |
| `account:email.messages.gone` | `Cette demande n'est plus ouverte. Votre adresse de connexion n'a pas changé.` | `This request is no longer open. Your sign-in address has not changed.` | gardée | états de service, plafond, non délivrable, demande close, code invalide (E20-Q10, E20-Q13) |
| `account:email.messages.invalid` | `Ce code est incorrect. Il vous reste {remaining, plural, one {# essai} other {# essais}}.` | `This code is incorrect. You have {remaining, plural, one {# attempt} other {# attempts}} left.` | gardée | états de service, plafond, non délivrable, demande close, code invalide (E20-Q10, E20-Q13) |
| `account:email.messages.codeUnavailable` | `Nous ne parvenons pas à vérifier ce code pour le moment. Réessayez dans quelques instants.` | `We can't check this code right now. Please try again in a moment.` | gardée | états de service, plafond, non délivrable, demande close, code invalide (E20-Q10, E20-Q13) |
| `account:email.sending` | `Envoi…` | `Sending…` | gardée |  |

## E20.4 — Mes préférences de communication (`/compte/preferences`)
Aucun texte neuf : toutes les valeurs sont celles des clés. Notice de succès sans `role`, annonce par C29 seule (E20-Q23).

| Clé | FR | EN | Statut | Note |
|---|---|---|---|---|
| `account:preferences.title` | `Mes préférences de communication` | `My communication preferences` | gardée |  |
| `account:preferences.cardTitle` | `E-mails commerciaux et prospection` | `Marketing emails and prospecting` | gardée |  |
| `account:preferences.stateLabel` | `État :` | `Status:` | gardée |  |
| `account:preferences.granted` | `accordé` | `given` | gardée |  |
| `account:preferences.withdrawn` | `retiré` | `withdrawn` | gardée |  |
| `account:preferences.since` | `Le {date}, {origin}.` | `On {date}, {origin}.` | gardée |  |
| `account:preferences.origin.signupForm` | `par vous, à l'inscription` | `by you, when you signed up` | gardée |  |
| `account:preferences.origin.accountSettings` | `par vous, depuis votre espace` | `by you, from your space` | gardée |  |
| `account:preferences.origin.unsubscribeLink` | `par un lien de désinscription dans un e-mail` | `through an unsubscribe link in an email` | gardée |  |
| `account:preferences.origin.prospectionOptOut` | `par une désinscription auprès de notre outil de prospection` | `through an opt-out from our prospecting tool` | gardée |  |
| `account:preferences.origin.influx` | `par l'équipe INFLUXX, à votre demande` | `by the INFLUXX team, at your request` | gardée |  |
| `account:preferences.origin.dataRequest` | `à la suite d'une demande relative à vos données` | `following a request about your data` | gardée |  |
| `account:preferences.withdraw` | `Retirer mon consentement` | `Withdraw my consent` | gardée |  |
| `account:preferences.withdrawHelp` | `Effet immédiat. Aucune justification demandée.` | `Takes effect immediately. No reason asked.` | gardée |  |
| `account:preferences.withdrawing` | `Retrait…` | `Withdrawing…` | gardée |  |
| `account:preferences.grant` | `Recevoir de nouveau ces e-mails` | `Receive these emails again` | gardée |  |
| `account:preferences.grantHelp` | `Vous pourrez retirer ce consentement à tout moment, ici ou depuis chaque e-mail.` | `You can withdraw this consent at any time, here or from any email.` | gardée |  |
| `account:preferences.granting` | `Enregistrement…` | `Saving…` | gardée |  |
| `account:preferences.done.withdrawn` | `C'est fait : vous ne recevez plus nos e-mails commerciaux ni nos messages de prospection.` | `Done: you no longer receive our marketing emails or our prospecting messages.` | gardée |  |
| `account:preferences.done.granted` | `C'est fait : vous recevrez de nouveau nos e-mails commerciaux.` | `Done: you will receive our marketing emails again.` | gardée |  |
| `account:preferences.unchanged.title` | `Ce que le retrait ne change pas` | `What withdrawing does not change` | gardée |  |
| `account:preferences.unchanged.code` | `Votre code de connexion continue d'arriver.` | `Your sign-in code still arrives.` | gardée |  |
| `account:preferences.unchanged.introductions` | `Les messages liés à vos mises en relation aussi.` | `So do the messages about your introductions.` | gardée |  |
| `account:preferences.unchanged.account` | `Votre compte et vos accès sont inchangés.` | `Your account and your access are unchanged.` | gardée |  |
| `account:preferences.unavailable` | `Nous ne parvenons pas à enregistrer votre choix pour le moment. Réessayez dans quelques minutes.` | `We can't save your choice right now. Please try again in a few minutes.` | gardée |  |

## E20.5 — Mes sessions (`/compte/sessions`, `/account/sessions`)
Aucun pays, lieu ni adresse IP (RG143, RG144) ; la session courante n'a pas de « Fermer » : « Se déconnecter » la ferme (RUE-P E20-Q14) ; « tout fermer » dit avant qu'il déconnecte cet appareil.

| Clé | FR | EN | Statut | Note |
|---|---|---|---|---|
| `account:sessions.title` | `Mes sessions` | `My sessions` | gardée |  |
| `account:sessions.lead` | `Les navigateurs où votre compte est ouvert. Si l'un d'eux ne vous dit rien, fermez-le.` | `The browsers where your account is open. If one of them doesn't ring a bell, close it.` | gardée |  |
| `account:sessions.listTitle` | `Sessions ouvertes` | `Open sessions` | nouvelle | S02 |
| `account:sessions.help` | `Nous reconnaissons un navigateur à son type et à son système (par exemple « Firefox sur Windows »), jamais à votre position. Deux appareils du même type se ressemblent donc : vérifiez aussi les dates.` | `We recognise a browser by its type and operating system (for example "Firefox on Windows"), never by your location. Two devices of the same type therefore look alike: check the dates as well.` | gelée RU-30 | RG143 en entier ; la phrase raccourcie de la maquette (E20.5-S07) est écartée |
| `account:sessions.browser` | `{family} sur {system}` | `{family} on {system}` | gardée | S04, ligne 1 |
| `account:sessions.unidentified` | `Navigateur non identifié` | `Unidentified browser` | gardée |  |
| `account:sessions.family.chrome` | `Chrome` | `Chrome` | gardée | S04 |
| `account:sessions.family.edge` | `Edge` | `Edge` | gardée | S04 |
| `account:sessions.family.firefox` | `Firefox` | `Firefox` | gardée | S04 |
| `account:sessions.family.safari` | `Safari` | `Safari` | gardée | S04 |
| `account:sessions.family.samsung_internet` | `Samsung Internet` | `Samsung Internet` | gardée | S04 |
| `account:sessions.family.opera` | `Opera` | `Opera` | gardée | S04 |
| `account:sessions.family.instagram` | `Instagram` | `Instagram` | gardée | S04 |
| `account:sessions.family.facebook` | `Facebook` | `Facebook` | gardée | S04 |
| `account:sessions.family.tiktok` | `TikTok` | `TikTok` | gardée | S04 |
| `account:sessions.system.windows` | `Windows` | `Windows` | gardée | S04 |
| `account:sessions.system.macos` | `macOS` | `macOS` | gardée | S04 |
| `account:sessions.system.ios` | `iOS` | `iOS` | gardée | S04 |
| `account:sessions.system.android` | `Android` | `Android` | gardée | S04 |
| `account:sessions.system.linux` | `Linux` | `Linux` | gardée | S04 |
| `account:sessions.system.chromeos` | `ChromeOS` | `ChromeOS` | gardée | S04 |
| `account:sessions.line` | `Ouverte le {opened} · dernière activité {activity}` | `Opened on {opened} · last activity {activity}` | nouvelle | S04, ligne 2 ; `opened` : fait daté `medium` ; le « · » est posé par le code s'il faut deux lignes |
| `account:sessions.activity.today` | `aujourd'hui à {time}` | `today at {time}` | nouvelle | `activity`, même jour dans le fuseau du navigateur (`modele-ux.md` §5) |
| `account:sessions.activity.other` | `le {date}` | `on {date}` | nouvelle | `activity`, autre jour : échéance (date et heure) |
| `account:sessions.current` | `Cet appareil` | `This device` | gardée | S05, ligne sans colonne d'action |
| `account:sessions.closeShort` | `Fermer` | `Close` | nouvelle | S06, libellé visible du bouton `sm` |
| `account:sessions.closeLabel` | `Fermer : {browser}, dernière activité {activity}` | `Close: {browser}, last activity {activity}` | nouvelle | nom accessible : commence par le libellé visible (WCAG 2.5.3, E20-Q20) ; `browser` = `sessions.browser` ; sans lieu ni adresse IP |
| `account:sessions.closing` | `Fermeture…` | `Closing…` | gardée |  |
| `account:sessions.closed` | `Session fermée.` | `Session closed.` | gardée | annonce « Session fermée. » |
| `account:sessions.close` | — | — | retirée | 07 · `SessionsScreen.tsx:164` (trois boutons de même nom) |
| `account:sessions.closeCurrent` | — | — | retirée | 07 · `SessionsScreen.tsx:164` (geste retiré, E20-Q14) |
| `account:sessions.createdAt` | — | — | retirée | 07 · `SessionsScreen.tsx:147` |
| `account:sessions.lastActivityAt` | — | — | retirée | 07 · `SessionsScreen.tsx:151` |
| `account:sessions.closeAll` | `Fermer toutes les sessions` | `Close all sessions` | gardée | S08 ; repli (RUE-P E20-Q22) |
| `account:sessions.closeAllWarning` | `Toutes vos sessions seront fermées, y compris celle de cet appareil : vous devrez vous reconnecter avec un code.` | `All your sessions will be closed, including the one on this device: you will need to sign in again with a code.` | gardée | S09 ; sens imposé (17 §6.4) : dit avant, valeur gardée (S) |
| `account:sessions.closeAllConfirm` | `Oui, fermer toutes les sessions` | `Yes, close all sessions` | gardée | S10 |
| `account:sessions.allClosed` | `Toutes vos sessions sont fermées, y compris celle de cet appareil.` | `All your sessions are closed, including the one on this device.` | gardée |  |
| `account:sessions.signedOut` | `Cette session est fermée : vous êtes déconnecté de cet appareil.` | `This session is closed: you are signed out on this device.` | gardée |  |
| `account:sessions.unavailable` | `Nous ne parvenons pas à fermer cette session pour le moment. Réessayez dans quelques minutes.` | `We can't close this session right now. Please try again in a few minutes.` | gardée |  |

## E20.6 — Mes données (`/compte/donnees`, `/account/data`)
États : exporter, demande ouverte, export prêt (première section), expiré, suppression demandée (RUE-B E20-Q19). Le code frais est celui de E20.3.

| Clé | FR | EN | Statut | Note |
|---|---|---|---|---|
| `account:data.title` | `Mes données` | `My data` | gardée |  |
| `account:data.lead` | `Demandez une copie de vos données, ou supprimez votre compte.` | `Request a copy of your data, or delete your account.` | gardée |  |
| `account:data.requests.title` | `Vos demandes` | `Your requests` | gardée | S02 |
| `account:data.requests.line` | `{type} · {status}` | `{type} · {status}` | gardée | S03 ; casse à adapter dans l'affichage, valeurs gardées |
| `account:data.requests.type.access` | `Export de vos données` | `Export of your data` | gardée | S03 ; casse à adapter dans l'affichage, valeurs gardées |
| `account:data.requests.type.erasure` | `Suppression de votre compte` | `Deletion of your account` | gardée | S03 ; casse à adapter dans l'affichage, valeurs gardées |
| `account:data.requests.status.received` | `Reçue` | `Received` | gardée | S03 ; casse à adapter dans l'affichage, valeurs gardées |
| `account:data.requests.status.in_progress` | `En cours de traitement` | `Being handled` | gardée | S03 ; casse à adapter dans l'affichage, valeurs gardées |
| `account:data.requests.status.closed` | `Close` | `Closed` | gardée | S03 ; casse à adapter dans l'affichage, valeurs gardées |
| `account:data.requests.receivedAt` | `Déposée le {date}` | `Submitted on {date}` | gardée | S03 ; casse à adapter dans l'affichage, valeurs gardées |
| `account:data.requests.dueAt` | `Réponse au plus tard le {date}` | `Reply by {date} at the latest` | gardée | S03 ; casse à adapter dans l'affichage, valeurs gardées |
| `account:data.requests.completedAt` | `Close le {date}` | `Closed on {date}` | gardée | S03 ; casse à adapter dans l'affichage, valeurs gardées |
| `account:data.export.title` | `Exporter mes données` | `Export my data` | gardée | S04 |
| `account:data.export.text` | `Vous recevez un fichier lisible avec les données que nous détenons sur vous.` | `You receive a readable file with the data we hold about you.` | gardée | S04 |
| `account:data.export.how` | `Une personne de l'équipe INFLUXX valide votre demande, puis le fichier apparaît ici : vous le téléchargez après un code envoyé à votre adresse. Il ne vous est jamais envoyé par e-mail.` | `A member of the INFLUXX team approves your request, then the file appears here: you download it after a code sent to your address. It is never sent to you by email.` | gelée RU-30 | E20-Q17 : « Il ne vous est jamais envoyé par e-mail. » conservé ; la fin retirée par la maquette est reprise |
| `account:data.export.action` | `Exporter` | `Export` | gardée |  |
| `account:data.export.open` | `Une demande d'export est déjà en cours : vous la suivez ci-dessus.` | `An export request is already in progress: follow it above.` | gardée | S05 |
| `account:data.delete.open` | `Une demande de suppression est déjà en cours : vous la suivez ci-dessus.` | `A deletion request is already in progress: follow it above.` | gardée | suppression déjà demandée |
| `account:data.download.title` | `Votre export est prêt` | `Your export is ready` | gardée | export prêt : « Votre export est prêt », téléchargement après code frais |
| `account:data.download.text` | `Disponible jusqu'au {date}. Il vous reste {count, plural, one {# téléchargement} other {# téléchargements}}.` | `Available until {date}. You have {count, plural, one {# download} other {# downloads}} left.` | gardée | export prêt : « Votre export est prêt », téléchargement après code frais |
| `account:data.download.how` | `Un code est envoyé à votre adresse avant chaque téléchargement. Le fichier est au format JSON, avec une notice qui explique chaque catégorie de données.` | `A code is sent to your address before each download. The file is in JSON format, with a notice explaining each category of data.` | gardée | export prêt : « Votre export est prêt », téléchargement après code frais |
| `account:data.download.action` | `Télécharger mes données` | `Download my data` | gardée | export prêt : « Votre export est prêt », téléchargement après code frais |
| `account:data.download.saved` | `Le fichier {name} est enregistré sur votre appareil.` | `The file {name} is saved on your device.` | gardée | export prêt : « Votre export est prêt », téléchargement après code frais |
| `account:data.download.gone` | `Cet export n'est plus disponible : il a expiré ou a été téléchargé trois fois. Vous pouvez faire une nouvelle demande.` | `This export is no longer available: it expired or was downloaded three times. You can make a new request.` | gardée | export prêt : « Votre export est prêt », téléchargement après code frais |
| `account:data.download.failed` | `Le téléchargement n'a pas abouti. Réessayez dans quelques minutes.` | `The download did not complete. Try again in a few minutes.` | gardée | export prêt : « Votre export est prêt », téléchargement après code frais |
| `account:data.done.access` | `Demande d'export reçue. Nous vous répondrons au plus tard le {date}. Un e-mail de confirmation part à votre adresse.` | `Export request received. We will reply by {date} at the latest. A confirmation email is on its way to your address.` | gardée |  |
| `account:data.done.alreadyOpen` | `Une demande de ce type est déjà en cours : la voici. Aucune nouvelle demande n'a été créée.` | `A request of this type is already in progress: here it is. No new request was created.` | gardée |  |
| `account:data.unavailable` | `Nous ne parvenons pas à enregistrer votre demande pour le moment. Réessayez dans quelques minutes.` | `We can't record your request right now. Please try again in a few minutes.` | gardée |  |

## E20.7 — Supprimer mon compte (repli de `/compte/donnees`)
Repli fermé par défaut, titre `h2` dans le résumé ; fermer le repli efface le mot et démonte `FreshCode` (S §3). Tous les textes réglementaires ci-dessous sont mot pour mot (RU-30) ; la forme seule suit la maquette.

| Clé | FR | EN | Statut | Note |
|---|---|---|---|---|
| `account:data.danger.deleteTitle` | `Supprimer mon compte` | `Delete my account` | gardée | S08 |
| `account:data.danger.warning` | `<strong>La suppression de votre compte est immédiate et définitive. Elle ne peut pas être annulée.</strong> Vous serez déconnecté de tous vos appareils.` | `<strong>Deleting your account is immediate and permanent. It can't be undone.</strong> You will be signed out on all your devices.` | gelée RU-30 | « immédiate et définitive » conservé (E20-Q17, D72) ; la maquette dit « définitive » |
| `account:data.danger.exportFirst` | `Téléchargez d'abord votre export : il sera effacé avec votre compte.` | `Download your export first: it will be erased with your account.` | gardée | S01 |
| `account:data.danger.title` | — | — | retirée | 09 · `DataScreen.tsx:338` (« Zone de danger » : le repli porte `deleteTitle`, écart du fondateur E20-Q16) |
| `account:data.confirm.title` | — | — | retirée | 09 · l'écran de confirmation à part disparaît (E20-Q16) |
| `account:data.confirm.goneTitle` | `Ce qui disparaît` | `What disappears` | gelée RU-30 | S02 |
| `account:data.confirm.gone.details` | `Vos informations de compte : adresse e-mail, pays, langue, statut ou nom d'entreprise.` | `Your account details: email address, country, language, status or company name.` | gelée RU-30 |  |
| `account:data.confirm.gone.crm` | `Votre contact chez Brevo et chez Apollo.io : la suppression leur est transmise en priorité.` | `Your contact at Brevo and at Apollo.io: the deletion is passed on to them as a priority.` | gelée RU-30 |  |
| `account:data.confirm.gone.access` | `Votre accès : vous ne pourrez plus vous connecter.` | `Your access: you will no longer be able to sign in.` | gelée RU-30 |  |
| `account:data.confirm.keptTitle` | `Ce qui est conservé, et pourquoi` | `What is kept, and why` | gelée RU-30 | S03 |
| `account:data.confirm.kept.emails` | `Les e-mails déjà envoyés : ils sont sortis de nos systèmes et nous ne pouvons pas les rappeler.` | `The emails already sent: they have left our systems and we cannot recall them.` | gelée RU-30 | entière : la maquette la raccourcit (E20-Q18) |
| `account:data.confirm.kept.journal` | `Les écritures du journal d'activité, qui ne peuvent pas être modifiées, sous une forme qui ne vous nomme plus.` | `The entries of the activity log, which cannot be changed, in a form that no longer names you.` | gelée RU-30 | entière (E20-Q18) |
| `account:data.confirm.kept.terms` | `La trace de votre acceptation des conditions d'utilisation, sous une forme qui ne vous nomme plus.` | `The record of your acceptance of the terms of use, in a form that no longer names you.` | gelée RU-30 |  |
| `account:data.confirm.durations` | `Durées de conservation : voir la politique de confidentialité.` | `How long things are kept: see the privacy policy.` | gelée RU-30 | RG70 : lien des durées repris |
| `account:data.confirm.durationsLink` | `Lire la politique de confidentialité` | `Read the privacy policy` | gelée RU-30 |  |
| `account:data.confirm.newAccount` | `Une nouvelle inscription avec la même adresse créera un compte entièrement nouveau, sans lien avec celui-ci.` | `Signing up again with the same address will create an entirely new account, unrelated to this one.` | gelée RU-30 | RG70 : phrase reprise dans le repli |
| `account:data.confirm.word` | `SUPPRIMER` | `DELETE` | gardée | mot à taper, S04 |
| `account:data.confirm.wordLabel` | `Tapez {word} pour confirmer` | `Type {word} to confirm` | gardée |  |
| `account:data.confirm.wordError` | `Tapez {word}, en capitales, pour confirmer.` | `Type {word}, in capitals, to confirm.` | gardée | S05 |
| `account:data.confirm.submit` | `Demander la suppression définitive` | `Request permanent deletion` | gardée | S06 ; part avec le code `account_deletion` (D72) |
| `account:data.confirm.next` | `Un code de vérification vous sera ensuite demandé.` | `You will then be asked for a verification code.` | gardée | S07 |

## Sans maquette — Écrans sans maquette des périmètres E11 et E20 (`modele-ux.md` §6)
Page autonome C50, textes actuels, sauf la 404 membre. Les clés de l'entrée (`auth:offline`, `auth:journey.loading`) sont celles de E11.4 ; le panneau des CGU (C27) lit `auth:signup.terms.*` (E11.5).

| Clé | FR | EN | Statut | Note |
|---|---|---|---|---|
| `auth:journey.loading` | `Chargement de votre parcours…` | `Loading your journey…` | gardée | reprise du parcours : ligne `role=status` |
| `auth:internalAccount.title` | `Espace interne` | `Internal workspace` | gardée |  |
| `auth:internalAccount.notice` | `Ce compte s'utilise depuis l'espace interne d'INFLUXX.` | `This account is used from the INFLUXX internal workspace.` | gardée |  |
| `auth:internalAccount.help` | `Aucune session n'a été ouverte ici. Connectez-vous depuis l'adresse de l'espace interne qui vous a été communiquée.` | `No session has been opened here. Sign in from the internal workspace address you were given.` | gardée | sens imposé RG140 (S) : ni lien ni hôte interne, valeur gardée |
| `auth:suspended.title` | `Compte inaccessible` | `Account unavailable` | gardée |  |
| `auth:suspended.notice` | `Ce compte n'est pas accessible. Contactez INFLUXX.` | `This account is not accessible. Please contact INFLUXX.` | gardée |  |
| `auth:restart` | `Recommencer avec une autre adresse` | `Start again with another address` | gardée | bouton texte, compte interne ou suspendu |
| `auth:signup.terms.title` | `Conditions générales d'utilisation` | `Terms of use` | gardée | panneau C27 : « Fermer » aussi en tête (U54) |
| `auth:signup.terms.loading` | `Chargement des conditions générales…` | `Loading the terms of use…` | gardée | panneau C27 : « Fermer » aussi en tête (U54) |
| `auth:signup.terms.unavailable` | `Les conditions générales ne peuvent pas être chargées pour le moment. Vos réponses sont conservées : réessayez dans quelques instants.` | `The terms of use cannot be loaded right now. Your answers are saved: please try again in a moment.` | gardée | panneau C27 : « Fermer » aussi en tête (U54) |
| `auth:signup.terms.retry` | `Réessayer` | `Try again` | gardée | panneau C27 : « Fermer » aussi en tête (U54) |
| `auth:signup.terms.version` | `Version : {label}` | `Version: {label}` | gardée | panneau C27 : « Fermer » aussi en tête (U54) |
| `auth:signup.terms.fallback` | `Ce document n'est pas encore disponible en français : la version anglaise est affichée.` | `This document is not available in English yet: another version is shown.` | gardée | panneau C27 : « Fermer » aussi en tête (U54) |
| `auth:signup.terms.close` | `Fermer` | `Close` | gardée | panneau C27 : « Fermer » aussi en tête (U54) |
| `account:terms.title` | `Les conditions d'utilisation ont changé` | `The terms of use have changed` | gardée | CGU à ré-accepter (C50 `wide`) et CGU en attente (C17 `info`) |
| `account:terms.lead` | `Pour continuer à utiliser INFLUXX, lisez puis acceptez la nouvelle version ({label}), en vigueur depuis le {date}.` | `To keep using INFLUXX, read and then accept the new version ({label}), in force since {date}.` | gardée | CGU à ré-accepter (C50 `wide`) et CGU en attente (C17 `info`) |
| `account:terms.documentLabel` | `Conditions d'utilisation, version {label}` | `Terms of use, version {label}` | gardée | CGU à ré-accepter (C50 `wide`) et CGU en attente (C17 `info`) |
| `account:terms.fallback` | `Cette version n'existe pas encore en français : voici la version anglaise, qui fait foi.` | `This version doesn't exist in English yet: here is the version in force.` | gardée | CGU à ré-accepter (C50 `wide`) et CGU en attente (C17 `info`) |
| `account:terms.loading` | `Chargement des conditions d'utilisation…` | `Loading the terms of use…` | gardée | CGU à ré-accepter (C50 `wide`) et CGU en attente (C17 `info`) |
| `account:terms.unavailable` | `Les conditions d'utilisation ne peuvent pas être chargées pour le moment. Réessayez dans quelques instants.` | `The terms of use can't be loaded right now. Please try again in a moment.` | gardée | CGU à ré-accepter (C50 `wide`) et CGU en attente (C17 `info`) |
| `account:terms.accept` | `J'accepte les conditions d'utilisation` | `I accept the terms of use` | gardée | CGU à ré-accepter (C50 `wide`) et CGU en attente (C17 `info`) |
| `account:terms.accepting` | `Enregistrement…` | `Saving…` | gardée | CGU à ré-accepter (C50 `wide`) et CGU en attente (C17 `info`) |
| `account:terms.refuse` | `Je refuse et je me déconnecte` | `I refuse and sign out` | gardée | CGU à ré-accepter (C50 `wide`) et CGU en attente (C17 `info`) |
| `account:terms.refuseHelp` | `Refuser vous déconnecte. Votre compte et vos données ne sont pas supprimés : vous pourrez accepter à votre prochaine connexion.` | `Refusing signs you out. Your account and your data are not deleted: you can accept the next time you sign in.` | gardée | CGU à ré-accepter (C50 `wide`) et CGU en attente (C17 `info`) |
| `account:terms.newerVersion` | `Une version plus récente vient d'entrer en vigueur : la voici.` | `A newer version has just come into force: here it is.` | gardée | CGU à ré-accepter (C50 `wide`) et CGU en attente (C17 `info`) |
| `account:terms.acceptUnavailable` | `Nous ne parvenons pas à enregistrer votre acceptation pour le moment. Réessayez dans quelques instants.` | `We can't record your acceptance right now. Please try again in a moment.` | gardée | CGU à ré-accepter (C50 `wide`) et CGU en attente (C17 `info`) |
| `account:terms.rightsTitle` | `Vos droits restent accessibles` | `Your rights remain available` | gardée | CGU à ré-accepter (C50 `wide`) et CGU en attente (C17 `info`) |
| `account:terms.rightsText` | `Même sans accepter cette version, vous pouvez :` | `Even without accepting this version, you can:` | gardée | CGU à ré-accepter (C50 `wide`) et CGU en attente (C17 `info`) |
| `account:terms.rightsPreferences` | `gérer vos préférences de communication` | `manage your communication preferences` | gardée | CGU à ré-accepter (C50 `wide`) et CGU en attente (C17 `info`) |
| `account:terms.rightsData` | `demander l'export de vos données ou la suppression de votre compte` | `ask for an export of your data or for the deletion of your account` | gardée | CGU à ré-accepter (C50 `wide`) et CGU en attente (C17 `info`) |
| `account:terms.contact` | `Une question sur ces conditions ? La politique de confidentialité indique comment nous écrire.` | `A question about these terms? The privacy policy tells you how to write to us.` | gardée | CGU à ré-accepter (C50 `wide`) et CGU en attente (C17 `info`) |
| `account:terms.contactLink` | `Lire la politique de confidentialité` | `Read the privacy policy` | gardée | CGU à ré-accepter (C50 `wide`) et CGU en attente (C17 `info`) |
| `account:terms.refused` | `Vous êtes déconnecté. Votre compte et vos données sont conservés : vous pourrez accepter les conditions à votre prochaine connexion.` | `You are signed out. Your account and your data are kept: you can accept the terms the next time you sign in.` | gardée | CGU à ré-accepter (C50 `wide`) et CGU en attente (C17 `info`) |
| `account:terms.pendingNotice` | `Vous n'avez pas encore accepté la nouvelle version des conditions d'utilisation. Cette page reste accessible.` | `You haven't accepted the new version of the terms of use yet. This page remains available.` | gardée | CGU à ré-accepter (C50 `wide`) et CGU en attente (C17 `info`) |
| `account:terms.pendingLink` | `Lire et accepter les conditions` | `Read and accept the terms` | gardée | CGU à ré-accepter (C50 `wide`) et CGU en attente (C17 `info`) |
| `account:data.deleted.title` | `Votre compte est supprimé` | `Your account has been deleted` | gardée | compte supprimé, `role=status` |
| `account:data.deleted.text` | `Un e-mail de confirmation part à votre adresse. Une nouvelle inscription avec la même adresse créera un compte entièrement nouveau.` | `A confirmation email is on its way to your address. Signing up again with the same address will create an entirely new account.` | gelée RU-30 | RG70 : mot pour mot |
| `account:data.deleted.home` | `Retour à l'accueil` | `Back to home` | gardée |  |
| `errors:error.title` | `Un problème est survenu` | `Something went wrong` | gardée | erreur de page : C50 sans carte ; hors `(member)`, `vitrine-unchanged` vert |
| `errors:error.body` | `La page n’a pas pu s’afficher. Réessayez dans un instant.` | `The page could not be shown. Please try again in a moment.` | gardée | erreur de page : C50 sans carte ; hors `(member)`, `vitrine-unchanged` vert |
| `errors:error.retry` | `Réessayer` | `Try again` | gardée | erreur de page : C50 sans carte ; hors `(member)`, `vitrine-unchanged` vert |
| `errors:error.home` | `Revenir à l’accueil` | `Back to the home page` | gardée | erreur de page : C50 sans carte ; hors `(member)`, `vitrine-unchanged` vert |
| `errors:memberNotFound.metaTitle` | `Page introuvable — INFLUXX` | `Page not found — INFLUXX` | nouvelle | 404 des pages membres seulement ; la 404 de la vitrine (`notFound.*`) ne change pas |
| `errors:memberNotFound.title` | `Cette page n'existe pas ou ne vous est pas accessible` | `This page does not exist or is not available to you` | nouvelle | RUE-P : même texte et même statut pour une page inexistante ou inaccessible, aucun oracle d'existence (`17` §6.7) |
| `errors:memberNotFound.body` | `Vérifiez l'adresse, ou revenez à votre espace.` | `Check the address, or go back to your space.` | nouvelle | ne dit pas lequel des deux cas s'applique |
| `errors:memberNotFound.home` | `Revenir à mon espace` | `Back to my space` | nouvelle | lien vers l'accueil du rôle |
| `errors:notFound.metaTitle` | `Page introuvable — INFLUXX` | `Page not found — INFLUXX` | gardée | vitrine : valeurs et chemins inchangés (`vitrine-unchanged`) |
| `errors:notFound.title` | `Cette page n’existe pas` | `This page does not exist` | gardée | vitrine : valeurs et chemins inchangés (`vitrine-unchanged`) |
| `errors:notFound.body` | `L’adresse est peut-être incomplète, ou la page a été déplacée.` | `The address may be incomplete, or the page has moved.` | gardée | vitrine : valeurs et chemins inchangés (`vitrine-unchanged`) |
| `errors:notFound.home` | `Revenir à l’accueil` | `Back to the home page` | gardée | vitrine : valeurs et chemins inchangés (`vitrine-unchanged`) |

## Textes de maquette non repris
Ces textes de maquette contredisent une règle ou un texte réglementaire (RU-30) : ils ne sont écrits dans aucune clé.

| Écran | Texte de maquette | Raison |
|---|---|---|
| E11.4-S04 | « Si l'e-mail porte une autre phrase, ne saisissez pas le code. » | Remplacé par `auth:step2.phrase.help`, gelée (RG48, S E11-Q8). |
| E11.5-S12, E11.6-S08 | « … être contacté par un commercial. » (consentement réécrit) | `consent.*.label` gelés : finalité « prospection commerciale » et « Cet accord est requis… » (RG31, RG32, D63). |
| E11.5-S12, E11.6-S08 | « Vous pourrez retirer cet accord à tout moment depuis votre espace. » | Déjà dans le libellé gelé : aucune clé neuve (E11-Q16, aide de retrait supprimée). |
| E20.2-S13 | « … dans les 24 heures » retiré | `account:email.how` gelée (RG58). |
| E20.2-S06 | « La raison sociale. » | Faux : le champ est le nom commercial (E20-Q1, `06` RG47). |
| E20.2-S03 | « Non enregistré — nouvelle tentative dans 5 s » | Aucune tentative automatique (RUE-A §2). |
| E20.5-S07 | « … jamais à votre position. » (aide raccourcie) | `account:sessions.help` gelée en entier (RG143) ; le mot « position » n'entre dans aucune clé neuve (RG144). |
| E20.6-S04 | « Il ne vous est jamais envoyé par e-mail. » retiré | `account:data.export.how` gelée (E20-Q17). |
| E20.7-S01 | « … est définitive » sans « immédiate » | `account:data.danger.warning` gelée (D72, E20-Q17). |
| E20.7-S03 | Deux textes de conservation raccourcis | `kept.emails` et `kept.journal` gelées entières (E20-Q18). |
| E01.1-S10, E01.2-S12 | « sous 8 heures ouvrées » ; « sous 1 jour ouvré » | Délai non servi (RU-29). |
| E01.1-S30, E01.2-S22 | « Marque vérifiée » sans date | Phrase entière `brand:badge.label` avec date (RG4, E01-Q20). |

## Clés gelées (RU-30, RUE-T1) : 26, FR et EN égaux à `78d36cc6`
Vérifié par script à la rédaction : chaque valeur FR et EN égale celle de `78d36cc6` et celle de `HEAD`.

| Clé | Écran |
|---|---|
| `auth:privacy.title` | E11.2 |
| `auth:privacy.notice` | E11.2 |
| `auth:privacy.link` | E11.2 |
| `auth:signup.consent.advertiser.label` | E11.5 |
| `auth:signup.consent.creator.label` | E11.6 |
| `auth:signup.terms.label` | E11.5 |
| `auth:signup.adult.label` | E11.6 |
| `auth:code.sent` | E11.4 |
| `auth:step2.phrase.help` | E11.4 |
| `account:sessions.help` | E20.5 |
| `account:email.how` | E20.2 |
| `account:freshCode.phraseHelp` | E20.3 |
| `account:data.export.how` | E20.6 |
| `account:data.danger.warning` | E20.7 |
| `account:data.confirm.goneTitle` | E20.7 |
| `account:data.confirm.gone.details` | E20.7 |
| `account:data.confirm.gone.crm` | E20.7 |
| `account:data.confirm.gone.access` | E20.7 |
| `account:data.confirm.keptTitle` | E20.7 |
| `account:data.confirm.kept.emails` | E20.7 |
| `account:data.confirm.kept.journal` | E20.7 |
| `account:data.confirm.kept.terms` | E20.7 |
| `account:data.confirm.durations` | E20.7 |
| `account:data.confirm.durationsLink` | E20.7 |
| `account:data.confirm.newAccount` | E20.7 |
| `account:data.deleted.text` | Sans maquette |

## Retraits (clé supprimée avec son dernier appelant)
| Clé | Commit ; dernier appelant |
|---|---|
| `auth:step1.mediation` | 02 · dernier appelant `EmailStep.tsx:120` (E11-Q4, écart du fondateur) |
| `auth:step1.role.advertiser` | 02 · `EmailStep.tsx:113` (pastille de rôle, E11-Q4) |
| `auth:step1.role.creator` | 02 · `EmailStep.tsx:113` |
| `auth:step2.submit` | 03 · `CodeStep.tsx:250` (U63 : un libellé par geste) |
| `auth:signup.verifiedEmail` | 04 · `SignupDetailsStep.tsx:252` |
| `auth:signup.requiredLegend` | 04 · `SignupDetailsStep.tsx:269` |
| `auth:signup.errors.summary` | 04 · `SignupDetailsStep.tsx:272` |
| `auth:signup.success.title` | 04 · `AuthFlow.tsx:343` (E11-Q24 : `router.replace` vers l'accueil) |
| `auth:signup.success.lead` | 04 · `AuthFlow.tsx:347` |
| `auth:step1.roleRecap.advertiser` | 04 · dernier appelant `SignupDetailsStep.tsx:255` (rappel de porte, E11-Q18) |
| `auth:step1.roleRecap.creator` | 04 · `SignupDetailsStep.tsx:255` |
| `auth:goToSpace` | 04 · `AuthFlow.tsx:354` ; assertions `signup-nominal.spec.ts:51,111`, `account.spec.ts:206` |
| `auth:home.advertiser.title` | 05 · `BrandHome.tsx:48-70` (le `h1` « Espace marque » et « Comment ça marche » partent) |
| `auth:home.advertiser.steps.one` | 05 · `BrandHome.tsx:48-70` (le `h1` « Espace marque » et « Comment ça marche » partent) |
| `auth:home.advertiser.steps.two` | 05 · `BrandHome.tsx:48-70` (le `h1` « Espace marque » et « Comment ça marche » partent) |
| `auth:home.advertiser.steps.three` | 05 · `BrandHome.tsx:48-70` (le `h1` « Espace marque » et « Comment ça marche » partent) |
| `brand:home.locked.campaign.title` | 05 · `BrandHome.tsx:155` (cartes verrouillées) |
| `brand:home.locked.campaign.text` | 05 · `BrandHome.tsx:156` |
| `brand:home.locked.soon` | 05 · si aucun appelant ne reste |
| `auth:home.creator.title` | 06 · `MemberHome.tsx:59` (RUE-A §4 : `MemberHome` part en 06) |
| `auth:home.creator.lead` | 06 · `MemberHome.tsx:60` |
| `auth:home.creator.steps.one` | 06 · `MemberHome.tsx:68` |
| `auth:home.creator.steps.two` | 06 · `MemberHome.tsx:68` |
| `auth:home.creator.steps.three` | 06 · `MemberHome.tsx:68` |
| `auth:home.howItWorks` | 06 · dernier appelant `MemberHome.tsx:64` (`BrandHome.tsx:66` part en 05) |
| `account:homeLink` | 06 · dernier appelant `MemberHome.tsx:80` (`BrandHome.tsx:79` part en 05, RUE-A §4) |
| `creator:home.remaining` | 06 · `CreatorHomeCard.tsx:89` |
| `account:details.messages.companyRequired` | 07 · `companyName` sort de `DetailsDraft` (RUE-A §2, E20-Q1) |
| `account:details.messages.companyInvalid` | 07 · idem |
| `account:details.save` | 07 · bouton « Enregistrer » (`DetailsScreen.tsx:207`) |
| `account:details.messages.saved` | 07 · remplacé par `details.autosave.*` |
| `account:details.messages.unchanged` | 07 · remplacé par `details.autosave.*` |
| `account:email.send` | 08 · `EmailChange.tsx:187` (« Envoyer les deux codes » : l'envoi part au `onVerified`) |
| `account:freshCode.submit` | 08 pour le geste d'adresse, 09 pour les trois autres · `FreshCode.tsx:240` : remplacé par `freshCode.submitFor.*` |
| `account:sessions.close` | 07 · `SessionsScreen.tsx:164` (trois boutons de même nom) |
| `account:sessions.closeCurrent` | 07 · `SessionsScreen.tsx:164` (geste retiré, E20-Q14) |
| `account:sessions.createdAt` | 07 · `SessionsScreen.tsx:147` |
| `account:sessions.lastActivityAt` | 07 · `SessionsScreen.tsx:151` |
| `account:data.danger.title` | 09 · `DataScreen.tsx:338` (« Zone de danger » : le repli porte `deleteTitle`, écart du fondateur E20-Q16) |
| `account:data.confirm.title` | 09 · l'écran de confirmation à part disparaît (E20-Q16) |

## Nombre de clés par écran et par statut
| Écran | gardée | nouvelle | modifiée | gelée RU-30 | retirée | Total |
|---|---|---|---|---|---|---|
| E11.1 | 6 | 2 | 0 | 0 | 0 | 8 |
| E11.2 | 10 | 2 | 0 | 3 | 3 | 18 |
| E11.3 | 0 | 3 | 0 | 0 | 0 | 3 |
| E11.4 | 35 | 5 | 2 | 2 | 1 | 45 |
| E11.5 | 23 | 12 | 6 | 2 | 7 | 50 |
| E11.6 | 7 | 0 | 1 | 2 | 0 | 10 |
| E11.7 | 1 | 5 | 1 | 0 | 1 | 8 |
| E01.1 | 28 | 35 | 1 | 0 | 7 | 71 |
| E01.2 | 22 | 26 | 0 | 0 | 8 | 56 |
| E20.1 | 18 | 0 | 0 | 0 | 0 | 18 |
| E20.2 | 24 | 8 | 1 | 1 | 5 | 39 |
| E20.3 | 43 | 18 | 3 | 1 | 2 | 67 |
| E20.4 | 25 | 0 | 0 | 0 | 0 | 25 |
| E20.5 | 28 | 6 | 0 | 1 | 4 | 39 |
| E20.6 | 27 | 0 | 0 | 1 | 0 | 28 |
| E20.7 | 7 | 0 | 0 | 12 | 2 | 21 |
| Sans maquette | 45 | 4 | 0 | 1 | 0 | 50 |
| **Total** | 349 | 126 | 15 | 26 | 40 | 556 |
