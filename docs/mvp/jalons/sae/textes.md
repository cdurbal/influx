# SAE — Textes FR/EN (`expert-ux`, 2026-12-30)
> Clés nouvelles seulement, au chemin exact ; aucune clé existante réécrite. `{date}` est déjà formaté par l'appelant. `<terms>`, `<privacy>`, `<perms>` : liens riches. Version des libellés de consentement : **`sae-2026-12`**.

## `verification.json` (sous `social`)
| Clé | FR | EN |
|---|---|---|
| `title` | Connexion officielle YouTube | Official YouTube connection |
| `connect.cta` | Connecter YouTube (officiel) | Connect YouTube (official) |
| `connect.reconnect` | Reconnecter YouTube | Reconnect YouTube |
| `connect.intro` | Lecture seule. INFLUXX demande : | Read-only. INFLUXX asks to: |
| `scope.channel` | Lire votre chaîne : nom, abonnés, vidéos et leurs compteurs. | Read your channel: name, subscribers, videos and their counts. |
| `scope.analytics` | Lire les statistiques d'audience : pays, âge, genre. | Read audience statistics: country, age, gender. |
| `connect.never` | Aucune modification ni publication. Vos données YouTube ne sont ni revendues, ni utilisées pour de la publicité, ni transmises à d'autres services. | Nothing is changed or published. Your YouTube data is never resold, used for advertising or passed to other services. |
| `connect.legal` | En continuant, vous acceptez les <terms>Conditions d'utilisation de YouTube</terms> et les <privacy>Règles de confidentialité de Google</privacy>. Retirez l'accès ici (« Déconnecter ») ou sur la <perms>page des autorisations de votre compte Google</perms>. | By continuing, you accept the <terms>YouTube Terms of Service</terms> and the <privacy>Google Privacy Policy</privacy>. Remove access here (“Disconnect”) or on your <perms>Google account permissions page</perms>. |
| `failed` | L'action n'a pas abouti. Réessayez dans un instant. | The action failed. Try again shortly. |
| `loading` | Chargement de la connexion YouTube… | Loading the YouTube connection… |
| `retry` | État indisponible. Réessayer | Status unavailable. Retry |
| `state.none` | Non connecté | Not connected |
| `state.connected` | Connecté | Connected |
| `state.partial` | Connexion partielle | Partial connection |
| `state.reauth` | Reconnexion requise | Reconnection required |
| `state.revoked` | Accès retiré | Access removed |
| `state.unavailable` | YouTube indisponible | YouTube unavailable |
| `state.suspended` | Connexion suspendue | Connection suspended |
| `detail.connected` | Chaîne : {channel}. Dernière synchronisation : {date}. | Channel: {channel}. Last sync: {date}. |
| `detail.first` | Chaîne : {channel}. Première synchronisation en cours. | Channel: {channel}. First sync in progress. |
| `detail.failures` | La dernière synchronisation a échoué ; nouvel essai automatique. | The last sync failed; retrying automatically. |
| `detail.partial` | L'autorisation « statistiques d'audience » manque : seuls les chiffres publics sont lus. Reconnectez-vous. | The “audience statistics” permission is missing: only public figures are read. Reconnect. |
| `detail.reauth` | Google demande une nouvelle autorisation. Reconnectez YouTube pour reprendre. | Google requires a new authorization. Reconnect YouTube to resume. |
| `detail.revoked` | Accès retiré côté Google. Les données YouTube sont supprimées sous 24 heures. | Access removed on Google's side. YouTube data is deleted within 24 hours. |
| `detail.unavailable` | YouTube ne répond pas. Nouvel essai automatique. | YouTube is not responding. Retrying automatically. |
| `detail.suspended` | INFLUXX a suspendu cette connexion ; elle ne peut pas être relancée. | INFLUXX has suspended this connection; it cannot be restarted. |
| `detail.disconnected` | Déconnecté le {date}. | Disconnected on {date}. |
| `refresh.cta` | Actualiser | Refresh |
| `refresh.queued` | Actualisation demandée : mise à jour dans quelques minutes. | Refresh requested: update within a few minutes. |
| `refresh.next` | Prochaine actualisation possible le {date}. | Next refresh available on {date}. |
| `disconnect.cta` | Déconnecter | Disconnect |
| `disconnect.title` | Déconnecter YouTube ? | Disconnect YouTube? |
| `disconnect.body` | INFLUXX cesse de lire votre chaîne et supprime les données YouTube importées sous 24 heures. Les marques ne voient plus les chiffres officiels ; vos chiffres déclarés les remplacent. Vos préférences de communication ne changent pas. | INFLUXX stops reading your channel and deletes imported YouTube data within 24 hours. Brands no longer see the official figures; your declared ones replace them. Your communication preferences do not change. |
| `disconnect.confirm` | Déconnecter YouTube | Disconnect YouTube |
| `disconnect.keep` | Garder la connexion | Keep the connection |
| `oauth.connected` | YouTube est connecté. Vos données d'audience restent privées tant que vous ne choisissez pas de les partager. | YouTube is connected. Your audience data stays private until you choose to share it. |
| `oauth.share` | Choisir ce que je partage | Choose what I share |
| `oauth.partial` | YouTube est connecté en partie : l'autorisation « statistiques d'audience » n'a pas été accordée. | YouTube is partly connected: the “audience statistics” permission was not granted. |
| `oauth.cancelled` | Connexion annulée : rien n'a changé. | Connection cancelled: nothing changed. |
| `oauth.linked` | Cette chaîne ne peut pas être liée à ce réseau. Choisissez la chaîne de ce compte. | This channel cannot be linked to this network. Choose this account's channel. |
| `oauth.ineligible` | Ce type de chaîne ne peut pas être connecté. | This type of channel cannot be connected. |
| `oauth.limit` | Le nombre maximal de connexions est atteint. | The maximum number of connections is reached. |
| `oauth.disabled` | La connexion à YouTube n'est pas disponible pour l'instant. | Connecting to YouTube is not available right now. |
| `oauth.retry` | La connexion n'a pas abouti. Réessayez dans quelques minutes. | The connection failed. Try again in a few minutes. |

## `creator-profile.json`
| Clé | FR | EN |
|---|---|---|
| `preview.source.official_api` | Synchronisés via l'API officielle | Synced via the official API |
| `preview.source.official_api_stale` | Synchronisation à actualiser | Sync to refresh |
| `figures.source.official_api` | Source : synchronisé via l'API officielle | Source: synced via the official API |
| `figures.source.official_api_stale` | Source : synchronisation à actualiser | Source: sync to refresh |
| `preview.official` | Chiffres exacts synchronisés via l'API officielle : ils ne s'affichent pas dans cet aperçu. | Exact figures synced via the official API are not shown in this preview. |
| `audience.sharing.title` | Ce que les marques voient de votre audience | What brands see of your audience |
| `audience.sharing.intro` | Chaque choix est indépendant, immédiat et retirable à tout moment. Il n'a aucun impact sur vos scores. | Each choice is independent, immediate and can be withdrawn at any time. It has no impact on your scores. |
| `audience.sharing.private` | Données démographiques YouTube importées en mode privé : choisissez ce que vous souhaitez partager avec les marques. | YouTube demographic data was imported in private mode: choose what you want to share with brands. |
| `audience.sharing.country` | Répartition par pays de votre audience | Country breakdown of your audience |
| `audience.sharing.age` | Tranches d'âge de votre audience (18 ans et plus) | Age ranges of your audience (18 and over) |
| `audience.sharing.gender` | Répartition par genre de votre audience | Gender breakdown of your audience |
| `audience.sharing.other` | Autres données démographiques de votre audience | Other demographic data of your audience |
| `audience.sharing.state.on` | Partagé avec les marques | Shared with brands |
| `audience.sharing.state.off` | Privé : non affiché aux marques | Private: not shown to brands |
| `audience.sharing.state.pending` | Activé : en attente de données disponibles sur ce réseau | On: waiting for data available on this network |
| `audience.sharing.announce` | {label} : {state} | {label}: {state} |
| `audience.sharing.reason.notOffered` | Ce réseau ne fournit pas cette donnée pour l'instant. | This network does not provide this data for now. |
| `audience.sharing.reason.permission` | L'autorisation « statistiques d'audience » manque : reconnectez YouTube. | The “audience statistics” permission is missing: reconnect YouTube. |
| `audience.sharing.f6` | Sans partage du pays de votre compte principal, votre profil n'apparaît pas quand une marque filtre par pays d'audience ; il reste trouvable par vos thématiques, réseaux, abonnés et langues. | Without sharing your main account's country, your profile does not appear when a brand filters by audience country; it stays findable by your topics, networks, followers and languages. |
| `audience.sharing.error` | Votre choix n'a pas été enregistré ; l'état affiché est celui de votre profil. Réessayez. | Your choice was not saved; the state shown is your profile's. Try again. |

## `creator-search.json`
| Clé | FR | EN |
|---|---|---|
| `profile.provenance.label` | Origine des chiffres | Source of the figures |
| `profile.provenance.declared` | Chiffres saisis par le créateur, non vérifiés par INFLUXX à la date indiquée. | Figures entered by the creator, not verified by INFLUXX as of the date shown. |
| `profile.provenance.official_api_stale` | Dernière synchronisation officielle il y a plus de 30 jours : ces chiffres ont pu changer. | Last official sync over 30 days ago: these figures may have changed. |

## Porte juriste (`D34`)
Clés à valider avant `production` ; tout changement d'un libellé de consentement ajoute une version à `AUDIENCE_SHARING_LABEL_VERSIONS` (aucune retirée, `RG-CONF20`).
- **Provenance** (`RG-CONF02`) : `preview.source.official_api*`, `figures.source.official_api*`, `preview.official`, `profile.provenance.*`.
- **Consentement** (`RG-CONF05`, `RG-CONF24`, `RG-CONF09`, `RG-CONF10`) : `audience.sharing.*` sauf `error`.
- **Google et YouTube** (`06` §5.3, `D127`) : `connect.*`, `scope.*`, `disconnect.body`, `oauth.connected`.
