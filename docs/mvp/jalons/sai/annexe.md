# Jalon SAI — annexe

## Tests
| ID | Niveau | Fichier *(nouveau sauf mention)* | Ce qu'il prouve | Plancher |
|---|---|---|---|---|
| `SAI-T1` | Base | `apps/api/db-tests/social-backoffice-doors.test.ts` | Portes de `0466` : lecture nominative journalisée (journal en échec = rien), resynchro agent (auteur, borne, quota), classement unique à motif fermé, refus hors `aal2`, refus `influx_creator`/`influx_advertiser` (T2, T14). | ≥ 10 |
| `SAI-T2` | Base | `apps/api/db-tests/tm3-backoffice-catalogue.test.ts` *(étendu)* | `AL66`–`AL72` au catalogue : nature, seuil objet, destinataires du modèle. | +7 |
| `SAI-T3` | Unitaire | `apps/api/tests/social-alerts.test.ts` | Conditions pures de `AL66`, `AL67`, `AL72` (seuils en donnée, bornes 80 %, 15 %/5 jobs, 25 j), dédoublonnage, levée et retombée. | ≥ 9 |
| `SAI-T4` | Base | `apps/api/db-tests/backoffice-social.test.ts` | Routes `/v1/bo/social/*` : `aal2`, `agent`/`admin`, santé `admin` seul (refus journalisé), journal de chaque lecture et action, aucune colonne chiffrée ni handle en trop, levée et clôture de `AL66`–`AL72` de bout en bout. | ≥ 14 |
| `SAI-T5` | Unitaire | `apps/backoffice/tests/account-social-view.test.ts` | Bloc social : états OAuth, synchro jamais faite, écarts, scores `null` jamais 0, anomalies ouvertes et classées, actions selon le rôle. | ≥ 10 |
| `SAI-T6` | Unitaire | `apps/backoffice/tests/health-social-view.test.ts` + `alert-words` | Panneau quotas : par fournisseur, `warning`/`saturated`, section en échec seule ; libellé écrit pour chaque code `AL66`–`AL72`. | ≥ 7 |
| `SAI-T7` | Unitaire | `apps/backoffice/tests/identified-search-view.test.ts` *(étendu)* | Scores exacts et provenance par résultat ; absence écrite, jamais 0. | +4 |

- **Budget E2E :** **0 s** (aucun parcours Playwright ; E2E backoffice en `SAJ-05`).
- **Planchers :** `apps/api/db-tests/case-floors.ts`, `apps/api/tests/case-floors.ts`, `apps/backoffice/tests/case-floors.ts` relevés par la ligne qui ajoute les cas ; aucun plancher baissé.
- **Base :** lignes 03 et 09 : **toute la suite base** (migration, `GRANT`) ; 04, 05, 08 : `test:db` du domaine ; nouveaux fichiers placés dans `apps/api/db-tests/shards.ts`, éclats ≤ 8 min (`L3E-DB`).

## Critère de fin
- [ ] `sai/modele.md`, `sai/ecrans.md` commités (01, 02) ; sept commits aux titres exacts — preuve : SHA.
- [ ] `pnpm check:fast` vert à chaque commit de code ; `test:db` selon l'annexe ; `pnpm check` puis `pnpm test:e2e` en clôture — preuve : verdicts `J run`.
- [ ] `SAI-T1` à `SAI-T7` à leur plancher — preuve : noms de cas, `check-case-floors`.
- [ ] Un agent classe une anomalie `T6` et déclenche une resynchro, toutes deux journalisées — preuve : `SAI-T1`, `SAI-T4`.
- [ ] Un admin voit quotas et erreurs YouTube sur `/sante-technique`, un agent y est refusé — preuve : `SAI-T4`, `SAI-T6`.
- [ ] `AL66`–`AL72` évaluées, levées et closes — preuve : `SAI-T2` à `SAI-T4`.
- [ ] `SA1-JOURNAL` et `SAGS-5` soldés (ou dérogation écrite en `21` §8) ; `EC-SAE-5` (libellé `official_api` au backoffice) soldé — preuve : SHA, ligne `21` §8.
- [ ] Revue soldée (0 bloquant, 0 jalon ouvert) ; `15` §F et `17b` §3.6, §3.15 amendés.

## Écarts, décisions ouvertes, risques
- **`EC-SAI-0`** : le plan prévoyait 6 commits sur `gemini-social-apis` (Option A). SAI suit SAH : `main`, base locale ; 9 lignes de commit (2 arbitrages ; `SAI-02` scindé en 04 worker et 05 routes, taille D77).
- **Familles d'alerte** : `02` §4.5 mêle états par fournisseur (`AL66`, `AL67`, `AL72`, astreinte) et événements par compte (`AL68`–`AL71`, commercial) ; `15` RG64 interdit de les confondre. Tranché en 01 ; `AL68`, `AL69`, `AL70`, `AL71` ont déjà leur fait source dans le registre (`SAB`, `SAC`, `SAG`) : l'ouverture se branche dessus, sans double écriture.
- **Motifs `AL69` contre statuts `T6`** : `02` §4.5 nomme `traitée`, `faux_positif`, `sans_suite` ; `0460` n'a que `reviewed_benign` et `reviewed_actioned` ; `SAFS-2` (fondateur) : la déduction n'entre qu'après `reviewed_actioned`. Correspondance en 01 ; si elle demande un troisième statut ou amende `SAFS-2` : ligne `fondateur`.
- **`SA1-JOURNAL`** : `agent` et `admin` gardent des `SELECT` directs sur `social.*` (`0413`, `0414`, `0460`) ; 01 dit s'ils se retirent (les écrans passant par les portes) ou s'ils restent par dérogation écrite.
- **Langue du backoffice (`D36`, ouverte, Lot 5)** : seul `messages/fr.ts` existe ; textes FR, clés prêtes pour l'anglais ; aucune décision prise ici.
- **Porte juriste `D34`** : libellés de scores et de provenance du backoffice ajoutés à la liste `SAE-D34`.
- **Risques** : `expected-rights.ts` (12 k lignes) et `tm3` partagés avec `main` ; durée des éclats base.

## Revue
Constats `expert-ux` (ligne U, 2027-01-01, commits 06 à 08, `e5b3e41c..209a65e5`) : 0 bloquant, 2 jalon (`fix-1`, `fix-2`, validés par le fondateur le 2027-01-01), 3 avant production, 10 plus tard.

| Id | Gravité | Constat | Sort |
|---|---|---|---|
| `SAIU-1` | jalon | L'ancre `#social` ne mène nulle part : la `Section` de `AccountSocialBlock.tsx` (l. 285-299) n'a que `data-record-section="social"`, pas `id="social"` (`Section` transmet `id` par `pass-through.ts`), et le bloc est lu en asynchrone ; `alertLink` (`alert-words.ts` l. 67-79) envoie `AL68`–`AL71` vers `/inscrits/<id>#social`, `alertDecisionLink` aussi pour `AL69` (`contact-detections-view.ts` l. 309). Scénario : « Ouvrir la fiche » depuis une alerte laisse le commercial en haut de la fiche, loin du bloc social, sans focus | `fix-1` : `id="social"` et marge de défilement sous la bande de tête ; hash `#social` et bloc passé de `loading` à `ok`/`error` : `scrollIntoView` puis focus du `h2` (`titleRef`) ; `AL69` vers `#social-signaux` (`id` sur `[data-social-signals]`) ; `health-social-view.test.ts` l. 189-219 ajusté ; cas ajoutés |
| `SAIU-2` | jalon | La phrase d'effet du motif (`AccountSocialSignals.tsx` l. 108-113, `data-review-effect`) n'est ni annoncée ni reliée au bouton. Scénario : au lecteur d'écran, choisir « Traité » ne dit pas que les points de déduction entrent dans la note, et « Confirmer le classement », irréversible, n'en porte rien | `fix-2` : conteneur `role="status"` permanent, vide tant qu'aucun motif n'est choisi, son `id` dans l'`aria-describedby` de « Confirmer le classement » ; cas ajouté |
| `SAIU-3` | avant production | « Traité » se lit comme « j'ai fait ce qu'il fallait » | Renommer « Confirmé » (textes `reasons.*`), porte juriste `D34` |
| `SAIU-4` | avant production | Seuils « 25 jours », « 60 min », « 5 échecs » écrits en dur dans les textes | Invariant 6 : servir la valeur, ou dire « seuil courant » |
| `SAIU-5` | avant production | `scoreWords` de la carte de recherche sans suffixe pour un statut non `computed` ou une fiabilité `low` | Suffixe écrit ; `ecrans.md` §4 amendé aussi |
| `SAIU-6` | plus tard | Vocabulaire : fiche « Pas encore calculable » contre recherche « non calculée » ; « 72 sur 100 » contre « 72/100 » | — |
| `SAIU-7` | plus tard | « Reconnexion attendue » sans acteur | — |
| `SAIU-8` | plus tard | `AL66` à l'accueil sans l'heure de la pause | — |
| `SAIU-9` | plus tard | Un agent voit `AL66`, `AL67`, `AL72` sans indication qu'elles relèvent de l'admin | — |
| `SAIU-10` | plus tard | Pause « Saturé » sans jour quand elle passe minuit | — |
| `SAIU-11` | plus tard | `role="status"` de la resynchro inséré avec son contenu | Le rendre permanent |
| `SAIU-12` | plus tard | Densité de la cellule Déclaré/API | À mesurer en `SAJ-05` à 1280 px |
| `SAIU-13` | plus tard | `ecrans.md` à amender (« Attention : seuil d'alerte atteint ») | — |
| `SAIU-14` | plus tard | `AL71` : affichage sans ligne de connexion | À vérifier en `SAJ-05` |
| `SAIU-15` | plus tard | Dates et nombres en `fr-FR` fixe | Suit `D36` (ouverte) |
