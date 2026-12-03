# RUE-B — Arbitrage `expert-ux` : UX
> 2026-12-02 · fiche `../rue-fiche.md` · `modele-po.md`, `modele-archi.md` lus, aucune contradiction · consommateurs : 00, 01, 02 à 09, U.

**Bornes.** Ni token ni couleur nouveaux ; aucun texte réglementaire ni geste retiré (RU-26). La maquette s'applique,
sauf ligne ci-dessous. « F1 » : écart montré au fondateur (invariant 13). « 01 » : clé à écrire par 01.

## 1. Entrée (E11)
| ID | Décision |
|---|---|
| E11-Q3 | « Étape n sur 3 » : groupe de la méta de C50, à l'inscription seulement ; le `h1` cite ce seul groupe par `aria-describedby` (jamais « Changer ») ; connexion : aucune étape |
| E11-Q7 | Erreur de champ : C19 sous le champ, `role="alert"`, reliée (`aria-describedby`, `aria-invalid`) ; C29 n'annonce aucune erreur de champ ; tests `alert` gardés |
| E11-Q9 | Tokens existants (§4) : C50 `form` = `container-form`, `wide` = `container-form-wide` ; `size-otp`, `aspect-otp`, `tracking-phrase` ; rupture `form:` (RU-03) ; fond de champ `surface-raised`. `container-auth*` : doublons, non créés |
| E11-Q10 | Chiffre S10 à la seconde, `aria-hidden` ; région `aria-live="polite"` hors écran : `code.resend.countdown` par `announcedSeconds` (10 s et dernière, 17 §3.2) ; à zéro le bouton remplace la ligne, focus non déplacé |
| E11-Q11 | Méta non rendue sans groupe (E11.3 : aucun élément vide) ; « · » : élément `aria-hidden` entre groupes, jamais dans une clé |
| E11-Q12 | §5 retenu (familles RU-27) : chargement ligne `role=status` ; occupé : libellé du bouton ; panne, plafond, non délivrable : C19 sous le champ ; code clos, expiré, perdu, plafond réseau : C19 + « Demander un nouveau code » à la place du champ ; `code.resend.limit` en C19 ; hors ligne : C17 `warning` au-dessus de la carte ; signalement refusé : C19 sous son formulaire |
| E11-Q13 | Maquette : case courante filet 2 px `focus-ring`, sous focus du champ unique (il tient lieu d'anneau ; capture N1-N3 champ focalisé) ; erreur `border-error` ; vert réservé à l'action |
| E11-Q20 | C20 : lien « Le nom de votre entreprise » (01) ; chaque case en erreur : C19 reliée (icône + `errors.required` existant de sa clé), `aria-invalid` ; libellés `terms.*`, `consent.*` intacts |
| E11-Q25 | Sous `form:` : un groupe par ligne, séparateurs non rendus ; dès `form:` : ligne `flex-nowrap`, dernier groupe (adresse) `min-w-0`, `overflow-wrap:anywhere` : aucun « · » orphelin |
| E11-Q26 | X3 → `form:` ; X7 : segment actif `surface-active` + `text-primary` admis (RU-11), jamais `text-tertiary` ni erreur dessus ; X13 → 01 |

## 2. Accueils (E01)
| ID | Décision |
|---|---|
| E01-Q5 | §5, usage « ligne » |
| E01-Q7 | Trois sélections au plus, ordre servi ; plus de trois : lien `go` « Voir toutes mes sélections » (01) vers « Mes sélections » |
| E01-Q8 | Langue : lien `hreflang` gardé (bouton de la maquette écarté) ; bloc d'état dans l'`aside` nommé existant (`MemberShell.tsx:411`) : X11 levé |
| E01-Q14 | `initialsOf` de C33 tel que livré (E08) : initiales des deux premiers mots, capitales de la langue ; « VUB », « T&T » écartés ; pastille `aria-hidden`, nom écrit à côté |
| E01-Q16 | Barre C43 `aria-hidden`, `size-segment-bar`, valeur écrite « n sur N » ; l'assertion `meter` (06, A §4) est remplacée par celle du texte ; `width` `duration-slow` sous `motion-safe` seul |
| E01-Q17 | §5 : année écrite dès qu'elle diffère de l'année courante |
| E01-Q20 | Forme (RUE-P) : sous le C13 « Publié » (S30) et sous le nom de la marque (S22), `VerifiedBadge text` = phrase entière `badge.label` ou `.toRefresh`, date « fait daté » : rendu de `CampaignFeedCard` (E08) |

## 3. Compte (E20)
| ID | Décision |
|---|---|
| E20-Q4 | « Se déconnecter » de la page-menu sous `lg` seulement ; dès 1 024, pied de colonne |
| E20-Q5 | Maquette : lignes sans icône, chevron 16 ; créateur : mêmes lignes, `nav.accountProfileCreator`, `hub.items.accountProfileCreator` ; 00 amende 17 §6.0, `20` §11.8 |
| E20-Q6 | Retour masqué dès `lg`, visible dessous ; zone 44 par `TOUCH_ZONE_CLASSES`, dessin inchangé ; bouton d'adresse : Button `sm` (zone 44 livrée) ; 00 amende 17 §2.3 et l'attendu `backToHub` |
| E20-Q7 | Appliqué : `h1` de E20.1 à E20.7 = `SECTION_PAGE_TITLE_CLASSES` (Manrope 800, 1,25 rem) ; entrée et pages autonomes C50 : 700 (`20` §11.5) ; accueils : `PAGE_TITLE_CLASSES` |
| E20-Q8 | Étape 2 = `FreshCode` dans la section, sans carte : `lead` et « Recevoir un code » (aucun envoi automatique), destinataire, phrase compacte (E11.4), C49 `boxes`, `stayInTab`, renvoi (E11-Q10), « Annuler » ; aucun panneau d'aide (absent aujourd'hui). Idem export, téléchargement, suppression |
| E20-Q11 | `container-field-xl` (adresse), `size-date` et `tracking-code-entry` (C49 `line`, déjà câblés), `size-step-marker` ; étape faite : C51 livré (`check` + `stateLabels.done` lu), aucun « ✓ » en CSS |
| E20-Q12 | §5, usage « échéance » |
| E20-Q13 | §5 de E20a retenu : nom en attente : aide `text-sm text-secondary` sous le nom (01) ; pays refusé : C19 (A §2) ; hors ligne C17 `warning`, CGU en attente C17 `info`, sous l'en-tête ; deux codes : S10 par côté ; fin de demande : `ErrorNotice` dans la section ; chargement C09 ; X11 : E01-Q8 |
| E20-Q19 | « Exporter » : secondaire `md`, au début de ligne ; demande ouverte : `export.open` à la place ; export prêt : première section (`download.title`, `.text`, « Télécharger mes données » secondaire `md`) ; expiré : `download.gone` ; suppression demandée : `delete.open` à la place du formulaire du repli ; code : E20-Q8 |
| E20-Q20 | « Fermer » : secondaire `sm` (`size-tag`, zone 44 livrée) ; `aria-label` qui commence par le libellé visible, puis navigateur, système, dernière activité (01, WCAG 2.5.3) ; session courante : ligne sans colonne d'action ; champ du mot `container-field-xs` |
| E20-Q21 | §5, usage « session » |
| E20-Q23 | Notice de succès sans `role`, annonce par C29 seule ; `account.spec.ts:66` vise le `status` de C29, la notice s'assert par son texte (remplacement listé, invariant 11) |
| E20-Q24 | X11 : E01-Q8 ; X3 : `sm:` (480), `form:` (640) ; X13 : 01 |

## 4. Tokens (aucun nouveau ; `:root`, non redéfinis sous KEO, G3i)
`container-form` 28 rem · `container-form-wide` 36 · `size-otp` 22 · `aspect-otp` 5/6 · `tracking-phrase` 0,02 em ·
`tracking-code-entry` 0,3 em · `size-date` 12 rem · `container-field-xl` 26 · `container-field-xs` 16 · `size-step-marker`
1,75 · `size-tag` 2,25 · `size-touch-target` 2,75 · `size-segment-bar` 0,375 rem · `breakpoint-form` 640 px,
`breakpoint-sm` 480 : longueurs, sans contraste. Couleurs (KEO, `20` §11.4) : sur `surface-raised` `#1a1d1b`,
`text-primary` et `focus-ring` 15,66, `border-strong` 4,28, `border-error` 4,34 ; `feedback-success-icon`
(adresse vérifiée) sur carte 9,71 ; barre C43 `brand-primary` sur `surface-active` 6,86 (décorative).

## 5. Dates (fonctions pures, `now` injecté ; instant : fuseau du navigateur ; date civile : `timeZone: "UTC"`)
| Usage | Écrans | `Intl.DateTimeFormat` | FR | EN |
|---|---|---|---|---|
| Ligne | E01.1-S23, E01.2-S17, S24 | `{day:"numeric", month:"short"}`, `year:"numeric"` si l'année diffère de l'année courante | 22 nov. · 22 août 2025 | Nov 22 · Aug 22, 2025 |
| Fait daté | badge (S30, S22), E20.4, E20.6, CGU | `{dateStyle:"medium"}` | 22 nov. 2026 | Nov 22, 2026 |
| Échéance | E20.3 | `{dateStyle:"medium", timeStyle:"short"}` | 22 nov. 2026, 10:41 | Nov 22, 2026, 10:41 AM |
| Session | E20.5 | même jour : `{timeStyle:"short"}` dans « … aujourd'hui à {time} » (01) ; sinon « échéance » | aujourd'hui à 10:41 | today at 10:41 AM |

« Ligne » : 05 la crée, 06 l'importe ; E08, E12 inchangés en RUE. `formatDate`, `formatDateTime` d'`account-view.ts`
passent à `medium` en 07. F1 : dates numériques des maquettes E20 écartées (« 11/22/26 » ambigu en anglais) ; heure
`10:41` d'`Intl`, non « 10 h 41 ».

## 6. Écrans sans maquette (page autonome = C50, `surface-page`, sans navigation, `h1` 20 px 700, textes actuels)
| Écran | Représentation |
|---|---|
| Reprise (chargement) | C50 `form`, ligne `role=status` `auth.journey.loading` |
| Porte après code | E11.1 (C50 `wide`, sans carte) sans « Déjà inscrit ? » ; cartes boutons (RUE-A) |
| Compte interne, suspendu | C50 `form`, carte dès 640 ; `*.title`, C17 `info`, `auth.restart` bouton texte ; aucun lien interne (RG140) |
| Panneau des CGU | C27 (`container-dialog`), « Fermer » aussi en tête (U54) ; `Échap`, voile : cases et saisie intactes |
| Hors ligne | C17 `warning` au-dessus de la carte, `auth.offline` |
| Erreur de page | C50 `form` sans carte : `error.title`, `.body`, « Réessayer » secondaire, `error.home` lien ; hors `(member)`, `vitrine-unchanged` vert |
| 404 membre | Idem, texte membre (01, RUE-P) ; 404 de la vitrine inchangée |
| Mauvaise langue · session expirée | Redirection · hors refonte (fiche) |
| CGU à ré-accepter | C50 `wide`, carte dès 640 : titre, texte, date, « J'accepte » principal, « Je refuse et je me déconnecte » secondaire, liens des droits ; attributs et tests gardés |
| CGU en attente (exemptées) | C17 `info` sous l'en-tête, `pendingNotice`, `pendingLink` |
| Déconnecté | C50 `form`, carte : `signedOut.*` et phrase d'origine, lien « Se reconnecter » |
| Compte supprimé | C50 `form`, `data.deleted.*`, `role=status` gardé |
| Espace illisible · chargement | C08 `error` (`unavailable`, `.retry`) · C09, `auth.home.loading` lu ; cadre stable, sans navigation (17 §2.3) |
| Code frais | E20-Q8 ; « Valider » : un libellé par geste (U63, 01) |
| Profil, marque vérifiée, contestation FR · routes EN | Hors RUE (RUF, RUI) · même composant, textes 01 |
