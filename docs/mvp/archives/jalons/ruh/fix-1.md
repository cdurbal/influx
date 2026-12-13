# RUH-fix-1 : nom accessible des contrôles d'ajout à la sélection (RUHU-1)

Source : `annexe.md` § Revue UX, constat RUHU-1 (jalon). WCAG 4.1.2.

**Défaut.** Quatre contrôles d'ajout à la sélection combinent `aria-pressed` et un nom qui change (« Ajouter … à ma sélection » puis « Retirer … de ma sélection »). Un lecteur d'écran annonce « Retirer Profil 93JMS4 de ma sélection, bouton à bascule, activé » : le nom dit l'action à faire, l'état dit « déjà fait ». Un bouton à bascule garde un nom constant.

**Points :** carte (`member/ui/PhotoCard.tsx` l. 301-302 ; `creator-search/CreatorSearchScreen.tsx` l. 951-957), encadré (`creator-search/ProfileSelection.tsx` l. 137-145), barre S42 et tête de profil (`AnonymousProfileScreen.tsx` l. 372 et 440) ; `Button.tsx` l. 193 émet `aria-pressed`.

**Correctif recommandé.** Retirer `aria-pressed` des quatre contrôles et garder le verbe dans le nom (E02.1-CA15 veut l'alias dans le nom ; l'annonce C29 existe déjà ; le cœur rempli reste le signal visuel). Autre voie acceptée : un nom constant (« Ma sélection : Profil {alias} ») avec `aria-pressed`. Choisir la première sauf obstacle.

**À mettre à jour dans la même ligne.** Les noms attendus par les e2e (`brand-creator-search.spec.ts`, `brand-creator-shortlists.spec.ts`), les tests unitaires et les planchers touchés.

**Attention.** `PhotoCard` est un jumeau figé avec le backoffice : si le changement exige un diff dans `apps/backoffice/src`, **arrêt** (`ETAT: arret`) ; la garde `guards.test.ts` l'impose. Si seul le côté web change, le dire dans le commit. Ne pas toucher à l'aperçu E15.1 (R1).

**Contrôles.** `pnpm check:fast`, specs `brand-creator-search`, `brand-creator-shortlists`, `creator-preview`, axe aux 4 points.
