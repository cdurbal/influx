# Exécution du jalon SAF
| # | Fichier | Type | Modèle | Effort | Agent | État | Note |
|---|---|---|---|---|---|---|---|
| 01 | 01.md | arbitrage | opus | high | expert-matching | fait | Formules ouvertes de 05 tranchées (R3, T4, D4, formats, T6); barème D120 et poids D121 inchangés; corpus P1-P5 recalculé à la main |
| 02 | 02.md | commit | sonnet | high | dev-react-node | fait | weights.ts seul porteur des constantes; Trust T1-T6 pur; P1-P5 et CA-SC03 verifies; unverified=null; reviewed_benign sans deduction |
| 03 | 03.md | commit | sonnet | high | dev-react-node | fait | Repli exact/transversal/prior N_min 30, interpolation bornee [0,100], rang empirique, winsorisation P99 |
| 04 | 04.md | commit | sonnet | high | dev-react-node | fait | Perf Score D1-D4, redistribution w'=w/sum, insufficient_data sans D1/D2, formats bornes [0,30;0,70]; P1=87; SAF-T5 34 cas |
| 05 | 05.md | commit | opus | high | dev-react-node | fait | composite des 2 reseaux computed (log10 x gamma, disparite >=20, reseaux intacts); 2-4 codes fermes sans valeur brute, conseils et T6 separes |
| 06 | 06.md | commit | sonnet | high | testeur | fait | Corpus 05 §4 (P1..P5, CA-SC01-03) 19 cas; gardes SAF-T9: litteraux hors weights.ts, purete, calcul en domaine seul |
| 07 | 07.md | commit | opus | high | dev-react-node | fait | Couche A z.strictObject sans abonnes, vues, taux, handle ni URL; listes egales au domaine (SAF-T11) |
| R | revue.md | revue | — | — | testeur + expert-cybersecurite | fait | 0 bloquant, 2 jalon (SAFT-1=SAFS-1 en F1, SAFT-2 en F2) ; 4 avant prod, 7 plus tard ; 0 I-4 ; detail : annexe § Revue |
| F1 | fix-1.md | fix | opus | high | dev-react-node | fait | countOrNull a l'entree: compte non fini ou negatif = donnee manquante (null), jamais 0; score non fini -> insufficient_data |
| F2 | fix-2.md | fix | sonnet | high | testeur | fait | T5, T6 cold and exposure thresholds tested on both sides; floors 21/57/49 |
| C | cloture.md | cloture | sonnet | medium | testeur | fait | pnpm check et e2e verts (421), revue soldee, attestation I-4, archive |
