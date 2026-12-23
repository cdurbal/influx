# Exécution du jalon L4C
| # | Fichier | Type | Modèle | Effort | Agent | État | Note |
|---|---|---|---|---|---|---|---|
| A | A.md | arbitrage | opus | xhigh | architecte | fait | File 8 par portes 0421, RG35 en base ; dossier sans tarif (D78) ; introduction.reviewed seule ligne ; 4e éclat e2e |
| 01 | 01.md | commit | opus | xhigh | expert-database | fait | file 8 lue sous masque RG35 (liste, compteurs, mesures, contexte, candidats), aucun montant ni taux ; portes definer intro_owner, EXECUTE agent/admin aal2 seuls |
| 02 | 02.md | commit | opus | high | dev-react-node | fait | queue 8 list/open/release/force-release via 0409/0421 doors only; conditional claim, 2nd agent read-only then 409 named; RG35 404; raw texts; T15 bounds |
| 03 | 03.md | commit | opus | xhigh | dev-react-node | fait | reveal only with confirmReveal + fresh R of the session (409/403, nothing written); holder only; reasons of the origin list, never to a party; RG35 404 first |
| 04 | 04.md | commit | sonnet | high | dev-react-node | fait | File 8 au rail, liste écran 16, hors délai en tête, mesures RG107 servies par l'API ; aucun montant, aucun nom réel |
| 05 | 05.md | commit | sonnet | high | dev-react-node | fait | Five RG32 sections, texts raw, alerts by type/position only, no amount or contact; opening claims and writes introduction.reviewed |
| 06 | 06.md | commit | opus | high | dev-react-node | fait | A reveal needs v, then the irreversible dialog, then fresh R if asked; refusal needs a reason of the origin (comment for other); next entry opens on click only |
| U | U.md | ux | sonnet | high | expert-ux | fait | L4CU-1 à 6 : fix-1 (1), fix-2 (2, RG85), fix-3 (3, 4, 6) ; L4CU-5 plus tard ; fondateur, 2026-12-23 : « je reprends avec tous les fix » |
| fix-1 | fix-1.md | fix | sonnet | medium | dev-react-node | fait | 20 active refusal codes each have a distinct FR label; floor 17->18 |
| fix-2 | fix-2.md | fix | sonnet | high | product-owner + dev-react-node | fait | creator_unavailable/account_unavailable speak for INFLUXX in 4 files; RG83, CA23 amended; case + floor 5 |
| fix-3 | fix-3.md | fix | sonnet | high | dev-react-node | fait | Alertes en tête, mesures sous le tableau (prop below), partie repliée par origine en CSS max-xl, lead sans montant |
| 07 | 07.md | commit | sonnet | high | testeur | fait | E1 spec: 2 agents, 1 entry, refusal read by brand, creator nothing (unrun, no Chromium); decide mode rolled back, local green |
| R | revue.md | revue | — | — | testeur + expert-cybersecurite | fait | 16 findings, 0 blocking: jalon L4CT-1..3 (fix-4..6), L4CS-1 veto production (fix-7, 0424); 4 before production, 8 later in 21 §8; I-4: 1 SHA |
| fix-4 | fix-4.md | fix | sonnet | high | testeur | fait | list of queue 8 bounded to the 429: 120 per account (journaled action list), 60 per address on GET and search |
| fix-5 | fix-5.md | fix | sonnet | medium | testeur | fait | caseAlertsOf edge by edge: 90 d exact vs +1 s, sides, status, fixed order; 3 mutations red |
| fix-6 | fix-6.md | fix | sonnet | high | testeur | fait | TM3.2: claim = minutes read in table (7), bords now()+1s/now()/now()-1s, claim_expired une fois |
| fix-7 | fix-7.md | fix | opus | xhigh | expert-database | fait | 0424: reassign_introduction and its candidates for the owner_agent_id or an admin alone (42501 -> 404), after entry_closed, before any reason check |
| C | cloture.md | cloture | sonnet | medium | — | à valider | docs de clôture, attestation I-4 et push faits; ouvertes: --decide sur staging, captures (délai, tableau de bord); pas d'archivage |

## Mesures de clôture (C, 2026-12-23, VPS de développement)
- `pnpm check` : format:check rouge sur `CLAUDE.local.md` seul (fichier local non versionné) ; typecheck, lint, build,
  `test:artifacts` verts ; `pnpm test` : api 4499 verts, 2 rouges dans `t1-anonymisation` (marqueur aléatoire
  « creator 0 exact posts », vert seul : 45/45, donc collision de données sous charge) et 8 fichiers `t8-*`/`t14-*`
  sans Supabase Auth locale (environnement). **Rejoué sur la base locale réparée (2026-12-23) : `t8-*`, `t14-*`,
  `t1-anonymisation`, 34 fichiers, 803/803 verts ; ces rouges sont remplacés.**
- e2e : `playwright test -c playwright.local.config.ts` (apps/web) : **385/385 en 12,4 min**, planchers de cas atteints, sur HEAD
  `91a2571a` plus `run.md` modifié, avec Google Chrome 159 du poste et non le Chromium 156 de la CI (CDN refusé ici). CI : `58aee6a1`
  run `51381651927` vert, « Migrate staging » success ; CI du push de clôture `00d38596` : run `51394818704` vert (documentation seule, contrôles légers).
- Script `--decide` sur `staging` : case ouverte (aucun accès direct à `staging`), non cochée.
- fix-7 relu par `expert-cybersecurite` : veto L4CS-1 levé ; attestation I-4 `covers f8ea665f… 5bbc6b8c…` commitée en clôture.
  `conso.md` écrit, `lot4-plan.md` et `21` §8 à jour.
- **Cases ouvertes** : script `--decide` sur `staging`, captures (délai, tableau de bord),
  L4CS-6 (`0420`) avant production. Archivage vers `archives/jalons/` : voir l'état de la ligne C.
