/*
 * mise-en-relation-store.js — « serveur » simulé de la maquette de la mise en relation (Lot 4B), sans dépendance.
 * Le serveur est le seul à connaître toutes les demandes. Chaque écran reçoit une PROJECTION de son rôle :
 * ce qui n'est pas projeté n'existe pas pour lui (un canal interdit répond comme un canal absent : null).
 * Règles tenues ici : l'autre partie ne voit rien avant la validation d'un commercial (13 RG61, D45), l'état
 * « en file » et l'état « en cours d'examen » portent le même libellé (11 RG72), aucune clôture n'est
 * attribuée à la marque (RG77, RG94), le motif d'un refus de partie ne sort jamais (13 RG88), aucun
 * montant, aucun taux, aucune coordonnée (D46, D48, D78).
 * Les opérations rejouables circulent entre cadres par le pont (?pont) : chaque cadre applique ses propres droits.
 */
(function () {
  "use strict";
  var MIN = 6e4, H = 36e5, D = 24 * H;
  function at(d, h, m) { return new Date(2026, 11, d, h || 9, m || 0).getTime(); }
  var clock = at(17, 15, 10);

  var CGU = { v: "3", date: "2 novembre 2026" };
  var AGENT = { id: "camille", name: "Camille Durand", short: "Camille D.", ini: "CD" };
  var BRANDS = {
    nike: { id: "nike", name: "Nike", ini: "N", who: "Sarah Lemoine" }, azur: { id: "azur", name: "Maison Azur", ini: "MA" },
    tea: { id: "tea", name: "Terre & Thé", ini: "TT" }, velo: { id: "velo", name: "Vélo Urbain", ini: "VU" }, kin: { id: "kin", name: "Kintsugi Studio", ini: "KS" }
  };
  var CAMPS = {
    course: { id: "course", brand: "nike", name: "Reprendre la course", network: "YouTube", formats: ["YouTube, vidéo", "YouTube, Short"], deliver: "1 vidéo de 8 à 12 min et 2 Shorts", period: "Publication du 12 au 25 janvier 2027", deadline: "31 décembre 2026" },
    nuit: { id: "nuit", brand: "nike", name: "Courir la nuit", network: "Instagram", formats: ["Instagram, Reel", "Instagram, Story"], deliver: "3 Reels et 6 Stories", period: "Publication en février 2027", deadline: "15 janvier 2027" },
    baume: { id: "baume", brand: "azur", name: "Baume solaire minéral", network: "Instagram", formats: ["Instagram, Reel"], deliver: "2 Reels", period: "Publication en mars 2027", deadline: "10 janvier 2027" },
    printemps: { id: "printemps", brand: "tea", name: "Thés de printemps", network: "TikTok", formats: ["TikTok, vidéo"], deliver: "4 vidéos", period: "Publication en avril 2027", deadline: "20 janvier 2027" },
    boulot: { id: "boulot", brand: "velo", name: "Au boulot à vélo", network: "YouTube", formats: ["YouTube, vidéo"], deliver: "1 vidéo de 6 à 10 min", period: "Publication en janvier 2027", deadline: "5 janvier 2027" },
    kin: { id: "kin", brand: "kin", name: "Atelier de réparation", network: "Instagram", formats: ["Instagram, Reel"], deliver: "2 Reels", period: "Publication en décembre 2026", deadline: "1 décembre 2026" }
  };
  /* Profils anonymisés : la marque ne reçoit que l'alias et des tranches (D61). Le nom ne sort qu'à l'ouverture. */
  var CREATORS = {
    lina: { id: "lina", alias: "7K3M", name: "Lina Foulée", ini: "LF", line: "Course à pied · YouTube", reach: "50 à 100 k abonnés", rhythm: "1 vidéo par semaine", comments: "200 à 500 commentaires par vidéo" },
    q2x8: { id: "q2x8", alias: "2QX8", name: "Inès Marchal", ini: "IM", line: "Course à pied · Instagram", reach: "10 à 50 k abonnés", rhythm: "4 publications par semaine", comments: "50 à 100 commentaires par publication" },
    b40t: { id: "b40t", alias: "B40T", name: "Théo Brassac", ini: "TB", line: "Sport urbain · YouTube", reach: "100 à 500 k abonnés", rhythm: "2 vidéos par semaine", comments: "500 à 1 000 commentaires par vidéo" },
    z91q: { id: "z91q", alias: "91ZQ", name: "Maya Roux", ini: "MR", line: "Trail · Instagram", reach: "10 à 50 k abonnés", rhythm: "5 publications par semaine", comments: "100 à 200 commentaires par publication" },
    h5n2: { id: "h5n2", alias: "5HN2", name: "Jules Cartier", ini: "JC", line: "Course à pied · TikTok", reach: "50 à 100 k abonnés", rhythm: "1 vidéo par jour", comments: "100 à 200 commentaires par vidéo" },
    k9d1: { id: "k9d1", alias: "K9D1", name: "Salomé Ferrand", ini: "SF", line: "Fitness · Instagram", reach: "1 à 10 k abonnés", rhythm: "3 publications par semaine", comments: "20 à 50 commentaires par publication" },
    t3vw: { id: "t3vw", alias: "T3VW", name: "Noah Lambert", ini: "NL", line: "Trail · YouTube", reach: "10 à 50 k abonnés", rhythm: "1 vidéo par semaine", comments: "50 à 100 commentaires par vidéo" },
    r8cf: { id: "r8cf", alias: "R8CF", name: "Éva Morel", ini: "EM", line: "Marche nordique · Instagram", reach: "1 à 10 k abonnés", rhythm: "2 publications par semaine", comments: "20 à 50 commentaires par publication" },
    w6pa: { id: "w6pa", alias: "W6PA", name: "Hugo Besson", ini: "HB", line: "Course à pied · YouTube", reach: "10 à 50 k abonnés", rhythm: "1 vidéo par semaine", comments: "50 à 100 commentaires par vidéo" }
  };
  /* Listes fermées : 13 RG83 (liste A, demande de contact), 11 RG92 (candidature), 13 RG87 (liste B, refus d'une partie). Libellés à valider. */
  var REASONS_A = [
    ["off_brief", "Hors brief", "Ce créateur ne correspond pas à ce que vous décrivez.", true],
    ["motive_insufficient", "Motif insuffisant", "Votre motif ne nous permet pas de préparer la mise en relation. Dites-nous ce que vous attendez de ce créateur.", true],
    ["contact_details_in_text", "Coordonnée dans le texte", "Votre message contient une adresse, un numéro ou un lien. Les échanges avec le créateur se font dans INFLUXX, une fois la mise en relation ouverte.", true],
    ["campaign_closed", "Campagne fermée", "La campagne rattachée n'est plus ouverte.", true],
    ["creator_unavailable", "Créateur indisponible", "Ce créateur n'est pas disponible pour cette demande.", false],
    ["duplicate", "Doublon", "Une mise en relation est déjà en cours avec ce créateur.", false]
  ];
  var REASONS_APP = [
    ["off_topic", "Hors sujet", "Votre candidature ne répond pas au brief de cette campagne.", true],
    ["contact_details_in_text", "Coordonnée dans le texte", "Votre candidature contient une adresse, un numéro ou un lien. Les échanges avec la marque se font dans INFLUXX, une fois la mise en relation ouverte.", true],
    ["motivation_short", "Motivation trop courte", "Votre motivation ne permet pas à la marque de comprendre ce que vous proposez.", true],
    ["formats_mismatch", "Formats incohérents", "Les formats proposés ne correspondent pas à ceux de votre profil.", true],
    ["stale_figures", "Chiffres périmés", "Vos chiffres datent de plus de 90 jours : mettez-les à jour avant de candidater.", true],
    ["audience_mismatch", "Audience incompatible", "Votre audience ne correspond pas au ciblage de cette campagne.", false],
    ["duplicate", "Doublon", "Une mise en relation est déjà en cours sur cette campagne.", false]
  ];
  var REASONS_B = [
    ["not_available", "Je ne suis pas disponible"], ["not_relevant", "Cela ne correspond pas à ce que je cherche"],
    ["terms_not_suitable", "Les conditions annoncées ne me conviennent pas"], ["pre_existing_relationship", "Nous travaillons déjà ensemble."],
    ["no_longer_interested", "Je ne suis plus intéressé(e)"], ["other", "Autre raison"]
  ];
  function reasonOf(list, code) { return list.filter(function (r) { return r[0] === code; })[0]; }

  var P1 = 10, P5 = 10;          /* plafonds : candidatures actives du créateur, demandes en file de la marque (11 RG61, l4b modele) */
  var E = {}, order = [], seq = 130, listeners = [], bridge = null;
  var flags = { late: false, capped: false, unpublished: false };
  var drafts = {};               /* brouillons : locaux au cadre du créateur, jamais une entrée de file ni un compteur */

  function mk(id, o) {
    var e = { id: id, origin: "contact_request", brand: "nike", creator: "lina", campaign: null, motive: "", shown: "", status: "pending_review", at: clock, by: null,
      ref: "MER-2026-" + String(o.n || 0).padStart(6, "0"), acc: { brand: false, creator: false }, accAt: {}, exposed: false, reason: null, declReason: null, closedCause: null, openAt: null, valAt: null, endAt: null };
    for (var k in o) e[k] = o[k];
    if (e.origin === "contact_request") e.acc.brand = true;
    if (e.origin === "application") e.acc.creator = true;
    E[id] = e; order.push(id); return e;
  }
  function seed() {
    E = {}; order = []; seq = 130; drafts = {}; flags.late = false; flags.capped = false; flags.unpublished = false; clock = at(17, 15, 10);
    /* Côté marque (Nike) */
    mk("e1", { n: 119, creator: "h5n2", campaign: "course", motive: "Nous cherchons une voix crédible sur la reprise de la course après une pause, ton accessible.", at: at(15, 9, 30), status: "in_review", by: AGENT.short });
    mk("e2", { n: 120, creator: "k9d1", motive: "Son univers fitness nous intéresse pour la prochaine saison.", at: at(17, 11, 20) });
    mk("e3", { n: 117, origin: "application", creator: "q2x8", campaign: "course", motive: "Je cours depuis six ans et je documente chaque reprise après blessure : mon audience attend ce sujet.", shown: "Coureuse régulière, elle documente la reprise après blessure auprès d'une communauté engagée.", at: at(14, 10, 5), status: "approved", exposed: true, valAt: at(16, 10, 40), by: AGENT.short });
    mk("e4", { n: 116, origin: "proposal", creator: "b40t", campaign: "nuit", motive: "", shown: "INFLUXX vous propose ce créateur : son format urbain, tourné de nuit, correspond à votre brief.", at: at(14, 16, 0), status: "approved", exposed: true, valAt: at(15, 9, 50), by: AGENT.short, acc: { brand: true, creator: false }, accAt: { brand: at(16, 14, 5) } });
    mk("e5", { n: 112, creator: "z91q", campaign: "course", motive: "Son trail du week-end colle à l'esprit de la campagne.", shown: "Trailleuse suivie pour ses sorties longues.", at: at(8, 9, 0), status: "opened", exposed: true, valAt: at(9, 11, 0), openAt: at(10, 16, 20), by: AGENT.short, acc: { brand: true, creator: true } });
    mk("e6", { n: 114, creator: "t3vw", campaign: "nuit", motive: "Un profil à regarder.", at: at(11, 9, 15), status: "rejected", reason: "motive_insufficient", by: AGENT.short });
    mk("e7", { n: 113, creator: "r8cf", motive: "Marche nordique et bien-être : un angle différent pour nous.", shown: "Une marque de running souhaite vous rencontrer.", at: at(9, 14, 0), status: "declined", exposed: true, valAt: at(10, 9, 0), declReason: "pre_existing_relationship", by: AGENT.short });
    mk("e8", { n: 115, creator: "w6pa", campaign: "course", motive: "Test d'un format long.", at: at(10, 10, 0), status: "withdrawn", endAt: at(10, 15, 30) });
    mk("e9", { n: 111, creator: "k9d1", campaign: "nuit", motive: "Reels de nuit, première idée.", shown: "Une marque de running souhaite vous rencontrer.", at: at(1, 9, 0), status: "expired", exposed: true, valAt: at(2, 9, 0), endAt: at(9, 9, 0), by: AGENT.short });
    /* Côté créateur (Lina) : ses candidatures, aucune n'est visible de la marque avant validation */
    mk("a1", { n: 108, origin: "application", brand: "azur", campaign: "baume", motive: "Le baume minéral correspond à ma routine de sortie, je le montre déjà dans mes stories.", at: at(16, 18, 30) });
    mk("a2", { n: 109, origin: "application", brand: "tea", campaign: "printemps", motive: "Je prépare une série de recettes de thé glacé pour le printemps.", at: at(17, 8, 10), status: "in_review", by: AGENT.short });
    mk("a3", { n: 106, origin: "application", brand: "velo", campaign: "boulot", motive: "Je fais déjà mes trajets à vélo et je les filme.", shown: "Elle filme ses trajets quotidiens à vélo.", at: at(12, 9, 0), status: "approved", exposed: true, valAt: at(14, 9, 30), by: AGENT.short });
    mk("a4", { n: 118, origin: "application", brand: "kin", campaign: "kin", motive: "J'ai réparé mes baskets avec leur méthode.", shown: "Une créatrice qui répare ses équipements.", at: at(2, 10, 0), status: "opened", exposed: true, valAt: at(3, 10, 0), openAt: at(4, 12, 0), by: AGENT.short, acc: { brand: true, creator: true } });
    mk("a5", { n: 110, origin: "application", brand: "azur", campaign: "baume", motive: "Je suis disponible.", at: at(8, 9, 0), status: "rejected", reason: "motivation_short", by: AGENT.short });
    mk("a6", { n: 107, origin: "application", brand: "tea", campaign: "printemps", motive: "Idée de série, retirée pour cause d'agenda.", at: at(9, 9, 0), status: "withdrawn", endAt: at(9, 17, 0) });
    mk("a7", { n: 105, origin: "application", brand: "velo", campaign: "boulot", motive: "Première version, avant clôture.", at: at(1, 9, 0), status: "expired", closedCause: "La date limite de candidature est passée.", endAt: at(5, 0, 0) });
    mk("i1", { n: 121, brand: "azur", creator: "lina", campaign: null, motive: "Son univers sport et nature correspond à notre gamme.", shown: "Une marque de soins naturels souhaite vous rencontrer, hors campagne précise.", at: at(15, 10, 0), status: "approved", exposed: true, valAt: at(16, 16, 0), by: AGENT.short });
    drafts.lina ={ nuit: { motivation: "Je cours de nuit depuis deux ans et", concept: "", formats: [], at: at(17, 9, 40) } };
  }
  seed();

  /* ---------- Règles ---------- */
  function isLate(e) { return (e.status === "pending_review" || e.status === "in_review") && (flags.late || clock - e.at > D); }
  function live(e) { return e.status === "pending_review" || e.status === "in_review" || (e.status === "approved"); }
  function initiator(e) { return e.origin === "contact_request" ? "brand" : e.origin === "application" ? "creator" : "agent"; }
  function seenBy(role, e) {                       /* qui voit quoi : le non-initiateur ne voit rien avant la validation */
    if (role === "agent") return true;
    if (role === "brand") return e.brand === "nike" && (initiator(e) === "brand" || e.exposed);
    return e.creator === "lina" && (initiator(e) === "creator" || e.exposed);
  }
  function needs(e, who) { return e.status === "approved" && !e.acc[who]; }

  function stateFor(role, e) {                      /* un seul calcul d'état par rôle, jamais côté interface */
    var me = role === "brand" ? "brand" : "creator", ini = initiator(e) === me;
    var s = e.status;
    if (s === "pending_review" || s === "in_review") return isLate(e) ? "late" : "review";
    if (s === "approved") return needs(e, me) ? "respond" : "waiting";
    if (s === "opened") return "opened";
    if (s === "rejected") return "refused";
    if (s === "declined") return "declined";
    if (s === "withdrawn") return ini ? "withdrawn" : "closed";
    return e.closedCause && ini ? "closed" : "closed";
  }

  /* ---------- Projections ---------- */
  function party(role, e) {                         /* l'autre partie, dans son état de visibilité (13 RG61) */
    if (role === "brand") { var c = CREATORS[e.creator]; var open = e.status === "opened"; return open ? { name: c.name, alias: c.alias, ini: c.ini, line: c.line, reach: c.reach, rhythm: c.rhythm, comments: c.comments, revealed: true } : { name: null, alias: c.alias, ini: c.alias.slice(0, 2), line: c.line, reach: c.reach, rhythm: c.rhythm, comments: c.comments, revealed: false }; }
    var b = BRANDS[e.brand]; return { name: b.name, ini: b.ini, revealed: true, brand: b.id };
  }
  function row(role, e) {
    var s = stateFor(role, e), camp = e.campaign ? CAMPS[e.campaign] : null, ini = initiator(e);
    var r = reasonOf(e.origin === "application" ? REASONS_APP : REASONS_A, e.reason);
    var msg = role === "agent" || !r ? null : { text: r[2], fixable: r[3] };
    var o = { id: e.id, ref: e.ref, origin: e.origin, state: s, at: e.at, campaign: camp && { id: camp.id, name: camp.name, brand: BRANDS[camp.brand].name }, party: party(role, e), agent: AGENT, by: e.by,
      motive: ini === (role === "brand" ? "brand" : "creator") ? e.motive : e.shown, own: ini === (role === "brand" ? "brand" : "creator"), msg: msg,
      endAt: e.endAt, valAt: e.valAt, openAt: e.openAt, accAt: e.accAt[role === "brand" ? "brand" : "creator"], closedCause: e.closedCause, convo: e.status === "opened" };
    if (role === "creator") o.brandObj = BRANDS[e.brand];
    if (s === "review" || s === "late") o.canWithdraw = ini === (role === "brand" ? "brand" : "creator");
    if (s === "respond" || s === "waiting") o.canWithdraw = false;
    if (role !== "agent" && e.status === "declined") o.msg = { text: "INFLUXX n'a pas pu ouvrir cette mise en relation." };   /* RG88 : rien d'autre, aux deux parties */
    return o;
  }
  function countCreator() { return order.filter(function (id) { var e = E[id]; return e.creator === "lina" && e.origin === "application" && live(e); }).length + (flags.capped ? 100 : 0); }
  function countBrand() { return order.filter(function (id) { var e = E[id]; return e.brand === "nike" && initiator(e) === "brand" && (e.status === "pending_review" || e.status === "in_review"); }).length + (flags.capped ? 100 : 0); }
  function pair(creatorId) {                         /* read_pair_state : brand_unpublished > open > requested > available */
    if (flags.unpublished) return { state: "brand_unpublished" };
    var best = null;
    order.forEach(function (id) { var e = E[id]; if (e.brand !== "nike" || e.creator !== creatorId || !seenBy("brand", e)) return; if (e.status === "opened") best = best && best.state === "open" ? best : { state: "open", ref: e.ref, id: e.id }; else if ((e.status === "pending_review" || e.status === "in_review" || e.status === "approved") && (!best || best.state !== "open")) best = { state: "requested", at: e.at, id: e.id }; });
    return best || { state: "available" };
  }

  var API = {
    brand: {
      requests: function () { return order.map(function (id) { return E[id]; }).filter(function (e) { return seenBy("brand", e); }).sort(function (a, b) { return b.at - a.at; }).map(function (e) { return row("brand", e); }); },
      get: function (id) { var e = E[id]; return e && seenBy("brand", e) ? row("brand", e) : null; },
      pair: pair, creator: function (id) { var c = CREATORS[id]; return c && { alias: c.alias, line: c.line, reach: c.reach, rhythm: c.rhythm, comments: c.comments }; },
      campaigns: function (creatorId) { return ["course", "nuit"].map(function (k) { var c = CAMPS[k]; var busy = order.some(function (id) { var e = E[id]; return e.brand === "nike" && e.creator === creatorId && e.campaign === k && (live(e) || e.status === "opened"); }); return { id: k, name: c.name, busy: busy }; }); },
      counters: function () { return { queued: countBrand(), cap: P5 }; }
    },
    creator: {
      apps: function () { return order.map(function (id) { return E[id]; }).filter(function (e) { return e.creator === "lina" && e.origin === "application"; }).sort(function (a, b) { return b.at - a.at; }).map(function (e) { return row("creator", e); }); },
      invites: function () { return order.map(function (id) { return E[id]; }).filter(function (e) { return e.origin !== "application" && seenBy("creator", e); }).sort(function (a, b) { return (b.valAt || 0) - (a.valAt || 0); }).map(function (e) { return row("creator", e); }); },
      get: function (id) { var e = E[id]; return e && seenBy("creator", e) ? row("creator", e) : null; },
      camp: function (id) { var c = CAMPS[id]; return c && { id: c.id, name: c.name, brand: BRANDS[c.brand], formats: c.formats, deliver: c.deliver, period: c.period, deadline: c.deadline, network: c.network }; },
      mine: function (campId) { var e = order.map(function (id) { return E[id]; }).filter(function (e) { return e.creator === "lina" && e.origin === "application" && e.campaign === campId && live(e); })[0]; return e ? { id: e.id } : null; },
      counters: function () { return { used: countCreator(), limit: P1 }; },
      draft: function (k) { return drafts.lina && drafts.lina[k] || null; },
      allDrafts: function () { return Object.keys(drafts.lina || {}).map(function (k) { var c = CAMPS[k], d = drafts.lina[k]; return { campaign: { id: k, name: c.name, brand: BRANDS[c.brand].name }, at: d.at }; }); },
      saveDraft: function (k, d) { drafts.lina = drafts.lina || {}; drafts.lina[k] = { motivation: d.motivation, concept: d.concept, formats: d.formats, at: clock }; },
      dropDraft: function (k) { if (drafts.lina) delete drafts.lina[k]; }
    },
    agent: {
      queue: function () { return order.map(function (id) { return E[id]; }).sort(function (a, b) { return a.at - b.at; }).map(function (e) {
        var c = CREATORS[e.creator], r = row("agent", e); r.state = e.status === "pending_review" || e.status === "in_review" ? (isLate(e) ? "late" : e.status) : e.status; r.brandName = BRANDS[e.brand].name; r.creatorName = c.name; r.alias = c.alias; r.ini = initiator(e); r.motiveRaw = e.motive; r.shownRaw = e.shown; r.reasonCode = e.reason; r.declCode = e.declReason; r.acc = e.acc; r.late = isLate(e); r.raw = e.status; r.exposed = e.exposed; r.reasons = e.origin === "application" ? REASONS_APP : REASONS_A; return r; }); }
    }
  };
  function connect(role) { return API[role] || null; }

  /* ---------- Opérations ---------- */
  function apply(op) {
    var e = op.id && E[op.id];
    if (op.at && op.at > clock) clock = op.at;
    if (op.t === "submit") { E[op.e.id] = op.e; order.push(op.e.id); if (op.e.n >= seq) seq = op.e.n + 1; }
    else if (op.t === "late") flags.late = !!op.on;
    else if (op.t === "flag") flags[op.k] = !!op.on;
    else if (e) {
      if (op.t === "take") { if (e.status === "pending_review") { e.status = "in_review"; e.by = AGENT.short; } }
      else if (op.t === "validate") { e.status = "approved"; e.exposed = true; e.valAt = op.at; e.shown = op.shown; e.by = AGENT.short; if (e.origin === "proposal") e.acc = { brand: false, creator: false }; }
      else if (op.t === "refuse") { e.status = "rejected"; e.reason = op.reason; e.by = AGENT.short; }
      else if (op.t === "withdraw") { e.status = "withdrawn"; e.endAt = op.at; }
      else if (op.t === "accept") { e.acc[op.who] = true; e.accAt[op.who] = op.at; if (e.acc.brand && e.acc.creator) { e.status = "opened"; e.openAt = op.at; } }
      else if (op.t === "decline") { e.status = "declined"; e.declReason = op.reason; e.endAt = op.at; }
    }
    listeners.forEach(function (f) { f(op); });
  }
  function commit(op) { op.at = clock + 3 * MIN; apply(op); if (bridge) bridge(op); return op; }
  function newEntry(o) {
    var n = seq; var e = { id: "n" + n, n: n, ref: "MER-2026-" + String(n).padStart(6, "0"), origin: o.origin, brand: o.brand, creator: o.creator, campaign: o.campaign || null, motive: o.motive, shown: "", status: "pending_review", at: clock + 3 * MIN, by: null,
      acc: { brand: o.origin === "contact_request", creator: o.origin === "application" }, accAt: {}, exposed: false, reason: null, declReason: null, closedCause: null, openAt: null, valAt: null, endAt: null };
    return e;
  }

  window.MER = {
    connect: connect, commit: commit, receive: apply, on: function (f) { listeners.push(f); }, setBridge: function (f) { bridge = f; },
    now: function () { return clock; }, flags: flags, reset: function () { seed(); listeners.forEach(function (f) { f({ t: "reset" }); }); },
    newEntry: newEntry, CGU: CGU, AGENT: AGENT, BRANDS: BRANDS, LIMITS: { p1: P1, p5: P5 },
    REASONS_A: REASONS_A, REASONS_APP: REASONS_APP, REASONS_B: REASONS_B, creators: CREATORS
  };
})();
