# RUL-R — revue groupée (`testeur` + `expert-cybersecurite`)
**Plage :** du commit d'ouverture à `HEAD` (après F1). **Lire :** fiche, annexe, `run.md`, F0 ; `git diff
<ouverture>~1..HEAD -- apps packages`.

## Pour `testeur`
- Chaque identifiant de l'annexe § Tests existe au niveau annoncé et échoue sans son objet (RUL-T1, T2, T5 : cas négatifs).
- Invariant 3 : 01 à rendu constant ; aucun couple ni spec recalé par 01.
- Invariant 5 : les 147 états répartis (RUL-T5) ; `NON_RECETTABLE` sans entrée périmée.
- Invariants 6 et 10 : tolérances, masques, assertions, planchers intacts ; écarts par cause, aucun écart isolé sans cause.
- Invariant 9 : RUL-T6 à T8 ; AN-2 couvre chaque ligne « À créer » de `04` §3.
- Invariant 11 : budget mesuré, corrigé du bruit.
- `rul/ca.md` : nommages exacts, aucune assertion changée par 05.

## Pour `expert-cybersecurite`
- Invariants 2, 7, 8 : diff serveur vide ; chargeurs de 02 et 03 sans identité, e-mail, téléphone ni URL de compte ; aucun
  montant ; couples `supprimer` et `email-*` sans envoi.
- 01 : aucun retrait ne touche un filtre de sortie, un garde de session, de consentement ou d'effacement, ni une clé gelée.
- M : aucune commande sur `production`, aucune valeur de secret dans l'annexe.
- **Selon F0 (question 2)** : `79b961b7` (D110, `0350` à `0352`, `GRANT` de colonnes, trois `SECURITY DEFINER`) relu en
  entier ; attestation préparée : `security-reviewed: <date> covers 79b961b7`.
- I-4 : aucun commit de RUL ne touche `audit.*`, une politique, un `GRANT` ou `supabase/config.toml` (le vérifier).

## Format
**Rapport de 10 Ko au plus**, annexe § Revue : `RULT-n`, `RULS-n` ; gravité « bloquant », « jalon », « avant
production », « plus tard ». Détail complet (fichier, ligne, scénario, correctif) pour « bloquant » et « jalon », une
ligne pour les autres. Chaque « bloquant » ou « jalon » devient une ligne `fix-n`, validée par le fondateur.
