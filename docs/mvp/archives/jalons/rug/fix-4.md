# RUG-fix-4 — `fix(web): a campaign field is marked in error when left, not only at the review`
Grille `dev-react-node`.
**Retour du fondateur (F1, 2026-12-08), mot pour mot :** « Quand un champ est mal saisi (par exemple nombre de caractères
minimum requis), il doit être marqué en erreur dans la page même, sans attendre l'écran « Vérifier et envoyer ». »
**Lire :** annexe § Recette du fondateur (F1) ; `E07a` l. 117-129 ; code : `CA/use-campaign.ts` l. 90-160, 300-415,
455-519 ; `campaign-view.ts` l. 265-345, 585-632 ; `campaign-field-texts.ts` ; `campaign-steps.ts` l. 81-135 ;
`CampaignFormScreen.tsx` ; `U/Field.tsx` ; spec `e2e/brand-campaign.spec.ts` (E07.1-T01, l. 708-900).
**Livrer :**
- d'abord, sans correctif : cas rouge (brief trop court quitté : aucun message avant « Vérifier ») ;
- un champ est marqué quand il est quitté après une saisie, ceux d'une étape quand on la quitte (Continuer, Précédent,
  segment, colonne) ou qu'on y revient ; jamais au premier affichage ni pour un champ seulement traversé ;
- règles de « Vérifier » : refus de l'enregistrement et `missingRequired` lus après la réponse (`flush`), jamais
  recalculés ; mêmes messages (`fieldErrors.*`, aide du minimum) ; sans la cascade : ni résumé C20, ni saut, ni
  changement d'étape, ni focus déplacé, ni champ marqué parce qu'un voisin change ; l'erreur s'efface à la correction ;
- `aria-invalid`, `aria-describedby` vers le message (C19) ; annonce de « Continuer » inchangée ; aucune région live
  de plus.
**Ne pas toucher :** API, domaine ; E07.6 et son résumé ; textes (aucune clé neuve) ; composants `U/`.
**Prouver :** cas e2e FR puis EN : texte trop court quitté, étape quittée puis revenue, champ traversé non marqué,
correction qui efface ; RUG-T3 (aucun appel neuf) ; axe 375 et 1 440 ; `pnpm check:fast` ; `pnpm --filter @influx/web
exec playwright test e2e/brand-campaign.spec.ts --reporter=line` ; `E2E_VISUAL=app` E07.1 à E07.5 : couples
inchangés ; planchers relevés. Budget +3 s.
**Arrêt si :** une règle doit être recalculée dans le front ; un message neuf est nécessaire ; un couple change.
