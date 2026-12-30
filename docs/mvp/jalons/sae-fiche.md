# Jalon SAE — Écrans créateur et marque des API sociales : connexion YouTube, consentements, provenance (`SA-2`)
> Source : `docs/mvp/jalons/lot6.1-social-apis-plan.md` (ligne SAE) · `docs/social-apis/08-lots-jalons-commits.md` l. 94–104 · 2026-12-30 · Branche : `main`, base locale (`EC-SAE-0`) · Statut : à valider · Annexe : `sae/annexe.md`

## Objectif et périmètre
Clore le jalon macro `SA-2` côté écrans (`apps/web`, charte KEO Emerald), sur les routes livrées par SAB à SAD :
- modèle écrit (`sae/modele.md`, `sae/textes.md`, ligne d'arbitrage `expert-ux`) : emplacements, états, textes FR/EN, provenance ;
- « Mes réseaux » et page réseau de l'étape 3 : connecter YouTube, scopes, états, actualiser, déconnecter (confirmé), mentions YouTube et Google (`06` §5.3) ;
- panneau des quatre consentements démographiques par ligne (`RG-CONF04` à `RG-CONF09`, `RG-CONF24`, `CL-C1`, `CL-C2`) ;
- provenance et date (`RG-CONF02`) sur l'aperçu créateur et sur le profil ouvert côté marque ;
- doublure sociale dans les parcours Playwright, tests d'état et d'accessibilité FR/EN, parcours connexion → privé → partage → retrait vérifiés côté marque ; **remise `SA-2`**.

**Ne change pas :** aucune migration, aucune route d'API nouvelle, aucune variable d'environnement, aucune dépendance ; `PhotoCard.tsx` intacte (`D101`) ; carrousel `D110` et pages `D100`/`D107` gardés ; backoffice (`SAI`) et scores (`SAF`–`SAH`) hors jalon ; clés gelées (`frozen-keys.test.ts`) inchangées ; `D48`, `D78`, `D11` intacts.

## Invariants
1. **Couche A (`D114`, `D16`, `D45`, `RG48`)** : l'écran marque n'affiche que ce que sert l'API ; ni handle, ni URL, ni chiffre exact, ni champ nouveau.
2. **Refus indistinguable (`RG-CONF11`)** : côté marque, une dimension non partagée se rend exactement comme une donnée absente ; aucun « privé », aucun indice.
3. **Provenance (`RG-CONF02`)** : `official_api`, `official_api_stale`, `agent_observed`, `declared`, chacune avec libellé, icône et date ; jamais la couleur seule.
4. **Consentements séparés (`RG-CONF07`)** : un interrupteur n'appelle que `PATCH …/sharing-consents` ; il ne touche ni OAuth ni le consentement marketing (`D63`) ; la déconnexion est un geste distinct, confirmé.
5. **Seul l'interrupteur actionné (`SADT-3`)** : le corps du `PATCH` porte la seule dimension changée et une `labelVersion` de la liste fermée (`SADS-5`).
6. **Opt-in visible (`RG-CONF05`, `CL-C2`, `D116`)** : après connexion, la démographie API est montrée privée ; aucune activation automatique ; bandeau d'information.
7. **Textes (`RG-CONF24`, `RG-CONF09`, `RG-CONF10`)** : « de votre audience », état écrit, disponibilité réelle (interrupteur désactivé, raison neutre), avis `F6` sur la ligne principale, « sans impact sur vos scores ».
8. **Google et YouTube (`06` §5.3, `D127`)** : scopes lus avant la connexion ; liens Conditions YouTube, Règles de confidentialité Google, page des autorisations Google ; marque YouTube non altérée.
9. **Front sans logique métier** : règles dans des modules `*-view.ts` purs et testés ; appels par `callRelay` avec les schémas de `@influx/contracts` ; aucune clé Supabase.
10. **Charte et accès** : tokens seuls, WCAG AA, clavier, FR/EN à parité ; `axe` sans violation sur chaque nouvel état.
11. **Parcours** : doublure sur la boucle locale, aucun processus worker (un tour de synchro appelé par le test) ; budget e2e ≤ 20 s pour le jalon.

## Lectures
Le détail par ligne est dans le champ **Tranches** de chaque prompt (`J brief sae <n>`).
- **01 (dette)** : `packages/contracts/src/social.ts:286-341` ; `apps/api/tests/social-sharing-consents.test.ts`.
- **02 (arbitrage)** : `04` l. 48–104 ; `06` l. 24–31, 106–122 ; `01` l. 58–67 ; `D100`, `D101`, `D107`, `D110`, `D116` ; `archives/jalons/sad/modele.md` ; écrans cités.
- **03 (textes)** : `sae/textes.md` ; `apps/web/src/locales/{fr,en}/{verification,creator-profile,creator-search}.json`.
- **04 (connexion)** : `sae/modele.md` ; `packages/contracts/src/social.ts:100-270` ; `VerificationHubScreen.tsx`, `CreatorNetworksFields.tsx` ; `server/social-oauth-callback.ts:28-52,174-195`.
- **05 (consentements)** : `sae/modele.md` ; `04` l. 60–83 ; `CreatorAudienceFields.tsx`, `VerificationHubScreen.tsx` ; contrats l. 272–341.
- **06 (aperçu)** : `creator-preview-{view,body}.ts`, `CreatorPreviewTabs.tsx`.
- **07 (marque)** : `creator-search/{ProfileBody.tsx,creator-search-view.ts,AnonymousProfileScreen.tsx}`.
- **08 à 10 (parcours)** : `playwright.config.ts`, `e2e/start-api.ts`, `test-kit/src/social-api-double.ts`, `domains/social/sync-worker.ts`, `db-tests/social-oauth-and-sync.test.ts:880-940`.

## Commits
| # | Titre imposé (Conventional Commits) | Contenu en une phrase |
|---|---|---|
| 01 | `fix(contracts): accept only known sharing consent label versions` | `labelVersion` en liste fermée (`sae-2026-12`) côté serveur, constante exportée pour l'écran (`SADS-5`). |
| 02 | — *(arbitrage `expert-ux`)* | `sae/modele.md` (emplacements, états, provenance, aperçu « après ») et `sae/textes.md` (clés FR/EN exactes). |
| 03 | `feat(web): add FR/EN i18n keys for social OAuth, sync states and consents` | Clés de `sae/textes.md` dans les locales, parité FR/EN, aucune clé gelée réécrite. |
| 04 | `feat(web): add YouTube OAuth connect, status and disconnect UI in Mes réseaux` | Bloc de connexion (hub et page réseau de l'étape 3) : scopes, états, actualiser, déconnexion confirmée, retour `oauth_status`. |
| 05 | `feat(web): add granular demographic sharing consent panel per network` | Panneau des quatre interrupteurs par ligne, envoi du seul interrupteur actionné, `CL-C1`, `CL-C2`, `RG-CONF09`. |
| 06 | `feat(web): update creator preview (avant/après) with API provenance and consents` | Provenance libellée et datée, dimensions non servies absentes, forme « après » de `sae/modele.md`. |
| 07 | `feat(web): surface API provenance and fresh dates on brand anonymous profile` | Profil ouvert marque : provenance et fraîcheur par ligne, refus indistinguable, `PhotoCard.tsx` intacte. |
| 08 | `test(e2e): run the social API double and one sync turn in browser journeys` | Doublure lancée par Playwright, API en `live` vers elle, aide `e2e/support/social.ts` (graine, tour de synchro). |
| 09 | `test(web): add unit and accessibility tests for social connect and consents` | Matrice d'états des vues, `axe` FR/EN des nouveaux états sur la doublure (≤ 8 s). |
| 10 | `test(e2e): add Playwright journeys for YouTube OAuth and demographic consent` | Connexion → synchro → privé côté marque → partage pays → retrait immédiat → déconnexion (≤ 10 s). |
