# RUI-S — Arbitrage `expert-cybersecurite` : sécurité
> 2026-12-04 · P, A, B lus · **aucun veto** ; aucun changement serveur exigé · consommateurs : 00 à 06, R.

## 1. E14-Q2 : aucune demande ni code sans geste
- Montage, relecture, retour arrière, rechargement, lien suivi, préchargement d'un `Link` : **GET seuls**
  (`/v1/me/verification`, `…/disputes`, `…/networks`). Les pages serveur n'appellent aucune API (A §1).
- `POST …/requests` et `POST …/code` partent d'un **`<button>`** au clic, jamais d'un `<a href>` ni d'un effet : un
  lien ouvert dans un onglet ou forgé par un tiers ne crée rien et ne révoque pas un code vivant (RG23). Code expiré,
  reprendre, voir, contester : liens de navigation seuls (P).
- Sans doublon : brouillon rendu tel quel (`created` false, `service.ts:9`), demande en attente refusée `duplicate_request`
  (RG14) sous le bouton ; `busy` du runner ; aucun réessai automatique ; 429 : `Retry-After`.
- Puis `router.push` vers `?network=<code>` seul : ni identifiant de demande ni code en URL, historique, stockage du
  navigateur ou journal ; le code vit dans le DOM de la page du créateur (C52).
- Preuve dans les cas existants (E14.1-T01, E14.2-T01, E14.3-T01, `verification-brand.spec.ts`) : visite sans
  demande, rechargement, retour : 0 `POST …/requests` ; clic : 1 ; double clic : une demande.

## 2. E14-Q3, RU-30 : clés gelées (base de RUI-T1)
`fixtures/frozen-keys-rui.json`, format de RUE (`<fichier>:<chemin>`), valeurs FR et EN de l'ouverture (`fe1cfe8e` ;
locales inchangées jusqu'à `ad3eed5b`) : **67 clés**, les mêmes en FR et EN, toutes présentes (vérifié). Fichier
`verification` sauf mention :

| Famille (règle) | Clés | Nb |
|---|---|---|
| Affirmations (`08` RG1) | `ownership.affirm.{title,intro}`, `ownership.affirm.items.{fact,evidence,agent,date}`, `audience.affirm.{title,intro}`, `audience.affirm.items.{fact,evidence,agent,date}` | 12 |
| Négations (RG2) | `ownership.affirm.not.{title,authenticity,stability,performance,quality,commitments}`, `verif.advertiser.disclaimer` | 7 |
| Libellés, mention (RG4, RG5, RG10, RG78) | `verif.badge.accountVerified.{label,help}`, `verif.badge.audienceVerified.{label,help}`, `verif.badge.{toRefresh,toReconfirm}`, `audience.preview.help` | 7 |
| Publié, jamais publié (RG89, RG90, RG96) | `ownership.affirm.preview.never`, `audience.preview.public.{title,level,date,period,source,bands}`, `audience.preview.internal.{title,pieces,exact,gap,handle,agent}` | 13 |
| Mot de passe, cadrage (RG87, RG88, E14.2-CA05) | `verif.ownership.neverAsk`, `audience.deposit.instructions.{see,hide,never}.{title,text}`, `audience.deposit.instructions.why`, `brand.publish.neverAsk` | 9 |
| Dépôt privé (RG82, RG85, T9.9) | `audience.deposit.private`, `audience.sent.private` | 2 |
| « Marque vérifiée » (`06` RG49, RG50, RG53, RG54) | `verif.badge.brandVerified.help`, `brand.affirm.{title,intro,byHand}`, `brand.affirm.items.{domain,registration}`, `brand.affirm.not.{title,solvency,serious,experience,quality}`, `brand.affirm.preview.never` ; `brand-profile:badge.{label,toRefresh}` | 14 |
| Contestation (RG77 amendée) | `appeal.form.{textHelp,noAttachment}`, `appeal.failure.directContact` | 3 |

- **Non gelées** : `verif.request.pending` (RU-29, P) ; durées et procédure (`verif.evidence.freshness`,
  `verif.expiry.*`, `ownership.code.*`, `verif.ownership.instructions`) ; clés de 01 ; `brandBlock.*` (RUF).
- E14-Q7 : `verif.advertiser.disclaimer` est citée telle quelle (« d'une campagne ») ; 01 ne la reformule pas.
- **Ouvert, jamais replié** (questions de B) : toute clé gelée affichée l'est hors `<details>`, `hidden`,
  `aria-expanded` ou onglet, avant le code (E14.2) ou la zone de dépôt (E14.3, RG96), dans l'ordre du DOM (aucun
  `order` inversé) ; la e2e de l'écran en fait un `toBeVisible`. Seul repli admis : C26 (`code.public`,
  `notAccepted.*`, entiers), `neverAsk` hors repli. Titre gelé hors écran admis (`ownership.affirm.title`, B §4) si le
  titre visible dit « affirme » ; `affirm.not.title` reste visible (sans lui, les négations se lisent comme des
  affirmations). Repli maquetté de E14.3 (CA02) abandonné : écart F1, puis `R06b` §7.

## 3. E14-Q5 : nom du fichier (RUI-T2)
- F0 Q4 : **jamais le nom**, ni à l'API ni à l'écran, **pas même pendant l'envoi** (proposition E14-Q5 écartée) :
  le lire démentirait `audience.deposit.private` (« ni lu ni conservé ») et RG85 (vecteur de coordonnées).
- Du `File`, seule `size` est lue ; jamais `name`, `type`, `lastModified`, `webkitRelativePath`. Corps du
  `PUT …/evidence` : octets bruts, sans `FormData` ni en-tête qui nomme le fichier (`verification-api.ts:5-6`).
- **C64** ne reçoit que libellés et états, jamais un `File` ni un `Blob` ; `files` : `id`, `data-*`, `aria-*` de
  l'écran, rien tiré du fichier (EC-RUI-A-1). `input type=file` `hidden` (visible, il affiche le nom), `value` remis
  à `""` après chaque choix ; ni vignette ni `createObjectURL`.
- **Nom et détail** : pièce déposée : nom `audience.deposit.pieces.item` (rang servi, largeur, hauteur, taille) ou
  `itemUnsized` ; détail « Déposé » (01). Tentative : `attempt.{waiting,sending,failed}` (taille seule ; 01 peut
  scinder nom et détail, mêmes variables) ; échec : motif en détail. `removeLabel` : rang seul. Aucun maximum écrit.
- RUI-T2 (03) : fichier choisi sous un nom-marqueur ; requête interceptée (URL, en-têtes, corps égal aux octets
  choisis) sans le marqueur ; `page.content()` relevé en attente (route retenue), en envoi, déposé et en échec,
  `localStorage`, `sessionStorage` et console sans le marqueur ; `inputValue` vide.

## 4. Page de marque (RUI-T3)
- **URL** : `campagnes/[id]/marque`, identifiant de campagne aléatoire seul ; ni identifiant ni nom de marque.
- **Réponses lues** : `GET /v1/open-campaigns/:id`, `…/brand-logo`, `…/brand-campaigns` seules (schémas stricts,
  sans `website` ni contact ; S-3 de RUD).
- **DOM** : ni `website`, ni `href` externe, `mailto:` ou `tel:`, ni prénom, contact, raison sociale ou numéro ;
  `contactRole` seul ; présentation en texte (ni HTML, ni lien automatique) ; logo par le module actuel, inchangé.
- RUI-T3 (05) : marqueurs semés (site, e-mail, téléphone, page et prénom du contact, raison sociale, numéro,
  identifiants du compte annonceur et du profil) absents de l'URL, du DOM, des corps et en-têtes lus ; une seule
  `brand-campaigns` par affichage, **aucune** si la fiche est refusée.
- **404 unique** : inconnue, invisible, en pause, close, marque dépubliée, `brand-campaigns` refusée : phase `gone`,
  même DOM (`record.gone.*`) ; id malformé : 404 de Next (syntaxe, aucun oracle) ; marque : renvoyée sans appel.
- **Seau** : fiche puis `brand-campaigns`, une fois chacune (`useRef` par `id`), ni relecture au focus, ni cache :
  **2 unités par affichage, accordé** (plus strict qu'une) ; 429 : `Retry-After`, seul « Réessayer » relit.
- **Backoffice** : aucun lien vers `apps/web` (invariant 2) ; aperçu de la marque : `brandPageHref` `null`.

## 5. Contestation
1 000 caractères (`VERIFICATION_DISPUTE_TEXT_MAX_LENGTH`, jamais un littéral) ; coordonnées refusées **par l'API**
(`direct_contact`, `disputes.ts:205`), `textHelp` visible avant la saisie ; aucun champ de fichier, `noAttachment`
visible ; texte du créateur et message d'agent rendus en texte.

## 6. Journaux (D60)
Aucune ligne ni champ neuf : serveur intact (invariant 2), lignes `brand_page` inchangées. Web : aucun `console`,
aucun outil tiers ; ni code, ni identifiant de demande, ni nom de fichier dans une URL (ni historique, ni `Referer`,
ni journal d'accès). Traces e2e : données synthétiques, non committées.

## 7. I-4 (`security-reviewed:`)
| Commit | I-4 | Motif |
|---|---|---|
| 02 | **oui (ajouté)** | Ouverture et code au seul geste (§1, RG23) ; garde du créateur ; C52 |
| 03 | oui (plan) | Pièces : nom jamais lu ni envoyé (§3, RG85, T9.9) ; verrou RG12 |
| 05 | oui (plan) | Page de marque : anonymat (D46), 404 unique, seau (§4) ; cas `db-tests` |
| 06 | **oui (ajouté)** | Code de domaine au geste (§1) ; champs internes (`06` RG47, RG48) |
| 00, 01 | non | Documents (01 tenu par RUI-T1) |
| 04 | non | Règles de l'API inchangées (§5) ; R relit E14.4-T02 |

Attestation de R : `security-reviewed: <date> covers <02> <03> <05> <06>`.

## 8. Relecture de P et A
| Décision | Avis | Condition |
|---|---|---|
| P E14-Q2 | accord | §1 |
| P `17` §5.3 propriété | accord | Code après le geste, sous l'affirmation dans le DOM ; à l'étape 2, sur la page seule |
| P `17` §5.3 audience | accord | Verrou RG12 : ni zone de dépôt ni `input type=file` rendus (l'API refuse aussi) ; RG96 : §2 |
| P E18 §10 | accord | §1 ; champs internes envoyés au geste, jamais en URL ni en stockage, jamais montrés à un créateur |
| P E05b-Q4, Q5, Q11 | accord | Champs servis seuls ; du bloc contact, `contactRole` seul (`06` RG38) ; rien de déduit |
| P E05b-Q6, RU-02 ; Q9 | accord | Libellé entier et daté (RG4, RG10, §2) ; S27 sans nom, contact ni geste (D46) |
| P F0 Q5 | accord | `Link` interne à l'`id` de campagne ; préchargement sans appel d'API ni unité de seau |
| P RU-29 | accord | `verif.request.pending` non gelé ; seule la phrase chiffrée part (01, D95) |
| P E14.1-CA02 | accord | Liens seuls ; ancres au code du réseau, jamais au pseudo |
| P E05b.1-CA05, S17, S04 | accord | Une lecture `brand-campaigns`, aucune par campagne ; badge daté tel que servi |
| A §1 routes | accord | Gardes d'affichage, l'API reste l'autorité ; hors créateur : `notFound()` |
| A §2 hub | accord | GET au montage ; `disputes` en échec : ni « Contester » ni décision ; lien de réseau jamais en `href` (RUE A §6) |
| A §2 gestes, page de marque ; §4 C64 | accord | §1, §4, §3 |
| A §3 vues | accord | Champs servis seuls, aucun score (D11) |
| A §4 C52 | accord | Copie au geste, échec dit ; code ni en `title`, ni en URL, ni en stockage |
| A §5 lien | accord | `brandPageHref` obligatoire, `null` dans l'aperçu |
| A §6 RUDT-6 | accord | Cas `test:db` seul ; aucun `GRANT`, aucun code d'`apps/api` |
