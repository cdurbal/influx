# Exécution du jalon L4D
| # | Fichier | Type | Modèle | Effort | Agent | État | Note |
|---|---|---|---|---|---|---|---|
| A | A.md | arbitrage | opus | xhigh | architecte | fait | modele.md: invitation, acceptance door over 0408, reveal by DEFINER door on a reveal policy, delays in settings, AL6/AL10 state alerts; F before 01 |
| 00 | 00.md | commit | sonnet | medium | integrateur | fait | e2e a 4 eclats (/4), e2e-merge par motif; duree reelle a lire au premier push |
| F | F.md | fondateur | — | — | — | fait | Fondateur : « pour la tache 18 je valide la recommandation » = b (texte de l'initiateur, reformulation au Lot 5) |
| 01 | 01.md | commit | opus | xhigh | expert-database | fait | read_invitation, accept_introduction: one 42501 for every refusal, box and CGU checked before 0408, no account id, contact or amount of the other party |
| 02 | 02.md | commit | opus | xhigh | expert-database | fait | Reveal-gated reads via influx_intro_owner policies: brand gets network lines, creator the contact first name; never e-mail, phone, page, layer N |
| 03 | 03.md | commit | opus | high | expert-database | fait | Only the silent party is reminded, once per stage (J+3, J+6, in table); J+7 expires with sub-reason; revealed never touched; worker holds doors only |
| 04 | 04.md | commit | opus | high | dev-react-node | fait | intro.* rendered FR/EN from 0429 facts after reveal only; one link (detail page, D130); RG78 exact; no contact, amount or excerpt; messageId kept, AL10 |
| 05 | 05.md | commit | sonnet | high | dev-react-node | fait | Hourly task: reminders then expiry by bounded batches, delays and clock in the doors of 0428; nothing computed in Node |
| 06 | 06.md | commit | opus | high | dev-react-node | fait | Four member routes via doors only; 404 for any non-party, 409 past state or stale terms; reveal only via accept_introduction; no contact, no amount |
| 07 | 07.md | commit | opus | high | dev-react-node | fait | acceptance screen: 11 points in 17 §7.2 order, box required, reveal shows first name and networks only; no contact (D46), no amount (D48, D78) |
| 08 | 08.md | commit | sonnet | high | dev-react-node | fait | Invitations (état 3) et détail depuis demandes/candidatures vers l'écran de 07; motif neutre via introductions_of, rien de l'autre partie |
| U | U.md | ux | sonnet | high | expert-ux | fait | UX : 11 constats (3 jalon -> fix-1 a fix-3, valides ; 3 avant production ; 5 plus tard) ; captures et clavier non faits (agent sans shell) |
| fix-1 | fix-1.md | fix | sonnet | high | dev-react-node | fait | Decline form title takes focus on open; Annuler returns it to Refuser; e2e asserts both |
| fix-2 | fix-2.md | fix | sonnet | medium | dev-react-node | fait | Back link: own request/application to its list, any other case to Invitations (Mes relations for a creator) |
| fix-3 | fix-3.md | fix | sonnet | high | dev-react-node | fait | Refus de partie et clôture : une seule phrase RG88, FR et EN, écran, Demandes et Candidatures; causes objectives gardées |
| 09 | 09.md | commit | sonnet | high | testeur | à faire | |
| R | revue.md | revue | — | — | testeur + expert-cybersecurite | à faire | |
| C | cloture.md | cloture | sonnet | medium | — | à faire | |
