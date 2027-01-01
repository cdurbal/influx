# SAH — modèle des écrans de scores (ligne 02, `expert-ux`, 2027-01-01)
Sources : `05` §2.3, §3.5, RG-SC04/05 · `scoring.ts` · D34, D101, D117, D120, D122 · `sah/donnees.md` · `saf/modele.md` §6. Aucun calcul, seuil ni mot exclu (`saf/modele.md` §6, `D34`) côté front. Textes : `sah/textes.md`.

## 1. Composants (`components/member/ui/`, `ScoreGauge.tsx`, `ScoreExplanation.tsx`, `score-display-view.ts` pur)
- **`ScoreGauge`** reçoit un score servi (`trust`, `performance`, `composite`, format) et un `kind` ; il n'en déduit rien. Trois lignes : libellé du `kind` (sauf `global`, nommé par le `h3` de sa carte) ; note ; pastille de statut. Aucun tri, arrondi ni seuil.
- **Note** : `value` entier, `tabular-nums`, `text-text-primary`, « /100 » en `text-text-secondary` ; un lecteur d'écran lit `scores.value` (« 82 sur 100 »). `value === null` : ni nombre, ni jauge, ni 0 (D120).
- **Jauge** : `svg` `aria-hidden`, piste `bg-surface-active` de 8 px (`h-2`, `rounded-pill`), bande `fill-data-2` (calculé, partiel) ou `fill-data-3` (à actualiser), même technique que `RangeBar` (attributs SVG, aucun `style`, CSP). Toute l'information est dans le texte.
- **Pastille** : `StatusBadge variant="text"`, mot + icône (`icons.ts`) ; jamais le vert de marque ni une couleur seule (§2).
- **Confiance et période** (invariant 4) : sous la note et sa bande, une ligne `<p>` `text-sm text-text-secondary` (`SCORE_PERIOD_CLASSES`) qui dit la période (`period`, `SAHU-2`), lue sans geste ; puis un `InfoTip` dont le déclencheur est le mot de fiabilité (« Fiabilité élevée », jamais « confiance », qui nomme le score, `SAHU-1`) et dont la phrase est `confidence.hint.*` (phrases toutes distinctes : `InfoTip` les indexe par texte). `period` est `null` sans valeur, sans fiabilité jointe (format, `none`) : pas de note, pas de confiance ni de période à joindre.
- **`ScoreExplanation`** : `<ul>` des `codes` dans l'ordre servi (2 à 4), chaque code traduit par `scores.code.<code>` (clé imbriquée selon les points du code) ; titre `scores.explain`, lu, non un `h`. Un code inconnu n'est jamais affiché brut (le contrat le refuse déjà).
- **Dossier** `member/ui/` ; classes dans `score-gauge-classes.ts` ; `data-score="trust|performance|global|format"`, `data-status`. Tokens seuls : `surface-active`, `data-2`, `data-3`, `text-*`, `feedback-*`, `border-*`, `--size-icon-sm`, `--border-width-thin`.
- **Mobile 360 px** : une colonne ; dès `md`, Trust et Performance côte à côte.

## 2. États (texte + forme, jamais la couleur seule)
| statut | pastille (ton, icône) | note | jauge | texte sous la note |
|---|---|---|---|---|
| `computed` | success, `CircleCheckIcon` « Calculé » | oui | `data-2` | confiance + codes |
| `partial` | info, `CircleDashedIcon` « Partiel » | oui | `data-2` | idem |
| `stale` | warning, `ClockIcon` « À actualiser » | oui | `data-3` | idem (D117, `05` §2.3) |
| `insufficient_data` | neutral, `HourglassIcon` « Pas encore calculable » | non | non | `statusNote.insufficient_data` + codes |
| `unverified` | neutral, `CircleDashedIcon` « Non vérifié » | non | non | `statusNote.unverified` + codes |
- `null` n'est jamais un 0 ni une jauge vide ; « Non vérifié » n'est pas en ton `error` (ce n'est pas une mauvaise note). `stale` garde sa note, dégradée et datée (`05` §2.3).
- `confidence` `none` : jamais affiché, la note étant absente.

## 3. Créateur (`GET /v1/me/social/scores`, `creatorScoreViewSchema` ; `SAH-06`)
- **Emplacement** : section « Mes scores » (`h2`, ancre `#scores`) **en fin de la page « Mes réseaux »** (`VerificationHubScreen`, après les `NetworkSection`), pas dans `CreatorNetworksFields` (saisie). Une carte par réseau (`h3` = nom du réseau), dans l'ordre servi ; le score global (`h3`) après la dernière (D122). Raison : les scores sont par réseau et non par ligne ; deux lignes d'un même réseau n'en font qu'un. **Accès (`SAHU-3`)** : en tête de « Mes réseaux », avant la première `NetworkSection`, un lien « Voir mes scores » (`verification.hub.seeScores`, `actionLinkClasses`) vers `#scores` quand au moins un réseau est listé ; absent de l'état vide.
- **Phrase d'ouverture** : `creatorProfile.scores.lead`, puis `differs` (note provisoire : elle peut différer de celle d'une marque pendant une variation en cours de vérification ; texte fixe, jamais un calcul).
- **Par réseau** : `ScoreGauge` Trust et Performance + `ScoreExplanation` chacun ; puis **détail par format** (`h4` « Détail par format ») : une ligne par `formats[]` servi (vidéos longues, Shorts, images, carrousels), sa note ou son statut (`insufficient_data`), et ses `d1`–`d4` (`null` : « Non calculé »). Ordre : celui du contrat.
- **`T1`–`T6`** (`h4` « Détail du score de confiance ») : une ligne par composante, libellé et « {points} sur {max} » (max : `TRUST_COMPONENT_MAXIMA` de `@influx/contracts`, jamais recopié) ; `T6` en mot neutre (« Stabilité des statistiques »), jamais accusatoire (D34).
- **Conseils** (`h4` « Pour améliorer vos scores ») : placés juste après la paire Trust/Performance, avant le détail par format et les points (`SAHU-3`) ; `advice[]` dans l'ordre servi, 3 au plus, une phrase chacun, sans chiffre. Liste vide : pas de titre. **`EC-SAH-4`** : aucun compteur (« 3 vidéos restantes ») ; `publish_more_in_format` renvoie aux formats « Pas encore calculable ».
- **Vide / erreur** : `networks` vide → `empty` ; échec → `failed` + `retry` ; chargement : `Skeleton` ; session perdue : redirection de la page.
- **Lecture du créateur seul** (invariant 7) : formats, points, conseils ne sont jamais dans `ProfileBody` ni l'aperçu.
- **`SAEU-5`** : `channelOf` ne retombe plus sur `externalAccountId` ; sans nom ni pseudo, `verification.social.detail.connectedAnon` / `firstAnon` (« Chaîne connectée. »).

## 4. Marque (profil ouvert, `ProfileBody` ; `SAH-07`)
- **Emplacement** : `ScoresSection` (`h2` « Scores INFLUXX ») **entre `NetworksSection` et `AudienceSection`** ; `PhotoCard`, carte, liste, sélections : intacts (D101, D122). Aucune section quand `scores.networks` est vide et `composite` nul.
- **Ordre** : les réseaux dans l'ordre de la section « Réseaux » de la même page (principal d'abord), ceux non listés ensuite dans l'ordre servi ; le score global **après** tous, jamais à leur place ; un seul réseau : pas de global. Pas de note de synthèse autre que `composite`.
- **Carte réseau** (`h3`) : `ScoreGauge` Trust, `ScoreGauge` Performance, leurs `ScoreExplanation`. Rien d'autre : ni format, ni `T1`–`T6`, ni conseil, ni chiffre brut (invariant 1).
- **Global** : `ScoreGauge kind="global"`, confiance et période, codes `perf.global.*` ; `disparity` vrai : un `Notice` info sous le global porte `scores.code.perf.global.contrasted` et ce code n'est alors pas répété dans la liste.
- **Phrase de cadre** `scores.note` (description de la section) : repères INFLUXX, **sans effet sur l'ordre de la recherche** (RG-SC05, D11), sans garantie d'audience ni de résultat (D34).
- **Contrat** : `scores` obligatoire (`SAH-07`) ; la vue lit `scores` tel que servi, aucun recalcul.

## 5. Aperçu créateur (`sah/donnees.md`, `SAH-08`)
- **Avant** : `preview.scores` (Couche A du compte, serveur) rendu par la `ScoresSection` de la marque, sans aucune variante : ce que la marque lirait, au mot près.
- **Après** : **même clé `scores`, même rendu** (aucune Couche I servie à une marque : `EC-SAH-1`), donc ni formats, ni `T1`–`T6`, ni conseils ; pas de `after.scores`. Une ligne `preview.scoresNote` l'écrit (« mêmes scores avant et après la mise en relation ») au-dessus de la section, dans les deux onglets. Rien n'est promis que l'API ne serve.
- **Vide** : sans score, `preview.scoresEmpty` (`Notice` info) à la place de la section ; la marque, elle, ne voit rien.
- **Écart avec l'espace créateur** : la note créée (provisoire) et celle de l'aperçu peuvent différer ; `scores.lead`/`differs` l'explique, le front ne compare jamais.

## 6. Planche d'états
**Non** : la planche (`state-board`) a un registre fixe de composants et de familles (`state-board.spec.ts`) ; l'ajouter est hors jalon. Les cinq statuts, `null` et la confiance sont couverts par `SAH-T4` (matrice de la vue) et `SAH-E2` (`axe` FR/EN sur écrans réels). Reliquat `21` §8 : planche « scores » si un autre écran les réutilise.
