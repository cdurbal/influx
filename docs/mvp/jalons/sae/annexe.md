# Jalon SAE — annexe

## Tests
| ID | Niveau | Fichier | Ce qu'il prouve | Plancher |
|---|---|---|---|---|
| `SAE-T1` | Unitaire | `packages/contracts/tests/social.test.ts`, `apps/api/tests/social-sharing-consents.test.ts` | `labelVersion` hors liste refusée (400) ; `sae-2026-12` acceptée ; constante exportée. | +2 / +1 (12 → ≥ 13) |
| `SAE-T2` | Unitaire | `apps/web/tests/frozen-keys.test.ts` + parité des locales | Clés gelées inchangées ; chaque clé de `sae/textes.md` en FR et en EN. | 16 inchangé ; parité verte |
| `SAE-T3` | Unitaire | `apps/web/tests/social-connection-view.test.ts` *(nouveau)* | États `connected`, `partial_scopes`, `reauth_required`, `disconnected`, fournisseur désactivé ; actualisation permise ou datée ; libellé de chaque `oauth_status`. | ≥ 10 |
| `SAE-T4` | Unitaire | `apps/web/tests/audience-sharing-view.test.ts` *(nouveau)* | Quatre interrupteurs, corps du seul interrupteur actionné (`SADT-3`), `CL-C1` (activé, en attente), `CL-C2` (bandeau), indisponible désactivé, avis `F6` sur la ligne principale seule. | ≥ 10 |
| `SAE-T5` | Unitaire | `apps/web/tests/creator-preview-view.test.ts` | Quatre provenances libellées et datées ; dimension non servie absente « avant » et « après ». | +4 (32 → ≥ 36) |
| `SAE-T6` | Unitaire | `apps/web/tests/creator-search-view.test.ts`, `shortlist-detail.test.ts` | Provenance par ligne côté marque ; dimension absente rendue comme non renseignée (`RG-CONF11`) ; aucun handle, URL ni chiffre exact. | +4 (39 → ≥ 43) / 17 inchangé |
| `SAE-T7` | Unitaire | les fichiers de `SAE-T3` à `SAE-T6` | Matrice d'états de la ligne 09 : chargement, erreur, hors ligne, refus, session perdue. | +6 au total |
| `SAE-E1` | E2E | `apps/web/e2e/social-double.spec.ts` *(nouveau)* | Doublure jointe, `oauth/start` vers elle, un tour de synchro écrit un relevé. | 1 cas, ≤ 2 s |
| `SAE-E2` | E2E | `apps/web/e2e/social-screens.spec.ts` *(nouveau)* | `axe` sans violation FR/EN : bloc de connexion (trois états), panneau (partagé, privé, en attente, indisponible), clavier, ordre des titres. | ≥ 3 cas, ≤ 13 s (relevé de 8 s, accord fondateur 2026-12-31) |
| `SAE-E3` | E2E | `apps/web/e2e/social-consent-journey.spec.ts` *(nouveau)* | `CA-CONF01` à `CA-CONF03` dans le navigateur, côté marque ; `SADT-3` (corps observé) ; déconnexion → provenance `declared`. | ≥ 2 cas, ≤ 10 s |

- **Budget E2E :** ≤ 20 s pour le jalon (`SAE-E1` 2 s, `SAE-E2` 13 s, relevé par accord fondateur, `SAE-E3` 10 s), mesuré par `sum-e2e-durations.ts` en clôture.
- **Planchers :** `apps/web/tests/case-floors.ts`, `apps/web/e2e/case-floors.ts`, `apps/api/tests/case-floors.ts` relevés par la ligne qui ajoute les cas ; aucun plancher baissé.
- **Base :** aucune migration ; `test:db` ciblé seulement si la ligne 01 touche un test base qui passe par la route (`social-consents-and-privacy`).

## Critère de fin
- [ ] `sae/modele.md` et `sae/textes.md` committés (ligne 02) ; neuf commits aux titres exacts — preuve : SHA.
- [ ] `pnpm check:fast` vert à chaque commit de code ; spec de l'écran verte à chaque commit d'écran ; `pnpm check` puis `pnpm test:e2e` en clôture — preuve : verdict `J run`.
- [ ] `SAE-E3` vert : partage puis retrait visibles côté marque à la requête suivante — preuve : noms de cas, run CI `main`.
- [ ] Budget e2e ≤ 20 s — preuve : sortie de `sum-e2e-durations.ts`.
- [ ] `SADS-5` et `SADT-3` soldés (lignes 01, 05, `SAE-E3`) ; `SADT-2` soldé (l'écran de partage existe) — preuve : lignes retirées ou mises à jour en `21` §8.
- [ ] Nouveaux libellés de provenance, de consentement et Google/YouTube listés pour le juriste (`D34`, `sae/textes.md` § Porte juriste) — preuve : ligne de `21` §8.
- [ ] Revue groupée sans « bloquant » ni « jalon » ouvert ; remise `SA-2` écrite (`docs/ai/livraison-sa-2.md`).

## Écarts, décisions ouvertes, risques
- **`EC-SAE-0` (branche, base)** : le plan dit « `gemini-social-apis`, Option A » ; comme `EC-SAD-0`, SAE va sur `main`, base locale permise. Le fondateur confirme en validant cette fiche.
- **`EC-SAE-1` (commits)** : `08` en prévoit 7 ; ajout d'un commit de dette en tête (`SADS-5`, renvoyé à SAE par la revue SAD), d'une ligne d'arbitrage (`expert-ux`) et d'une ligne d'infrastructure (08, doublure dans Playwright) pour tenir chaque ligne sous 60 tours.
- **`EC-SAE-2` (`PhotoCard`)** : `08` cite `PhotoCard.tsx` en `SAE-05` ; `D101` (carte résumée) et le plan (`SAH` : « pas `PhotoCard` ») l'excluent. La carte reçoit les libellés `official_api` et `official_api_stale` par ses clés seules (`creator-search-view.ts` l. 1258–1266), sans toucher au composant.
- **`EC-SAE-3` (tests)** : `08` prévoit `axe-core` en Vitest ; le dépôt teste les vues pures en Vitest et `axe` en Playwright (`e2e/support/axe.ts`). Retenu : cas de vue à chaque commit d'écran, `axe` en ligne 09.
- **`EC-SAE-4` (aperçu « après »)** : aucune porte ne rend au créateur la part officielle (note de SAD-05). La ligne 02 fixe une forme honnête sans route ni migration ; si aucune n'existe, arrêt fondateur.
- **`EC-SAE-5` (backoffice)** : le backoffice n'a pas de libellé `official_api` (`humanCode`) ; renvoyé à `SAI`.
- **`EC-SAE-6` (scores)** : « sans impact sur vos scores » (`RG-CONF10`) s'affiche avant tout score (`SAH`) ; texte seul.
- **Risques** : un libellé de provenance réécrit casserait une clé gelée (`RUH`) : ajout seul ; `playwright.config.ts` partagé par tous les parcours (ligne 08 : une doublure de plus, aucun parcours existant modifié) ; mode *Testing* Google en `staging` (jeton révoqué au bout de 7 jours) ; capture vidéo de vérification OAuth (`D127`) possible après SAE, action du fondateur.

## Revue
Revue `expert-ux` (2026-12-31, plage 04 à 07, lecture du code sans rendu : pas de shell) :
| Id | Gravité | Constat | Sort |
|---|---|---|---|
| `SAEU-1` | jalon | `AudienceSharingConsentPanel.tsx` l. 116 : l'annonce de l'interrupteur compose `label : état` en dur (espace française en EN, texte hors locale) | `fix-1` (clé `audience.sharing.announce`) |
| `SAEU-2` | avant production | `SAE-E2` ne couvre ni axe ni ordre des titres sur la page réseau de l'étape 3 (`SocialConnectionZone`, titre `h4`) : hub et étape 4 seulement | Un cas ou une extension par `testeur` en revue |
| `SAEU-3` | avant production | Aucun rendu à 360 px ni capture vérifiés (bloc déconnecté : intro, 2 puces, mention, 3 liens avant le bouton ; cibles des liens en ligne) | `dev-react-node` : captures 360 px, hub et étape 3 |
| `SAEU-4` | plus tard | Squelette du panneau libellé par `networks.loading` (« Chargement de vos réseaux… ») au lieu d'une clé du panneau | Clé `audience.sharing.loading` au prochain passage |
| `SAEU-5` | plus tard | `channelOf` retombe sur `externalAccountId` (identifiant technique) quand ni nom ni pseudo ; `modele.md` §2 s'arrête au pseudo | Phrase sans chaîne (`detail.first` sans `{channel}`) à écrire en `SAF` |
| `SAEU-6` | plus tard | L'avis de retour OAuth naît déjà rempli (`role="status"`) : certains lecteurs d'écran ne l'annoncent pas | Déplacer le focus sur l'avis au retour, à arbitrer |
