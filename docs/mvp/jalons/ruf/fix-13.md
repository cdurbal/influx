# RUF-fix-13 — `feat(web): show network icons and verification statuses in the networks list head`
Grille `dev-react-node`. Skill : `design-system-influx`. Extension RUF-X, D97 (6), (8) ; source des icônes : `modele-icones.md`
(`architecte`, 2026-12-06) ; aucune route, lecture d'API, champ, token ni dépendance neufs.
**Lire :** `modele-icones.md` ; D97 (l. 1128, 1132) ; maquette : A1 (l. 488-530), § 4 « Entête d'une ligne C44 » et
accessibilité (l. 1000-1019), § 5 (l. 1039-1040, 1050-1053), § 6 (l. 1065-1093), § 7 points 6 à 8 (l. 1105-1107) ; annexe
§ Revue UX (AP4) ; `02` §21.5 point 6 (l. 2651-2652) ; code (`apps/web/src/`) : `components/member/ui/NetworkAccordion.tsx`,
`network-accordion-classes.ts`, `SegmentedControl.tsx`, `creator-profile/CreatorNetworksFields.tsx` l. 254-435,
`creator-networks-view.ts` l. 406-470, `CreatorAudienceFields.tsx` l. 124-137, `verification/verification-hub-view.ts`
l. 67-92, 312, `ui/icons.ts`, `app/[locale]/(member)/state-board/wizard.board.tsx` ; tests `creator-networks-view.test.ts`,
`member-pass-through.test.ts`, `catalogue-data.ts` ; specs `creator-profile.spec.ts`, `verification-creator.spec.ts`.
**Livrer :**
- `components/member/ui/network-glyphs.ts` et `NetworkIcon.tsx` selon `modele-icones.md` : neuf tracés Simple Icons (CC0)
  recopiés d'une version publiée (paquet téléchargé dans le scratchpad, jamais ajouté au dépôt), jamais de la maquette ;
  en-tête : version, licence, date, mention de courtoisie ; `linkedin`, inconnu, `""`, `__proto__` → `GlobeIcon` ;
  `aria-hidden`, `focusable="false"`, `currentColor`, `size-(--size-icon-md)` ; ni `title`, ni lien, ni
  `dangerouslySetInnerHTML` ;
- entête C44, variante A : icône + nom dans la bascule ; dessous, `ul` liée par `aria-describedby` : un état de ligne (le
  premier qui vaut : `networks.state.wrongLink`, `networks.state.stale`, `summary.incomplete`, `summary.complete`), puis au
  plus deux vérifications (compte, puis audience) : `verif.badge.accountVerified.label`, `audienceVerified.label`,
  `toReconfirm`, `toRefresh` mot pour mot ; demandée : `networks.verif.requested` ; commencée non envoyée, code expiré,
  refusée, badge retiré : `networks.verif.resume` ; rien demandé : rien, jamais « Non vérifié » ; rien sur le second compte
  d'un réseau ; vérifications en lecture ou en échec : état de ligne seul ; forme + mot (maquette § 6) ; pastille de droite
  retirée ; statuts gardés ligne ouverte ; accordéon exclusif de fix-10 gardé ; planche `state-board` suivie ;
- fonction pure `networkHeadStatusesOf(line, hub)` dans `creator-networks-view.ts` ;
- icônes au choix du réseau d'E03.4 (nom accessible inchangé), nulle part ailleurs (hypothèse 5) ;
- clés neuves `creatorProfile:networks.verif.requested`, `networks.verif.resume`, FR et EN mot pour mot de la maquette
  (l. 1039-1040), signalées « juriste (D34) » dans le corps ;
- documentation (décision `architecte` du 2026-12-06) : les deux textes « proposé (non inscrit) » de `modele-icones.md`
  inscrits dans `decisions-detail.md` § D97 et `02` §21.5 point 6 ; `decisions.md` (l. 110, « Ouverts ») et annexe § Extension
  RUF-X (« Ouvert ») : source des icônes soldée ; `modele-icones.md` : « inscrit le <date> ».
**Ne pas toucher :** clés gelées (RUF-T1, dont `verif.badge.*`) ; tokens ; couleurs de marque ; « Mes vérifications »,
récapitulatif, recherche, C46 ; `apps/api`, `packages/*`, `supabase/**` ; `e2e/visual/**`, `e2e/support/visual/**`
(couples E03.3-S05, S06, qui lisent `data-network-summary`, listés, recalés à C).
**Prouver :** `pnpm check:fast` (le hook régénère `INDEX.md`) ; `pnpm --filter @influx/web exec playwright test
e2e/creator-profile.spec.ts e2e/verification-creator.spec.ts --reporter=line` ; `tests/network-icon.test.ts` (neuf glyphes,
replis, `aria-hidden`) ; unitaires de `networkHeadStatusesOf` cas par cas (second compte, rien demandé, lecture en cours,
demandée, à reprendre, badge actif) ; e2e dans les parcours existants : icône et « À compléter » puis « Complet »,
vérification demandée datée, badge actif mot pour mot, `aria-describedby` résolu, aucun « Non vérifié », second compte sans
vérification ; chaque ajout rouge sans le correctif, une fois ; axe 0 sur l'étape 3 à 375 et 1 440. Planchers relevés.
Budget e2e ≤ +2 s mesuré avant et après (`--workers=1`), dit dans le corps.
**Arrêt si :** un glyphe exigerait une dépendance ou un tracé non CC0 ; LinkedIn aurait un glyphe ; une clé gelée changerait ;
un état de vérification de la maquette n'a pas de source dans `HubRow` (constat, rien d'inventé) ; budget dépassé.
