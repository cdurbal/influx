# RUG-fix-3 — `feat(web): a calendar to pick each date of the campaign`
Grille `dev-react-node`. Skill : `design-system-influx`.
**Retour du fondateur (F1, 2026-12-08), mot pour mot :** « Les champs date de l'assistant de campagne doivent avoir un
date picker. » Amende C47 (« sans sélecteur natif ») sur ce seul point ; la saisie au clavier reste.
**Lire :** annexe § Recette du fondateur (F1) ; `R02b` l. 91-92 (C47) ; `R02a` l. 189 (C27) ; `E07c` l. 53-78 ; code :
`U/DateField.tsx`, `date-field-format.ts`, `Dialog.tsx` ; `CA/CampaignCalendarFields.tsx` l. 85-120 ; jumeau
backoffice `components/ui/DateField.tsx`, `tests/guards.test.ts` l. 725 (G8) ; spec `e2e/brand-campaign.spec.ts`
l. 846-900 ; `e2e/visual/app-deviations.ts` l. 989-1024.
**Livrer :**
- d'abord, sans correctif : cas rouge (aucun calendrier sur les quatre dates de E07.5) ;
- `U/DatePicker.tsx` + `date-picker-classes.ts` (planche) : bouton `CalendarIcon` de 44 px à côté du champ, nommé
  « Choisir la date : {libellé} » ; dialogue C27 au modèle « Date Picker Dialog » de l'APG : grille du mois, mois
  précédent et suivant, jours nommés dans la langue (`Intl`), semaine du lundi ; flèches, Page, Début, Fin, Entrée,
  Échap, focus rendu au bouton ; `min`/`max` tenus ; aujourd'hui et la date choisie par forme et mot, jamais la couleur ;
- `DateField` : une propriété optionnelle (emplacement en fin de contrôle), recopiée à l'identique dans le jumeau (G8),
  inemployée au backoffice ; saisie, refus et `onChange` ISO inchangés ;
- C47 amendé en une ligne dans `R02b` ; clés neuves listées ; cause neuve `campaignDatePicker` dans `RUG_CAUSES`,
  écarts `rug()` des couples E07.5 qui changent.
**Ne pas toucher :** API ; autres écrans ; tokens (aucun neuf) ; clés gelées `campaign:`.
**Prouver :** cas e2e FR puis EN, 375 et 1 440 : clavier et souris, borne refusée, Échap, même `PATCH` (RUG-T3) ;
unitaire de la grille ; axe dialogue ouvert ; `pnpm check:fast` ; la spec ; `tests/guards.test.ts` ; `E2E_VISUAL=app`
E07.5 ; planchers relevés. Budget +3 s.
**Arrêt si :** token neuf ; dépendance ; le jumeau doit diverger ; budget dépassé.
