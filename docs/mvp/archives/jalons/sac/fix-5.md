# SAC-fix-5 — `test(api): prove official badges stay invisible to brand search, public rows and Brevo`
Grille `testeur`. Skill : `test-strategy`. Constat : `SACS-3` (jalon).
**Tranches :** `docs/mvp/jalons/sac/modele.md:29-31` · `supabase/migrations/0418_social_official_provenance.sql:169-220` · `apps/api/db-tests/social-youtube-connector.test.ts:1023-1111`
**Cause :** `modele` §4 (marque et Brevo ne voient que le manuel, aucun `lead.updated` officiel) n'est prouvé par aucun cas.
**Code :** `db-tests/social-youtube-connector.test.ts` (après `SAC-T7-08`, même montage), `db-tests/case-floors.ts`. Modèles : `db-tests/creator-search-door.test.ts` (`search.search_creators` en annonceur), `db-tests/tm1-brevo-connector.test.ts` l. 2483+ (`leads.read_verified_badge`), `db-tests/leads-campaign-reads.test.ts` l. 340-360 (`lead.updated`).
**Livrer (`SAC-T7-21`, un cas) :** après la projection de `SAC-T7-08` (compte et audience officiels actifs) :
- recherche en session annonceur : le créateur figure dans la réponse (profil publié par les aides existantes), sans badge officiel ;
- `profiles.refresh_creator_public_network(ligne)` : `figures_source` reste `declared` ;
- `leads.read_verified_badge` ne voit pas l'officiel ;
- aucun `lead.updated` dans `outbox_events` à l'octroi ni à l'expiration (déconnexion) de l'officiel ;
- plancher `social-youtube-connector` 20 → 21.
**Ne pas toucher :** code applicatif, migrations, attendus existants.
**Prouver :** `pnpm check:fast` ; base en CI (Option A) : `note suite` SAC-T7-21 à relever vert.
**Arrêt si :** une des quatre lectures voit l'officiel : consigner (correctif `fix(db)`), ne pas affaiblir le test ; créateur impossible à publier sans écrire hors des aides existantes.
