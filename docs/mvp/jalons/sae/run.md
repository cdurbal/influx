# Exécution du jalon SAE
| # | Fichier | Type | Modèle | Effort | Agent | État | Note |
|---|---|---|---|---|---|---|---|
| 01 | 01.md | commit | sonnet | medium | dev-react-node | fait | labelVersion closed list sae-2026-12 (SADS-5), 400 validation_failed otherwise |
| 02 | 02.md | arbitrage | sonnet | high | expert-ux | fait | modele.md et textes.md : emplacements D100/D107 intacts, après sans parts officielles, texte juriste listé |
| 03 | 03.md | commit | sonnet | medium | dev-react-node | fait | Clés de sae/textes.md FR/EN à parité, aucune clé existante réécrite, gelées intactes |
| 04 | 04.md | commit | sonnet | high | dev-react-node | fait | Bloc connexion YouTube hub + étape 3 : scopes lus avant départ, états, actualiser daté, déconnexion confirmée, oauth_status retiré de l'adresse |
| 05 | 05.md | commit | sonnet | high | dev-react-node | fait | Panneau 4 interrupteurs par ligne : PATCH d'une seule dimension, CL-C1/CL-C2/RG-CONF09, audience_other désactivé, aucune valeur lue |
| 06 | 06.md | commit | sonnet | high | dev-react-node | fait | Provenance marks (4 sources, icon+word+date); official lines in tab after: no exact share, preview.official, bands kept |
| 07 | 07.md | commit | opus | high | dev-react-node | fait | Profil marque : provenance et date servies par ligne, infobulle declared/stale, refus indistinguable (RG-CONF11), ni handle ni URL ni chiffre exact |
| 08 | 08.md | commit | sonnet | high | testeur | fait | doublure sociale lancée par Playwright (port 4112), API en live, un tour de synchro appelé par le test, aucun worker |
| 09 | 09.md | commit | sonnet | high | testeur | fait | T7 +8 cas vues ; SAE-E2 3 cas axe FR/EN verts, 12,2 s, plafond relevé à 13 s (fondateur) |
| 10 | 10.md | commit | sonnet | high | testeur | fait | SAE-E3 2 cas, 9,1 s; ownBadge.evidenceSource élargi (oauth_official, official_api); CA-CONF01 à 04 vérifiés côté marque |
| U | ux.md | ux | sonnet | high | expert-ux | fait | 6 constats SAEU : 1 jalon (fix-1), 2 avant production, 3 plus tard ; aucun bloquant |
| F1 | fix-1.md | fix | sonnet | medium | dev-react-node | fait | SAEU-1: announce localized via audience.sharing.announce |
| R | revue.md | revue | — | — | testeur + expert-cybersecurite | fait | SAET 9 : 1 bloquant, 2 jalon (F2, F3), 3 avant prod, 3 plus tard ; SAES 4 plus tard, 0 I-4, autorisée sous conditions |
| F2 | fix-2.md | fix | opus | high | testeur | à valider | SAET-1, SAET-2 : parcours sociaux sérialisés, fournisseur YouTube remis désactivé, liens légaux YouTube/Google hors expectNoTypedLink |
| F3 | fix-3.md | fix | sonnet | medium | testeur | à valider | SAET-3 : budget e2e mesuré 20,5 s > 20 s ; question fondateur : total relevé à 25 s (A) ou SAE-E2 réduit (B) |
| C | cloture.md | cloture | sonnet | medium | testeur | à faire | remise SA-2 |
