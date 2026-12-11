# RUH-S2 — Arbitrage `expert-cybersecurite` : ancienneté servie, pastille
> 2026-12-11 · A2, S, `10` RG15, RG23, RG42, RG49, `07` RG23, RG29, `17` §7.1, D45, D46, RUBS-3 lus · **accepté sous
> conditions, aucun veto** · consommateurs : 09c, 09b, R.

## 1. Granularité : le mois UTC
- **Accepté** : `firstPublishedMonth` (`"YYYY-MM"`, SQL, `published_at` écrite une fois) de A2. Repli à l'année non exigé.
- **Refusés** : jour, instant, semaine, durée (« depuis 12 jours »), date d'inscription ou autre date du compte : un jour
  rapproche le profil d'une annonce publique du créateur ou d'une invitation datée.
- Motif : un fait de la plateforme, absent du compte public (à la différence de la région, RG15) ; publication décalée de
  l'inscription (modération) ; cohorte mensuelle tous thèmes confondus. Aucun seuil de cohorte (A2 §2, RG104).

## 2. Conditions
- **SA-1** Même valeur sur carte, profil, sélection, aperçu, `anonymousView` (CA6) ; ni porte, route ni droit neuf.
- **SA-2** Jamais facette, filtre, tri, raison « Proposé car » ni critère d'adresse ; corps de `POST /v1/creator-search`
  avec une clé d'ancienneté : 400 ; RG43 (30 jours) inchangé.
- **SA-3** Ni rang, ni effectif de cohorte, ni « parmi les premiers » (RG49 : la taille du catalogue reste tue).
- **SA-4** Écrit en tête d'E02b et d'E15 seules (mois long, année, `timeZone: "UTC"`, jamais un `Date` local qui recule
  d'un mois) ; absent du DOM de C31 et C54 ; jamais en adresse, `history.state`, stockage, `data-*`, `title`, `alt`, journal.

## 3. Rapprochements à tester (09c base, 09b e2e)
- **Profil récent** : mois et vigilance servis, aucun jour ; frontière UTC (A2 §4 a). À surveiller : en fin de mois M+1,
  mois M et « Profil récent » encadrent la publication à quelques jours ; la bascule de RG42 donne déjà le jour à qui
  observe chaque jour (préexistant, journalisé RG66). Non aggravé au-delà.
- **Premier de sa cohorte** : seul profil publié de son mois, thème et pays : même forme, aucun champ de plus ; bandes et
  RG57 des recherches voisines inchangés ; clé d'ancienneté : 400.
- Republié : mois d'origine ; jamais publié : `null`, rien écrit.

## 4. Pastille (fondateur, 2026-12-11) : accord sous conditions
- Les deux premiers caractères de l'alias servi, rien d'autre : l'alias est tiré au hasard (`0216:247`, 6 signes sur 28,
  RG23) ; la pastille n'apprend rien que l'alias voisin ne dise.
- `span aria-hidden="true"`, texte seul : ni `img`, `alt`, `title`, `role`, `data-*` ; le nom accessible reste l'alias.
- **Un aspect pour tous** : fond, couleur et forme par tokens, égaux pour tout profil ; aucune couleur dérivée de l'alias
  (`17` §7.1 règle 2) ; aucune photo (RG29). Une par page, en tête d'E02b et d'E15 ; jamais C31, C54, E09, backoffice.

**RUH-T2, nouvelle forme** (remplace « aucun élément au texte égal aux deux premiers caractères de l'alias ») : seule la
pastille `aria-hidden` de la tête répète l'alias ; dans `main` d'E02b et d'E15, un seul élément a pour texte ces deux
caractères, sans `title`, `role` ni `data-*` ; aucun sur E02.1, E09.1 à E09.3 ; fond et couleur calculés égaux pour deux
alias. Ancienneté : « mois année » du mois semé en tête d'E02b et d'E15 ; le jour de `published_at` (semé seul de son
jour) absent de `main.innerHTML`, adresse, `history.state`, stockages ; `<time>` en `datetime="YYYY-MM"` ; absente de C31,
C54. Le reste de RUH-T2 (S §2) tient.

## 5. Porte de `production`
- I-4 : 09c et 09b **ajoutés** ; attestation de R : `… <09> <09b> <09c> <10> <11> <12>`.
- R : RUH-T2 nouvelle forme verte, FR et EN ; A2 §4 (a) à (f) et §3.
- Lot 6, `expert-conformite-rgpd` : le mois servi aux marques, dans l'information des créateurs (aucun texte réécrit ici).
- 09c, avec `10` l. 344 : motif « ancienneté » de RG49 précisé (alias non séquentiel ; mois servi, F0 Q9 amendée).

**Arrêts : aucun.**
