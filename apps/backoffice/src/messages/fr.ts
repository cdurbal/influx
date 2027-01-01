// Labels of the backoffice. D36 is open: French only, without next-intl (02 §8, 21 §4 J1-E).
// No literal text in JSX: moving to two languages will only replace this module. Sign-in, TOTP
// activation and recovery codes: 17b §3.14 (keys `bo.auth.*`, same wording).
// The option of queue 5 that confirms a decision without a new grant, as the agent reads it: the refusals
// that send him to it quote it, so the two never drift apart.
const NEW_REQUEST_NEEDED = "Sans suite en l’état : nouvelle demande à déposer";

export const messages = {
  metadata: {
    title: "INFLUXX — Backoffice",
  },
  brand: "INFLUXX — Espace interne",
  // 18 T13 (J9 commit 7): the 404 and error screens, a fixed text without any detail.
  errorPages: {
    notFoundTitle: "Cette page n’existe pas",
    notFoundBody:
      "L’adresse est peut-être incomplète, ou la page a été déplacée.",
    errorTitle: "Un problème est survenu",
    errorBody: "La page n’a pas pu s’afficher. Réessayez dans un instant.",
    retry: "Réessayer",
    home: "Revenir à l’accueil",
  },
  form: {
    required: "Ce champ est obligatoire.",
  },
  login: {
    title: "Connexion à l’espace interne INFLUXX",
    lead: "Réservé à l’équipe INFLUXX. Munissez-vous de votre application d’authentification.",
    emailLabel: "Adresse e-mail professionnelle",
    passwordLabel: "Mot de passe",
    totpLabel: "Code de l’application d’authentification (6 chiffres)",
    useRecoveryCode: "Utiliser un code de secours",
    recoveryLabel: "Code de secours (16 caractères)",
    recoveryHelp: "Majuscules, espaces et tirets sont indifférents.",
    useTotp: "Utiliser mon application d’authentification",
    submit: "Se connecter",
    submitBusy: "Connexion…",
    firstTime: "Première connexion ? Activez votre second facteur",
    errorGeneric:
      "Connexion impossible. Vérifiez votre adresse, votre mot de passe et votre code, puis réessayez. Si le problème persiste, contactez un administrateur INFLUXX.",
  },
  errors: {
    unavailable:
      "L’espace interne est momentanément indisponible. Réessayez dans quelques minutes.",
    totpFormat: "Le code comporte 6 chiffres.",
    recoveryFormat: "Un code de secours comporte 16 lettres et chiffres.",
  },
  enroll: {
    title: "Activer votre second facteur",
    lead: "L’accès à l’espace interne exige un code à 6 chiffres produit par une application d’authentification installée sur votre téléphone. Cette étape est obligatoire avant tout accès.",
    step: (current: number) => `Étape ${current} sur 3`,
    step1Title: "Confirmez votre identité",
    step1Submit: "Continuer",
    // The acceptance of a team invitation (15 RG99, J8 commit 7): the account is created here.
    invitationTitle: "Créez votre compte",
    invitationEmailHelp: "L’adresse à laquelle votre invitation a été émise.",
    firstNameLabel: "Prénom",
    firstNameHelp: "Affiché à vos collègues de l’équipe INFLUXX.",
    countryLabel: "Pays",
    countryPlaceholder: "Choisissez un pays",
    languageLabel: "Langue",
    newPasswordLabel: "Choisissez un mot de passe",
    toExisting:
      "Vous avez déjà un mot de passe INFLUXX ? Confirmez votre identité",
    toInvitation:
      "Première activation après une invitation ? Créez votre compte",
    errorGeneric:
      "Activation impossible. Vérifiez votre adresse et votre mot de passe, puis réessayez. Si le problème persiste, contactez un administrateur INFLUXX.",
    invitationInvalid:
      "Ce lien d’activation n’est plus valable : il a déjà servi ou date de plus de 72 heures. Demandez une nouvelle invitation à un administrateur INFLUXX.",
    step2Title: "Associez votre application",
    step2Scan: "Scannez ce code QR avec votre application d’authentification.",
    step2QrAlt: "Code QR d’activation du second facteur INFLUXX",
    step2Manual:
      "Impossible de scanner ? Saisissez cette clé dans l’application :",
    step2CodeLabel: "Code à 6 chiffres affiché par l’application",
    step2PasswordLabel: "Mot de passe",
    step2PasswordWhy:
      "Ressaisissez votre mot de passe : tant que le second facteur n’est pas activé, aucune session n’est ouverte, et votre mot de passe n’est pas conservé d’une étape à l’autre.",
    step2Submit: "Activer et me connecter",
    step2ErrorGeneric:
      "Activation impossible. Vérifiez le code affiché par l’application — il change toutes les 30 secondes — et votre mot de passe, puis réessayez.",
    step2Restarted:
      "Un nouveau code QR a été créé. Supprimez de votre application l’entrée INFLUXX ajoutée auparavant, puis scannez celui-ci.",
    restartStep1: "Revenir à l’étape 1 et créer un nouveau code QR",
    busy: "Activation…",
  },
  // 17b §3.14.d: the choice of a password (B-1), one message per refusal.
  password: {
    rules:
      "12 caractères au moins, sans autre contrainte : une phrase de plusieurs mots convient très bien.",
    errors: {
      too_short: "Choisissez un mot de passe d’au moins 12 caractères.",
      too_long:
        "Ce mot de passe est trop long : 72 octets au plus (un caractère accentué ou un emoji en compte plusieurs).",
      compromised:
        "Ce mot de passe figure dans des fuites de données connues. Choisissez-en un autre.",
      context:
        "Le mot de passe ne doit contenir ni la première partie de votre adresse e-mail, ni le mot « influx ».",
      check_unavailable:
        "Nous ne pouvons pas vérifier ce mot de passe pour le moment. Réessayez dans quelques minutes.",
    },
  },
  recoveryCodes: {
    title: "Vos 10 codes de secours",
    lead: "Chaque code permet une seule connexion si vous perdez l’accès à votre application d’authentification. Ils ne seront plus jamais affichés.",
    storage:
      "Conservez-les hors ligne : imprimés et rangés, ou dans un gestionnaire de mots de passe. Jamais dans un e-mail, une messagerie ou une capture d’écran.",
    alert:
      "Chaque utilisation d’un code de secours est signalée à tous les administrateurs.",
    listLabel: "Codes de secours",
    copy: "Copier les codes",
    copied: "Codes copiés.",
    print: "Imprimer",
    confirm: "J’ai conservé mes codes de secours en lieu sûr",
    continue: "Accéder à l’espace interne",
    leaveWarning:
      "Si vous quittez cette page, vos codes de secours ne pourront plus être affichés. Quitter quand même ?",
  },
  recoveryBanner: (remaining: number) =>
    `Vous êtes connecté avec un code de secours. Il vous en reste ${
      remaining === 0 ? "aucun" : String(remaining)
    }. Les actions qui demandent une confirmation d’identité sont indisponibles dans cette session : demandez à un administrateur de réinitialiser votre second facteur.`,
  session: {
    ended: "Votre session a pris fin. Reconnectez-vous.",
  },
  logout: {
    busy: "Déconnexion…",
    done: "Vous êtes déconnecté.",
    signInAgain: "Me reconnecter",
  },
  // ---------------------------------------------------------------------------------------------
  // J8 commit 9: the screens of the backoffice v0 (17b §2, §3.11 to §3.13, §3.14.e; 05 §K)
  // ---------------------------------------------------------------------------------------------
  // DS-10 (D73): the rail of 17b §1.2 and §1.7, its entries, then its sub-entries (D74).
  nav: {
    label: "Navigation principale",
    skip: "Aller au contenu",
    dashboard: "Tableau de bord",
    queues: "Files",
    brandReviewQueue: "Profils marque à valider",
    creatorReviewQueue: "Profils créateur à valider",
    portfolioQueue: "Visuels de portfolio à modérer",
    campaignReviewQueue: "Campagnes à valider",
    teamSelectionQueue: "Sélections par l’équipe",
    introductionQueue: "Mises en relation",
    reportsQueue: "Signalements",
    documentsQueue: "Documents à contrôler",
    directQueue: "Messages sans commercial",
    detectionsQueue: "Coordonnées détectées",
    eventAlerts: "Alertes d’événement",
    verificationCreators: "Vérifications créateurs",
    verificationBrands: "Vérifications marques",
    verificationDisputes: "Contestations",
    identifierChanges: "Identifiants modifiés",
    syncFailures: "Échecs de synchronisation",
    accounts: "Comptes",
    conversations: "Conversations",
    agentConversations: "Mes conversations",
    readingLog: "Journal des lectures",
    creatorSearch: "Créateurs",
    identifiedSearch: "Recherche de créateurs",
    deals: "Affaires",
    alerts: "Alertes",
    admin: "Administration",
    home: "Accueil",
    signups: "Inscrits",
    memberInvitations: "Invitations",
    dualControl: "Actions à valider",
    apollo: "Réglages Apollo",
    searchSettings: "Réglages de la recherche",
    registrySources: "Sources de registre",
    internalAccounts: "Comptes internes",
    health: "Santé technique",
    /** The sub-entries of « Files » as the mockup writes them in the rail; the breadcrumb keeps the names above. */
    rail: {
      brandReviewQueue: "Profils marque",
      creatorReviewQueue: "Profils créateur",
      portfolioQueue: "Visuels de portfolio",
      campaignReviewQueue: "Campagnes",
    },
  },
  /** Names of the queues, key `queue.<code>` of backoffice.queues (15 RG29); L2C: queue 1. */
  queue: {
    profiles_advertiser: "Profils marque à valider",
    profiles_creator: "Profils créateur à valider",
    portfolio_moderation: "Visuels de portfolio à modérer",
    campaigns: "Campagnes à valider",
    verification_creators: "Vérifications des créateurs",
    verification_brands: "Vérifications des marques",
    verification_disputes: "Contestations de badge",
    identity_change_review: "Identifiants modifiés à contrôler",
    team_selection: "Sélections par l’équipe INFLUXX",
    introductions: "Mises en relation à valider",
  },
  /** 17b §1.4 and §1.7: the head band, the rail, and the screen of a window too small. */
  shell: {
    name: "INFLUXX",
    product: "Backoffice",
    signOut: "Se déconnecter",
    /** The shell of RUC-04 (17b §1.7; E04): French alone (D36). */
    shortcuts: "Raccourcis",
    breadcrumb: "Fil d’Ariane",
    /** Read after the number of late entries, and in place of a zero: both hidden on screen (E04.1-CA07). */
    overdue: "hors délai",
    emptyQueue: "vide",
    navGroups: {
      profiles: "Profils et visuels",
      verifications: "Vérifications",
      campaigns: "Campagnes et sélections",
      matching: "Faire se rencontrer",
      operations: "Fonctionnement",
      controls: "Obligations et contrôles",
    },
    help: {
      title: "Raccourcis",
      rows: "Ligne suivante, précédente",
      openKey: "Entrée",
      open: "Ouvrir (prend en charge)",
      helpKey: "?",
      help: "Cette aide",
      close: "Fermer",
    },
    /** The environment, always written; the colour of the band is never alone (16 RG118). */
    environment: {
      production: "PRODUCTION",
      staging: "RECETTE",
      development: "LOCAL",
    },
    // after the environment word, in the band of the window too small (E19.1)
    afterEnvironment: (brand: string) => ` · ${brand}`,
    identity: (email: string, role: "agent" | "admin") =>
      `${email} · ${role === "admin" ? "administrateur" : "commercial"}`,
    workstationOnly: {
      title: "Le backoffice se consulte sur un poste de travail",
      body: "Cet écran demande une fenêtre d’au moins 768 px de large et 500 px de haut. Sur téléphone, seules la file des mises en relation et vos conversations s’ouvrent ; le reste se fait au poste de travail.",
      // RU-20 (E19.1; archives/jalons/ruc/modele-ux.md §7): what the message says of the page behind it
      unopened:
        "Aucune page n’est ouverte derrière ce message : rien n’est pris en charge, aucune lecture n’est enregistrée.",
      kept: "Votre page reste ouverte derrière ce message : votre saisie est conservée, ainsi que votre prise en charge éventuelle, jusqu’à son heure d’expiration. Agrandissez la fenêtre pour reprendre.",
    },
  },
  /**
   * 16 RG118 (D70): the permanent banner of every non-production backoffice, in words. Staging sends
   * for real, like production; development never does (the double, a redirect or nothing).
   */
  environmentBanner: (
    name: "development" | "staging",
    brevoMode: "disabled" | "redirect" | "live",
  ) =>
    name === "staging"
      ? "staging — envois réels"
      : `development — envois : ${
          brevoMode === "redirect"
            ? "redirigés vers les adresses internes"
            : brevoMode === "disabled"
              ? "désactivés"
              : "réels"
        }`,
  /** 15 RG107, CA71: the permanent banner while there are not two distinct active admins. */
  peerControlBanner:
    "Contrôle par les pairs indisponible — les actions sensibles sont confirmées en mode différé.",
  common: {
    loading: "Chargement…",
    retry: "Réessayer",
    cancel: "Annuler",
    copy: "Copier le lien",
    copied: "Lien copié.",
    none: "—",
    reason: "Motif",
    reasonPlaceholder: "Choisissez un motif",
    note: "Commentaire interne (facultatif, 500 caractères au plus)",
    send: "Enregistrer",
    busy: "Enregistrement…",
    next: "Page suivante",
    first: "Première page",
    adminOnly:
      "Réservé à un administrateur : l’action n’est pas proposée à un commercial, et une tentative par un autre chemin est refusée et enregistrée.",
    keys: "‹j›/‹k› ligne suivante/précédente · ‹Entrée› ouvrir la fiche",
  },
  /** One message per answer of apps/api (02 §9.2): never the technical message. */
  failure: {
    forbidden:
      "Vous n’avez pas le droit d’effectuer cette action. La tentative a été enregistrée. Rôle requis : administrateur.",
    notFound: "Cet élément n’existe pas ou n’est plus disponible.",
    conflict:
      "Cette action n’est plus possible dans l’état actuel de l’élément.",
    rateLimited:
      "Trop de recherches partielles en peu de temps (20 par quart d’heure). Patientez quelques minutes.",
    validation: "Certaines valeurs ont été refusées. Vérifiez la saisie.",
    unavailable:
      "Le service ne répond pas pour le moment. Rien n’a été modifié. Réessayez dans quelques minutes.",
  },
  /** L4E-07 (13 RG63, RG64): the withdrawal of an INFLUXX proposal and the authorisation of a renewal, with their reason. */
  proposalAct: {
    cancel: "Annuler",
    reasonRequired: "(obligatoire)",
    withdraw: {
      button: "Retirer la proposition",
      title: "Retirer cette proposition ?",
      lead: "La proposition n’est plus proposée aux deux parties. Celle qui avait déjà accepté lit seulement que la mise en relation est retirée, sans autre détail. Votre motif reste dans le dossier et n’est jamais communiqué. Cette action est définitive.",
      label: "Motif du retrait",
      confirm: "Retirer la proposition",
      busy: "Retrait en cours…",
      done: "Proposition retirée. La partie qui avait accepté lit seulement que la mise en relation est retirée, sans motif.",
      notFound:
        "Cette proposition n’existe pas ou vous n’en êtes pas responsable : elle n’a pas été retirée.",
      conflict:
        "Cette proposition ne peut plus être retirée : elle est déjà révélée ou n’est plus validée. Rien n’a été modifié.",
      revealed:
        "Les identités sont révélées : la proposition ne peut plus être retirée.",
      withdrawnAt: (day: string | null, reason: string) =>
        `Proposition retirée${day === null ? "" : ` le ${day}`}. Motif : ${reason}`,
    },
    renewal: {
      button: "Autoriser",
      buttonFor: (alias: string) => `Autoriser un renouvellement pour ${alias}`,
      title: "Autoriser un renouvellement ?",
      lead: "Une nouvelle proposition de ce créateur pourra être envoyée sur cette campagne, une seule fois. Votre motif et votre nom sont journalisés ; ni la marque ni le créateur ne les lisent.",
      label: "Motif de l’autorisation",
      confirm: "Autoriser le renouvellement",
      busy: "Autorisation en cours…",
      done: (alias: string) =>
        `Renouvellement autorisé pour ${alias} : une nouvelle proposition est possible.`,
      notFound:
        "Ce refus n’existe plus, ou vous n’avez pas le droit de l’autoriser. Rien n’a été modifié.",
      conflict:
        "Un renouvellement est déjà autorisé, ou une proposition est déjà en cours pour ce créateur sur cette campagne. Rien n’a été modifié.",
    },
  },
  reauth: {
    title: "Confirmez votre identité",
    lead: "Cette action demande votre mot de passe et un code de votre application d’authentification.",
    passwordLabel: "Mot de passe",
    codeLabel: "Code de l’application d’authentification (6 chiffres)",
    submit: "Confirmer et poursuivre",
    busy: "Confirmation…",
    generic:
      "Confirmation impossible. Vérifiez votre mot de passe et votre code, puis réessayez.",
    recoverySession:
      "Cette action n’est pas disponible dans une session ouverte avec un code de secours. Demandez à un administrateur de réinitialiser votre second facteur.",
    revoked:
      "Votre session a été fermée après plusieurs échecs de confirmation d’identité. Reconnectez-vous.",
  },
  roles: {
    advertiser: "Marque",
    creator: "Créateur",
    agent: "Commercial",
    admin: "Administrateur",
  },
  declaredStatus: { individual: "Particulier", business: "Professionnel" },
  accountStatus: {
    active: "actif",
    suspended: "suspendu",
    deleted: "supprimé",
  },
  languages: { fr: "français", en: "anglais" },
  destinations: { brevo: "Brevo", apollo: "Apollo" },
  syncState: {
    synced: "synchronisé",
    pending: "en attente",
    not_attempted: "non tenté",
    skipped: "cas normal",
    failed: "échec",
  },
  /** 05 RG99: the cause in plain words, never a code. */
  syncCause: {
    synced: "Synchronisé",
    waiting: "En file d’attente",
    retry_scheduled: "Nouvelle tentative prévue",
    not_attempted: "Aucune tentative enregistrée",
    no_consent: "Pas de consentement marketing : non envoyé, c’est normal",
    out_of_apollo_scope_individual: "Particulier hors du périmètre Apollo",
    out_of_apollo_scope: "Hors du périmètre Apollo réglé",
    country_excluded: "Pays exclu de la prospection Apollo",
    country_not_validated:
      "Pays non validé pour Apollo (avant l’exclusion par liste)",
    prospection_opposed: "Opposition à la prospection",
    email_not_verified: "Adresse non vérifiée",
    company_not_identified: "Entreprise non identifiée",
    account_not_active: "Compte inactif",
    non_production: "Environnement de test : aucun envoi réel",
    configuration_missing: "Incident : réglage manquant",
    other_normal_case: "Autre cas normal",
    address_refused: "Adresse refusée par le service",
    quota_exceeded: "Quota journalier dépassé",
    service_unavailable: "Service indisponible",
    data_refused_by_check: "Donnée refusée par un contrôle",
    provider_response_invalid: "Réponse du service illisible",
    other_failure: "Autre échec",
    access_key_refused: "Clé d’accès refusée par le service",
  },
  /** 05 RG160 point 4, RG164: the setting at fault is named, never its value. */
  syncSetting: {
    brevo_list_advertisers: "liste Brevo des annonceurs",
    brevo_list_creators: "liste Brevo des créateurs",
    brevo_template: "modèle d’e-mail Brevo",
    apollo_settings: "réglages Apollo",
    apollo_credentials: "clé d’accès Apollo",
  },
  /** The cause with its setting: « Incident : réglage manquant — liste Brevo des créateurs ». */
  syncCauseWithSetting: (cause: string, setting: string) =>
    `${cause} — ${setting}`,
  consentSource: {
    signup_form: "inscription",
    account_settings: "mon compte",
    brevo_webhook: "désinscription Brevo",
    apollo_optout: "opposition Apollo",
    backoffice: "espace interne",
    data_request: "demande « mes données »",
  },
  heardFrom: {
    online_search: "recherche en ligne",
    social_media: "réseaux sociaux",
    word_of_mouth: "bouche-à-oreille",
    influx_salesperson: "commercial INFLUXX",
    event: "événement",
    other: "autre",
  },
  browserFamily: {
    chrome: "Chrome",
    edge: "Edge",
    firefox: "Firefox",
    safari: "Safari",
    samsung_internet: "Samsung Internet",
    opera: "Opera",
    instagram: "le navigateur d’Instagram",
    facebook: "le navigateur de Facebook",
    tiktok: "le navigateur de TikTok",
  } as Readonly<Record<string, string>>,
  browserSystem: {
    windows: "Windows",
    macos: "macOS",
    ios: "iOS",
    android: "Android",
    linux: "Linux",
    chromeos: "ChromeOS",
  } as Readonly<Record<string, string>>,
  browser: (family: string, system: string) => `${family} sur ${system}`,
  browserUnidentified: "un navigateur non identifié",
  /** E04.1, the dashboard (docs/mvp/jalons/ruj; D109): the words of the mockup, French alone (D36). */
  home: {
    title: "Tableau de bord",
    stoppedAt: "Arrêté à",
    refresh: "Actualiser",
    refreshed: (time: string, changes: string) =>
      `Tableau de bord actualisé à ${time} : ${changes}`,
    unchanged: "aucun changement.",
    newEntry: (queue: string) => `une nouvelle entrée dans ${queue}.`,
    changedFiles: (count: number) =>
      `${count} ${count > 1 ? "files ont" : "file a"} changé.`,
    refreshFailed: (time: string) =>
      `Actualisation impossible. Les chiffres affichés sont ceux de ${time}.`,
    attention: {
      title: "À traiter maintenant",
      late: (count: number) =>
        `${count} entrée${count > 1 ? "s" : ""} hors délai`,
      claims: (count: number) => `Mes prises en charge (${count})`,
      since: (age: string) => `depuis ${age}`,
      takenAt: (time: string) => `prise à ${time}`,
      calm: "Aucune entrée hors délai, aucune prise en charge en cours.",
      moreLate: "D’autres entrées hors délai dans les files.",
      moreClaims: "D’autres prises en charge dans les files.",
      unnamed: "Entrée sans nom",
      inQueue: (queue: string) => `· ${queue}`,
      error: "Les entrées à traiter n’ont pas pu être chargées.",
    },
    files: {
      title: "Files",
      tableLabel: "Compteurs des files",
      delay: (words: string) => `Délai de décision : ${words}`,
      delayException: (name: string, words: string) =>
        `, sauf ${name} : ${words}`,
      columns: {
        queue: "File",
        pending: "En attente",
        oldest: "Plus ancienne",
        overdue: "Hors délai",
        unclaimed: "Sans preneur",
      },
      names: {
        brandReviewQueue: "Profils marque à valider",
        creatorReviewQueue: "Profils créateur à valider",
        portfolioQueue: "Visuels de portfolio à modérer",
        verificationCreators: "Vérifications créateurs",
        verificationBrands: "Vérifications marques",
        verificationDisputes: "Contestations de badge",
        identifierChanges: "Identifiants modifiés",
        campaignReviewQueue: "Campagnes à valider",
        teamSelectionQueue: "Sélections par l’équipe",
        introductionQueue: "Mises en relation",
        syncFailures: "Échecs de synchronisation",
        dualControl: "Actions en attente de validation",
      },
      empty: "vide",
      none: "—",
    },
    alertsTitle: "Alertes",
    alertsCount: (total: number, groups: number) =>
      total === 1
        ? "Alertes · 1 alerte, en 1 groupe"
        : `Alertes · ${total}, en ${groups} groupe${groups > 1 ? "s" : ""}`,
    noAlert: "Aucune alerte ouverte.",
    alertsError: "Les alertes n’ont pas pu être chargées.",
    since: (age: string) => `depuis ${age}`,
    sinceDay: (day: string) => `depuis le ${day}`,
    security: "SÉCU",
    seeAccounts: (count: number) =>
      count > 1 ? `Voir les ${count} comptes` : "Voir le compte",
    moreAccounts: (count: number) => `et ${count} autre${count > 1 ? "s" : ""}`,
    unnamedAccount: "Compte sans nom",
    countersTitle: (day: string) => `Aujourd’hui · ${day}, jour UTC`,
    countersPending: "Aujourd’hui",
    countersError: "Les compteurs du jour n’ont pas pu être chargés.",
    signupsLabel: "Inscrits",
    signups: (total: number, advertisers: number, creators: number) =>
      `${total} · ${advertisers} marque${advertisers > 1 ? "s" : ""}, ${creators} créateur${creators > 1 ? "s" : ""}`,
    countriesLabel: "Principaux pays",
    countries: (list: string, others: number) =>
      `${list === "" ? "aucun" : list}${others > 0 ? ` · autres pays : ${others}` : ""}`,
    countryCount: (name: string, count: number) => `${name} ${count}`,
    brevoWithinHour: "Brevo en moins d’1 h",
    apolloWithin24Hours: "Apollo en moins de 24 h",
    share: (percent: number | null, synced: number, eligible: number) =>
      percent === null
        ? "aucun inscrit concerné"
        : `${percent} % (${synced} sur ${eligible})`,
    belowObjective: "sous l’objectif",
    belowObjectiveRead: ", sous l’objectif",
    failuresSeparator: " · ",
    failuresLabel: "Échecs à traiter",
    failures: (brevo: number, apollo: number) =>
      `Brevo ${brevo} · Apollo ${apollo}`,
    seeFailures: "Voir les échecs",
    /** PD6 (J8S-1; 03 §1.3, 15 RG9): the weekly review, a team discipline. */
    degraded: {
      title: "Revue hebdomadaire des confirmations en mode différé",
      lead: (weeks: number) =>
        `Actions confirmées seul par la personne qui les avait demandées, semaine par semaine, sur les ${weeks} dernières semaines. Ce contrôle est affaibli : relisez cette liste chaque semaine, en équipe.`,
      empty: (weeks: number) =>
        `Aucune confirmation en mode différé au cours des ${weeks} dernières semaines.`,
      week: (week: string, count: number) => {
        const [year = "", number = ""] = week.split("-W");
        return `Semaine ${Number(number)} de ${year} — ${count} confirmation${count > 1 ? "s" : ""}`;
      },
      line: (
        action: string,
        reason: string,
        name: string,
        requestedAt: string,
        confirmedAt: string,
        executed: boolean,
      ) =>
        `${action} (motif : ${reason}) — demandée par ${name} le ${requestedAt}, confirmée seule le ${confirmedAt}${executed ? ", exécutée" : ", non exécutée"}.`,
      open: "Ouvrir la demande",
      summary: (title: string, count: number) =>
        `${title} · ${count} confirmation${count > 1 ? "s" : ""}`,
      error: "La revue hebdomadaire n’a pas pu être chargée.",
    },
  },
  /** 05 RG104, CA62; 15 §F: an alert says what, how many and since when (never the colour alone). */
  alert: {
    cause: {
      configuration_missing: (
        destination: string,
        count: number,
        setting?: string,
      ) =>
        `Réglage manquant : ${setting ?? "inconnu"}. ${count} envoi${count > 1 ? "s" : ""} ${destination} en échec. Renseignez le réglage : les envois repartent seuls en moins de 15 minutes, ou rejouez-les.`,
      failures_past_delay: (destination: string, count: number) =>
        `${count} échec${count > 1 ? "s" : ""} ${destination} attend${count > 1 ? "ent" : ""} au-delà du délai de la file.`,
      access_key_refused: (destination: string, count: number) =>
        `La clé d’accès ${destination} est refusée. ${count} envoi${count > 1 ? "s" : ""} en attente. Vérifiez la clé dans la configuration.`,
      quota_exceeded: (destination: string, count: number) =>
        `Quota ${destination} dépassé. ${count} envoi${count > 1 ? "s" : ""} en attente.`,
      destination_down: (destination: string, count: number) =>
        `${destination} ne répond plus. ${count} envoi${count > 1 ? "s" : ""} en attente.`,
      queue_late: (destination: string, count: number) =>
        `File ${destination} en retard : ${count} envoi${count > 1 ? "s" : ""} hors délai sur 24 heures.`,
      unsubscribe_gap: (_destination: string, count: number) =>
        `Le dernier rapprochement Brevo a trouvé ${count} désinscription${count > 1 ? "s" : ""} non reçue${count > 1 ? "s" : ""} par le webhook.`,
      reconciliation_failed: () => "Le dernier rapprochement Brevo a échoué.",
      // AL21 (I-9): a creator search volume out of the ordinary, by account (the destination is empty)
      distinct_profiles_served: (_destination: string, count: number) =>
        `Volume anormal de recherche de créateurs : ${count} profil${count > 1 ? "s" : ""} distinct${count > 1 ? "s" : ""} servi${count > 1 ? "s" : ""} ou ouvert${count > 1 ? "s" : ""} par un compte sur 24 heures.`,
      rate_cap_share_hour: (_destination: string, count: number) =>
        `Recherche de créateurs : ${count} recherche${count > 1 ? "s" : ""} en une heure, le plafond horaire d’un compte est presque atteint.`,
      rate_cap_share_day: (_destination: string, count: number) =>
        `Recherche de créateurs : ${count} recherche${count > 1 ? "s" : ""} en 24 heures, le plafond quotidien d’un compte est presque atteint.`,
      rate_limited: (_destination: string, count: number) =>
        `Recherche de créateurs : ${count} refus pour débit dépassé (recherche ou ouverture de profil) en 24 heures.`,
      // AL21 (0326): the openings of a profile, CA45 (refinement), CA46 (probable scraping)
      open_cap_share_day: (_destination: string, count: number) =>
        `Recherche de créateurs : ${count} profil${count > 1 ? "s" : ""} ouvert${count > 1 ? "s" : ""} en 24 heures, le plafond quotidien d’ouvertures d’un compte est presque atteint.`,
      refinement: (_destination: string, count: number) =>
        `Affinage probable : ${count} recherches successives d’un compte ne variant que d’un filtre, dont plusieurs sous le seuil d’anonymat. Appelez la marque avant toute mesure.`,
      aspiration: (_destination: string, count: number) =>
        `Aspiration probable : ${count} profil${count > 1 ? "s" : ""} distinct${count > 1 ? "s" : ""} ouvert${count > 1 ? "s" : ""} en 24 heures par des comptes sans ajout à une sélection ni demande, dont celui-ci. Appelez la marque avant toute mesure.`,
      // AL65 (0331, CA60): the critical mass of the search is proposed, never applied; the count is the profiles
      thresholds_reached: (_destination: string, count: number) =>
        `Masse critique atteinte : ${count} profil${count > 1 ? "s" : ""} publié${count > 1 ? "s" : ""} et visible${count > 1 ? "s" : ""}. La recherche des marques reste fermée : l’ouvrir est une décision humaine, par un changement des réglages de la recherche confirmé par un autre administrateur.`,
      below_while_open: (_destination: string, count: number) =>
        `La recherche des marques est ouverte, mais les profils publiés et visibles (${count}) sont repassés sous le seuil de masse critique. Rien ne se ferme seul : décidez, dans les réglages de la recherche.`,
      counters_stale: () =>
        "Les compteurs de masse critique ne sont plus recalculés : les chiffres affichés sont ceux du dernier calcul réussi.",
      // AL22 (0331): the count is the share, in basis points, of the searches of the brand view blocked by k
      k_blocked_share: (_destination: string, count: number) =>
        `Recherches des marques bloquées par le seuil d’anonymat : ${Math.round(count / 100)} % des recherches de première page sur 7 jours.`,
      // AL23 (0330): the requests of queue 9 left open past their deadline
      selection_past_deadline: (_destination: string, count: number) =>
        `${count} demande${count > 1 ? "s" : ""} de sélection par l’équipe INFLUXX hors délai : prenez-${count > 1 ? "les" : "la"} en charge ou clôturez-${count > 1 ? "les" : "la"} avec un motif.`,
      // AL1 to AL3 (0421): queue 8, the introductions to review
      introduction_never_claimed: (_destination: string, count: number) =>
        `${count} mise${count > 1 ? "s" : ""} en relation jamais prise${count > 1 ? "s" : ""} en charge dans le délai cible.`,
      introduction_escalated: (_destination: string, count: number) =>
        `${count} mise${count > 1 ? "s" : ""} en relation hors délai depuis le seuil d’escalade : à répartir dans l’équipe.`,
      introduction_claim_orphaned: (_destination: string, count: number) =>
        `${count} prise${count > 1 ? "s" : ""} en charge de mise en relation échue${count > 1 ? "s" : ""} sans décision ni main rendue.`,
      // AL13 (12 RG61): an agent who read many threads; nothing is blocked, the weekly review decides
      read_volume_high: (_destination: string, count: number) =>
        `Un agent a lu ${count} conversations distinctes en 24 heures, au-delà du seuil. Rien n’est bloqué : regardez le classement des lectures.`,
      // AL74 (03 §5.3 X3): the nightly cross-check of the logged reads
      read_crosscheck_gap: (_destination: string, count: number) =>
        `Le contrôle croisé de la nuit a trouvé ${count} lecture${count > 1 ? "s" : ""} de conversation sans ligne au journal.`,
      read_crosscheck_direct: (_destination: string, count: number) =>
        `Le contrôle croisé de la nuit a trouvé ${count} lecture${count > 1 ? "s" : ""} directe${count > 1 ? "s" : ""} des messages, hors du journal.`,
      read_crosscheck_reset: () =>
        "Le contrôle croisé de la nuit n’a pas pu comparer les lectures : les statistiques de la base ont été remises à zéro.",
      read_crosscheck_unavailable: () =>
        "Le contrôle croisé de la nuit n’a pas pu mesurer les lectures de conversations.",
      // AL66, AL67, AL72 (SAI-07; jalons/sai/ecrans.md §3): the social connectors; the first word is the network, when named
      social_quota: (network: string, count: number) =>
        `Quota ${network === "" ? "d’un réseau social" : network} à ${count} % de la tranche courante.`,
      social_quota_saturated: (network: string) =>
        `Quota ${network === "" ? "d’un réseau social" : network} épuisé : pause jusqu’à la prochaine tranche.`,
      social_sync: (network: string, count: number) =>
        `Synchronisations ${network === "" ? "d’un réseau social" : network} : ${count} % en échec sur 60 min.`,
      social_sync_halted: (network: string, count: number) =>
        `Synchronisations ${network === "" ? "d’un réseau social" : network} interrompues après ${count} échecs de suite.`,
      social_stale: (_network: string, count: number) =>
        count > 1
          ? `${count} connexions sociales n’ont pas été synchronisées depuis plus de 25 jours.`
          : "Une connexion sociale n’a pas été synchronisée depuis plus de 25 jours.",
      // AL68 to AL71 (SAI-07): the events on a creator's connections; the record of the creator says the rest
      social_gap: () => "Écart entre chiffres déclarés et API officielle.",
      social_signal: () => "Signal statistique à examiner sur un compte.",
      social_unavailable: () =>
        "Compte indisponible chez le réseau : introuvable ou suspendu.",
      social_duplicate: () =>
        "Compte de réseau déjà rattaché à un autre créateur : bloqué.",
    } as Readonly<
      Record<
        string,
        (destination: string, count: number, setting?: string) => string
      >
    >,
    /** AL23: the queue of the requests; AL22 and AL65: the settings of the search, an administrator's. */
    openTeamSelection: "Ouvrir la file",
    openIntroductionQueue: "Ouvrir la file des mises en relation",
    openSearchSettings: "Réglages de la recherche",
    openReadRanking: "Ouvrir le classement des lectures",
    openReadingLog: "Ouvrir le journal des lectures",
    /** AL66, AL67, AL72: the health screen, an administrator's; AL68 to AL71: the social block of the record. */
    openHealth: "Ouvrir la santé technique",
    openRecord: "Ouvrir la fiche",
    openSignal: "Examiner le signal",
    line: (code: string, text: string, since: string | null) =>
      `Alerte ${code} — ${text}${since === null ? "" : ` (depuis le ${since})`}`,
    /**
     * B-7 (05 RG145; F0 8; jalons/ruj/modele-secu.md §2): the line, then the steps to follow, made of
     * gestures that exist: no other session nor factor is revoked from the backoffice before Lot 5.
     */
    newBrowser: {
      line: (name: string, browser: string) =>
        `Connexion de ${name} depuis un nouveau navigateur (${browser}).`,
      notMe: "Ce n’était pas moi",
      lead: (name: string, date: string, time: string, browser: string) =>
        `${name} s’est connecté le ${date} à ${time} depuis ${browser}, un navigateur jamais utilisé sur ce compte au cours des 30 derniers jours. Aucune mesure automatique n’a été prise.`,
      step1:
        "S’il ne s’agit pas de votre compte, vérifiez auprès de son titulaire, par téléphone ou en visioconférence, jamais par e-mail seul.",
      step2:
        "Si la connexion ne vient pas du titulaire, ou s’il reste injoignable, demandez sans attendre au fondateur de désactiver le compte : toutes ses sessions sont alors refusées.",
      step3:
        "Vous déconnecter ne ferme que votre propre session, jamais celle de l’autre navigateur.",
      close: "Fermer",
      unnamed: "Une personne sans prénom enregistré",
    },
    /** J8S-4 (15 RG101): an `admin` role granted, for the admins; the e-mail comes at Lot 5. */
    adminGrant: {
      body: (name: string, by: string) =>
        `${name} a reçu le rôle administrateur, attribué par ${by}. Si cette attribution n’était pas attendue, vérifiez-la auprès de ${by} et de la personne concernée.`,
      unknownGranter: "une personne non identifiée",
    },
  },
  accounts: {
    title: "Inscrits",
    lead: "Membres inscrits et état de leur synchronisation. L’ouverture d’une fiche est enregistrée à votre nom ; la liste ne s’exporte pas, quel que soit le rôle.",
    /** The line of the failures (E16.2-S02): the pairs in failure that the overview serves, then the way to their queue. */
    failuresLine: (count: number) =>
      `${count} ${count > 1 ? "échecs" : "échec"} de synchronisation à traiter.`,
    failuresOpen: "Ouvrir la file",
    filters: "Filtres des inscrits",
    role: "Rôle",
    country: "Pays",
    language: "Langue",
    declaredStatus: "Statut déclaré",
    consent: "Consentement",
    consentGranted: "accordé",
    consentWithdrawn: "retiré",
    all: "tous",
    allFeminine: "toutes",
    search: "Rechercher par adresse",
    searchPlaceholder: "Rechercher par adresse e-mail",
    searchHelp:
      "Une adresse complète : recherche exacte, non enregistrée. Un fragment de 3 caractères au moins : recherche partielle, enregistrée à votre nom (20 par quart d’heure). Le terme n’apparaît jamais dans l’adresse de la page.",
    searchInvalid:
      "Saisissez une adresse complète, ou un fragment de 3 caractères au moins, sans espace.",
    searchSubmit: "Chercher",
    reset: "Réinitialiser",
    /** After « · » in the line of the count (E16.2-S06); never the term itself (E16-Q15). */
    searchJournaled: "recherche partielle, enregistrée à votre nom",
    searchExact: "recherche exacte, non enregistrée",
    period: "Période d’inscription",
    periodSet: (words: string) => `Période d’inscription : ${words}`,
    periodInvalid: "La période doit commencer avant de finir.",
    /** The line over the table (E16.2-S06): the count when the list is on one page, no total otherwise (15 RG34). */
    count: (count: number) => `${count} ${count > 1 ? "inscrits" : "inscrit"}`,
    countFiltered: (count: number) =>
      `${count} ${count > 1 ? "inscrits" : "inscrit"}, filtres actifs`,
    countFor: (count: number, term: "exact" | "partial") =>
      `${count} ${count > 1 ? "inscrits" : "inscrit"} pour ${term === "exact" ? "cette adresse" : "ce fragment"}`,
    sortedByRecent: "les plus récents d’abord",
    recentFirst: "Les plus récents d’abord",
    columns: {
      member: "Inscrit",
      role: "Rôle",
      place: "Pays, langue",
      consent: "Consentement",
      brevo: "Brevo",
      apollo: "Apollo",
      owner: "Responsable",
      createdAt: "Inscription",
    },
    /** The mention under a name that is not the one of an active account (B §3), in words and without a colour. */
    /** What follows the role and the country in their cell, in the quiet tone: « · professionnel », « · français ». */
    aside: (words: string) => `· ${words}`,
    notActive: { suspended: "suspendu", deleted: "supprimé" },
    noProfile: "Sans profil",
    openRecord: "Ouvrir la fiche",
    /** « en file » for a line that waits (E16-Q11); the record keeps « en attente ». */
    syncPending: "en file",
    /** The cause of a normal case, short (E16-Q11); the long words stay on the record. */
    skippedCauses: {
      no_consent: "sans consentement",
      out_of_apollo_scope_individual: "particulier, hors Apollo",
      out_of_apollo_scope: "hors périmètre Apollo",
      country_excluded: "exclu par pays",
      country_not_validated: "pays non validé",
      prospection_opposed: "opposition",
      email_not_verified: "adresse non vérifiée",
      company_not_identified: "entreprise non identifiée",
      account_not_active: "compte inactif",
      non_production: "test, aucun envoi",
      other_normal_case: "cas normal",
    },
    empty: "Aucun inscrit ne correspond à ces filtres.",
    emptyNone: "Aucun inscrit pour le moment.",
    pageEmpty: "Cette page ne contient plus d’inscrit.",
    footMove: "ligne",
    footOpen: "ouvrir la fiche",
    error: "La liste n’a pas pu être chargée.",
    loading: "Chargement de la liste des inscrits…",
    unowned: "aucun",
  },
  /** The queue of the synchronisation failures (E21.1; proto-bo-admin `synchro`, `synchro-normaux`). */
  syncFailures: {
    title: "Échecs de synchronisation",
    toHandle: "à traiter",
    oldest: "plus ancien",
    noClaim: "· aucun verrou : le rejeu est sans doublon",
    toolbar: "Vues et filtres",
    views: "Vues",
    failuresView: "À traiter",
    normalView: "Cas normaux",
    destination: "Destination",
    cause: "Cause",
    all: "toutes",
    failuresRegion: "Échecs à traiter",
    failuresTable: "Envois en échec",
    normalTable: "Envois qui ne partent pas",
    selectionGroup: "Sélection",
    selectColumn: "Sélection",
    selectRow: (name: string) => `Sélectionner ${name}`,
    selectPair: (name: string, destination: string) =>
      `Sélectionner ${name}, ${destination}`,
    columns: {
      account: "Compte",
      destination: "Destination",
      cause: "Cause",
      attempts: "Tentatives",
      last: "Dernière",
      reason: "Raison",
    },
    normalLead:
      "Ces inscrits ne sont pas envoyés, et c’est voulu : ce ne sont pas des échecs.",
    normalNoReplay:
      "Aucun bouton de rejeu ici : ces lignes ne se rejouent pas.",
    servicesHint:
      "Beaucoup d’échecs d’un coup ? Un fournisseur ou un service peut être en cause :",
    empty: "Aucun échec à traiter.",
    emptyFiltered: "Aucun échec ne correspond à ces filtres.",
    emptyNormal: "Aucun cas normal.",
    reset: "Réinitialiser",
    error: "La file n’a pas pu être chargée.",
    loading: "Chargement de la file…",
  },
  replay: {
    selection: (pairs: number, cap: number) =>
      `${pairs} sélectionné${pairs > 1 ? "s" : ""} · ${cap} au plus par lot`,
    open: (pairs: number) => `Rejouer la sélection (${pairs})`,
    unit: (destination: string) => `Rejouer l’envoi ${destination}`,
    title: "Rejouer des envois en échec",
    preview: (pairs: number, accounts: number) =>
      `${pairs} envoi${pairs > 1 ? "s" : ""} en échec, pour ${accounts} inscrit${accounts > 1 ? "s" : ""}, ser${pairs > 1 ? "ont" : "a"} remis en file.`,
    overCap: (cap: number) =>
      `Au-delà de ${cap} envois, le surplus est refusé et listé : il se rejoue dans un second lot.`,
    reversibility:
      "Le rejeu est idempotent : il remet en file avec la même clé, sans doublon ni e-mail renvoyé. Il ne s’annule pas, et ne produit rien de plus qu’un envoi réussi.",
    noConsent:
      "Un inscrit sans consentement n’est jamais rejoué : son consentement futur déclenchera l’envoi.",
    confirm: "Confirmer le rejeu",
    busy: "Rejeu…",
    close: "Fermer le compte rendu et actualiser",
    report: (requeued: number, ignored: number, refused: number) =>
      `${requeued} envoi${requeued > 1 ? "s" : ""} remis en file, ${ignored} ignoré${ignored > 1 ? "s" : ""}, ${refused} refusé${refused > 1 ? "s" : ""}. Aucun doublon, aucun e-mail renvoyé.`,
    reasons: {
      provider_recovered: "Le service est rétabli",
      configuration_fixed: "La configuration est corrigée",
      data_corrected: "La donnée est corrigée",
      quota_restored: "Le quota est rétabli",
      transient_failure: "Échec passager",
    },
    outcome: {
      requeued: "remis en file",
      already_in_progress: "déjà en cours de traitement",
      already_synced: "déjà synchronisé",
      no_consent: "sans consentement : non rejoué, c’est normal",
      normal_case: "cas normal : rien à rejouer",
      nothing_to_replay: "aucun échec à rejouer",
      over_cap: "au-delà du plafond : à rejouer dans un autre lot",
    },
    outcomeLine: (destination: string, outcome: string) =>
      `${destination} : ${outcome}`,
  },
  account: {
    title: "Fiche d’inscrit",
    back: "Retour à la liste",
    journaled: "Consultation enregistrée à votre nom.",
    identity: "Identité",
    email: "Adresse e-mail",
    emailStatus: {
      unknown: "délivrabilité inconnue",
      deliverable: "délivrable",
      undeliverable:
        "injoignable : le compte est inaccessible, seul un administrateur peut corriger l’adresse",
    },
    companyName: "Raison sociale",
    role: "Rôle",
    status: "État du compte",
    country: "Pays",
    language: "Langue",
    declaredStatus: "Statut déclaré",
    createdAt: "Inscription",
    lastSeenAt: "Dernière activité",
    consent: "Consentement marketing",
    consentValue: (granted: boolean, at: string, source: string) =>
      `${granted ? "accordé" : "retiré"} le ${at} (${source})`,
    noConsent: "aucun choix enregistré",
    source: "Source d’acquisition",
    sourceInvitation: "invitation d’un commercial",
    sourceDirect: "inscription directe",
    utm: (source: string, medium: string, campaign: string) =>
      `UTM : ${source} / ${medium} / ${campaign}`,
    referrer: (domain: string) => `Site d’origine : ${domain}`,
    heardFrom: (answer: string) => `A connu INFLUXX par : ${answer}`,
    sync: "Synchronisation",
    lastAttempt: (at: string) => `Dernière tentative le ${at}`,
    retryAt: (at: string) => `Nouvelle tentative prévue le ${at}`,
    noReplay:
      "Pas de rejeu : ce n’est pas un échec. Un consentement futur déclenchera l’envoi.",
    owner: "Commercial responsable",
    ownerSince: (name: string, from: string, to: string | null) =>
      to === null
        ? `${name}, depuis le ${from}`
        : `${name}, du ${from} au ${to}`,
    unnamed: "sans prénom",
    /** RUK-02 (E06.1-S28 to S31; proto-bo-fiche-compte.html, state `corriger`): the folds of the rare gestures. */
    correction: "Corriger statut, pays ou langue",
    correctionsLead:
      "Avec un motif. La correction est enregistrée et transmise à Brevo et Apollo.",
    correctionsReasons: {
      member_request: "Demande du membre",
      signup_error: "Erreur à l’inscription",
      document_check: "Contrôle d’un document",
      data_quality: "Qualité des données",
    },
    languageOfAccount: "Langue du compte",
    commentOptional: "Commentaire interne (facultatif)",
    correctionSubmit: "Enregistrer la correction",
    reasonMissing: "Choisissez un motif.",
    corrected: "Correction enregistrée.",
    nothingChanged: "Aucune valeur n’a changé : rien n’a été enregistré.",
    personalData: "Données personnelles",
    noDataRequestLine: "Demandes « mes données » : aucune.",
    adminReserved: "Réservé aux administrateurs",
    roleChange: "Changer le rôle : créateur vers marque",
    roleChangeLead:
      "Irréversible. Double validation par un autre administrateur, ou confirmation différée s’il n’y en a pas.",
    legalName: "Raison sociale de la nouvelle marque",
    legalNameInvalid: "2 à 120 caractères.",
    roleChangeReasons: {
      member_request: "Demande du membre",
      signup_error: "Erreur à l’inscription",
    },
    requestDualControl: "Demander la double validation",
    suppression: "Lever une désinscription Brevo",
    suppressionLead:
      "Avec confirmation d’identité. La levée ne réabonne jamais seule : seul un consentement postérieur à la désinscription est renvoyé.",
    suppressionReasons: {
      member_request: "Demande du membre",
      complaint_misattributed: "Plainte attribuée par erreur",
      provider_error: "Erreur du service",
    },
    suppressionSubmit: "Lever la désinscription",
    suppressionDone: (resync: boolean) =>
      resync
        ? "Désinscription levée. Le consentement postérieur est renvoyé à Brevo."
        : "Désinscription levée. Le contact attend un nouveau consentement du membre.",
    suppressionNone: "Aucune désinscription enregistrée à lever.",
    dataRequests: "Demandes « mes données »",
    dataRequestType: { access: "Accès (export)", erasure: "Effacement" },
    dataRequestStatus: {
      received: "reçue",
      in_progress: "en cours",
      closed: "close",
    },
    dataRequestOutcome: {
      satisfaite: "satisfaite",
      satisfaite_partiellement: "satisfaite partiellement",
      refusee: "refusée",
      sans_objet: "sans objet",
      retiree_par_le_demandeur: "retirée par le demandeur",
    },
    dataRequestLine: (
      type: string,
      received: string,
      due: string,
      status: string,
    ) =>
      `${type} · reçue le ${received} · échéance légale le ${due} · ${status}`,
    dataRequestExecuted: (at: string) => `Exécutée le ${at}.`,
    dataRequestApproved: (at: string) =>
      `Exécution approuvée le ${at}, en attente du traitement.`,
    /** D72: an erasure authorised by the member alone, read-only; never an approval button. */
    dataRequestMemberErasure: (
      authorised: string,
      executed: string | null,
      brevo: string,
      apollo: string,
      closed: string | null,
    ) =>
      `Suppression demandée et confirmée par le membre (code frais) le ${authorised} · ${
        executed === null ? "en attente d’exécution" : `exécutée le ${executed}`
      } · Brevo ${brevo} · Apollo ${apollo} · ${
        closed === null ? "non close" : `close le ${closed}`
      }.`,
    dataRequestExport: (expires: string, downloads: number) =>
      `Export publié, disponible jusqu’au ${expires} · ${downloads} téléchargement${downloads > 1 ? "s" : ""}.`,
    dataRequestApprove: "Approuver l’exécution (double validation)",
    dataRequestAgent:
      "L’exécution est réservée à un administrateur, en double validation et avec confirmation d’identité.",
    dataRequestClosing:
      "La demande ne peut être close qu’après la confirmation de Brevo.",
    history: "Historique",
    historyMore: "Événements plus anciens",
    error: "La fiche n’a pas pu être chargée.",
  },
  /** L4J-09 (12 RG148; 17b §3.5): « Écrire à ce membre » on the record of a member account. */
  accountDirect: {
    open: "Écrire à ce membre",
    panelTitle: "Écrire à ce membre",
    lead: "Ouvre un échange direct avec ce membre, hors campagne. Il le lit dans sa messagerie sous l’objet que vous saisissez et vous répond dans le fil. N’y mettez ni adresse e-mail, ni numéro de téléphone, ni montant.",
    subjectLabel: "Objet de l’échange",
    subjectHelp: (min: number, max: number) =>
      `Entre ${min} et ${max} caractères. Le membre le lit tel quel.`,
    problem: {
      tooShort: (min: number, max: number) =>
        `L’objet doit comporter entre ${min} et ${max} caractères.`,
      tooLong: (max: number, length: number) =>
        `L’objet est trop long : ${length} caractères pour ${max} au plus.`,
    },
    confirm: "Ouvrir l’échange",
    busy: "Ouverture en cours",
    created: "L’échange direct est ouvert avec ce membre.",
    existing:
      "Un échange direct est déjà ouvert avec ce membre : c’est celui-ci. Rien n’a été écrit.",
    openThread: "Ouvrir le fil de l’échange",
    refused: {
      account_not_active:
        "Le compte de ce membre n’est pas actif : l’échange ne peut pas être ouvert.",
      direct_exchange_open:
        "Un échange direct de ce membre est déjà ouvert : ouvrez-le depuis la liste des conversations.",
      direct_exchange_retry:
        "L’échange n’a pas pu être ouvert à cet instant. Réessayez.",
      subject_invalid:
        "L’objet a été refusé : il doit comporter entre 3 et 80 caractères.",
    } as Readonly<Record<string, string>>,
    rate: "Trop de demandes en peu de temps. Réessayez dans un instant.",
    failed: "L’échange n’a pas été ouvert. Rien n’a été modifié.",
  },
  /**
   * RUK-01 (E06.1; proto-bo-fiche-compte.html, states `marque`, `calme`; jalons/ruk/modele-po.md, modele-ux.md): the
   * words of the record in the layout of the mockup. The texts of the mockup word for word; those it does not give,
   * from P and B; the frozen keys of S stay where they were (`account`, `accountBrand`).
   */
  accountRecord: {
    sideLabel: "Propriétés du compte",
    loading: "Chargement de la fiche…",
    accountState: {
      active: "Compte actif",
      suspended: "Compte suspendu",
      deleted: "Compte supprimé",
    },
    suspendedSince: (date: string) => `Compte suspendu depuis le ${date}.`,
    deletedOn: (date: string) =>
      `Compte supprimé le ${date} : les affaires, mises en relation et le registre sont conservés sous forme pseudonymisée.`,
    meta: {
      language: (language: string) => `compte en ${language}`,
      signedUp: (date: string) => `inscription le ${date}`,
      lastSeen: (at: string) => `dernière activité le ${at}`,
      owner: (name: string) => `responsable : ${name}`,
      you: (name: string) => `${name} (vous)`,
    },
    /** RUK-03 (E06.2-S13): under « invitation d'un commercial ». */
    invitedBy: (name: string | null, date: string) =>
      name === null ? `le ${date}` : `${name}, le ${date}`,
    publicPage: "Voir la page publique",
    publicPageShort: "Page publique",
    draft: {
      open: "Créer un brouillon de campagne",
      openShort: "Créer un brouillon",
    },
    newTab: "(nouvel onglet)",
    todo: {
      title: "À traiter",
      label: "Entrées de file ouvertes du compte",
      since: (at: string) => `depuis le ${at}`,
      due: (at: string) => `échéance le ${at}`,
      late: "Hors délai",
      heldBy: (name: string) => `En cours — ${name}`,
      free: "libre",
      unnamed: "un agent",
      more: "D’autres entrées de ce compte attendent dans les files.",
      allClear:
        "Rien à traiter pour ce compte : aucune entrée de file ouverte, aucun badge à renouveler dans les 30 jours.",
      heldByCaller:
        "Vous êtes le responsable de ce compte : ses entrées de file sont traitées par un autre commercial.",
      error: "Les entrées de file de ce compte n’ont pas pu être lues.",
    },
    profile: {
      state: "État",
      completeness: "Complétude",
      changed: "Modifié depuis la validation",
      changedNone: "aucun champ",
      pendingChange: (state: string) => `${state} · modification en attente`,
      decisions: "Décisions",
      published: "a publié le profil.",
      rejected: (reason: string) => `a refusé le profil : ${reason}.`,
      late: "(décision après l’échéance)",
      unset: "non renseigné",
    },
    campaigns: {
      title: "Campagnes",
      tableLabel: "Campagnes du compte",
      columns: {
        campaign: "Campagne",
        state: "État",
        language: "Langue",
        updated: "Modifiée le",
      },
      untitled: "Sans titre",
      empty: "Aucune campagne pour cette marque.",
      more: "Seules les campagnes les plus récentes sont listées.",
      error: "Les campagnes de la marque n’ont pas pu être lues.",
      statuses: {
        draft: "Brouillon",
        pending_review: "En validation",
        published: "Publiée",
        paused: "En pause",
        closed: "Close",
        rejected: "Refusée",
      } as Readonly<Record<string, string>>,
    },
    activity: {
      title: "Activité",
      empty: "Aucune activité.",
      today: "Aujourd’hui",
      brand: "La marque",
      creator: "Le créateur",
      unnamedAgent: "Un agent",
      reads: "Consultations de la fiche",
      readsLine: (name: string, count: number) => `${name} (${count})`,
      /** One sentence per closed code of the register; `actor` follows the actor, `alone` stands without one. */
      events: {
        "lead.created": { actor: "a créé son compte.", alone: "Compte créé." },
        "lead.updated": {
          actor: "a mis à jour le contact.",
          alone: "Contact mis à jour pour Brevo et Apollo.",
        },
        "elevated.identity.complete_signup": {
          actor: "a terminé l’inscription.",
          alone: "Inscription terminée.",
        },
        "elevated.leads.drain_outbox": {
          actor: "a transmis le contact à Brevo et Apollo.",
          alone: "Contact transmis à Brevo et Apollo.",
        },
        "consent.granted": {
          actor: "a accordé le consentement marketing.",
          alone: "Consentement marketing accordé.",
        },
        "consent.revoked": {
          actor: "a retiré le consentement marketing.",
          alone: "Consentement marketing retiré.",
        },
        "email.changed": {
          actor: "a changé l’adresse e-mail.",
          alone: "Adresse e-mail changée.",
        },
        "account.email_corrected": {
          actor: "a corrigé l’adresse e-mail.",
          alone: "Adresse e-mail corrigée.",
        },
        "account.declared_status_changed": {
          actor: "a changé le statut déclaré.",
          alone: "Statut déclaré changé.",
        },
        "account.corrected": {
          actor: "a corrigé le compte.",
          alone: "Compte corrigé.",
        },
        "account.role_granted": {
          actor: "a attribué un rôle au compte.",
          alone: "Rôle attribué au compte.",
        },
        "account.role_revoked": {
          actor: "a retiré un rôle au compte.",
          alone: "Rôle retiré au compte.",
        },
        "account.anonymized": {
          actor: "a pseudonymisé le compte.",
          alone: "Compte pseudonymisé.",
        },
        "account.deleted": {
          actor: "a supprimé le compte.",
          alone: "Compte supprimé.",
        },
        "elevated.identity.verify_code": {
          actor: "a ouvert une session avec un code.",
          alone: "Session ouverte avec un code.",
        },
        "elevated.identity.member_reauthenticate": {
          actor: "a confirmé son identité.",
          alone: "Identité confirmée.",
        },
        "elevated.identity.member_email_change": {
          actor: "a demandé un changement d’adresse e-mail.",
          alone: "Changement d’adresse e-mail demandé.",
        },
        "auth.new_device": {
          actor: "a ouvert une session depuis un nouvel appareil.",
          alone: "Session ouverte depuis un nouvel appareil.",
        },
        "ownership.assigned": {
          actor: "a attribué le compte à un responsable.",
          alone: "Responsable attribué.",
        },
        "ownership.reassigned": {
          actor: "a changé le responsable du compte.",
          alone: "Responsable changé.",
        },
        "leads.suppression_lifted": {
          actor: "a levé une désinscription Brevo.",
          alone: "Désinscription Brevo levée.",
        },
        "backoffice.action_refused": {
          actor: "a tenté une action refusée.",
          alone: "Action refusée.",
        },
        "profiles.visual_read": {
          actor: "a consulté un visuel du portfolio.",
          alone: "Visuel du portfolio consulté.",
        },
      } as Readonly<Record<string, { actor: string; alone: string }>>,
      other: { actor: "a agi sur le compte.", alone: "Autre événement." },
    },
    account: { title: "Compte" },
    ownerSince: (date: string) => `depuis le ${date}`,
    owners: "Historique des responsables",
    contactHat: "Vue identifiée",
    rare: "Gestes rares",
    preview: {
      crumb: "Page publique",
      bannerTitle: "Page publique de la marque.",
      banner:
        "Aperçu ouvert depuis le backoffice : c’est ce que les créateurs lisent.",
      loading: "Chargement de l’aperçu…",
      unavailableTitle: "L’aperçu n’est pas disponible",
      unavailable:
        "Il se lit depuis la fiche, qui doit rester affichée dans son onglet. Ouvrez-la, puis réessayez.",
      retry: "Réessayer",
    },
  },
  /** L2C-18 (15 RG41 blocks 2 and 3, RG123; 17b §3.5): what the record of a brand adds. */
  accountBrand: {
    contactTitle: "Interlocuteur",
    contactMarkLabel: "visible des seuls rôles internes",
    contactLead:
      "Visible des rôles internes seuls. L’e-mail, le téléphone et le lien ne sont jamais montrés à un créateur ni à une marque (D46) : seuls le prénom et la fonction le sont, à l’ouverture d’une mise en relation. L’ouverture de cette fiche est enregistrée.",
    role: "Fonction",
    profileTitle: "Profil",
    status: "État du profil",
    completeness: "Complétude",
    changed: "Champs modifiés depuis la validation",
    changedNone: "aucun",
    decisionsEmpty: "Aucune décision n’a été prise sur ce profil.",
    decision: {
      published: (at: string, by: string) => `Publié le ${at} par ${by}`,
      rejected: (at: string, by: string, reason: string) =>
        `Refusé le ${at} par ${by} — motif : ${reason}`,
      late: " (décision après l’échéance)",
      unknownAgent: "un agent",
    },
    more: (count: number) =>
      `Seules les ${count} décisions les plus récentes sont affichées.`,
    masked:
      "Les messages envoyés à la marque et les commentaires internes des décisions ne sont pas repris sur cette fiche.",
  },
  /** L2G-17 (07 RG71, RG4; 17b §3.6 blocks 2 to 4; jalons/l2g/textes.md §4): what the record of a creator adds. */
  accountCreator: {
    networksTitle: "Réseaux et audience",
    markLabel: "chiffres exacts, visibles des seuls rôles internes",
    /** RUK-03 (E06.2-S01, C62): the mark of the legal name in the `h1`. */
    legalMarkLabel: "nom légal, visible des seuls rôles internes",
    /** RUK-03 (E06.2-S05; modele-ux.md §2; modele-secu.md §1, birth frozen by S): the logged read of a creator. */
    journaled:
      "Vue identifiée · nom légal et chiffres exacts · consultation enregistrée à votre nom",
    /** RUK-03 (E06.2-S03). */
    aliasLabel: "Alias public :",
    /** RUK-03 (E06.2-S07): the hat of the identified view of the networks (C62). */
    identifiedLabel: "Vue identifiée",
    networksHat: "Vue identifiée · chiffres exacts, jamais une tranche",
    networksLead:
      "Chaque chiffre porte sa date de mesure et sa source : un chiffre sans date n’est pas une donnée. Ce sont les chiffres exacts, jamais une tranche. L’ouverture de cette fiche est enregistrée.",
    tableLabel: "Réseaux du créateur et chiffres exacts",
    noNetwork: "Aucun réseau déclaré.",
    /** RUK-03 (E06.2-S07): the words of the mockup, abbreviated; the caption names the table. */
    columns: {
      network: "Réseau",
      followers: "Abonnés",
      posts: "Publ. 30 j",
      comments: "Comm. moy.",
      engagement: "Engag.",
      measure: "Mesure",
    },
    primary: "Réseau principal",
    /** The words of textes.md § 4 « bo.account.creator.unlisted », reserved for this record (EC-L2G-15-4). */
    unlisted: "Réseau ajouté, en attente de validation.",
    engagement: (percent: string) => `${percent} %`,
    sources: {
      declared: "déclarés",
      agent_observed: "constatés",
    } as Readonly<Record<string, string>>,
    /** RUK-03 (E06.2-S08): the exact shares of the countries of the main line. */
    audience: (shares: string) => `Audience : ${shares}.`,
    audienceShare: (country: string, percent: string) =>
      `${country} ${percent} %`,
    ratesTitle: "Tarifs",
    /** The words of textes.md § 4 « bo.account.creator.rates » (D78). */
    rates: "Aucun tarif saisi : les coûts se négocient avec le commercial.",
    /** RUK-03 (E06.2-S06). */
    complete: "Complet",
    portfolioTitle: "Portfolio",
    portfolioNone: "Aucun visuel déposé.",
    portfolioCount: (count: number) =>
      count === 1 ? "1 visuel" : `${count} visuels`,
    portfolioPending: (count: number) =>
      count === 0 ? "aucun en attente" : `${count} en attente`,
    portfolioLine: (deposited: string, pending: string) =>
      `${deposited} · ${pending}`,
    /** RUK-03 (E06.2-S10): the queue of the visuals, narrowed to the profile. */
    openVisuals: (count: number) =>
      count === 1 ? "Voir le visuel" : `Voir les ${count} visuels`,
    /** RUK-03 (E06.2-S09; RU-42; modele-ux.md §2, §4): a visual is read at the agent's gesture, one logged read. */
    visualsLabel: "Visuels validés du portfolio",
    visualName: (order: number) => `Visuel ${order}`,
    visualShow: "Voir le visuel",
    visualShowName: (name: string) =>
      `Voir le ${name.toLowerCase()}, lecture enregistrée`,
    visualLoading: (name: string) => `${name} en cours de lecture`,
    visualFailed: "Visuel indisponible.",
    visualRetry: "Réessayer",
    visualRetryName: (name: string) => `Réessayer : ${name.toLowerCase()}`,
    visualPublished: "Publié",
    visualApproved: "Validé",
  },
  /**
   * SAI-06 (jalons/sai/ecrans.md §1): « Réseaux sociaux connectés » of the record of a creator, in the identified view.
   * Exact figures with their date and their source, a score without a value written « Non vérifié » or « Pas encore
   * calculable », never 0 (D120); « signal statistique », « repère » (D34): nothing here accuses. The labels of the
   * codes of the scores are those of apps/web `creator-search.json` (`scores.code`), held equal by
   * tests/account-social-view.test.ts. No amount, no rate (D48, D78).
   */
  accountSocial: {
    title: "Réseaux sociaux connectés",
    identifiedLabel: "Vue identifiée",
    hat: "Vue identifiée · chiffres exacts, date et source",
    note: "Chaque lecture de ce bloc est enregistrée à votre nom. Aucun écart n’est calculé : les deux chiffres sont côte à côte.",
    tableLabel: "Connexions sociales du créateur",
    loading: "Lecture des connexions sociales",
    failed: "Ce bloc n’a pas pu être chargé.",
    retry: "Réessayer",
    none: "Aucune connexion.",
    columns: {
      network: "Réseau",
      state: "État",
      sync: "Dernière synchro",
      figures: "Déclaré / API officielle",
      trust: "Confiance",
      performance: "Performance",
    },
    state: {
      never: "Jamais connecté",
      connected: "Connecté",
      partial: "Droits partiels",
      revoked: (date: string) => `Révoqué le ${date}`,
      disconnected: (date: string) => `Déconnecté le ${date}`,
      reauth: "Reconnexion attendue",
      unavailable: "Compte indisponible chez le réseau",
      suspended: "Suspendu par INFLUXX",
      failing: (count: number, cause: string) =>
        `Échec (${count} de suite) : ${cause}`,
      running: "Synchro en cours",
    },
    sync: {
      never: "jamais",
      recent: (count: number) =>
        count === 1
          ? "Dernière synchronisation"
          : `${count} dernières synchronisations`,
      job: (kind: string, status: string, date: string) =>
        `${kind} · ${status} · ${date}`,
      jobCause: (cause: string) => `cause : ${cause}`,
      jobKinds: {
        initial_sync: "Première synchro",
        periodic_sync: "Synchro périodique",
        on_demand_sync: "Synchro demandée",
        token_refresh: "Renouvellement de l’accès",
        revocation_cleanup: "Nettoyage après révocation",
      } as Readonly<Record<string, string>>,
      jobStatuses: {
        pending: "en attente",
        processing: "en cours",
        succeeded: "terminée",
        partial: "partielle",
        failed: "en échec",
        cancelled: "annulée",
      } as Readonly<Record<string, string>>,
    },
    /** The closed words of the codes a connector writes; another code is shown as it is, a word without a person. */
    causes: {
      token_expired: "accès expiré",
      token_revoked: "accès retiré par le créateur",
      token_decryption_failed: "accès illisible",
      missing_refresh_token: "accès sans renouvellement possible",
      refresh_unsupported: "renouvellement non pris en charge",
      invalid_grant: "autorisation refusée par le réseau",
      reauth_required: "reconnexion demandée par le réseau",
      oauth_provider_error: "erreur du réseau à la connexion",
      provider_unavailable: "réseau indisponible",
      provider_error: "erreur du réseau",
      provider_failed: "erreur du réseau",
      provider_disabled: "réseau désactivé",
      service_unavailable: "service du réseau indisponible",
      upstream_unavailable: "service du réseau indisponible",
      external_unavailable: "compte indisponible chez le réseau",
      account_not_found: "compte introuvable chez le réseau",
      account_suspended: "compte suspendu chez le réseau",
      quota_exceeded: "quota du réseau atteint",
      rate_limited: "limite de débit du réseau",
      rate_limit_exceeded: "limite de débit du réseau",
      unexpected_worker_error: "erreur technique interne",
      connection_inactive: "connexion inactive",
    } as Readonly<Record<string, string>>,
    causeOther: (code: string) => `code « ${code} »`,
    figures: {
      declared: "Déclaré",
      observed: "Constaté",
      official: "API officielle",
      officialAnalytics: "API officielle (statistiques)",
      none: "non renseigné",
      noSnapshot: "Aucun relevé officiel pour le moment.",
      on: (source: string, date: string) => `${source} · ${date}`,
      followers: (value: string) => `${value} abonnés`,
      posts: (value: string) => `${value} publ. sur 30 j`,
      comments: (value: string) => `${value} comm. moy.`,
      gap: "Écart à vérifier",
    },
    scores: {
      value: (value: number) => `${value} sur 100`,
      confidence: {
        high: "Fiabilité élevée",
        medium: "Fiabilité moyenne",
        low: "Fiabilité faible",
      } as Readonly<Record<string, string>>,
      status: {
        unverified: "Non vérifié",
        insufficient_data: "Pas encore calculable",
        partial: "Partiel",
        stale: "À actualiser",
      } as Readonly<Record<string, string>>,
      period: (start: string, end: string) => `du ${start} au ${end}`,
      explain: "Ce qui explique cette note",
      explainTrust: "Confiance",
      explainPerformance: "Performance",
      codes: {
        "trust.ownership.official": "Propriété établie par l’API officielle",
        "trust.ownership.reauth_pending":
          "Reconnexion à l’API officielle attendue",
        "trust.ownership.manual_badge":
          "Propriété constatée sur pièce par INFLUXX",
        "trust.ownership.interrupted":
          "Connexion à l’API officielle interrompue",
        "trust.ownership.not_verified": "Propriété non établie",
        "trust.data.api_full": "API officielle : statistiques et audience",
        "trust.data.api_partial": "API officielle : statistiques sans audience",
        "trust.data.agent_observed": "Statistiques constatées sur pièce",
        "trust.data.declared_only": "Statistiques uniquement déclarées",
        "trust.freshness.current": "Données à jour",
        "trust.freshness.to_refresh": "Données à actualiser",
        "trust.freshness.outdated": "Données anciennes",
        "trust.consistency.matches":
          "Chiffres déclarés cohérents avec le compte",
        "trust.consistency.gap": "Écart entre chiffres déclarés et compte",
        "trust.history.stable": "Historique stable",
        "trust.history.building": "Historique encore court",
        "trust.integrity.steady": "Statistiques stables",
        "trust.integrity.history_building":
          "Historique en cours de constitution",
        "trust.integrity.variation_under_review":
          "Variation inhabituelle détectée, en cours de vérification",
        "perf.visibility.strong_vs_peers": "Visibilité supérieure à ses pairs",
        "perf.visibility.in_line_with_peers": "Visibilité proche de ses pairs",
        "perf.visibility.below_peers": "Visibilité inférieure à ses pairs",
        "perf.engagement.strong_vs_peers": "Engagement supérieur à ses pairs",
        "perf.engagement.in_line_with_peers": "Engagement proche de ses pairs",
        "perf.engagement.below_peers": "Engagement inférieur à ses pairs",
        "perf.regularity.consistent": "Rythme de publication régulier",
        "perf.regularity.variable": "Rythme de publication variable",
        "perf.regularity.irregular": "Rythme de publication irrégulier",
        "perf.progression.growing": "Progression en hausse",
        "perf.progression.stable": "Progression stable",
        "perf.progression.declining": "Progression en baisse",
        "perf.progression.not_yet_available":
          "Progression pas encore disponible",
        "perf.reference.extended_period":
          "Période de référence étendue (publications trop rares)",
        "perf.data.insufficient_history": "Historique trop court pour comparer",
        "perf.data.more_publications_needed":
          "Plus de publications nécessaires pour comparer",
        "perf.global.weighted": "Moyenne pondérée des scores par réseau",
        "perf.global.contrasted":
          "Performance contrastée selon les réseaux : consultez le détail par plateforme",
        "perf.global.consistent": "Performance homogène d’un réseau à l’autre",
      } as Readonly<Record<string, string>>,
    },
    signals: {
      title: "Signaux à examiner",
      lead: "Signaux statistiques : ils n’accusent personne et ne retirent rien tant qu’un commercial ne les a pas classés.",
      none: "Aucun signal statistique.",
      listLabel: "Signaux statistiques du créateur",
      codes: {
        ANOM_SUB_SPIKE: "Hausse d’abonnés inhabituelle",
        ANOM_SUB_DROP: "Baisse inhabituelle",
        ANOM_ENG_OUTLIER: "Engagement hors fourchette du groupe",
        ANOM_IDENTITY_DRIFT: "Identifiant ou rattachement à confirmer",
      } as Readonly<Record<string, string>>,
      window: (network: string, start: string, end: string) =>
        `${network} · du ${start} au ${end}`,
      open: "À examiner",
      actioned: (date: string) => `Traité · ${date}`,
      benign: (date: string) => `Sans suite · ${date}`,
      classify: "Classer le signal",
      classifyName: (code: string) => `Classer le signal : ${code}`,
      ownerOnly: "Réservé au commercial responsable",
    },
    review: {
      title: (code: string) => `Classer le signal : ${code}`,
      legend: "Motif du classement",
      irreversible:
        "Le classement est irréversible et n’a pas de commentaire : il est enregistré à votre nom, une seule fois.",
      confirm: "Confirmer le classement",
      busy: "Classement en cours",
      cancel: "Annuler",
      pick: "Choisissez un motif.",
      reasons: {
        traitee: "Traité",
        faux_positif: "Faux positif",
        sans_suite: "Sans suite",
        doublon: "Doublon",
      } as Readonly<Record<string, string>>,
      effects: {
        traitee: "Traité : les points de déduction entrent dans la note.",
        faux_positif: "Faux positif : aucun point retiré.",
        sans_suite: "Sans suite : aucun point retiré.",
        doublon: "Doublon : aucun point retiré.",
      } as Readonly<Record<string, string>>,
      done: (reason: string) => `Signal classé : ${reason}.`,
      alreadyReviewed: "Déjà classé : rechargez la fiche.",
    },
    resync: {
      action: "Resynchroniser",
      actionName: (network: string) => `Resynchroniser ${network}`,
      confirm: (network: string) =>
        `Demander une resynchronisation de ${network} ? Elle passe par la file de synchronisation, jamais en direct.`,
      confirmYes: "Confirmer la resynchronisation",
      busy: "Demande en cours",
      cancel: "Annuler",
      done: (date: string) =>
        `Resynchronisation demandée, prochaine possible le ${date}.`,
      wait: (seconds: number) => `Réessayez dans ${seconds} s.`,
      waitUnknown: "Réessayez dans quelques instants.",
      unavailable:
        "Resynchronisation indisponible : déjà demandée ou quota du réseau réservé.",
    },
  },
  /**
   * RUK-03b (E06-Q05, EC-RUK-03-1; jalons/ruk/modele-archi.md §3, modele-ux.md §2): the anonymous profile of a creator,
   * opened from its record in a tab of its own. The head of the page is the backoffice's; the words of the profile
   * are those a brand reads in apps/web (`creatorProfile` and `brandProfile`), held equal to them by
   * tests/account-anonymous-view.test.ts. No price, rate, net or currency (D48, D78).
   */
  anonymousProfile: {
    link: "Voir le profil anonyme",
    crumb: "Profil anonyme",
    /** The one name of the profile a brand reads (D45). */
    aliasName: (alias: string) => `Profil ${alias}`,
    bannerTitle: "Profil anonyme du créateur.",
    banner:
      "Aperçu ouvert depuis le backoffice : c’est ce que les marques lisent avant une mise en relation.",
    visualsLabel: "Visuels du profil",
    imageMissing: "Image non chargée",
    sections: {
      networks: "Réseaux",
      audience: "Audience",
      offer: "Offre",
    },
    fields: {
      primaryTopic: "Thématique principale",
      secondaryTopics: "Thématiques secondaires",
      tones: "Ton éditorial",
      publicationLanguages: "Langues de publication",
      residenceCountry: "Pays de résidence",
      travelScope: "Déplacements possibles",
      collaborationExperience: "Expérience de collaborations avec des marques",
      formats: "Formats proposés",
      usageIncluded: "Droits d’usage inclus",
      usageOptional: "Droits d’usage en option",
      deliveryLead: "Délai de livraison habituel",
      maxExclusivity: "Exclusivité sectorielle acceptée",
      acceptsNonMonetary: "Contrepartie non monétaire acceptée",
      availability: "Disponibilité",
    },
    yes: "Oui",
    no: "Non",
    tones: {
      educational: "Pédagogique",
      humorous: "Humoristique",
      inspiring: "Inspirant",
      premium: "Premium et élégant",
      straightforward: "Direct et sans détour",
      family_friendly: "Familial",
      expert: "Expert et technique",
    } as Readonly<Record<string, string>>,
    travel: {
      none: "Non",
      domestic: "Dans mon pays",
      international: "À l’international",
    } as Readonly<Record<string, string>>,
    experience: {
      none: "Aucune",
      "1_5": "De 1 à 5",
      "6_20": "De 6 à 20",
      gt_20: "Plus de 20",
    } as Readonly<Record<string, string>>,
    delivery: {
      lt_7d: "Moins de 7 jours",
      "7_14d": "De 7 à 14 jours",
      "15_30d": "De 15 à 30 jours",
      gt_30d: "Plus de 30 jours",
    } as Readonly<Record<string, string>>,
    availability: {
      lt_2w: "Disponible sous moins de 2 semaines",
      lt_1m: "Disponible sous moins d’un mois",
      full: "Agenda plein",
    } as Readonly<Record<string, string>>,
    metrics: {
      followers: "Abonnés",
      rhythm: "Rythme de publication",
      comments: "Commentaires moyens par publication",
      reach: "Portée moyenne par publication",
      engagement: "Engagement",
    },
    audienceBands: {
      nano: "Nano (moins de 10 000 abonnés)",
      micro: "Micro (de 10 000 à 49 999)",
      mid: "Intermédiaire (de 50 000 à 499 999)",
      macro: "Macro (de 500 000 à 999 999)",
      mega: "Méga (1 million et plus)",
    } as Readonly<Record<string, string>>,
    publicationFrequencies: {
      daily: "Quotidien",
      several_per_week: "Plusieurs fois par semaine",
      weekly: "Hebdomadaire",
      biweekly: "Deux fois par mois",
      monthly_or_less: "Mensuel ou moins",
    } as Readonly<Record<string, string>>,
    commentBands: {
      "0_9": "De 0 à 9",
      "10_49": "De 10 à 49",
      "50_199": "De 50 à 199",
      "200_999": "De 200 à 999",
      "1000_plus": "1 000 et plus",
    } as Readonly<Record<string, string>>,
    engagementBands: {
      under_1: "Moins de 1 %",
      "1_3": "De 1 à 3 %",
      "3_6": "De 3 à 6 %",
      "6_plus": "6 % et plus",
    } as Readonly<Record<string, string>>,
    sources: {
      declared: "Déclarés par le créateur",
      agent_observed: "Constatés par INFLUXX",
    } as Readonly<Record<string, string>>,
    figuresAt: (source: string, date: string) =>
      `${source} · chiffres au ${date}`,
    figuresUndated: (source: string) => `${source} · chiffres non datés`,
    badges: {
      account_verified: (date: string) => `Compte vérifié le ${date}`,
      audience_verified: (date: string) => `Audience vérifiée le ${date}`,
    } as Readonly<Record<string, (date: string) => string>>,
    mainAudience: "Pays principal de l’audience",
    audienceCountries: "Autres pays de l’audience",
    audienceAges: "Âges de l’audience",
    audienceGender: "Genre de l’audience",
    shares: {
      ge_80: "80 % ou plus",
      "50_80": "De 50 à 80 %",
      lt_50: "Moins de 50 %",
      "10_25": "De 10 à 25 %",
      "25_50": "De 25 à 50 %",
      gt_50: "Plus de 50 %",
    } as Readonly<Record<string, string>>,
    genders: {
      female_majority: "Majorité de femmes",
      male_majority: "Majorité d’hommes",
      mixed: "Audience mixte",
      female: "Femmes",
      male: "Hommes",
      other: "Autres ou non déclaré",
    } as Readonly<Record<string, string>>,
    ages: {
      "18_24": "18-24 ans",
      "25_34": "25-34 ans",
      "35_44": "35-44 ans",
      "45_plus": "45 ans et plus",
    } as Readonly<Record<string, string>>,
  },
  /** L2F-18 (08 RG70, RG73 to RG77; 06 RG55; 15 RG75): the badges of an account and the ask for a withdrawal. */
  accountBadges: {
    title: "Badges",
    lead: "Chaque badge du compte, quel que soit son état. Aucun chiffre ni identifiant de réseau n’est affiché ici. Un retrait se demande ici et se confirme, par un administrateur distinct, sur l’écran de double validation.",
    tableLabel: "Badges du compte",
    loading: "Chargement des badges…",
    empty: "Aucun badge n’a été accordé à ce compte.",
    error: "Les badges n’ont pas pu être chargés.",
    columns: {
      badge: "Badge",
      state: "État",
      granted: "Accordé le",
      date: "Échéance",
      action: "Action",
    },
    state: {
      active: "actif",
      to_refresh: "à rafraîchir",
      to_reconfirm: "à reconfirmer",
      expired: "expiré",
      revoked: "retiré",
      replaced: "remplacé",
    } as Readonly<Record<string, string>>,
    /** The date of the badge's end or expiry, written; « Compte vérifié » never expires (RG30). */
    date: {
      neverExpires: "sans échéance",
      expires: (at: string) => `expire le ${at}`,
      pastDue: (at: string) => `échéance dépassée le ${at}`,
      dueOn: (at: string) => `échéance le ${at}`,
      expired: (at: string) => `expiré le ${at}`,
      revoked: (at: string) => `retiré le ${at}`,
      replaced: (at: string) => `remplacé le ${at}`,
    },
    /** The reason of a withdrawal already executed, in the agent's words. */
    revokedFor: (reason: string) => `motif : ${reason}`,
    pending: {
      pending:
        "retrait demandé, en attente de la confirmation d’un administrateur",
      confirmed: "retrait confirmé, en cours d’exécution",
      degraded: "retrait confirmé en mode différé, en cours d’exécution",
      cancelled: "dernière demande de retrait abandonnée : aucun effet",
      consumed: "retrait exécuté",
      expired: "dernière demande de retrait expirée : aucun effet",
    } as Readonly<Record<string, string>>,
    openRequest: "Voir la demande",
    dispute: {
      open: "contestation en cours",
      upheld: "contestation tranchée : décision maintenue",
      overturned: "contestation tranchée : décision infirmée",
      withdrawn: "contestation retirée",
    } as Readonly<Record<string, string>>,
    requestWithdrawal: "Retirer",
    requestWithdrawalOf: (badge: string) => `Retirer ${badge}`,
    formTitle: (badge: string) => `Demander le retrait du badge « ${badge} »`,
    formLead:
      "Aucun badge ne se retire directement : cette demande ouvre une double validation que confirme un administrateur distinct de vous.",
    reason: "Motif du retrait",
    reasonPlaceholder: "Choisissez un motif",
    escalated:
      "Ce motif est réservé à la décision d’un administrateur : lui seul confirme le retrait.",
    memberMessage: (min: number, max: number) =>
      `Message au membre (${min} à ${max} caractères, sans lien, adresse ni numéro)`,
    memberMessageInvalid: (min: number, max: number) =>
      `Écrivez un message de ${min} à ${max} caractères.`,
    memberReceives: "Le membre recevra, par e-mail, cette phrase :",
    recapTitle: "Ce que fera le retrait, une fois confirmé",
    recap: {
      withdrawn:
        "Le badge disparaît aussitôt et la ligne publique du profil est recalculée.",
      cascade:
        "Un « Compte vérifié » retiré emporte avec lui les badges d’audience du même compte de réseau.",
      notified: "Le membre est prévenu par e-mail, avec le motif.",
      appeal:
        "Un créateur peut contester le retrait dans le délai prévu ; une marque corrige et redépose.",
      irreversible:
        "Réversible : non. Ce retrait ne s’annule pas depuis le backoffice.",
    },
    submit: "Envoyer la demande à un administrateur",
    busy: "Envoi…",
    cancel: "Annuler",
    sentAgent:
      "Demande envoyée. Un administrateur la confirme sur l’écran de double validation ; le badge reste affiché d’ici là.",
    refused:
      "Ce badge ne peut plus faire l’objet d’un retrait, ou un retrait est déjà demandé. La liste est rechargée.",
  },
  /**
   * L2F-20 (D83 A; 06 RG51; jalons/l2f/modele.md §5, §6; l2f/textes.md « Ouverture »): « Lancer la
   * vérification » on the record of a member. The reasons are the closed list of the opening; the comment
   * is internal (never served to the member, never logged). « Audience vérifiée » is never offered.
   */
  accountOpening: {
    title: "Lancer la vérification",
    lead: "Vous connaissez ce membre : lancez vous-même sa vérification. La demande rejoint la file « Vérifications » comme celle d’un membre, et aucun badge n’est accordé sans votre constat. « Audience vérifiée » ne se lance pas d’ici : le créateur dépose lui-même ses pièces.",
    tableLabel: "Vérifications que vous pouvez lancer pour ce compte",
    loading: "Chargement des vérifications possibles…",
    error: "Les vérifications possibles n’ont pas pu être chargées.",
    emptyBrand: "Ce compte n’offre aucune vérification à lancer.",
    columns: {
      target: "Vérification",
      request: "Demande en cours",
      action: "Lancer",
    },
    brandName: "Marque vérifiée",
    noRequest: "aucune",
    request: {
      member: {
        draft: "brouillon du membre, pas encore envoyé : lancer la reprend",
        pending: "demande du membre, en file : lancer la reprend",
      },
      agent: {
        draft: "brouillon ouvert par l’équipe",
        pending: "demande ouverte par l’équipe, en file",
      },
    } as Readonly<Record<string, Readonly<Record<string, string>>>>,
    openRequest: "Ouvrir la demande (la prend en charge)",
    launch: "Lancer la vérification",
    launchOf: (target: string) => `Lancer la vérification : ${target}`,
    formTitle: (target: string) => `Lancer la vérification — ${target}`,
    formLead:
      "La demande est prise en charge dans la file ; vous la décidez ensuite vous-même, ou un collègue, après avoir constaté. Rien ne se décide ici.",
    reason: "Pourquoi la lancez-vous ?",
    reasonPlaceholder: "Choisissez un motif",
    reasons: {
      invited_by_agent: "Invité par l’agent (D54)",
      existing_client: "Client existant",
      past_collaboration: "Collaboration antérieure",
      other: "Autre (commentaire exigé)",
    } as Readonly<Record<string, string>>,
    comment: "Commentaire interne",
    commentRequired: "Commentaire interne (exigé pour « Autre »)",
    commentHelp:
      "Visible des seuls agents INFLUXX : jamais du membre, ni dans l’e-mail, ni dans les journaux.",
    commentMissing: "Le motif « Autre » exige un commentaire interne.",
    commentTooLong: (max: number) =>
      `Le commentaire interne ne dépasse pas ${max} caractères.`,
    noDomain:
      "La marque n’a pas de domaine sur son profil : sa vérification ne peut pas être lancée. Elle doit d’abord le renseigner.",
    detailsTitle: "Bloc interne de la marque",
    detailsLead:
      "La marque n’en a pas encore : renseignez ses trois champs, tels que vous les connaissez. Ils ne sont jamais montrés à la marque.",
    detailsPresent:
      "Le bloc interne de la marque est déjà renseigné : il est repris tel quel.",
    legalName: "Raison sociale",
    registrationCountry: "Pays d’immatriculation",
    countryPlaceholder: "Choisissez un pays",
    registrationNumber: "Numéro d’immatriculation",
    legalNameInvalid: "Saisissez la raison sociale (160 caractères au plus).",
    countryInvalid: "Choisissez le pays d’immatriculation.",
    numberInvalid:
      "Saisissez le numéro d’immatriculation (40 caractères au plus).",
    recapTitle: "Ce que le membre recevra",
    recapCreator: (network: string) =>
      `Un e-mail l’informe que son commercial INFLUXX a lancé la vérification de son compte ${network} et lui indique de retrouver, dans son espace INFLUXX, le code à publier.`,
    recapBrand:
      "Un e-mail l’informe que son commercial INFLUXX a lancé la vérification de sa marque ; si une action de sa part est nécessaire, elle est indiquée dans son espace INFLUXX.",
    recapNoCode:
      "Cet e-mail ne contient ni code, ni lien, ni chiffre, ni identifiant de réseau.",
    recapTakeover:
      "Une demande déjà ouverte par le membre est reprise : elle n’est jamais doublée.",
    recapInternal:
      "Votre motif et votre commentaire restent internes : le membre ne les lit jamais.",
    submit: "Lancer la vérification",
    busy: "Envoi…",
    cancel: "Annuler",
    created: (target: string) =>
      `Vérification lancée : la demande « ${target} » attend dans la file « Vérifications ». Le membre en est informé par e-mail.`,
    takenOver: (target: string) =>
      `La demande déjà ouverte « ${target} » est reprise, elle n’est pas doublée. Le membre en est informé par e-mail.`,
    refusals: {
      account_unavailable:
        "Le compte n’est plus actif : rien n’a été enregistré.",
      already_verified:
        "Ce badge est déjà accordé à ce compte : rien n’a été lancé.",
      rejection_cap:
        "Plusieurs demandes ont déjà été refusées pour ce compte : rien n’a été lancé.",
      retry_after:
        "Une demande vient d’être refusée pour ce compte : réessayez plus tard, rien n’a été lancé.",
      duplicate_request: "Une demande est déjà en cours pour ce compte.",
      website_domain_required:
        "La marque n’a pas de domaine sur son profil : rien n’a été lancé.",
      internal_details_required:
        "La marque n’a pas de bloc interne : renseignez ses trois champs.",
      internal_details_present:
        "Le bloc interne de la marque existe déjà : laissez ses champs vides.",
      invalid_internal_details:
        "Le bloc interne est refusé : relisez la raison sociale, le pays et le numéro.",
      invalid_reason: "Ce motif n’est pas dans la liste : choisissez-en un.",
      invalid_opening_comment:
        "Le commentaire interne est refusé : 1 à 1 000 caractères, sans caractère de contrôle.",
      invalid_level: "Ce niveau ne peut pas être lancé d’ici.",
    } as Readonly<Record<string, string>>,
    notFound: "Ce compte n’est plus disponible : rien n’a été lancé.",
  },
  apollo: {
    title: "Réglages Apollo",
    lead: "Chaque changement passe par une double validation, sur un écran distinct. Un changement réévalue les inscrits écartés.",
    scope: "Périmètre",
    scopes: {
      annonceurs_seuls: "Marques seulement",
      annonceurs_et_createurs_pro: "Marques et créateurs professionnels",
      tous_les_inscrits: "Tous les inscrits",
    },
    countries: "Pays exclus de la prospection",
    countriesHelp: "Tous les pays sont prospectés sauf ceux de la liste.",
    countriesFold: "Ajouter ou retirer un pays",
    country: "Pays",
    countryPlaceholder: "Choisir un pays…",
    addCountry: "Ajouter",
    countryTag: (name: string, code: string) => `${name} (${code})`,
    removeCountry: (name: string) => `Retirer ${name}`,
    scopeFold: "Changer le périmètre",
    legalBasisFold: "Changer la base légale",
    countriesEmpty: "Aucun pays exclu : tous les pays sont prospectés.",
    legalBasis: "Base légale",
    legalBasisDefault: "Par défaut",
    legalBases: {
      consentement_requis: "Consentement requis",
      interet_legitime_avec_opposition: "Intérêt légitime, avec opposition",
    },
    byCountry: "Exceptions par pays",
    byCountryHelp:
      "Une ligne par pays : le code ISO, une espace, puis « consentement » ou « interet » (ex. « DE consentement »).",
    byCountryInvalid:
      "Une ligne n’a pas la forme attendue, ou un pays y figure deux fois.",
    byCountryNone: "Aucune exception.",
    settingLine: (label: string, value: string) => `${label} — ${value}`,
    countryBasis: (country: string, basis: string) => `${country} : ${basis}`,
    updated: (at: string) => `modifié le ${at}`,
    /** After a value or a list, on its line (`.setv .mute`). */
    updatedAfter: (at: string) => `· modifié le ${at}`,
    change: "Demander ce changement",
    reasons: {
      founder_decision: "Décision du fondateur",
      legal_validation: "Validation juridique",
      legal_restriction: "Restriction juridique",
      configuration_error: "Erreur de configuration",
    },
    error: "Les réglages n’ont pas pu être chargés.",
  },
  dualControl: {
    /** E21.2-S01 (RUK-07): the h1 of the list and the caption of its table. */
    title: "Actions en attente de validation",
    /** E21.6-S02, E21b §10: above a settings screen, for each of its requests still waiting. */
    pendingNotice: (object: string) =>
      `Un changement attend sa seconde validation : ${object}.`,
    lead: "Actions en attente d’une seconde validation. Une demande expire au bout de 24 heures : rien n’est alors exécuté.",
    empty: "Aucune action en attente de seconde validation.",
    /** E21.3-S01: the last step of the crumb of one action. */
    crumb: "Une action",
    /** E21.2-S02, E21.3-S02: the requester when it is the reader (`next` says so, `me` holds no identifier). */
    you: "Vous",
    youInSentence: "vous",
    columns: {
      action: "Action",
      requestedBy: "Demandeur",
      expires: "Expire le",
      next: "Votre geste",
    },
    next: {
      confirm_as_peer: "à confirmer",
      confirm_degraded: "confirmation différée",
      await_peer: "attend un autre administrateur",
      none: "aucun",
    },
    requestTitle: "Action en attente de seconde validation",
    /** E21.3-S02: « Demandée par {nom} le {date} » then « · expire le {date} », the name in bold. */
    requestedByLead: "Demandée par",
    requestedOn: (at: string) => `le ${at}`,
    expiresOn: (at: string) => `· expire le ${at}`,
    action: "Action",
    reason: "Motif",
    note: "Commentaire",
    consequencesTitle: "Conséquences",
    /** E21.3-S04: between two consequences of one line, decorative (each is an item of the list). */
    separator: "·",
    reversible: (value: boolean) =>
      value
        ? "Réversible : oui."
        : "Réversible : non. Cette action ne s’annule pas.",
    scope: (count: number) =>
      `Portée : ${count} élément${count > 1 ? "s" : ""}`,
    actions: {
      "identity.grant_role": "Attribuer un rôle",
      "identity.change_member_role": "Changer un créateur en marque",
      "identity.invite_admin":
        "Rendre utilisable l’invitation d’un administrateur",
      "leads.change_apollo_setting": "Changer un réglage Apollo",
      "privacy.approve_data_request":
        "Approuver l’exécution d’une demande « mes données »",
      "verification.revoke_badge": "Retirer un badge de vérification",
      "search.change_setting": "Changer un réglage de la recherche",
      "search.change_facet": "Changer une facette de la recherche",
    } as Readonly<Record<string, string>>,
    reasons: {
      member_request: "Demande du membre",
      signup_error: "Erreur à l’inscription",
      founder_decision: "Décision du fondateur",
      legal_validation: "Validation juridique",
      legal_restriction: "Restriction juridique",
      configuration_error: "Erreur de configuration",
      new_team_member: "Arrivée dans l’équipe",
      team_replacement: "Remplacement",
      request_instructed: "Demande instruite",
      /** L2F-18 (08 RG73; 06 RG55): the reasons of a withdrawal of a badge, as the agent chose them. */
      forged_evidence: "Pièce ou information inexacte",
      account_closed: "Compte de réseau supprimé, fermé ou inaccessible",
      owner_changed: "Compte de réseau passé à un autre titulaire",
      terms_breach: "Manquement aux conditions d’utilisation",
      influx_error: "Badge accordé par erreur par INFLUXX",
      company_dissolved: "Société radiée du registre public",
      domain_transferred: "Domaine du site passé à un autre titulaire",
      /** L3G-10 (0332): the reasons of a change of a setting or of a facet of the search. */
      critical_mass_reached: "Masse critique atteinte",
      abuse_response: "Réponse à un abus",
    } as Readonly<Record<string, string>>,
    consequences: {
      role_granted: "le rôle est attribué",
      role_replaced: "le rôle créateur est remplacé par le rôle marque",
      advertiser_profile_created: "un profil de marque est créé",
      sessions_revoked: "les sessions du membre sont fermées",
      declared_status_business: "le statut déclaré devient professionnel",
      lead_updated: "Brevo et Apollo sont mis à jour",
      admin_invitation_usable: "le lien d’invitation devient utilisable",
      setting_changed: "le réglage change",
      skipped_accounts_reevaluated: "les inscrits écartés sont réévalués",
      export_published: "l’export est publié dans l’espace du membre",
      member_notified: "le membre est prévenu",
      request_closed_after_brevo:
        "la demande est close après la confirmation de Brevo",
      account_anonymized: "le compte est anonymisé",
      sessions_closed: "les sessions sont fermées",
      brevo_contact_deleted: "le contact Brevo est supprimé",
      auth_user_deleted: "l’identifiant de connexion est supprimé",
      /** L2F-18 (08 RG76, RG77; 15 RG75): what a withdrawal does, said before the first gesture. */
      badge_withdrawn: "le badge est retiré aussitôt",
      audience_badge_withdrawn:
        "les badges d’audience du même compte de réseau sont retirés avec lui",
      public_row_recomputed:
        "la ligne publique du profil est recalculée, sans le badge",
      member_may_appeal:
        "le créateur peut contester le retrait dans le délai prévu",
      /** L3G-10 (0332): what a change of the search says before the first gesture. */
      search_opening_changed:
        "toutes les marques voient aussitôt la recherche s’ouvrir ou se fermer",
      config_version_opened:
        "une version de la configuration de la recherche est ouverte, avec son auteur et sa date",
      facet_changed: "la facette s’ouvre, se ferme ou change d’ordre",
    } as Readonly<Record<string, string>>,
    target: {
      account: "Compte concerné",
      invitation: "Invitation concernée",
      request: "Demande concernée",
      setting: "Nouvelle valeur",
      /** J8 (L3G-fix-1): the value in force, read as the settings screen reads it, before the value requested. */
      currentSetting: "Valeur actuelle",
      requestedSetting: "Valeur demandée",
      currentUnknown: "non lue : vérifiez-la sur l’écran des réglages",
      legalName: "Raison sociale",
      role: "Rôle",
      /** PD1 (J8S-2): a member account by role, country and sign-up, never by its address. */
      member: (role: string, country: string, date: string) =>
        `${role} · ${country} · inscrit le ${date}`,
      internal: (name: string) => `${name}, membre de l’équipe`,
      invited: (email: string, role: string, date: string) =>
        `${email} · rôle proposé : ${role} · invitation du ${date}`,
      newBrand: "Nouvelle raison sociale",
      /** L3G-13 (0332): the facet a change reaches, in words. */
      facet: "Facette concernée",
      facetLine: (code: string, open: boolean, order: number) =>
        `${code} · ${open ? "ouverte aux marques" : "fermée aux marques"} · ordre d’affichage ${order}`,
      /** L2F-18 (PD1): the badge a withdrawal reaches, by level, network and state, never by an identifier. */
      badge: "Badge concerné",
      badgeLine: (level: string, network: string | null, state: string) =>
        `${level}${network === null ? "" : ` · ${network}`} · état : ${state}`,
      holder: "Titulaire",
      holderLine: (role: string, country: string) => `${role} · ${country}`,
      memberMessage: "Message au membre",
      /** E21.3-S04: the message the member will receive, quoted. */
      quoted: (text: string) => `« ${text} »`,
      unreadable:
        "Objet introuvable : il n’existe plus ou n’est plus lisible. Ne confirmez pas sans l’avoir vérifié.",
    },
    openAccount: "Ouvrir la fiche",
    states: {
      pending: "en attente",
      confirmed: "confirmée par un pair",
      degraded: "confirmée en mode différé",
      cancelled: "abandonnée",
      expired: "expirée : rien n’a été exécuté",
    },
    confirmedBy: (name: string, at: string) =>
      `Déjà confirmée le ${at} par ${name}.`,
    awaitPeer:
      "Vous avez demandé cette action : un autre administrateur doit la confirmer.",
    noAction: "Aucune action possible de votre part sur cette demande.",
    /** 17b §3.13.c, 15 RG9: the word "affaibli" is written. */
    degraded:
      "CONTRÔLE AFFAIBLI. Vous confirmez une action que vous avez vous-même demandée. Ce contrôle protège contre l’erreur et la précipitation, pas contre la malveillance. Il redeviendra un vrai contrôle dès la deuxième personne dans l’équipe.",
    countdown: (seconds: number) =>
      seconds > 0
        ? `Confirmation possible dans ${seconds} s.`
        : "Confirmation possible.",
    justification: (min: number, max: number) =>
      `Justification écrite (${min} à ${max} caractères)`,
    justificationInvalid: (min: number) =>
      `Écrivez une justification d’au moins ${min} caractères.`,
    confirm: "Confirmer l’action",
    refuse: "Abandonner la demande",
    /** E21-Q11: the peer refuses, the requester abandons; the same call. */
    decline: "Refuser la demande",
    /** E21.3-S09 (RUK-S §1: a frozen birth). */
    distinctNote:
      "Écran distinct de la demande, jamais dans le même enchaînement de clics. Le délai de 60 secondes est le seul délai artificiel du backoffice.",
    /** RUK-S S2: 403 `conflict_of_interest` on the withdrawal of a badge of an account the confirmer holds. */
    conflictOfInterest:
      "Ce retrait vise un compte dont vous êtes le responsable : vous ne pouvez pas le confirmer. La tentative a été enregistrée.",
    done: (degraded: boolean) =>
      degraded
        ? "Action confirmée en mode différé et exécutée. La confirmation est enregistrée à votre nom, avec ses deux horodatages."
        : "Action confirmée par un pair et exécutée.",
    reevaluated: (count: number) =>
      `${count} inscrit${count > 1 ? "s" : ""} réévalué${count > 1 ? "s" : ""}.`,
    cancelled: "Demande abandonnée : rien n’a été exécuté.",
    unknownPerson: "un membre de l’équipe",
    error: "La demande n’a pas pu être chargée.",
    /** 409 `no_peer_admin` (L3G-10): the search settings are never confirmed alone (D84, D38 Q2). */
    noPeerAdmin:
      "Aucun autre administrateur actif ne peut confirmer ce changement : la demande n’est pas enregistrée. Un réglage de la recherche ne se confirme jamais seul.",
  },
  internalAccounts: {
    title: "Comptes internes",
    // RUK-08 (RUK-S §1): the two sentences of the head of the mockup, and « second facteur » (E21-Q26).
    namedPerson:
      "Un compte interne, une personne nommée : aucun compte partagé, jamais.",
    byInvitation:
      "Il n’existe aucune inscription : un compte se crée par invitation, et une invitation d’administrateur passe par la double validation.",
    breakGlass:
      "Compte de secours. Adresse distincte, second facteur hors ligne, codes de secours imprimés et scellés. Toute connexion alerte immédiatement le fondateur et exige une justification écrite sous 24 heures. Il n’est jamais utilisé pour le travail quotidien.",
    invite: "Inviter une personne",
    columns: {
      person: "Personne",
      role: "Rôle",
      factor: "Second facteur",
      owned: "Responsable de",
      state: "État",
    },
    you: "(vous)",
    factorActive: "actif",
    factorMissing: "non activé",
    owned: (count: number) =>
      count === 0 ? "0" : `${count} compte${count > 1 ? "s" : ""}`,
    active: "actif",
    inactive: "désactivé",
    breakGlassState: "bris de glace",
    absence: (from: string, to: string) => `absence du ${from} au ${to}`,
    absenceUntil: (to: string) => `absence jusqu’au ${to}`,
    lastSignInLater:
      "La dernière connexion de chacun n’est pas encore affichée : une session n’est lisible que par son titulaire.",
    error: "La liste n’a pas pu être chargée.",
  },
  invitations: {
    internalTitle: "Inviter une personne dans l’équipe",
    internalLead:
      "Lien d’activation valable 72 heures, à usage unique, lié à l’adresse. Une invitation d’administrateur n’est utilisable qu’après sa double validation.",
    memberTitle: "Invitations",
    memberLead:
      "INFLUXX n’envoie pas encore l’e-mail d’invitation : copiez le lien et transmettez-le vous-même. Vous serez le commercial responsable du compte créé.",
    /** E21.4-S01: the head of the mockup; its link to the internal accounts for an administrator only (E21.4-CA01). */
    memberIntro:
      "Une invitation nominative crée un lien d’inscription : vous serez le commercial responsable du compte créé.",
    memberToTeam: {
      before: "Pour inviter une personne dans l’équipe, voyez ",
      link: "Comptes internes",
      after: ".",
    },
    inviteMember: "Inviter un membre",
    memberFormTitle: "Nouvelle invitation de membre",
    email: "Adresse e-mail",
    role: "Rôle",
    proposedRole: "Rôle proposé",
    proposedRoleHelp:
      "La personne choisit son rôle à l’inscription ; le rôle proposé ne fait que pré-remplir la page.",
    language: "Langue de la page",
    /** E21.4-S06: the block of the link, in place of the form; the internal one without the member's sentence. */
    createdFor: (email: string) => `Invitation créée pour ${email}`,
    sendYourself:
      "INFLUXX n’envoie pas encore l’e-mail d’invitation : copiez le lien et transmettez-le vous-même.",
    copy: "Copier",
    copiedButton: "Copié",
    copyRefused:
      "Le lien n’a pas pu être copié : sélectionnez-le et copiez-le vous-même.",
    record: "Fiche",
    recordOf: (email: string) => `Fiche de ${email}`,
    reinvite: "Réinviter",
    reinviteOf: (email: string) => `Réinviter ${email}`,
    revokeOf: (email: string) => `Révoquer l’invitation de ${email}`,
    revokeConfirm: "Confirmer la révocation",
    reasons: {
      new_team_member: "Arrivée dans l’équipe",
      team_replacement: "Remplacement",
    },
    create: "Créer l’invitation",
    linkOnce:
      "Lien affiché une seule fois. Il n’est conservé nulle part en clair : copiez-le maintenant.",
    expires: (at: string) => `Expire le ${at}.`,
    adminPending:
      "Cette invitation d’administrateur attend sa double validation avant d’être utilisable.",
    openDualControl: "Ouvrir la double validation",
    listTitle: "Invitations récentes",
    empty: "Aucune invitation.",
    columns: {
      email: "Adresse",
      role: "Rôle",
      proposedRole: "Rôle proposé",
      created: "Créée le",
      expires: "Expire le",
      state: "État",
      action: "Action",
    },
    internalStates: {
      awaiting_dual_control: "attend la double validation",
      pending: "utilisable",
      accepted: "acceptée",
      revoked: "révoquée",
      expired: "expirée",
    },
    memberStates: {
      pending: "utilisable",
      redeemed: "acceptée",
      revoked: "révoquée",
      expired: "expirée",
    },
    revoke: "Révoquer",
    revokeReason: (email: string) => `Motif de la révocation de ${email}`,
    revokeReasons: {
      sent_to_wrong_address: "Envoyée à une mauvaise adresse",
      no_longer_needed: "Plus nécessaire",
      suspected_compromise: "Compromission suspectée",
      replaced_by_new_invitation: "Remplacée par une nouvelle invitation",
    },
    revoked: "Invitation révoquée.",
    emailInvalid:
      "Cette adresse n’a pas un format valide (exemple : nom@exemple.com).",
    refusedInternal:
      "Invitation impossible pour cette adresse. Vérifiez qu’elle n’appartient pas déjà à un compte.",
    takenMember: "Cette adresse a déjà un compte ou une invitation en cours.",
    error: "Les invitations n’ont pas pu être chargées.",
  },
  // ---------------------------------------------------------------------------------------------
  // J9 commit 9: the "Santé technique" screen (02 §20.5; 15 RG165), read only, admins only
  // ---------------------------------------------------------------------------------------------
  health: {
    title: "Santé technique",
    lead: "Lecture seule, administrateurs seulement. Une erreur est nettoyée avant d’être enregistrée : ni adresse, ni code, ni jeton ; son détail peut porter l’identifiant d’un compte, jamais son nom.",
    refresh: "Actualiser",
    refreshedAt: (time: string) => `Arrêté à ${time}`,
    loading: "Chargement de la section…",
    unavailable: "Cette section n’a pas pu être chargée.",
    forbidden:
      "Cet écran est réservé aux administrateurs. La tentative a été enregistrée.",
    retry: "Réessayer",
    ago: (age: string) => `il y a ${age}`,
    /** "12:07 · il y a 3 min": an instant and how old it is. */
    timeAndAge: (time: string, age: string) => `${time} · il y a ${age}`,
    availability: {
      title: "Disponibilité",
      columns: {
        target: "Cible",
        state: "Dernier relevé",
        duration: "Durée",
        day: "24 h",
        week: "7 j",
        month: "30 j",
      },
      targets: {
        web_home_fr: "Accueil du site (français)",
        web_home_en: "Accueil du site (anglais)",
        backoffice_sign_in: "Connexion du backoffice",
        api_health: "API — état et base (réseau privé)",
      },
      up: "répond",
      down: "injoignable",
      unknown: "Aucun relevé",
      failures: {
        timeout: "délai dépassé",
        connection: "aucune réponse",
        status: "réponse d’erreur",
        redirect: "redirection inattendue",
        body: "réponse incomplète",
      },
      statusCode: (code: number) => `code ${code}`,
      cause: (words: string) => ` (${words})`,
      stale: "relevé ancien : la sonde s’est peut-être arrêtée",
      /** « répond · 09 h 41 »: the state of a target and the hour of its reading. */
      reading: (state: string, time: string) => `${state} · ${time}`,
      failed: (failures: number, checks: number) =>
        `${failures} échec${failures > 1 ? "s" : ""} sur ${checks}`,
      noMeasure:
        "Pas de relevé : la disponibilité est inconnue, elle n’est pas nulle.",
    },
    alerts: {
      title: "Alertes techniques ouvertes",
      lead: "Les alertes AL48 à AL63 (15 RG165) : chacune s’affiche ici dès sa levée. Par e-mail, AL48, AL49 et AL50 (une partie de la plateforme est inaccessible) partent aussitôt ; toutes les autres tiennent dans un seul e-mail par jour.",
      empty: "Aucune alerte technique ouverte.",
      columns: {
        alert: "Alerte",
        since: "Ouverte depuis",
        notified: "Dernier e-mail",
        value: "Mesure et seuil",
      },
      notified: (time: string, count: number) =>
        `${time} (${count} envoi${count > 1 ? "s" : ""})`,
      notNotified: "pas encore envoyé",
      subject: (subject: string) => `concerne ${subject}`,
      none: "aucune",
      /** « 1 · erreur nouvelle sur une route »: the count, then the only one by its title. */
      summary: (count: number, title: string | null) =>
        title === null ? `${count}` : `${count} · ${title}`,
      titles: {
        AL48: "Délivrabilité du code de connexion hors seuil",
        AL49: "Site injoignable",
        AL50: "Worker arrêté",
        AL51: "Nouvelle erreur serveur, ou régression",
        AL52: "Taux d’erreurs serveur",
        AL53: "Lenteur de l’API",
        AL54: "Lenteur des pages",
        AL55: "Pic d’appels (information)",
        AL56: "Réponses 429 en hausse",
        AL57: "Service saturé",
        AL58: "Base saturée",
        AL59: "Code de connexion visé",
        AL60: "Purge horaire en défaut",
        AL61: "Webhook Brevo : appels ignorés",
        AL62: "Webhook Brevo hors plages",
        AL63: "Demande de données exécutée, non close",
        AL66: "Quota d’un réseau social",
        AL67: "Synchronisations d’un réseau social en échec",
        AL72: "Connexion sociale sans synchronisation",
      } as Readonly<Record<string, string>>,
      untitled: "Alerte technique",
    },
    /** SAI-07 (jalons/sai/ecrans.md §2): the quotas and the errors of the social connectors, by provider. */
    social: {
      title: "Connecteurs sociaux et quotas",
      lead: "Lecture seule : le quota de la tranche courante de chaque réseau actif, les synchronisations de la dernière heure et les connexions à rafraîchir. Aucune mesure n’est prise d’ici.",
      empty: "Aucun fournisseur social actif.",
      asOf: (time: string) => `Mesuré à ${time}`,
      columns: {
        provider: "Fournisseur",
        quota: "Quota",
        sync: "Synchros 60 min",
        error: "Dernier code d’erreur",
        stale: "Connexions à rafraîchir",
      },
      quota: {
        /** « 812 sur 1 000 (81 %) ». */
        used: (used: string, budget: string, share: string) =>
          `${used} sur ${budget} (${share} %)`,
        none: "Aucune tranche en cours",
        states: {
          normal: "Normal",
          warning: "Attention : seuil d’alerte atteint",
        },
        saturated: "Saturé : en pause",
        saturatedUntil: (time: string) => `Saturé : en pause jusqu’à ${time}`,
      },
      sync: {
        none: "Aucune synchronisation",
        counts: (done: number, failed: number) =>
          `${done} terminée${done > 1 ? "s" : ""}, ${failed} en échec`,
      },
      error: { none: "Aucun" },
      stale: {
        none: "Aucune",
        count: (count: string) =>
          `${count} sans synchronisation depuis plus de 25 jours`,
      },
    },
    worker: {
      title: "Worker et tâches périodiques",
      facts: { worker: "Worker", badgeCycle: "Cycle des badges" },
      state: {
        running: "actif",
        silent: "silencieux",
        unknown: "non évalué",
      },
      lastBeat: (state: string, age: string) =>
        `${state} · dernier battement il y a ${age}`,
      cycle: {
        never: "jamais passé",
        today: "aujourd’hui",
        on: (date: string) => `le ${date}`,
        passed: (day: string, time: string) => `passé ${day} à ${time}`,
        failed: (day: string, time: string) => `en échec ${day} à ${time}`,
        running: (day: string, time: string) => `en cours, ${day} à ${time}`,
      },
      processes: "Instances du worker",
      threshold: (seconds: number) => `Délai d’alerte AL50 : ${seconds} s`,
      noBeat: "Aucun battement n’a jamais été enregistré.",
      columns: {
        instance: "Instance",
        version: "Version",
        started: "Démarré",
        beat: "Dernier battement",
        turn: "Dernier tour de boucle",
        state: "État",
      },
      beating: "bat",
      silent: "silencieux",
      notEvaluated: "non évalué",
      turnHint:
        "Un worker qui bat sans terminer de tour est occupé par une longue tâche ou bloqué : regardez l’âge du dernier tour.",
      tasks: {
        title: "Tâches périodiques",
        empty: "Aucune tâche périodique n’a encore tourné.",
        columns: {
          task: "Tâche",
          period: "Période",
          started: "Début",
          finished: "Fin",
          outcome: "Résultat",
        },
        names: {
          brevo_reconciliation: "Réconciliation Brevo",
          auth_orphan_purge: "Purge des comptes d’authentification orphelins",
          brevo_inbound_purge: "Purge des retours Brevo",
          data_export_purge: "Purge des exports de données",
          ops_retention: "Conservation et purges de la surveillance",
          storage_purge: "Purge des fichiers déposés",
          verification_expiry: "Expiration des codes de vérification",
          badge_lifecycle: "Péremption des badges",
          campaign_closure: "Clôture automatique des campagnes",
          supply_counters: "Compteurs de masse critique",
          application_draft_purge: "Purge des brouillons de candidature",
          introduction_acceptance_deadlines:
            "Relances et expiration des mises en relation",
          message_reminders: "Rappels des messages non lus",
          read_crosscheck: "Contrôle croisé des lectures journalisées",
          conversation_archive: "Archivage des conversations closes",
          audit_chain_check: "Vérification de la chaîne d’audit",
          audit_head_publication: "Publication de la tête du registre d’audit",
        },
        outcomes: {
          succeeded: "réussie",
          failed: "en échec",
        } as Readonly<Record<string, string>>,
        running: "en cours",
      },
    },
    errors: {
      title: "Groupes d’erreurs",
      filter: "Afficher",
      source: "Origine",
      sources: {
        all: "Serveur et navigateur",
        server: "Serveur",
        browser: "Navigateur",
      },
      filters: {
        open: "Ouvertes",
        regression: "Régressions",
        new: "Nouvelles",
        acknowledged: "Prises en compte",
        fixed: "Corrigées",
        ignored: "Ignorées",
        all: "Toutes",
      },
      chip: (label: string, count: number | null) =>
        count === null ? label : `${label} (${count})`,
      empty: {
        open: "Aucune erreur ouverte.",
        regression: "Aucune régression.",
        other: "Aucun groupe dans cet état.",
      },
      truncated: (cap: number) =>
        `Seuls les ${cap} groupes les plus récents sont affichés.`,
      columns: {
        status: "État",
        error: "Erreur",
        route: "Route",
        count: "Occurrences",
        first: "Première",
        last: "Dernière",
        versions: "Versions",
        detail: "Détail",
      },
      statuses: {
        new: "nouvelle",
        acknowledged: "prise en compte",
        fixed: "corrigée",
        ignored: "ignorée",
      },
      regression: (count: number) =>
        count > 1 ? `régression (${count} fois)` : "régression",
      services: {
        api: "API",
        worker: "Worker",
        web: "Site (navigateur)",
        backoffice: "Backoffice (navigateur)",
      },
      versions: (first: string, last: string) =>
        first === last ? first : `${first} → ${last}`,
      noRoute: "hors requête",
      /** « worker · lead.sync »: who raised it and on which route or task. */
      serviceRoute: (service: string, route: string) => `${service} · ${route}`,
      show: "Voir les occurrences",
      hide: "Masquer les occurrences",
      detailTitle: (type: string) => `Occurrences de ${type}`,
      detailLead:
        "Les 50 plus récentes, conservées 30 jours. Le numéro de requête mène aux journaux Railway ; le compte est un identifiant, jamais un nom.",
      detailEmpty:
        "Aucune occurrence conservée (au-delà de 30 jours, ou au-delà du plafond par minute).",
      detailColumns: {
        when: "Date",
        service: "Service",
        version: "Version",
        route: "Route",
        request: "Requête",
        account: "Compte",
        message: "Message",
      },
      stack: "Pile nettoyée",
      userAgent: (summary: string) => `navigateur : ${summary}`,
      unverified: "source navigateur, texte non vérifié",
    },
    traffic: {
      title: "Appels, durées et erreurs de l’API",
      lead: "Par route (son modèle, jamais l’adresse réelle). Le p95 est calculé à la lecture sur les histogrammes de toutes les instances additionnés : c’est la borne haute de la tranche qui le contient.",
      window: "Période",
      windows: { hour: "1 heure", day: "24 heures", week: "7 jours" },
      sort: "Trier par",
      sorts: { calls: "appels", p95: "p95", errors: "taux d’erreurs" },
      total: "Toutes les routes",
      empty: "Aucun appel mesuré sur cette période.",
      columns: {
        route: "Route",
        calls: "Appels / min",
        p95: "p95",
        errors: "Erreurs 5xx",
        throttled: "429",
        curves: "Courbes : appels, p95, erreurs",
      },
      callsTotal: (count: number) => `${count} appel${count > 1 ? "s" : ""}`,
      errorsCell: (count: number, rate: string) => `${count} (${rate})`,
      curveCalls: "Appels par minute",
      curveP95: "p95",
      curveErrors: "Taux d’erreurs 5xx",
      curveLabel: (name: string, last: string, peak: string) =>
        `${name} : dernier point ${last}, maximum ${peak}`,
      curveEmpty: (name: string) => `${name} : rien de mesuré`,
      bucket: (size: string) => `Un point = ${size}.`,
      totalLine: (calls: string, rate: string, p95: string, errors: string) =>
        `${calls} · ${rate} / min · p95 ${p95} · erreurs 5xx ${errors}`,
      range: (from: string, now: string) => `${from} → ${now}`,
      inProgress: "Le dernier point de chaque courbe est la tranche en cours.",
      read: {
        title: "Comment lire un ralentissement",
        columns: { calls: "Appels", durations: "Durées", reading: "Lecture" },
        rows: [
          [
            "En hausse",
            "Normales",
            "Pic absorbé : rien à faire, noter son origine.",
          ],
          [
            "En hausse",
            "Dégradées",
            "Le pic ralentit le site : augmenter les ressources Railway du service, vérifier la base.",
          ],
          [
            "Normaux",
            "Dégradées",
            "Défaut interne (requête lente, base, fournisseur externe) : ce tableau désigne la route, pg_stat_statements la requête.",
          ],
          [
            "Chute brutale",
            "—",
            "Site injoignable ou panne en amont : voir la sonde, puis l’état de Railway et de Supabase.",
          ],
        ] as ReadonlyArray<readonly [string, string, string]>,
        origin:
          "Le premier suspect d’un pic est INFLUXX lui-même : un envoi de masse ou une campagne ramène des milliers de visiteurs en quelques minutes.",
      },
    },
    processes: {
      title: "Processus et base de données",
      lead: "Le retard de la boucle d’événements est le signe de lenteur le plus direct d’un service Node. Les relevés sont à la minute.",
      empty: "Aucun processus n’a écrit de relevé depuis 24 heures.",
      columns: {
        process: "Processus",
        last: "Dernier relevé",
        loop: "Retard de boucle (p99)",
        loopHour: "Sur 1 h : moyenne · maximum",
        memory: "Mémoire (RSS)",
        cpu: "Processeur",
      },
      services: { api: "API", worker: "Worker" },
      stale: "relevé interrompu ?",
      loopHour: (average: string, maximum: string) => `${average} · ${maximum}`,
      peak: (value: string) => `pic ${value} sur 1 h`,
      database: {
        title: "Connexions à la base",
        none: "Aucun relevé de connexions : le worker les relève chaque minute.",
        now: (connections: number, max: number, share: number) =>
          `${connections} connexions sur ${max} (${share} % du maximum de la grappe)`,
        peak: (peak: number) => `Pic des 24 dernières heures : ${peak}`,
        stale: (age: string) =>
          `Dernier relevé il y a ${age} : le relevé est interrompu.`,
        curveLabel: (last: number, peak: number) =>
          `Connexions, dernière heure : dernier point ${last}, maximum ${peak}`,
      },
    },
  },
  /**
   * L2C-16 (17b §2.2, §2.3, §2.8, §4.1, §4.2; 15 RG27, RG28, RG32, RG33, RG34, RG119, RG121): the list
   * template of the queues and queue 1. A state is always a written label, never a colour alone.
   */
  queueList: {
    lead: "Première soumission, ou modification d’un champ d’un profil publié : prenez l’entrée en charge, lisez-la, puis publiez ou refusez.",
    countersTitle: "Compteurs de la file",
    /** The summary line (E16.1-S03): each figure is written bold by the screen, these are the words after it. */
    summaryPending: "en attente",
    summaryOldest: "plus ancienne",
    summaryOverdue: "hors délai",
    summaryUnclaimed: "sans preneur",
    summaryPolicy: (decision: string, claim: string | null) =>
      `· délai de décision ${decision}${claim === null ? "" : `, prise en charge ${claim}`}`,
    businessMinutes: (words: string) => `${words} ouvrées`,
    calendarMinutes: (words: string) => `${words} en continu`,
    filters: "Filtres de la file",
    all: "tous",
    allFeminine: "toutes",
    overdueOnly: "Hors délai seuls",
    holder: "Verrou",
    holderOptions: { free: "Libre", me: "Pris par moi" },
    holderOther: "un autre commercial",
    owner: "Responsable",
    ownerOptions: { none: "Sans responsable" },
    ownerOther: "un commercial précis",
    alert: "Alerte",
    alertOptions: { true: "Avec alerte seulement" },
    kind: "Origine",
    country: "Pays",
    chipRemove: (label: string) => `Retirer le filtre : ${label}`,
    chip: (name: string, value: string) => `${name} : ${value}`,
    chipsLabel: "Filtres actifs",
    reset: "Réinitialiser",
    period: "Période de dépôt",
    periodFrom: "Du",
    periodTo: "Au",
    periodHelp: "Bornes incluses, dans votre fuseau horaire.",
    /** The pill of a period that is on: « Période de dépôt : du 01/11/2026 au 05/11/2026 ». */
    periodSet: (words: string) => `Période de dépôt : ${words}`,
    periodBoth: (from: string, to: string) => `du ${from} au ${to}`,
    periodSince: (from: string) => `depuis le ${from}`,
    periodUntil: (to: string) => `jusqu’au ${to}`,
    periodApply: "Appliquer",
    periodCancel: "Annuler",
    periodInvalid: "La période doit commencer avant de finir.",
    /** A day is typed as text (C47): its model in the empty field, and the sentence that refuses it. */
    periodPlaceholder: "jj/mm/aaaa",
    periodFormatError: "Écrivez la date au format jj/mm/aaaa.",
    ownFilters: "Filtres propres à cette file",
    /** The pages of the list: capped by the server (RG34), one at a time, never an infinite scroll. */
    pagination: "Pages de la file",
    page: (number: number) => `Page ${number}`,
    pagePrevious: "Page précédente",
    pageNext: "Page suivante",
    pageFirst: "Première page",
    pageEmpty: "Cette page ne contient plus d’entrée.",
    tableLabel: "Entrées de la file Profils marque à valider",
    columns: {
      due: "Échéance",
      kind: "Origine",
      brand: "Marque",
      legalName: "Raison sociale",
      country: "Pays",
      completeness: "Complétude",
      modified: "Champs modifiés",
      owner: "Responsable",
      holder: "Verrou",
    },
    /** The line over the table (E16.1-S10): the count of the page, the filters said, the sort in force. */
    count: (count: number) => `${count} ${count > 1 ? "entrées" : "entrée"}`,
    countOnPage: (count: number) => `${count} entrées sur cette page`,
    countFiltered: (count: number) =>
      `${count} ${count > 1 ? "entrées" : "entrée"}, filtres actifs`,
    sortedByDue: "triées par échéance, la plus proche d’abord",
    /** « ▲ » is no longer drawn (E16-Q04): `aria-sort` says the sort. */
    sortMark: "",
    dueOverdue: (since: string) => `HORS DÉLAI depuis ${since}`,
    /** E16-Q04: a duration alone, no date. */
    dueLate: (since: string) => `hors délai · ${since}`,
    dueIn: (left: string) => `dans ${left}`,
    dueAt: (at: string) => `échéance ${at}`,
    lockFree: "libre",
    lockSince: (name: string, time: string) => `${name} depuis ${time}`,
    lockMe: "Vous",
    lockDot: (name: string, time: string) => `${name} · ${time}`,
    none: "aucun",
    lockUnknown: "Un collègue",
    escalatedShort: "ancienneté au-delà du seuil",
    kinds: { submission: "Première soumission", revision: "Modification" },
    unset: "non renseigné",
    completeness: (percent: number | null) =>
      percent === null ? "non renseigné" : `${percent} %`,
    fields: {
      "advertiser.brand_name": "Nom de la marque",
      "advertiser.logo": "Logo",
      "advertiser.tagline": "Accroche",
      "advertiser.presentation": "Présentation",
      "advertiser.website_domain": "Site web",
      "advertiser.contact_role": "Fonction de l’interlocuteur",
      "advertiser.primary_sector": "Secteur principal",
    },
    alerts: {
      direct_contact: "Coordonnée possible dans un champ public",
      duplicate_brand: "Marque semblable déjà publiée",
      duplicate_domain: "Site web déjà utilisé par une marque publiée",
      unusual_website_domain: "Domaine du site inhabituel",
    },
    /** The short alerts of queue 1 beside the name (E16.1-S13); the long ones stay on the dossier. */
    alertsShort: {
      direct_contact: "coordonnée possible",
      duplicate_brand: "marque semblable publiée",
      duplicate_domain: "site déjà utilisé",
      unusual_website_domain: "domaine inhabituel",
    },
    /** The notes of the foot of queue 1 (E16.1-S19). */
    footLegalNameUnset: "raison sociale non demandée pour ces entrées",
    footWholeProfile: "une première soumission porte sur tout le profil",
    footMove: "ligne suivante, précédente",
    footOpen: "ouvrir (prend en charge)",
    footKeys: { next: "j", previous: "k", open: "Entrée", and: "·" },
    /** The list of the shortcuts, declared to the shell (E16.1-S22). */
    keyRows: {
      move: "Ligne suivante, précédente",
      open: "Ouvrir l’entrée (la prend en charge) ou la fiche",
      help: "Cette aide",
    },
    openEntryOf: (brand: string) => `Ouvrir l’entrée de ${brand}`,
    openEntryAlerted: (label: string, alerts: string) => `${label} — ${alerts}`,
    loading: "Chargement de la file…",
    /** bo.queue.empty (15 RG32): a normal state, in the success tone. */
    empty: "Aucune entrée en attente.",
    emptySince: (age: string) =>
      `Aucune entrée en attente — la dernière a été traitée il y a ${age}.`,
    /** The empty queue (E16.1-S21, E16-Q05): « vide depuis » is not served, the last decision is. */
    emptyTitle: "Aucune entrée à traiter.",
    emptyLast: (age: string) => `La dernière a été traitée il y a ${age}.`,
    emptyNewSubmissions: "Les nouvelles soumissions s’y rangent par échéance.",
    emptyNewEntries: "Les nouvelles entrées s’y rangent par échéance.",
    backToDashboard: "Revenir au tableau de bord",
    noMatch: "Aucune entrée ne correspond à ces filtres.",
    error: "La file n’a pas pu être chargée.",
    forbidden:
      "Vous n’avez pas le droit d’effectuer cette action. La tentative a été enregistrée. Rôle requis : commercial ou administrateur.",
  },
  /** L2C-16 (06 RG72, RG7; 15 RG28): the queue counters on the dashboard. */
  queueSummary: {
    escalated: (count: number, atLeast: boolean) =>
      `${atLeast ? "Au moins " : ""}${count} ${count > 1 ? "entrées ont" : "entrée a"} dépassé le seuil d’alerte d’ancienneté.`,
    seeEscalated: "Voir les entrées hors délai",
    /** Queue 4 joins the dashboard (L2E-21): each warning names its queue. */
    escalatedOf: (name: string, words: string) => `${name} : ${words}`,
    seeEscalatedOf: (name: string) => `Voir les entrées hors délai — ${name}`,
    error: "Les compteurs de la file n’ont pas pu être chargés.",
  },
  /**
   * L2E-21 (08 RG61 to RG66, RG98, CA42 to CA44; 17b §3.7; l2e-fiche invariant 10): queue 4, one table
   * seen as two lists, creators and brands, never a mixed screen. A state is written, the colour only
   * underlines it. The list carries no handle, no figure, no code (the dossier of the opening has them).
   */
  verificationQueue: {
    creators: {
      lead: "Demandes de badge des créateurs, réseau par réseau : propriété du compte, puis audience. Ouvrir une demande la prend en charge ; vous constatez vous-même, puis vous accordez ou vous refusez avec un motif.",
      tableLabel: "Demandes de la file Vérifications des créateurs",
      openEntryOf: (name: string) => `Ouvrir la demande de ${name}`,
      unnamed: "Créateur sans alias",
    },
    brands: {
      lead: "Demandes de badge des marques : domaine du site, puis immatriculation au registre public. Ouvrir une demande la prend en charge ; vous constatez vous-même, puis vous accordez ou vous refusez avec un motif.",
      tableLabel: "Demandes de la file Vérifications des marques",
      openEntryOf: (name: string) => `Ouvrir la demande de ${name}`,
      unnamed: "Marque sans nom",
    },
    columns: {
      due: "Échéance",
      level: "Niveau",
      network: "Réseau",
      creator: "Créateur",
      brand: "Marque",
      country: "Pays",
      submitted: "Déposée le",
      opened: "Ouverte par",
      age: "Ancienneté",
      owner: "Responsable",
      holder: "Verrou",
    },
    openedBy: {
      member: "le membre",
      agent: "l’équipe",
    },
    levels: {
      account_verified: "Compte vérifié",
      audience_verified: "Audience vérifiée",
      brand_verified: "Marque vérifiée",
    },
    networks: {
      instagram: "Instagram",
      tiktok: "TikTok",
      youtube: "YouTube",
      facebook: "Facebook",
      linkedin: "LinkedIn",
      x: "X",
      snapchat: "Snapchat",
      twitch: "Twitch",
      pinterest: "Pinterest",
      threads: "Threads",
    } as Readonly<Record<string, string>>,
    noNetwork: "—",
    /** The filters of 08 RG62 that the common bar does not carry. */
    filters: {
      sort: "Tri",
      level: "Niveau",
      network: "Réseau",
      reexamine: "À réexaminer",
      reexamineOnly: "À réexaminer seulement",
    },
    sorts: {
      age: "Ancienneté, la plus ancienne d’abord",
      sla: "Échéance la plus proche",
      level: "Niveau demandé",
      network: "Réseau",
    },
    /** The reading of the sort in force, after the count over the table (RG62). */
    sortedBy: {
      age: "triées par ancienneté, la plus ancienne d’abord",
      sla: "triées par échéance, la plus proche d’abord",
      level: "triées par niveau demandé",
      network: "triées par réseau",
    },
    /** RG63, RG55: informative, never a refusal; the gap between declared and observed exists after the typing only. */
    alerts: {
      prior_rejections: "Refus antérieurs sur ce réseau et ce niveau",
      same_handle_elsewhere: "Un autre compte déclare le même identifiant",
      handle_verified_elsewhere:
        "Cet identifiant porte déjà un badge sur un autre compte",
    },
    reexamine: (reason: string, since: string) =>
      `À réexaminer : ${reason}, depuis ${since}`,
    reexamineReasons: {
      network_unreachable: "réseau injoignable",
      evidence_technical: "pièce inexploitable techniquement",
      registry_unavailable: "registre indisponible",
      storage_unavailable: "stockage indisponible",
    },
  },
  /**
   * L2C-17 (17b §2.4 to §2.6, §4.3, §4.8, §4.11; 15 RG27 C1 to C8, RG114 to RG117; 06 RG6, RG9, RG19,
   * RG65, RG66; jalons/l2c/file.md A3, A6, A8, A9): the decision screen of queue 1. The messages to the
   * brand are never written here: they come from apps/api with the reasons (what the agent reads is
   * what the brand receives, RG66).
   */
  queueReview: {
    markerLabel: "consultation enregistrée",
    /** RUJ-05 (E05.1-S04): the record of the account, a logged read said before the click. */
    record: "Fiche du compte",
    recordMark: "lecture enregistrée",
    /** RUJ-05 (E05.1-S05): the one line of facts under the title. */
    head: {
      kinds: {
        submission: "Première soumission",
        revision: "Modification d’un profil publié",
      },
      filed: (at: string) => `déposée le ${at}`,
      due: (at: string) => `échéance ${at}`,
      late: (since: string) => `Hors délai depuis ${since}`,
      byMe: (time: string) => `prise en charge par vous à ${time}`,
      dayAt: (day: string, time: string) => `${day} à ${time}`,
    },
    skip: "Aller à la décision",
    /** RUJ-05 (E05.1-S07 to S09; P §6): what the agent knows before reading. */
    know: {
      submission:
        "Première soumission : tout le profil est à examiner, aucune version validée n’existe encore.",
      revision: (count: number, fields: string) =>
        count === 1
          ? `Modification d’un profil publié : 1 champ modifié, ${fields}. Le reste est déjà validé.`
          : `Modification d’un profil publié : ${count} champs modifiés, ${fields}. Le reste est déjà validé.`,
      and: " et ",
      fields: {
        "advertiser.brand_name": "le nom commercial",
        "advertiser.logo": "le logo",
        "advertiser.presentation": "la présentation",
        "advertiser.tagline": "l’accroche",
        "advertiser.website_domain": "le site web",
        "advertiser.contact_role": "la fonction de l’interlocuteur",
        "advertiser.primary_sector": "le secteur principal",
      },
    },
    /** RUJ-05 (E05.1-S10 to S20; P E05-Q07, E05-Q16): the checks, their questions, never a verdict. */
    check: {
      lead: "Ce que les créateurs liront si vous publiez. À droite, les motifs de refus que chaque élément peut appeler : des questions, jamais un verdict.",
      labels: {
        brandName: "Nom commercial",
        logo: "Logo",
        tagline: "Accroche",
        presentation: "Présentation",
        primarySector: "Secteur principal",
        websiteDomain: "Site web",
        contactRole: "Fonction de l’interlocuteur",
      },
      changed: "Modifié",
      before: "Avant :",
      reasonsOne: "Motif possible",
      reasonsMany: "Motifs possibles",
      noLogo: "Aucun logo déposé",
      length: (count: number, language: string) =>
        `${count} ${count === 1 ? "caractère" : "caractères"} · langue du compte : ${language}`,
      secondary: (sectors: string) => `Secteurs secondaires : ${sectors}`,
      near: (topics: string) =>
        `À rapprocher : thèmes recherchés « ${topics} » et la présentation ci-dessus.`,
      questions: {
        misleading_brand_name: "Nom commercial trompeur ?",
        duplicate_brand: "Doublon d’une marque inscrite ?",
        logo_non_compliant: "Logo non conforme ?",
        contact_in_public_field: "Coordonnée directe ?",
        illicit_content: "Contenu illicite ?",
        presentation_insufficient:
          "Présentation trop courte ou incompréhensible ?",
        sector_inconsistent: "Secteur manifestement incohérent ?",
      },
    },
    layers: { public: "public", internal: "interne" },
    /**
     * RUJ-05b (E05.1-S11, E05b.2; the mockup proto-marque.html, state `soumise`): the link to the submitted version of
     * the brand page and the page itself, in the words a creator reads (apps/web, brand page and brand profile).
     */
    preview: {
      link: "Voir la page publique (version soumise)",
      newTab: "(nouvel onglet)",
      crumb: "Version soumise",
      bannerTitle: "Version soumise, non publiée.",
      banner:
        "Aperçu ouvert depuis le backoffice : c’est ce que les créateurs verront si le profil est publié.",
      loading: "Chargement de l’aperçu…",
      unavailableTitle: "L’aperçu n’est pas disponible",
      unavailable:
        "Il se lit depuis l’écran de décision de l’entrée, qui doit rester affiché dans son onglet. Ouvrez cet écran, puis réessayez.",
      retry: "Réessayer",
      badge: "Marque vérifiée",
      glanceTitle: "En bref",
      verifiedBy: "Marque vérifiée par INFLUXX",
      people: "personnes",
      since: "sur INFLUXX depuis",
      sizeBands: {
        "1_10": "1–10",
        "11_50": "11–50",
        "51_250": "51–250",
        "251_1000": "251–1 000",
        "1001_plus": "1 000+",
      } as Readonly<Record<string, string>>,
      presentation: "Présentation",
      more: "Lire la suite",
      less: "Réduire",
      looking: {
        title: "Ce qu’elle recherche",
        topics: "Thématiques",
        networksFormats: "Réseaux et formats",
        audienceCountries: "Audience visée",
        workingLanguages: "Langues de travail",
      },
      work: {
        title: "Façon de travailler",
        collaborationRhythm: "Rythme de collaboration",
        usageRights: "Droits d’usage",
        exclusivity: "Exclusivité",
        nonMonetary: "Contreparties non monétaires",
        website: "Site web",
        terms:
          "Les conditions financières se négocient avec votre commercial INFLUXX, qui organise la mise en relation.",
      },
      internal: "visible des agents INFLUXX seulement",
      /**
       * Where a creator reads other words than the dossier's (apps/web brand-profile `reference`), the creator's:
       * held equal to them by tests/brand-submitted-view.test.ts.
       */
      sectors: {
        gambling: "Jeux d’argent et paris",
        finance: "Finance (banque, assurance, placements)",
        health: "Santé (médicaments, dispositifs, compléments)",
        crypto: "Crypto-actifs",
        adult: "Contenu adulte",
        beauty_personal_care: "Beauté et soins",
        fashion_accessories: "Mode et bijoux",
        food_beverages: "Alimentation et boissons sans alcool",
        consumer_electronics: "Électronique",
        baby_kids: "Puériculture",
        pet_care: "Animalerie",
        retail_ecommerce: "Distribution et e-commerce",
        nonprofit_public: "Associations et organismes publics",
      } as Readonly<Record<string, string>>,
      topics: {
        wellness: "Bien-être et santé",
        family: "Famille et parentalité",
        home: "Maison, jardin et DIY",
        tech: "High-tech",
        entertainment: "Humour et divertissement",
        culture: "Cinéma, séries, livres et arts",
        education: "Éducation et vulgarisation",
        business_finance: "Business et finances personnelles",
        automotive: "Auto et moto",
      } as Readonly<Record<string, string>>,
      formats: {
        tiktok_carousel: "Carrousel photo TikTok",
        youtube_video: "Vidéo dédiée YouTube",
        youtube_integration: "Intégration dans une vidéo YouTube",
      } as Readonly<Record<string, string>>,
      yes: "Oui",
      no: "Non",
      rhythms: {
        one_off: "Collaboration ponctuelle",
        recurring: "Collaborations récurrentes",
        ambassador: "Programme ambassadeur",
      } as Readonly<Record<string, string>>,
      usageRights: {
        organic_repost: "Repost organique",
        paid_whitelisting: "Whitelisting publicitaire",
        media_buy: "Achat média",
      } as Readonly<Record<string, string>>,
      exclusivities: {
        none: "Aucune exclusivité",
        le_1m: "Jusqu’à 1 mois",
        le_3m: "Jusqu’à 3 mois",
        negotiable: "À discuter",
      } as Readonly<Record<string, string>>,
    },
    /** RUJ-05 (E05.1-S23, S24). */
    unsetList: (fields: string) => `Non renseignés : ${fields}.`,
    account: {
      language: (language: string) => `compte en ${language}`,
      owner: (name: string) => `responsable : ${name}`,
      contactRole: (role: string) => `fonction de l’interlocuteur : ${role}`,
      completeness: (percent: number) => `profil complet à ${percent} %`,
    },
    /** RUJ-05 (E05.1-S26; P §6): the events the opening serves, and none other (E05-Q08). */
    history: {
      events: (count: number) =>
        count === 1 ? "1 événement" : `${count} événements`,
      filed: "Déposée par la marque",
      taken: (name: string | null) =>
        name === null ? "Prise en charge" : `Prise en charge par ${name}`,
      lifted: (name: string | null) =>
        name === null ? "Verrou levé" : `Verrou levé par ${name}`,
      published: (name: string | null) =>
        name === null ? "Publié" : `Publié par ${name}`,
      rejected: (name: string | null) =>
        name === null ? "Refusé" : `Refusé par ${name}`,
      withdrawn: "Retirée de la file",
    },
    mark: "▮",
    separator: " · ",
    parenthesized: (words: string) => `(${words})`,
    loggedLine: (name: string, at: string) =>
      `Consultation enregistrée : ${name}, ${at}.`,
    back: "Retour à la file",
    loading: "Ouverture de l’entrée…",
    errors: {
      forbidden:
        "Vous n’avez pas le droit d’ouvrir cette entrée. La tentative a été enregistrée. Rôle requis : commercial ou administrateur.",
      conflictOfInterest:
        "Cette entrée est celle d’une marque dont vous êtes le responsable : vous ne pouvez ni la lire ni la décider. Un autre commercial la traitera.",
      notFound: "Cette entrée n’existe pas ou n’est plus disponible.",
      unavailable:
        "L’entrée n’a pas pu être ouverte. Rien n’a été modifié. Réessayez dans quelques minutes.",
    },
    banner: {
      byOther: (name: string, time: string) =>
        `En cours — ${name}, depuis ${time}.`,
      byOtherUnknown: "En cours — un collègue la traite.",
      readOnly: "Vous pouvez lire, vous ne pouvez pas décider.",
      expiresSoon: (minutes: number) =>
        `Votre prise en charge expire dans ${minutes} min.`,
      extend: "Prolonger",
      extended: (time: string) => `Prise en charge prolongée jusqu’à ${time}.`,
      expired:
        "Votre prise en charge a expiré : vous ne pouvez plus décider. Reprenez l’entrée.",
      resume: "Reprendre l’entrée",
      forcedRelease: (admin: string, time: string, reason: string) =>
        `Votre prise en charge a été levée par ${admin} à ${time} : ${reason}.`,
      forcedReleaseUnknown: "un administrateur",
    },
    notices: {
      heldByOther:
        "Un collègue vient de prendre cette entrée en charge : elle est maintenant en lecture seule. Votre saisie est conservée.",
      lifted:
        "Votre prise en charge a été levée par un administrateur. L’entrée est rouverte, relisez-la avant de décider. Votre saisie est conservée.",
      notHeld:
        "Votre prise en charge n’était plus valable. L’entrée est rouverte, relisez-la avant de décider. Votre saisie est conservée.",
      stale:
        "Le profil a changé depuis votre lecture : il est relu ci-dessous et rien n’a été enregistré. Relisez-le, puis décidez de nouveau. Votre saisie est conservée.",
      closed:
        "Cette entrée a été clôturée entre-temps : rien n’a été enregistré.",
      profileState:
        "Le profil n’est plus dans un état que cette entrée peut décider : rien n’a été enregistré.",
      lifted_by_you: (holder: string) =>
        `Le verrou de ${holder} est levé et vous avez pris l’entrée en charge.`,
      liftedNoName: "Le verrou est levé et vous avez pris l’entrée en charge.",
    },
    modifiedAfter: "modifié après examen",
    modifiedAfterLine: (fields: string) =>
      `Modifié après votre première lecture : ${fields}.`,
    sections: {
      written: "Ce qui a été écrit",
      know: "À savoir",
      check: "À contrôler",
      look: "Ce qu’elle recherche",
      conditions: "Entreprise et conditions",
      account: "Compte",
      history: "Historique de l’entrée",
      contact: "Interlocuteur de la marque",
      decision: "Décision",
    },
    facts: {
      brandName: "Nom de la marque",
      country: "Pays",
      language: "Langue du compte",
      owner: "Responsable",
      primarySector: "Secteur principal",
      secondarySectors: "Secteurs secondaires",
      companySize: "Taille de l’entreprise",
      websiteDomain: "Site web",
      tagline: "Accroche",
      presentation: "Présentation",
      targetMarkets: "Marchés visés",
      workingLanguages: "Langues de travail",
      topics: "Thèmes recherchés",
      networks: "Réseaux",
      formats: "Formats",
      audienceCountries: "Pays d’audience visés",
      usageRights: "Droits d’usage",
      exclusivity: "Exclusivité",
      rhythm: "Rythme de collaboration",
      nonMonetary: "Contreparties non monétaires",
      contactRole: "Fonction de l’interlocuteur",
      completeness: "Complétude",
      status: "État du profil",
    },
    companySizes: {
      "1_10": "1 à 10 personnes",
      "11_50": "11 à 50 personnes",
      "51_250": "51 à 250 personnes",
      "251_1000": "251 à 1 000 personnes",
      "1001_plus": "Plus de 1 000 personnes",
    },
    statuses: {
      draft: "Brouillon",
      pending_review: "En attente de validation",
      published: "Publié",
      rejected: "Refusé",
      suspended: "Suspendu",
    },
    yes: "oui",
    no: "non",
    unset: "non renseigné",
    none: "aucun",
    pendingChange: "modification proposée, voir « Ce qui a été écrit »",
    logo: {
      active: "Logo actif",
      inReview: "Logo en examen",
      none: "Aucun logo",
      line: (
        dimensions: string | null,
        size: string | null,
        activatedAt: string | null,
      ) =>
        [
          dimensions,
          size,
          activatedAt === null ? null : `déposé le ${activatedAt}`,
        ]
          .filter((part): part is string => part !== null)
          .join(" · ") || "caractéristiques indisponibles",
      dimensions: (width: number, height: number) => `${width} × ${height} px`,
      kilobytes: (kilobytes: number) => `${kilobytes} Ko`,
      alt: (label: string, brandName: string) =>
        `${label} de la marque ${brandName}`,
      loading: "Chargement de l’image…",
      failed:
        "L’image n’a pas pu être lue pour l’instant : ses caractéristiques restent indiquées et la décision n’en dépend pas. Rechargez la page pour réessayer.",
    },
    written: {
      submission:
        "Première soumission : tout le profil ci-dessus est à examiner, aucune version validée n’existe encore.",
      columns: {
        field: "Champ",
        validated: "Version validée",
        proposed: "Version proposée",
      },
      tableLabel: "Modifications proposées en regard de la version validée",
      emptyValue: "(vide)",
      removed: "(retiré)",
      logoNew: "Nouveau logo (voir « Logo en examen »)",
      logoRemoved: "Retrait du logo",
      logoCurrent: "Logo actif",
      logoNoneYet: "Aucun logo",
      noRevision: "Aucune modification n’est en attente sur cette entrée.",
    },
    alerts: {
      none: "Aucune alerte sur cette entrée.",
      intro: "Les alertes informent : aucune ne bloque la décision.",
      direct_contact: (field: string, signals: string) =>
        `Coordonnée possible dans « ${field} » (${signals}).`,
      unusual_website_domain:
        "Le domaine du site web est inhabituel (caractères non latins ou domaine codé) : vérifiez qu’il s’agit bien de la marque.",
      duplicate_brand: (names: string) =>
        `Une marque publiée porte un nom semblable : ${names}.`,
      duplicate_domain: (names: string) =>
        `Une marque publiée utilise déjà ce site web : ${names}.`,
      signals: {
        email: "adresse e-mail",
        url: "lien",
        domain: "nom de domaine",
        phone: "numéro de téléphone",
        handle: "pseudo",
        messenger: "messagerie",
      },
      fields: {
        "advertiser.brand_name": "Nom de la marque",
        "advertiser.tagline": "Accroche",
        "advertiser.presentation": "Présentation",
        "advertiser.website_domain": "Site web",
      },
    },
    contact: {
      // RUJ-S §1: replaced (E05-Q14), the logged read is said by the hat
      lead: "Visible des agents INFLUXX seuls, jamais d’une marque ni d’un créateur.",
      /** RUJ-S §1, §7: born frozen with RUJ-05, the hat of C62 with the served hour of the opening. */
      hat: (time: string) => `Vue identifiée · lecture enregistrée à ${time}`,
      label: "Vue identifiée",
      mark: "donnée identifiée",
      firstName: "Prénom",
      email: "Adresse e-mail",
      phone: "Téléphone",
      url: "Lien",
    },
    decision: {
      lead: "Deux issues : publier, ou refuser avec un motif. La décision porte sur la version affichée.",
      readOnly:
        "Lecture seule : la décision appartient à la personne qui a pris l’entrée en charge.",
      publish: "Valider",
      reject: "Refuser avec motif",
      release: "Rendre la main",
      comment: "Commentaire interne (facultatif)",
      commentHelp:
        "Visible des seuls agents INFLUXX : jamais de la marque, ni dans l’e-mail.",
      commentCount: (count: string) => `${count} / 1 000 caractères`,
      messageInvite:
        "Message envoyé à la marque : choisissez un motif pour le voir.",
      /** RUJ-05 (E05.1-S31): the reminder of the keys, under the issues. */
      keysLine: [
        ["v", "valider"],
        ["r", "refuser"],
        ["l", "rendre la main"],
        ["Échap", "annuler sans perdre la saisie"],
      ],
      /** RUJ-05 (E05.1-S38): giving the entry back drops what was typed: asked first. */
      releaseTitle: "Rendre la main et revenir à la file ?",
      releaseLead:
        "Votre commentaire interne sera perdu. L’entrée redevient libre pour vos collègues.",
      releaseConfirm: "Rendre la main",
      releaseKeep: "Garder la main",
      commentTooLong: "Le commentaire dépasse 1 000 caractères.",
      busy: "Enregistrement…",
      publishTitle: "Publier ce profil ?",
      publishRecap: (brand: string, language: string) =>
        `Le profil de ${brand} sera publié tel qu’affiché ici, et la marque en sera informée par e-mail, en ${language}.`,
      publishRevisions: (count: number) =>
        count === 1
          ? "Une modification en attente sera appliquée."
          : `${count} modifications en attente seront appliquées.`,
      publishConfirm: "Confirmer la publication",
      publishCommentRecap: (comment: string) =>
        `Commentaire interne joint : « ${comment} »`,
      cancel: "Annuler",
      reasonTitle: "Refuser ce profil",
      reasonLegend: "Motif du refus (liste fermée)",
      reasonRequired: "Choisissez un motif avant de refuser.",
      reasonConfirm: "Refuser",
      messageToBrand: "Message envoyé à la marque :",
      nextStep: "Ce que la marque pourra faire :",
      otherMessage:
        "Message à la marque (20 à 500 caractères, sans coordonnée)",
      otherCount: (length: number, max: number, min: number) =>
        `${length} / ${max} caractères (${min} au moins).`,
      otherMessageHelp:
        "Ce texte est envoyé tel quel à la marque, à la suite de la phrase ci-dessus.",
      otherTooShort:
        "Le message à la marque doit compter au moins 20 caractères.",
      otherTooLong: "Le message à la marque dépasse 500 caractères.",
      otherDirectContact:
        "Le message contient une adresse, un numéro ou un lien : retirez-le, les coordonnées ne passent pas par ce message.",
      reasonLabels: {
        contact_in_public_field: "Coordonnée directe dans un champ public",
        presentation_insufficient:
          "Présentation trop courte ou incompréhensible",
        logo_non_compliant: "Logo non conforme",
        misleading_brand_name: "Nom commercial trompeur",
        sector_inconsistent: "Secteur manifestement incohérent",
        illicit_content: "Contenu illicite ou contraire aux CGU",
        duplicate_brand: "Doublon d’une marque déjà inscrite",
        other: "Autre — message rédigé par vous",
      },
      requiredMissing:
        "Un champ obligatoire manque au profil : la publication est impossible. Vous pouvez refuser avec un motif.",
      invalidReason:
        "Le motif choisi n’est pas valide. Choisissez-en un autre.",
      invalidMessage:
        "Le message à la marque est refusé : longueur ou contenu invalide.",
      invalidComment:
        "Le commentaire interne est refusé : 1 000 caractères au plus.",
      rejectedNotice: (brand: string, reason: string) =>
        `Profil de ${brand} refusé — ${reason}. La marque en est informée par e-mail.`,
      // RUJ-S §1: replaced (E05.1-S39), the hour of the decision in place of the name in the title
      publishedNotice: (time: string) =>
        `Profil publié à ${time}. La marque est prévenue par e-mail.`,
      lateMark:
        "Décision prise après l’échéance : elle est marquée comme telle.",
    },
    force: {
      button: "Lever le verrou",
      title: "Lever le verrou de cette entrée",
      lead: "Réservé aux administrateurs. Le titulaire en est informé à sa prochaine action, et la levée est enregistrée.",
      legend: "Motif de la levée (liste fermée)",
      reasons: {
        holder_absent: "Le titulaire est absent",
        overdue_entry: "L’entrée est hors délai",
        wrong_claim: "Prise en charge par erreur",
      },
      required: "Choisissez un motif avant de lever le verrou.",
      confirm: "Lever le verrou et prendre l’entrée",
    },
    closed: {
      published: "Cette entrée est close : le profil a été publié.",
      rejected: "Cette entrée est close : le profil a été refusé.",
      withdrawn: "Cette entrée est close : elle a été retirée de la file.",
      open: "Cette entrée est close.",
      decidedBy: (name: string, at: string) => `Décidée par ${name}, le ${at}.`,
      decidedAt: (at: string) => `Décidée le ${at}.`,
      late: "Décision prise après l’échéance.",
      reason: (reason: string) => `Motif : ${reason}.`,
      message: "Message reçu par la marque :",
      comment: "Commentaire interne :",
    },
    /** RUJ-05 (E05.1-S41): the rows of the one list of the shell, as drawn. */
    shortcuts: {
      publish: "Valider (ouvre le récapitulatif)",
      reject: "Ouvrir le choix du motif (ne refuse jamais seul)",
      release: "Rendre la main et revenir à la file",
      confirm: "Confirmer depuis le commentaire",
      escape: "Fermer sans perdre la saisie",
      ctrl: "Ctrl",
      enter: "Entrée",
    },
  },
  /**
   * L2E-22 (08 RG43 to RG55, RG56 to RG59, CA25 to CA33; 17b §3.7; modele §5): the decision screen of a
   * creator's request, queue 4. The sentences sent to the creator are never written here: they come from
   * apps/api with the reasons, from the very files of the e-mail (what the agent reads is what is sent).
   * The labels of the closed lists are the « Motif » column of 08 RG57 and the reasons of modele §5.
   */
  verificationReview: {
    titleCreator: (network: string, level: string) =>
      `Vérification ${network} — ${level}`,
    titleBrand: (name: string) => `Vérification de la marque — ${name}`,
    subtitle: (submittedAt: string) => `Demande déposée le ${submittedAt}`,
    back: "Retour à la file",
    loading: "Ouverture de la demande…",
    errors: {
      forbidden:
        "Vous n’avez pas le droit d’ouvrir cette demande. La tentative a été enregistrée. Rôle requis : commercial ou administrateur.",
      conflictOfInterest:
        "Cette demande est celle d’un compte dont vous êtes le responsable : vous ne pouvez ni la lire ni la décider. Un autre commercial la traitera.",
      notFound: "Cette demande n’existe pas ou n’est plus disponible.",
      unavailable:
        "La demande n’a pas pu être ouverte. Rien n’a été modifié. Réessayez dans quelques minutes.",
    },
    notices: {
      heldByOther:
        "Un collègue vient de prendre cette demande en charge : elle est maintenant en lecture seule. Votre saisie est conservée.",
      lifted:
        "Votre prise en charge a été levée par un administrateur. La demande est rouverte, relisez-la avant de décider. Votre saisie est conservée.",
      notHeld:
        "Votre prise en charge n’était plus valable. La demande est rouverte, relisez-la avant de décider. Votre saisie est conservée.",
      stale:
        "Le dossier a changé depuis votre lecture : il est relu ci-dessous et rien n’a été enregistré. Relisez-le, puis décidez de nouveau. Votre saisie est conservée.",
      closed:
        "Cette demande a été clôturée entre-temps : rien n’a été enregistré.",
      accountUnavailable:
        "Le compte n’est plus actif : rien n’a été enregistré. Refusez avec le motif « Compte suspendu ou en cours de suppression ».",
      lifted_by_you: (holder: string) =>
        `Le verrou de ${holder} est levé et vous avez pris la demande en charge.`,
      liftedNoName:
        "Le verrou est levé et vous avez pris la demande en charge.",
    },
    sections: {
      request: "La demande",
      evidence: "Les pièces",
      procedure: "Ce qu’il faut constater",
      record: "Ce que je constate",
      comparison: "Écarts avec le déclaré",
    },
    facts: {
      creator: "Créateur",
      country: "Pays",
      language: "Langue du compte",
      owner: "Responsable",
      network: "Réseau",
      level: "Niveau demandé",
      handle: "Identifiant déclaré",
      profile: "Profil public",
      submitted: "Déposée le",
      codeExpiry: "Le code à chercher expire le",
    },
    /** D83 A: who opened the request, and why (agents only; the member read the e-mail that told him). */
    opening: {
      title: "Origine de la demande",
      member: "Ouverte par le membre lui-même.",
      agent: "Ouverte par l’équipe INFLUXX, depuis la fiche du compte.",
      reason: (reason: string) => `Motif : ${reason}.`,
      comment: "Commentaire interne :",
    },
    unset: "non renseigné",
    noOwner: "aucun",
    handleHelp:
      "Pour retrouver le compte : jamais une valeur à recopier. Vous tapez ce que vous lisez.",
    profileLink: "Ouvrir le profil public (nouvel onglet, sans être connecté)",
    profileNoLink: "Aucun lien de profil public n’est enregistré.",
    badges: {
      title: "Badges déjà détenus",
      none: "Aucun badge n’a encore été accordé sur ce compte.",
      line: (
        level: string,
        network: string | null,
        state: string,
        at: string,
      ) =>
        `${level}${network === null ? "" : ` — ${network}`} · ${state} · accordé le ${at}`,
      expires: (at: string) => `échéance le ${at}`,
      states: {
        active: "actif",
        to_refresh: "à rafraîchir",
        to_reconfirm: "à reconfirmer",
        expired: "expiré",
        revoked: "retiré",
        replaced: "remplacé",
      },
    },
    history: {
      title: "Historique des demandes et des refus",
      none: "Aucune demande antérieure sur ce compte.",
      tableLabel: "Demandes antérieures de ce compte",
      columns: {
        level: "Niveau",
        status: "État",
        submitted: "Déposée le",
        decided: "Décidée le",
        reason: "Motif",
      },
      statuses: {
        draft: "brouillon",
        pending: "en file",
        approved: "accordée",
        rejected: "refusée",
        cancelled: "annulée",
        expired: "expirée",
        closed: "close",
      },
      noReason: "—",
    },
    alerts: {
      none: "Aucune alerte sur cette demande.",
      intro: "Les alertes informent : aucune ne bloque la décision.",
      prior_rejections: (count: number) =>
        `${count} ${count > 1 ? "refus antérieurs" : "refus antérieur"} sur ce réseau et ce niveau.`,
      same_handle_elsewhere: (accounts: number) =>
        accounts > 1
          ? `${accounts} autres comptes déclarent le même identifiant.`
          : "Un autre compte déclare le même identifiant.",
      handle_verified_elsewhere:
        "Cet identifiant porte déjà un badge sur un autre compte : un second constat est escaladé à un administrateur, sans badge.",
    },
    reexamineMark: (reason: string, since: string) =>
      `À réexaminer : ${reason}, depuis ${since}.`,
    procedure: {
      admissibility:
        "Avant tout : un compte suspendu ou en cours de suppression se refuse avec le motif « Compte suspendu ou en cours de suppression » ; un élément du dossier qui contredit la majorité arrête tout, avec le motif « Créateur mineur ».",
      ownership: [
        "Ouvrez le profil public du réseau dans un nouvel onglet, sans être connecté au réseau.",
        "Cherchez le code INFLUX- suivi de huit signes dans la présentation du profil, publique et visible.",
        "Tapez ci-dessous l’identifiant que vous voyez et le code que vous lisez : INFLUXX compare lui-même le code à celui de la demande, il ne s’affiche jamais ici.",
      ],
      ownershipNever:
        "Vous ne prolongez jamais, ne devinez jamais et ne contactez jamais le créateur hors de la plateforme. Code absent, différent ou profil inaccessible : refusez avec le motif qui correspond.",
      audience: [
        "La pièce montre le tableau de bord natif du réseau, pas un partage ni l’outil d’un tiers.",
        "L’identifiant visible correspond à celui du compte, et la période affichée est lisible et récente.",
        "La pièce ne montre aucune donnée de tiers au-delà des instructions de capture (sinon refus, et la pièce est supprimée) ni signe de retouche (sinon refus et escalade).",
      ],
      audiencePrerequisite:
        "L’audience ne se constate que sur un compte déjà vérifié sur ce réseau : sans badge « Compte vérifié » sur la même ligne, le serveur refuse l’octroi.",
    },
    evidence: {
      lead: "Chaque ouverture d’une pièce est enregistrée individuellement, à votre nom, une ligne par ouverture.",
      none: "Aucune pièce n’a été déposée.",
      noneSuggestion:
        "Motif de refus suggéré : « Pièce absente ». Le refus n’est jamais automatique.",
      pieceTitle: (at: number, total: number) => `Pièce ${at}/${total}`,
      open: (at: number, total: number) =>
        `Ouvrir la pièce ${at}/${total} (journalisée)`,
      openedLine: (at: number, total: number) =>
        `Pièce ${at}/${total} ouverte : cette ouverture est journalisée.`,
      close: "Fermer la pièce",
      loading: "Chargement de la pièce…",
      alt: (at: number, total: number) =>
        `Pièce ${at} sur ${total} déposée par le créateur, en lecture seule`,
      dimensions: (width: number, height: number) => `${width} × ${height} px`,
      readOnly:
        "Image affichée ici seulement : elle n’est ni téléchargeable ni ouverte hors du backoffice.",
      failed:
        "Cette pièce n’a pas pu être lue. L’identifiant de la pièce est inconnu ou son fichier manque : refusez avec le motif « Pièce illisible, rognée ou incomplète » si elle est inutilisable.",
      blocked:
        "Les pièces ne peuvent pas être affichées. Le stockage ne répond pas pour l’instant.",
      blockedGrant:
        "Accorder est bloqué : on ne décide pas d’un badge sans avoir vu la pièce. Réessayez d’ouvrir la pièce, refusez avec un motif, ou marquez la demande « à réexaminer » (stockage indisponible).",
      mustOpen:
        "Ouvrez au moins une pièce avant d’accorder : on ne décide pas d’un badge sans avoir vu la pièce.",
    },
    record: {
      lead: "Saisi par vous, jamais pré-rempli : vous tapez ce que vous lisez. Les chiffres déclarés par le créateur ne s’affichent qu’après votre saisie.",
      handleAccount: "Identifiant constaté sur le profil",
      handleAudience: "Identifiant constaté sur la pièce",
      code: "Code lu sur le profil",
      codeHelp: "INFLUX- suivi de huit signes, tel que vous le lisez.",
      followers: "Abonnés constatés",
      followersHelp: "Lus sur la pièce.",
      periodLegend: "Période affichée sur la pièce",
      periodStart: "Du",
      periodEnd: "Au",
      posts: "Publications des 30 derniers jours",
      postsHelp: "Sur le profil public, ni stories ni directs.",
      comments: "Commentaires moyens par publication",
      commentsHelp: "Sur les 12 dernières publications, hors jeux-concours.",
      engagement: "Engagement constaté (facultatif), en %",
      engagementHelp: "Laissez vide s’il n’est pas lisible.",
      today: "Date du constat : aujourd’hui (automatique).",
      priority: "Les trois chiffres prioritaires, dans cet ordre",
    },
    problems: {
      handle: "Saisissez l’identifiant que vous constatez.",
      code: "Saisissez le code lu sur le profil : INFLUX- suivi de huit signes.",
      codeShape:
        "Ce n’est pas la forme d’un code INFLUXX : INFLUX- suivi de huit signes, sans 0, 1, I, L ni O.",
      codeMismatch:
        "Le code saisi ne correspond pas à celui de cette demande. Relisez-le sur le profil ; s’il est absent ou différent, refusez avec le motif « Compte non prouvé ».",
      handleInvalid:
        "L’identifiant constaté est refusé : 100 caractères au plus.",
      followers:
        "Saisissez les abonnés constatés : un nombre entier, zéro admis.",
      posts:
        "Saisissez les publications des 30 derniers jours : un nombre entier, zéro admis.",
      comments:
        "Saisissez les commentaires moyens : un nombre entier, zéro admis.",
      engagement:
        "L’engagement est un pourcentage de 0 à 100, deux décimales au plus.",
      period: "Saisissez les deux dates de la période affichée.",
      periodOrder:
        "La période doit commencer au plus tard le jour où elle finit.",
      periodRefused:
        "La période est refusée : elle ne doit pas finir dans le futur, et sa fin doit être assez récente. Sinon refusez avec le motif « Pièce trop ancienne ».",
      figuresRefused: "Un des chiffres est refusé : relisez-les.",
      prerequisite:
        "Ce compte n’a pas de badge « Compte vérifié » sur ce réseau : l’audience ne peut pas être accordée. Refusez avec le motif « Audience demandée sans propriété établie ».",
      missingEvidence:
        "Aucune pièce active n’est attachée à la demande : refusez avec le motif « Pièce absente ».",
      declaredFigures:
        "Le créateur n’a pas déclaré ses chiffres sur cette ligne : le serveur ne peut rien comparer. Refusez avec un motif, ou marquez la demande « à réexaminer ».",
      blocked:
        "Le stockage des pièces ne répond pas : la décision est bloquée tant qu’une pièce n’a pas pu être vue.",
    },
    comparison: {
      button: "Comparer avec le déclaré",
      stale:
        "Vos chiffres ont changé depuis la dernière comparaison : comparez de nouveau.",
      lead: "Information interne : cet écart n’est jamais publié, jamais envoyé, et ne refuse rien.",
      tableLabel: "Chiffres déclarés, constatés et écart",
      columns: {
        figure: "Chiffre",
        declared: "Déclaré",
        observed: "Constaté",
        gap: "Écart",
      },
      figures: {
        followers: "Abonnés",
        postsLast30Days: "Publications (30 jours)",
        avgComments: "Commentaires moyens",
        engagementBp: "Engagement",
      },
      notDeclared: "non déclaré",
      notTyped: "non saisi",
      noGap: "aucun écart",
      alert: (percent: number) =>
        `Alerte interne : au moins un écart dépasse ${percent} %. Elle informe, elle ne refuse rien.`,
      noAlert: (percent: number) => `Aucun écart ne dépasse ${percent} %.`,
    },
    decision: {
      lead: "Deux issues : accorder, ou refuser avec un motif typé. « À réexaminer » laisse la demande dans la file et son ancienneté court. La décision porte sur le dossier affiché ici.",
      readOnly:
        "Lecture seule : la décision appartient à la personne qui a pris la demande en charge.",
      grantAccount: "Accorder « Compte vérifié »",
      grantAudience: "Accorder « Audience vérifiée »",
      reject: "Refuser avec motif",
      reexamine: "À réexaminer",
      comment: "Commentaire interne (facultatif, 1 000 caractères au plus)",
      commentHelp:
        "Visible des seuls agents INFLUXX : jamais du créateur, ni dans l’e-mail.",
      commentTooLong: "Le commentaire dépasse 1 000 caractères.",
      busy: "Enregistrement…",
      cancel: "Annuler",
      expiryAudience:
        "Le badge Audience périme : il est daté de la décision et devra être rafraîchi à son échéance (durée de validité en réglage, 90 jours au départ).",
      expiryAccount: "Le badge « Compte vérifié » n’a pas d’échéance.",
      notAffirm:
        "Ce badge n’affirme ni l’authenticité des abonnés, ni la performance.",
      grantTitle: "Accorder ce badge ?",
      grantRecapAccount: (network: string, handle: string, language: string) =>
        `Le badge « Compte vérifié » sera accordé pour ${network}, sur l’identifiant ${handle} que vous avez constaté, et le créateur en sera informé par e-mail, en ${language}.`,
      grantRecapAudience: (
        network: string,
        handle: string,
        figures: string,
        language: string,
      ) =>
        `Le badge « Audience vérifiée » sera accordé pour ${network}, sur l’identifiant ${handle}, avec les chiffres que vous avez constatés : ${figures}. Le créateur en sera informé par e-mail, en ${language}.`,
      figuresLine: (
        followers: string,
        posts: string,
        comments: string,
        start: string,
        end: string,
      ) =>
        `${followers} abonnés, ${posts} publications sur 30 jours, ${comments} commentaires moyens, période du ${start} au ${end}`,
      grantConfirm: "Confirmer l’octroi",
      reasonTitle: "Refuser cette demande",
      reasonLegend: "Motif du refus (liste fermée)",
      reasonRequired: "Choisissez un motif avant de refuser.",
      reasonConfirm: "Refuser",
      messageToCreator: "Message envoyé au créateur :",
      nextStep: "Ce que le créateur pourra faire :",
      nextStepNone: "Rien n’est ajouté.",
      escalates:
        "Ce motif est escaladé à un administrateur en plus du refus : c’est un signal sur le compte.",
      purges: "La pièce est supprimée immédiatement.",
      stop: "Ce motif arrête toute la procédure : aucun badge, aucun recours au MVP, et un administrateur est alerté. Vous ne poursuivez aucun examen.",
      stopConfirm:
        "Je confirme l’arrêt de la procédure pour un créateur mineur.",
      stopRequired: "Confirmez l’arrêt avant de refuser pour ce motif.",
      ownMessage: "Message au créateur (20 à 500 caractères, sans coordonnée)",
      ownMessageHelp:
        "Ce texte est envoyé tel quel au créateur, à la suite de la phrase ci-dessus.",
      ownCount: (length: number, max: number, min: number) =>
        `${length} / ${max} caractères (${min} au moins).`,
      messageTooShort:
        "Le message au créateur doit compter au moins 20 caractères.",
      messageTooLong: "Le message au créateur dépasse 500 caractères.",
      directContact:
        "Le message contient une adresse, un numéro ou un lien : retirez-le, les coordonnées ne passent pas par ce message.",
      invalidReason:
        "Le motif choisi n’est pas valide. Choisissez-en un autre.",
      invalidMessage:
        "Le message au créateur est refusé : longueur ou contenu invalide.",
      invalidComment:
        "Le commentaire interne est refusé : 1 000 caractères au plus.",
      reexamineTitle: "Marquer cette demande « à réexaminer »",
      reexamineLead:
        "Seulement quand l’examen est matériellement impossible du fait d’INFLUXX ou d’un tiers. La demande reste dans la file, son ancienneté continue de courir, aucun commentaire n’est joint.",
      reexamineLegend: "Motif interne (liste fermée)",
      reexamineRequired: "Choisissez un motif interne avant de marquer.",
      reexamineConfirm: "Marquer à réexaminer",
      reexamineReasons: {
        network_unreachable: "Réseau injoignable",
        evidence_technical: "Pièce inexploitable techniquement",
        registry_unavailable: "Registre public indisponible",
        storage_unavailable: "Stockage indisponible",
      },
      grantedNotice: (level: string, network: string) =>
        `${level} accordé pour ${network}. Le créateur en est informé par e-mail.`,
      alreadyVerified:
        "Cet identifiant porte déjà un badge sur un autre compte : aucun badge n’est accordé. Les deux demandes sont escaladées à un administrateur.",
      refusedNotice: (network: string, reason: string) =>
        `Demande ${network} refusée — ${reason}. Le créateur en est informé par e-mail.`,
      closedNotice: (network: string, reason: string) =>
        `Demande ${network} close — ${reason}. Le créateur en est informé par e-mail.`,
      escalatedMark: "Elle est escaladée à un administrateur.",
      /** RUJ-08 (E05c-Q08): the mark is no decision, said before the sentence of the act. */
      reexamineRecorded: "Réexamen enregistré.",
      reexaminedNotice: (network: string) =>
        `Demande ${network} marquée « à réexaminer » : elle reste dans la file.`,
      lateMark:
        "Décision prise après l’échéance : elle est marquée comme telle.",
      reasonLabels: {
        missing_evidence: "Pièce absente",
        evidence_too_old: "Pièce trop ancienne",
        evidence_unreadable: "Pièce illisible, rognée ou incomplète",
        evidence_wrong_source: "Source non acceptée",
        evidence_too_wide: "Pièce non conforme aux instructions de capture",
        ownership_not_proven: "Compte non prouvé",
        account_not_public: "Compte non consultable publiquement",
        ownership_prerequisite: "Audience demandée sans propriété établie",
        evidence_inconsistent: "Incohérence entre les pièces",
        evidence_suspected_forgery: "Soupçon de document modifié",
        shared_account: "Compte partagé entre plusieurs personnes",
        agency_managed: "Compte géré par une agence",
        terms_breach: "Profil non conforme aux CGU",
        minor: "Créateur mineur",
        account_unavailable: "Compte suspendu ou en cours de suppression",
        other: "Autre — message rédigé par vous",
        domain_code_not_found: "Code introuvable sur le domaine",
        registration_not_found: "Immatriculation introuvable",
        registration_unverifiable_country:
          "Immatriculation non vérifiable dans ce pays",
        name_mismatch: "Raison sociale différente du registre",
      } as Readonly<Record<string, string>>,
    },
    /**
     * L2E-23 (06 RG46 to RG52, RG61, CA28, CA29; 17b §3.7; l2e/modele.md §5): the decision screen of a brand's
     * request. Nothing in common with the creator's (no piece, no handle, no figure): a domain and a code to
     * find online, a legal name and a number to find in a public register. The messages to the brand are never
     * written here: they come from apps/api with the reasons (what the agent reads is what is sent).
     */
    brand: {
      facts: {
        brand: "Marque (nom commercial)",
        domain: "Domaine déclaré",
        domainHelp:
          "Pour retrouver le site : jamais une valeur à recopier. Vous tapez ce que vous lisez.",
        legalName: "Raison sociale (bloc interne)",
        registrationCountry: "Pays d’immatriculation",
        registrationNumber: "Numéro d’immatriculation",
        detailsHelp:
          "À chercher dans le registre public : vous constatez vous-même la correspondance, jamais une capture fournie par la marque.",
        detailsMissing: "Le bloc interne n’est pas renseigné.",
        unset: "non renseigné",
      },
      procedure: {
        admissibility:
          "Avant tout : un compte suspendu ou en cours de suppression se refuse avec le motif « Compte suspendu ou en cours de suppression ».",
        steps: [
          "Ouvrez le site de la marque, ou interrogez les enregistrements DNS de son domaine : le code INFLUX- suivi de huit signes se trouve dans un enregistrement TXT du domaine, ou sur une page du domaine ou d’un de ses sous-domaines.",
          "Tapez ci-dessous le domaine où vous l’avez lu, la façon dont il est publié et le code lu : INFLUXX compare lui-même le code à celui de la demande, il ne s’affiche jamais ici.",
          "Ouvrez la source du registre public ci-dessous, dans un nouvel onglet, et cherchez la raison sociale et le numéro d’immatriculation affichés plus haut : la raison sociale doit correspondre à celle du registre.",
          "Choisissez la source que vous avez consultée : vous ne la saisissez jamais librement.",
        ],
        never:
          "Vous ne demandez jamais de capture d’écran à la marque et ne la contactez jamais hors de la plateforme : une capture se fabrique. Code absent ou registre sans l’immatriculation : refusez avec le motif qui correspond ; il n’existe aucun badge dégradé.",
        sourcesLink: "Voir toutes les sources de registre (lecture seule)",
      },
      source: {
        title: "Registre public à consulter",
        none: "Aucune source de registre n’est active pour ce pays.",
        noneAction:
          "Refusez avec le motif « Immatriculation non vérifiable dans ce pays » : il n’y a pas de badge dégradé, et une nouvelle demande reste possible dès qu’une source est ajoutée par un administrateur.",
        open: (name: string) => `Ouvrir ${name} (nouvel onglet)`,
        noLink: "adresse non ouvrable depuis cet écran",
        line: (name: string, type: string, checkedOn: string) =>
          `${name} — ${type}, page contrôlée le ${checkedOn}`,
        /** L2F-21: the register of a State of the country, named after its code (ISO 3166-2). */
        state: (code: string) => `État ${code}`,
        types: {
          national: "registre national",
          e_justice: "portail européen e-Justice",
          gleif: "base mondiale des identifiants LEI (GLEIF)",
        },
      },
      record: {
        proofLegend: "Comment la maîtrise du domaine est-elle prouvée ?",
        proofLogin:
          "Par l’adresse de connexion du compte, sur le domaine de la marque (rien à saisir)",
        proofLoginHelp:
          "INFLUXX lit lui-même l’adresse de connexion vérifiée du compte et contrôle qu’elle est sur le domaine déclaré, hors messagerie grand public. Elle ne s’affiche jamais ici. L’immatriculation reste à constater par vous.",
        proofCode:
          "Par un code publié sur le domaine (enregistrement DNS TXT ou page du site)",
        lead: "Saisi par vous, jamais pré-rempli : vous tapez ce que vous lisez. Le domaine déclaré ne sert qu’à retrouver le site.",
        domain: "Domaine où le code a été lu",
        domainHelp:
          "Le domaine de la marque ou un de ses sous-domaines, sans https:// ni chemin (ex. maison.example).",
        channelLegend: "Comment le code est publié",
        channels: {
          dns_txt: "Enregistrement DNS TXT du domaine",
          web_page: "Page du site de la marque",
        },
        code: "Code lu sur le domaine",
        codeHelp: "INFLUX- suivi de huit signes, tel que vous le lisez.",
        registryLegend: "Source du registre que vous avez consultée",
        registryHelp:
          "Parmi les sources de ce pays, et la base mondiale LEI en repli.",
      },
      problems: {
        proof: "Choisissez comment la maîtrise du domaine est prouvée.",
        loginIneligible: {
          unverified:
            "L’adresse de connexion du compte n’est pas vérifiée : elle ne prouve pas le domaine. Rien n’a été enregistré. Choisissez le code publié sur le domaine.",
          consumer_domain:
            "L’adresse de connexion du compte est une messagerie grand public : elle ne prouve pas le domaine. Rien n’a été enregistré. Choisissez le code publié sur le domaine.",
          other_domain:
            "L’adresse de connexion du compte n’est pas sur le domaine de la marque : elle ne le prouve pas. Rien n’a été enregistré. Choisissez le code publié sur le domaine.",
        } as Readonly<Record<string, string>>,
        domain: "Saisissez le domaine où vous avez lu le code.",
        domainShape:
          "Le domaine s’écrit en minuscules, sans https:// ni chemin : lettres, chiffres, points et tirets (3 à 100 signes).",
        domainRefused:
          "Ce domaine n’est ni celui de la marque ni un de ses sous-domaines. Relisez-le ; si le code n’est pas sur son domaine, refusez avec le motif « Code introuvable sur le domaine ».",
        channel:
          "Choisissez comment le code est publié : enregistrement DNS TXT ou page du site.",
        code: "Saisissez le code lu sur le domaine : INFLUX- suivi de huit signes.",
        codeMismatch:
          "Le code saisi ne correspond pas à celui de cette demande. Relisez-le sur le domaine ; s’il est absent ou différent, refusez avec le motif « Code introuvable sur le domaine ».",
        registry: "Choisissez la source du registre que vous avez consultée.",
        noSource:
          "Aucune source de registre n’est active pour ce pays : accorder est impossible. Refusez avec le motif « Immatriculation non vérifiable dans ce pays ».",
        noSourceRefused:
          "Cette source n’est plus active, ou le pays n’en a aucune : rien n’a été enregistré. Relisez le dossier ; sans source active, refusez avec le motif « Immatriculation non vérifiable dans ce pays ».",
        domainRequired:
          "La marque n’a pas de domaine sur son profil : rien n’a été enregistré. Refusez avec un motif, ou marquez la demande « à réexaminer ».",
        detailsRequired:
          "Le bloc interne de la marque est incomplet : rien n’a été enregistré. Refusez avec un motif, ou marquez la demande « à réexaminer ».",
      },
      decision: {
        grant: "Accorder « Marque vérifiée »",
        expiry:
          "Le badge « Marque vérifiée » est daté de la décision et périme : à renouveler à son échéance (durée de validité en réglage, 12 mois au départ).",
        notAffirm:
          "Ce badge n’affirme ni la solvabilité, ni le sérieux de la marque, ni la qualité de ses campagnes.",
        grantRecap: (
          domain: string,
          channel: string,
          source: string,
          language: string,
        ) =>
          `Le badge « Marque vérifiée » sera accordé : le code a été constaté sur ${domain} (${channel}), et l’immatriculation contrôlée dans la source « ${source} ». La marque en sera informée par e-mail, en ${language}.`,
        grantRecapByLogin: (source: string, language: string) =>
          `Le badge « Marque vérifiée » sera accordé : le domaine est prouvé par l’adresse de connexion vérifiée du compte (contrôlée par INFLUXX, jamais affichée), et l’immatriculation contrôlée dans la source « ${source} ». La marque en sera informée par e-mail, en ${language}.`,
        messageToBrand: "Message envoyé à la marque :",
        nextStep: "Ce que la marque pourra faire :",
        ownMessage:
          "Message à la marque (20 à 500 caractères, sans coordonnée)",
        ownMessageHelp:
          "Ce texte est envoyé tel quel à la marque, à la suite de la phrase ci-dessus.",
        messageTooShort:
          "Le message à la marque doit compter au moins 20 caractères.",
        messageTooLong: "Le message à la marque dépasse 500 caractères.",
        invalidMessage:
          "Le message à la marque est refusé : longueur ou contenu invalide.",
        commentHelp:
          "Visible des seuls agents INFLUXX : jamais de la marque, ni dans l’e-mail.",
        reexamineReasons: {
          registry_unavailable: "Registre public indisponible",
          network_unreachable: "Site de la marque injoignable",
        } as Readonly<Record<string, string>>,
        grantedNotice: (brand: string) =>
          `Marque vérifiée accordée à ${brand}. La marque en est informée par e-mail.`,
        refusedNotice: (brand: string, reason: string) =>
          `Demande de ${brand} refusée — ${reason}. La marque en est informée par e-mail.`,
        closedNotice: (brand: string, reason: string) =>
          `Demande de ${brand} close — ${reason}. La marque en est informée par e-mail.`,
        reexaminedNotice: (brand: string) =>
          `Demande de ${brand} marquée « à réexaminer » : elle reste dans la file.`,
      },
      closedMessage: "Texte de l’agent ajouté au message à la marque :",
    },
    closed: {
      approved: "Cette demande est close : le badge a été accordé.",
      rejected: "Cette demande est close : elle a été refusée.",
      closed: "Cette demande est close sans examen : compte indisponible.",
      other: "Cette demande n’est plus en file.",
      decidedBy: (name: string, at: string) => `Décidée par ${name}, le ${at}.`,
      decidedAt: (at: string) => `Décidée le ${at}.`,
      late: "Décision prise après l’échéance.",
      reason: (reason: string) => `Motif : ${reason}.`,
      message: "Texte du créateur ajouté au message :",
      comment: "Commentaire interne :",
    },
    shortcuts: {
      title: "Raccourcis de l’écran de décision",
      button: "Touches de l’écran",
      keys: "‹v› accorder (récapitulatif) · ‹r› refuser avec motif · ‹l› rendre la main · ‹Échap› fermer sans perdre la saisie · ‹?› raccourcis",
      grant: "ouvrir le récapitulatif de l’octroi (n’accorde jamais seul)",
      reject: "ouvrir le choix du motif (ne refuse jamais seul)",
    },
  },
  /**
   * L2F-19 (08 RG77, RG78, CA52 to CA54; 15 RG27 C1 to C8, RG29; 17b §2.7; jalons/l2f/modele.md §5):
   * queues 5 and 6 as lists, each its own sub-entry of the rail. A state is written, the colour only
   * underlines it. The lists carry no handle, no text of the creator, no figure (the dossier of the opening
   * has them, and its reading is journaled by apps/api).
   */
  disputeQueue: {
    lead: "Contestations d’un refus ou d’un retrait de badge, déposées par les créateurs dans leur fenêtre de recours. Ouvrir une contestation la prend en charge ; elle est tranchée par une autre personne que celle qui a décidé, ou, si l’équipe n’en compte qu’une, après un délai de réflexion.",
    tableLabel: "Contestations de la file Contestations de badge",
    openEntryOf: (name: string) => `Ouvrir la contestation de ${name}`,
    unnamed: "Créateur sans alias",
    columns: {
      due: "Échéance",
      kind: "Décision contestée",
      level: "Niveau",
      network: "Réseau",
      creator: "Créateur",
      country: "Pays",
      reason: "Motif du membre",
      submitted: "Déposée le",
      age: "Ancienneté",
      owner: "Responsable",
      holder: "Verrou",
    },
    kinds: { refusal: "Refus", revocation: "Retrait" },
    reasons: {
      misread: "Pièce ou profil mal lu",
      evidence_valid: "Pièce conforme aux consignes",
      reason_wrong: "Motif inadapté à la situation",
      other: "Autre raison",
    } as Readonly<Record<string, string>>,
    filters: {
      sort: "Tri",
      level: "Niveau",
      network: "Réseau",
      kind: "Décision contestée",
    },
  },
  identifierQueue: {
    lead: "Identifiants de réseau modifiés par un créateur après la vérification de son compte. Le badge reste ; ouvrir l’entrée la prend en charge, puis vous constatez que c’est le même compte ou vous exigez une nouvelle preuve.",
    tableLabel: "Entrées de la file Identifiants modifiés à contrôler",
    openEntryOf: (name: string) => `Ouvrir l’entrée de ${name}`,
    unnamed: "Créateur sans alias",
    columns: {
      due: "Échéance",
      network: "Réseau",
      creator: "Créateur",
      country: "Pays",
      changes: "Modifications",
      opened: "Ouverte le",
      lastChanged: "Dernière modification",
      age: "Ancienneté",
      owner: "Responsable",
      holder: "Verrou",
    },
    filters: { sort: "Tri", network: "Réseau" },
    changes: (count: number) =>
      `${count} ${count > 1 ? "modifications" : "modification"}`,
  },
  /**
   * L2F-19 (08 RG77, RG78, RG98; 15 RG27 C1 to C8; 17b §2.4 to §2.6): what queues 5 and 6 share on their
   * decision screens (the banners, the refusals, the notices over the next entry). The sentences sent to the
   * creator are never written here: they come from apps/api, from the very files of the e-mail.
   */
  claimedReview: {
    back: "Retour à la file",
    loading: "Ouverture du dossier…",
    decider:
      "Vous avez pris la décision contestée : une autre personne la tranchera. Vous pouvez seulement lire cette contestation.",
    readOnly:
      "Lecture seule : la décision appartient à la personne qui a pris le dossier en charge.",
    comment: "Commentaire interne (facultatif, 1 000 caractères au plus)",
    commentHelp:
      "Visible des seuls agents INFLUXX : jamais du créateur, ni dans l’e-mail.",
    busy: "Enregistrement…",
    cancel: "Annuler",
    notices: {
      heldByOther:
        "Un collègue vient de prendre ce dossier en charge : il est maintenant en lecture seule. Votre saisie est conservée.",
      lifted:
        "Votre prise en charge a été levée par un administrateur. Le dossier est rouvert, relisez-le avant de décider. Votre saisie est conservée.",
      notHeld:
        "Votre prise en charge n’était plus valable. Le dossier est rouvert, relisez-le avant de décider. Votre saisie est conservée.",
      stale:
        "Le dossier a changé depuis votre lecture : il est relu ci-dessous et rien n’a été enregistré. Relisez-le, puis décidez de nouveau. Votre saisie est conservée.",
      closed: "Ce dossier a été clos entre-temps : rien n’a été enregistré.",
    },
    errors: {
      forbidden:
        "Vous n’avez pas le droit d’ouvrir ce dossier. La tentative a été enregistrée. Rôle requis : commercial ou administrateur.",
      conflictOfInterest:
        "Ce dossier est celui d’un compte dont vous êtes le responsable : vous ne pouvez ni le lire ni le décider. Un autre commercial le traitera.",
      notFound: "Ce dossier n’existe pas ou n’est plus disponible.",
      unavailable:
        "Le dossier n’a pas pu être ouvert. Rien n’a été modifié. Réessayez dans quelques minutes.",
    },
    refusals: {
      reviewerIsDecider:
        "Vous avez pris la décision contestée : une autre personne doit trancher. Rien n’a été enregistré.",
      reflectionDelay:
        "Le délai de réflexion n’est pas écoulé : le décideur d’origine ne peut trancher seul qu’à l’issue de ce délai. Rien n’a été enregistré.",
      restoreExpired: `Le badge ne peut pas être rendu : son échéance d’origine est passée. Confirmez la décision avec le motif « ${NEW_REQUEST_NEEDED} ».`,
      lineDeleted:
        "Le créateur a supprimé cette ligne de réseau : le dossier est clos, rien n’a été enregistré.",
      handleAlreadyVerified:
        "Cet identifiant porte déjà un badge sur un autre compte : rien n’a été enregistré.",
      badgeNotHolding:
        "Le badge concerné n’est plus tenu : le dossier a changé, relisez-le. Rien n’a été enregistré.",
      ownershipPrerequisite: `Le compte n’a pas de badge « Compte vérifié » actif sur ce réseau : l’audience ne peut pas être rendue. Confirmez la décision avec le motif « ${NEW_REQUEST_NEEDED} ».`,
      missingEvidence: `La pièce du refus n’est plus conservée : confirmez la décision avec le motif « ${NEW_REQUEST_NEEDED} ».`,
      // queue 6 (identifier changed): the proof is demanded there
      handleMismatch:
        "L’identifiant constaté ne correspond pas à l’identifiant que le créateur déclare. Relisez-le sur le profil ; s’il diffère, exigez une nouvelle preuve.",
      // queue 5 (dispute): no proof can be demanded, the decision is confirmed with the option below
      handleMismatchDispute: `L’identifiant constaté ne correspond pas à l’identifiant que le créateur déclare. Relisez-le sur le profil ; s’il diffère, confirmez la décision avec le motif « ${NEW_REQUEST_NEEDED} ».`,
      accountUnavailable:
        "Le compte n’est plus actif : rien n’a été enregistré.",
      // queue 2 (creator profiles)
      profileState:
        "Le profil n’est plus dans un état que cette entrée peut décider : rien n’a été enregistré. Relisez l’entrée ou rendez la main.",
      requiredFieldMissing:
        "Un champ obligatoire manque au profil, ou le portfolio est tombé sous trois visuels : la publication est impossible. Vous pouvez refuser avec un motif.",
      verifiedHandle:
        "Le pseudo d’une ligne porteuse d’un badge « Compte vérifié » actif se contrôle dans la file Identifiants modifiés : rien n’a été enregistré.",
      notReplaceable:
        "Un visuel de remplacement ne peut plus prendre la place de l’original : rien n’a été enregistré.",
      // queue 7 (campaigns, L3C-08): the issues of CAMPAIGN_DECISION_CONFLICT_ISSUES this screen translates
      campaignState:
        "La campagne n’est plus dans un état que cette entrée peut décider : rien n’a été enregistré. Relisez l’entrée ou rendez la main.",
      campaignClosed:
        "La campagne est close : aucune décision n’est plus possible. Rien n’a été enregistré.",
      notEnhancedReview:
        "Cette campagne n’est pas d’un secteur sensible : aucun second avis ne se demande, elle se publie directement. Relisez l’entrée.",
      enhancedReview:
        "La déclaration d’autorisations de la marque manque : une campagne d’un secteur sensible ne peut pas être publiée sans elle. Rien n’a été enregistré.",
      firstReviewGiven:
        "Un second avis est déjà demandé sur cette campagne : vous pouvez la publier ou la refuser vous-même. Relisez l’entrée.",
      brandNotPublishable:
        "La marque a été suspendue. Cette campagne ne peut pas être publiée. Vous pouvez la refuser avec un motif, ou rendre la main.",
      calendarPassed:
        "La date limite de candidature est passée : la campagne ne peut plus être publiée. Refusez-la avec le motif du calendrier, ou rendez la main.",
      liveCampaignCap:
        "La marque a atteint son plafond de campagnes en ligne : elle doit en clore une avant que celle-ci soit publiée. Rien n’a été enregistré.",
      // the record of a campaign (L3C-09): the passages and the correction of an agent, the draft for a brand
      campaignNotPausable:
        "Cette campagne n’est pas publiée : elle ne peut pas être mise en pause. Rien n’a été enregistré ; la fiche est relue.",
      campaignNotResumable:
        "Cette campagne n’est pas en pause : elle ne peut pas être reprise. Rien n’a été enregistré ; la fiche est relue.",
      campaignNotClosable:
        "Cette campagne n’est ni publiée ni en pause : elle ne peut pas être close. Rien n’a été enregistré ; la fiche est relue.",
      campaignNotCorrectable:
        "Seule une campagne en brouillon, refusée, publiée, en pause, ou en cours de validation sous votre prise en charge se corrige. Rien n’a été enregistré ; la fiche est relue.",
      deadlineBroughtForward:
        "La date limite de candidature d’une campagne publiée ne peut qu’être reportée, jamais avancée. Rien n’a été enregistré.",
      deadlineAfterSchedule:
        "La date limite de candidature ne peut pas dépasser le calendrier de la campagne. Rien n’a été enregistré.",
      capLowered:
        "Le plafond de candidatures d’une campagne publiée ne peut qu’être relevé, jamais baissé. Rien n’a été enregistré.",
      brandNotActive:
        "Le compte de la marque n’est pas actif : aucune campagne ne peut lui être ouverte. Rien n’a été créé.",
    },
    shortcuts: {
      // RUJ-05 (B §1): the one list of the shell, titled for a decision; the screen declares its rows
      title: "Raccourcis de la décision",
      release:
        "rendre la main et revenir à la file (une confirmation d’abord si une saisie est en cours)",
      escape: "fermer le panneau en cours, sans perdre la saisie",
      help: "afficher ou masquer ce rappel",
    },
    late: "La décision est marquée tardive : le délai était dépassé.",
    /** RUJ-05 (B §1): the last step of the breadcrumb and the title of an entry the API names not. */
    unnamed: "Entrée sans nom",
    /** RUJ-05 (E05.1-S39, S40; E05-Q02): after a decision, nothing opens by itself; the next entry is a gesture. */
    done: {
      next: (label: string) => `Entrée suivante : ${label}`,
      nextUnnamed: "Entrée suivante",
      nextAnnounce: (label: string) => `Entrée suivante proposée : ${label}.`,
      back: "Revenir à la file",
      last: "La file est vide : aucune autre entrée ne vous attend pour l’instant.",
    },
  },
  disputeReview: {
    title: (kind: string, network: string, level: string) =>
      `Contestation — ${kind} · ${network} — ${level}`,
    subtitle: (submittedAt: string) => `Contestation déposée le ${submittedAt}`,
    sections: {
      contest: "La contestation",
      decision: "La décision contestée",
      evidence: "Les pièces du refus",
    },
    facts: {
      country: "Pays",
      language: "Langue du compte",
      owner: "Responsable",
      network: "Réseau",
      level: "Niveau",
      kind: "Décision contestée",
      reason: "Motif du membre",
      text: "Texte du membre",
      submitted: "Déposée le",
      deciders: "Décideur d’origine",
      creator: "Créateur",
      handle: "Identifiant déclaré",
      profile: "Profil public",
    },
    noText: "Le membre n’a pas écrit de texte.",
    noOwner: "aucun",
    unset: "non renseigné",
    handleHelp:
      "Pour retrouver le compte : jamais une valeur à recopier. Vous tapez ce que vous lisez.",
    profileLink: "Ouvrir le profil public (nouvel onglet, sans être connecté)",
    profileNoLink: "Aucun lien de profil public n’est enregistré.",
    mode: {
      independent:
        "Examen par une autre personne que celle qui a décidé : vous pouvez trancher.",
      delayed: (until: string) =>
        `L’équipe n’a pas d’autre personne : le décideur d’origine tranche seul, à partir du ${until}.`,
      delayedElapsed:
        "L’équipe n’a pas d’autre personne : le décideur d’origine tranche seul, le délai de réflexion est écoulé.",
    },
    refusal: {
      line: (reason: string, decidedAt: string) =>
        `Refus du ${decidedAt} : ${reason}.`,
      message: (text: string) => `Message envoyé au créateur : ${text}`,
      codeExpires: (at: string) =>
        `Le code de cette demande expirait le ${at} ; il n’est jamais montré.`,
    },
    revocation: {
      line: (reason: string, revokedAt: string) =>
        `Retrait du ${revokedAt} : ${reason}.`,
      granted: (grantedAt: string) => `Badge accordé le ${grantedAt}.`,
      expires: (expiresAt: string) => `Échéance d’origine : ${expiresAt}.`,
      noExpiry: "Ce badge n’a pas d’échéance.",
      message: (text: string) => `Message envoyé au créateur : ${text}`,
      cascade: (count: number) =>
        `${count} ${count > 1 ? "badges ont été retirés" : "badge a été retiré"} avec lui (l’audience tenue de la ligne).`,
    },
    decision: {
      lead: "Deux issues : confirmer la décision avec un motif, ou l’infirmer. L’infirmation donne une nouvelle date au badge et vous retapez ce que vous constatez : rien n’est pré-rempli.",
      uphold: "Confirmer la décision",
      overturn: "Infirmer",
      upholdTitle: "Confirmer la décision contestée",
      upholdLegend: "Motif de l’issue (liste fermée)",
      upholdRequired: "Choisissez un motif avant de confirmer.",
      upholdConfirm: "Confirmer la décision",
      messageToCreator: "Message envoyé au créateur :",
      ownMessage: "Message au créateur (20 à 500 caractères, sans coordonnée)",
      ownMessageHelp:
        "Ce texte est envoyé tel quel au créateur, à la suite de la phrase ci-dessus.",
      messageTooShort:
        "Le message au créateur doit compter au moins 20 caractères.",
      messageTooLong: "Le message au créateur dépasse 500 caractères.",
      directContact:
        "Le message contient une adresse, un numéro ou un lien : retirez-le, les coordonnées ne passent pas par ce message.",
      invalidMessage:
        "Le message au créateur est refusé : longueur ou contenu invalide.",
      invalidReason:
        "Le motif choisi n’est pas valide. Choisissez-en un autre.",
      invalidComment:
        "Le commentaire interne est refusé : 1 000 caractères au plus.",
      overturnTitle: "Infirmer la décision contestée",
      overturnLeadRefusalAccount:
        "Vous retrouvez le code sur le profil public et le tapez avec l’identifiant que vous lisez : le badge « Compte vérifié » est accordé à la date du jour.",
      overturnLeadRefusalAudience:
        "Vous tapez ce que vous lisez sur la pièce du refus : identifiant, chiffres et période. Le badge « Audience vérifiée » est accordé, sa validité comptée depuis le jour du refus.",
      overturnLeadRevocation:
        "Vous tapez l’identifiant que vous lisez sur le profil : le badge retiré est rendu avec son échéance d’origine, et l’audience qu’il emportait avec lui.",
      overturnConfirm: "Infirmer la décision",
      handle: "Identifiant constaté sur le profil",
      code: "Code lu sur le profil",
      codeHelp: "INFLUX- suivi de huit signes, tel que vous le lisez.",
      followers: "Abonnés constatés",
      posts: "Publications des 30 derniers jours",
      comments: "Commentaires moyens par publication",
      engagement: "Engagement constaté (facultatif), en %",
      engagementHelp: "Laissez vide s’il n’est pas lisible.",
      noOutcomeReason:
        "Aucun motif d’issue n’est servi : le dossier ne peut pas être confirmé ici.",
      outcomeLabels: {
        decision_confirmed: "Décision maintenue pour son motif initial",
        new_request_needed: NEW_REQUEST_NEEDED,
        other: "Décision maintenue, avec un message de l’équipe",
        decision_overturned: "Décision infirmée",
      } as Readonly<Record<string, string>>,
    },
    closed: {
      upheld: "Contestation tranchée : la décision est confirmée.",
      overturned: "Contestation tranchée : la décision est infirmée.",
      withdrawn: (cause: string) =>
        `Contestation close sans décision : ${cause}.`,
      causes: {
        superseded: "un badge du même niveau a été accordé entre-temps",
        line_deleted: "le créateur a supprimé la ligne de réseau",
        account_erased: "le compte a été effacé",
      } as Readonly<Record<string, string>>,
      decidedBy: (name: string, at: string) => `Décidée par ${name}, le ${at}.`,
      decidedAt: (at: string) => `Décidée le ${at}.`,
      modes: {
        independent:
          "Examinée par une autre personne que le décideur d’origine.",
        delayed:
          "Examinée par le décideur d’origine, après le délai de réflexion.",
      },
      reason: (label: string) => `Motif : ${label}.`,
      message: "Message envoyé au créateur :",
      comment: "Commentaire interne :",
    },
    evidence: {
      lead: "Les pièces du refus d’origine, tant qu’elles sont conservées. Chaque ouverture est une ligne nominative du registre.",
      none: "Aucune pièce n’est conservée pour ce refus.",
    },
    notices: {
      upheld: (kind: string, network: string) =>
        `Contestation du ${kind.toLowerCase()} (${network}) : décision confirmée, le créateur est informé.`,
      overturnedRefusal: (network: string) =>
        `Refus infirmé (${network}) : le badge est accordé à la date du jour, le créateur est informé.`,
      overturnedRevocation: (network: string) =>
        `Retrait infirmé (${network}) : le badge est rendu, le créateur est informé.`,
    },
    shortcuts: {
      keys: "‹v› infirmer (panneau) · ‹r› confirmer la décision (panneau) · ‹l› rendre la main · ‹Échap› fermer sans perdre la saisie · ‹?› raccourcis",
      overturn: "ouvrir le panneau d’infirmation (n’infirme jamais seul)",
      uphold: "ouvrir le choix du motif (ne confirme jamais seul)",
    },
  },
  identifierReview: {
    title: (network: string) => `Identifiant modifié — ${network}`,
    subtitle: (openedAt: string) => `Entrée ouverte le ${openedAt}`,
    sections: {
      change: "Le changement",
      badges: "Badges en cours",
    },
    facts: {
      country: "Pays",
      language: "Langue du compte",
      owner: "Responsable",
      network: "Réseau",
      previous: "Ancien identifiant",
      current: "Nouvel identifiant",
      changes: "Modifications depuis l’ouverture",
      lastChanged: "Dernière modification",
      creator: "Créateur",
      profile: "Profil public",
    },
    internalOnly:
      "Ces identifiants sont internes : jamais affichés au public, jamais dans une liste ni dans le registre.",
    unknownPrevious: "inconnu",
    noOwner: "aucun",
    unset: "non renseigné",
    profileLink: "Ouvrir le profil public (nouvel onglet, sans être connecté)",
    profileNoLink: "Aucun lien de profil public n’est enregistré.",
    badges: {
      account: (state: string, grantedAt: string) =>
        `« Compte vérifié » : ${state}, accordé le ${grantedAt}.`,
      audience: (state: string, expires: string) =>
        `« Audience vérifiée » : ${state}, ${expires}.`,
      none: "Aucun badge n’est tenu sur cette ligne.",
      expires: (at: string) => `échéance le ${at}`,
      noExpiry: "sans échéance",
    },
    decision: {
      lead: "Deux issues : constater que c’est le même compte (le badge reste), ou exiger une nouvelle preuve (le badge passe à « à reconfirmer » jusqu’à la reconfirmation).",
      confirm: "Constater : même compte",
      requireProof: "Exiger une nouvelle preuve",
      confirmTitle: "Constater que c’est le même compte",
      confirmLead:
        "Vous tapez l’identifiant que vous lisez sur le profil public : il doit être celui que le créateur déclare. Le badge n’est pas réécrit et rien n’est envoyé au créateur.",
      confirmConfirm: "Constater le même compte",
      handle: "Identifiant constaté sur le profil",
      proofTitle: "Exiger une nouvelle preuve",
      proofLead:
        "Le badge « Compte vérifié » et l’audience tenue de cette ligne passent à « à reconfirmer » : ils cessent d’être affichés, et le créateur est invité par e-mail à refaire la preuve depuis son espace.",
      proofConfirm: "Exiger la preuve",
    },
    closed: {
      confirmed: "Entrée traitée : même compte constaté, le badge reste.",
      proof_required:
        "Entrée traitée : nouvelle preuve exigée, le badge est à reconfirmer.",
      withdrawn: (cause: string) => `Entrée close sans décision : ${cause}.`,
      causes: {
        reverted: "le créateur a repris l’ancien identifiant",
        line_deleted: "le créateur a supprimé la ligne de réseau",
        badge_ended: "le badge a pris fin",
        account_erased: "le compte a été effacé",
      } as Readonly<Record<string, string>>,
      decidedBy: (name: string, at: string) => `Décidée par ${name}, le ${at}.`,
      decidedAt: (at: string) => `Décidée le ${at}.`,
      comment: "Commentaire interne :",
    },
    notices: {
      confirmed: (network: string) =>
        `Identifiant constaté (${network}) : même compte, le badge reste.`,
      proof: (network: string) =>
        `Nouvelle preuve exigée (${network}) : le badge passe à « à reconfirmer », le créateur est informé.`,
    },
    shortcuts: {
      keys: "‹v› constater le même compte (panneau) · ‹r› exiger une nouvelle preuve (panneau) · ‹l› rendre la main · ‹Échap› fermer sans perdre la saisie · ‹?› raccourcis",
      confirm: "ouvrir le panneau du constat (ne constate jamais seul)",
      proof: "ouvrir la demande de preuve (n’exige jamais seule)",
    },
  },
  /**
   * L2G-15 (07 RG4 to RG10, RG93 to RG99; 17b §2.7 line 2; l2g/modele.md §6, textes.md §4): queue 2, the
   * creator profiles to validate, as a list. The list carries an alias, a country, network codes, a score and
   * the badges in force: never a handle, a link, a figure or a text of the creator (the decision screen holds
   * them, behind a logged opening). A state is written, the colour only underlines it.
   */
  creatorQueue: {
    lead: "Première soumission d’un profil créateur, ou modification d’un champ d’un profil publié : prenez l’entrée en charge, lisez-la, puis publiez ou refusez. La liste ne montre ni pseudo, ni lien, ni chiffre exact : l’écran de décision les montre à la personne qui a pris l’entrée en charge.",
    tableLabel: "Entrées de la file Profils créateur à valider",
    columns: {
      due: "Échéance",
      kind: "Origine",
      alias: "Alias",
      country: "Pays",
      networks: "Réseaux déclarés",
      completeness: "Complétude",
      badges: "Badges",
      owner: "Responsable",
      holder: "Verrou",
    },
    filters: {
      network: "Réseau",
      badge: "Badge",
      badgeOptions: { with: "Avec badge", without: "Sans badge" },
    },
    none: "aucun",
    badgeOf: (level: string, network: string) => `${level} (${network})`,
    fields: {
      headline: "Titre court",
      bio: "Bio",
      portfolio_caption: "Légende d’un visuel",
      network_line: "Réseau ajouté",
      network_handle: "Pseudo",
      network_url: "Lien du profil",
    },
    alerts: {
      direct_contact: "Coordonnée possible dans un texte public",
    },
    openEntryOf: (alias: string) => `Ouvrir l’entrée de ${alias}`,
  },
  /**
   * L2G-15 (07 RG4 to RG10, RG16, RG84, RG93 to RG99; 15 RG27 C1 to C8, RG114 to RG117; 17b §2.4 to §2.6;
   * l2g/modele.md §1 points 6, 10, 12, §3 « 0244 », textes.md §4): the decision screen of a creator profile.
   * The sentences sent to the creator are never written here: they come from apps/api with the reasons, from
   * the very files of the e-mail (what the agent reads is what is sent). The labels of the closed list are the
   * « Motif » column of 07 RG96. The screen shows layer I (handle, link, exact figures) to the holder of the
   * entry only, behind a logged opening: it is marked, as the contact person of a brand is.
   */
  creatorReview: {
    subtitle: (kind: string, createdAt: string) =>
      `${kind} · créée le ${createdAt}`,
    mark: "▮",
    markerLabel: "vue identifiée, consultation enregistrée",
    parenthesized: (words: string) => `(${words})`,
    sections: {
      profile: "Le profil validé (version en ligne)",
      profileSubmitted: "Le profil soumis",
      lines: "Réseaux et chiffres exacts",
      visuals: "Portfolio",
      alerts: "Alertes",
      decision: "Décision",
    },
    facts: {
      alias: "Alias public",
      status: "État du profil",
      firstPublished: "Première publication",
      completeness: "Complétude",
      country: "Pays",
      language: "Langue du compte",
      owner: "Responsable",
      headline: "Titre court",
      bio: "Bio",
      primaryTopic: "Thématique principale",
      secondaryTopics: "Thématiques secondaires",
      tones: "Tons",
      publicationLanguages: "Langues de publication",
      formats: "Formats",
      usageRights: "Droits d’usage acceptés",
      refusedSectors: "Secteurs refusés",
      residenceRegion: "Région de résidence",
      travelScope: "Déplacements",
      collaborationExperience: "Expérience de collaboration",
      deliveryLead: "Délai de livraison",
      maxExclusivity: "Exclusivité maximale",
      acceptsNonMonetary: "Contreparties non monétaires",
      availability: "Disponibilité",
    },
    statuses: {
      draft: "En cours de saisie",
      pending_review: "En attente de validation",
      published: "Publié",
      rejected: "Refusé",
      suspended: "Suspendu",
    } as Readonly<Record<string, string>>,
    inclusions: {
      included: "inclus",
      optional: "en option",
    } as Readonly<Record<string, string>>,
    /** The bands of the form (07 RG32, RG39, RG74, block 5), in the words the creator reads. */
    bands: {
      travelScope: {
        none: "Non",
        domestic: "Dans son pays",
        international: "À l’international",
      },
      collaborationExperience: {
        none: "Aucune",
        "1_5": "De 1 à 5",
        "6_20": "De 6 à 20",
        gt_20: "Plus de 20",
      },
      deliveryLead: {
        lt_7d: "Moins de 7 jours",
        "7_14d": "De 7 à 14 jours",
        "15_30d": "De 15 à 30 jours",
        gt_30d: "Plus de 30 jours",
      },
      maxExclusivity: {
        none: "Aucune",
        le_1m: "Jusqu’à 1 mois",
        le_3m: "Jusqu’à 3 mois",
        negotiable: "À discuter",
      },
      availability: {
        lt_2w: "Disponible sous moins de 2 semaines",
        lt_1m: "Disponible sous moins d’un mois",
        full: "Agenda plein",
      },
    } as Readonly<Record<string, Readonly<Record<string, string>>>>,
    yes: "oui",
    no: "non",
    unset: "non renseigné",
    none: "aucun",
    pendingChange: "modification proposée, voir « À contrôler »",
    lines: {
      lead: "Vue identifiée, réservée aux agents INFLUXX : jamais d’une marque avant la mise en relation. L’ouverture de cet écran est enregistrée.",
      none: "Aucun réseau déclaré.",
      primary: "Réseau principal",
      listed: "Visible des marques",
      unlisted: "En attente de validation : pas encore visible des marques",
      facts: {
        status: "Statut",
        handle: "Pseudo",
        pseudonym: "Nom affiché",
        url: "Lien du profil",
        followers: "Abonnés",
        posts: "Publications sur 30 jours",
        comments: "Commentaires moyens par publication",
        reach: "Portée moyenne",
        engagement: "Taux d’engagement",
        source: "Source des chiffres",
        measuredAt: "Chiffres du",
        badge: "Badge",
      },
      sources: {
        declared: "déclarés par le créateur",
        agent_observed: "constatés par un agent INFLUXX",
      } as Readonly<Record<string, string>>,
      engagement: (percent: string) => `${percent} %`,
      noBadge: "aucun",
    },
    written: {
      submission:
        "Première soumission : tout le profil est à examiner, aucune version validée n’existe encore.",
      none: "Aucune modification n’est en attente sur cette entrée.",
      emptyValue: "(vide)",
      newLine: (network: string) => `Réseau ajouté : ${network}`,
      declared: "autorisation de citer une marque déclarée",
      notDeclared: "aucune marque citée",
      noneListed: "(pas encore visible des marques)",
      summary: (fields: string) =>
        `Champs modifiés depuis la dernière validation : ${fields}.`,
    },
    visuals: {
      lead: "Les visuels ne se modèrent pas ici : chacun a sa décision dans la file « Visuels de portfolio à modérer ». Un profil se publie sans visuel approuvé (carte sans image).",
      none: "Aucun visuel déposé.",
      states: {
        pending: "En attente de modération",
        approved: "Approuvé",
      } as Readonly<Record<string, string>>,
      order: (position: number) => `Visuel ${position}`,
      unordered: "Visuel en attente",
      captionLabel: "Légende :",
      separator: " · ",
      noCaption: "aucune légende",
      declared: "marque citée : autorisation déclarée",
      replacement: "remplace un visuel approuvé",
      dimensions: (width: number, height: number) => `${width} × ${height} px`,
      kilobytes: (kilobytes: number) => `${kilobytes} Ko`,
      deposited: (date: string) => `déposé le ${date}`,
      show: "Afficher le visuel",
      shown: "Visuel affiché",
      keyHint: "‹i›",
      showHelp:
        "La lecture d’un visuel est enregistrée : n’affichez que ceux dont vous avez besoin. La touche ‹i› affiche le prochain visuel non affiché.",
      alt: (position: string, alias: string) =>
        `${position} du portfolio de ${alias}`,
      loading: "Chargement du visuel…",
      failed:
        "Le visuel n’a pas pu être lu pour l’instant. La décision n’en dépend pas : réessayez avec le bouton.",
      holderOnly:
        "Les visuels ne sont lisibles que par la personne qui a pris l’entrée en charge.",
    },
    alerts: {
      none: "Aucune alerte sur cette entrée.",
      intro: "Les alertes informent : aucune ne bloque la décision.",
      /** RUJ B §5: on the line of the field an alert names. */
      badge: "Alerte",
      direct_contact: (field: string, signals: string) =>
        `Coordonnée possible dans « ${field} » (${signals}).`,
      captionOf: (position: string) => `légende du ${position.toLowerCase()}`,
      fields: {
        headline: "Titre court",
        bio: "Bio",
        portfolio_caption: "Légende d’un visuel",
      } as Readonly<Record<string, string>>,
      signals: {
        email: "adresse e-mail",
        url: "lien",
        domain: "nom de domaine",
        phone: "numéro de téléphone",
        handle: "pseudo",
        messenger: "messagerie",
      } as Readonly<Record<string, string>>,
    },
    decision: {
      lead: "Deux issues : publier, ou refuser avec un motif. La décision porte sur la version affichée ici.",
      publish: "Publier",
      reject: "Refuser avec motif",
      busy: "Enregistrement…",
      publishTitle: "Publier ce profil ?",
      publishLead:
        "Le profil est publié tel qu’affiché ici ; les modifications en attente sont appliquées.",
      publishRecap: (alias: string, language: string) =>
        `Le profil de ${alias} sera publié, et le créateur en sera informé par e-mail, en ${language}.`,
      publishRevisions: (count: number) =>
        count === 1
          ? "Une modification en attente sera appliquée."
          : `${count} modifications en attente seront appliquées.`,
      publishConfirm: "Confirmer la publication",
      publishCommentRecap: "Commentaire interne joint :",
      publishFirst:
        "C’est la première publication de ce profil : il devient visible des marques sous son alias.",
      rejectTitle: "Refuser ce profil",
      rejectLead:
        "Le créateur reçoit par e-mail le motif et ce qu’il peut faire ensuite ; son profil reste modifiable et se soumet de nouveau sans délai.",
      reasonLegend: "Motif du refus (liste fermée)",
      reasonRequired: "Choisissez un motif avant de refuser.",
      reasonConfirm: "Refuser",
      messageToCreator: "Message envoyé au créateur :",
      nextStep: "Ce que le créateur pourra faire :",
      otherMessage:
        "Message au créateur (20 à 500 caractères, sans coordonnée)",
      otherMessageHelp:
        "Ce texte est envoyé tel quel au créateur, à la suite de la phrase ci-dessus.",
      otherCount: (length: number, max: number, min: number) =>
        `${length} / ${max} caractères (${min} au moins).`,
      otherTooShort:
        "Le message au créateur doit compter au moins 20 caractères.",
      otherTooLong: "Le message au créateur dépasse 500 caractères.",
      commentTooLong: "Le commentaire dépasse 1 000 caractères.",
      reasonLabels: {
        identifier_in_text: "Élément identifiant dans un texte",
        bio_insufficient: "Bio trop courte ou incompréhensible",
        portfolio_insufficient: "Portfolio insuffisant",
        portfolio_non_compliant: "Portfolio non conforme",
        network_link_inconsistent: "Handle ou lien incohérent",
        figures_inconsistent: "Chiffres manifestement incohérents",
        topic_inconsistent: "Thématique manifestement incohérente",
        illicit_content: "Contenu illicite ou contraire aux CGU",
        age_doubt: "Doute sur la majorité",
        other: "Autre — message rédigé par vous",
      } as Readonly<Record<string, string>>,
      publishedNotice: (alias: string) =>
        `Profil de ${alias} publié. Le créateur en est informé par e-mail.`,
      rejectedNotice: (alias: string, reason: string) =>
        `Profil de ${alias} refusé — ${reason}. Le créateur en est informé par e-mail.`,
      lateMark:
        "Décision prise après l’échéance : elle est marquée comme telle.",
    },
    closed: {
      published: "Cette entrée est close : le profil a été publié.",
      rejected: "Cette entrée est close : le profil a été refusé.",
      withdrawn: "Cette entrée est close : elle a été retirée de la file.",
      open: "Cette entrée est close.",
      decidedBy: (name: string, at: string) => `Décidée par ${name}, le ${at}.`,
      decidedAt: (at: string) => `Décidée le ${at}.`,
      late: "Décision prise après l’échéance.",
      reason: (reason: string) => `Motif : ${reason}.`,
      message: "Message reçu par le créateur :",
      comment: "Commentaire interne :",
    },
    shortcuts: {
      keys: "‹v› publier (récapitulatif) · ‹r› refuser avec motif · ‹i› afficher le visuel · ‹l› rendre la main · ‹Échap› fermer sans perdre la saisie · ‹?› raccourcis",
      publish:
        "ouvrir le récapitulatif de la publication (ne publie jamais seul)",
      show: "afficher le prochain visuel non affiché (la lecture est enregistrée)",
      reject: "ouvrir le choix du motif (ne refuse jamais seul)",
    },
  },
  /**
   * L3C-08 (09 RG5, RG85, RG87 to RG95, RG21 to RG23; 15 RG26 to RG28, RG33; 17b §2.7 line 6, §3.8; l3c-fiche
   * invariants 2, 5, 12, 13): queue 7, the campaigns to validate, as a list. The list shows the brand, the title,
   * the category, the mention of the enhanced review and the alerts in words: no text of the campaign, no band
   * (09 RG87). The queue has no filter of its own (the contract is closed on the common ones, 15 RG33).
   */
  campaignQueue: {
    lead: "Une campagne soumise par une marque attend ici : prenez l’entrée en charge, lisez la campagne et son brief, puis publiez-la ou refusez-la avec un motif. En secteur sensible, une seule personne décide ; demander un second avis est facultatif. La liste ne montre ni le brief ni le budget : l’écran de décision les montre à la personne qui a pris l’entrée en charge.",
    tableLabel: "Entrées de la file Campagnes à valider",
    columns: {
      due: "Échéance",
      brand: "Marque",
      title: "Titre",
      category: "Catégorie",
      review: "Examen",
      owner: "Responsable",
      holder: "Verrou",
    },
    untitled: "Campagne sans titre",
    unknownBrand: "Marque sans nom",
    none: "non renseignée",
    review: {
      single: "Un examen",
      enhanced: "Revue renforcée",
      secondOpinion: (name: string | null) =>
        `Second avis demandé par ${name ?? "un collègue"}`,
    },
    alerts: {
      contact: "Coordonnée possible dans un texte",
      link: "Lien dans un texte",
      amount: "Montant dans un texte",
      duplicate: "Campagne proche de la même marque",
    },
    openEntryOf: (title: string, brand: string) =>
      `Ouvrir l’entrée de la campagne ${title} de ${brand}`,
  },
  /**
   * L3C-08 (09 RG1, RG5, RG6, RG21 to RG23, RG85, RG88 to RG95, CA56 to CA58; 15 RG27 C1 to C8, RG36, RG114 to
   * RG116; 17b §3.8; l3c/modele.md §1, §3, §4; l3c-fiche invariants 2, 5, 12, 13): the decision screen of a
   * campaign. The sentences sent to the brand are never written here: they come from apps/api with the reasons,
   * from the very files of the e-mail (what the agent reads is what is sent). The budget is read by the label
   * of its band alone (D78): no figure, no total, no currency, no commission, no net (D48). The first opinion of
   * a requested second opinion (D84) is served to the holder of the live claim only.
   */
  campaignReview: {
    subtitle: (submittedAt: string) => `Soumise le ${submittedAt}`,
    sections: {
      brand: "La marque",
      campaign: "La campagne",
      brief: "Le brief",
      alerts: "Contrôles et alertes",
    },
    photos: {
      title: (count: number) => `Photos (${count})`,
      lead: "Photos facultatives déposées par la marque, trois au plus. La lecture d’une photo est enregistrée : n’affichez que celles dont vous avez besoin.",
      reviewLead:
        "Elles se contrôlent avec la campagne : une photo qui porte une coordonnée, un code à scanner ou un montant se refuse avec un motif de la liste.",
      none: "Aucune photo déposée.",
      holderOnly:
        "Les photos ne sont lisibles que par la personne qui a pris l’entrée en charge.",
      closed:
        "L’entrée est close : les photos se lisent depuis la fiche de la campagne.",
      order: (position: number) => `Photo ${position}`,
      alt: (position: string) => `${position} de la campagne`,
      show: "Afficher la photo",
      shown: "Photo affichée",
      loading: "Chargement de la photo…",
      failed:
        "La photo n’a pas pu être lue pour l’instant. La décision n’en dépend pas : réessayez avec le bouton.",
    },
    enhanced: {
      title: "Revue renforcée — catégorie de produit sensible",
      single:
        "Une seule personne décide ; la déclaration de la marque est requise. Un second avis est facultatif.",
      singleYou:
        "Vous pouvez publier ou refuser seul. Demander un second avis est facultatif et ne bloque rien.",
      asked: (name: string | null, at: string | null) =>
        `Second avis demandé par ${name ?? "un collègue"}${at === null ? "" : `, le ${at}`}.`,
      askedByYou:
        "C’est votre demande : si personne ne répond, vous reprenez la main et décidez.",
      askedOfYou:
        "On vous demande un second avis : vous publiez la campagne ou vous la refusez avec un motif.",
      opinionTitle: "Note de la demande de second avis",
      opinionHolderOnly:
        "La note de la demande n’est lisible que par la personne qui a pris l’entrée en charge.",
      opinionNote:
        "Interne : cette note ne part ni à la marque, ni vers un outil externe.",
    },
    facts: {
      brandName: "Marque",
      country: "Pays",
      language: "Langue du compte",
      verified: "Compte",
      published: "Campagnes déjà publiées",
      owner: "Commercial responsable du compte",
      category: "Catégorie de campagne",
      sector: "Secteur du produit",
      reference: "Référence interne de la marque",
      remuneration: "Nature de la contrepartie",
      budget: "Budget par créateur (tranche)",
      creatorsWanted: "Créateurs recherchés",
      period: "Période de la campagne",
      applicationsClose: "Candidatures jusqu’au",
      contentDue: "Contenu à remettre le",
      deliverables: "Livrables",
      usage: "Droits d’usage",
      exclusivity: "Exclusivité",
      reviewDelay: "Délai de relecture par la marque",
      productSent: "Produit envoyé au créateur",
      keepsProduct: "Produit conservé par le créateur",
      shipping: "Frais d’envoi à la charge de",
      audience: "Audience visée",
      maxApplications: "Plafond de candidatures",
      publicSummary: "Résumé public",
      productDescription: "Description du produit",
      restrictions: "Restrictions",
      keyMessages: "Messages clés",
    },
    verified: { yes: "vérifié", no: "non vérifié" },
    sensitive: "sensible",
    unset: "non renseigné",
    none: "aucun",
    yes: "oui",
    no: "non",
    budgetNote:
      "Le budget se lit par tranche : aucune somme n’est enregistrée ni calculée ici. Les coûts se négocient avec le commercial.",
    periodRange: (from: string | null, to: string | null) =>
      `du ${from ?? "?"} au ${to ?? "?"}`,
    deliverable: (quantity: number, network: string, format: string) =>
      `${quantity} × ${network}, ${format}`,
    audienceLine: (label: string, values: string) => `${label} : ${values}`,
    audienceLabels: {
      countries: "pays",
      languages: "langues",
      bands: "tranches d’audience",
      ageBands: "âges",
      gender: "répartition",
      topics: "thèmes",
    },
    keyMessage: (position: number, text: string) => `${position}. ${text}`,
    remunerationKinds: {
      cash: "Numéraire",
      cash_and_gift: "Numéraire et produit offert",
      gift_only: "Produit offert seul",
      affiliate: "Affiliation",
    } as Readonly<Record<string, string>>,
    shippingPayers: {
      brand: "La marque",
      creator: "Le créateur",
    } as Readonly<Record<string, string>>,
    usageDurations: {
      "1m": "1 mois",
      "3m": "3 mois",
      "6m": "6 mois",
      "12m": "12 mois",
      unlimited: "sans limite de durée",
    } as Readonly<Record<string, string>>,
    territoryScopes: {
      worldwide: "monde entier",
      selected_countries: "pays choisis",
    } as Readonly<Record<string, string>>,
    reviewDelays: {
      "48h": "48 heures",
      "5bd": "5 jours ouvrés",
      "10bd": "10 jours ouvrés",
    } as Readonly<Record<string, string>>,
    exclusivities: {
      none: "aucune",
      le_1m: "jusqu’à 1 mois",
      le_3m: "jusqu’à 3 mois",
      negotiable: "à discuter",
    } as Readonly<Record<string, string>>,
    /** The statuses a duplicate can be in (09 RG3). */
    statuses: {
      draft: "brouillon",
      pending_review: "en cours de validation",
      published: "publiée",
      paused: "en pause",
      closed: "close",
      rejected: "refusée",
    } as Readonly<Record<string, string>>,
    /** The labels of the bands, by their key `price_band.<code>` (D78): the label alone, without its currency. */
    priceBands: {
      "price_band.under_100": "moins de 100",
      "price_band.100_250": "100 à 250",
      "price_band.250_500": "250 à 500",
      "price_band.500_1000": "500 à 1 000",
      "price_band.1000_2500": "1 000 à 2 500",
      "price_band.2500_5000": "2 500 à 5 000",
      "price_band.5000_10000": "5 000 à 10 000",
      "price_band.10000_25000": "10 000 à 25 000",
      "price_band.25000_50000": "25 000 à 50 000",
      "price_band.50000_plus": "50 000 et plus",
    } as Readonly<Record<string, string>>,
    unknownBand: "tranche non reconnue",
    brief: {
      lead: "Texte brut, affiché en entier : jamais tronqué, jamais interprété.",
      empty: "Aucun brief saisi.",
    },
    alerts: {
      none: "Aucune alerte sur cette campagne.",
      intro:
        "Les alertes informent : aucune ne bloque la décision. Elles nomment le champ et la nature du signal, jamais le texte.",
      contact: (field: string, signals: string) =>
        `Coordonnée possible dans « ${field} » (${signals}).`,
      link: (field: string, signals: string) =>
        `Lien possible dans « ${field} » (${signals}).`,
      amount: (field: string) => `Montant possible dans « ${field} ».`,
      keyMessageOf: (field: string, position: number) =>
        `${field}, n° ${position}`,
      duplicate: (title: string | null, status: string) =>
        `La même marque a déjà une campagne au titre proche, période qui se recouvre : ${title === null ? "sans titre" : `« ${title} »`} (${status}). Information, pas un refus.`,
      fields: {
        title: "Titre",
        publicSummary: "Résumé public",
        brief: "Brief",
        productDescription: "Description du produit",
        restrictions: "Restrictions",
        keyMessages: "Messages clés",
      } as Readonly<Record<string, string>>,
      signals: {
        email: "adresse e-mail",
        url: "lien",
        domain: "nom de domaine",
        phone: "numéro de téléphone",
        handle: "pseudo",
        messenger: "messagerie",
        amount: "montant",
      } as Readonly<Record<string, string>>,
    },
    suspended: {
      title: "Marque suspendue",
      text: "La marque a été suspendue. Cette campagne ne peut pas être publiée. Refusez-la avec un motif, ou rendez la main.",
    },
    decision: {
      leadSingle:
        "Deux issues : publier la campagne, ou la refuser avec un motif. La décision porte sur la version affichée ici.",
      leadEnhanced:
        "Revue renforcée : vous publiez la campagne, ou vous la refusez avec un motif. Demander un second avis est facultatif et ne bloque rien.",
      leadSecondOpinion:
        "Un second avis a été demandé : vous publiez la campagne, ou vous la refusez avec un motif.",
      ownerLabel: "Commercial responsable *",
      ownerHelp:
        "Une campagne sans responsable est une campagne que personne ne vendra.",
      ownerPlaceholder: "Choisir le commercial responsable",
      ownerRequired: "Choisissez le commercial responsable avant de publier.",
      ownerInvalid:
        "Ce commercial ne peut pas être responsable de cette campagne.",
      ownerNone: "Aucun commercial ne peut être désigné responsable.",
      publish: "Publier",
      askOpinion: "Demander un second avis",
      reject: "Refuser avec motif",
      busy: "Enregistrement…",
      publishTitle: "Publier cette campagne ?",
      publishLead:
        "La campagne est publiée telle qu’affichée ici : elle devient visible des créateurs, sans budget ni référence interne.",
      publishRecap: (
        title: string | null,
        brand: string | null,
        language: string,
        owner: string,
      ) =>
        `La campagne ${title === null ? "sans titre" : `« ${title} »`}${brand === null ? "" : ` de ${brand}`} sera publiée, et la marque en sera informée par e-mail, en ${language}. Responsable : ${owner}.`,
      publishConfirm: "Confirmer la publication",
      askOpinionTitle: "Demander un second avis",
      askOpinionLead:
        "L’entrée revient dans la file, lisible par tous : un collègue la publie ou la refuse, ou vous la reprenez si personne ne répond. Votre note ne part ni à la marque, ni vers un outil externe.",
      askOpinionConfirm: "Demander l’avis",
      opinionLabel: "Note pour le second avis (20 à 1 000 caractères)",
      opinionHelp:
        "Ce que vous voulez faire vérifier, malgré la catégorie sensible. Lue par la personne qui prend l’entrée en charge, seule.",
      opinionCount: (length: number, max: number, min: number) =>
        `${length} / ${max} caractères (${min} au moins).`,
      opinionTooShort: "La note doit compter au moins 20 caractères.",
      opinionTooLong: "La note dépasse 1 000 caractères.",
      opinionInvalid: "La note n’a pas été acceptée : vérifiez sa longueur.",
      rejectTitle: "Refuser cette campagne",
      rejectLead:
        "La marque reçoit par e-mail le motif et ce qu’elle peut faire ensuite ; sa campagne reste modifiable et se soumet de nouveau.",
      reasonLegend: "Motif du refus (liste fermée)",
      reasonRequired: "Choisissez un motif avant de refuser.",
      reasonConfirm: "Refuser",
      messageToBrand: "Message envoyé à la marque :",
      nextStep: "Ce que la marque pourra faire :",
      otherMessage:
        "Message à la marque (20 à 500 caractères, sans coordonnée)",
      otherMessageHelp:
        "Ce texte est envoyé tel quel à la marque, à la suite de la phrase ci-dessus.",
      otherCount: (length: number, max: number, min: number) =>
        `${length} / ${max} caractères (${min} au moins).`,
      otherTooShort:
        "Le message à la marque doit compter au moins 20 caractères.",
      otherTooLong: "Le message à la marque dépasse 500 caractères.",
      commentTooLong: "Le commentaire dépasse 1 000 caractères.",
      reasonLabels: {
        contact_in_text: "Coordonnée dans un texte",
        amount_in_text: "Montant dans un texte",
        link_in_text: "Lien dans un texte",
        brief_insufficient: "Brief insuffisant",
        deliverables_inconsistent: "Livrables incohérents",
        budget_inconsistent: "Budget incohérent",
        calendar_invalid: "Calendrier invalide",
        creator_personal_criterion: "Critère personnel sur le créateur",
        minor_audience: "Audience de mineurs",
        concealed_advertising: "Publicité dissimulée",
        duplicate: "Doublon d’une campagne de la marque",
        sensitive_authorizations_missing:
          "Autorisations d’un secteur sensible manquantes",
        illicit_content: "Contenu illicite ou contraire aux CGU",
        other: "Autre — message rédigé par vous",
      } as Readonly<Record<string, string>>,
      publishedNotice: (title: string | null) =>
        `Campagne ${title === null ? "sans titre" : `« ${title} »`} publiée. La marque en est informée par e-mail.`,
      /** RUJ-07 (E05c-Q08; planche F7): a note recorded decides nothing; the act's sentence follows. */
      opinionRecorded: "Avis enregistré.",
      opinionNotDecision: "Votre avis n’est pas la décision.",
      askedNotice: (title: string | null) =>
        `Second avis demandé : la campagne ${title === null ? "sans titre" : `« ${title} »`} reste dans la file, lisible par tous.`,
      rejectedNotice: (title: string | null, reason: string) =>
        `Campagne ${title === null ? "sans titre" : `« ${title} »`} refusée — ${reason}. La marque en est informée par e-mail.`,
      lateMark:
        "Décision prise après l’échéance : elle est marquée comme telle.",
    },
    closed: {
      published: "Cette entrée est close : la campagne a été publiée.",
      rejected: "Cette entrée est close : la campagne a été refusée.",
      withdrawn: "Cette entrée est close : elle a été retirée de la file.",
      open: "Cette entrée est close.",
      decidedBy: (name: string, at: string) => `Décidée par ${name}, le ${at}.`,
      decidedAt: (at: string) => `Décidée le ${at}.`,
      late: "Décision prise après l’échéance.",
      reason: (reason: string) => `Motif : ${reason}.`,
      message: "Message reçu par la marque :",
    },
    shortcuts: {
      keys: "‹v› publier (récapitulatif) · ‹r› refuser avec motif · ‹l› rendre la main · ‹Échap› fermer sans perdre la saisie · ‹?› raccourcis",
      publish:
        "ouvrir le récapitulatif de la publication (ne décide jamais seul)",
      reject: "ouvrir le choix du motif (ne refuse jamais seul)",
    },
  },
  /**
   * L3C-09 (09 RG1, RG8, RG9, RG83, RG93, RG94, CA60, CA61; 17b §3.5 block 4, §3.8; l3c/modele.md §5, §6;
   * l3c-fiche invariants 6, 12, 13): the record of a campaign for an agent, the correction of ONE field, the
   * pause, the resumption and the closing of an agent, and the draft opened for a brand. Every act asks for a
   * typed reason of the closed list, is journaled in the agent's name and told to the brand by e-mail, in its
   * language (the e-mail carries the type and the date, never the text). No figure is read or written here:
   * the budget is its band by its label, the total is « non communiqué » (D48, D78); the amounts, the bands
   * and the currency are not corrected from this screen (invariant 12).
   */
  campaignRecord: {
    /** E17.1-S03: the `h1` is the title alone; « Sans titre » otherwise. */
    untitled: "Sans titre",
    /** The `h1` while nothing of the campaign is read. */
    heading: "Campagne",
    brandUnnamed: "Marque sans nom",
    sideLabel: "Propriétés de la campagne",
    loading: "Ouverture de la fiche…",
    retry: "Réessayer",
    creatorViewLink: "Voir ce que voit un créateur",
    /** L4E-06 (13 RG51, RG52): the gesture of the proposal, from a published campaign. */
    propose: "Proposer des créateurs",
    journaled: (at: string) =>
      `Consultation enregistrée à votre nom, le ${at}.`,
    notFound:
      "Cette campagne n’existe pas ou n’est plus disponible sur ce compte.",
    unavailable:
      "La fiche n’a pas pu être ouverte. Rien n’a été modifié. Réessayez dans quelques minutes.",
    sections: {
      todo: "À traiter",
      alerts: "Alertes",
      offer: "L’offre",
      work: "Le travail attendu",
      who: "Pour qui",
      calendar: "Calendrier",
      history: "Historique des décisions et des interventions",
      cycle: "État et cycle de vie",
      brand: "Marque",
      internal: "Bloc interne",
      actions: "Gestes",
    },
    duplicateLabel: "Campagne proche",
    todo: {
      title: "Campagne à valider",
      queue: "Campagnes à valider",
      submitted: (at: string) => `soumise le ${at}`,
      due: (at: string) => `échéance le ${at}`,
      free: "libre",
      held: (name: string) => `En cours — ${name}`,
      heldUnknown: "un collègue",
      overdue: "Hors délai",
      draft: "Brouillon : la marque le complète et le soumet.",
      rejected:
        "Refusée : la marque doit la corriger puis la soumettre de nouveau.",
      reason: (reason: string) => `Motif du refus : ${reason}.`,
      published: "Rien à traiter : la campagne est publiée.",
      publishedUntil: (date: string) =>
        `Rien à traiter : la campagne est publiée, candidatures jusqu’au ${date}.`,
      publishedClosed: (date: string) =>
        `Rien à traiter : la campagne est publiée, candidatures closes depuis le ${date}.`,
      paused: (at: string | null, origin: "brand" | "influx" | null) =>
        `En pause${at === null ? "" : ` depuis le ${at}`}${
          origin === "brand"
            ? ", à la demande de la marque"
            : origin === "influx"
              ? ", par INFLUXX"
              : ""
        } : aucune candidature n’est acceptée ; les échanges déjà ouverts ne sont pas touchés.`,
      closed: (date: string | null) =>
        `Close${date === null ? "" : ` le ${date}`} : elle ne se rouvre pas. Aucune donnée n’est effacée.`,
    },
    offer: {
      title: "Titre",
      publicSummary: "Résumé public",
      brief: "Brief",
      keyMessages: "Messages clés",
      restrictions: "Restrictions",
      product: "Produit",
      productSent: "Produit envoyé",
      keepsProduct: "Produit conservé",
      shipping: "Frais d’envoi à la charge de",
      version: (version: number) => `version ${version} lue des créateurs`,
    },
    work: {
      deliverables: "Livrables",
      deliverableLine: (network: string, items: string) =>
        `${network} : ${items}`,
      requestedItems: "Éléments demandés aux candidats",
      usage: "Droits d’usage",
      exclusivity: "Exclusivité",
      reviewDelay: "Délai de relecture",
    },
    who: {
      countries: "Pays de l’audience",
      languages: "Langues",
      topics: "Thèmes",
      bands: "Tranches d’audience",
      ages: "Âges",
      gender: "Répartition",
    },
    calendar: {
      applications: "Candidatures jusqu’au",
      contentDue: "Contenu à remettre le",
      publication: "Publication",
      maxApplications: "Plafond de candidatures",
    },
    /** The words of the codes of a campaign the record reads (the creator's, held by the tests where shared). */
    words: {
      bands: {
        nano: "Nano",
        micro: "Micro",
        mid: "Intermédiaire",
        macro: "Macro",
        mega: "Méga",
      } as Readonly<Record<string, string>>,
      requestedItems: {
        motivation_message: "Un message de motivation",
        past_content_examples: "Des exemples de contenus déjà réalisés",
        concept_proposal: "Une proposition de concept",
        availability: "Sa disponibilité sur la période",
      } as Readonly<Record<string, string>>,
      genders: {
        female_majority: "Majorité féminine (60 % et plus)",
        mixed: "Mixte",
        male_majority: "Majorité masculine (60 % et plus)",
      } as Readonly<Record<string, string>>,
      noUsageRight: "Aucun",
    },
    cycle: {
      status: "État",
      createdAt: "Créée le",
      submittedAt: "Soumise le",
      firstPublishedAt: "Première publication",
      notYet: "pas encore",
      pausedAt: "En pause depuis",
      origins: {
        brand: "demandée par la marque",
        influx: "demandée par INFLUXX",
      } as Readonly<Record<string, string>>,
      closedAt: "Close le",
      owner: "Responsable",
      ownerNone: "non désigné",
      snapshot: "Version lue des créateurs",
      snapshotValue: (version: number) => `version ${version}`,
      snapshotNone: "aucune pour l’instant",
    },
    brandGroup: {
      verified: "Compte",
      country: "Pays",
      language: "Langue du compte",
      published: "Campagnes publiées",
      owner: "Responsable du compte",
    },
    internal: {
      lead: "Jamais lu d’un créateur, jamais publié. La marque voit ce qu’elle a saisi.",
      remuneration: "Contrepartie",
      band: "Budget par créateur",
      bandValue: (label: string) => `tranche ${label}`,
      creatorsWanted: "Créateurs recherchés",
      totalBudget: "Budget total",
      totalBudgetValue: "non communiqué",
      totalBudgetNote:
        "Aucune somme n’est lue, enregistrée ni calculée ici : le budget se lit par tranche, et les coûts se négocient avec le commercial.",
      reference: "Référence de la marque",
    },
    history: {
      lead: "Du plus récent au plus ancien. Les commentaires internes et les avis ne sont pas repris ici.",
      empty: "Aucune décision ni intervention sur cette campagne.",
      brand: "La marque",
      unknownAgent: "Un agent",
      openEntry: "Ouvrir l’entrée dans la file",
      submitted: "a soumis la campagne : en attente de décision.",
      published: "a publié la campagne.",
      rejected: (reason: string) => `a refusé la campagne — motif : ${reason}.`,
      withdrawn: "L’entrée a été retirée de la file.",
      late: " Décision prise après l’échéance.",
      firstReview: "a demandé un second avis (revue renforcée).",
      interventions: {
        created: (reason: string) =>
          `a créé la campagne pour la marque — motif : ${reason}.`,
        corrected: (detail: string, reason: string) =>
          `a corrigé un champ${detail} — motif : ${reason}.`,
        paused: (reason: string) =>
          `a mis la campagne en pause — motif : ${reason}.`,
        resumed: (reason: string) =>
          `a repris la campagne — motif : ${reason}.`,
        closed: (reason: string) => `a clos la campagne — motif : ${reason}.`,
      },
      field: (label: string) => ` — ${label}`,
      values: (before: string, after: string) => ` : ${before}, puis ${after}`,
      valuesNotServed:
        " Les valeurs d’un montant, d’une tranche ou de la devise ne sont pas reprises ici.",
      emptyValue: "vide",
    },
    fields: {
      title: "Titre",
      campaign_type: "Type de campagne",
      public_summary: "Résumé public",
      brief: "Brief",
      internal_reference: "Référence interne",
      product_description: "Description du produit",
      product_sector: "Secteur du produit",
      restrictions: "Restrictions",
      key_messages: "Messages clés",
      product_is_sent: "Produit envoyé au créateur",
      product_value_band: "Valeur du produit (tranche)",
      creator_keeps_product: "Produit conservé par le créateur",
      shipping_costs_borne_by: "Frais d’envoi à la charge de",
      deliverables: "Livrables",
      usage_rights: "Droits d’usage",
      usage_rights_duration: "Durée des droits d’usage",
      usage_rights_territory: "Territoire des droits d’usage",
      exclusivity: "Exclusivité",
      content_review_delay: "Délai de relecture par la marque",
      audience_countries: "Pays de l’audience",
      audience_languages: "Langues de l’audience",
      audience_bands: "Tranches d’audience",
      audience_age_bands: "Âges de l’audience",
      audience_gender: "Répartition de l’audience",
      audience_topics: "Thèmes de l’audience",
      currency: "Devise",
      remuneration_kind: "Nature de la contrepartie",
      budget_band: "Budget par créateur (tranche)",
      creators_wanted: "Créateurs recherchés",
      total_budget: "Budget total",
      applications_close_on: "Candidatures jusqu’au",
      content_due_on: "Contenu à remettre le",
      starts_on: "Début de la campagne",
      ends_on: "Fin de la campagne",
      max_applications: "Plafond de candidatures",
      requested_items: "Éléments demandés aux candidats",
    } as Readonly<Record<string, string>>,
    campaignTypes: {
      product_placement: "Placement de produit dans un contenu",
      ugc_delivered: "Contenu livré à la marque (UGC)",
      product_review: "Test de produit et avis",
      ambassador: "Ambassadeur sur la durée",
      contest: "Concours ou jeu concours",
      event_presence: "Présence à un événement ou déplacement",
      affiliate_program: "Programme d’affiliation",
    } as Readonly<Record<string, string>>,
    actions: {
      lead: "Chaque action exige un motif, est enregistrée à votre nom, et la marque en est informée par e-mail, dans sa langue.",
      correct: "Corriger un champ",
      pause: "Mettre en pause",
      resume: "Reprendre",
      close: "Clore la campagne",
      liveNote:
        "Cette campagne est publiée ou en pause. Un champ de validation corrigé ici rejoint une révision : la version publiée reste affichée aux créateurs jusqu’à la décision, et la révision se décide dans sa file. Le report de la date limite, le relèvement du plafond, le nombre de créateurs, le budget total et la référence interne prennent effet tout de suite. Avancer la date limite ou baisser le plafond est refusé.",
      closedNote:
        "Cette campagne est close : la clôture est irréversible et aucune action n’est possible. Rien n’a été effacé.",
      informed: (language: string) =>
        `La marque en est informée par e-mail, en ${language}.`,
      reasonLegend: "Motif",
      reasonPlaceholder: "Choisir…",
      confirmClose: "Je confirme la clôture définitive",
      reasons: {
        brand_request: "Demande de la marque",
        entry_error: "Erreur de saisie",
        non_compliant_content: "Contenu non conforme",
        other: "Autre — à préciser dans le commentaire interne",
      },
      reasonRequired: "Choisissez un motif.",
      comment:
        "Commentaire interne (1 000 caractères au plus ; obligatoire pour « Autre »)",
      commentHelp:
        "Visible des seuls agents INFLUXX : jamais de la marque, ni dans l’e-mail.",
      commentRequired: "Le motif « Autre » exige un commentaire interne.",
      commentTooLong: "Le commentaire dépasse 1 000 caractères.",
      busy: "Enregistrement…",
    },
    correct: {
      lead: "Un seul champ à la fois, avec un motif. La correction est enregistrée à votre nom et figure à l’historique.",
      scope:
        "Les montants, les tranches, la devise, les listes de référence (pays, langues, thèmes), les livrables et le territoire ne se corrigent pas depuis cet écran.",
      field: "Champ",
      fieldPlaceholder: "Choisir…",
      valuePlaceholder: "Choisissez une valeur",
      current: "Valeur actuelle",
      currentEmpty: "non renseignée",
      newValue: "Nouvelle valeur",
      linesHelp: "Un message par ligne (5 au plus).",
      yes: "oui",
      no: "non",
      fieldRequired: "Choisissez le champ à corriger.",
      valueRequired: "Saisissez la nouvelle valeur.",
      valueUnchanged: "La nouvelle valeur est identique à l’ancienne.",
      optionInvalid: "Choisissez une valeur de la liste.",
      integerInvalid: "Saisissez un nombre entier de 0 à 32 767.",
      dateInvalid: "Saisissez une date valide.",
      linesTooMany: "Cinq messages clés au plus.",
      confirm: "Enregistrer la correction",
      done: "Correction enregistrée. La marque en est informée par e-mail.",
      doneHeld:
        "Correction enregistrée sous votre prise en charge. La version de la campagne a changé : rouvrez l’entrée avant de décider. La marque en est informée par e-mail.",
      pending:
        "Cette campagne est en cours de validation : une correction n’est possible que sous votre prise en charge de l’entrée, avant tout premier avis de la revue renforcée.",
      openEntry: "Ouvrir l’entrée (elle se prend en charge à l’ouverture)",
      queue:
        "La campagne se décide dans sa file : publication ou refus depuis l’entrée « Campagne à valider ».",
    },
    passage: {
      pause: {
        lead: "La marque ne peut pas la reprendre : seul un agent le peut.",
        confirm: "Mettre en pause",
        done: "Campagne mise en pause. La marque en est informée par e-mail.",
      },
      resume: {
        lead: "La campagne accepte de nouveau les candidatures, sans nouvelle validation.",
        confirm: "Reprendre la campagne",
        done: "Campagne reprise. La marque en est informée par e-mail.",
      },
      close: {
        lead: "La clôture est irréversible. Aucune donnée n’est effacée, mais la campagne ne se rouvre pas.",
        confirm: "Clore définitivement",
        done: "Campagne close. La marque en est informée par e-mail.",
      },
    },
    /** `?apercu=vue-createur`: the campaign as a creator reads it, answered by its record (E17-Q03). */
    creatorPage: {
      crumb: "Vue créateur",
      bannerTitle: "Vue créateur de la campagne.",
      banner:
        "Aperçu ouvert depuis le backoffice : c’est ce que les créateurs lisent.",
      untitled: "Sans titre",
      photosLabel: "Photos de la campagne",
      photoName: (position: number) => `Photo ${position}`,
      imageMissing: "Image non chargée",
      brandBadge: "Marque vérifiée",
      notices: {
        usageRights:
          "Ce que devient votre contenu : cette campagne demande un achat média illimité et mondial. Votre contenu pourra être diffusé sans limite de durée ni de pays. Vérifiez ces conditions avant de vous engager.",
        disclosure:
          "Votre publication devra indiquer son caractère commercial, selon les règles de votre pays et de celui de l’audience. INFLUXX vous rappelle cette obligation sans en garantir la conformité locale.",
      },
      essentials: "L’essentiel",
      applications: "Candidatures",
      until: (date: string) => `Jusqu’au ${date}`,
      closedSince: (date: string) => `Candidatures closes depuis le ${date}`,
      daysLeft: (days: number) =>
        days === 0 ? "Dernier jour" : days === 1 ? "1 jour" : `${days} jours`,
      publication: "Publication",
      periodRange: (from: string, to: string) => `Du ${from} au ${to}`,
      periodFrom: (from: string) => `À partir du ${from}`,
      periodUntil: (to: string) => `Jusqu’au ${to}`,
      dueBefore: (date: string) => `contenus livrés avant le ${date}`,
      workTitle: "Contenus demandés",
      reviewBy: (delay: string) => `validation par la marque sous ${delay}`,
      counterpart: "Contrepartie",
      /** D48, D78: the money is negotiated with the commercial, never written here. */
      negotiate: "À négocier avec votre commercial.",
      natures: {
        cash: "Rémunération en numéraire",
        cash_and_gift: "Rémunération en numéraire et dotation",
        gift_only: "Dotation seule",
        affiliate: "Affiliation",
      } as Readonly<Record<string, string>>,
      about: "La campagne",
      brief: "Le brief",
      expected: "Ce qui est attendu",
      conditions: "Droits et conditions",
      who: "Pour qui",
      brandSection: "La marque",
      rows: {
        campaignType: "Type de campagne",
        publicSummary: "Résumé",
        productDescription: "Produit ou service",
        productSector: "Catégorie du produit",
        keyMessages: "Messages clés",
        restrictions: "Interdits et points de vigilance",
        requestedItems: "À joindre à la candidature",
        usageRights: "Droits d’usage",
        exclusivity: "Exclusivité sectorielle",
        productIsSent: "Produit envoyé",
        audienceLanguages: "Langues de publication",
        audienceCountries: "Pays de l’audience",
        audienceTopics: "Thématiques",
        audienceBands: "Taille d’audience",
        audienceAgeBands: "Tranches d’âge",
        audienceGender: "Répartition de genre",
        creatorsWanted: "Créateurs recherchés",
      },
      usageDurations: {
        "1m": "1 mois",
        "3m": "3 mois",
        "6m": "6 mois",
        "12m": "12 mois",
        unlimited: "Illimitée",
      } as Readonly<Record<string, string>>,
      territories: {
        worldwide: "Monde entier",
        selected_countries: "Pays choisis",
      } as Readonly<Record<string, string>>,
      usageRights: {
        none: "Aucun : le contenu reste sur le compte du créateur",
        organic_repost:
          "Repost organique : vous republiez le contenu sur vos comptes, sans budget publicitaire",
        paid_whitelisting:
          "Whitelisting publicitaire : vous diffusez de la publicité payante depuis le compte du créateur",
        media_buy:
          "Achat média : le contenu est diffusé comme publicité de la marque",
      } as Readonly<Record<string, string>>,
      product: {
        none: "Aucun produit envoyé",
        sent: (keeps: boolean, brandPays: boolean) =>
          `Envoyé${keeps ? ", vous le conservez" : ", à rendre"} ; envoi à la charge ${brandPays ? "de la marque" : "du créateur"}`,
        yes: "Oui",
      },
      creators: (count: number) =>
        count === 1 ? "1 créateur" : `${count} créateurs`,
    },
    create: {
      title: "Campagnes de la marque",
      lead: "Un agent ouvre un brouillon pour une marque qui l’a appelé : la marque le complète et le soumet elle-même, INFLUXX ne le soumet jamais. L’intervention est enregistrée à votre nom et la marque en est informée par e-mail.",
      formTitle: "Créer une campagne pour cette marque",
      panelTitle: "Nouveau brouillon de campagne",
      titleLabel: "Titre de la campagne *",
      typeLabel: "Type de campagne *",
      typePlaceholder: "Choisissez un type",
      titleRequired: "Saisissez le titre de la campagne.",
      titleTooLong: "Le titre dépasse 140 caractères.",
      typeRequired: "Choisissez le type de campagne.",
      confirm: "Créer le brouillon",
      done: (title: string) =>
        `Brouillon « ${title} » créé. La marque le complète et le soumet ; elle en est informée par e-mail.`,
      open: "Ouvrir la fiche de la campagne",
    },
    failures: {
      claimNeeded:
        "Une campagne en cours de validation se corrige sous votre prise en charge de l’entrée : ouvrez l’entrée dans la file, puis revenez corriger. Rien n’a été enregistré.",
      valueRefused:
        "La valeur n’a pas été acceptée pour ce champ : vérifiez-la. Rien n’a été enregistré.",
      unchanged:
        "La nouvelle valeur est identique à l’ancienne : rien n’a été enregistré.",
      commentRefused:
        "Le commentaire interne n’a pas été accepté : vérifiez sa longueur. Rien n’a été enregistré.",
      reasonRefused: "Le motif n’a pas été accepté. Rien n’a été enregistré.",
      titleRefused:
        "Le titre n’a pas été accepté : 1 à 140 caractères. Rien n’a été créé.",
      typeRefused:
        "Le type de campagne n’a pas été accepté. Rien n’a été créé.",
    },
  },
  /**
   * L2G-16 (07 RG77 to RG85, RG93, RG95 to RG97; 15 RG26 to RG28, RG33; 17b §2.7 line 3; l2g/modele.md §2, §6,
   * textes.md §4): queue 3, the visuals of the portfolio to moderate, as a list. The entry IS one visual: the
   * list carries an alias, the kind, the date of the deposit and the number of visuals of the profile, and NO
   * thumbnail (D82 (7)): the visual is read, on demand and journaled, on the decision screen. Mass actions come
   * with Lot 6bis (00 §9): none here.
   */
  portfolioQueue: {
    lead: "Un visuel déposé par un créateur, premier dépôt ou remplacement d’un visuel approuvé : prenez-le en charge, lisez-le, puis approuvez-le ou refusez-le avec un motif de la grille. La liste ne montre aucune vignette : le visuel se lit, à la demande, sur l’écran de décision.",
    tableLabel: "Entrées de la file Visuels de portfolio à modérer",
    columns: {
      due: "Échéance",
      kind: "Type",
      alias: "Alias",
      deposited: "Déposé le",
      visualCount: "Visuels du profil",
      owner: "Responsable",
      holder: "Verrou",
    },
    filters: {
      account: "Profil",
      accountChip: "un profil précis",
      kind: "Type",
    },
    kinds: {
      deposit: "Premier dépôt",
      replacement: "Remplacement",
    } as Readonly<Record<string, string>>,
    visualCount: (count: number) =>
      `${count} ${count > 1 ? "visuels" : "visuel"}`,
    openEntryOf: (alias: string) => `Ouvrir le visuel de ${alias}`,
    ownVisuals: "Ses visuels",
    /** The accessible name of « Ses visuels »: it begins with the words the link shows. */
    onlyProfile: (alias: string) => `Ses visuels : ${alias}`,
  },
  /**
   * L2G-16 (07 RG77 to RG85, RG93, RG95 to RG97; 15 RG27 C1 to C8, RG114 to RG117; 17b §2.4 to §2.6;
   * l2g/modele.md §1 points 2, 10, §3 « 0244 », textes.md §4): the decision screen of ONE visual. The grid of
   * RG79 is shown as it is written, beside the image (the nine controls, the face rule and the metadata rule
   * included: they are read, never picked), then the reasons the database accepts are the radio buttons of the
   * refusal. No message of the agent to the creator (RG97): the sentence of the e-mail is the reason's own,
   * from the very files of the e-mail. The labels are those of textes.md §4 (`reason.portfolio_moderation.`).
   */
  portfolioReview: {
    subtitle: (kind: string, createdAt: string) =>
      `${kind} · déposé le ${createdAt}`,
    sections: {
      visual: "Visuel",
      grid: "Grille de contrôle",
      caption: "Légende",
      profile: "Profil",
      alerts: "Alertes",
      decision: "Décision",
    },
    visual: {
      lead: "La lecture du visuel est enregistrée à votre nom, une ligne par lecture : affichez-le une fois, puis décidez. Ses métadonnées ont été supprimées au dépôt, avant toute modération.",
      holderOnly:
        "Le visuel n’est lisible que par la personne qui a pris l’entrée en charge.",
      alt: (alias: string) => `Visuel du portfolio de ${alias}, à modérer`,
      position: "du portfolio",
    },
    grid: {
      lead: "La grille est fermée et appliquée telle quelle (07 RG79) : un refus porte l’un de ces motifs, jamais un autre.",
      tableLabel: "Grille de contrôle du modérateur",
      columns: { control: "Contrôle", rule: "Règle" },
      refusedIf: "refus si présent",
      rows: [
        {
          number: 1,
          code: "watermark",
          label: "Filigrane, signature, logo personnel",
        },
        {
          number: 2,
          code: "handle_in_image",
          label: "@, nom de compte, pseudo incrusté",
        },
        {
          number: 3,
          code: "app_interface",
          label: "Interface d’application visible",
        },
        {
          number: 4,
          code: "text_naming_account_or_brand",
          label: "Texte citant le compte ou une marque sans autorisation",
        },
        {
          number: 5,
          code: "identifiable_place",
          label: "Enseigne, plaque, numéro de rue, lieu reconnaissable",
        },
        {
          number: 6,
          code: null,
          label:
            "Visage : admis ; refus seulement s’il s’ajoute un autre contrôle de la grille.",
        },
        {
          number: 7,
          code: "statistics_screenshot",
          label: "Capture de statistiques",
        },
        {
          number: 8,
          code: null,
          label: "Métadonnées : supprimées au dépôt, avant toute modération.",
        },
        {
          number: 9,
          code: "illicit_content",
          label: "Contenu illicite ou contraire aux CGU",
        },
      ] as readonly {
        number: number;
        code: string | null;
        label: string;
      }[],
      noRefusal: "règle de lecture, sans motif propre",
      captionTitle: "Légende (07 RG82, RG83)",
      captionRows: [
        {
          code: "caption_identifier",
          label: "Légende : élément identifiant",
        },
        {
          code: "caption_brand_unauthorised",
          label: "Légende : marque citée sans autorisation",
        },
      ] as readonly { code: string; label: string }[],
    },
    caption: {
      label: "Légende déposée :",
      none: "aucune légende",
      declared:
        "Le créateur déclare être autorisé à citer cette marque et à publier ce visuel (07 RG83) : déclaration horodatée et conservée.",
      notDeclared: "Aucune autorisation de citer une marque n’est déclarée.",
    },
    facts: {
      alias: "Alias public",
      country: "Pays",
      language: "Langue du compte",
      owner: "Responsable",
      kind: "Type",
      deposited: "Déposé le",
      size: "Taille",
      replaces: "Remplace",
    },
    replaces: (order: string, caption: string) =>
      `le visuel approuvé ${order}${caption === "" ? "" : ` (légende : ${caption})`}, retiré du profil quand celui-ci est approuvé (07 RG81)`,
    replacesUnordered: "actuel",
    alerts: {
      none: "Aucune alerte sur cette entrée.",
      intro: "Les alertes informent : aucune ne bloque la décision.",
      direct_contact: (field: string, signals: string) =>
        `Coordonnée possible dans « ${field} » (${signals}).`,
      captionField: "Légende du visuel",
    },
    decision: {
      lead: "Deux issues : approuver, ou refuser avec un motif de la grille. Une décision par visuel, aucune action de masse.",
      approve: "Approuver",
      reject: "Refuser avec motif",
      busy: "Enregistrement…",
      approveTitle: "Approuver ce visuel ?",
      approveLead:
        "Approuvé, le visuel fait partie de la version anonyme du profil : toute marque inscrite peut le consulter, sans révélation d’identité (07 RG85).",
      approveRecap: (alias: string, language: string) =>
        `Le visuel de ${alias} sera approuvé, et le créateur en sera informé par e-mail, en ${language}.`,
      approveReplacement:
        "Il remplace le visuel approuvé actuel, qui sera retiré du profil.",
      approveNotShown: "Vous n’avez pas affiché ce visuel.",
      approveConfirm: "Confirmer l’approbation",
      rejectTitle: "Refuser ce visuel",
      rejectLead:
        "Le créateur reçoit par e-mail le motif de la grille et ce qu’il peut faire ensuite ; le fichier refusé est supprimé au bout de 30 jours.",
      reasonLegend: "Motif du refus (grille fermée)",
      reasonRequired: "Choisissez un motif de la grille avant de refuser.",
      reasonConfirm: "Refuser",
      messageToCreator: "Phrase envoyée au créateur :",
      reasonLabels: {
        watermark: "Filigrane, signature, logo personnel",
        handle_in_image: "@, nom de compte, pseudo incrusté",
        app_interface: "Interface d’application visible",
        text_naming_account_or_brand:
          "Texte citant le compte ou une marque sans autorisation",
        identifiable_place:
          "Enseigne, plaque, numéro de rue, lieu reconnaissable",
        statistics_screenshot: "Capture de statistiques",
        illicit_content: "Contenu illicite ou contraire aux CGU",
        caption_identifier: "Légende : élément identifiant",
        caption_brand_unauthorised: "Légende : marque citée sans autorisation",
      } as Readonly<Record<string, string>>,
      reasonNumber: (number: number, label: string) => `${number} · ${label}`,
      approvedNotice: (alias: string) =>
        `Visuel de ${alias} approuvé. Le créateur en est informé par e-mail.`,
      rejectedNotice: (alias: string, reason: string) =>
        `Visuel de ${alias} refusé — ${reason}. Le créateur en est informé par e-mail.`,
    },
    closed: {
      approved: "Cette entrée est close : le visuel a été approuvé.",
      rejected: "Cette entrée est close : le visuel a été refusé.",
      withdrawn:
        "Cette entrée est close : le visuel a été retiré, par son créateur ou par un remplacement.",
      open: "Cette entrée est close.",
      decidedBy: (name: string, at: string) => `Décidée par ${name}, le ${at}.`,
      decidedAt: (at: string) => `Décidée le ${at}.`,
      late: "Décision prise après l’échéance.",
      reason: (reason: string) => `Motif : ${reason}.`,
      comment: "Commentaire interne :",
    },
    shortcuts: {
      keys: "‹v› approuver (récapitulatif) · ‹r› refuser avec motif · ‹i› afficher le visuel · ‹l› rendre la main · ‹Échap› fermer sans perdre la saisie · ‹?› raccourcis",
      approve:
        "ouvrir le récapitulatif de l’approbation (n’approuve jamais seul)",
      show: "afficher le visuel (la lecture est enregistrée)",
      reject: "ouvrir le choix du motif (ne refuse jamais seul)",
    },
  },
  /**
   * L2E-23 (06 RG52, RG101; D79 (12); l2e/registres.md; 17b §3.11): the registry sources of the brand's
   * registration. Read by an agent, written by an administrator only; the former and the new value of every
   * change are in the register of the database, and shown here before the change is confirmed.
   */
  registrySources: {
    title: "Sources de registre",
    lead: "Les registres publics gratuits que l’agent consulte à la main pour contrôler l’immatriculation d’une marque : une source active par pays, la base mondiale LEI en repli. INFLUXX n’interroge jamais ces pages.",
    leadAdmin:
      "Vous activez une source « à confirmer » après avoir contrôlé à la main que sa recherche est gratuite, et vous corrigez son nom, sa page ou son jour de contrôle. Chaque changement est journalisé avec l’ancienne et la nouvelle valeur.",
    leadAgent:
      "Lecture seule : seul un administrateur modifie une source. Une source manquante pour un pays se signale à un administrateur.",
    leadAddAdmin:
      "Vous ajoutez le registre d’un pays qui n’en a pas encore, ou celui d’un État (le code de l’État, par exemple US-CA, ou sa seule fin, CA) à côté du registre national du pays. Une seule source active par pays et par État.",
    error: "Les sources n’ont pas pu être chargées.",
    retry: "Réessayer",
    inactiveTitle: "À confirmer ou désactivées",
    inactiveNote:
      "Ces sources ne sont pas consultées par les agents : une marque de ce pays est refusée avec le motif « Immatriculation non vérifiable dans ce pays ». Un administrateur l’active après avoir contrôlé la gratuité à la main.",
    inactiveNone: "Aucune source inactive.",
    activeTitle: "Sources actives",
    activeNone: "Aucune source active.",
    tableLabel: (title: string) => `Registres : ${title}`,
    columns: {
      country: "Pays",
      name: "Source",
      type: "Type",
      checked: "Contrôlée le",
      updated: "Modifiée le",
      subdivision: "État",
      state: "Statut",
      action: "Action",
    },
    noSubdivision: "Tout le pays",
    allCountries: "Tous les pays (repli)",
    types: {
      national: "Registre national",
      e_justice: "Portail e-Justice",
      gleif: "Base LEI (GLEIF)",
    },
    state: { active: "Active", inactive: "Inactive" },
    open: (name: string) => `Ouvrir ${name} (nouvel onglet)`,
    noLink: "adresse non ouvrable",
    edit: (name: string) => `Modifier ${name}`,
    editShort: "Modifier",
    editorTitle: (name: string) => `Modifier la source — ${name}`,
    countryLine: (country: string, subdivision: string | null) =>
      subdivision === null
        ? `Pays : ${country}`
        : `Pays : ${country} ; État : ${subdivision}`,
    add: {
      open: "Ajouter une source",
      title: "Ajouter une source de registre",
      lead: "Registre de type national, ajouté après avoir contrôlé à la main que sa recherche est gratuite. Rien n’est enregistré tant que vous n’avez pas confirmé.",
      country: "Pays",
      countryPlaceholder: "Choisir un pays",
      subdivision: "État (facultatif)",
      subdivisionHelp:
        "Laissez vide pour le registre de tout le pays. Pour un État : son code ISO 3166-2, par exemple US-CA, ou seulement sa fin, CA. Le code doit être celui d’un État du pays choisi.",
      review: "Voir la source à ajouter",
      reviewTitle: "Confirmer l’ajout de cette source ?",
      reviewLead:
        "Valeurs telles qu’elles seront journalisées. La source est de type « registre national ».",
      reviewTable: "Valeurs de la source à ajouter",
      reviewColumns: { field: "Champ", value: "Valeur" },
      confirm: "Confirmer l’ajout",
      added: (name: string, where: string) =>
        `Source « ${name} » ajoutée (${where}) : sa valeur est au journal.`,
      problems: {
        country: "Choisissez le pays de la source.",
        subdivision:
          "Le code de l’État doit être celui d’un État du pays choisi, par exemple US-CA, ou seulement sa fin, CA.",
        unknownCountry: "Ce pays n’est pas connu de la base.",
        unknownSubdivision:
          "Cet État n’est pas connu de la base pour ce pays : relisez son code.",
        activeExists:
          "Une autre source est déjà active pour ce pays et cet État : désactivez-la d’abord, ou ajoutez celle-ci inactive.",
      },
    },
    fields: {
      name: "Nom de la source",
      url: "Page de recherche (https)",
      urlHelp:
        "Une adresse https:// seulement, ouverte à la main par les agents : jamais un agrégateur privé ni une page payante à l’acte.",
      checkedOn: "Jour du contrôle à la main",
      checkedOnHelp:
        "Le jour où vous avez ouvert la page et lu que la recherche est gratuite : pas dans le futur.",
      active: "Source active : les agents la consultent",
      activeHelp:
        "Une seule source active par pays et par État : désactivez d’abord l’autre.",
    },
    review: "Voir le changement",
    reviewTitle: "Confirmer ce changement ?",
    reviewLead:
      "Ancienne et nouvelle valeur, telles qu’elles seront journalisées. Rien n’est enregistré tant que vous n’avez pas confirmé.",
    reviewTable: "Ancienne et nouvelle valeur de la source",
    reviewColumns: { field: "Champ", before: "Avant", after: "Après" },
    reviewNoChange: "Aucun champ n’a changé : il n’y a rien à enregistrer.",
    confirm: "Confirmer le changement",
    back: "Corriger",
    cancel: "Annuler",
    busy: "Enregistrement…",
    activeWords: { yes: "active", no: "inactive" },
    saved: (name: string) =>
      `Source « ${name} » enregistrée : l’ancienne et la nouvelle valeur sont au journal.`,
    problems: {
      name: "Le nom compte de 2 à 160 caractères, sans caractère de contrôle.",
      url: "L’adresse doit commencer par https:// et ne contenir ni espace ni caractère de contrôle (500 caractères au plus).",
      checkedOn: "Saisissez le jour du contrôle.",
      fieldRefused:
        "Un champ est refusé : relisez le nom, l’adresse (https, sans espace) et le jour du contrôle, qui ne peut pas être dans le futur.",
      activeExists:
        "Une autre source est déjà active pour ce pays : désactivez-la d’abord, puis activez celle-ci.",
    },
  },
  /** The link of the queues to the "Santé technique" screen (15 §C, "file bloquée"): admins only. */
  servicesLink: {
    label: "État des services",
    hint: "Réservé aux administrateurs.",
  },
  /**
   * The identified creator search (docs/mvp/10 RG16, RG71 to RG73, RG76 to RG78; 17b §3.3, §4.9; jalons/l3g/modele.md
   * §8; L3G-12): the marker, the facets, the table, its states and what a refusal says. No amount, price nor
   * tariff exists in it (D48, D78); no sentence tells a motive or an author of a block (RG71).
   */
  identifiedSearch: {
    title: "Créateurs",
    frame: {
      label: "Vue identifiée",
      mark: "VUE IDENTIFIÉE",
      lead: "— vous voyez les noms, pseudos, liens et chiffres exacts.",
      warning:
        "La marque ne voit rien de tout cela. Vos recherches et consultations sont journalisées.",
    },
    origin: {
      clear: "Vider le pré-remplissage",
      cleared: "Pré-remplissage vidé. La campagne reste liée.",
      none: "Aucune campagne sélectionnée : la proposition sera indisponible. Choisissez une campagne dans « Liée à ».",
      loading: "Lecture du brief de la campagne…",
      unknown:
        "Cette campagne n’existe pas ou n’est pas encore admise à la recherche : la recherche est libre.",
      failed:
        "Le brief de la campagne n’a pas pu être lu : la recherche est libre. Rien n’a été journalisé.",
    },
    /** RUK-05 (E13.1-S12; RUD-04 E13-Q02): the campaign the search is linked to, chosen among the admitted ones. */
    linked: {
      label: "Liée à",
      name: (value: string) => `Recherche liée à : ${value}`,
      none: "aucune campagne",
      panel: "Campagnes admises à la recherche",
      brand: "Marque",
      search: "Chercher",
      loading: "Lecture des campagnes…",
      failed: "Les campagnes n’ont pas pu être lues : réessayez.",
      empty: "Aucune campagne admise ne correspond.",
      more: "Campagnes suivantes",
      close: "Fermer",
      option: (title: string, brand: string) => `${title} · ${brand}`,
      untitled: "Campagne sans titre",
      unnamed: "Marque sans nom",
    },
    facets: {
      title: "Facettes",
      pill: "Filtres",
      activeCount: (count: number) =>
        count === 1 ? "1 filtre actif" : `${count} filtres actifs`,
      close: "Fermer",
      shared:
        "Les mêmes filtres que la marque, aux mêmes tranches, puis les filtres internes.",
      internal: "Filtres internes · jamais côté marque",
      internalBar: "Internes",
      submit: "Voir les résultats",
      reset: "Tout effacer",
      all: "Toutes",
      allMasculine: "Tous",
      topic: "Thématique",
      networks: "Réseaux",
      audienceBands: "Tranche d’audience",
      audienceCountry: "Pays d’audience",
      shareBands: "Part du pays",
      languages: "Langues de publication",
      formats: "Formats",
      badges: "Badges",
      declaredStatus: "Statut déclaré",
      profileState: "État du profil",
      profileStatePill: (values: string | null) =>
        `État du profil : ${values ?? "tous"}`,
      owner: "Responsable",
      ownerPill: (values: string | null) => `Responsable : ${values ?? "tous"}`,
      ownerUnknown: "un agent",
      ownerLoading: "Lecture de l’équipe…",
      ownerFailed: "La liste de l’équipe n’a pas pu être lue.",
      residence: "Pays de résidence",
      refusedSectors: "Secteurs refusés par le créateur",
      refusedSectorsHelp:
        "Pour comprendre pourquoi un profil n’apparaît pas. Jamais exposé à une marque.",
      later: "Plus tard : dernier contact INFLUXX, taux de réponse.",
      /** L4E-06 (10 RG16 G4 to G6): the load, the proposals already made to the campaign, the filter of equity. */
      openIntroductions: "Charge en cours",
      openIntroductionsHelp:
        "Au plus ce nombre de mises en relation ouvertes (en validation, ou approuvées et non révélées), de 0 à 50.",
      proposedToCampaign: "Déjà proposé à cette campagne",
      proposedAny: "Indifférent",
      proposedYes: "Déjà proposés à cette campagne",
      proposedNo: "Pas encore proposés à cette campagne",
      proposedNeedsCampaign:
        "Ouvrez la recherche depuis une campagne pour filtrer sur ses propositions.",
      neverProposed: "Jamais proposé à personne",
      neverProposedHelp:
        "Filtre d’équité : les créateurs auxquels aucune proposition INFLUXX n’a encore été faite.",

      note: "Les facettes s’appliquent ensemble ; chaque recherche est journalisée.",
    },
    badges: {
      account_verified: "Compte vérifié",
      audience_verified: "Audience vérifiée",
    } as Readonly<Record<string, string>>,
    badgeToRefresh: "à renouveler",
    declaredStatuses: {
      individual: "Particulier",
      business: "Professionnel",
    } as Readonly<Record<string, string>>,
    /** J5 (L3G-fix-1): the reference lists in words; a code the table does not know falls back on `humanCode`. */
    topics: {
      beauty: "Beauté",
      fashion: "Mode",
      food: "Cuisine et gastronomie",
      travel: "Voyage",
      sport_fitness: "Sport et fitness",
      wellness: "Bien-être",
      family: "Famille",
      home: "Maison",
      gaming: "Jeux vidéo",
      tech: "Technologie",
      entertainment: "Divertissement",
      music: "Musique",
      culture: "Culture",
      education: "Éducation",
      business_finance: "Business et finance",
      automotive: "Automobile",
      pets: "Animaux",
    } as Readonly<Record<string, string>>,
    formats: {
      instagram_post: "Publication Instagram",
      instagram_carousel: "Carrousel Instagram",
      instagram_reel: "Reel Instagram",
      instagram_story: "Story Instagram",
      instagram_live: "Live Instagram",
      tiktok_video: "Vidéo TikTok",
      tiktok_carousel: "Carrousel TikTok",
      tiktok_live: "Live TikTok",
      youtube_video: "Vidéo YouTube",
      youtube_integration: "Intégration YouTube",
      youtube_short: "Short YouTube",
      youtube_live: "Live YouTube",
      facebook_post: "Publication Facebook",
      facebook_reel: "Reel Facebook",
      facebook_story: "Story Facebook",
      linkedin_post: "Publication LinkedIn",
      x_post: "Publication X",
      threads_post: "Publication Threads",
      snapchat_story: "Story Snapchat",
      snapchat_spotlight: "Spotlight Snapchat",
      twitch_live: "Live Twitch",
      pinterest_pin: "Épingle Pinterest",
      ugc_video: "Vidéo UGC",
      ugc_photo: "Photo UGC",
    } as Readonly<Record<string, string>>,
    sectors: {
      alcohol: "Alcool",
      gambling: "Jeux d’argent",
      cbd: "CBD",
      finance: "Finance",
      health: "Santé",
      crypto: "Cryptomonnaies",
      adult: "Contenu pour adultes",
      beauty_personal_care: "Beauté et soins personnels",
      fashion_accessories: "Mode et accessoires",
      food_beverages: "Alimentation et boissons",
      restaurants_hospitality: "Restauration et hôtellerie",
      travel_tourism: "Voyage et tourisme",
      // the brand's own label (apps/web brand-profile) and the mockup's (proto-bo-decision.html)
      sports_leisure: "Sport et loisirs",
      home_garden: "Maison et jardin",
      consumer_electronics: "Électronique grand public",
      software_telecom: "Logiciels et télécoms",
      video_games: "Jeux vidéo",
      automotive_mobility: "Automobile et mobilité",
      media_entertainment: "Médias et divertissement",
      education_training: "Éducation et formation",
      baby_kids: "Bébé et enfants",
      pet_care: "Animaux",
      retail_ecommerce: "Commerce et e-commerce",
      real_estate: "Immobilier",
      business_services: "Services aux entreprises",
      nonprofit_public: "Associations et secteur public",
    } as Readonly<Record<string, string>>,
    states: {
      published: "Publié",
      draft: "Brouillon",
      pending_review: "En attente",
      rejected: "Refusé",
      suspended: "Suspendu",
    } as Readonly<Record<string, string>>,
    unpublished: "Non publié",
    audienceBands: {
      nano: "Nano (jusqu’à 9 999)",
      micro: "Micro (10 000 à 49 999)",
      mid: "Intermédiaire (50 000 à 499 999)",
      macro: "Macro (500 000 à 999 999)",
      mega: "Méga (1 000 000 et plus)",
    } as Readonly<Record<string, string>>,
    shareBands: {
      ge_80: "80 % et plus",
      "50_80": "de 50 à 80 %",
      lt_50: "moins de 50 %",
    } as Readonly<Record<string, string>>,
    sorts: {
      default: "Pertinence",
      audience: "Audience",
      verified_first: "Vérifiés d’abord",
      new_profiles: "Nouveaux profils",
    } as Readonly<Record<string, string>>,
    sortLabel: "Tri",
    results: {
      label: "Résultats de la recherche",
      pages: "Pagination des résultats",
      count: (total: number) =>
        total === 1
          ? "1 créateur"
          : `${total.toLocaleString("fr-FR")} créateurs`,
      matching: (total: number) =>
        total === 1
          ? "1 créateur correspond à votre recherche"
          : `${total.toLocaleString("fr-FR")} créateurs correspondent à votre recherche`,
      none: "Aucun créateur",
      notScore: "Ce n’est pas un score",
      exactNote:
        "Compte exact : aucun seuil de confidentialité en vue identifiée.",
      scoresNote: "Repères : ils ne changent pas l’ordre.",
      loading: "Recherche en cours…",
      page: (page: number, pages: number) =>
        `Page ${page} sur ${pages} · 20 par page`,
      previous: "Page précédente",
      next: "Page suivante",
      capReached:
        "Le plafond de pages est atteint : affinez la recherche pour voir les autres créateurs.",
      noExport: "Aucun export.",
      noSelection:
        "Aucun export. Pour proposer des créateurs, ouvrez la recherche depuis une campagne puis cochez-les.",
    },
    /** L4E-05 (13 RG52 to RG60; 17b §3.2; archives/jalons/l4e/modele.md §7): the selection, the panel of the proposal and its report. */
    proposal: {
      bar: {
        label: "Sélection",
        selectPage: "Sélectionner toute la page",
        none: "Aucun créateur sélectionné",
        count: (count: number) =>
          count === 1
            ? "1 créateur sélectionné"
            : `${count} créateurs sélectionnés`,
        capReached: (cap: number) =>
          `Plafond de ${cap} créateurs par envoi atteint.`,
        capCut: (cap: number) =>
          `Plafond de ${cap} créateurs par envoi : la page n’a pas été cochée en entier.`,
        launch: (title: string, count: number) =>
          `Proposer à la campagne « ${title} » (${count})`,
        selectOne: "Sélectionnez au moins un créateur",
        untitled: "sans titre",
        reading: "Lecture des conditions de la proposition…",
        readFailed:
          "Les conditions de la proposition n’ont pas pu être lues : rechargez la page pour proposer des créateurs.",
        notPublished: (status: string) =>
          `Campagne ${status} : la publication est requise avant toute proposition.`,
        statuses: {
          draft: "en brouillon",
          pending_review: "en attente de validation",
          published: "publiée",
          paused: "en pause",
          closed: "close",
          rejected: "refusée",
        } as Readonly<Record<string, string>>,
        brandHeld:
          "La marque de cette campagne n’est pas disponible : aucune proposition pour l’instant.",
        dailyCap: (cap: number) =>
          `Vous avez atteint votre plafond de ${cap} propositions aujourd’hui. Il se réinitialise demain.`,
      },
      /** The box in the head of a card, and the sentence of a pair that cannot be ticked. */
      card: {
        select: (alias: string) => `Sélectionner ${alias}`,
        declined: (day: string | null) =>
          `Refusée${day === null ? "" : ` le ${day}`} sur cette campagne. Un administrateur peut autoriser un renouvellement.`,
        renewalAuthorised:
          "Renouvellement autorisé par un administrateur : une nouvelle proposition est possible.",
      },
      panel: {
        title: "Proposer à une campagne",
        close: "Fermer",
        campaign: "Campagne",
        campaignLine: (
          title: string,
          brand: string | null,
          reference: string | null,
        ) =>
          [`« ${title} »`, brand, reference]
            .filter((part): part is string => part !== null && part !== "")
            .join(" — "),
        published: "Publiée",
        selected: (count: number) =>
          count === 1
            ? "1 créateur sélectionné"
            : `${count} créateurs sélectionnés`,
        clearAll: "Tout retirer",
        remove: (alias: string) => `Retirer ${alias} de la sélection`,
        ceilings: (perBatch: number, count: number, remaining: number) =>
          `Plafond : ${perBatch} par envoi · ${count} sélectionné${count > 1 ? "s" : ""} · ${remaining} proposition${remaining > 1 ? "s" : ""} restante${remaining > 1 ? "s" : ""} aujourd’hui`,
        reasonLabel: "Motif commun",
        reasonRequired: "(obligatoire)",
        reasonCount: (min: number, count: number) =>
          `Minimum ${min} caractères · ${count} caractère${count > 1 ? "s" : ""} saisi${count > 1 ? "s" : ""}`,
        reasonTooLong: (max: number, count: number) =>
          `Maximum ${max} caractères · ${count} caractères saisis`,
        reasonMissing: (min: number, missing: number) =>
          `Minimum ${min} caractères : il en manque ${missing}.`,
        seeOthers: (count: number) =>
          count === 1 ? "Voir l’autre" : `Voir les ${count} autres`,
        reasonHint:
          "Ce motif est lu tel quel par la marque et par chaque créateur : n’y écrivez ni nom réel, ni pseudo de réseau, ni coordonnée, ni montant.",
        personalise: "Personnaliser le motif pour un créateur",
        personalFor: (alias: string) => `Motif pour ${alias}`,
        personalWarning: (alias: string) =>
          `Ce motif est lu tel quel par la marque et par ${alias} : ni nom réel, ni pseudo de réseau, ni coordonnée, ni montant.`,
        personalHelp:
          "Remplace le motif commun pour ce créateur seulement ; vide, il garde le motif commun. Même longueur : 10 à 1 000 caractères.",
        personalInvalid: (min: number, max: number) =>
          `Entre ${min} et ${max} caractères, ou laissez vide.`,
        willTitle: "Ce qui va se passer",
        willCreate: (count: number) =>
          count === 1
            ? "1 mise en relation distincte sera créée."
            : `${count} mises en relation distinctes seront créées, une par créateur.`,
        willInvite:
          "Chaque partie recevra une invitation ; aucune identité ne sera révélée.",
        willCreateAtMost: (count: number) =>
          count === 1
            ? "Au plus 1 mise en relation sera créée."
            : `Au plus ${count} mises en relation distinctes seront créées, une par créateur.`,
        /** The day's cap is lower than the selection (EC-L4E-U-1): the last of the list are the ones left out (RG53). */
        dayCapWarning: (remaining: number, skipped: number) =>
          `${remaining === 1 ? "Seule 1 proposition peut" : `Seules ${remaining} propositions peuvent`} encore partir aujourd’hui : au moins ${skipped} créateur${skipped > 1 ? "s seront écartés" : " sera écarté"}, le plafond écarte les derniers de la liste.`,
        noneSelected:
          "Aucun créateur sélectionné : refermez le panneau et cochez-en au moins un.",
        willOwner: "Vous en serez le commercial responsable.",
        willCloseRequest:
          "La demande de sélection de la marque sera close dès l’envoi : elle est traitée par cette proposition.",
        reversible:
          "Réversible : vous pouvez retirer une proposition tant qu’elle n’est pas révélée.",
        cancel: "Annuler",
        send: (count: number) =>
          count === 0
            ? "Envoyer"
            : count === 1
              ? "Envoyer la proposition"
              : `Envoyer les ${count} propositions`,
        sending: "Envoi…",
        retry: "Réessayer",
        failed: {
          lead: "Aucune proposition n’est partie.",
          unavailable: "Le service est indisponible : votre saisie est gardée.",
          rateLimited: "Trop de demandes : patientez un instant.",
          batchCap: (cap: number) =>
            `Une proposition ne peut pas dépasser ${cap} créateurs : retirez-en pour continuer.`,
          validation:
            "Le motif ou la sélection a été refusé : vérifiez-les, votre saisie est gardée.",
          campaign:
            "La campagne n’est pas ouverte aux propositions pour l’instant.",
          notFound: "La campagne ou un créateur est introuvable.",
          generic: "L’envoi a échoué : votre saisie est gardée.",
        },
      },
      report: {
        title: (sent: number, skipped: number) => {
          const sentWords =
            sent === 0
              ? "Aucune proposition envoyée"
              : sent === 1
                ? "1 proposition envoyée"
                : `${sent} propositions envoyées`;
          if (skipped === 0) {
            return sentWords;
          }
          return `${sentWords}, ${skipped} écartée${skipped > 1 ? "s" : ""}`;
        },
        sent: (count: number) => `Envoyées (${count})`,
        skipped: (count: number) => `Non envoyées (${count})`,
        cause: (words: string, replayable: boolean) =>
          ` : ${words} ${replayable ? "Rejouable." : "Non rejouable."}`,
        kept: (sent: number) =>
          sent === 0
            ? "Rien n’est parti."
            : sent === 1
              ? "Ce qui a réussi reste. L’envoi n’est pas annulé."
              : `Ce qui a réussi reste. Les ${sent} envois ne sont pas annulés.`,
        back: "Retour à la recherche",
        /** « Retour » keeps the replayable creators ticked (EC-L4E-U-2): said once, when the panel closes. */
        stayTicked: (count: number) =>
          count === 1
            ? "1 créateur écarté reste coché"
            : `${count} créateurs écartés restent cochés`,
        see: (count: number) =>
          count === 1
            ? "Voir la mise en relation"
            : `Voir les ${count} mises en relation`,
        reference: (reference: string, alias: string | null) =>
          alias === null ? reference : `${reference} · ${alias}`,
        opens: (reference: string) => `Ouvrir la fiche ${reference}`,
        noAlias: "Un créateur",
        requestClosing: "Clôture de la demande de sélection…",
        requestClosed: "La demande de sélection de la marque est close.",
        requestFailed:
          "La demande de sélection n’a pas pu être close : les propositions sont parties. Réessayez la clôture, ou rouvrez la demande dans la file.",
        requestRetry: "Réessayer la clôture",
      },
    },
    row: {
      unnamed: "Nom non renseigné",
      loggedRead: "(lecture enregistrée)",
      opensOutside: (network: string) => `(ouvre ${network} hors INFLUXX)`,
      unpublishedLead: "Non publié · ",
      ownerLine: (owner: string) => `· ${owner}`,
      networkLead: (network: string) => `${network} `,
      noHandle: "Pseudo non renseigné",
      noOwner: "sans responsable",
      blockedPhrase: "Vous ne pouvez pas proposer ce créateur à cette marque.",
      followers: (count: string) => `${count} abonnés`,
      followersWord: "abonnés",
      noAudience: "Audience non renseignée",
      networkBadge: (network: string, badge: string) => `${network} : ${badge}`,
      brandSees: "Ce que voit la marque",
      brandUnpublished: "profil non publié : la marque ne le voit pas",
      brandSuspended: "profil suspendu : la marque ne le voit pas",
      whyNone: "aucune raison à afficher pour cette recherche",
      reasonsJoin: " ; ",
      exactValues: "Valeurs exactes",
      seeAll: "Tout voir",
      networks: "Réseaux",
      cover: {
        show: "Voir le visuel",
        name: (name: string) =>
          `Voir le visuel de ${name}, lecture enregistrée`,
        loading: "Lecture du visuel…",
        failed: "Visuel indisponible.",
        retry: "Réessayer",
        retryName: (name: string) => `Réessayer le visuel de ${name}`,
        alt: (name: string) => `Visuel du portfolio de ${name}`,
      },
      residence: (place: string) => `Résidence : ${place}`,
      city: (city: string) => `Ville : ${city}`,
      declared: (status: string) => `Statut déclaré : ${status}`,
      refusedSectors: (sectors: string) => `Secteurs refusés : ${sectors}`,
      vigilance: (words: string) => `À noter : ${words}`,
      networkLine: (
        network: string,
        primary: boolean,
        parts: readonly string[],
      ) => `${network}${primary ? " (principal)" : ""} — ${parts.join(" · ")}`,
      noFigures: "aucun chiffre",
      posts: (count: string) => `${count} publications sur 30 jours`,
      comments: (count: string) => `${count} commentaires en moyenne`,
      engagement: (rate: string) => `engagement ${rate}`,
      measured: (day: string) => `mesuré le ${day}`,
      sources: {
        declared: "chiffres déclarés",
        agent_observed: "chiffres constatés par un agent",
      } as Readonly<Record<string, string>>,
      mainAudience: (country: string, share: string | null) =>
        share === null
          ? `Audience principale : ${country}`
          : `Audience principale : ${country}, ${share}`,
      /**
       * SAI-08 (sai/ecrans.md §4; D34, D120): the Trust and the Performance of a network, exact and sourced, as
       * repères; a score without a value is written, never 0. « API officielle » is the word of `official_api`
       * in this back office (EC-SAE-5).
       */
      scores: {
        trust: (value: number) => `Confiance ${value}/100`,
        trustNone: "Confiance : non vérifiée",
        performance: (value: number) => `Performance ${value}/100`,
        performanceNone: "Performance : non calculée",
        provenance: {
          official_api: "API officielle",
          agent_observed: "Constaté",
          declared: "Déclaré",
        } as Readonly<Record<string, string>>,
        join: " · ",
        /** The score with what qualifies it, in « Tout voir »: « Confiance 72/100 (Fiabilité élevée, du … au …) ». */
        detail: (score: string, qualifiers: readonly string[]) =>
          qualifiers.length === 0
            ? score
            : `${score} (${qualifiers.join(", ")})`,
      },
    },
    reasons: {
      topic_match: (topic: string) => `thématique ${topic}`,
      network_match: (network: string, band: string) =>
        `réseau ${network}, ${band}`,
      audience_country_match: (country: string, share: string) =>
        `audience en ${country} (${share})`,
      language_match: (language: string) => `langue ${language}`,
      format_match: (format: string) => `format ${format}`,
      campaign_format: (network: string, format: string) =>
        `format de la campagne : ${format} sur ${network}`,
      campaign_audience_country: (country: string, share: string) =>
        `audience visée par la campagne : ${country} (${share})`,
      audience_verified: (network: string) =>
        `audience vérifiée sur ${network}`,
      account_verified: (network: string) => `compte vérifié sur ${network}`,
      figures_fresh: (network: string) => `chiffres récents sur ${network}`,
      available: (availability: string) => `disponibilité : ${availability}`,
      primary_topic: (topic: string) => `thématique principale ${topic}`,
      main_audience: (country: string, share: string) =>
        `audience principale en ${country} (${share})`,
    },
    vigilance: {
      stale_figures: "chiffres anciens",
      recent_profile: "profil récent",
      audience_badge_to_renew: "badge d’audience à renouveler",
      declared_full: "chiffres déclarés, non vérifiés",
    } as Readonly<Record<string, string>>,
    criteria: {
      label: "Critères de recherche",
      remove: (label: string) => `Retirer le critère : ${label}`,
      removeShort: "Retirer",
      share: (band: string) => `Part du pays : ${band}`,
      topic: (value: string) => `Thématique : ${value}`,
      networks: (value: string) => `Réseaux : ${value}`,
      audienceBands: (value: string) => `Tranche d’audience : ${value}`,
      audienceCountry: (value: string) => `Pays d’audience : ${value}`,
      languages: (value: string) => `Langue : ${value}`,
      formats: (value: string) => `Formats : ${value}`,
      badges: (value: string) => `Badges : ${value}`,
      declaredStatus: (value: string) => `Statut déclaré : ${value}`,
      profileState: (value: string) => `État du profil : ${value}`,
      residence: (value: string) => `Pays de résidence : ${value}`,
      refusedSectors: (value: string) => `Secteurs refusés : ${value}`,
      openIntroductions: (count: number) =>
        `Charge en cours : ${count} mise${count > 1 ? "s" : ""} en relation ouverte${count > 1 ? "s" : ""} au plus`,
      proposedToCampaign: (proposed: boolean) =>
        proposed
          ? "Déjà proposé à cette campagne"
          : "Pas encore proposé à cette campagne",
      neverProposed: "Jamais proposé à personne",
    },
    empty: {
      title: "Aucun créateur ne correspond.",
      lead: "Les trois critères les plus restrictifs :",
      none: "Aucune facette n’est appliquée : aucun créateur n’est encore cherchable.",
      removeApplied:
        "Retirez une des facettes appliquées ci-dessus pour élargir la recherche.",
    },
    failures: {
      unavailable: "La recherche est indisponible.",
      keptNote: "Les facettes restent saisies.",
      generic: "Réessayez dans quelques minutes ; rien n’a été modifié.",
      pageCap:
        "Le plafond de pages est atteint : retirez une facette ou ajoutez-en une.",
      filters:
        "Une facette est fermée ou une liste dépasse ses bornes : relisez les facettes.",
      campaign: "La campagne n’existe pas ou n’est pas admise à la recherche.",
      rateLimited: (seconds: number | null) =>
        seconds === null
          ? "Trop de recherches à la suite : patientez un instant."
          : `Trop de recherches à la suite : patientez ${seconds} s.`,
      setting:
        "Un réglage de la recherche manque : prévenez un administrateur.",
      retry: "Relancer la recherche",
    },
    keys: {
      move: "Carte suivante, précédente",
      open: "Ouvrir la fiche",
      toggle: "Cocher ou décocher",
    },
    compatible: {
      title: "Créateurs compatibles",
      lead: "Ouvre la recherche en vue identifiée, pré-remplie depuis le brief de cette campagne ; le pré-remplissage et vos corrections sont journalisés.",
    },
  },
  /**
   * L3G-13 (10 RG61, RG84; 15 RG26 to RG28, RG36, C1 to C3, AL23; 17b §2, I13; l3g/modele.md §5, §8; l3g-fiche
   * invariants 8, 11, 12, 13): queue 9, the requests of a brand for a selection by the team. The list shows the
   * brand, the campaign of origin, the language, the deadline and the lock: neither the message nor the criteria
   * (the opening, logged, serves them). No amount, no tariff, no creator: the request is read, then closed with a
   * reason of the closed list; « Proposer » comes with the introductions (Lot 4).
   */
  teamSelectionQueue: {
    lead: "Une marque a demandé que l’équipe lui sélectionne des créateurs : prenez la demande en charge, lisez ses critères et son message, puis proposez des créateurs à sa campagne, ou clôturez-la avec un motif. La liste ne montre ni le message ni les critères : l’écran de la demande les montre à la personne qui l’a prise en charge. Proposer des créateurs à la campagne de la demande la clôt à l’envoi.",
    tableLabel: "Demandes de sélection par l’équipe INFLUXX",
    columns: {
      due: "Échéance",
      brand: "Marque",
      campaign: "Campagne d’origine",
      language: "Langue",
      owner: "Responsable",
      holder: "Verrou",
    },
    unknownBrand: "Marque sans nom",
    noCampaign: "Aucune campagne",
    untitledCampaign: "Campagne sans titre",
    openEntryOf: (brand: string) =>
      `Ouvrir la demande de sélection de ${brand}`,
  },
  /**
   * Queue 8, « mises en relation » (11 RG88; 13 RG27 to RG37, RG107; 17b §1.6, §2.2, §2.3; l4c/modele.md §1, §4;
   * L4C-04). French alone (D36). The list shows the labels S-7 only, never a registered name, a pseudonym nor an
   * amount (D48, D78); the measures are served by apps/api, written here without any rate.
   */
  /**
   * The views of a phone (D58, L4K-B, 17b §1.7): French alone (D36). Queue 8 in a window too small: the list, the entry,
   * the three gestures. No name of a party is written there, the full identities are for the workstation.
   */
  phone: {
    navLabel: "Vues du téléphone",
    views: {
      introductionQueue: "Mises en relation",
      conversations: "Conversations",
    },
    thread: {
      // under the context of a thread: what a phone does not offer (17b §3.4.e, vues-telephone §3)
      absent:
        "Pause, clôture, réouverture, archivage et ajout d’un agent : au poste de travail.",
      workstationTitle: "Cette conversation se lit sur un poste de travail",
      workstationBody:
        "Vous n’en êtes pas participant : sa lecture demande un motif et se fait au poste de travail. Rien n’en a été lu.",
      documentTitleOnly: "Ouverture et transmission : au poste de travail.",
    },
    queue: {
      lead: "Ouvrir une entrée la prend en charge.",
      listLabel: "Mises en relation à valider",
      loading: "Chargement de la file…",
      empty: "Aucune mise en relation à valider.",
      error: "La file ne se charge pas.",
      more: "Voir plus",
      loadingMore: "Chargement…",
      overdue: (text: string) => `Hors délai : ${text}`,
      holder: (holder: string) => `Pris par ${holder}`,
      free: "Libre",
    },
    entry: {
      back: "Mises en relation",
      decision: "Décision de la mise en relation",
      validate: "Valider",
      validateReveal: "Valider et révéler",
      reject: "Refuser avec motif",
    },
    validate: {
      title: "Valider cette mise en relation",
      lead: "Les deux parties recevront une invitation. Rien n’est montré tant que les deux n’ont pas accepté.",
      back: "Revenir",
      confirm: "Je valide",
      busy: "Validation…",
    },
    reject: {
      title: "Refuser cette mise en relation",
      back: "Revenir",
    },
    reveal: {
      title: "Confirmer une révélation d’identité",
      noNames: "Les identités complètes ne s’affichent pas sur téléphone.",
      brand: "Marque",
      creator: "Créateur",
      campaign: "Campagne",
      effects: "Effets",
      back: "Revenir",
      confirm: "Je confirme la révélation",
      busy: "Révélation…",
    },
    parties: {
      brandBlock:
        "Aucune identité sur téléphone : raison sociale, interlocuteur et coordonnées se lisent au poste de travail.",
      creatorBlock:
        "Aucune identité sur téléphone : nom réel, pseudos, liens et chiffres exacts se lisent au poste de travail.",
    },
  },
  introductionQueue: {
    lead: "Demandes de contact des marques et candidatures des créateurs, dans une seule file. Ouvrez une entrée pour la prendre en charge, puis validez-la, refusez-la ou réattribuez-la.",
    tableLabel: "Mises en relation à valider",
    columns: {
      brand: "Marque",
      due: "Échéance",
      origin: "Origine",
      creator: "Créateur",
      campaign: "Campagne",
      holder: "Verrou",
    },
    origin: "Origine",
    origins: {
      brand_contact_request: "Demande de contact",
      creator_application: "Candidature",
      influx_proposal: "Proposition INFLUXX",
    },
    unknownBrand: "Marque sans nom",
    noAlias: "Créateur sans alias",
    noCampaign: "Sans campagne",
    untitledCampaign: "Campagne sans titre",
    noDeadline: "sans échéance",
    reference: (reference: string) => `Réf. ${reference}`,
    openEntryOf: (brand: string, reference: string) =>
      `Ouvrir la mise en relation ${reference} de ${brand}`,
    sortWords: "triées par échéance, hors délai en tête",
    alertsLabel: "Alertes de la file",
    alerts: {
      neverClaimed: (count: number, since: string | null) =>
        `${count} mise${count > 1 ? "s" : ""} en relation jamais prise${count > 1 ? "s" : ""} en charge dans le délai cible${since === null ? "" : ` (depuis ${since})`}.`,
      escalated: (count: number, since: string | null) =>
        `${count} mise${count > 1 ? "s" : ""} en relation hors délai depuis le seuil d’escalade${since === null ? "" : ` (depuis ${since})`}.`,
      orphanedMine: (count: number, minutes: number | null) =>
        `${count} de vos prises en charge ${count > 1 ? "sont échues" : "est échue"}${minutes === null ? "" : ` depuis plus de ${minutes} min`} : décidez ou rendez la main.`,
      orphaned: (count: number, minutes: number | null) =>
        `${count} prise${count > 1 ? "s" : ""} en charge d’équipe échue${count > 1 ? "s" : ""}${minutes === null ? "" : ` depuis plus de ${minutes} min`}, sans décision ni main rendue.`,
    },
  },
  /** The dashboard of queue 8 (13 RG107): figures served by apps/api, written to the right of their name. */
  introductionMeasures: {
    title: "Mesures de la file",
    error: "Les mesures de la file n’ont pas pu être chargées.",
    loading: "Chargement des mesures de la file…",
    asOf: (day: string, zone: string) => `Arrêtées à ${day} (${zone})`,
    selfTitle: "Mes décisions",
    teamTitle: "Pour toute l’équipe, sur 30 jours",
    none: "—",
    columns: { measure: "Mesure", value: "Valeur" },
    count: (value: number) => String(value),
    ratio: (part: number, whole: number) => `${part} sur ${whole}`,
    self: {
      decidedThisWeek: "Décidées cette semaine",
      proposals: "Propositions INFLUXX acceptées, cette semaine",
      decided30d: "Décidées sur 30 jours",
      medianDecision30d: "Délai médian de mes décisions",
    },
    team: {
      claimed30d: "Prises en charge",
      medianClaim: "Prise en charge, délai médian",
      p90Claim: "Prise en charge, 9 cas sur 10 en moins de",
      decided30d: "Décisions",
      medianDecision: "Décision, délai médian",
      p90Decision: "Décision, 9 cas sur 10 en moins de",
      breached: "Décisions hors délai",
      openEscalations: "Escalades ouvertes",
      approvedUnaccepted3d: "Validées sans acceptation depuis plus de 3 jours",
      proposals: "Propositions INFLUXX acceptées",
      campaignsAtCap: "Campagnes au plafond de candidatures",
    },
    perAgentTitle: "Décidées par commercial et par semaine",
    perAgentColumns: {
      agent: "Commercial",
      week: "Semaine",
      decided: "Décidées",
    },
    unnamedAgent: "Commercial sans nom",
    refusalsTitle: "Refus par motif, ce mois-ci",
    refusalsColumns: { reason: "Motif", count: "Refus" },
    otherTitle: "Part de « Autre » dans les refus, ce mois-ci",
    otherColumns: { origin: "Origine", share: "« Autre »" },
    noRows: "Aucune donnée pour cette période.",
    reasons: {
      off_brief: "Hors brief",
      motive_insufficient: "Motif insuffisant",
      contact_details_in_text: "Coordonnées dans le texte",
      campaign_closed: "Campagne fermée",
      creator_unavailable: "Créateur indisponible",
      duplicate: "Doublon",
      account_unavailable: "Compte indisponible",
      suspected_circumvention: "Soupçon de contournement",
      not_retained: "Non retenue",
      application_off_brief: "Hors brief de la campagne",
      application_contact_details: "Coordonnées dans la candidature",
      application_motive_insufficient: "Motivation insuffisante",
      application_formats_mismatch: "Formats inadaptés",
      application_profile_outdated: "Profil à mettre à jour",
      application_audience_mismatch: "Audience inadaptée",
      application_already_in_progress: "Démarche déjà en cours",
      application_unlawful_content: "Contenu non conforme",
      application_other: "Autre (candidature)",
      application_not_retained: "Non retenue (candidature)",
      other: "Autre",
    } as Readonly<Record<string, string>>,
  },
  /**
   * L4C-05 (13 RG27 to RG37; 11 RG32, RG33; 17b §2.5, §3.1; l4c/modele.md §2, §3): the decision screen of an
   * introduction of queue 8, five blocks in the order of RG32. French alone (D36). The members' texts are shown
   * as written (invariant 10); no amount, tariff, range nor budget band anywhere (D48, D78). The actions of the
   * column are L4C-06's.
   */
  introductionReview: {
    heading: "Mise en relation",
    loading: "Ouverture de la mise en relation…",
    notProvided: "Non renseigné",
    sections: {
      situation: "La mise en relation",
      brand: "La marque",
      creator: "Le créateur",
      written: "Ce qui a été écrit",
      alerts: "Alertes et décision",
    },
    noDossier:
      "Cette mise en relation est déjà décidée : le dossier des deux parties n’est plus servi.",
    facts: {
      what: (origin: string, createdAt: string) =>
        `${origin} · créée le ${createdAt}`,
      byMe: (time: string) =>
        `· Vous avez pris cette entrée en charge à ${time}.`,
      byOther: (name: string, time: string) =>
        `· Déjà prise en charge par ${name} depuis ${time}.`,
      byOtherUnknown: "· Déjà prise en charge par un collègue.",
      noDeadline: "· Sans échéance : proposition INFLUXX",
    },
    situation: {
      reference: "Référence",
      origin: "Origine",
      createdAt: "Créée le",
      deadline: "Échéance",
      overdue: "hors délai",
      noDeadline: "Sans échéance (proposition INFLUXX)",
      campaign: "Campagne",
      noCampaign: "Sans campagne",
      untitledCampaign: "Campagne sans titre",
      campaignLine: (title: string, reference: string | null, state: string) =>
        `${title}${reference === null ? "" : ` · ${reference}`} — ${state}`,
      holder: "Verrou",
      holderFree: "Libre",
      holderMe: (time: string) => `Vous, depuis ${time}`,
      holderOther: (name: string, time: string) => `${name}, depuis ${time}`,
      holderUnknown: "Un collègue",
      owner: "Comptes suivis par",
      status: "État",
      statuses: {
        pending_review: "À examiner",
        in_review: "En cours d’examen",
        approved: "Validée",
        rejected: "Refusée",
        withdrawn: "Retirée",
        expired: "Expirée",
      } as Readonly<Record<string, string>>,
      campaignStates: {
        draft: "brouillon",
        pending_review: "en validation",
        published: "publiée",
        paused: "en pause",
        closed: "close",
        rejected: "refusée",
      } as Readonly<Record<string, string>>,
    },
    accordion: {
      open: "Déplier",
      close: "Replier",
    },
    brand: {
      name: "Marque",
      unknownName: "Marque sans nom",
      sector: "Secteur principal",
      contact: "Interlocuteur",
      contactLine: (name: string | null, role: string | null) =>
        [name, role].filter((part) => part !== null && part !== "").join(", "),
      account: "Compte",
      active: "Actif",
      suspended: "Suspendu",
      verified: "Marque vérifiée",
      terms: "CGU acceptées",
      noTerms: "Aucune version des CGU enregistrée",
      profile: "Profil",
      profileLine: (status: string, percent: number | null) =>
        percent === null ? status : `${status}, complet à ${percent} %`,
    },
    creator: {
      identifiedLabel: "Vue identifiée du créateur",
      hat: "Vue identifiée",
      lead: "Nom réel et chiffres exacts : l’ouverture de cette entrée est journalisée.",
      realName: "Nom réel",
      handlePrefix: (handle: string) => `${handle} · `,
      alias: "Alias public",
      noName: "Nom non renseigné",
      noAlias: "Sans alias",
      topics: "Thématiques",
      noTopic: "Aucune thématique",
      availability: "Disponibilité",
      availabilityLine: (band: string, declaredAt: string | null) =>
        declaredAt === null ? band : `${band} — déclaré le ${declaredAt}`,
      notDeclared: "Non déclarée",
      badges: "Badges",
      noBadge: "Aucun badge",
      badgeLine: (name: string, since: string, refresh: boolean) =>
        `${name} — ${since}${refresh ? " (à réexaminer)" : ""}`,
      networks: "Réseaux et chiffres exacts",
      noNetwork: "Aucun réseau renseigné.",
      primary: "Réseau principal",
      followers: "abonnés",
      posts: "publications sur 30 jours",
      comments: "commentaires en moyenne",
      engagement: "engagement",
      measured: (date: string) => `mesuré le ${date}`,
      account: "Compte",
      active: "Actif",
      suspended: "Suspendu",
    },
    history: {
      title: "Historique",
      open: "Mises en relation ouvertes",
      revealed: "Identités révélées",
      rejected: "Demandes refusées",
      withdrawn: "Retirées",
      expired: "Expirées",
      invited: "Invitations reçues",
      accepted: "Invitations acceptées",
      declined: "Invitations déclinées",
      since: "Depuis l’ouverture du compte, en nombres.",
      rejectedBy: "Refus par motif",
      declinedBy: "Déclinées par motif",
      none: "Aucun",
    },
    written: {
      advertiser: (date: string) => `Motif de la marque — ${date}`,
      creator: (date: string) => `Candidature du créateur — ${date}`,
      attempt: (no: number) => `tentative ${no}`,
      terms: (label: string) => `CGU ${label} acceptée`,
      pitch: "Motif",
      concept: "Proposition de concept",
      formats: "Formats proposés",
      noFormat: "Aucun format",
      gift: "Accepte un envoi de produit",
      period: "Disponible sur la période",
      yes: "Oui",
      no: "Non",
      sides: { advertiser: "marque", creator: "créateur" } as Readonly<
        Record<string, string>
      >,
      none: "Aucun texte n’a été déposé.",
      help: "Textes tels qu’écrits par les membres : jamais abrégés, aucun lien ni aucune mise en forme n’est interprété.",
    },
    alerts: {
      none: "Aucune alerte sur cette mise en relation.",
      intro: "Les alertes informent : aucune ne bloque la décision.",
      bothSought:
        "Les deux parties se sont cherchées — la marque a demandé ce créateur et le créateur a candidaté à cette campagne. Valider révélera immédiatement les deux identités.",
      contact: (signals: string, location: string) =>
        `Coordonnée détectée — type : ${signals} · position : ${location}.`,
      location: (where: string, places: string) =>
        `${where}, caractères ${places}`,
      fields: {
        pitch: "motif",
        concept: "concept",
      } as Readonly<Record<string, string>>,
      signals: {
        email: "adresse e-mail",
        url: "lien",
        domain: "nom de domaine",
        phone: "numéro de téléphone",
        handle: "pseudo",
        messenger: "messagerie",
      } as Readonly<Record<string, string>>,
      suspended: (side: "advertiser" | "creator") =>
        side === "advertiser"
          ? "Compte suspendu : le compte de la marque n’est plus actif."
          : "Compte suspendu : le compte du créateur n’est plus actif.",
      stale: (network: string, date: string | null, days: number | null) =>
        `Chiffres périmés — ${network}${date === null ? "" : ` : mesure du ${date}`}${days === null ? "" : `, ${days} jours`}.`,
      campaign: (state: string) =>
        `Campagne ${state} : la décision reste possible.`,
    },
    decision: {
      validateNotReveal:
        "Valider n’est pas révéler : les deux parties recevront une invitation. Rien ne sera montré tant que les deux n’ont pas accepté.",
      closed: (status: string) =>
        `Cette mise en relation est déjà décidée (${status}) : rien ne se décide plus ici.`,
      shortcuts: {
        keys: "‹v› valide · ‹r› refuse · ‹l› rend la main · ‹?› raccourcis",
        approve: "Valider (ouvre la confirmation si la validation révèle)",
        reject: "Refuser avec motif (ouvre la liste des motifs)",
      },
      // L4C-06 (13 RG41 to RG47, RG83; 11 RG92; 17b §3.1): the column, the reveal, the refusal, the reassignment
      approve: "Valider",
      approveReveal: "Valider et révéler",
      reject: "Refuser avec motif",
      bothSought:
        "Les deux parties se sont cherchées — la marque a demandé ce créateur et le créateur a candidaté à cette campagne. Valider révélera immédiatement les deux identités.",
      comment: "Commentaire interne (facultatif, invisible des membres)",
      commentHelp:
        "Il accompagne un refus et n’est jamais montré aux membres ; une validation ne l’enregistre pas.",
      busy: "Enregistrement…",
      reveal: {
        title: "Confirmer une révélation d’identité",
        irreversible:
          "Cette action est irréversible : les deux parties verront l’identité l’une de l’autre.",
        brand: "Marque",
        brandLine: (name: string, contact: string | null) =>
          `${name} — ${contact === null ? "son interlocuteur" : `l’interlocuteur ${contact}`} sera présenté au créateur, sans e-mail ni téléphone.`,
        creator: "Créateur",
        creatorLine: (name: string, alias: string) =>
          `${name} / ${alias} — ses pseudos, identifiants, liens et chiffres exacts seront communiqués à la marque.`,
        campaign: "Campagne",
        campaignLine: (title: string, reference: string | null) =>
          `« ${title} »${reference === null ? "" : ` (${reference})`}`,
        noCampaign: "Sans campagne",
        effects: "Effets",
        effectLines: [
          "Une conversation à trois s’ouvre avec vous comme intermédiaire nommé.",
          "Une affaire est créée à l’état « ouverte ».",
          "Deux e-mails de confirmation partent, un par partie.",
        ],
        undo: "Annuler ?",
        undoLine: "Non. Une révélation ne s’annule jamais.",
        back: "Revenir",
        confirm: "Je confirme la révélation",
        busy: "Révélation…",
      },
      rejectTitle: "Refuser avec motif",
      rejectLead:
        "Le message du motif part au seul initiateur ; votre commentaire interne ne part jamais.",
      reasonLegend: "Motif du refus",
      reasonConfirm: "Refuser",
      messageTo: {
        brand: "Message envoyé à la marque :",
        creator: "Message envoyé au créateur :",
        none: "Message enregistré avec le refus :",
      },
      correctable: {
        brand: "Corrigible : oui — la marque pourra corriger et redemander.",
        creator:
          "Corrigible : oui — le créateur pourra corriger et candidater de nouveau.",
        none: "Corrigible : oui.",
        no: "Corrigible : non.",
      },
      noReason: "Aucun motif de refus n’est ouvert pour cette origine.",
      reasonsUnavailable:
        "Les motifs de refus n’ont pas pu être chargés. Rouvrez l’entrée pour réessayer.",
      reasonRequired: "Choisissez un motif.",
      ownComment: "Commentaire interne",
      ownCommentHelp:
        "Obligatoire pour ce motif, 1 000 caractères au plus. Il n’est jamais montré aux membres.",
      commentCount: (count: number) => `${count} / 1 000 caractères`,
      commentRequired: "Ce motif demande un commentaire interne.",
      commentTooLong: "Le commentaire dépasse 1 000 caractères.",
      refusals: {
        partyUnavailable:
          "Une des deux parties n’est plus disponible : la mise en relation ne peut plus être validée. Vous pouvez la refuser.",
        reasonInvalid:
          "Ce motif n’est pas accepté pour cette mise en relation : choisissez-en un autre.",
      },
      done: {
        approved:
          "Mise en relation validée : les deux parties reçoivent une invitation. Rien n’est révélé tant que les deux n’ont pas accepté.",
        revealed:
          "Mise en relation validée et révélée : les identités sont communiquées et la conversation à trois est ouverte.",
        rejected: (reason: string) =>
          `Mise en relation refusée — motif : ${reason}. Seul l’initiateur reçoit le message du motif.`,
      },
      reassign: {
        open: "Réattribuer",
        title: "Réattribuer la mise en relation",
        lead: "Elle passe à un autre agent ; après une révélation, l’affaire et la conversation le suivent.",
        agent: "Agent",
        agentHelp:
          "Ni le responsable actuel, ni une partie, ni le responsable d’un des comptes.",
        agentPlaceholder: "Choisir un agent",
        unnamed: "Agent sans prénom",
        noCandidate: "Aucun agent ne peut reprendre cette mise en relation.",
        legend: "Motif de la réattribution",
        reasons: {
          absence: "Absence",
          workload: "Charge de travail",
          conflict_of_interest: "Conflit d’intérêts",
          expertise: "Expertise d’un collègue",
          portfolio_transfer: "Changement de portefeuille",
          departure: "Départ de l’entreprise",
          other: "Autre",
        } as Readonly<Record<string, string>>,
        comment: "Commentaire interne",
        commentHelp:
          "Obligatoire pour « Autre », 1 000 caractères au plus. Il n’est jamais montré aux membres.",
        confirm: "Réattribuer",
        busy: "Réattribution…",
        agentRequired: "Choisissez un agent.",
        reasonRequired: "Choisissez un motif.",
        commentRequired: "Le motif « Autre » demande un commentaire.",
        done: (name: string) => `Mise en relation réattribuée à ${name}.`,
        refusals: {
          unchanged: "Cet agent en est déjà responsable.",
          conflict:
            "Cet agent ne peut pas la reprendre : il est partie ou responsable d’un des comptes.",
          unavailable: "Cet agent n’est plus disponible.",
          closed: "Cette mise en relation ne peut plus être réattribuée.",
        },
      },
    },
  },
  /**
   * L4I-06 (12 RG65 to RG75; 15 file 11; 17 §4.8; 17b §2.8; l4i/modele.md §5, §8): the documents of a thread as an agent
   * reads them, the deposit of an agent, and queue 11. The original name of a file is the agent's alone (RG69): it is
   * written on the card of the agent and nowhere else. No account, e-mail or phone (D46); no amount (D48, D78). French
   * alone (D36).
   */
  agentDocuments: {
    labels: {
      brief: "Brief",
      moodboard: "Moodboard",
      exemple_de_contenu: "Exemple de contenu",
      charte_de_marque: "Charte de marque",
      planning: "Planning",
      autre: "Autre",
    } as Readonly<Record<string, string>>,
    reasons: {
      illisible: "Illisible",
      hors_sujet: "Hors sujet",
      coordonnees_dans_le_document: "Coordonnées dans le document",
      format_non_conforme: "Format non conforme",
      contenu_contractuel: "Contenu contractuel",
      autre: "Autre",
    } as Readonly<Record<string, string>>,
    roles: {
      advertiser: "la marque",
      creator: "le créateur",
      agent: "INFLUXX",
    } as Readonly<Record<string, string>>,
    titleWithComment: (label: string, comment: string) =>
      `${label} : ${comment}`,
    card: {
      toCheck: "À contrôler",
      available: "Disponible",
      rejected: "Refusé",
      by: (who: string, day: string) => `Déposé par ${who}, ${day}`,
      fileName: (name: string) => `Fichier d’origine : ${name}`,
      fileNameUnknown: "Fichier d’origine : nom inconnu",
      pendingLine: (party: string) =>
        `Pas encore lisible par ${party} : à vous de le contrôler.`,
      transmitted: (party: string, by: string | null, at: string) =>
        by === null
          ? `Transmis à ${party} le ${at}.`
          : `Transmis à ${party} par ${by} le ${at}.`,
      readableAtOnce: "Déposé par INFLUXX : lisible aussitôt.",
      rejectedLine: (reason: string, by: string | null, at: string | null) =>
        `Refusé : ${reason}${by === null ? "" : `, par ${by}`}${at === null ? "" : `, le ${at}`}. Le déposant lit ce motif seul.`,
      transmit: (party: string) => `Transmettre à ${party}`,
      transmitNamed: (party: string, title: string) =>
        `Transmettre à ${party} : ${title}`,
      refuse: "Refuser",
      refuseNamed: (title: string) => `Refuser : ${title}`,
      open: "Voir l’image",
      openNamed: (title: string) => `Voir l’image : ${title}`,
      busy: "Enregistrement…",
      transmitted_notice: (party: string) => `Document transmis à ${party}.`,
      refused_notice: "Document refusé : le déposant lit le motif.",
      openFirst: "Ouvrez l’image avant de la transmettre.",
    },
    approve: {
      title: "Transmettre le document",
      lead: (party: string) =>
        `Le document deviendra lisible par ${party}. Un contrôle ne se prend qu’une fois.`,
      confirm: "Transmettre le document",
      cancel: "Annuler",
    },
    refuse: {
      title: "Refuser le document",
      lead: "Choisissez le motif dans la liste : le déposant le lit, lui seul, et le document n’est jamais transmis. Un refus se prend une seule fois.",
      legend: "Motif du refus",
      confirm: "Refuser le document",
      cancel: "Annuler",
      reasonRequired: "Choisissez un motif.",
    },
    conflict: {
      alreadyDecided: (
        decision: string,
        by: string | null,
        at: string | null,
      ) =>
        `Ce document a déjà été ${decision}${by === null ? "" : ` par ${by}`}${at === null ? "" : ` à ${at}`} : rien de plus n’a été enregistré.`,
      approvedWord: "transmis",
      rejectedWord: "refusé",
      claimedByOther:
        "Un collègue contrôle ce document en ce moment : rien n’a été enregistré.",
      closed: "Ce document n’est plus à contrôler : rien n’a été enregistré.",
      unavailable:
        "Le contrôle n’a pas pu être enregistré. Réessayez dans un instant.",
      reasonInvalid:
        "Ce motif n’est pas dans la liste : rien n’a été enregistré.",
    },
    viewer: {
      loading: "Chargement de l’image…",
      failed: "L’image n’a pas pu être lue.",
      retry: "Réessayer",
      close: "Fermer",
      download: "Télécharger",
      alt: (title: string) => `Document : ${title}`,
      readNotice:
        "Cette lecture est journalisée avec le motif de votre accès au fil.",
    },
    list: {
      loading: "Chargement des documents…",
      failed: "Les documents n’ont pas pu être lus.",
      retry: "Réessayer",
    },
    add: {
      button: "Ajouter un document",
      busy: "Un document est déjà joint à cet espace : déposez-le ou retirez-le d’abord.",
      title: "Ajouter un document",
      phrase: (audience: string) =>
        `Le document sera lisible aussitôt par ${audience} : vous êtes l’agent INFLUXX du fil.`,
      choose: "Choisir une image",
      change: "Changer d’image",
      none: "Aucune image choisie.",
      chosen: "Image choisie.",
      help: "PNG, JPEG ou WebP, 8 Mo au plus. Un autre format est refusé.",
      label: "Nature du document",
      required: "obligatoire",
      comment: "Précisez la nature du document",
      commentRequired: "Précisez la nature du document (obligatoire)",
      commentCounter: (count: number, max: number) => `${count} / ${max}`,
      confirm: "Joindre",
      cancel: "Annuler",
      missingImage: "Choisissez une image.",
      missingLabel: "Choisissez la nature du document.",
      missingComment: "Précisez la nature du document pour « Autre ».",
    },
    draft: {
      region: "Document joint",
      thumb: "Aperçu du document joint",
      progress: "Envoi du document",
      uploading: (percent: number) => `Envoi en cours : ${percent} %`,
      cancel: "Annuler l’envoi",
      deposit: "Déposer le document",
      retry: "Réessayer le dépôt",
      remove: "Retirer",
      offline: "Vous êtes hors ligne : le dépôt reprendra à la reconnexion.",
    },
    failure: {
      type: "Seuls les formats PNG, JPEG et WebP sont acceptés.",
      size: "L’image dépasse 8 Mo.",
      dimensions: "L’image est trop grande en pixels.",
      unreadable: "Ce fichier n’est pas une image lisible.",
      cap: "Ce déposant a déjà joint le nombre maximal de documents à ce fil.",
      inProgress: "Ce dépôt est déjà en cours.",
      retryNew: "Le dépôt précédent a échoué : réessayez, il repart à neuf.",
      quota: "Le nombre de dépôts du jour est atteint.",
      rate: "Trop de dépôts à la suite : attendez un instant.",
      rateWait: (seconds: number) =>
        `Trop de dépôts à la suite : réessayez dans ${seconds} s.`,
      invalid: "La nature du document ou son commentaire est refusé.",
      closed: "L’état du fil ne permet plus de joindre un document.",
      missing: "Ce fil n’existe plus.",
      cancelled: "Envoi annulé : l’image reste choisie.",
      unavailable: "Le dépôt n’a pas abouti. Réessayez.",
    },
  },
  documentsQueue: {
    lead: "Les documents déposés par les marques et les créateurs dans l’espace commun d’un fil : aucun n’est lisible de l’autre partie avant votre contrôle. Prenez un document en charge, regardez l’image, puis transmettez-le ou refusez-le avec un motif. La lecture est journalisée.",
    tableLabel: "Documents à contrôler",
    columns: {
      document: "Document",
      thread: "Fil",
      depositor: "Déposé par",
      due: "Échéance",
      depositedAt: "Déposé le",
      thread_state: "Fil",
      holder: "Verrou",
    },
    threadClosed: "Fil clos",
    threadOpen: "Fil ouvert",
    sortWords: "triés par échéance, hors délai en tête",
    directExchange: "Échange direct",
    filters: { depositor: "Déposant" },
    openEntryOf: (reference: string, label: string) =>
      `Ouvrir le document du fil ${reference} : ${label}`,
    vignette: "Vignette du document (l’image se lit à l’ouverture)",
  },
  documentsReview: {
    subtitle: (label: string, who: string, at: string) =>
      `${label} · déposé par ${who} · le ${at}`,
    sections: {
      document: "Document",
      image: "Image",
      effects: "Ce que chacun apprend",
    },
    reference: "Fil",
    label: "Nature",
    comment: "Précision du déposant",
    commentNone: "Aucune précision.",
    depositor: "Déposé par",
    depositedAt: "Déposé le",
    deadline: "Échéance",
    fileName: "Nom d’origine du fichier",
    fileNameNone: "Non renseigné",
    size: "Poids",
    dimensions: "Dimensions",
    threadState: "Fil",
    openThread: "Ouvrir le fil",
    openThreadHelp:
      "Le fil s’ouvre dans vos conversations. La lecture d’un fil dont vous n’êtes pas partie est journalisée, avec son motif.",
    imageLoading: "Chargement de l’image…",
    imageFailed: "L’image n’a pas pu être lue.",
    imageRetry: "Réessayer",
    imageAlt: (label: string) => `Document à contrôler : ${label}`,
    imageHelp:
      "L’image se lit une fois le document pris en charge ; chaque lecture est journalisée (12 RG75).",
    effectsApproved:
      "Transmis : l’autre partie le lit dans l’espace commun, sous la nature indiquée.",
    effectsRejected:
      "Refusé : le déposant lit le motif choisi, lui seul ; l’autre partie ne voit rien.",
    closedTitle: "Document décidé",
    title: (label: string, reference: string) => `${label} · fil ${reference}`,
    decided: {
      closed: (at: string) =>
        `Ce document n’est plus à contrôler : il a été décidé (lu le ${at}). Rien de plus n’est demandé.`,
    },
    decision: {
      approve: "Transmettre",
      approvePanelTitle: "Transmettre le document",
      approvePanelLead:
        "Le document devient lisible par l’autre partie dans l’espace commun. La décision se prend une seule fois.",
      approveConfirm: "Transmettre le document",
      refuse: "Refuser",
      panelTitle: "Refuser le document",
      panelLead:
        "Choisissez le motif dans la liste : le déposant le lit, lui seul, et le document n’est jamais transmis.",
      legend: "Motif du refus",
      confirm: "Refuser le document",
      busy: "Enregistrement…",
      reasonRequired: "Choisissez un motif.",
      cancel: "Annuler",
      decidedNotice: (reference: string, decision: string) =>
        `Document du fil ${reference} : ${decision}.`,
      approvedWord: "transmis",
      rejectedWord: "refusé",
      refusals: {
        alreadyDecided: (
          decision: string,
          by: string | null,
          at: string | null,
        ) =>
          `Ce document a déjà été ${decision}${by === null ? "" : ` par ${by}`}${at === null ? "" : ` à ${at}`} : rien de plus n’a été enregistré.`,
        reasonInvalid:
          "Ce motif n’est pas dans la liste : rien n’a été enregistré.",
      },
    },
    shortcuts: {
      keys: "‹v› ouvre la transmission · ‹r› ouvre le refus · ‹l› rend la main · ‹?› raccourcis",
      approve:
        "ouvrir la transmission : elle ne se confirme jamais d’un raccourci",
      refuse: "ouvrir le refus : il ne se confirme jamais d’un raccourci",
    },
  },
  /**
   * L4H-09 (12 RG79 to RG85, RG140; 15 file 10, RG26 to RG28, C5; 17b §2.7; l4h/modele.md §5, §8): queue 10, the reports
   * of a thread or of a message. The list shows the reference of the thread, the reason, the SIDE of the reporter,
   * the date and the delay: never an account, an e-mail nor a phone (D46), never the author of a message of an
   * agent (03 C(27)). French alone (D36). No amount, no rate (D48, D78).
   */
  reportsQueue: {
    lead: "Les signalements des marques et des créateurs sur un fil ou sur un message. Prenez un signalement en charge, lisez son motif et le commentaire de la personne qui l’a fait, ouvrez le fil si besoin (la lecture est journalisée), puis rendez une décision. La personne visée n’est jamais informée.",
    tableLabel: "Signalements à instruire",
    columns: {
      reference: "Fil",
      due: "Échéance",
      reason: "Motif",
      side: "Signalant",
      createdAt: "Signalé le",
      target: "Objet",
      holder: "Verrou",
    },
    filters: { reason: "Motif", side: "Signalant" },
    reasons: {
      contenu_deplace_ou_agressif: "Contenu déplacé ou agressif",
      tentative_de_sortie_de_plateforme: "Tentative de sortie de la plateforme",
      soupcon_usurpation: "Soupçon d’usurpation d’identité",
      contenu_illicite: "Contenu illicite",
      autre: "Autre",
    } as Readonly<Record<string, string>>,
    sides: { advertiser: "Marque", creator: "Créateur" },
    sideUnknown: "Non renseigné",
    directExchange: "Échange direct",
    targetThread: "Le fil entier",
    targetMessage: "Un message du fil",
    sortWords: "triés par échéance, hors délai en tête",
    openEntryOf: (reference: string, reason: string) =>
      `Ouvrir le signalement du fil ${reference} : ${reason}`,
  },
  reportsReview: {
    subtitle: (reason: string, side: string, createdAt: string) =>
      `${reason} · signalant : ${side} · signalé le ${createdAt}`,
    sections: {
      report: "Signalement",
      comment: "Commentaire du signalant",
      effects: "Ce que chacun apprend",
    },
    reference: "Fil",
    target: "Objet",
    reason: "Motif",
    side: "Signalant",
    createdAt: "Signalé le",
    deadline: "Échéance",
    openThread: "Ouvrir le fil",
    openThreadHelp:
      "Le fil s’ouvre dans vos conversations. La lecture d’un fil dont vous n’êtes pas partie est journalisée, avec son motif.",
    commentNone: "Le signalant n’a pas écrit de commentaire.",
    commentHelp:
      "Texte brut, tel que le signalant l’a écrit : aucun lien ni aucune mise en forme n’est interprété.",
    effectsReporter:
      "Le signalant lit seulement que son signalement est traité, jamais la mesure prise (12 RG84).",
    effectsReported:
      "La personne visée n’est pas informée du signalement et ne le voit nulle part (12 RG83).",
    decided: {
      line: (at: string, outcome: string) =>
        `Décidé le ${at} — décision : ${outcome}.`,
    },
    decision: {
      open: "Rendre une décision",
      panelTitle: "Décision sur le signalement",
      panelLead:
        "Choisissez une décision de la liste. Elle est journalisée et se prend une seule fois ; le signalant apprend seulement que le signalement est traité.",
      outcomeLegend: "Décision",
      outcomes: {
        sans_suite: "Sans suite",
        avertissement: "Avertissement",
        cloture_du_fil: "Clôture du fil",
        suspension_de_compte: "Suspension de compte",
        blocage_impose: "Blocage imposé",
      } as Readonly<Record<string, string>>,
      outcomeHelps: {
        sans_suite: "Le signalement est clos sans mesure.",
        avertissement:
          "Décision tracée, sans effet automatique : la mesure auprès de la personne visée se prend hors de cet écran.",
        cloture_du_fil:
          "Décision tracée, sans effet automatique : le fil se clôt depuis sa page.",
        suspension_de_compte:
          "Décision tracée, sans effet automatique : la suspension d’un compte relève du backoffice des comptes.",
        blocage_impose:
          "Pose un blocage INFLUXX sur la paire : l’écriture est fermée pour les deux parties, la lecture reste, le fil n’est pas clos. Seul un fil de mise en relation peut être bloqué.",
      } as Readonly<Record<string, string>>,
      blockReasonLegend: "Motif du blocage",
      blockReasons: {
        policy_breach: "Manquement aux règles",
        fraud_suspicion: "Soupçon de fraude",
        other: "Autre (commentaire obligatoire)",
      } as Readonly<Record<string, string>>,
      commentLabel: (max: number) =>
        `Commentaire du blocage (${max} caractères au plus, obligatoire pour « Autre »)`,
      commentHelp:
        "Visible des seuls agents INFLUXX : jamais des parties, ni dans l’e-mail.",
      confirm: "Enregistrer la décision",
      busy: "Enregistrement…",
      outcomeRequired: "Choisissez une décision.",
      blockReasonRequired: "Choisissez le motif du blocage.",
      commentRequired: "Écrivez un commentaire pour le motif « Autre ».",
      commentTooLong: (max: number) =>
        `Le commentaire dépasse ${max} caractères.`,
      refusals: {
        alreadyDecided:
          "Ce signalement a déjà reçu une décision : rien de plus n’a été enregistré.",
        blockNotApplicable:
          "Un échange direct ne se bloque pas d’ici : choisissez une autre décision.",
        reasonInvalid:
          "Le motif du blocage n’est pas permis : rien n’a été enregistré.",
        commentInvalid:
          "Le commentaire est refusé (trop long ou obligatoire pour ce motif) : rien n’a été enregistré.",
        outcomeInvalid:
          "La décision n’est pas dans la liste : rien n’a été enregistré.",
      },
      decidedNotice: (reference: string, outcome: string) =>
        `Signalement du fil ${reference} traité : ${outcome}.`,
    },
    shortcuts: {
      keys: "‹r› ouvre la décision · ‹l› rend la main · ‹?› raccourcis",
      decide: "ouvrir la décision : elle ne se confirme jamais d’un raccourci",
    },
  },
  teamSelectionReview: {
    subtitle: (campaign: string | null, language: string, createdAt: string) =>
      `${campaign === null ? "Sans campagne d’origine" : `Campagne « ${campaign} »`} · langue de la marque : ${language} · déposée le ${createdAt}`,
    sections: {
      request: "Demande de la marque",
      criteria: "Critères saisis par la marque",
      message: "Message de la marque",
      joined: "Sélection jointe",
    },
    joinedEmpty: "Sélection jointe vide",
    joinedHelp:
      "Créateurs de la sélection jointe, figés au dépôt : ni nom de liste ni notes. Chaque fiche ouverte est journalisée.",
    joinedNoAlias: "Créateur sans alias",
    brand: "Marque",
    createdAt: "Déposée le",
    deadline: "Échéance",
    campaign: "Campagne d’origine",
    noCampaign: "Aucune : la marque a demandé depuis sa recherche.",
    untitledCampaign: "Campagne sans titre",
    searchCompatible: "Voir les créateurs compatibles",
    searchFree: "Ouvrir la recherche de créateurs",
    criteriaNone: "La marque n’a retenu aucun critère.",
    criteriaHelp:
      "Les critères sont ceux de la recherche de la marque, sous forme de codes : ils ne portent aucun chiffre.",
    messageNone: "La marque n’a pas écrit de message.",
    messageHelp:
      "Texte brut, tel que la marque l’a écrit : aucun lien ni aucune mise en forme n’est interprété.",
    closed: {
      line: (at: string, name: string | null, reason: string) =>
        `Clôturée le ${at}${name === null ? "" : ` par ${name}`} — motif : ${reason}.`,
      note: "Commentaire de la clôture :",
    },
    decision: {
      open: "Clore la demande",
      panelTitle: "Clore la demande de sélection",
      panelLead:
        "Choisissez le motif de la clôture. Aucune mise en relation n’est créée : pour en proposer, ouvrez la recherche de la campagne.",
      reasonLegend: "Motif de la clôture",
      reasons: {
        off_brief: "Hors du brief de la marque",
        motive_insufficient: "Motif insuffisant",
        contact_details_in_text: "Coordonnées dans le message",
        campaign_closed: "Campagne close",
        duplicate: "Doublon d’une demande existante",
        other: "Autre (commentaire obligatoire)",
      } as Readonly<Record<string, string>>,
      /** J6 (L3G-fix-1): the reason as a short phrase inside a sentence, without the instruction of the form. */
      reasonsShort: {
        off_brief: "Hors du brief de la marque",
        motive_insufficient: "Motif insuffisant",
        contact_details_in_text: "Coordonnées dans le message",
        campaign_closed: "Campagne close",
        duplicate: "Doublon d’une demande existante",
        other: "Autre",
        proposed: "Proposition INFLUXX envoyée",
      } as Readonly<Record<string, string>>,
      noteLabel: (min: number, max: number) =>
        `Commentaire (${min} à ${max} caractères, obligatoire pour « Autre »)`,
      noteHelp:
        "Visible des seuls agents INFLUXX : jamais de la marque. Il n’existe que pour le motif « Autre ».",
      propose: "Prendre en charge et proposer",
      proposeHelp:
        "Ouvre la recherche de la campagne de la demande. La demande se clôt d’elle-même dès qu’une proposition en part ; sinon, clôturez-la avec un motif.",
      noCampaign:
        "Cette demande ne vient d’aucune campagne : aucune proposition ne peut en partir. Clôturez-la avec un motif.",
      confirm: "Clore la demande",
      busy: "Clôture…",
      reasonRequired: "Choisissez le motif de la clôture.",
      noteRequired: (min: number, max: number) =>
        `Écrivez un commentaire de ${min} à ${max} caractères pour le motif « Autre ».`,
      reasonInvalid:
        "Le motif choisi n’est pas dans la liste : rien n’a été enregistré.",
      noteInvalid:
        "Le commentaire est refusé (trop court, trop long ou non permis pour ce motif) : rien n’a été enregistré.",
      closedNotice: (brand: string, reason: string) =>
        `Demande de ${brand} close : ${reason}.`,
    },
    shortcuts: {
      keys: "‹r› ouvre la clôture · ‹l› rend la main · ‹?› raccourcis",
      close: "ouvrir la clôture : elle ne se confirme jamais d’un raccourci",
    },
  },
  /**
   * L3G-13 (10 RG2, RG57; l3g/modele.md §6, §7; l3g-fiche invariants 9, 10, 12): the settings of the creator
   * search, admin only. The switch, the thresholds of the critical mass and k are changed here, each one as a
   * REQUEST of the dual control that another administrator confirms (D84, D38 Q2: never alone); the rest is read.
   * Who changed a key and when are in the register, not in the reader (EC-L3G-08b-1): the screen says so.
   * The counters are counts, never a creator. No amount, no tariff.
   */
  searchSettings: {
    title: "Réglages de la recherche",
    lead: "Les valeurs ci-dessous sont celles de la base, lues à chaque recherche. Chaque changement se demande avec un motif, puis se confirme sur l’écran de la double validation par un autre administrateur : sans autre administrateur actif, aucune demande n’est enregistrée.",
    loading: "Lecture des réglages…",
    error: "Les réglages de la recherche n’ont pas pu être chargés.",
    historyNote:
      "L’auteur et la date du dernier changement ne sont pas lus ici ; une demande en cours montre son demandeur à la double validation.",
    opening: {
      title: "Ouverture de la recherche aux marques",
      open: "Ouverte : les marques cherchent des créateurs.",
      closed:
        "Fermée : aucune marque ne reçoit de liste. La vue identifiée des commerciaux n’en dépend pas.",
      help: "L’ouverture est une décision humaine : ni les compteurs ni une alerte ne l’actionnent.",
      askOpen: "Demander l’ouverture",
      askClose: "Demander la fermeture",
    },
    mass: {
      title: "Masse critique",
      snapshot: (day: string, at: string) =>
        `Compteurs du ${day} (jour UTC), calculés le ${at}.`,
      noSnapshot:
        "Aucun compteur n’a encore été calculé : le premier calcul a lieu après minuit UTC.",
      global: (published: string, searchable: string) =>
        `Ensemble : ${published} profils publiés, dont ${searchable} visibles par une marque.`,
      topicsTitle: "Par thématique principale",
      countriesTitle: "Par pays de l’audience principale",
      curveTitle: "Les 29 jours précédents (ensemble)",
      columns: {
        topic: "Thématique",
        country: "Pays",
        day: "Jour",
        published: "Publiés",
        searchable: "Visibles",
      },
      empty: "Aucune ligne.",
      thresholdsTitle: "Seuils de masse critique",
      thresholdsHelp:
        "Quand l’ensemble et une thématique atteignent leurs seuils, une alerte propose l’ouverture : elle ne l’applique jamais.",
      publishedProfiles: "Profils publiés et visibles, ensemble",
      perTopic: "Profils visibles dans une thématique principale",
    },
    anonymity: {
      title: "Seuil d’anonymat",
      label: "Nombre minimal de créateurs servis (k)",
      help: "Entre 5 et 50 : sous ce nombre, aucune liste n’est servie à une marque.",
    },
    alerts: {
      title: "Alertes de la recherche",
      none: "Aucune alerte de la recherche ouverte.",
      error: "Les alertes de la recherche n’ont pas pu être chargées.",
    },
    others: {
      title: "Autres réglages",
      help: "En lecture seule dans cette version : les bornes de pages, de débit et de sélections ne se changent pas ici.",
    },
    keys: {
      is_open_to_advertisers: "Ouverture aux marques",
      k_anonymity_threshold: "Seuil d’anonymat",
      page_size: "Taille de page",
      max_pages: "Nombre de pages",
      rate_limits: "Débit par compte",
      cold_profile_quota: "Profils récents en première page",
      critical_mass_thresholds: "Seuils de masse critique",
      region_display_threshold: "Affichage de la région",
      selection_limits: "Sélections d’une marque",
      identified_view: "Vue identifiée des commerciaux",
    } as Readonly<Record<string, string>>,
    words: {
      isOpen: (open: boolean) =>
        open
          ? "Recherche des marques : ouverte"
          : "Recherche des marques : fermée",
      k: (value: string) => `Seuil d’anonymat : ${value} créateurs`,
      pageSize: (value: string) => `Taille de page : ${value}`,
      maxPages: (value: string) => `Pages au plus : ${value}`,
      rateLimits: (hour: string, day: string, opens: string) =>
        `Débit par compte : ${hour} par heure, ${day} par jour, ${opens} ouvertures de profil par jour`,
      coldQuota: (slots: string, days: string) =>
        `Profils récents en première page : ${slots} places, pour les créateurs publiés depuis ${days} jours`,
      thresholds: (published: string, topic: string) =>
        `Masse critique : ${published} profils au total, ${topic} dans une thématique principale`,
      region: (value: string) => `Région affichée dès ${value} profils publiés`,
      selection: (lists: string, items: string, requests: string) =>
        `Sélections d’une marque : ${lists} listes, ${items} créateurs par liste, ${requests} demandes à l’équipe par jour`,
      identified: (page: string, pages: string) =>
        `Vue identifiée : ${page} par page, ${pages} pages au plus`,
    },
    reasonLabel: "Motif",
    reasonPlaceholder: "Choisissez un motif",
    reasons: {
      critical_mass_reached: "Masse critique atteinte",
      founder_decision: "Décision du fondateur",
      abuse_response: "Réponse à un abus",
      configuration_error: "Erreur de configuration",
    },
    submit: "Demander ce changement",
    change: "Changer",
    /** RUK-S S6: the refusal of this screen is not journaled (EC-L3G-10-1), so it says no attempt was recorded. */
    forbidden: "Cet écran est réservé aux administrateurs.",
    problems: {
      reason: "Choisissez un motif pour ce changement.",
      whole: "Écrivez un nombre entier, sans signe ni décimale.",
      range: (min: number, max: number) =>
        `La valeur doit être comprise entre ${min} et ${max}.`,
      refused:
        "La valeur est refusée : rien n’a été demandé. Vérifiez la saisie.",
      unchanged: "La valeur est déjà celle de la base : rien à demander.",
    },
  },
  /**
   * « Conversations » of an agent (12 RG153 to RG155; 17b §3.4.b, §3.4.e; 20 §7.4; D112, D113; L4G-07): the list, its search
   * that says it does not read the messages, the three spaces of a thread. French alone (D36). A last message names its
   * author, its space and its date, never a word of its text (RG155).
   */
  agentConversations: {
    title: "Conversations",
    lead: "Les conversations dont vous êtes participant, échanges directs avec INFLUXX compris. Les autres se lisent depuis leur mise en relation ou la fiche du compte, avec un motif.",
    listLabel: "Vos conversations",
    loading: "Chargement des conversations",
    failed: "Les conversations n’ont pas pu être chargées.",
    retry: "Réessayer",
    empty: {
      title: "Aucune conversation ici",
      body: "Une conversation s’ouvre quand une mise en relation est acceptée par les deux parties, ou quand un membre écrit à INFLUXX.",
    },
    noResult: {
      title: (term: string) => `Aucune conversation pour « ${term} »`,
      clear: "Effacer la recherche",
    },
    search: {
      label: "Rechercher une conversation",
      placeholder: "Marque, créateur, campagne, référence, objet",
      hint: "La recherche porte sur la marque, le créateur, la campagne, la référence et l’objet d’un échange direct, jamais sur le texte des messages.",
      plainOnly:
        "La recherche accepte les lettres sans accent, les chiffres, le tiret et le tiret bas, sans espace : rien n’a été cherché.",
    },
    awaiting: {
      filter: "À répondre seulement",
      badge: "À répondre",
      since: (date: string) => `depuis le ${date}`,
    },
    group: {
      label: "Regroupement",
      byDate: "Par date",
      byCampaign: "Par campagne",
      noCampaign: "Hors campagne",
    },
    morePage: (count: number) =>
      `La liste montre les ${count} conversations les plus récentes. Pour une autre, cherchez sa marque, son créateur, sa campagne ou sa référence.`,
    row: {
      noReference: "Sans référence",
      unknownBrand: "Marque inconnue",
      unknownCreator: "Créateur inconnu",
      untitledCampaign: "Campagne sans titre",
      states: {
        open: "Ouverte",
        active: "Active",
        paused: "En pause",
        closed: "Close",
        archived: "Archivée",
      },
      lastMessage: (author: string, space: string, date: string) =>
        `Dernier message de ${author}, ${space}, ${date}`,
      noMessage: "Aucun message",
      authors: {
        self: "vous",
        advertiser: "la marque",
        creator: "le créateur",
        unknown: "un participant",
        agent: (name: string) => `${name} (INFLUXX)`,
        agentUnnamed: "INFLUXX",
      },
      direct: {
        badge: "Échange direct",
        unknownMember: "Membre inconnu",
        noSubject: "Sans objet",
        dormant: "À clore : aucun message depuis longtemps",
      },
      unreadLabel: "Messages non lus par espace",
      unread: (space: string, count: number) =>
        `${space} : ${count} non lu${count > 1 ? "s" : ""}`,
      open: (reference: string) => `Ouvrir la conversation ${reference}`,
    },
    spaces: {
      advertiser_private: "Marque",
      common: "À trois",
      creator_private: "Créateur",
    },
    placeholder: {
      title: "Choisissez une conversation",
      body: "Le fil s’ouvre au centre, dans l’espace qui a du nouveau.",
    },
  },
  /**
   * L4H-10 (12 RG45 to RG50; 17b §3.4.b « Coordonnées détectées »; 03 C(26); 15 RG64, RG69, RG70; l4h/modele.md §3, §4,
   * §8): the detections of a contact under a message, the list of those to classify, and the event alerts. A detection
   * says its type and its position, never a copy of what it covers; nothing is masked, blocked nor sanctioned (D30).
   * French alone (D36). No amount, no rate (D48, D78).
   */
  contactDetections: {
    /** Under a message: « Coordonnées détectées », one line per detection. */
    title: "Coordonnées détectées",
    listLabel: "Coordonnées détectées dans ce message",
    types: {
      email: "adresse e-mail",
      phone: "numéro de téléphone",
      url: "lien web",
      social_handle: "identifiant de réseau social",
      messaging_link: "lien de messagerie",
      iban: "IBAN",
    } as Readonly<Record<string, string>>,
    /** « Caractères 12 à 31 » (the range is counted in characters, the first one being 1). */
    position: (first: number, last: number) =>
      first === last ? `caractère ${first}` : `caractères ${first} à ${last}`,
    line: (type: string, position: string) => `${type}, ${position}`,
    sentDespite: "Envoyé malgré l’avertissement",
    warned: "Averti avant l’envoi",
    notWarned: "Sans avertissement avant l’envoi",
    detectedAt: (date: string) => `Détecté le ${date}`,
    outcomes: {
      legitimate: "Légitime",
      circumvention_suspected: "Suspicion de contournement",
      false_positive: "Faux positif",
    } as Readonly<Record<string, string>>,
    reviewed: (outcome: string, date: string) =>
      `Classé « ${outcome} » le ${date}`,
    toClassify: "À classer",
    classifyGroup: (type: string) => `Classer la détection : ${type}`,
    classifying: "Classement…",
    closedAlert: {
      traitee:
        "Toutes les détections du message sont classées : l’alerte AL9 est fermée.",
      faux_positif:
        "Toutes les détections du message sont classées « faux positif » : l’alerte AL9 est fermée comme telle.",
    } as Readonly<Record<string, string>>,
    loadFailed: "Les coordonnées détectées n’ont pas pu être lues.",
    retry: "Réessayer",
    refused: "Ce message n’est pas accessible pour ce classement.",
    reviewFailed: "Le classement n’a pas été enregistré.",
    alreadyReviewed: "Cette détection est déjà classée.",
    rateLimited: "Trop de demandes en peu de temps. Réessayez dans un instant.",
    note: "La personne qui a écrit le message et celle qui le lit n’en savent rien. Rien n’est masqué, bloqué ni sanctionné.",
  },
  detectionsQueue: {
    lead: "Les coordonnées repérées à l’envoi dans les messages des marques et des créateurs. Celles envoyées malgré l’avertissement viennent d’abord. Classez chacune : légitime, suspicion de contournement ou faux positif. Le texte du message se lit dans le fil, à la ligne « Coordonnées détectées » sous le message ; jamais ici.",
    tableLabel: "Détections à classer",
    /** The link of the column « Fil » when the thread has no reference, and its name for a screen reader. */
    openThread: "Ouvrir le fil",
    openThreadOf: (reference: string) =>
      `Ouvrir le fil ${reference}, au message concerné`,
    noThread: "Fil introuvable",
    columns: {
      thread: "Fil",
      type: "Type",
      position: "Position",
      warning: "Avertissement",
      detectedAt: "Détectée le",
      classify: "Classement",
    },
    empty: "Aucune détection à classer.",
    emptyHint:
      "Les coordonnées détectées à l’envoi apparaissent ici, avec leur alerte AL9.",
    loading: "Chargement des détections",
    failed: "Les détections n’ont pas pu être chargées.",
    partial: (count: number) =>
      count === 1
        ? "Un message n’a pas pu être lu : sa liste est incomplète."
        : `${count} messages n’ont pas pu être lus : la liste est incomplète.`,
    capped: (count: number) =>
      `Les ${count} alertes les plus récentes sont lues ; les autres suivent après le classement.`,
    summary: (count: number, despite: number) =>
      despite === 0
        ? `${count} à classer`
        : `${count} à classer, dont ${despite} envoyée${despite > 1 ? "s" : ""} malgré l’avertissement`,
    classified: (outcome: string) => `Classée « ${outcome} ».`,
  },
  /** L4J-09 (12 RG147 to RG152; 15 file 16): the queue « Messages sans commercial » and its take. No release at the MVP. */
  directQueue: {
    lead: "Les échanges directs des membres avec INFLUXX que personne n’a pris en charge, ou dont le commercial a quitté l’équipe, du plus ancien au plus récent. Prendre en charge un échange vous en donne la responsabilité : il s’ouvre dans le fil du membre. Le texte du message se lit dans le fil, jamais ici.",
    tableLabel: "Échanges directs à prendre en charge",
    roles: { advertiser: "Marque", creator: "Créateur" },
    noSubject: "Sans objet",
    since: (when: string) => `Depuis le ${when}`,
    claim: {
      none: "Aucun délai de prise",
      before: (when: string) => `À prendre avant le ${when}`,
      late: (when: string) => `Délai de prise dépassé depuis le ${when}`,
    },
    state: {
      neverTaken: "Jamais pris en charge",
      ownerLeft: "Le commercial précédent a quitté l’échange",
      awaiting: "Le membre attend une réponse",
      dormant: "Aucun message depuis longtemps : à clore",
    },
    policy: (words: string) => `Délai de prise visé : ${words}`,
    summary: {
      pending: (count: number) =>
        count === 0
          ? "Aucun échange à prendre"
          : count === 1
            ? "1 échange à prendre"
            : `${count} échanges à prendre`,
      oldest: (words: string) => `Plus ancien : ${words}`,
      awaiting: (count: number) =>
        count === 1
          ? "1 membre attend une réponse"
          : `${count} membres attendent une réponse`,
      neverClaimed: (count: number) => `${count} jamais pris en charge`,
      dormant: (count: number) => `${count} à clore`,
    },
    columns: {
      member: "Membre",
      subject: "Objet",
      wait: "Attente",
      claim: "Prise en charge",
      state: "État",
      take: "Action",
    },
    memberLink: (role: string) => `Ouvrir la fiche du compte (${role})`,
    take: {
      button: "Prendre en charge",
      buttonOf: (subject: string) =>
        `Prendre en charge l’échange « ${subject} »`,
      taken: "L’échange est à vous. Il s’ouvre dans son fil.",
      issues: {
        already_taken:
          "Un autre commercial vient de prendre cet échange en charge. La file est relue.",
        entry_closed:
          "Cet échange est clos : il n’est plus à prendre. La file est relue.",
        account_not_active:
          "Le compte du membre n’est plus actif : l’échange ne peut pas être pris en charge.",
        direct_exchange_open:
          "Un autre échange direct de ce membre est déjà ouvert.",
        direct_exchange_retry:
          "L’échange n’a pas pu être pris en charge à cet instant. Réessayez.",
      } as Readonly<Record<string, string>>,
      rate: "Trop de demandes en peu de temps. Réessayez dans un instant.",
      forbidden:
        "Vous n’avez pas le droit de prendre en charge un échange direct.",
      gone: "Cet échange n’existe plus ou n’est plus à prendre. La file est relue.",
      failed: "L’échange n’a pas été pris en charge. Rien n’a été modifié.",
    },
    loading: "Chargement des échanges directs",
    failed: "Les échanges directs n’ont pas pu être chargés.",
    rateLimited: "Trop de demandes en peu de temps. Réessayez dans un instant.",
    empty: "Aucun échange direct à prendre en charge.",
    emptyHint:
      "Un message écrit à INFLUXX par un membre apparaît ici tant qu’aucun commercial ne l’a pris.",
  },
  eventAlertsScreen: {
    lead: "Les alertes d’événement qui vous reviennent : coordonnées détectées (AL9), signalements (AL11), blocages posés dans un fil (AL75) et ruptures de la chaîne d’audit (AL36). Une alerte se classe avec un motif typé ; le commentaire est obligatoire pour « Autre ». Aucune ne part vers Brevo ni Apollo.",
    tableLabel: "Alertes d’événement ouvertes",
    columns: {
      alert: "Alerte",
      subject: "Objet",
      openedAt: "Ouverte le",
      closing: "Classement",
    },
    codes: {
      AL9: "Coordonnées détectées dans un message",
      AL11: "Signalement à instruire",
      AL36: "Rupture de la chaîne d’audit",
      AL75: "Blocage posé dans un fil",
      AL68: "Écart entre chiffres déclarés et API officielle",
      AL69: "Signal statistique à examiner",
      AL70: "Compte indisponible chez le réseau",
      AL71: "Compte de réseau déjà rattaché à un autre créateur",
    } as Readonly<Record<string, string>>,
    unknownCode: "Alerte d’événement",
    subjects: {
      message: "Un message",
      report: "Un signalement",
      party_block: "Un blocage",
      chain_check: "Une vérification de la chaîne",
      audit_event: "Un événement sur un compte social",
      anomaly_signal: "Un signal statistique",
    } as Readonly<Record<string, string>>,
    /** What an alert is about, before the reference of its thread (« Blocage · MER-… »; L4HU-J1). */
    messageSubject: "Message",
    reportSubject: "Signalement",
    blockSubject: "Blocage",
    chainSubject: "Chaîne d’audit",
    /** The accessible name of the link of a subject: where it opens. */
    openSubject: (words: string) => `Ouvrir le fil : ${words}`,
    acknowledged: (date: string) => `Prise en compte le ${date}`,
    byDecision: {
      AL9: "Se ferme au classement de la dernière détection du message.",
      AL11: "Se ferme à la décision du signalement.",
      AL69: "Se ferme au classement du signal, sur la fiche du créateur.",
    } as Readonly<Record<string, string>>,
    openDetections: "Classer les détections",
    openReports: "Ouvrir les signalements",
    close: "Classer l’alerte",
    closeOf: (code: string) => `Classer l’alerte ${code}`,
    panel: {
      legend: "Motif du classement",
      reasons: {
        traitee: "Traitée",
        sans_suite: "Sans suite",
        faux_positif: "Faux positif",
        doublon: "Doublon",
        other: "Autre",
      } as Readonly<Record<string, string>>,
      commentLabel: (max: number) =>
        `Commentaire (obligatoire pour « Autre », ${max} caractères au plus)`,
      commentHelp:
        "Interne : il n’est montré à personne d’autre que les équipes INFLUXX.",
      reasonRequired: "Choisissez un motif.",
      commentRequired:
        "Le commentaire est obligatoire pour le motif « Autre ».",
      commentTooLong: (max: number) =>
        `Le commentaire dépasse ${max} caractères.`,
      confirm: "Classer",
      busy: "Classement…",
      cancel: "Annuler",
    },
    closedNotice: (code: string, reason: string) =>
      `Alerte ${code} classée : ${reason.toLowerCase()}.`,
    empty: "Aucune alerte d’événement ouverte.",
    loading: "Chargement des alertes",
    failed: "Les alertes n’ont pas pu être chargées.",
    closeFailed: "Le classement n’a pas été enregistré.",
    closedByDecision:
      "Cette alerte se ferme par la décision de son objet, pas ici.",
    alreadyClosed: "Cette alerte est déjà classée.",
  },
  /** The thread of an agent in three spaces (17b §3.4.b; 20 §7.4, §7.5; 12 RG54, RG56, RG123; L4G-07). */
  agentThread: {
    back: "Retour à la liste",
    loading: "Chargement de la conversation",
    failed: "La conversation n’a pas pu être chargée.",
    retry: "Réessayer",
    notFound: "Cette conversation n’existe pas ou n’est pas accessible.",
    tabsLabel: "Espaces de la conversation",
    tabs: {
      advertiser_private: "Marque",
      common: "À trois",
      creator_private: "Créateur",
    },
    unreadCount: (count: number) => `${count} non lu${count > 1 ? "s" : ""}`,
    /** The button over the foot of the messages when news came while the agent read higher up (L4G-fix-1 J3). */
    newMessages: (count: number) =>
      count === 1 ? "1 nouveau message ↓" : `${count} nouveaux messages ↓`,
    /** Said at each change of space (20 §7.8): the space, then who reads what the agent writes there. */
    switchedTo: (space: string, readers: string) =>
      `Vous écrivez maintenant dans l’espace ${space}. ${readers}`,
    switchedToReadOnly: (space: string) => `Espace ${space}.`,
    unknownBrand: "la marque",
    unknownCreator: "le créateur",
    header: {
      title: (reference: string) => `${reference} · Conversation`,
      noReference: "Conversation",
      parties: (brand: string, creator: string) => `${brand} · ${creator}`,
      owner: (name: string) => `INFLUXX ${name}`,
      you: " (vous)",
      followedBy: (names: string) => `Suivi par : ${names}`,
      /** A direct exchange with INFLUXX (L4J-09): its subject, then its member, never a reference nor a second party. */
      directTitle: (subject: string) => `${subject} · Échange direct`,
      directNoSubject: "Échange direct",
      directParties: (member: string) => `${member} · Hors campagne`,
    },
    logged: (name: string, date: string) =>
      `Lecture enregistrée : ${name}, motif « suivi de l’affaire », ${date}.`,
    loggedAnonymous: (date: string) =>
      `Lecture enregistrée : motif « suivi de l’affaire », ${date}.`,
    /** The notice of a reader who does not take part: the reason he chose, named (L4G-08). */
    loggedWith: (name: string, reason: string, date: string) =>
      `Lecture enregistrée : ${name}, motif « ${reason} », ${date}.`,
    loggedWithAnonymous: (reason: string, date: string) =>
      `Lecture enregistrée : motif « ${reason} », ${date}.`,
    draftMarker: "brouillon",
    audience: {
      common: (brand: string, creator: string) =>
        `Fil commun : lu par ${brand} et ${creator}.`,
      advertiser_private: (brand: string, creator: string) =>
        `Aparté avec ${brand} : ${creator} ne voit ni ces messages ni leur existence.`,
      creator_private: (brand: string, creator: string) =>
        `Aparté avec ${creator} : ${brand} ne voit ni ces messages ni leur existence.`,
    },
    emptyChannel: {
      common: "La conversation est ouverte. Personne n’a encore écrit.",
      private: (party: string) =>
        `Aucun message dans cet aparté avec ${party}.`,
    },
    channelLoading: "Chargement des messages",
    channelFailed: "Les messages n’ont pas pu être chargés.",
    earlier: "Messages plus anciens",
    earlierBusy: "Chargement…",
    messagesLabel: (space: string) => `Messages, ${space}`,
    /** The words on the message a report names (fix-2 L4HU-J2), and the sentence when it is not in the space opened. */
    reportedMessage: "Message signalé",
    anchorMissing:
      "Le message visé n’est pas dans cet espace. Il se trouve peut-être dans un autre espace du fil.",
    anchorSearching: "Recherche du message visé dans les messages antérieurs.",
    bubble: {
      self: "Vous",
      roleAgent: "INFLUXX",
      roleBrand: "Marque",
      roleCreator: "Créateur",
      agent: (name: string) => `${name} — INFLUXX`,
      agentUnnamed: "INFLUXX",
    },
    system: {
      label: "Système",
      unknown: "Un événement du système a eu lieu.",
      opened: "La mise en relation est ouverte.",
      agentJoined: (agent: string) =>
        `${agent} (INFLUXX) rejoint cette conversation.`,
      agentLeft: (agent: string) =>
        `${agent} (INFLUXX) quitte cette conversation.`,
      ownerChanged: "La conversation est confiée à un autre agent.",
      paused: "La conversation est mise en pause.",
      resumed: "La conversation reprend.",
      closed: "La conversation est close.",
      reopened: "La conversation est rouverte.",
      archived: "La conversation est archivée.",
      writeDisabled: (party: string) =>
        `L’écriture est fermée pour ${party}. La lecture reste possible.`,
      accountDeleted: "Un compte de la conversation a été supprimé.",
      closedByBlock: "L’écriture est fermée dans le fil commun.",
      parties: { advertiser: "la marque", creator: "le créateur" },
    },
    state: {
      paused: "Conversation en pause : le fil commun est fermé aux parties.",
      closed: (date: string) =>
        `Conversation close depuis le ${date} : aucune écriture.`,
      archived: "Conversation archivée : aucune écriture.",
    },
    context: {
      label: "Contexte de la conversation",
      title: "Contexte",
      reference: "Référence",
      brand: "Marque",
      creator: "Créateur",
      campaign: "Campagne",
      noCampaign: "Hors campagne",
      member: "Membre",
      subject: "Objet",
      kind: "Nature",
      directKind: "Échange direct avec INFLUXX",
      state: "État",
      openedAt: "Ouverte le",
      lastActivity: "Dernière activité",
      agents: "Agents de la conversation",
      owner: "Responsable",
      noAgent: "Aucun agent nommé",
    },
  },

  /**
   * The writing zone of an agent (12 RG35, RG37, RG39, RG121; 17b §3.4.b; 20 §7.2, §7.4, §7.7; D112, D113; L4G-08): it names
   * its readers above the field and the exception on its button, writes in the space on screen only and nowhere else.
   * Emojis are typed with the system keyboard, counted in characters (no picker, L4F). Note and documents are other lines.
   */
  agentComposer: {
    label: (space: string) => `Message, ${space}`,
    audience: {
      common: (brand: string, creator: string, agents: string | null) =>
        agents === null
          ? `Lu par ${brand} et ${creator}.`
          : `Lu par ${brand}, ${creator} et ${agents}.`,
      private: (party: string, other: string) =>
        `Envoyé à ${party} seulement. ${other} ne le verra pas.`,
    },
    placeholder: {
      common: "Écrire dans le fil commun…",
      private: (party: string) => `Écrire à ${party} seulement…`,
    },
    send: {
      common: "Envoyer",
      private: (party: string) => `Envoyer à ${party} seulement`,
    },
    sending: "Envoi…",
    counter: (count: number, max: number) => `${count} / ${max} caractères`,
    hintEmpty: "Écrivez un message pour l’envoyer.",
    offline:
      "Vous êtes hors connexion : le message partira au retour du réseau.",
    notSent: "Message non envoyé.",
    retry: "Renvoyer",
    refused: {
      conversation_not_writable: "La conversation n’accepte plus de message.",
      state_changed:
        "L’état de la conversation a changé. Relisez-la avant d’écrire.",
      not_participant: "Vous ne participez pas à cette conversation.",
      reason_required: "Un motif de lecture est demandé avant d’écrire.",
      rate: "Trop de messages envoyés. Réessayez dans un instant.",
      rateWait: (seconds: number) =>
        `Trop de messages envoyés. Réessayez dans ${seconds} s.`,
      invalid: "Le message est vide ou trop long (10 000 caractères au plus).",
      missing: "Cette conversation n’existe plus ou n’est plus accessible.",
      failed:
        "L’envoi n’a pas abouti. Le texte est gardé : vous pouvez le renvoyer.",
    },
    closed: {
      closed: "Écriture fermée : la conversation est close.",
      archived: "Écriture fermée : la conversation est archivée.",
      notParticipant:
        "Vous lisez sans participer : vous n’écrivez pas ici. Un administrateur peut s’ajouter à la conversation pour y écrire.",
    },
    /**
     * The alert before an agent's send (12 RG162 to RG166; 20 §7.7 `bo.conversation.amountWarning`; l4j/modele.md §6):
     * the party that confided the amount, never the amount nor a text of its aparté. It does not block.
     */
    amountWarning: {
      title: "Montant confié en privé",
      text: (party: string) =>
        `Ce montant vient de votre échange privé avec ${party}. Ne le transmettez qu’avec son accord écrit.`,
      parties: (first: string, second: string) => `${first} et ${second}`,
      limit:
        "L’alerte ne repère qu’un nombre suivi d’une devise, identique à celui confié en privé. Un montant arrondi, écrit en lettres ou sans devise passe : elle ne remplace pas la règle de conduite.",
      modify: "Modifier",
      sendAnyway: "Envoyer quand même",
      pending: "Choisissez : modifier le message ou l’envoyer quand même.",
    },
  },
  /**
   * The recap of an agreement proposed in the common space (12 RG156 to RG161, RG166; 17b; 20 §7; l4j/modele.md §7; L4J-10):
   * the dialog, the refusals and the card. An agreement in principle, never a contract (RG161); no amount (D48, D78).
   * French alone (D36).
   */
  agentRecap: {
    open: "Proposer un récapitulatif",
    dialog: {
      title: "Proposer un récapitulatif",
      lead: "Les deux parties le lisent dans l’espace commun et donnent chacune leur accord. N’y mettez aucun montant : la rémunération se voit en privé avec INFLUXX.",
      prefilled:
        "Prérempli depuis la campagne publiée : relisez et corrigez avant de proposer.",
      loadingDraft: "Lecture de la campagne…",
      draftFailed:
        "La campagne n’a pas pu être lue : saisissez le récapitulatif à la main.",
      noDraft:
        "La campagne ne dit rien à reprendre : saisissez le récapitulatif.",
      required: "obligatoire",
      optional: "facultatif",
      counter: (count: number, max: number) => `${count} / ${max} caractères`,
      submit: "Proposer aux deux",
      submitting: "Envoi…",
      cancel: "Annuler",
      replaces:
        "S’il en existe déjà un, celui-ci le remplace : les deux parties donnent alors de nouveau leur accord.",
    },
    fields: {
      deliverables: "Livrables",
      schedule: "Calendrier",
      validation: "Validation",
      usageRights: "Droits d’usage",
    },
    problems: {
      required: "Ce champ est obligatoire.",
      long: (max: number) => `${max} caractères au plus.`,
    },
    refused: {
      amount: (fields: string) =>
        `Un montant a été repéré dans ${fields}. La rémunération se voit en privé avec INFLUXX : retirez-le du récapitulatif. Votre saisie est gardée.`,
      amountField:
        "Ce champ contient un montant. La rémunération se voit en privé avec INFLUXX.",
      amountAny:
        "Un montant a été repéré dans le récapitulatif. La rémunération se voit en privé avec INFLUXX : retirez-le. Votre saisie est gardée.",
      contact:
        "Une coordonnée (e-mail, téléphone, lien ou identifiant) a été repérée dans le récapitulatif : retirez-la. Les échanges se passent dans INFLUXX. Votre saisie est gardée.",
      invalid:
        "Le récapitulatif n’est pas valide : livrables et calendrier sont obligatoires, 500 caractères au plus par champ.",
      not_participant: "Vous ne participez pas à cette conversation.",
      conversation_paused:
        "La conversation est en pause : reprenez-la avant de proposer un récapitulatif.",
      conversation_not_writable:
        "La conversation n’accepte plus de récapitulatif. Votre saisie est gardée.",
      rate: "Trop de propositions envoyées. Réessayez dans un instant.",
      missing: "Cette conversation n’existe plus ou n’est plus accessible.",
      failed:
        "L’envoi n’a pas abouti. Votre saisie est gardée : vous pouvez le renvoyer.",
    },
    card: {
      section: "Récapitulatif d’accord",
      title: "Récapitulatif d’accord",
      replaced: "remplacé",
      /** The mention of RG161: the card never says contract, signature or commitment elsewhere. */
      notice: "Un accord de principe, pas un contrat.",
      proposed: (agent: string, date: string) =>
        `Proposé par ${agent}, le ${date}`,
      parties: "Accords des parties",
      partyLine: (role: string, name: string) => `${role} (${name})`,
      brand: "Marque",
      creator: "Créateur",
      pending: "n’a pas encore donné son accord",
      noAnswer: "sans réponse",
      agreedOn: (date: string) => `d’accord le ${date}`,
      earlier: (count: number) => `Récapitulatifs remplacés (${count})`,
      loadFailed: "Les récapitulatifs n’ont pas pu être lus.",
      retry: "Réessayer",
    },
    prefill: {
      deliverable: (
        quantity: number | null,
        network: string,
        format: string,
      ) => {
        const head = quantity === null ? network : `${quantity} × ${network}`;
        return format === "" ? head : `${head}, ${format}`;
      },
      dueOn: (day: string) => `Contenu à remettre le ${day}`,
      period: (from: string | null, to: string | null) =>
        from !== null && to !== null
          ? `Du ${from} au ${to}`
          : from !== null
            ? `À partir du ${from}`
            : `Jusqu’au ${to ?? ""}`,
      reviewDelay: (delay: string) => `Relecture par la marque : ${delay}`,
      usage: (parts: readonly string[]) =>
        `Droits d’usage : ${parts.join(", ")}`,
    },
  },
  /**
   * The gestures of an agent on a thread and the addition of an agent (12 RG17 to RG25; 17b §3.4.c; modele §4, P9; L4G-08):
   * a closed reason, the consequence said before the gesture, a comment for « Autre ». French alone (D36).
   */
  threadGestures: {
    label: "Gestes sur la conversation",
    buttons: {
      pause: "Mettre en pause",
      resume: "Reprendre",
      close: "Clore",
      reopen: "Rouvrir",
      archive: "Archiver",
      addAgent: "Ajouter un agent",
    },
    titles: {
      pause: "Mettre la conversation en pause",
      resume: "Reprendre la conversation",
      close: "Clore la conversation",
      reopen: "Rouvrir la conversation",
      archive: "Archiver la conversation",
      addAgent: "Ajouter un agent à cette conversation",
    },
    consequences: {
      pause:
        "Le fil commun se ferme aux parties ; les apartés restent ouverts. Les deux parties voient un message système, jamais votre commentaire.",
      resume:
        "Le fil commun se rouvre aux parties. Un message système en informe les deux parties.",
      close:
        "Plus personne n’écrit, parties comprises. Les deux parties voient un message système. La conversation peut se rouvrir ; elle est archivée d’elle-même après 90 jours.",
      reopen:
        "La conversation redevient active et les deux parties voient un message système. L’affaire signée n’est jamais modifiée. Après une affaire signée, seuls « Nouvelle affaire » et « Autre » rouvrent le fil.",
      archive:
        "La conversation reste lisible mais plus personne n’y écrit. Aucun message n’est ajouté au fil ; rien n’est supprimé.",
      addAgent:
        "Les deux parties verront un message système nommant l’agent ajouté. On n’ajoute jamais un interlocuteur en silence.",
    },
    /** A direct exchange with INFLUXX (L4J-09): its member alone reads it, and it has no pause (12 RG151). */
    directConsequences: {
      close:
        "Plus personne n’écrit, le membre compris : il lit un message système, jamais votre commentaire. L’échange peut se rouvrir tant que le membre n’en a pas ouvert un autre ; il est archivé de lui-même après 90 jours.",
      reopen:
        "L’échange redevient actif et le membre lit un message système. Il ne se rouvre pas si le membre en a ouvert un autre entre-temps.",
      addAgent:
        "Le membre verra un message système nommant l’agent ajouté. On n’ajoute jamais un interlocuteur en silence.",
    },
    legends: {
      pause: "Motif de la pause",
      close: "Motif de la clôture",
      reopen: "Motif de la réouverture",
      addAgent: "Motif de l’ajout",
    },
    reasons: {
      pause: {
        attente_element_marque: "En attente d’un élément de la marque",
        attente_element_createur: "En attente d’un élément du créateur",
        verification_en_cours: "Vérification en cours",
        instruction_signalement: "Instruction d’un signalement",
        mediation: "Médiation",
        autre: "Autre — commentaire obligatoire",
      },
      close: {
        affaire_signee: "Affaire signée",
        refus_marque: "Refus de la marque",
        refus_createur: "Refus du créateur",
        sans_reponse: "Sans réponse",
        desaccord_budget: "Désaccord commercial",
        hors_sujet: "Hors sujet",
        ouverture_erronee: "Ouverture erronée",
        demande_traitee: "Demande traitée",
        signalement_fonde: "Signalement fondé",
        autre: "Autre — commentaire obligatoire",
      },
      reopen: {
        reprise_des_echanges: "Reprise des échanges",
        nouvelle_affaire: "Nouvelle affaire",
        cloture_erronee: "Clôture erronée",
        autre: "Autre — commentaire obligatoire",
      },
      addAgent: {
        continuite_de_service: "Continuité de service",
        reprise_de_dossier: "Reprise de dossier",
        litige_ou_contestation: "Litige ou contestation",
        controle_qualite: "Contrôle qualité",
        autre: "Autre — commentaire obligatoire",
      },
    },
    comment: "Commentaire",
    commentHelp:
      "Obligatoire pour « Autre ». Il reste interne : ni les parties ni le fil ne le montrent.",
    commentCount: (count: number, max: number) =>
      `${count} / ${max} caractères`,
    agent: {
      label: "Agent",
      placeholder: "Choisir un agent",
      loading: "Chargement des agents",
      none: "Aucun autre agent actif à ajouter.",
      failed: "La liste des agents n’a pas pu être chargée.",
      unnamed: "Agent sans prénom",
    },
    problems: {
      reasonMissing: "Choisissez un motif.",
      commentMissing: "Le commentaire est obligatoire pour « Autre ».",
      agentMissing: "Choisissez l’agent à ajouter.",
    },
    refused: {
      state_changed:
        "L’état de la conversation a changé entre-temps : rien n’a été fait. Relisez-la.",
      reopen_forbidden:
        "Une conversation dont un compte a été supprimé ne se rouvre pas.",
      already_participant: "Cet agent participe déjà à la conversation.",
      conversation_not_writable:
        "La conversation est archivée : ce geste n’est plus possible.",
      not_participant: "Vous ne participez pas à cette conversation.",
      reason_not_allowed:
        "Ce motif n’est pas accepté pour ce geste. Après une affaire signée, seuls « Nouvelle affaire » et « Autre » rouvrent le fil.",
      comment_required: "Le commentaire est obligatoire pour « Autre ».",
      agent_unavailable: "Cet agent n’est pas disponible.",
      rate: "Trop de gestes en peu de temps. Réessayez dans un instant.",
      failed: "Le geste n’a pas abouti. Rien n’a été modifié.",
    },
    done: {
      pause: "La conversation est en pause.",
      resume: "La conversation a repris.",
      close: "La conversation est close.",
      reopen: "La conversation est rouverte.",
      archive: "La conversation est archivée.",
      addAgent: "L’agent a été ajouté ; les deux parties en sont informées.",
    },
    confirmBusy: "En cours…",
    cancel: "Annuler",
  },
  /**
   * The door of the reason before any message for an agent who does not take part (12 RG55 to RG57; 17b §3.4.a; L4G-08):
   * nothing is read before the reason is chosen; « Suivi de l’affaire » is the participant's own and is not offered.
   */
  readingGate: {
    readThread: "Lire ce fil (lecture journalisée)",
    title: "Lire une conversation à laquelle vous ne participez pas",
    owner: (name: string) => `Commercial responsable : ${name}`,
    noOwner: "Commercial responsable : non nommé",
    notice:
      "Cette lecture sera enregistrée : votre nom, la date, le motif choisi, le nombre de messages affichés. Le commercial responsable ne le voit pas ; un administrateur, oui.",
    invite: "Aucun message ne s’affiche avant que le motif soit choisi.",
    legend: "Motif de lecture",
    reasons: {
      continuite_de_service:
        "Continuité de service — le responsable est absent",
      reprise_de_dossier: "Reprise de dossier — réattribution en cours",
      instruction_signalement: "Instruction d’un signalement",
      litige_ou_contestation: "Litige ou contestation",
      controle_qualite: "Contrôle qualité — revue interne d’échantillon",
      demande_rgpd: "Demande relative aux données personnelles",
      autre: "Autre — commentaire obligatoire",
    },
    /** The reason as the notice of the thread names it. */
    reasonShort: {
      continuite_de_service: "continuité de service",
      reprise_de_dossier: "reprise de dossier",
      instruction_signalement: "instruction d’un signalement",
      litige_ou_contestation: "litige ou contestation",
      controle_qualite: "contrôle qualité",
      demande_rgpd: "demande relative aux données personnelles",
      autre: "autre",
    },
    comment: "Commentaire",
    commentHelp:
      "Obligatoire pour « Autre ». Il est enregistré avec la lecture.",
    commentCount: (count: number, max: number) =>
      `${count} / ${max} caractères`,
    open: "Ouvrir le fil",
    opening: "Ouverture…",
    cancel: "Renoncer",
    problems: {
      reasonMissing: "Choisissez un motif avant d’ouvrir le fil.",
      commentMissing: "Le commentaire est obligatoire pour « Autre ».",
      refused:
        "Ce motif n’a pas été accepté : aucun message n’a été lu. Choisissez-en un autre.",
    },
  },
  /**
   * The journal of the reads of the conversations and the weekly X4 review (12 RG58 to RG61, RG134; 15 RG23; 17b §3.4.d;
   * L4G-09): who read which thread, in which space, why; never a message. Each consultation is itself journaled.
   */
  readingLog: {
    title: "Lectures de conversations",
    leadAll:
      "Toutes les lectures de conversations par les commerciaux et les administrateurs, de la plus récente à la plus ancienne.",
    leadOwn:
      "Vos lectures de conversations, de la plus récente à la plus ancienne. Le classement des agents est réservé aux administrateurs.",
    recorded: "Cette consultation est enregistrée.",
    recordedDetail:
      "Votre nom et la date de cette consultation sont inscrits au journal ; aucun message n’y figure jamais.",
    views: "Vues du journal",
    logView: "Journal",
    rankingView: "Classement sur 7 jours",
    loading: "Chargement du journal",
    loadingRanking: "Chargement du classement",
    failed: "Le journal n’a pas pu être chargé.",
    rankingFailed: "Le classement n’a pas pu être chargé.",
    rankingForbidden:
      "Le classement des agents est réservé aux administrateurs.",
    retry: "Réessayer",
    toolbar: "Filtres du journal",
    agentFilter: "Agent",
    allAgents: "Tous",
    noFirstName: "Agent sans prénom",
    empty: "Aucune lecture au journal.",
    emptyFiltered: "Aucune lecture pour ce filtre.",
    table: "Journal des lectures de conversations",
    columns: {
      agent: "Agent",
      role: "Rôle",
      date: "Date",
      conversation: "Conversation",
      channel: "Espace",
      reason: "Motif",
      participant: "Participant",
      surface: "Écran d’origine",
      messages: "Messages",
    },
    conversation: (id: string) => `Fil ${id.slice(0, 8)}`,
    conversationLink: (id: string) => `Ouvrir le fil ${id.slice(0, 8)}`,
    yes: "Oui",
    no: "Non",
    comment: (text: string) => `« ${text} »`,
    reasons: {
      suivi_de_l_affaire: "Suivi de l’affaire",
      continuite_de_service: "Continuité de service",
      reprise_de_dossier: "Reprise de dossier",
      instruction_signalement: "Instruction d’un signalement",
      litige_ou_contestation: "Litige ou contestation",
      controle_qualite: "Contrôle qualité",
      demande_rgpd: "Demande relative aux données personnelles",
      incident_de_securite: "Incident de sécurité",
      autre: "Autre",
    } as Readonly<Record<string, string>>,
    surfaces: {
      backoffice_conversations: "Conversations",
      backoffice_introduction: "Mise en relation",
      backoffice_account: "Fiche inscrit",
      backoffice_deal: "Affaire",
      backoffice_reports: "Signalements",
    } as Readonly<Record<string, string>>,
    pager: {
      label: "Pages du journal",
      previous: "Page précédente",
      next: "Page suivante",
      summary: (page: number) => `Page ${page}`,
    },
    ranking: {
      lead: (days: number) =>
        `Les agents par nombre de conversations distinctes lues sur ${days} jours, tous espaces confondus. Revue hebdomadaire des administrateurs.`,
      table: "Classement des agents par conversations lues",
      empty: "Aucune lecture sur la période.",
      columns: {
        agent: "Agent",
        conversations: "Conversations distinctes",
        sessions: "Ouvertures",
        pages: "Pages lues",
        outside: "Hors participation",
        last: "Dernière lecture",
      },
      apartsTitle: "Apartés lus par un non-participant",
      apartsLead:
        "Les lectures d’un espace privé d’une conversation à laquelle l’agent ne participe pas, avec leur motif.",
      apartsTable: "Apartés lus par un non-participant",
      apartsEmpty: "Aucun aparté lu par un non-participant sur la période.",
      apartsColumns: {
        agent: "Agent",
        conversations: "Conversations",
        reads: "Lectures",
        reasons: "Motifs",
      },
      reasonCount: (reason: string, count: number) => `${reason} (${count})`,
      seeReads: (name: string) => `Voir les lectures de ${name}`,
    },
  },
} as const;
