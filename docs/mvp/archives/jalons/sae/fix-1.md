# SAE fix-1 — `fix(web): localize the consent switch announcement` (SAEU-1)
Grille `dev-react-node`. Skill : `design-system-influx`.
**Tranches :** `docs/mvp/jalons/sae/ux.md` · `docs/mvp/jalons/sae/annexe.md` § Revue · `apps/web/src/components/social/AudienceSharingConsentPanel.tsx:107-123`
**Code :** `AudienceSharingConsentPanel.tsx` ; `apps/web/src/locales/{fr,en}/creator-profile.json` (sous `audience.sharing`) ; `apps/web/tests/frozen-keys.test.ts` (parité, rien de gelé touché).
**Défaut :** l'annonce d'un interrupteur compose `${label} : ${état}` en dur ; en anglais elle se lit « Country breakdown of your audience : Shared with brands » (espace de ponctuation française, texte hors des locales).
**Livrer :**
- Une clé nouvelle `audience.sharing.announce` : FR `{label} : {state}`, EN `{label}: {state}` ; l'écran l'appelle avec `t(...)`, aucune chaîne composée en dur.
- Ajouter la clé à `sae/textes.md` (tableau `creator-profile.json`), hors « Porte juriste » (aucun libellé de consentement changé, `labelVersion` inchangée).
**Ne pas toucher :** clés existantes, `audience-sharing-view.ts`, API, autres composants.
**Prouver :** `pnpm check:fast` ; `pnpm --filter @influx/web exec playwright test e2e/social-screens.spec.ts --reporter=line`, durée ≤ 13 s.
