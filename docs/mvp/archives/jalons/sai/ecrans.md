# SAI — écrans et textes du backoffice social (SAI-02, `expert-ux`)

Tokens seuls ; état en mots + icône (RG66) ; chiffre daté et sourcé ; absence = « non calculé », jamais 0 (D120). D34 : « signal statistique », « repère ». Aucun calcul en vue.

## 1. Fiche créateur : « Réseaux sociaux connectés » (`accountSocial`, `data-record-section="social"`)
Après « Réseaux et audience », même `IdentifiedView`. Échec : « Ce bloc n’a pas pu être chargé. » + Réessayer. Sans connexion : « Aucune connexion. »
`DenseTable`, une ligne par connexion : **Réseau · État · Dernière synchro · Déclaré / API officielle · Confiance · Performance**.
- **État** : « Jamais connecté » · « Connecté » · « Droits partiels » · « Révoqué le … » · « Échec (n de suite) : <cause> » (`last_error_code` en mots) · « Synchro en cours ». **Dernière synchro** : date ou « jamais » ; pli des 5 dernières synchronisations.
- **Déclaré / API officielle** : deux chiffres datés côte à côte, aucun écart calculé ; « Écart à vérifier » si `trust.consistency.gap`.
- **Scores** : « 72 sur 100 », « Fiabilité élevée/moyenne/faible », « du … au … » ; sans valeur : « Non vérifié » / « Pas encore calculable ». Pli « Ce qui explique cette note » (libellés `web creator-search.json` `scores.code`).
- **Signaux à examiner** (ouverts d’abord ; classés : « Traité » / « Sans suite », date) : `ANOM_SUB_SPIKE` « Hausse d’abonnés inhabituelle » · `ANOM_SUB_DROP` « Baisse inhabituelle » · `ANOM_ENG_OUTLIER` « Engagement hors fourchette du groupe » · `ANOM_IDENTITY_DRIFT` « Identifiant ou rattachement à confirmer ».
- **[Resynchroniser]** (agent, admin), par connexion. 202 : « Resynchronisation demandée, prochaine possible le … » (bouton inactif). 429 : « Réessayez dans n s. » 409 : « Resynchronisation indisponible : déjà demandée ou quota du réseau réservé. »
- **[Classer le signal]** (agent responsable, admin ; autre agent : « Réservé au commercial responsable ») : panneau sous la ligne, motif fermé en radios, sans commentaire, « irréversible », **[Confirmer le classement]**. `traitee` « Traité : les points de déduction entrent dans la note » ; `faux_positif` « Faux positif », `sans_suite` « Sans suite », `doublon` « Doublon » : « aucun point retiré ». 409 : « Déjà classé : rechargez la fiche. »

## 2. `/sante-technique` : « Connecteurs sociaux et quotas » (`health.social`)
Admin seul, après les alertes ouvertes. Lecture propre (`GET …/social/health`) : échec = « Cette section n’a pas pu être chargée. » + Réessayer, autres sections lisibles. Une ligne par fournisseur actif : **Fournisseur · Quota · Synchros 60 min · Dernier code d’erreur · Connexions à rafraîchir**.
Quota « 812 sur 1 000 (81 %) » + « Normal » / « Attention : 80 % atteint » / « Saturé : en pause jusqu’à 14 h 02 » ; synchros « 7 terminées, 2 en échec » ; « 3 sans synchronisation depuis plus de 25 jours ». **EC-SAI-02-1** : `read_social_health` sert ces cinq mesures (faits d’`AL66`/`AL67`/`AL72`) et le dernier code d’erreur de job.

## 3. Accueil (`alert.cause`, `count` = valeur)
« Ouvrir la santé technique » (`/sante-technique`) : admin seul, sinon texte seul.
| Code | Phrase | Action |
|---|---|---|
| AL66 | « Quota <réseau> à n % de la tranche courante. » · « … épuisé : pause jusqu’à <heure>. » | santé |
| AL67 | « Synchronisations <réseau> : n % en échec sur 60 min. » · « … interrompues après 5 échecs. » | santé |
| AL72 | « Une connexion sociale n’a pas été synchronisée depuis plus de 25 jours. » | santé |
| AL68 | « Écart entre chiffres déclarés et API officielle. » | fiche `#social` |
| AL69 | « Signal statistique à examiner sur un compte. » | fiche `#social-signaux`, « Examiner le signal » |
| AL70 | « Compte indisponible chez le réseau : introuvable ou suspendu. » | fiche `#social` |
| AL71 | « Compte de réseau déjà rattaché à un autre créateur : bloqué. » | fiche `#social` |

## 4. Recherche identifiée
Sous l’audience de la carte : « Confiance 72/100 · Performance 64/100 · API officielle » (réseau de cette ligne) ; absent : « Confiance : non vérifiée » ; provenance « API officielle » / « Constaté » / « Déclaré ». Pli existant : autres réseaux. En tête : « Repères : ils ne changent pas l’ordre. »

## 5. Clés FR (`messages/fr.ts`)
`accountSocial.{state,figures,scores,signals,reasons,resync,review,errors}.*` ; `health.social.*` ; `alert.cause.social_{quota,sync,stale,gap,signal,unavailable,duplicate}` ; `alert.open{Health,Record,Signal}` ; `health.alerts.titles.AL66/67/72` ; `eventAlertsScreen.{codes.AL68–71,byDecision.AL69}` ; `identifiedSearch.row.scores.*`.
**Porte juriste (D34, avant `production`)** : `accountSocial.{signals,reasons,scores}.*`, `alert.cause.social_{gap,signal,unavailable,duplicate}`, `eventAlertsScreen.codes.AL68–71`, `identifiedSearch.row.scores.*`.
