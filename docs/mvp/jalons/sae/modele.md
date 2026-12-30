# SAE — Modèle des écrans sociaux (`expert-ux`, 2026-12-30)
> Fait foi pour les lignes 03 à 07. Aucune route, migration ni token. Clés : `sae/textes.md`.

## 1. Emplacements
- **Connexion** : `SocialConnectionBlock`, **lignes YouTube seulement** ; clé = `socialAccountId` (`social.ts` l. 210), à rapprocher de `line.id` par la ligne 04.
  - **Hub** : en pied de `NetworkSection`, après les deux rangs. Ce n'est pas un rang : **`D107` intact**. Libellé en `<p>` (le `h2` reste le seul titre).
  - **Page réseau, étape 3** (`D100`) : dans `NetworkPanel`, entre la zone de vérification et `Removal`. `D96` inchangé.
  - Retour OAuth : le relais renvoie au hub ou à la page du réseau (`social-oauth-callback.ts` l. 175-192) ; l'avis s'affiche en tête de la zone.
- **Panneau** `AudienceSharingConsentPanel` : **page réseau de l'étape 4** (`D107`), sous `AudienceLine`, hors du `<form>` (`RG-CONF07`). Toutes les lignes, saisies à la main comprises (`D116`, `RG-CONF04`).
  - **Aucun résumé au rang « Audience »** (`EC-SAE-2-1`) : un `GET` par ligne et un état de plus pour `D107`.

## 2. États de connexion (`social.ts` l. 36-44, 208-229)
Sans connexion = `disconnected`. Badge écrit (jamais la couleur seule) :

| `status` | Badge | Détail | Gestes |
|---|---|---|---|
| aucune, `disconnected` | Non connecté | scopes lus + mentions ; date si `disconnectedAt` | Connecter |
| `connected` | Connecté | chaîne (`externalDisplayName`, sinon `externalHandle`), `lastSyncedAt` ou « première en cours » ; `consecutiveFailures ≥ 1` : `detail.failures` (jamais `lastErrorCode`) | Actualiser, Déconnecter |
| `partial_scopes` | Connexion partielle | `missingScopes` en phrase (`scope.analytics`) | Actualiser, Reconnecter, Déconnecter |
| `reauth_required` | Reconnexion requise | texte | Reconnecter, Déconnecter |
| `revoked` | Accès retiré | purge sous 24 h (`06` §5.2) | Reconnecter |
| `external_unavailable` | YouTube indisponible | nouvel essai automatique | Déconnecter |
| `suspended_by_admin` | Connexion suspendue | aucune relance | Déconnecter |

- **Fournisseur** absent de `providers` ou `isEnabled = false` : ni Connecter ni Reconnecter, aucune erreur ; une connexion existante garde badge et sortie.
- **Scopes lus avant le bouton** (`06` §1.2 ; deux phrases fixes). `requestedScopes` de `oauth/start` hors de cette liste : **pas de redirection**, `failed`.
- **Mentions** (`06` §5.3, `D127`) : Conditions YouTube (`https://www.youtube.com/t/terms`), Règles Google (`https://policies.google.com/privacy`), autorisations (`https://security.google.com/settings/security/permissions`), `rel="noopener noreferrer"` ; phrase « jamais revendues ». « YouTube » en texte, aucun logo recréé.
- **Échec** de connecter, d'actualiser ou de déconnecter : `social.failed`, annoncé.
- **Actualiser** : `POST …/sync`, désactivé jusqu'à `nextAvailableAt` (l. 262), daté ; `rate_limited` : même texte sans date ; aucun sondage.
- **Déconnecter** : `Dialog`, focus sur « Garder la connexion » ; dit la purge sous 24 h et que `D63` ne bouge pas.
- **`oauth_status`** (`social-oauth-callback.ts` l. 30-49), lu puis retiré de l'adresse sans rechargement :

| Valeur | Clé `social.oauth.` | Ton |
|---|---|---|
| `connected` | `connected` (lien vers l'étape 4) | succès |
| `partial_scopes` | `partial` | avertissement |
| `cancelled` | `cancelled` | info |
| `external_account_already_linked`, `external_account_mismatch` | `linked` | erreur |
| `account_type_ineligible` | `ineligible` | erreur |
| `connection_limit_reached` | `limit` | erreur |
| `social_provider_disabled` | `disabled` | info |
| les huit autres | `retry` | erreur |

## 3. Panneau (`RG-CONF04` à `RG-CONF10`, `RG-CONF24`)
- **Quatre `role="switch"`** (pays, âge, genre, autres), cible ≥ 44 px, clavier, libellé « de votre audience », **état écrit**.
- **Geste** : le `PATCH` porte la seule dimension actionnée et `CURRENT_AUDIENCE_SHARING_LABEL_VERSION` (`SADT-3`). Sérialisé : `aria-disabled` pendant l'appel (le focus reste) ; l'état affiché est la réponse serveur.
- **États** : non partagé : Privé ; partagé et (saisie manuelle, `includesOfficialApi = false`, ou `apiAvailability = available`) : Partagé ; **`CL-C1`** : partagé, `includesOfficialApi` et autre disponibilité (`restricted_by_threshold`, `unavailable_by_api`, rien lu) : « Activé, en attente de données » (`permission_denied` ajoute `reason.permission`) ; **indisponible** : désactivé, raison neutre, si `capabilities.demographics` est faux (l. 123-127) **ou pour `audience_other` partout** (stocké, jamais projeté, `sad/modele.md` §3), donc sur YouTube aussi.
- **`CL-C2`** : bandeau `audience.sharing.private` tant qu'un relevé API existe (`apiAvailability ≠ null` sur pays, âge ou genre) et qu'**aucune** de ces dimensions n'a `includesOfficialApi` ; jamais d'activation automatique (`RG-CONF05`, `D116`). Fenêtre de 24 h après déconnexion acceptée (`EC-SAE-2-3`).
- **`RG-CONF09`** : `audience.sharing.f6` sous l'interrupteur pays, **ligne principale seule**, tant que le pays est privé ; neutre. **`RG-CONF10`** : « sans impact sur vos scores » dans l'introduction (texte seul, `EC-SAE-6`).
- **Erreur** : `audience.sharing.error` sous le panneau, annoncée ; interrupteur rendu à l'état serveur. Succès annoncé : libellé de la dimension + mot d'état (`state.on`, `state.off`).

## 4. Provenance (`RG-CONF02`, `D114`)
- **Composant** `apps/web/src/components/member/ui/ProvenanceMark.tsx` (créé en 06, repris en 07) et vue pure `provenance-view.ts`. Reçoit la source servie et le texte déjà composé ; ne déduit rien.
- **Icône `aria-hidden` + texte + date** : `declared` `ClockIcon` · `agent_observed` `BadgeCheckIcon` (existants) · `official_api` `RepeatIcon` · `official_api_stale` `HourglassIcon`, ton avertissement. Aucune icône ajoutée à `icons.ts`.
- **Texte** : `preview.figuresAt` (`{source} · chiffres au {date}`, gelée) ou `figuresUndated`, `{source}` = `preview.source.<code>`. **`EC-SAE-2-4`** : « chiffres au » remplace le « le » de `RG-CONF02` (aucune clé gelée réécrite).
- **Infobulle** côté marque sur `declared` et `official_api_stale` (`RUH` R1). Emplacements : aperçu (`creator-preview-view.ts` l. 460-466), profil ouvert marque, carte et sélection par leurs clés (`EC-SAE-2`).

## 5. Aperçu « après » (`EC-SAE-4`)
Aucune porte ne rend le chiffre officiel au créateur (`creator-projection.ts` l. 184-186). **Forme honnête, sans route ni migration** :
- ligne `official_api` ou `official_api_stale` : **aucune part exacte** (celles de la ligne et, pour la principale, `audienceShares` : ce seraient les parts saisies, présentées comme officielles) ; **les tranches de « avant » restent**, avec la provenance et `preview.official` (rôle de `preview.observed`) ;
- `declared`, `agent_observed` : inchangés ; dimension non servie : absente des deux onglets.
- Lit `figuresSource` tel que servi, ne recalcule aucune tranche. **`EC-SAE-2-5`** : sur une ligne `declared` connectée sans badge officiel, des parts saisies côtoient des tranches API ; source par dimension à rouvrir en `SAF`.

## 6. Marque (`RG-CONF11`, `D114`, `D101`)
- Une dimension non partagée se rend **comme une donnée jamais renseignée** : groupe non dessiné (`AudienceBlock`), sans tiret, sans « privé » ; une ligne sans audience n'a pas de diapositive (`D110`), sans le dire.
- Aucun `data-*`, classe, `aria-*` ni texte ne varie selon un refus.
- Provenance par ligne réseau (`NetworksSection`) depuis `figuresSource` et `figuresMeasuredAt` ; aucun handle, URL ni chiffre exact (`RG48`). `PhotoCard.tsx` intacte.
