# L4A-fix-2 — `fix(db): 0412 an attached party reads its introduction as an initiator`
Grille `expert-database`. **Signalé I-4.** Constat L4AS-1 (annexe § Revue, choix a à c) ; invariants 4, 7, 16.
**Décision :** choix a à c du fondateur (note de la ligne) ; à défaut, arbitrage `product-owner`, trois
puces sous `modele.md` §4, avant tout code.
**Tranches :** `docs/mvp/jalons/l4a/modele.md#4. L'autre` · `supabase/migrations/0411_privacy_introductions_and_messages.sql:206-346` · `supabase/migrations/0411_privacy_introductions_and_messages.sql:1420-1465` · `supabase/migrations/0407_matching_open_introduction.sql:536-582` · `supabase/migrations/0410_matching_introduction_decisions.sql:400-460` · `apps/api/db-tests/matching-intro-reveal.test.ts:1249-1380`
**Code :** `0412_matching_attached_party_reads.sql` : recréer à signature égale `matching.introductions_of()` (copie
`0411` l. 206-346), `privacy.export_document()` (copie `0411` l. 447-1514, journal seul) ; selon a et b,
`matching.rejection_reasons` (`0401` l. 159-230), `matching.reject_introduction()` (`0410`).
**Livrer :**
- avant validation, un rattaché lit la ligne d'un initiateur au même état (origine = type de sa soumission) ;
- après un refus A : `rejected` et le motif tranché (a), pas `closed` ; initiateur inchangé ; (b) appliqué ;
- export : même code pour création et rattachement en file ; registre et acceptation RG72 inchangés ;
- `matching-intro-reveal` l. 1249 (titre), 1354-1355 inversés ; cas « rattaché en file » (marque sur une candidature,
  créateur sur une demande) égal à un initiateur hors identifiant, export compris (`introductions-privacy`) ;
  attendus de la liste A changés seulement si (a) l'étend.

**Ne pas toucher :** `0401` à `0411` ; le registre ; la révélation ; L4AS-2 à L4AS-8.
**Prouver :** L4A-T8 et L4A-T11 relevés ; T2, T4 verts ; toute la suite base, `pnpm check:fast`.
**Arrêt si :** décision absente ; une donnée de l'autre partie servie au rattaché ; colonne neuve non prévue par (a).
