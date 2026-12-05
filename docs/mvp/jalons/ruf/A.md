# RUF-A — `docs(mvp): RUF arbitration, architecture`
Grille `architecte`.
**Lire :** fiche ; `modele-po.md` ; `E03a` l. 5-47, 188-198 ; `E03b` l. 5-20, 129-140 ; `E10a` l. 4-17, 141-153 ;
`E10b` l. 4-18, 130-140 ; `R08` l. 7-35 ; `archives/jalons/rue/modele-archi.md` l. 92-99 ; `rud/modele-archi.md`
l. 97 ; code : `CP/` (`CreatorProfileScreen.tsx` 516 l., `creator-profile-view.ts` 461), `BP/`
(`BrandProfileScreen.tsx` 461, `brand-profile-view.ts` 638), `campaign/campaign-view.ts` l. 49 (`?step=` actuel),
`U/Wizard.tsx`, `account/AccountProfileScreen.tsx`, `app/[locale]/(member)/(space)/compte/profil/apercu/`.
**Livrer :** `docs/mvp/jalons/ruf/modele-archi.md`, 10 Ko au plus :
- `?step=` : valeurs FR et EN (`E10b` l. 7), défaut (première étape incomplète), retour du navigateur, état client
  gardé, saisie en attente envoyée avant le changement d'étape (E03-Q2, E10-Q11) ;
- table étape par champ des deux profils dans `apps/web` (E10-Q5 ; `packages/domain` intact) : base de RUF-T2 ;
- forme de transition, commit par commit (02 à 09) : page entière, soumission possible, étapes non refondues servies
  dans le cadre ou page actuelle ; liens de l'accueil (`CreatorHome.tsx:229`, `:499`, `BrandHome.tsx`) ;
- C44, C45 (nouveaux, `U/`), C46 (repris par RUG) ; réseau d'un format de marque sans champ d'API (préfixe du code)
  ou ligne `fondateur` ;
- anciens composants supprimés, par commit (`CreatorPublicationCard`, `CreatorTrustBlock`,
  `CreatorAccountStateBlock`, `VerificationLineState`, `BrandVerificationBlock`, `ProfileStateNotice`,
  `AccountStateBlock`, copies `SaveStatus`… selon leurs appelants) ; `ErrorNotice` sous un champ remplacé par C19 ;
- F0 Q7 : aperçu de la marque selon le rôle, sans adresse neuve ; RUBS-5 : `href` ou `src` servi ou non.
**Ne pas toucher :** code ; spécifications ; contrats.
**Prouver :** chaque point a sa ligne ; fichiers et lignes cités.
**Arrêt si :** une réponse exige une route d'API, un champ de contrat, une migration ou une adresse neuve : ligne
`fondateur`.
