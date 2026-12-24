# L4D-fix-3 — `fix(web): one neutral sentence for every closed introduction`
Grille `dev-react-node`. Constat : `L4DU-3` (jalon), validé par le fondateur ; remplace `EC-L4D-08-1`.
**Tranches :** `13@RG88` · `13@RG94` · `13@RG100` · `docs/audit-ux-ui/prototypes/ecran-23-mise-en-relation.html:63-86` · `D109` · `apps/web/src/components/introductions/acceptance-view.ts:36-60` · `apps/web/src/components/introductions/requests-view.ts:20-62` · `apps/web/src/components/introductions/requests-view.ts:240-327` · `apps/web/src/components/introductions/applications-view.ts:325-360` · `apps/web/src/locales/fr/introductions.json:340-364`
**Cause :** refus d'une partie (`not_opened`) : phrase RG88 ; clôture (`closed`) : « Cette mise en relation est
clôturée. ». Celui qui a accepté distingue refus et silence ; la maquette (l. 65, 82, 85) veut un même libellé.
**Décision :** la phrase unique est celle de RG88, FR et EN déjà en place (maquette l. 82, vraie aussi pour une
expiration) ; écart avec RG94 et RG100 n° 8 noté `EC-L4D-fix-3-1` dans la réponse et le corps du commit.
**Code :** `acceptance-view.ts`, `requests-view.ts`, `applications-view.ts`, `AcceptanceScreen.tsx` si une clé change,
`locales/{fr,en}/introductions.json`, tests `acceptance-view`, `requests-view`, `applications-view`, `invitations-view`,
`packages/test-kit/src/case-floors.ts`.
**Livrer :**
- écran : `notOpened` et `closed`, même titre, même phrase ;
- Demandes : refus de partie et clôture, même badge « Clôturée » (« Non ouverte » disparaît), même onglet, même phrase ;
- Mes candidatures : `declinedByParty` et cause `no_follow_up`, même phrase ; causes objectives et publiques
  (`campaign_closed`, `deadline_passed`, RG95) gardées : elles ne disent rien de l'autre partie ;
- retrait et refus d'INFLUXX (motif typé, RG100 n° 5) inchangés.

**Ne pas toucher :** l'API, la base, la note d'attente, le texte de la phrase RG88.
**Prouver :** attendus citant l'ancienne phrase ou « Non ouverte » mis à jour (demandé ici) ; +1 cas par vue,
refus et clôture identiques en FR et en EN ; planchers relevés ; les quatre fichiers de test ;
`pnpm --filter @influx/web exec playwright test introduction --reporter=line` ; `pnpm check:fast`.
**Arrêt si :** la phrase unique exige une donnée absente de l'API de 06.
