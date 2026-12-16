---
name: jalon-run
description: Orchestre un jalon INFLUXX préparé (D77, environnement Antigravity/Gemini sur branche gemini-*) — chaque ligne de run.md dans un sous-agent neuf au modèle prévu, push sur origin/gemini-* et suivi CI (D76), revue parallèle testeur + expert-cybersecurite, arrêts obligatoires.
---

# `/jalon-run` — orchestrer un jalon (D77 — environnement Gemini)

Applique cette procédure au jalon demandé (`<id> [jusqu-a <n>] [valider <n,…|tout>] [escalade <n>]`).

Tu es l'orchestrateur : tu ne codes pas et ne lis ni spécification ni code. Ton contexte ne garde que `run.md`, la ligne `ETAT` de chaque compte rendu et ses notes pour la suite (3 lignes max).

## 0. Ouverture

1. **Contrôle branche obligatoire** : exécute `git branch --show-current`. La branche courante **doit** commencer par `gemini-` (ex. `gemini-social-apis`). Si ce n'est pas le cas : arrêt immédiat (`ETAT: arret branche`). Ne jamais toucher à `main`, `production` ou `demo`.
2. Vérifie que `docs/mvp/jalons/<id>/run.md` et `docs/mvp/jalons/<id>-fiche.md` existent, sinon : « `/jalon-prepare <id>` d'abord », arrêt.
3. Si `valider <lignes|tout>` est passé : les lignes citées passent de `à valider` à `à faire` ; l'accord du fondateur est reporté tel quel dans la note.
4. Si `escalade <n>` est passé : la ligne monte d'un cran (`fast` → `standard` → `pro` → `pro-deep`) et repasse à `à faire`.
5. Si fiche, dossier ou plan de lot ne sont pas commités (`git status --short docs/mvp/jalons/`) : commit d'ouverture `docs(mvp): open jalon <ID>` (le hook Git `.githooks/pre-commit` régénère `INDEX.md`). Ne modifie pas `docs/mvp/21-plan-de-developpement.md` sauf si le jalon le prévoit explicitement (anti-collision `main`).
6. Note les commits non poussés sur la branche courante (`git log origin/<branche-gemini>..HEAD --oneline`, ou l'ensemble des commits locaux si la branche distante n'existe pas encore).

## 1. Boucle

Pour la première ligne `à faire`, dans l'ordre, jusqu'à `jusqu-a <n>` ou la fin :

Correspondance profil `run.md` → paramètre `Model` de `invoke_subagent` :
- `pro-deep` ou `pro` → `Model: "pro"`
- `standard` → `Model: "inherit"`
- `fast` → `Model: "flash"`

- **`commit`, `arbitrage`, `fix`, `cloture`** : lance un sous-agent neuf via `invoke_subagent` :
  - `TypeName`: le nom de l'agent indiqué dans la colonne `Agent` de `run.md` (ou `"self"` si `—`),
  - `Role`: `"<ID>-<n>"`,
  - `Model`: selon la correspondance ci-dessus,
  - `Prompt` unique : « Applique `.agents/skills/jalon-commit/SKILL.md` (lis-le d'abord) avec les arguments `<id> <n> run`. Notes du commit précédent : <au plus 3 lignes>. Termine par la ligne ETAT. »
  - Attendre sa réponse (sans polling).
  - Si `ETAT: livre <sha>` : vérifie `git log -1 --format=%h` et `fait` dans `run.md` ; continue.
  - Si `ETAT: arret …` : **arrêt**.
- **`ux`** : lance `invoke_subagent(TypeName: "expert-ux", Role: "<ID>-UX", Model: "pro", ...)` avec le fichier de la ligne ; aucun commit ; rapport de 10 Ko au plus ; un changement demandé → **arrêt**.
- **`fondateur`** : **arrêt**, avec la question exacte.
- **`revue`** : pousse d'abord sur `origin/<branche-gemini>` (§2), puis lance **en parallèle** deux sous-agents :
  1. `invoke_subagent(TypeName: "testeur", Role: "<ID>-Revue-Testeur", Model: "inherit", ...)` (`Model: "pro"` si le jalon touche RLS/T2/sécurité)
  2. `invoke_subagent(TypeName: "expert-cybersecurite", Role: "<ID>-Revue-Secu", Model: "pro", ...)`
  Chacun reçoit sa section de `revue.md` et la plage du parent du premier commit du jalon à `HEAD`. Consigne : aucun fichier modifié ; constats `<ID>T-n` et `<ID>S-n`, gravité (`bloquant`, `jalon`, `avant production`, `plus tard`), fichier et ligne, correctif en une phrase ; **rapport de 10 Ko au plus** (détail pour `bloquant` et `jalon`, une ligne pour les autres).
  - Rien de `bloquant` ni `jalon` : ligne `fait` (décompte en note, ≤ 160 car.).
  - Sinon : lance un sous-agent neuf (`TypeName: "architecte"`, `Model: "pro"`) qui écrit les constats dans `annexe.md` § Revue et crée un prompt `fix-<k>.md` par correctif (gabarit de `jalon-prepare`), ajoutés à `run.md` avant la clôture, type `fix`, état `à valider` ; commit `docs(mvp): <ID> review findings` ; **arrêt** : le fondateur valide par `/jalon-run <id> valider …`.

## 2. Push et CI (D76 — branche `gemini-*` uniquement)

- Push (`git push -u origin <branche-gemini>`, **jamais `main`, jamais `--force`**) quand 3 à 4 commits hors `docs`/`test` attendent, avant la revue, après la clôture ou à la demande du fondateur. Vérifier avant qu'aucun fichier non stagé inattendu n'est laissé en suspens.
- Après chaque push : `gh run list --branch <branche-gemini> --limit 1`, puis `gh run watch <id> --exit-status` (en tâche de fond). Si échec notifié : pause avant la ligne suivante ; lire `gh run view <id> --log-failed` (60 dernières lignes). Intermittent avéré sans lien avec le diff : `gh run rerun <id> --failed` une fois. Sinon : sous-agent `dev-react-node` (`Model: "inherit"`) pour corriger. Toujours rouge → **arrêt** `ci`.

## 3. Arrêts (rien ne continue sans le fondateur)

Lignes `à valider` · revue qui demande un correctif · `ETAT: arret` · CI rouge non rétablie · `ux` qui demande un changement · `fondateur` · branche ≠ `gemini-*` · toute action de `CLAUDE.md` §7 règle 4. À l'arrêt, 10 lignes au plus : la ligne, le motif, ce qui est fait, la commande de reprise exacte (`/jalon-run <id>`, `… valider <lignes>`, `… escalade <n>`).

## 4. Fin

Toutes les lignes `fait` ou `ignoré` : résumé (commits, planchers, durée e2e, `EC` remontés, CI verte sur `origin/<branche-gemini>`, lien vers la fiche de remise prête pour le contrôle des agents Claude avant intégration dans `main`) et cases de recette humaine encore ouvertes.
