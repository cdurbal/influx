# RUE-S — Arbitrage `expert-cybersecurite` : sécurité
> 2026-12-02 · fiche `../rue-fiche.md` · `modele-po.md`, `modele-archi.md`, `modele-ux.md` lus · **accord sous conditions, aucun veto** · consommateurs : 00, 01, 03, 04, 07, 08, 09, R.

**Bornes.** Aucune décision n'exige de changement serveur (lu : `complete-signup.ts:117-142`, `routes.ts:455-481`,
`emailChangeBodySchema`). Une condition est une preuve exigée du commit nommé ; R la vérifie avant l'attestation (§6).

## 1. Questions des fiches
| ID | Décision | Règle ; commit, preuve |
|---|---|---|
| E11-Q6 | `auth.code.sent` **gardé** mot pour mot et visible, pour toute réponse `ok` de `request-code` ; « Nous avons écrit à {e-mail} » (`step2.sentTo`) admis à côté : identique pour toute adresse (`login-code.ts:13`). Remplacer la phrase neutre par `sentTo` seul : refusé (seul message de succès avant le code, RG138) | RG112, RG113 ; 03 : RUE-T1, E11.4-T02 |
| E11-Q8 | Consigne gelée : `auth.step2.phrase.help`, `account.freshCode.phraseHelp` (« ne saisissez pas le code »), dans le bloc de la phrase, au-dessus du champ, jamais repliée ni `aria-hidden` ; phrase en minuscules, `lang` de la demande. Libellé, format et aide : hors sécurité (P, 01) | RG48 ; 03, 08 |
| E11-Q22 | `signOut()` (`member-auth.ts:74`) : cette session seule, jamais `DELETE /v1/me/sessions` (fermerait les autres appareils). `signed_out` attendu, puis `forget()` et `resetJourney()`, champ vide. `restart()` seul interdit : il laisse la session. Échec : E11.7, erreur, « Réessayer » (logout idempotent) ; bouton occupé, un appel. Scénario évité : poste partagé, session de l'autre rôle vivante 30 jours (RG54) | RG67 ; 04 : après le geste `GET /v1/me` 401 ; panne simulée : E11.7 reste |

## 2. Clés gelées (RU-30, RUE-T1)
Valeurs FR **et** EN égales à celles de l'ouverture (`78d36cc6`), même chemin (clé renommée ou déplacée = échec) ;
visibles : ni repli fermé, ni `aria-hidden`, ni `sr-only` (preuve : `toBeVisible` dans la spec de l'écran).
- `auth.json` (9) : `privacy.title`, `privacy.notice`, `privacy.link` (RG6) ; `signup.consent.advertiser.label`,
  `signup.consent.creator.label` (RG31, RG32 : aussi égales au `consentWording` envoyé) ; `signup.terms.label` (RG23) ;
  `signup.adult.label` (D15) ; `code.sent` (RG112) ; `step2.phrase.help` (RG48).
- `account.json` (17) : `sessions.help` (RG143) ; `email.how` (RG58, E20-Q9) ; `freshCode.phraseHelp` ;
  `data.export.how`, `data.danger.warning` (E20-Q17) ; `data.confirm.goneTitle`, `.gone.details`, `.gone.crm`,
  `.gone.access`, `.keptTitle`, `.kept.emails`, `.kept.journal`, `.kept.terms` (E20-Q18) ; `data.confirm.durations`,
  `.durationsLink`, `.newAccount`, `data.deleted.text` (RG70).
- Sens imposé, valeur libre (01) : `stayInTab` des deux codes (RG47) ; `sessions.closeAllWarning` (dit avant, 17 §6.4) ;
  `auth.internalAccount.help` (ni lien ni hôte interne, RG140) ; aucun mot interdit par RG144 dans une clé neuve.

## 3. Adresse (08) et effacement (09)
**E20.3, adresse avant code frais.**
- Étape 1 locale : `emailChangeBodySchema` (`contracts/src/account.ts:245`, normalisation de l'API) et comparaison à
  `me.email` normalisée ; refus : C19, **aucun appel** (U33, E20.3-CA02).
- Aucun appel portant la nouvelle adresse avant le code frais vérifié : ni contrôle de disponibilité (une adresse prise
  n'est dite qu'après les deux codes, RG58 J7 ; sinon oracle d'existence d'un compte), ni `startEmailChange` sans preuve.
- Code frais : l'API l'envoie à l'adresse de session ; destinataire affiché `me.email` (`FreshCode`), jamais l'adresse tapée.
- `startEmailChange` part au `onVerified`, avec l'adresse figée à l'étape 1 ; revenir à l'étape 1 démonte `FreshCode`
  (jeton oublié). Adresse en état React seul : ni stockage, ni adresse de page.
- Refus après le code (400 non délivrable, 503) : preuve consommée, accepté (E20-Q10), étape 1 adresse gardée ; 429 :
  refus avant consommation (RG58 J9), inchangé.
- Preuve 08 : unitaire U33 (format, identique, casse et espaces) ; e2e : aucun `reauthenticate/request-code` tant que
  l'étape 1 refuse, puis l'ordre `request-code`, `verify-code`, `email-change`.

**E20.7, suppression dans un repli.**
- Ordre inchangé : mot exact, puis « Recevoir un code » (aucun envoi à l'ouverture, B E20-Q8), code `account_deletion`,
  `POST /v1/me/data-requests` au `onVerified` (`DataScreen.tsx:214`). Rien ne part sans les deux ; le serveur n'exige que
  le code (D72), le mot reste une garde d'intention.
- Fermer le repli efface le mot et démonte `FreshCode` ; rouvrir repart du mot. Preuve vérifiée non consommée : morte à
  300 s (RG57), à surveiller.
- Une demande partie ne s'annule pas : `erasure_authorised` affiche « Votre compte est supprimé » quel que soit l'état du
  repli ; `reauthentication_required` redemande un code (`DataScreen.tsx:173`).
- Preuve 09 : repli fermé puis rouvert, mot vide et aucun appel ; mot faux, aucun appel ; chemin complet, page supprimée et
  `GET /v1/me` 401.

## 4. Enregistrement au fil, journaux, sessions (07)
- D60 : aucune ligne de journal neuve. API : sérialiseurs à liste blanche, corps jamais écrit (`platform/logger.ts:343`) ;
  relais : erreurs sans corps (`web-platform/src/server/relay.ts:151`). Front : aucun `console.*` portant une saisie.
- G3 (A §1) : chemin seul (ni `search` ni `hash`), hors production, `console.error` seul ; jamais `throw` ni
  `reportError`, que `error-collector.ts` enverrait à `/v1/ops/client-errors`.
- PATCH au fil (A §2) : envoi anticipé par `callRelay` seul (même origine, `origin` et `sec-fetch-site` contrôlés), jamais
  `sendBeacon` ; brouillon jamais écrit en stockage du navigateur (perdu à la fermeture : accepté) ; `companyName` jamais.
- RG143, RG144 : E20.5 sans pays, adresse IP ni lieu ; `aria-label` de « Fermer » limité à B E20-Q20. Icônes `monitor`,
  `smartphone` : du seul système servi (`userAgentSummarySchema`), `aria-hidden`, `unidentified` → `monitor` (à surveiller).
- `arrival.ts` : indicateur sans donnée personnelle, en mémoire, à usage unique ; ni stockage ni paramètre d'adresse.

## 5. Relecture de P, A (et B) : décisions touchant code, session ou effacement
| Décision | Avis | Condition |
|---|---|---|
| P E11-Q2 | accord | Liens statiques, rendus avant toute saisie, identiques quelle que soit la réponse ; l'adresse tapée jamais dans l'adresse de page (`?email=`) ni en stockage |
| P E11-Q5 | accord | « Modifier » = `restart()` (parcours effacé ici et à l'API) |
| P E11-Q15 | accord | Défense en profondeur : `advertiserSignupBodySchema` strict (`contracts/src/signup.ts:189`) ; RUE-T2 |
| P E11-Q18 | accord | Le jeton d'inscription ne prouve que l'adresse : le rôle vient du corps (`complete-signup.ts:117-142`) ; adresse non modifiable à l'étape 3 (une autre adresse = nouveau code, RG51) ; cases décochées (RG4) |
| P E11-Q22 | accord | §1 |
| P E11-Q24, A §4 | accord | `router.replace` vers l'accueil (aucune entrée d'historique vers l'étape 3) ; `arrival.ts` : §4 |
| P E20-Q1, Q2 | accord | Moins de champs envoyés ; refus de l'API inchangé |
| P E20-Q14 | accord | « Se déconnecter » = `POST /v1/auth/logout` (révocation serveur) ; ligne « Cet appareil » listée ; « tout fermer » toujours offert |
| P E20-Q22 | accord | §3 ; « tout fermer » : `DELETE /v1/me/sessions` au seul bouton de confirmation, fermer le repli n'envoie rien |
| P 404 membre | accord | Même texte et même statut, inexistant ou inaccessible : aucun oracle d'existence |
| A §1 délégué | accord | G1 ajoute `//autre-hôte`, `/\autre-hôte`, `javascript:`, `data:`, `blob:`, `mailto:` → `null` ; origine comparée sur `anchor.href` résolu, jamais un préfixe de la chaîne brute ; `router.push` reçoit `pathname + search + hash`. Le contexte JS survit d'un compte à l'autre : états de module limités à `journey-memory` (vidé par `forget()`) et `arrival.ts`, vérifié par G2 étendu (+0 s) |
| A §1 E11-Q14 | accord | `chooseDoor` retire acquisition et code d'invitation de l'adresse : ni historique ni `Referer` |
| A §2, §3 | accord | §4 ; seul ajout d'appel : `POST /v1/auth/logout`, déjà servi |
| A §6 | accord | Au premier `href` ou `src` servi (RUF-04, RUF-08) : schéma `https:` filtré à la sortie, test serveur, I-4 |
| B E20-Q8, §6 | accord | Une visite n'envoie aucun code (RG44) ; compte interne sans lien ni hôte (RG140) |

## 6. I-4 (`security-reviewed:`)
| Commit | I-4 | Motif |
|---|---|---|
| 03 | oui (plan) | Code : neutralité (RG46, RG113), phrase (RG48), tentatives (RG137), canal de secours (RG65) |
| 04 | **oui (ajouté)** | Session fermée (E11-Q22), corps marque strict (RUE-T2), preuve du consentement (RG32) |
| 07 | **oui (ajouté)** | Sessions (fermer, tout fermer, RG143, RG144) ; PATCH au fil (`lead.updated` borné) |
| 08 | oui (plan) | Adresse avant code frais (RG57, RG58, U33) |
| 09 | oui (plan) | Effacement (D72), téléchargement à code frais, `TermsGate` (refus = déconnexion) |
| X1, 02 | non | Navigation et affichage sans contrôle d'accès ; R vérifie G1, G2 étendu (§5) et RG46 (02) |
| 00, 01, 05, 06 | non | Documents (01 tenu par RUE-T1) ; lectures servies seules, invariant 7 testé |

Attestation de R : `security-reviewed: <date> covers <03> <04> <07> <08> <09>`.
