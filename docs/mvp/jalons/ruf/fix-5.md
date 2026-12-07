# RUF-fix-5 — `test(web): no link from a typed address and no amount on the RUF screens, in French and English`
Grille `testeur`. **Révisé le 2026-12-06 (RUF-X)** : vise les écrans après fix-12 (aperçu « Mon profil », étape seule) ;
objectifs RUFS-1 et RUFT-4 inchangés.
**Lire :** annexe § Revue (RUFS-1, RUFT-4), § Extension RUF-X ; fiche, invariants 7 et 8 ; `modele-secu.md` §3 ; corps des
commits fix-11 à fix-13 ; code (`apps/web/src/components/`) : aperçu de fix-12 (`Grep "data-publish-missing"`),
`creator-profile/CreatorCardView.tsx` et `creator-preview-view.ts` (`identity` : `handle`, `profileUrl` de l'onglet
« après »), `brand-profile/brand-recap.ts` (`website`, `contactUrl`) ; specs (`apps/web/e2e/`, repérer par `Grep`, les lignes
ont bougé avec fix-11 à fix-13) : `creator-portfolio.spec.ts` (parcours de publication réécrit en fix-12),
`creator-profile.spec.ts` (étapes, moment 3), `brand-profile.spec.ts` (E10.4 à E10.6, « E10.6-S01 »),
`verification-brand.spec.ts` (ligne du badge).
**Livrer :**
- RUFS-1 : `main a[href^="http"]` à 0 sur l'aperçu (brouillon avec bloc « Publier », FR 375 ; publié, EN 1 440 ; onglets
  « avant » et « après »), sur l'étape seule (moment 3), sur E10.4, E10.5, E10.6 et la ligne du badge, chaque fois avec une
  valeur `https://` semée et affichée (créateur : l'URL Instagram du semis, lue dans l'onglet « après » ; marque :
  `contactUrl` saisi en `https://…`, le site réduit à son domaine) ;
- RUFT-4 : `/[€$£]|\b(tarifs?|prix|montants?|price|fee|amount)\b/i` sur `shown` (EN), sur l'aperçu (deux onglets, bloc
  « Publier ») et sur l'étape seule, en FR et EN ; aucun faux positif sur « engagement rate » ; motifs existants (étapes 1
  et 5 FR) gardés.
- RUFS-5 (S-12, avant production, +0 s) : sur « Mon profil » en brouillon, en attente et publié, semer par `PATCH` le nom
  légal, l'e-mail, le téléphone et `refusedSectors`, puis exiger leur absence du `textContent` de `main` (DOM caché compris,
  `innerText` ne suffit pas) ;
- RUFS-6 (S-12, plus tard, +0 s) : le test de redirection de `/compte/profil/apercu` ouvre aussi `?step=2&next=//x` et attend
  `/compte/profil` sans paramètre.
Changé par rapport à la version validée : E03.6 et la liste d'E03.7 n'existent plus (fix-12) ; leurs balayages passent à
l'aperçu et à l'étape seule ; rien d'autre n'est retiré.
**Ne pas toucher :** code de produit ; aucune assertion retirée ni assouplie.
**Prouver :** `pnpm check:fast` ; `pnpm --filter @influx/web exec playwright test e2e/creator-portfolio.spec.ts
e2e/brand-profile.spec.ts e2e/verification-brand.spec.ts e2e/creator-profile.spec.ts --reporter=line` ; chaque ajout rouge
une fois sur un défaut injecté, non commité : `profileUrl` de l'onglet « après » puis `contactUrl` rendus en `<a href>`
(RUFS-1) ; une valeur EN de l'aperçu portant « price » (RUFT-4). Budget ≤ +1 s (`--workers=1`), dit dans le corps. Tests
seuls : pas d'I-4.
**Arrêt si :** une adresse saisie est déjà rendue en lien, ou un montant paraît (défaut de produit : constat, pas de
correctif ici) ; budget dépassé.
