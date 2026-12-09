# Jalon RUG — annexe

## Tests
Identifiants des fiches (`E07.1-T01`… : `E07a` §7 l. 157-167, `E07b` §7 l. 114-123, `E07c` §7 l. 70-78 ; `E12.1-T01`… :
`E12` §7 l. 95-104 ; `E18.1-T01`… : `E18` §7 l. 118-128 ; `E08.1-T01`… : `E08` §7 l. 123-135) ; ce tableau en donne le
niveau et le commit. Le `wizard-visual.spec.ts` des fiches n'est pas créé : leur visuel passe par les couples de
`e2e/visual/app.spec.ts` (RUG-T4), comme en RUF. `E08.1-T03` (filtres) n'est pas créé : filtres laissés de côté (D87).
`RUG-Tn` : cas propres au jalon.

| Id | Niveau | Commit | Ce qu'il prouve |
|---|---|---|---|
| E07.1-T01, T03 | e2e, unitaire, axe | 02 | Cadre C41, `?step=`, reprise, focus au changement d'étape (jamais au chargement), échec d'enregistrement (C25), champs de l'étape 1, bornes et manques par étape (`tests/campaign-view.test.ts`) |
| E07.2-T01 ; E07.3-T01 | e2e | 03 | C46 par réseau, UGC, droits conditionnels, valeurs du contrat ; C23 au clavier, plafonds |
| E07.4-T01 ; E07.5-T01, T02 | e2e, unitaire | 04 | Conditionnels, zone interne C24, aucun chiffre public ; dates de la langue, ordre, 12 mois, éléments attendus |
| E07.6-T01 à T03 ; E07.7-T01 | e2e, axe | 05 | Récapitulatif, manques en liens, envoi unique ; D86 (profil non publié : pas d'envoi, CA2 refusé par l'API) ; RG85 ; page envoyée |
| E12.1-T01, T02, T04 | e2e, base, unitaire | 06 | Trois groupes, états, motif, liens ; création sans profil publié (D86, CA2-bis) ; regroupement (`tests/campaign-view.test.ts`) |
| E18.1-T01, T02, T05 | e2e, unitaire, axe | 07 | Cinq états, dates, historique, gestes du cycle, confirmation, pause d'INFLUX |
| E08.1-T01, T02, T04 ; E08.2-T01 à T03 | e2e, unitaire, axe | 08 | Grille C48, nombre, tri, suite, plafond, vide ; fiche, notices, aucune prise de contact, « n'est plus ouverte » ; faits servis |
| E18.1-T04 | e2e | 09 | Aperçu depuis E07.6 et E18, contenu servi par `creator-view` seul (RG102) |
| RUG-T1 | unitaire | 02 à 09 | Clés réglementaires de S : FR et EN égales à celles d'avant le jalon (`tests/frozen-keys.test.ts`, `fixtures/frozen-keys-rug.json`) |
| RUG-T2 | unitaire | 02 à 04 | Aucun champ perdu : chaque champ modifiable du `PATCH` de campagne (`packages/contracts/src/campaign.ts`) a son étape (table de A) ; entière en 04 |
| RUG-T3 | e2e | 03, 05, 07 | Serveur inchangé : appels et charges interceptés (enregistrement, envoi, déclaration RG85, cycle) ; format décoché non envoyé ; aucun appel neuf |
| RUG-T4 | visuel | 02 à 09 | Couples N1 à N3 des 21 états (`fiche-close` selon F0), `E2E_VISUAL=app`, largeurs de `R05` §2 |
| RUG-T5 | e2e | 05 à 09 | États sans maquette (§5 des fiches, E18 §10) selon B (familles F1 à F8, D88) |
| RUG-T6 | base | 06 (04 selon S) | CA2-bis : brouillon créé et enregistré, profil non publié ; envoi refusé (`profile_not_published`) ; champs internes absents de `GET /v1/open-campaigns/:id` (RUBS-4) selon S |
| RUG-T7 | statique, e2e | 08, 09 | Aucun montant côté créateur : T16 (`packages/test-kit/tests/t16-static.test.ts`) ; E08 et l'aperçu sans budget, tranche, valeur, devise ni « € » |
| RUG-AX | axe | 02 à 09 | 0 règle à 375 et 1 440 sur chaque écran, FR et EN |

Planchers : `e2e/case-floors.ts`, `e2e/visual/app-case-floors.ts`, `tests/case-floors.ts`, `apps/api/db-tests/case-floors.ts`
relevés au commit. Budget e2e (CI) : 02 +4 s, 03 +2 s, 04 +2 s, 05 +3 s, 06 +2 s, 07 +3 s, 08 +3 s, 09 +1 s = **+20 s**,
par spec contre le run 47750672053 (clôture de RUF, étapes Playwright 95 · 111 · 114 = 320 s), corrigé du bruit par les
specs non touchées ; un dépassement est un arrêt. Visuel : local (+0 s CI). X1 : +0 s.

## Critère de fin
- [ ] Les 11 écrans et l'aperçu refondus en entier, FR et EN : table écran → commit → spec.
- [ ] **Brouillon avant publication (D86)** : RUG-T6 (CA2-bis) et E12.1-T02 verts ; création sans profil publié vue à F1.
- [ ] **Aucun montant côté créateur** : RUG-T7 et T16 verts ; valeurs internes dans C24 côté marque (E07.4-T01).
- [ ] Aucun champ perdu : RUG-T2 vert ; table champ → étape → test.
- [ ] Serveur inchangé : RUG-T3 vert ; `git diff <ouverture>~1..HEAD --stat` de `apps/api`, `supabase`, `packages/contracts`,
  `packages/domain`, `apps/backoffice/src` vide hors les exceptions de F0 et de D99 (fix-5 à fix-12 : retrait, photos).
- [ ] Parcours sur `staging` par le fondateur, FR et EN : réponse F1.
- [ ] Chaque `CA` de E07, E12, E18, E08 nommé par un test : table `CA` → test.
- [ ] N1 à N3 : écarts accordés à F1 écrits en `R06b` §7 ; `E2E_VISUAL=app` vert à deux passes.
- [ ] axe 0 (RUG-AX) ; `pnpm check` vert ; `pnpm test:e2e` vert ; budget mesuré en CI.
- [ ] Vitrine intacte ; RUG-T1 vert.
- [ ] Anciens composants sans appelant supprimés, règles `TRANSITIONAL_COPIES` réduites ; reliquat soldé ou reporté (`21` §8).
- [ ] Revue groupée soldée ; I-4 au commit de clôture ; `check-security-review.ts` : aucun commit sans marqueur.

## Écarts, décisions ouvertes, risques
- Questions des fiches (E07-Q1 à Q25, E12-Q1 à Q9, E18-Q1 à Q15, E08-Q1 à Q10) : à solder par F0, P, A, B, S et 00
  (D98). **Déjà tranchées** : RU-31 (E07-Q1, Q2, E18-Q4, D87) ; RU-37 sans nom (E18-Q2) ; RU-36 (E07-Q13, D89) ; RU-32
  principe (E07-Q6, Q8) ; RU-29 aucun délai chiffré (E07-Q17, E12-Q2, E18-Q9, D94) ; RU-25 (E08-Q3 : `topic`,
  `audience_country` servis par RUD-07, D93) ; filtres laissés de côté (E08-Q1, D87) ; C47 part UX (E07-Q11, Q14,
  `rub/modele-ux.md` §3). **Servies** par RUD-05 : E12-Q1 (`missingCount`), E18-Q5 (cycle, examens) ; **retirée** : E18-Q1
  (référence `CMP-…`) ; E08-Q6 : page de marque livrée par RUI-05.
- **Soldées (F0, P, A, B, S, puis `RUG-00`, D98, 2026-12-07)** : colonne (D97, Q4 a) ; E07-Q9, Q12, Q15, Q20, E18-Q6 (règles
  amendées) ; RU-35 (E08-Q2 tri, Q4 carte, Q5 fiche close : réponse unique) ; E07-Q25 (retirée jusqu'au Lot 4) ; serveur
  (table étape par champ en `apps/web`, domaine intact ; test base CA2-bis en 06) ; E07-Q4, Q6, Q8, Q10, Q11, Q16, Q17 ;
  E12-Q2 à Q5, Q9 ; E18-Q3, Q6, Q7, Q9, Q10, Q12. **Reste ouvert** : textes (01) ; écarts de `R06b` §8 (F1) ; RU-14 (F1).
- **Reliquat repris** (`21` §8 l. 257, 260, 261, 270, 272) : copie `SaveStatus` de `CampaignFormScreen` (02) ;
  `ErrorNotice` non annoncé (`CampaignFormScreen`, `CampaignSubmitPanel` : 02, 05) ; `CampaignFeedCard` non migré (05,
  08 : C48) ; RUBS-4 (champs internes de campagne : filtre de sortie ou RLS, et test serveur) et RUBS-5 (`href`, `src`
  issus d'une saisie) selon S ; « Lire la suite » de C40 (RUB U-11 : 07, 08) ; erreur contre « À vérifier » pour l'ordre
  des dates (P) ; RUFT-12 (X1) ; EC-L3B-10-1 (`totalBudgetMinor` non saisi, inchangé) ; EC-L3B-10-2 (délai, RU-29).
- **Risques** : `CampaignReadBody` partagé par E08.2, l'aperçu et E18 (une régression touche trois écrans ; 09 après 08,
  RG102) ; `brand-campaign.spec.ts` (986 l.) réécrit en partie (radios des listes fermées, `data-submit-panel`,
  `data-creator-box`) : assertions remplacées listées ; table étape par champ lue aussi par
  `missingCampaignFieldsOfStep` (`packages/domain/src/campaign/required.ts` l. 252) et ordre de `missingRequired` servi
  par l'API, miroir SQL de `0305` (l. 381-484, ordre en commentaires) ; bruit CI (320 à 405 s d'un run à l'autre en RUF).

## Revue UX (U)
2026-12-08, `expert-ux`, plage `70c12594..ca5f1e15`. **Aucun navigateur, aucun shell, aucun `git`** dans cette session :
revue **de code seulement**. Rien n'est vérifié au rendu : ni 375 / 768 / 1 024 / 1 440, ni FR/EN en regard des
maquettes, ni capture (aucune produite). Corps de commit (`EC-RUG-02-n` à `09-n`) non lus ; écarts N1 à N3 lus dans
`apps/web/e2e/visual/app-deviations.ts`. Skill `design-system-influx` non invoqué (hors de mes outils). Lu : `Wizard`,
écrans et composants de `components/campaign`, `FeedCard`, `PreviewFrame`, `StickyAside`, `MemberNav`, `Timeline`,
`campaign.json` FR/EN, `modele-ux.md`, `E12` et `E18` §5-6.

### Bilan : 0 bloquant, 2 jalon, 9 avant production (P9 ajouté par fix-1), 4 plus tard

### Jalon (détail)
**J1. Mots longs non coupés : le brief est tronqué sans le dire, les titres élargissent la page (375).**
- Fichiers : `ReadingParts.tsx` l. 71-79 (`BriefText` : `line-clamp-5` fixe `overflow: hidden`, aucun `wrap-anywhere`) ;
  `campaign-classes.ts` l. 109-110 (`RECORD_TITLE_CLASSES`, `h1` de E18 et d'E08.2, titre de l'aperçu) ;
  `CampaignReadBody.tsx` l. 252-258 (présentation de la marque) et l. 346 (nom) ; `feed-card-classes.ts` l. 28-29 et 50
  (titre et lignes de la carte C48) ; `CampaignFormScreen.tsx` l. 532-537 (nom de la campagne dans l'en-tête).
- Scénario : la marque saisit un titre de 40 signes sans espace (mot-dièse) ou un brief contenant une longue adresse ; un
  créateur ouvre E08.2 à 375. Brief : le mot déborde, est rogné par `overflow: hidden`, et « Lire la suite » n'apparaît
  pas car la mesure est verticale (`scrollHeight`). Titre et carte : défilement horizontal (contre E12.1-CA01 et
  l'esprit de E18.1-CA02). Les `Bullets` (l. 31), `Recap` (`CampaignReview` l. 174) et `PropertyList` ont déjà
  `wrap-anywhere` : l'oubli est local à ces six endroits.
- Correctif : `wrap-anywhere` sur ces six jeux de classes ; ajouter un cas à 375, FR et EN, avec un mot de 45 signes dans
  le titre et le brief, qui affirme `scrollWidth <= clientWidth` et le texte entier dans le DOM. Constat déduit du code :
  à confirmer au rendu, mais la cause est certaine.

**J2. L'analyse axe n'attend pas la fin des animations : source probable du rouge intermittent, à confirmer.**
- Fichiers : `e2e/support/axe.ts` l. 59-85 (`axe.run` lancé tout de suite) ; `wizard-classes.ts` l. 113
  (`animate-fade-in`, opacité de 0 à 1 sur `--duration-fast`, `<section key={name}>` remonté à chaque étape) ;
  `tokens.css` l. 509-526.
- Scénario : un passage axe lancé dans la fenêtre de l'animation mesure `color-contrast` à l'opacité intermédiaire et
  signale un faux défaut ; le même mécanisme touche `creator-portfolio.spec.ts:81` (même `Wizard`, C41) et chaque passage
  RUG-AX après un changement d'étape. **Hypothèse non établie** : la cause du rouge connu n'est pas prouvée, je ne l'ai
  pas reproduite.
- Correctif (code de test, `dev-react-node`) : avant `axe.run`, attendre
  `document.getAnimations().every((a) => a.playState === "finished")` (ou jouer les passes axe en `reducedMotion:
  "reduce"`), puis relancer `creator-portfolio.spec.ts` dix fois. Sans cela, « axe 0, vert à deux passes » du critère de
  fin reste au hasard.

### Avant production (une ligne)
- P1 Deux régions nommées « Suivi » sous 1 024 : `MobileActionBar` (`CampaignRecord.tsx` l. 486-489, `ASIDE_LABEL_KEY`) et `#record-follow` (l. 519-530) ; E08.2 a pris soin de les distinguer, pas E18. `landmark-unique` n'est pas dans les tags de `axe.ts` : jamais testé. Renommer la barre.
- P2 Encadré collant de E18 sans `max-h` (`sticky-aside-classes.ts` l. 9) : repli « Clôturer » ouvert, il peut dépasser la hauteur à 1 024 × 640 et masquer « Clôturer ». À mesurer ; sinon `max-h` + `overflow-y-auto`.
- P3 `rejected` sous 1 024 : deux actions vertes visibles (notice, `CampaignRecord.tsx` l. 450-457, et barre, l. 496-503), même cible, contre E18.1-CA05 (« seule action verte ») ; E18.1-CA16 (barre par état) la contredit : à trancher en F1.
- P4 Focus : échec de pause ou de clôture sous 1 024, le focus saute en tête (l. 187-191) alors que le geste est au pied ; focus et annonce (l. 192-196) se doublent. Écran basculé en fiche par 409 : aucun focus rendu (`CampaignFormScreen.tsx` l. 277-311, pas de branche `record`).
- P5 Titres : « Votre carte telle qu'un créateur la lit » est un `<p>` (`CampaignReview.tsx` l. 198) ; le résumé « Terminées » n'est pas un titre (`CampaignListScreen.tsx` l. 289) : absents de la navigation par titres.
- P6 Tri : `aria-label` sur `<option>` (`CampaignFeedScreen.tsx` l. 217-227) peu fiable ; le nom long de « Échéance » peut ne pas être lu. Test lecteur d'écran.
- P7 C66 : le groupe est nommé par la phrase entière de l'aperçu (`PreviewFrame.tsx` l. 36-44), longue à chaque entrée dans le groupe ; un `aria-label` court suffirait.
- P8 `forced-colors` : aucune règle applicative ; segments protégés par contours transparents (voulu, AP1), le reste non vu. À passer en émulation.
- P9 Nom de la campagne dans l'en-tête de E07 (`CampaignFormScreen.tsx`, `[data-campaign-name]`) : un mot sans espace de 45 signes déborde à 375 (document 411 en FR, 416 en EN). `wrap-anywhere` y décale le couple `E07.4:etape-4` de 4,8 px à 1 440 : sorti de fix-1 (fondateur 2026-12-08), rendu inchangé. À reprendre avec les écarts de E07.

### Plus tard (une ligne)
- T1 `record.noApplication` puis `application.validationNotice` (clés gelées, RU-30) se lisent comme une contradiction (« pas encore disponible », puis « Candidater n'ouvre pas… ») : à reprendre au Lot 4.
- T2 La réplique inerte de « Voir mon profil » (`CampaignReadBody.tsx` l. 307-316) garde le dessin d'un bouton : un clic sans effet reste possible malgré la phrase.
- T3 Chargement du fil : `aria-busy` et texte masqué statiques, aucune annonce de fin (`CampaignFeedScreen.tsx` l. 114).
- T4 Colonne F0 Q4 : six arrêts de plus avant le contenu ; lien d'évitement présent (`MemberShell.tsx` l. 448), aucun saut vers le corps de l'étape.

### Par écran (lu dans le code ; tout « rendu » est non vérifié)
- **E07.1-5 (C41)** : chargement, indisponible, hors ligne, échec d'enregistrement (C25 et « Réessayer ») présents ; badge « Public » sur 1, 2, 3, 5 (B §2) ; pas de bascule « Aperçu » (EC-RUG-B-1). Segments `lg:hidden`, un seul `aria-current` ; focus sur le `h2` au changement d'étape, jamais au chargement (`Wizard.tsx` l. 130-135) ; pied en fin de DOM, fixe sous 768. Pied à 375 en EN (« Continue: Calendar and application » sur deux lignes) : rendu.
- **E07.6, E07.7** : manques permanents, notice D86 par état, déclaration RG85 jamais cochée, refus serveur. `Envoyer` refusé : résumé focalisé et annoncé ; déclaration : case focalisée ; après envoi : `h1` focalisé (`CampaignSent.tsx` l. 51-54). Deux liens vers l'aperçu : voulu (B §3). P5.
- **E12.1** : trois groupes, vide, chargement, indisponible, échec de création (`role=alert`), notice D86 ; « Corriger » au nom complet. P5.
- **E18.1** : cinq états, pause d'INFLUX sans bouton, historique sans acteur ni montant. Clôture : bouton actif, case obligatoire (B, contre E18.1-CA15) ; focus rendu au résumé après « Annuler ». P1 à P4.
- **E08.1** : chargement, vide, échec, interdit, trop de demandes, plafond, suite en échec, cartes closes sans lien, aucun filtre. J1, P6, T3.
- **E08.2 et aperçu** : introuvable (réponse unique), échec, chargement, hors ligne, notices RG32 et RG40 sous la tête ; aperçu : bandeau avant le `h1`, rien de cliquable, niveaux de titres cohérents. J1, P7, T1, T2.

Contrastes : aucune valeur en dur dans `components/campaign` (recherche d'hex, `rgb()`, `[Npx]` : zéro) ; le seul texte
tertiaire (`campaign-classes.ts` l. 26) est sur la page (6,24, calcul de B), jamais sur `surface-active`. Rien n'a été
mesuré. Mouvement réduit : bloc `prefers-reduced-motion` de `tokens.css` l. 852, survol en `motion-safe:` ; non vu.
**Aucun montant côté créateur** : recherche de `€`, devise, tranche, budget dans E08.1, E08.2 et l'aperçu : aucun ; seul
« À négocier avec votre commercial » figure (D48). « À l'œil » : non fait.

### Écarts N1 à N3 non corrigés, à soumettre en F1
`app-deviations.ts` consigne **160 groupes `RUG-…-Dn` sur 20 états** (E07.1-5 : 40 ; E07.6 : 24 ; E07.7 : 7 ; E12.1 : 29 ;
E18.1 : 45 ; E08.1 : 10 ; E08.2 : 5), décrits l. 994-1014, chiffrés dès l. 16793. Pas de couple `fiche-close` (réponse unique
de RG24, F0). Aucun corrigé. À ajouter pour F1 : E18.1-CA15 (clôture active), E18 §5 (aperçu en même onglet), P3,
EC-RUG-B-1. Couples `E05b.1:createur` et `E03.7:profil` non touchés.

### Pour `run.md`
`fix-1` : J1, `wrap-anywhere` et cas 375. `fix-2` : J2, attente des animations dans `e2e/support/axe.ts`, puis dix
passes de `creator-portfolio.spec.ts`. Avant F1.

### Recette du fondateur (F1)
2026-12-08, réponse à F1 Q1 : quatre retours, chacun couvert par des lignes `fix` (`à valider`). Q2 à Q5 sans réponse :
F1 reste ouverte, recette refaite après les fix.

**2026-12-10 : recette refaite sur `staging` et validée par le fondateur (« je valide la recette »)** : Q1 à Q5 acceptées (11 écrans
et aperçu, places RU-26, écarts N1 à N3, textes anglais, états sans maquette). F1 close ; la revue R peut s'ouvrir.

| # | Retour du fondateur, mot pour mot | Lignes |
|---|---|---|
| 1 | « Les champs date de l'assistant de campagne doivent avoir un date picker. » | fix-3 |
| 2 | « La marque doit pouvoir supprimer les campagnes en brouillon et les campagnes non validées. » | fix-5, fix-6 |
| 3 | « Quand un champ est mal saisi (par exemple nombre de caractères minimum requis), il doit être marqué en erreur dans la page même, sans attendre l'écran « Vérifier et envoyer ». » | fix-4 |
| 4 | « La marque doit pouvoir téléverser des photos, facultatives, et ces images doivent s'afficher dans l'aperçu comme pour les profils créateur » (maquette `proto-apercu.html`) | fix-7 à fix-12 |
| 5 | 2026-12-09 : « Je veux que l'upload des photos soit après le "Résumé public" de la premiere page de la création de campagne et que ce cham apparaisse tout le temps meme si c'est facultatif » | fix-13 |
| 6 | 2026-12-09 : « je veux egalement que dans la page recapitulatif de chaque campagne […] les photo soient affiché s'il y en a », puis « ajoute la galerie à la vérification aussi » | fix-14 |

**Décisions du fondateur, 2026-12-08, mot pour mot (D99, écrite par fix-5) :**
- « Suppression = retrait journalisé : la campagne disparaît pour la marque et le créateur, la ligne reste en base marquée
  retirée avec auteur et date (CLAUDE.md §5 : changement de statut journalisé). Périmètre : brouillon, refusée, soumise
  (une soumise sort de la file du commercial). Toute campagne qui a été publiée reste non supprimable (elle se clôt). »
- « Photos : jusqu'à 3, facultatives, même stockage (R2) et même contrôle que les visuels des créateurs ; visibles dans
  l'aperçu « Ce que voit un créateur », sur la fiche créateur de la campagne et sur la carte C48 du fil (première
  photo). »
- « Placement : tous ces points sont des fix du jalon RUG, avant la revue ; ils touchent l'API, la base et les contrats
  pour la suppression et les photos (RUG n'y avait pas touché jusque-là : migration SQL relue, RLS, journalisation,
  schémas de réponse, contrats, tests `test:db`, bilingue FR/EN, jamais de montant côté créateur D78, anonymisation
  intacte, twin guard G8 si un composant a un jumeau backoffice, planchers `case-floors.ts`, I-4 `security-reviewed:`
  pour les commits sensibles). »

**Réponses du fondateur aux questions de création de fix-3 à fix-12, 2026-12-08 :**
1. **Contrôle des photos de campagne** : mêmes vérifications techniques que les visuels des créateurs, plus l'examen de
   la campagne par le commercial dans sa file (fix-10), sans file de photos à part : **d'accord**.
2. **Stockage** : **on réutilise le compartiment R2 `portfolio`**. Pas de compartiment `campaign-photo`, aucun jeton
   neuf sur `staging` ni `production`, aucune variable d'environnement neuve. Clé retenue (choix de l'agent, d'après
   `0242` et `platform/storage.ts`) : `campaign/<photo>.webp`, générée par la base ; ni compte, ni marque, ni campagne dans
   la clé, aucune collision avec `<compte>/<visuel>.webp` (D99 écrira « compartiment `portfolio` réutilisé »).
3. **Choix d'interprétation acceptés** : photos à l'étape 1 dans « Facultatif » ; pas de réordonnancement ; suppression
   depuis « Mes campagnes » seulement ; une campagne retirée disparaît aussi des listes du backoffice.

**Lecture retenue (validée avec les lignes ; sinon, question au fondateur) :**
- (a) Retrait : `withdrawn_at` et son auteur, hors des six états de RG3 ; refusé si `first_published_at` est posé ;
  campagne retirée absente de toute liste et lecture membre et agent (file 7 comprise), gardée en base, au registre et
  à l'export, effacée avec le compte.
- (b) Contrôle des photos : les vérifications des visuels (0242 : octets reconnus, ré-encodage WebP, métadonnées
  retirées, poids, quotas, créneau) et l'**examen humain avec la campagne** en file 7 (RG5) : le commercial les voit avant
  de décider (fix-10) et refuse, par les motifs existants, une photo portant une coordonnée, un code à scanner ou un
  montant (RG45, D78) ; pas de file de photos à part.
- (c) Photos écrites en brouillon et refusée seulement (gel de 0303), ordre de dépôt sans réordonnancement, servies aux
  créateurs depuis l'instantané publié (0308) ; place : étape 1 de E07, juste après le résumé public, toujours
  affichées, titre « (facultatif) » (retour 5, fix-13, amende le pli « Facultatif » de la réponse 3) ; galerie C34 sur la
  fiche E18.1 de la marque et sur « Vérifier et envoyer » quand la campagne en a (retour 6, fix-14).
- (d) Stockage : compartiment R2 `portfolio` réutilisé (réponse 2 ci-dessous) ; aucune création de compartiment ni de
  jeton, aucune action du fondateur avant la recette.
- (e) Invariants 2 et 5 de la fiche levés pour fix-5 à fix-12 ; RUG-T3 étendu aux seuls appels neufs, listés.

**Budget e2e** : fix-3 +3 s, fix-4 +3 s, fix-6 +2 s, fix-10 +2 s, fix-11 +3 s, fix-12 +3 s = **+16 s**
(fix-13 0 s, fix-14 +2 s, hors budget accordé) au-delà des
+20 s du jalon et des ~+5 s de fix-1, accordé par la validation des lignes.

## Revue
