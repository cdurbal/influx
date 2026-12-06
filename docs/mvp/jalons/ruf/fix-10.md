# RUF-fix-10 — `feat(web): open one network at a time in the creator networks accordion`
Grille `dev-react-node`. Skill : `design-system-influx`. Demande du fondateur en recette sur `staging` (2026-12-06), avec
capture : sur l'écran des réseaux (le fondateur dit « étape 4 » ; la capture montre la liste C44 avec « Ajouter un
réseau », c'est E03.3 : vérifier la numérotation), « lorsqu'on déplie un réseau social, replier automatiquement les
autres réseaux, pour plus de clarté sur l'écran ».
**Attendu :** dans la liste C44, ouvrir une ligne replie celles qui étaient ouvertes (une seule ouverte à la fois) ;
refermer la ligne ouverte laisse tout replié ; au chargement, comportement actuel inchangé (ligne à corriger ou ajoutée
ouverte, sinon repliées). Les saisies d'une ligne repliée sont **gardées** (état tenu, aucun champ perdu, aucun
`PATCH` ni `flush` de moins) ; une ligne repliée avec une erreur ou « Lien à corriger » le dit toujours sur son entête
(état de ligne C44, RUF-P E03-Q6). Le focus reste sur l'entête activé ; aucune annonce ni texte neuf ; `aria-expanded`
juste sur chaque entête.
**Lire :** `modele-ux.md` (C44), `modele-archi.md` (état gardé), annexe § Revue UX (AP4, bascule de C44) ; code
(`apps/web/src/components/`) : composant C44 (chercher `aria-expanded` sous `creator-profile/` et `member/ui/`),
`creator-profile/CreatorProfileScreen.tsx` (ouverture à l'ajout, `#reseau-{code}`), `creator-profile/creator-networks-*` ;
`e2e/creator-profile.spec.ts` et `e2e/creator-portfolio.spec.ts` (parcours des réseaux, ancres `#reseau-*`).
**Livrer :**
- ouverture exclusive dans C44, au plus simple (une valeur « ligne ouverte » tenue par l'écran, plutôt que l'état propre
  à chaque ligne) ; lien d'ancre `#reseau-{code}` (depuis le manque d'une étape ou « Mes vérifications ») et ajout d'un
  réseau : la ligne ciblée s'ouvre, les autres se replient ;
- le même accordéon ailleurs (formats par réseau C46 côté marque, audience par réseau) : dire s'il existe et s'il
  partage le composant ; ne le changer que s'il est le même composant C44 (sinon le signaler en fin de rapport, sans
  corriger).
**Ne pas toucher :** textes et clés ; tokens ; hooks d'enregistrement ; `apps/api`, `packages/*`, `supabase/**` ;
`e2e/visual/**` (le passage visuel de clôture rejoue les couples ; dire lesquels changent).
**Prouver :** `pnpm check:fast` ;
`pnpm --filter @influx/web exec playwright test e2e/creator-profile.spec.ts e2e/creator-portfolio.spec.ts --reporter=line` ;
un cas e2e dans le parcours existant : deux réseaux, ouvrir A, saisir, ouvrir B : A replié (`aria-expanded=false`) et sa
saisie retrouvée au rouvrir et en base ; B seul ouvert ; ancre `#reseau-B` : seule B ouverte ; rouge sans le
correctif, une fois ; les assertions qui comptaient plusieurs lignes ouvertes sont adaptées sans être assouplies, listées
dans le corps ; unitaire de la fonction pure d'ouverture si elle existe ; axe 0 sur l'écran. Budget e2e ≤ +2 s mesuré
(`--workers=1`), dit dans le corps.
**Arrêt si :** un texte, une clé ou un token neuf est nécessaire ; la saisie d'une ligne repliée se perdrait ; le composant
C44 sert un écran où l'ouverture multiple est exigée par une règle écrite.
