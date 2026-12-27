# L4H-fix-8 — `fix(domain): the contact detector stays linear on runs of blanks`
Grille `dev-react-node`. Constat L4HT-4 (jalon) et son aggravant (annexe § Revue), à valider par le fondateur.
**Tranches :** `docs/mvp/jalons/l4h/modele.md#1. Détecteur` · `packages/domain/src/messaging/contact-detection.ts:55-160` · `apps/api/src/domains/conversations/contact-check.ts:56-90`
**Code :** `contact-detection.ts` (motifs à blancs : `NOT_INSIDE_CHAIN`, `E_AT`, `E_WORD_AT`, `E_DOT`, `E_JOIN`, autres familles du fichier) ; `contact-check.ts` (`findingsOf`) ; `packages/domain/tests/messaging-contact-detection.test.ts`, `apps/api/tests/contact-check.test.ts`, leurs `case-floors.ts` ; seuils : `18` §6.5.
**Livrer :**
- coût linéaire sur les blancs : suites bornées (`\s{1,8}`) ou compactées avant détection, positions rendues en UTF-16 du texte reçu ;
- `findingsOf` détecte sur le corps découpé, positions décalées des blancs de tête : 1 Mo de blancs autour de 10 000 caractères ne coûte pas plus que ces 10 000 ; refus au-delà de 10 000 inchangé ;
- corpus et `…corpus.lock.json` intacts, chaque cas rend les mêmes `{type, start, end}` ; si une sortie change hors corpus (borne), `MESSAGE_DETECTOR_VERSION` monte à `msg-2` (modele §1) et les attendus qui citent `msg-1` suivent.
**Ne pas toucher :** cas du corpus, verrou, seuils de `18` §6.5, jeton, portes d'envoi.
**Prouver :** +2 cas au moins : durée < 1 s (`performance.now()`) sur 10 000 caractères hostiles (blancs puis `a` ; `a dot ` répété ; `a @ ` répété ; `[at]` répété ; mélange), et corps à 1 Mo de blancs de tête côté api, positions justes ; planchers relevés ; `pnpm --filter @influx/domain test -- messaging-contact-detection --reporter=dot` ; `pnpm --filter @influx/api test -- contact-check --reporter=dot` ; `pnpm --filter @influx/api test:db -- db-tests/l4h-contact-check-routes.test.ts --reporter=dot` ; `pnpm check:fast`.
**Arrêt si :** un cas du corpus change de sortie (`ETAT: arret invariant`) ; la version est contrainte en base (`ETAT: arret decision`).
