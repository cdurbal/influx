# RUH-A — Arbitrage `architecte` : mécanique
> 2026-12-10 · fiche `../ruh-fiche.md` · F0 « oui à tout » · modèles P, M.
> `CS`, `U` = `apps/web/src/components/creator-search`, `…/member/ui` ; `D/` = `apps/api/src/domains/` ; `M/` = `supabase/migrations/`.

**Bornes.** Hors lignes 10 et 11 : ni route, ni champ, ni migration, ni adresse ; une lecture ajoutée (§4).

## 1. Sélection active, cœur, création (E02-Q10, E02b-Q6)
- Active = `list` de l'adresse s'il est à la marque, sinon la plus récente (`shortlists-view.ts:268`) ; les liens ne portent que
  le `list` de l'adresse, jamais le repli (la demande ne joint que le choix de la marque).
- Cœur (S20, S05, S38, S42) : `add`/`drop` sur l'active, rien avant la réponse ; première liste « Ma sélection » créée une seule
  fois en vol (`useShortlists`).
- Barre (C39, S16) : nom, `active.count`, « Voir » vers E09.2 (sans liste : E09.1).
- Choix et création (S37) sur E02b seul : `POST /v1/me/shortlists`, puis `router.replace` de `list` ; profil non relu
  (`AnonymousProfileScreen.tsx:79-105`).
- `SelectionPanel.tsx` supprimé en 03 ; `ShortlistsLink.tsx` quitte la recherche en 03, supprimé en 04 (dernier appelant).

## 2. Recherche, pastille et 429 (E02-Q2)
Recherche d'abord, adresse ensuite : `useCreatorSearch().apply(query, page)` ; clé égale à l'adresse ou à l'application en vol :
rien. Réponse (résultats ou état vide) : `router.replace`, page répondue non redemandée. Refus (429, panne, plafond) : adresse
inchangée, état ③ ou `failed` avec les résultats de l'adresse (`keptOf`), application gardée pour « Réessayer ». Pastilles lisent
l'application en vol, à défaut l'adresse (après un 429 : état d'avant). Page, tri, campagne, retrait : même `apply`.

## 3. Visuels (E02-Q7, E02b-Q3)
`…/profiles/:alias/visuals/:visualId`, un visuel lu une fois par montage ; échec (429 compris) : retiré, sans réessai.
- E02.1 (C31) : le 1er au chargement ; 2e et 3e ensemble au premier geste sur la piste (flèche, glissé, touche ; le focus
  n'en est pas un). E09.2 (C31 `shortlist`) : le 1er seul. E02b.1 (C34) : les approuvés servis, 8 au plus
  (`PROFILE_VISUALS_SHOWN = PORTFOLIO_MAX_ITEMS`). E09.1 (C45) : `visuals`, 3 par liste.
- C31 : `min(3, n)` médias (`src` absent avant lecture), `onFirstGesture` facultatif (R02c par B) ; 1er en échec : carte sans
  image (`07` cas limite 1) ; `CARD_VISUALS_SHOWN` scindée (1, puis 3). Borne : au pire 150 lectures par page (`page_size` ≤ 50,
  `M/0316:225`), sous 240 par minute et par adresse (`member-rate.ts:39`). E09.2 : bascule cartes et tableau sans relecture.

## 4. Lectures de RUD, région, demande, ligne 10
- E09.1 : `lastAddedAt` (« dernier ajout », rien si `null`) et `visuals` de `GET /v1/me/shortlists`, rien par liste.
- E02b-Q9 : région en code servi, `data-field` gardé ; noms FR/EN : reliquat.
- Demande, un composant pour E09.3 et la page §10 : `shortlistId` = id d'une liste lue chez la marque, sinon `null`. E09.3 : sa
  liste, case si `items.length > 0`. Page §10 : `list` dans l'adresse ⇒ **une** lecture `GET /v1/me/shortlists` (sans journal ni
  seau), case si la liste y est et `count > 0` ; sans `list`, rien.
- Ligne 10 : `joinedSelection` servi (`backoffice-queues.ts:749`) ; `team-selection-view.ts`, `TeamSelectionBlocks.tsx` (lien
  `accountHref`), `messages/fr.ts`, sa spec ; alias `null` : libellé neutre.

## 5. Aperçu (F0 Q6)
Corps d'E02b (04, 05) partagé, de présentation : vue de `creator-preview-view.ts`, images de l'écran (créateur :
`…/portfolio/{id}/image`), emplacements facultatifs `edit` par section (`CreatorMyProfile.tsx:277-289`) et encadré (C39 sur E02b,
décor `inert` annoncé sur E15). « Publier », « Modifier », focus (`:293-306`) intacts. `data-preview-card` sur la racine du corps :
`E03.7:profil` (`couples.ts:1714`) le garde ; couples `E15.1:{avant,apres,non-publie,sans-visuel}` sur cette zone.
`CreatorCardView` quitte 03, 05, 07 ; supprimé en 09.

## 6. C54, C55, note, transition
- `U/ComparisonTable.tsx`, `U/InlineEdit.tsx` (+ classes), E09.2 seul. Nom et campagne : un `PUT` complet à la validation. Note
  (`CS/use-note-autosave.ts`, transitions pures) : `PUT …/note` 600 ms après la dernière frappe, un en vol par créateur, la plus
  récente au retour, valeur déjà enregistrée : rien ; sortie, « Terminer », démontage : envoi immédiat. Échec (dont 429 à 30 par
  minute, `member-rate.ts:19`) : « Réessayer », texte gardé, aucun réessai seul.
- `TRANSITIONAL_COPIES` (garde exacte) : `<details>` 02 `SearchFiltersForm`, 03 `CreatorSearchScreen` ; `role="status"` 03
  `CreatorSearchScreen`, 04 `AnonymousProfileScreen`, 06 `ShortlistsScreen`, 07 `ShortlistScreen`, 09 `CreatorMyProfile` ; un
  fichier qui garde son motif reste listé, motif au commit.
- `data-*` gardés, sauf (03) `data-selection-panel` → `-bar`, `-member` et `-toggle` retirés (tests sur `data-add-to-selection`,
  `data-held`), `data-sort-explain` sur C26, `data-shortlists-link` sur « Voir » ; (05) `data-add-to-selection` sur S38, `-mirror`
  sur S05, S42 ; (07) `data-save-note` sur le champ C55. Chaque ligne ajoute les couples de ses états.

## 7. Demande groupée (lignes 11, 12)
**Route** `POST /v1/me/creator-profile/submit` étendue : corps `{ requestIds }` (distincts, 40 au plus ; absent = `[]`) ; réponse
`{ status, missing, refusals: [{ requestId, code }] }`, codes `code_expired`, `missing_evidence`, `request_not_draft`,
`ownership_prerequisite`. Id inconnu ou d'autrui : 404 (T14) ; publié, suspendu : 409.
**Porte** `verification.submit_own_profile_and_requests(uuid[])` (`M/0344`, A2 EC-RUH-A2-1), `SECURITY DEFINER` de
`influx_creator_verification_definer`, `EXECUTE` à `influx_creator` seul, une transaction :
1. créateur actif ; vitrine, puis demandes, `FOR UPDATE` ;
2. tout contrôlé avant d'écrire : propriété (brouillon, code vivant, `M/0222:915`) ; audience (capture active, propriété de la
   ligne active ou dans l'envoi : RG12 au dépôt) ; profil (manques RG4, `account_verified` = badge actif, propriété `pending` ou
   dans l'envoi) ; demande `pending` : sautée ; refus ou manque : réponse, rien d'écrit ; profil `pending_review` : idem (G7) ;
3. propriétés, audiences (`submit_request_of`, journal et accusé inchangés), puis profil par une aide de
   `influx_creator_profile_definer` (`EXECUTE` au propriétaire de la porte) : score une fois (RG88), `pending_review`, journal.
`profiles.submit_own_creator_profile()` : `EXECUTE` retiré à `influx_creator`.
**RG16 à l'issue (G5)** : entrée de file 2 ouverte à l'envoi si un « Compte vérifié » est actif ; sinon `pending_review` sans
entrée, qu'ouvre un déclencheur `AFTER INSERT OR UPDATE OF state` sur `verification.badges` (`account_verified` devenu `active`,
fonction du propriétaire des profils) : la file 2 ne voit que des profils publiables, SLA dès l'ouverture.
`publish_creator_review_entry` (`M/0301`) contrôle le badge actif, refus d'aujourd'hui (`required_field_missing`, course seule).
**Aucun fichier de `apps/backoffice/src`.**
**Audience en attente** : propriété de sa ligne `pending` ⇒ ni listée, ni comptée, ni proposée, ni ouvrable (entrée inconnue) ;
`verification.awaits_ownership(uuid)`, lue par `D/backoffice/verification-queues/repository.ts` (`conditionsOf`, `readCounters`,
`nextRequest`) et `verification.open_request()` (`M/0234`).
**Sortie d'une propriété** de `pending` (déclencheur `AFTER UPDATE OF status`) : `approved` : audiences relâchées, échéances
recalculées à l'instant (règle de `verification_requests_prepare`) ; sinon audiences `pending` de la ligne refusées par
conséquence (`ownership_prerequisite`, sans agent, journal) et, sans badge actif ni autre propriété `pending`, profil
`pending_review` sans entrée → `draft` (journal). RG60 (`open_request_of`, `M/0234`) ne compte pas `ownership_prerequisite`.
**Lecture membre** : `account_verified` de `missingRequired` = badge actif, propriété `pending` ou brouillon à code vivant
(`creator_profile_input`, droits colonnes sans `code` ; `D/profiles/creator/repository.ts:274-276`) ; code et parité gardés ; la
12 envoie toutes ces propriétés (G1).
**Fichiers de la 11** : `M/0344_verification_grouped_submission.sql` ; `D/profiles/creator/{routes,profile,repository}.ts`,
`D/backoffice/verification-queues/repository.ts` ; `packages/contracts/src/creator-profile.ts` ; commentaires de
`packages/domain/…/creator-profile/{input,required}.ts` ; tests, planchers. RUH-T8, plus : audience close
avant la propriété, approbation sans badge refusée.
**Ligne 12** : codes et captures par les fonctions de `verification-api.ts` ; ensemble par une vue pure ; `publish` envoie les ids.

## 8. Réseaux en pages (D100, ligne 11b)
- H1 tenue : aucun code de réseau à tiret (`M/0201:71`). n-ième ligne d'un réseau : `code`, `code-2`… ; `code-1` : inconnu.
- Résolution pure (`creator-networks-view.ts`) : (lignes, étape, `network`, moment) → liste, page ou paramètre retiré, après
  chargement des lignes (RG136).
- Historique : depuis la liste et après un ajout, `push` ; inconnu, hors étape 3, après un retrait, `replace`.
- RG130 : ouvrir ou quitter une page = `flush()` sans attente ; changer d'étape attend (D97 (7)). Focus de retour : clé en mémoire.

## 9. Clics idempotents
Un clic, un appel : pastille §2, cœur §1, note §6, demande (`SelectionRequestScreen.tsx:91`), envoi groupé (G7).

## 10. Écarts
- EC-RUH-A-1 : un accusé `verification.received` par demande ; regroupement = gabarit neuf (D34), hors RUH ; à voir à F1.
- EC-RUH-A-2 : « prévenu » (G5) = e-mail de décision existant et « Mon profil » en brouillon ; aucun e-mail neuf.
- EC-RUH-A-3 : entre 11 et 12, `accountVerifiedOf` dirait vérifiée une propriété en route : 11, 11b, 12 au même push.
- `submit_own_request` (RG12 strict) inchangée : une audience seule attend le badge.

**Arrêts : aucun.**
