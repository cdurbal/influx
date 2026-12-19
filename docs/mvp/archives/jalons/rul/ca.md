# RUL-05 — `CA` nommés et non prouvés (relevé du 2026-12-19)
> Source : `22-refonte-ux-ui/ecrans/*.md` §6 (621 `CA`), titres des tests de `apps/*/e2e`, `apps/*/tests`,
> `CASES_OF_COUPLE` (`e2e/visual/app.spec.ts`). Règle de RUJ : un `CA` n'est nommé que si le test qui le cite le prouve entier.

**Bilan : 621 `CA` · 394 nommés dans un titre de test (390 avant, +4 par 05 : E02.1-CA07, CA22, CA29, E10.2-CA03) · 10 partiels · 217 sans preuve nommée.** Aucune assertion, attente ni donnée changée (`git diff --stat` : titres seuls).

Raison de chaque `CA` non nommé (code par `CA`) :
- `E` (169) : un parcours e2e existant est lié en §7, mais aucune trace du `CA` dans son titre ni son corps ; l'assertion n'a pas été établie à la lecture (preuve possible, non démontrée).
- `U` (17) : test unitaire lié, `CA` non cité. `A` (1) : seul l'axe du parcours est lié.
- `V` (19) : mesure ou couple visuel prévu en §7 (spec « nouveau »), non écrit ou non relié au `CA`.
- `N` (11) : aucun test lié en §7 (critère documentaire, garde ou clés) ; `E02.1-CA28`, `CA30` et semblables.
- `P` (10) : trace en commentaire d'un test, preuve entière non établie (E02b.1-CA01, E03.1-CA06/07, E07.1-CA08, E10.1-CA06/10, E10.2-CA01/02, E20.7-CA06, E21.4-CA02).

D45, D46, D48, D78 : les `CA` correspondants non nommés (E02.1-CA18, E02b.1-CA03/CA20, E03.5-CA04, E03.1-CA11, E04.1-CA22, E05.1-CA22, E09.2-CA05, E10.3-CA03, E15.1-CA11) ont chacun une preuve de garde globale (T16, mots interdits `creator-search-view.test.ts`) et des assertions de DOM dans les parcours nommés `E02.1-CA07`, `E02b.1-T08`, `E15.1-T01 à T04`, mais aucune assertion d'écran par `CA` : réserve du critère 5, non arrêt.

| Écran | `CA` | Nommés | Non nommés par raison (numéros de `CA`) |
|---|---|---|---|
| E01.0 | 8 | 8 |  |
| E01.1 | 14 | 13 | V:11 |
| E01.2 | 14 | 14 |  |
| E02.1 | 30 | 3 | A:17 E:02,04,05,06,08,09,10,11,12,13,14,15,16,18,19,20,23,24,25,26,27 N:28,30 V:01,03,21 |
| E02b.1 | 25 | 0 | E:02,03,04,05,06,07,08,11,12,13,18,19,20,21,22,23,24 N:25 U:09,10,14,15,16,17 P:01 |
| E03.1 | 12 | 1 | E:04,05,08,09,10,11,12 V:01,03 P:06,07 |
| E03.2 | 3 | 1 | E:01,02 |
| E03.3 | 8 | 0 | E:01,02,03,05,06,08 U:04,07 |
| E03.4 | 3 | 0 | U:01,02,03 |
| E03.5 | 5 | 0 | E:01,02,03,04,05 |
| E03.6 | 6 | 0 | E:03,05,06 V:01,02,04 |
| E03.7 | 6 | 0 | E:04 U:05,06 V:01,02,03 |
| E03.8 | 3 | 0 | E:01,02,03 |
| E04.1 | 22 | 17 | E:03,04,12,18 N:22 |
| E05.1 | 23 | 18 | E:19,20 N:22 U:15,21 |
| E05.2 | 5 | 3 | E:03,04 |
| E05.3 | 4 | 3 | E:04 |
| E05.4 | 4 | 3 | E:02 |
| E05.5 | 5 | 4 | E:03 |
| E05.6 | 3 | 2 | E:03 |
| E05.7 | 4 | 2 | E:03 U:02 |
| E05.8 | 3 | 2 | E:02 |
| E05.9 | 3 | 0 | E:01,02,03 |
| E05b.1 | 16 | 16 |  |
| E05b.2 | 5 | 5 |  |
| E06.1 | 17 | 17 |  |
| E06.2 | 9 | 9 |  |
| E07.1 | 16 | 6 | E:02,07,09,10,11,12,13,16 V:01 P:08 |
| E07.2 | 5 | 4 | E:04 |
| E07.3 | 3 | 3 |  |
| E07.4 | 5 | 5 |  |
| E07.5 | 4 | 4 |  |
| E07.6 | 12 | 8 | E:01,04,10,12 |
| E07.7 | 3 | 3 |  |
| E08.1 | 9 | 8 | E:04 |
| E08.2 | 10 | 9 | E:03 |
| E09.1 | 7 | 0 | E:01,02,03,04,05,06,07 |
| E09.2 | 9 | 0 | E:01,02,03,04,05,06,07,08,09 |
| E09.3 | 9 | 1 | E:01,02,04,05,06,07,08 N:09 |
| E10.1 | 11 | 1 | E:02,04,05,07,08,09,11 V:01 P:06,10 |
| E10.2 | 4 | 1 | E:04 P:01,02 |
| E10.3 | 3 | 0 | E:01,02,03 |
| E10.4 | 5 | 0 | E:01,02,03,04,05 |
| E10.5 | 2 | 0 | E:01,02 |
| E10.6 | 4 | 0 | E:01,02,03,04 |
| E10.7 | 3 | 0 | E:01,02,03 |
| E11.1 | 5 | 5 |  |
| E11.2 | 6 | 4 | U:05 V:03 |
| E11.3 | 2 | 2 |  |
| E11.4 | 10 | 10 |  |
| E11.5 | 10 | 10 |  |
| E11.6 | 4 | 4 |  |
| E11.7 | 3 | 3 |  |
| E12.1 | 12 | 10 | E:02,08 |
| E13.1 | 14 | 14 |  |
| E14.1 | 7 | 7 |  |
| E14.2 | 6 | 6 |  |
| E14.3 | 7 | 7 |  |
| E14.4 | 5 | 5 |  |
| E15.1 | 11 | 0 | E:02,03,04,06,08,09,10,11 V:01,05,07 |
| E16.1 | 13 | 9 | E:04,10,12 N:13 |
| E16.2 | 10 | 7 | E:02,09 N:10 |
| E17.1 | 15 | 15 |  |
| E18.1 | 16 | 8 | E:02,04,07,08,09,12,13 V:16 |
| E19.1 | 9 | 6 | N:07,08,09 |
| E20.1 | 3 | 3 |  |
| E20.2 | 7 | 7 |  |
| E20.3 | 9 | 8 | E:08 |
| E20.4 | 4 | 4 |  |
| E20.5 | 6 | 6 |  |
| E20.6 | 6 | 6 |  |
| E20.7 | 6 | 5 |  P:06 |
| E21.1 | 6 | 5 | E:06 |
| E21.2 | 2 | 2 |  |
| E21.3 | 7 | 7 |  |
| E21.4 | 5 | 4 |  P:02 |
| E21.5 | 4 | 4 |  |
| E21.6 | 3 | 3 |  |
| E21.7 | 4 | 4 |  |
