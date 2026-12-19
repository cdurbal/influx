/*
 * messagerie.js — interface de la maquette de messagerie (Lot 4), sans dépendance.
 * Elle ne connaît que l'API de messagerie-store.js : elle ne peut pas afficher ce qu'elle n'a pas reçu.
 * Adresse : #<rôle>/<conversation>/<canal>, ex. #commercial/c123/marque, #marque/c123/prive.
 * Cadres : ?cadre masque le bandeau ; ?pont relie trois cadres (démonstration simultanée).
 */
(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var ic = function (n, c) { return '<svg class="i ' + (c || "i--sm") + '" aria-hidden="true"><use href="#i-' + n + '"/></svg>'; };
  var qs = location.search, EMBED = /cadre/.test(qs), BRIDGE = /pont/.test(qs);

  var SESSIONS = { commercial: { role: "agent", id: "camille" }, marque: { role: "brand", id: "nike" }, createur: { role: "creator", id: "lina" } };
  var MAIL = { marque: "sarah.lemoine@example.test", createur: "lina.foulee@example.test" };
  var STATE = { ouverte: ["Nouvelle", "sparkles", "info"], active: ["En discussion", "message-square", ""], pause: ["En pause", "pause", "warning"], close: ["Terminée", "circle-check", ""], archivee: ["Archivée", "archive", ""] };
  var STAGES = { open: "Ouverte", negotiating: "Négociation", contract_sent: "Contrat envoyé", signed: "Signée", commission_invoiced: "Commission facturée", commission_received: "Commission reçue", stalled: "En sommeil", lost: "Perdue" };
  var REASONS = { pause: ["Calendrier à redéfinir", "Budget à réexaminer", "Attente d'une décision interne", "Médiation en cours"], close: ["Affaire signée", "Refus de la marque", "Refus du créateur", "Sans réponse", "Désaccord sur le budget", "Hors sujet"] };
  var EMOJI = ["👍", "🙏", "👏", "🙂", "😄", "🎉", "🔥", "💡", "✅", "📅", "🎬", "📸", "🏃", "💚", "👀", "🤝"];
  var DOCS = [["Brief", "brief", "Image, 0,9 Mo"], ["Moodboard", "track", "Image, 2,4 Mo"], ["Exemple de contenu", "night", "Image, 3,0 Mo"], ["Planning", "board", "Image, 1,1 Mo"]];

  var S = { role: "commercial", api: null, conv: null, ch: null, q: "", filter: "toutes", group: "date", panel: null, drafts: {}, docs: {}, newFrom: null, fresh: {}, warn: null, dir: 0 };
  var app = $("#app");

  /* ---------- Dates ---------- */
  var DAY = 864e5;
  function day0(x) { var d = new Date(x); d.setHours(0, 0, 0, 0); return d.getTime(); }
  function two(x) { return String(x).padStart(2, "0"); }
  function hour(x) { var d = new Date(x); return d.getHours() + " h " + two(d.getMinutes()); }
  function dayName(x, long) {
    var n = Math.round((day0(MSG.now()) - day0(x)) / DAY);
    if (n === 0) return "Aujourd'hui"; if (n === 1) return "Hier";
    if (n < 7) return cap(new Date(x).toLocaleDateString("fr-FR", long ? { weekday: "long", day: "numeric", month: "long" } : { weekday: "short" }));
    return new Date(x).toLocaleDateString("fr-FR", { day: "numeric", month: long ? "long" : "short" });
  }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function shortTime(x) { return day0(x) === day0(MSG.now()) ? hour(x) : dayName(x); }
  function ago(x) { var m = Math.max(1, Math.round((MSG.now() - x) / 6e4)); if (m < 60) return m + " min"; if (m < 1440) return Math.floor(m / 60) + " h"; return Math.floor(m / 1440) + " j"; }

  /* ---------- Petites pièces ---------- */
  function av(p, cls) { return '<span class="av av--' + p.side + (p.hue ? " av--h" + p.hue : "") + (cls ? " " + cls : "") + '" aria-hidden="true">' + esc(p.ini) + "</span>"; }
  function duo(list, cls) { return '<span class="duo ' + (cls || "") + '">' + list.map(function (p) { return av(list.length > 1 && p.mini ? { side: p.side, ini: p.mini } : p); }).join("") + "</span>"; }
  function badge(c) {
    var s = STATE[c.state]; return '<span class="badge' + (s[2] ? " badge--" + s[2] : "") + '">' + ic(s[1], "") + s[0] + "</span>";
  }
  function isAgent() { return S.role === "commercial"; }
  function other(c) { return S.role === "marque" ? c.creator : c.brand; }
  function title(c) {
    if (c.kind === "direct") return isAgent() ? (c.brand || c.creator).name : "INFLUXX";
    return isAgent() ? c.brand.name + " et " + c.creator.name : other(c).name;
  }
  function subtitle(c) { return c.kind === "direct" ? c.subject : c.campaign.name; }
  /* Ce que chaque canal dit de son public, au même endroit pour tous les écrans. */
  function room(c, key) {
    if (key === "direct") { var p = isAgent() ? (c.brand || c.creator) : c.agent; return { priv: false, readers: [p], out: null, tab: p.name, line: "Lu par " + name(p) + ".", send: "Envoyer", ph: "Écrire à " + name(p) + "…" }; }
    if (key === "commun") {
      var r = isAgent() ? [c.brand, c.creator] : [other(c), c.agent];
      return { priv: false, readers: r, out: null, tab: "À trois", line: "Lu par " + name(r[0]) + " et " + name(r[1]) + ".", send: "Envoyer", ph: "Écrire à " + name(r[0]) + " et " + name(r[1]) + "…" };
    }
    var who = key === "marque" ? c.brand : key === "createur" ? c.creator : c.agent, out = key === "marque" ? c.creator : key === "createur" ? c.brand : other(c);
    return { priv: true, readers: [who], out: out, tab: key === "prive" ? "INFLUXX" : who.name, line: "Lu par " + name(who) + ". " + out.name + " ne le verra pas.", send: key === "prive" ? "Envoyer en privé" : "Envoyer à " + who.name, ph: "Écrire en privé à " + name(who) + "…",
      banner: "Échange privé avec " + (key === "prive" ? "INFLUXX" : who.name) + ". " + out.name + " n'y a pas accès." };
  }
  function name(p) { return p.side === "agent" ? p.name + " — INFLUXX" : p.name; }
  function dk(id, key) { return S.role + "|" + id + "|" + key; }
  function link(id, key) { return "#" + S.role + "/" + id + "/" + key; }
  function sysText(code, c) {
    var a = c.agent.name + " — INFLUXX";
    return { opened: ["sparkles", c.kind === "direct" ? "Conversation ouverte" : "Mise en relation ouverte. " + a + " suit cette conversation."], paused: ["pause", "Conversation mise en pause par " + a], resumed: ["play", "Conversation reprise par " + a], closed: ["circle-check", "Conversation clôturée par INFLUXX"], reopened: ["play", "Conversation rouverte par " + a], archived: ["archive", "Conversation archivée"], "recap.agreed": ["handshake", c.kind === "direct" ? "" : "Récapitulatif accepté par " + c.brand.name + " et " + c.creator.name] }[code];
  }
  function preview(m, c) {
    if (!m) return "Aucun message";
    if (m.from === "system") return sysText(m.code, c)[1];
    var who = m.from === S.api.session.role ? "Vous" : m.from === "agent" ? c.agent.name : c[m.from].name;
    return who + " : " + (m.doc ? m.doc.label : m.recap ? "Récapitulatif" : m.text);
  }

  /* ---------- Images fictives des documents ---------- */
  function art(k) {
    var a = { track: '<rect width="320" height="200" fill="#b5523a"/><g fill="none" stroke="#f3d9c8" stroke-width="2"><rect x="30" y="-60" width="420" height="200" rx="100"/><rect x="54" y="-36" width="372" height="152" rx="76"/><rect x="6" y="-84" width="468" height="248" rx="124"/><rect x="-18" y="-108" width="516" height="296" rx="148"/></g><path d="M0 200 L120 120 L160 150 L90 200Z" fill="#00000030"/><circle cx="118" cy="112" r="6" fill="#1f2a26"/><path d="M118 118 l-3 18 10 12 M115 136 l-9 10 M118 122 l12 7 M117 122 l-11 5" stroke="#1f2a26" stroke-width="4" fill="none" stroke-linecap="round"/>',
      night: '<rect width="320" height="200" fill="#10182b"/><g fill="#1d2945"><rect x="10" y="60" width="50" height="140"/><rect x="70" y="30" width="40" height="170"/><rect x="120" y="80" width="60" height="120"/><rect x="200" y="45" width="46" height="155"/><rect x="256" y="90" width="54" height="110"/></g><g fill="#f2c879"><rect x="20" y="76" width="6" height="8"/><rect x="38" y="100" width="6" height="8"/><rect x="82" y="48" width="6" height="8"/><rect x="214" y="66" width="6" height="8"/><rect x="230" y="96" width="6" height="8"/><rect x="270" y="112" width="6" height="8"/></g><path d="M0 178 H320" stroke="#8fe0c0" stroke-width="3"/>',
      board: '<rect width="320" height="200" fill="#e9e4d8"/><g fill="#fff"><rect x="16" y="18" width="88" height="62" rx="4"/><rect x="116" y="18" width="88" height="62" rx="4"/><rect x="216" y="18" width="88" height="62" rx="4"/><rect x="16" y="108" width="88" height="62" rx="4"/><rect x="116" y="108" width="88" height="62" rx="4"/><rect x="216" y="108" width="88" height="62" rx="4"/></g><g fill="#c9603f"><circle cx="46" cy="44" r="10"/><path d="M128 70 l24-30 18 20 12-12 12 22z"/><rect x="232" y="34" width="56" height="30" rx="2"/></g><g fill="#3d6b5c"><path d="M24 160 q36-50 72 0z"/><circle cx="160" cy="138" r="16"/><path d="M228 160 h64 l-20-34 -14 18 -10-10z"/></g><g fill="#b9b2a2"><rect x="16" y="86" width="60" height="5"/><rect x="116" y="86" width="72" height="5"/><rect x="216" y="86" width="50" height="5"/><rect x="16" y="176" width="70" height="5"/><rect x="116" y="176" width="48" height="5"/><rect x="216" y="176" width="66" height="5"/></g>',
      brief: '<rect width="320" height="200" fill="#f5f3ee"/><rect x="28" y="26" width="120" height="14" fill="#1f2a26"/><g fill="#c7c2b6"><rect x="28" y="56" width="264" height="6"/><rect x="28" y="70" width="240" height="6"/><rect x="28" y="84" width="252" height="6"/><rect x="28" y="112" width="180" height="6"/><rect x="28" y="126" width="210" height="6"/><rect x="28" y="140" width="150" height="6"/></g><rect x="236" y="112" width="56" height="56" fill="#1dd68a"/>' }[k] || "";
    return '<svg viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' + a + "</svg>";
  }

  /* ---------- Coquilles ---------- */
  function shell() {
    var un = S.api.list().filter(function (c) { return c.unread; }).length;
    var mainPane = '<section class="pane-list" aria-labelledby="list-h"></section><section class="pane-thread" aria-label="Conversation"></section><aside class="pane-info" aria-label="Contexte de la conversation" hidden></aside>';
    var n = '<span class="n" data-nav-count>' + (un || "") + "</span>";
    if (isAgent()) {
      app.className = "mx mx--agent bo";
      app.innerHTML = '<aside class="bo-rail mx-rail" aria-label="Navigation du backoffice"><div class="bo-rail__head">INFLUXX<span>Backoffice</span></div><nav class="bo-nav" aria-label="Rubriques">' +
        '<a href="proto-bo-accueil.html">' + ic("layout-grid", "") + 'Tableau de bord</a><a href="proto-bo-listes.html">' + ic("inbox", "") + 'Files<span class="n">46</span></a><a class="is-current" aria-current="page" href="#commercial">' + ic("message-square", "") + "Conversations" + n + '</a><a href="proto-bo-fiche-compte.html">' + ic("users", "") + 'Comptes</a><a href="proto-bo-recherche.html">' + ic("search", "") + 'Créateurs</a><a href="proto-bo-admin.html">' + ic("settings", "") + 'Administration</a></nav>' +
        '<div class="bo-rail__foot stack g2"><button class="btn btn--text" type="button" data-act="keys"><span class="kbd">?</span>Raccourcis</button><button class="btn btn--secondary" type="button">' + ic("log-out") + "Se déconnecter</button></div></aside>" +
        '<div class="bo-env mx-band"><span><b>LOCAL</b><span class="lg-only"> — development — envois : redirigés vers les adresses internes</span></span><span>Camille D. · Commercial</span></div>' +
        '<main class="mx-main">' + mainPane + "</main>" +
        '<nav class="mx-tabbar mx-tabbar--2" aria-label="Navigation principale"><a href="proto-bo-mobile.html#files">' + ic("inbox", "") + 'À traiter</a><a class="is-current" aria-current="page" href="#commercial">' + ic("message-square", "") + "Conversations</a></nav>";
    } else {
      var b = S.role === "marque";
      app.className = "mx mx--member";
      var L = b ? [["Accueil", "house", "proto-accueils.html#marque"], ["Campagnes", "megaphone", "proto-mes-campagnes.html"], ["Créateurs", "users", "proto-recherche.html"]] : [["Accueil", "house", "proto-accueils.html#createur"], ["Campagnes", "megaphone", "proto-campagnes-createur.html"]];
      var cell = function (x) { return '<li class="m-nav__cell"><a class="m-nav__link" href="' + x[2] + '">' + ic(x[1], "") + "<span>" + x[0] + "</span></a></li>"; };
      app.innerHTML = '<div class="m-col"><header class="m-head"><a class="m-brand" href="#' + S.role + '">INFLUXX</a><span class="role role--' + (b ? "brand" : "creator") + '">Espace ' + (b ? "marque" : "créateur") + "</span></header>" +
        '<nav class="m-nav" aria-label="Navigation principale"><ul class="m-nav__list">' + L.map(cell).join("") +
        '<li class="m-nav__cell"><a class="m-nav__link is-ancestor" href="#' + S.role + '">' + ic("handshake", "") + '<span class="lg-hide">Relations</span><span class="lg-only">' + (b ? "Mises en relation" : "Mes relations") + '</span></a><div class="m-sub"><a href="#' + S.role + '">' + (b ? "Demandes" : "Invitations") + '</a><a class="is-current" aria-current="page" href="#' + S.role + '">Conversations' + n + "</a></div></li>" +
        cell(["Compte", "user-round", b ? "proto-profil-marque.html#profil" : "proto-profil.html#profil"]) + "</ul></nav>" +
        '<footer class="m-foot"><p class="sm c2">Connecté avec ' + MAIL[S.role] + '</p><button class="btn btn--secondary" type="button">' + ic("log-out", "") + "Se déconnecter</button></footer></div>" +
        '<main class="mx-main">' + mainPane + "</main>";
    }
  }

  /* ---------- Liste ---------- */
  var FILTERS = { commercial: [["toutes", "Toutes"], ["nonlues", "Non lues"], ["repondre", "À répondre"], ["terminees", "Terminées"]], membre: [["toutes", "Toutes"], ["nonlues", "Non lues"], ["terminees", "Terminées"]] };
  function ended(c) { return c.state === "close" || c.state === "archivee"; }
  function pass(c, f) { if (f === "terminees") return ended(c); if (f === "nonlues") return c.unread > 0; if (f === "repondre") return !!c.waiting; return !ended(c); }
  function norm(s) { return String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(); }
  function fields(c) {
    var f = []; if (c.kind === "direct") { f.push(["Hors campagne", c.subject]); if (isAgent()) f.push([(c.brand || c.creator).role, title(c)]); else f.push(["", "INFLUXX"]); return f; }
    if (S.role !== "marque") f.push(["Marque", c.brand.name]); if (S.role !== "createur") f.push(["Créateur", c.creator.name]);
    f.push(["Campagne", c.campaign.name], ["Référence", c.ref]); return f;
  }
  function hit(c, q) { if (!q) return true; return fields(c).some(function (f) { return norm(f[1]).indexOf(norm(q)) !== -1; }); }
  function mark(s, q) { if (!q) return esc(s); var i = norm(s).indexOf(norm(q)); return i < 0 ? esc(s) : esc(s.slice(0, i)) + "<mark>" + esc(s.slice(i, i + q.length)) + "</mark>" + esc(s.slice(i + q.length)); }

  function renderListFrame() {
    var p = $(".pane-list"), fs = FILTERS[isAgent() ? "commercial" : "membre"];
    p.innerHTML = '<header class="lh"><div class="lh__top"><h1 class="t-section" id="list-h" tabindex="-1">Conversations</h1>' +
      (isAgent() ? '<button class="icb" type="button" data-act="group" aria-pressed="' + (S.group === "campagne") + '" title="Grouper par campagne" aria-label="Grouper par campagne">' + ic("layers", "") + "</button>"
        : '<button class="btn btn--text btn--sm" type="button" data-act="write-influxx">' + ic("pen-line") + "Écrire à INFLUXX</button>") + "</div>" +
      '<label class="srch"><span class="sr-only">Rechercher une conversation</span>' + ic("search") + '<input type="search" id="q" autocomplete="off" placeholder="' + (isAgent() ? "Marque, créateur, campagne…" : S.role === "marque" ? "Créateur, campagne…" : "Marque, campagne…") + '" value="' + esc(S.q) + '">' + (isAgent() ? '<span class="kbd lg-only">/</span>' : "") + "</label>" +
      '<div class="chips" role="group" aria-label="Filtrer">' + fs.map(function (f) { return '<button type="button" class="chip" data-filter="' + f[0] + '" aria-pressed="' + (S.filter === f[0]) + '">' + f[1] + '<span class="chip__n"></span></button>'; }).join("") + "</div></header>" +
      '<div class="lb"><div id="rows"></div></div>';
  }
  function trio(c) {
    if (!c.unread) return "";
    if (!isAgent() || c.kind === "direct") return '<span class="counter">' + c.unread + '<span class="sr-only"> non lus</span></span>';
    /* Même géométrie que le sélecteur : la marque à gauche, le commun au centre, le créateur à droite. */
    var say = c.channels.filter(function (x) { return x.unread; }).map(function (x) { return x.unread + (x.key === "commun" ? " dans la conversation commune" : " en privé de " + (x.key === "marque" ? c.brand : c.creator).name); }).join(", ");
    return '<span class="trio" title="Non lus : ' + esc(say) + '"><span class="sr-only">Non lus : ' + esc(say) + "</span>" + c.channels.map(function (x) { return x.unread ? '<span class="trio__n" aria-hidden="true">' + (x.key === "commun" ? "" : ic("lock")) + x.unread + "</span>" : '<span class="trio__o" aria-hidden="true"></span>'; }).join("") + "</span>";
  }
  function landing(c) { /* s'ouvre sur l'espace qui a du nouveau, sinon sur la conversation commune */
    var u = c.channels.filter(function (x) { return x.unread; }).sort(function (a, b) { return b.last.at - a.last.at; })[0];
    return u ? u.key : c.kind === "direct" ? "direct" : "commun";
  }
  function row(c) {
    var q = S.q.trim(), who = c.kind === "direct" ? (isAgent() ? [c.brand || c.creator] : [c.agent]) : isAgent() ? [c.brand, c.creator] : [other(c)];
    var last = c.last, lock = last.key === "marque" || last.key === "createur" || last.key === "prive", draft = c.channels.some(function (x) { return (S.drafts[dk(c.id, x.key)] || "").trim() && !(S.conv === c.id && S.ch === x.key); });
    var wait = isAgent() && c.waiting && MSG.now() - c.waiting.since > DAY ? '<span class="cv__wait">' + ic("clock") + "attend depuis " + ago(c.waiting.since) + "</span>" : "";
    var st = c.state === "active" ? "" : '<span class="cv__st cv__st--' + c.state + '">' + ic(STATE[c.state][1]) + STATE[c.state][0] + "</span>";
    return '<li><a class="cv' + (c.unread ? " is-unread" : "") + '" href="' + link(c.id, landing(c)) + '"' + (S.conv === c.id ? ' aria-current="true"' : "") + ">" + duo(who) +
      '<span class="cv__main"><span class="cv__l1"><span class="cv__t">' + mark(title(c), q) + '</span><time class="cv__at tab">' + shortTime(last.at) + "</time></span>" +
      '<span class="cv__c">' + (c.kind === "direct" ? '<span class="cv__hors">Hors campagne</span> ' : "") + mark(subtitle(c), q) + "</span>" +
      '<span class="cv__l3"><span class="cv__m">' + (draft ? '<b class="cv__draft">Brouillon</b> ' : "") + (lock ? ic("lock", "i--sm cv__lock") + '<span class="sr-only">Privé. </span>' : "") + esc(preview(last.msg, c)) + "</span>" + trio(c) + "</span>" +
      (st || wait ? '<span class="cv__l4">' + st + wait + "</span>" : "") + "</span></a></li>";
  }
  function renderRows() {
    var all = S.api.list(), q = S.q.trim(), box = $("#rows"); if (!box) return;
    $$("[data-filter]").forEach(function (b) { var f = b.getAttribute("data-filter"), k = all.filter(function (c) { return pass(c, f); }).length; b.setAttribute("aria-pressed", String(S.filter === f)); $(".chip__n", b).textContent = f === "nonlues" || f === "repondre" ? (k || "") : ""; });
    var un = all.filter(function (c) { return c.unread; }).length; $$("[data-nav-count]").forEach(function (e) { e.textContent = un || ""; });
    /* Une recherche porte sur toutes les conversations, terminées comprises. */
    var l = all.filter(function (c) { return q ? hit(c, q) : pass(c, S.filter); }), html;
    if (!l.length) {
      var e = q ? ["search", "Aucune conversation pour « " + q + " »", "Cherchez un nom de " + (S.role === "marque" ? "créateur" : S.role === "createur" ? "marque" : "marque, de créateur") + " ou de campagne."] : S.filter === "nonlues" ? ["circle-check", "Tout est lu", "Les nouveaux messages apparaîtront ici."] : S.filter === "repondre" ? ["circle-check", "Personne n'attend de réponse", ""] : ["message-square", "Aucune conversation ici", ""];
      html = '<div class="empty-state lempty">' + ic(e[0], "") + '<p class="t-block">' + esc(e[1]) + '</p><p class="sm c2">' + esc(e[2]) + "</p>" + (q ? '<button class="btn btn--secondary" type="button" data-act="clear-q">Effacer la recherche</button>' : "") + "</div>";
    } else if (isAgent() && S.group === "campagne") {
      var g = [], by = {};
      l.forEach(function (c) { var k = c.campaign ? c.campaign.id : "_"; if (!by[k]) { by[k] = { n: c.campaign ? c.campaign.name : "Hors campagne", s: c.campaign ? c.brand.name : "", l: [] }; g.push(by[k]); } by[k].l.push(c); });
      html = g.map(function (x) { return '<section class="grp"><h2 class="grp__h"><span>' + mark(x.n, q) + "</span><span class=\"c3\">" + (x.s ? esc(x.s) + " · " : "") + x.l.length + '</span></h2><ul class="cvs">' + x.l.map(row).join("") + "</ul></section>"; }).join("");
    } else html = '<ul class="cvs">' + l.map(row).join("") + "</ul>";
    var y = $(".lb").scrollTop; box.innerHTML = html; $(".lb").scrollTop = y;
  }

  /* ---------- Fil ---------- */
  function renderThread() {
    var p = $(".pane-thread"), c = S.conv && S.api.get(S.conv);
    app.classList.toggle("has-conv", !!S.conv);
    if (!S.conv) {
      p.innerHTML = '<div class="blank">' + ic("messages-square", "i--lg") + '<p class="t-card">Choisissez une conversation</p><p class="sm c2">' + (isAgent() ? "Chaque conversation ouvre trois espaces : la marque seule, à trois, le créateur seul." : "Vous y retrouverez " + (S.role === "marque" ? "le créateur" : "la marque") + " et votre commercial INFLUXX.") + "</p></div>"; return;
    }
    if (!c || !S.api.messages(S.conv, S.ch)) { /* même réponse pour un fil inexistant et pour un canal interdit (RG34, RG120) */
      p.innerHTML = '<div class="blank">' + ic("search", "i--lg") + '<p class="t-card">Conversation introuvable</p><p class="sm c2">Elle n\'existe pas, ou vous n\'y participez pas.</p><a class="btn btn--secondary" href="#' + S.role + '">Voir mes conversations</a></div>'; return;
    }
    var r = room(c, S.ch), direct = c.kind === "direct";
    p.innerHTML = '<header class="th"><a class="icb th__back" href="#' + S.role + '" aria-label="Revenir aux conversations">' + ic("chevron-left", "") + '</a><div class="th__t"><h2 class="th__n" tabindex="-1">' + esc(title(c)) + '</h2><p class="th__s"><span>' + esc(subtitle(c)) + '</span><span class="th__b">' + (direct ? '<span class="badge">Hors campagne</span>' : badge(c)) + "</span></p></div>" +
      '<button class="icb" type="button" data-act="panel" aria-expanded="false" aria-label="Contexte de la conversation" title="Contexte">' + ic("panel-right", "lg-only") + ic("info", "lg-hide") + "</button></header>" +
      (direct ? "" : switcher(c)) +
      '<div class="room' + (r.priv ? " room--priv" : "") + '" id="room" role="' + (direct ? "group" : "tabpanel") + '" ' + (direct ? "" : 'aria-labelledby="tab-' + S.ch + '"') + ">" +
      (r.priv ? '<p class="room__b">' + ic("lock") + "<span>" + esc(r.banner) + '</span><button type="button" class="lnk" data-act="who">Qui peut lire ?</button></p>' : "") +
      '<div class="pinbar" id="pinbar" hidden></div><div class="scroll" id="scroll" tabindex="0" role="log" aria-label="Messages"><div class="msgs" id="msgs"></div></div>' +
      '<button class="todown" type="button" data-act="down" hidden>' + ic("chevron-down") + '<span>Derniers messages</span></button><div class="cmp" id="cmp"></div></div>';
    var l = S.api.messages(S.conv, S.ch), f = l.filter(function (m) { return m.isNew; })[0]; S.newFrom = f ? f.id : null;
    renderMsgs(); renderComposer();
    var sc = $("#scroll"); place(); if (document.fonts) document.fonts.ready.then(place);
    sc.addEventListener("scroll", function () { $(".todown").hidden = sc.scrollHeight - sc.scrollTop - sc.clientHeight < 120; }); sc.dispatchEvent(new Event("scroll"));
    if (S.dir) { $("#room").classList.add(S.dir > 0 ? "from-right" : "from-left"); S.dir = 0; }
    S.api.read(S.conv, S.ch);
  }
  function place() { var sc = $("#scroll"), nw = $(".newsep"); if (sc) sc.scrollTop = nw ? Math.max(0, nw.offsetTop - 64) : sc.scrollHeight; }
  function switcher(c) {
    var n = c.channels.length, idx = c.channels.map(function (x) { return x.key; }).indexOf(S.ch);
    return '<div class="sw" role="tablist" aria-label="Espaces de discussion" style="--n:' + n + ";--at:" + idx + '"><span class="sw__ind" aria-hidden="true"></span>' + c.channels.map(function (x) {
      var r = room(c, x.key), on = x.key === S.ch, dr = !on && (S.drafts[dk(c.id, x.key)] || "").trim();
      var pp = r.priv ? r.readers : isAgent() ? [c.brand, c.creator] : [other(c), c.agent];
      return '<button type="button" class="sw__i" role="tab" id="tab-' + x.key + '" data-ch="' + x.key + '" aria-selected="' + on + '" aria-controls="room" tabindex="' + (on ? 0 : -1) + '">' + duo(pp, "duo--s") +
        '<span class="sw__x"><span class="sw__t">' + esc(r.tab) + '</span><span class="sw__s">' + (dr ? '<b class="cv__draft">brouillon</b>' : r.priv ? ic("lock") + "en privé" : isAgent() ? "avec vous" : "avec " + esc(c.agent.name)) + "</span></span>" +
        (x.unread && !on ? '<span class="counter">' + x.unread + '<span class="sr-only"> non lus</span></span>' : "") + "</button>";
    }).join("") + "</div>";
  }
  function refreshSwitcher() { var s = $(".sw"), c = S.conv && S.api.get(S.conv); if (!s || !c) return; var foc = document.activeElement && document.activeElement.getAttribute("data-ch"); var d = document.createElement("div"); d.innerHTML = switcher(c); s.replaceWith(d.firstChild); if (foc) { var b = $('[data-ch="' + foc + '"]'); if (b) b.focus(); } }

  function docCard(m, c) {
    var d = m.doc, st = "";
    if (d.status === "check") st = isAgent() ? '<span class="dc__st">' + ic("hourglass") + "À contrôler avant transmission</span>" : '<span class="dc__st">' + ic("hourglass") + "Contrôle par INFLUXX avant transmission</span>";
    if (d.status === "refused") st = '<span class="dc__st dc__st--no">' + ic("circle-x") + "Non transmis</span>";
    return '<div class="dc"><button type="button" class="dc__b" data-doc="' + m.id + '" aria-label="Ouvrir : ' + esc(d.label) + '"><span class="dc__art">' + art(d.art) + '</span><span class="dc__x"><b>' + esc(d.label) + '</b><span class="xs c2">' + esc(d.size) + "</span></span></button>" + st +
      (d.status === "check" && isAgent() ? '<span class="dc__a"><button type="button" class="btn btn--secondary btn--sm" data-release="' + m.id + '">Transmettre à ' + esc((m.from === "brand" ? c.creator : c.brand).name) + '</button><button type="button" class="btn btn--text btn--sm" data-refuse="' + m.id + '">Refuser</button></span>' : "") + "</div>";
  }
  function recapCard(m, c) {
    var ok = m.recap.ok, me = S.api.session.role, part = function (p) { return '<span class="rc__p' + (ok[p.side] ? " is-ok" : "") + '">' + av(p, "av--xs") + esc(p.name) + '<span class="rc__s">' + (ok[p.side] ? ic("check") + "d'accord" : "en attente") + "</span></span>"; };
    return '<div class="rc"><p class="rc__h">' + ic("handshake") + 'Récapitulatif</p><dl class="rc__l">' + m.recap.rows.map(function (r) { return "<dt>" + esc(r[0]) + "</dt><dd>" + esc(r[1]) + "</dd>"; }).join("") + '</dl><div class="rc__f"><span class="rc__pp">' + part(c.brand) + part(c.creator) + "</span>" +
      (me !== "agent" && !ok[me] && S.api.canWrite(c.id, "commun") ? '<button type="button" class="btn btn--primary btn--sm" data-agree="' + m.id + '">Je suis d\'accord</button>' : "") + '</div><p class="xs c3">Un accord de principe, pas un contrat. La rémunération se voit en privé avec INFLUXX.</p></div>';
  }
  function renderMsgs() {
    var c = S.api.get(S.conv), l = S.api.messages(S.conv, S.ch), out = "", prevDay = null, i, m, box = $("#msgs"); if (!box) return;
    var lastMineSeen = null; l.forEach(function (x) { if (x.seen) lastMineSeen = x.id; });
    for (i = 0; i < l.length; i++) {
      m = l[i]; var d = day0(m.at), p = l[i - 1], nx = l[i + 1];
      if (d !== prevDay) { out += '<p class="dsep"><span>' + dayName(m.at, true) + "</span></p>"; prevDay = d; }
      if (m.id === S.newFrom) out += '<p class="newsep"><span>Nouveaux messages</span></p>';
      if (m.from === "system") { var s = sysText(m.code, c); out += '<p class="sys">' + ic(s[0]) + "<span>" + esc(s[1]) + ' · <span class="tab">' + hour(m.at) + "</span></span></p>"; continue; }
      var first = !p || p.from !== m.from || day0(p.at) !== d || m.at - p.at > 6e5 || m.id === S.newFrom, last = !nx || nx.from !== m.from || day0(nx.at) !== d || nx.at - m.at > 6e5 || nx.id === S.newFrom;
      var who = m.mine ? "Vous" : esc(m.who.name) + "";
      var rl = m.from === "agent" ? '<span class="tagx">INFLUXX</span>' : '<span class="rl rl--' + m.from + '">' + (m.from === "brand" ? "Marque" : "Créateur") + "</span>";
      out += '<div class="m m--' + m.from + (m.mine ? " m--me" : "") + (first ? " is-first" : "") + (last ? " is-last" : "") + (S.fresh[m.id] ? " is-fresh" : "") + '" id="' + m.id + '">' +
        (m.mine ? "" : '<span class="m__av">' + (last ? av(m.who) : "") + "</span>") + '<div class="m__c">' + (first ? '<p class="m__w"><b>' + who + "</b>" + (m.mine ? "" : rl) + "</p>" : '<span class="sr-only">' + who + " : </span>") +
        '<div class="m__r">' + (m.doc ? docCard(m, c) : m.recap ? recapCard(m, c) : '<p class="b">' + esc(m.text).replace(/\n/g, "<br>") + "</p>") +
        '<span class="m__act">' + (isAgent() ? '<button type="button" class="icb icb--s" data-pin="' + m.id + '" aria-label="' + (m.pin ? "Désépingler" : "Épingler") + '" title="' + (m.pin ? "Désépingler" : "Épingler pour les lecteurs de cet espace") + '">' + ic(m.pin ? "pin-off" : "pin") + "</button>" : m.mine ? "" : '<button type="button" class="icb icb--s" data-report="' + m.id + '" aria-label="Signaler ce message" title="Signaler">' + ic("flag") + "</button>") + "</span></div>" +
        (last || m.pin || m.id === lastMineSeen ? '<p class="m__t tab">' + (m.pin ? '<span class="m__pin">' + ic("pin") + "Épinglé</span>" : "") + (last || m.id === lastMineSeen ? "<span>" + hour(m.at) + "</span>" : "") + (m.id === lastMineSeen ? '<span class="m__seen">' + ic("check-check") + "Lu par " + esc(other(c).name) + "</span>" : "") + "</p>" : "") + "</div></div>";
    }
    if (!l.some(function (x) { return x.from !== "system"; })) out += emptyRoom(c);
    S.api.typing(S.conv, S.ch).forEach(function (p) { out += '<div class="m m--typing is-first is-last"><span class="m__av">' + av(p) + '</span><div class="m__c"><p class="b dots" aria-label="' + esc(p.name) + ' écrit"><i></i><i></i><i></i></p></div></div>'; });
    box.innerHTML = out; S.fresh = {}; renderPinbar();
  }
  function emptyRoom(c) {
    var r = room(c, S.ch), T;
    if (!r.priv) T = isAgent() ? ["Personne n'a encore écrit", "Présentez-vous et donnez la parole à " + c.brand.name + "."] : ["Présentez-vous en une phrase", c.agent.name + " vous lit aussi et vous accompagne."];
    else T = isAgent() ? ["Écrivez à " + r.readers[0].name + " seulement", r.out.name + " n'en saura rien."] : ["Dites ici ce que vous ne direz pas devant " + r.out.name, S.role === "marque" ? "Votre budget maximum, une hésitation, une question." : "Votre tarif plancher, une hésitation, une question."];
    return '<div class="er">' + duo(r.readers, "duo--l") + '<p class="t-card">' + esc(T[0]) + '</p><p class="sm c2">' + esc(T[1]) + "</p></div>";
  }
  function renderPinbar() {
    var b = $("#pinbar"); if (!b) return; var p = S.api.pins(S.conv, S.ch), l = p[p.length - 1]; b.hidden = !l;
    if (l) b.innerHTML = '<button type="button" data-goto="' + l.id + '">' + ic("pin") + "<b>" + (l.recap ? "Récapitulatif" : l.doc ? esc(l.doc.label) : "Épinglé") + "</b><span>" + esc(l.recap ? l.recap.rows.map(function (r) { return r[1]; }).join(" · ") : l.text) + "</span>" + (p.length > 1 ? '<span class="c3 nowrap">+ ' + (p.length - 1) + "</span>" : "") + "</button>";
  }

  /* ---------- Saisie ---------- */
  function renderComposer() {
    var c = S.api.get(S.conv), r = room(c, S.ch), el = $("#cmp"); if (!el) return;
    if (!S.api.canWrite(S.conv, S.ch)) {
      var pause = c.state === "pause";
      el.innerHTML = '<div class="shut">' + ic(pause ? "pause" : STATE[c.state][1], "") + "<div><p><b>" + (pause ? "Conversation en pause" : "Conversation terminée") + '</b></p><p class="sm c2">' + (pause ? c.agent.name + " fait le point. Vous pouvez toujours lui écrire en privé." : isAgent() ? "Motif : " + esc(c.reason) + ". Les échanges restent lisibles." : "Les échanges restent lisibles.") + "</p></div>" +
        (pause ? '<button type="button" class="btn btn--secondary btn--sm" data-ch="prive">Écrire en privé</button>' : isAgent() ? '<button type="button" class="btn btn--secondary btn--sm lg-only" data-act="resume">Rouvrir</button>' : "") + "</div>"; return;
    }
    var v = S.drafts[dk(S.conv, S.ch)] || "", d = S.docs[dk(S.conv, S.ch)], ctl = S.ch === "commun" && !isAgent();
    el.innerHTML = '<div id="warn"></div><p class="aud" id="aud">' + (r.priv ? ic("lock") : ic("eye")) + "<span>" + esc(r.line) + (S.ch === "commun" && !isAgent() ? ' <button type="button" class="lnk" data-act="who">Qui peut lire ?</button>' : "") + "</span></p>" +
      '<form class="box' + (r.priv ? " box--priv" : "") + '" id="form">' + (d ? '<div class="att"><span class="att__art">' + art(d.art) + '</span><span class="stack"><b class="sm">' + esc(d.label) + '</b><span class="xs c2">' + (ctl ? "INFLUXX le contrôle, puis le transmet à " + esc(other(c).name) + "." : esc(d.size)) + '</span></span><button type="button" class="icb icb--s" data-act="rm-doc" aria-label="Retirer le document">' + ic("x") + "</button></div>" : "") +
      '<label class="sr-only" for="txt">Votre message</label><textarea id="txt" rows="1" maxlength="10000" aria-describedby="aud" placeholder="' + esc(r.ph) + '">' + esc(v) + "</textarea>" +
      '<div class="box__f"><span class="pop"><button type="button" class="icb" data-pop="pop-doc" aria-expanded="false" aria-label="Ajouter un document" title="Ajouter un document">' + ic("paperclip", "") + '</button><span class="menu" id="pop-doc" hidden><span class="menu__h">Ajouter un document</span>' + DOCS.map(function (x, i) { return '<button type="button" data-add="' + i + '"><span class="menu__art">' + art(x[1]) + "</span>" + x[0] + "</button>"; }).join("") + '<span class="menu__n">' + (ctl ? "Images seulement. INFLUXX contrôle chaque document avant de le transmettre." : "Images seulement. Contrats et factures passent hors de la messagerie.") + "</span></span></span>" +
      '<span class="pop"><button type="button" class="icb" data-pop="pop-emo" aria-expanded="false" aria-label="Ajouter un émoji" title="Ajouter un émoji">' + ic("face-slightly-smiling", "") + '</button><span class="menu menu--emo" id="pop-emo" hidden>' + EMOJI.map(function (e) { return '<button type="button" data-emo="' + e + '">' + e + "</button>"; }).join("") + "</span></span>" +
      (isAgent() && S.ch === "commun" ? '<button type="button" class="icb" data-act="recap" aria-label="Proposer un récapitulatif" title="Proposer un récapitulatif">' + ic("handshake", "") + "</button>" : "") +
      '<button type="submit" class="btn btn--primary btn--sm box__go" aria-disabled="true">' + (r.priv ? ic("lock") : "") + esc(r.send) + "</button></div></form>";
    grow(); canGo();
  }
  function grow() { var t = $("#txt"); if (!t) return; t.style.height = "auto"; t.style.height = Math.min(t.scrollHeight, 184) + "px"; }
  function canGo() { var t = $("#txt"), b = $(".box__go"); if (t && b) b.setAttribute("aria-disabled", String(!t.value.trim() && !S.docs[dk(S.conv, S.ch)])); }

  var PATTERNS = [["une adresse e-mail", /[\w.+-]+@[\w-]+\.[\w.]+/], ["un numéro de téléphone", /(?:\+|00)?\d(?:[ .-]?\d){8,13}/], ["un lien", /\b(?:https?:\/\/|www\.)\S+|\b(?:wa\.me|t\.me)\/\S+/i], ["un identifiant de réseau social", /(?:^|\s)@[\w.]{3,}/]];
  function submit(force) {
    var t = $("#txt"), v = t.value.trim(), k = dk(S.conv, S.ch), d = S.docs[k], w = $("#warn"); if (!v && !d) return;
    if (!force) {
      var g = isAgent() && S.api.guard(S.conv, S.ch, v), p = PATTERNS.filter(function (x) { return x[1].test(v); })[0];
      if (g) { warn("Ce montant vient de votre échange privé avec " + g.who, g.amount.toLocaleString("fr-FR").replace(/\u202f/g, "\u00a0") + " € : " + g.who + " vous l'a confié en privé. Ne le transmettez qu'avec son accord écrit."); return; }
      if (p) { warn("Votre message contient " + p[0], "Les échanges se passent ici. En dehors, INFLUXX ne peut plus vous accompagner ni intervenir en cas de problème."); return; }
    }
    w.innerHTML = ""; delete S.drafts[k]; delete S.docs[k];
    if (d) S.api.send(S.conv, S.ch, { doc: d });
    if (v) S.api.send(S.conv, S.ch, { text: v });
    renderComposer(); $("#txt").focus(); bottom(); bot();
  }
  function warn(h, p) {
    $("#warn").innerHTML = '<div class="wrn" role="alert">' + ic("triangle-alert", "") + '<div class="grow"><p><b>' + esc(h) + '</b></p><p class="sm">' + esc(p) + '</p></div><span class="wrn__a"><button type="button" class="btn btn--secondary btn--sm" data-act="edit">Modifier</button><button type="button" class="btn btn--text btn--sm" data-act="force">Envoyer quand même</button></span></div>';
    bottom(); $('[data-act="edit"]').focus();
  }
  function bottom() { var s = $("#scroll"); if (s) s.scrollTop = s.scrollHeight; }

  /* ---------- Panneau de contexte ---------- */
  function wantPanel() { return S.panel === null ? window.innerWidth >= 1440 && !EMBED : S.panel; }
  function renderPanel() {
    var p = $(".pane-info"), c = S.conv && S.api.get(S.conv), on = !!c && !!S.api.messages(S.conv, S.ch) && wantPanel(), btn = $('[data-act="panel"]');
    p.hidden = !on; app.classList.toggle("has-info", on); if (btn) btn.setAttribute("aria-expanded", String(on)); if (!on) return;
    var k = c.campaign, docs = S.api.docs(c.id), parts = [c.brand, c.creator, c.agent].filter(Boolean), y = p.scrollTop;
    var h = '<header class="ih"><h2 class="t-card">Contexte</h2><button class="icb" type="button" data-act="panel" aria-label="Fermer le contexte">' + ic("x", "") + "</button></header>";
    if (k) h += '<section class="is"><h3 class="ih3">Campagne</h3><p class="t-card">' + esc(k.name) + '</p><p class="sm c2">' + esc(k.pitch) + '</p><dl class="il"><dt>' + ic("list-checks") + '<span class="sr-only">Livrables</span></dt><dd>' + esc(k.deliverables.join(", ")) + "</dd><dt>" + ic("monitor") + '<span class="sr-only">Réseau</span></dt><dd>' + esc(k.platform) + "</dd><dt>" + ic("calendar") + '<span class="sr-only">Dates</span></dt><dd>' + esc(k.dates) + "</dd></dl>" + '<p class="xs c3 tab">' + esc(c.ref) + " · ouverte le " + new Date(c.opened).toLocaleDateString("fr-FR", { day: "numeric", month: "long" }) + "</p></section>";
    if (isAgent() && k) h += '<section class="is is--int"><h3 class="ih3">' + ic("lock") + 'Affaire <span>vue d\'INFLUXX seul</span></h3><label class="field"><span class="sm c2">Étape</span><span class="select"><select class="control" id="stage">' + Object.keys(STAGES).map(function (s) { return '<option value="' + s + '"' + (c.stage === s ? " selected" : "") + ">" + STAGES[s] + "</option>"; }).join("") + "</select>" + ic("chevron-down") + '</span></label><p class="sm"><span class="c2">Budget</span><br>' + esc(k.budget) + '</p><div class="stack g2"><p class="sm c2">Notes internes</p>' + c.notes.map(function (n) { return '<p class="note">' + esc(n.text) + '<span class="xs c3">' + esc(n.by) + ", " + shortTime(n.at).toLowerCase() + "</span></p>"; }).join("") + '<form class="nf" id="nf"><label class="sr-only" for="nt">Ajouter une note interne</label><input class="control" id="nt" placeholder="Ajouter une note…" autocomplete="off"><button class="btn btn--secondary btn--sm" type="submit">Noter</button></form></div></section>';
    h += '<section class="is"><h3 class="ih3">Participants</h3><ul class="pl">' + parts.map(function (x) { var me = x.side === S.api.session.role; return "<li>" + av(x) + '<span class="stack"><b class="sm">' + esc(x.side === "agent" ? (isAgent() ? x.full : name(x)) : x.name) + (me ? ' <span class="c3">(vous)</span>' : "") + '</b><span class="xs c2">' + esc(x.side === "agent" && isAgent() ? "Commercial responsable" : x.sub) + "</span></span></li>"; }).join("") + "</ul></section>";
    h += '<section class="is"><h3 class="ih3">Documents' + (docs.length ? ' <span class="tab">' + docs.length + "</span>" : "") + "</h3>" + (docs.length ? '<ul class="dl">' + docs.map(function (x) { return '<li><button type="button" data-doc="' + x.id + '" data-in="' + x.key + '"><span class="dl__art">' + art(x.doc.art) + '</span><span class="stack"><b class="sm">' + esc(x.doc.label) + '</b><span class="xs c2">' + (x.key !== "commun" && x.key !== "direct" ? ic("lock") : "") + esc(x.mine ? "Vous" : x.who.name) + ", " + (x.doc.status === "check" ? "en contrôle" : x.doc.status === "refused" ? "non transmis" : shortTime(x.at).toLowerCase()) + "</span></span></button></li>"; }).join("") + "</ul>" : '<p class="sm c2">Aucun document partagé.</p>') + "</section>";
    if (isAgent()) h += '<section class="is is--act">' + (c.state === "active" || c.state === "ouverte" ? '<button class="btn btn--secondary lg-only" type="button" data-act="pause">' + ic("pause") + "Mettre en pause</button>" : c.state === "pause" ? '<button class="btn btn--secondary lg-only" type="button" data-act="resume">' + ic("play") + "Reprendre</button>" : "") + (ended(c) ? (c.state === "close" ? '<button class="btn btn--secondary lg-only" type="button" data-act="archive">' + ic("archive") + "Archiver</button>" : "") : '<button class="btn btn--text lg-only" type="button" data-act="close">Clôturer…</button>') + '<button class="btn btn--text" type="button" data-act="unread">Marquer comme non lu</button></section>';
    else h += '<section class="is"><p class="sm c2 supv">' + ic("shield-check") + "<span>Conversation suivie par INFLUXX. <button type=\"button\" class=\"lnk\" data-act=\"who\">Qui peut lire ?</button></span></p></section>";
    p.innerHTML = h; p.scrollTop = y;
  }

  /* ---------- Dialogues, annonces ---------- */
  function dlg(html, cls) { var d = $("#dlg"), o = document.activeElement; d.className = "dlg " + (cls || ""); d.innerHTML = html; d.onclose = function () { if (o && o.isConnected) o.focus(); }; if (!d.open) d.showModal(); return d; }
  function say(m) { var r = $("#announcer"); r.textContent = ""; setTimeout(function () { r.textContent = m; }, 60); }
  var tt; function toast(m, href) { var e = $("#toast"); e.innerHTML = '<a href="' + href + '">' + ic("message-square") + "<span>" + esc(m) + "</span><b>Ouvrir</b></a>"; e.hidden = false; say(m); clearTimeout(tt); tt = setTimeout(function () { e.hidden = true; }, 6000); }
  function openDoc(id, key) {
    var m = (S.api.messages(S.conv, key || S.ch) || []).filter(function (x) { return x.id === id; })[0]; if (!m) return; var c = S.api.get(S.conv), r = room(c, key || S.ch);
    dlg('<div class="lb-h"><div class="stack"><h2 class="t-card">' + esc(m.doc.label) + '</h2><p class="sm c2">' + esc(m.mine ? "Vous" : name(m.who)) + ", " + dayName(m.at).toLowerCase() + " à " + hour(m.at) + '</p></div><button class="icb" type="button" data-close aria-label="Fermer">' + ic("x", "") + '</button></div><div class="lb-i">' + art(m.doc.art) + '</div><div class="lb-f"><p class="sm c2">' + (m.doc.status === "check" ? "Visible de vous et d'INFLUXX pour l'instant." : esc("Visible " + (r.priv ? "dans cet échange privé seulement." : "de tous les participants de cet espace."))) + '</p><button class="btn btn--secondary btn--sm" type="button" data-close>' + ic("download") + "Télécharger</button></div>", "dlg--doc");
  }
  function askReason(kind) {
    var c = S.api.get(S.conv), P = kind === "pause";
    dlg('<form class="stack g4" id="rf" data-kind="' + kind + '"><h2 class="t-section">' + (P ? "Mettre en pause" : "Clôturer la conversation") + '</h2><p class="sm c2">' + (P ? "Dans l'espace commun, les deux parties liront sans pouvoir écrire. Vos échanges privés restent ouverts." : "Plus personne n'écrira, tout le monde pourra relire.") + ' Le motif reste interne.</p><fieldset class="stack"><legend class="label">Motif</legend>' + REASONS[kind].map(function (r) { return '<label class="choice"><input type="radio" name="r" value="' + esc(r) + '" required>' + esc(r) + "</label>"; }).join("") + '</fieldset><div class="actions"><button class="btn btn--primary" type="submit">' + (P ? "Mettre en pause" : "Clôturer") + '</button><button class="btn btn--text" type="button" data-close>Annuler</button></div></form>');
  }
  function askRecap() {
    var k = S.api.get(S.conv).campaign, F = [["Livrables", k.deliverables.join(", ")], ["Calendrier", k.dates], ["Validation", "Un aller-retour de la marque avant publication"], ["Droits", ""]];
    dlg('<form class="stack g4" id="rcf"><h2 class="t-section">Proposer un récapitulatif</h2><p class="sm c2">Les deux parties le lisent dans l\'espace commun et donnent leur accord. N\'y mettez aucun montant.</p>' + F.map(function (f, i) { return '<label class="field"><span class="label">' + f[0] + '</span><input class="control" name="' + f[0] + '" value="' + esc(f[1]) + '"' + (i < 2 ? " required" : "") + "></label>"; }).join("") + '<div class="actions"><button class="btn btn--primary" type="submit">Proposer aux deux</button><button class="btn btn--text" type="button" data-close>Annuler</button></div></form>');
  }
  function whoCanRead() {
    var c = S.api.get(S.conv), r = room(c, S.ch);
    var L = [["users", r.priv ? (isAgent() ? r.readers[0].name + " et vous." : "Vous et " + name(c.agent) + ".") : "Toutes les personnes de cet espace."], ["shield-check", "Un autre agent INFLUXX peut lire cet échange dans des cas prévus. Chaque lecture est enregistrée."]];
    if (r.priv) L.push(["eye-off", isAgent() ? "Ce que " + r.readers[0].name + " vous confie ici n'est pas répété à " + r.out.name + " sans son accord écrit." : "Ce que vous écrivez ici n'est pas répété à " + r.out.name + " sans votre accord."]);
    dlg('<h2 class="t-section">Qui peut lire cet échange ?</h2><ul class="wl">' + L.map(function (x) { return "<li>" + ic(x[0], "") + "<span>" + esc(x[1]) + "</span></li>"; }).join("") + '</ul><div class="actions"><button class="btn btn--secondary" type="button" data-close>Fermer</button></div>');
  }
  function keys() { dlg('<h2 class="t-section">Raccourcis</h2><dl class="kl"><dt><span class="kbd">1</span><span class="kbd">2</span><span class="kbd">3</span></dt><dd>Marque, à trois, créateur</dd><dt><span class="kbd">/</span></dt><dd>Rechercher</dd><dt><span class="kbd">J</span><span class="kbd">K</span></dt><dd>Conversation suivante, précédente</dd><dt><span class="kbd">Entrée</span></dt><dd>Envoyer</dd><dt><span class="kbd">Maj</span><span class="kbd">Entrée</span></dt><dd>Aller à la ligne</dd></dl><div class="actions"><button class="btn btn--secondary" type="button" data-close>Fermer</button></div>'); }

  /* ---------- Réponses simulées (écran seul ; en démonstration simultanée, les autres cadres répondent) ---------- */
  function bot() {
    if (BRIDGE) return; var id = S.conv, session = S.api.session, ch = MSG.bot.channel(session, id, S.ch), from = null, text = null, s = MSG.bot.script(id, ch);
    if (session.role === "agent") { if (!s) return; if (Array.isArray(s)) { from = s[0]; text = s[1]; } else { text = s; var c = S.api.get(id); from = ch === "direct" ? (c.brand ? "brand" : "creator") : ch; } }
    else { from = "agent"; text = ch === "common" ? null : S.botDone ? null : "Merci, c'est noté. Je regarde et je vous réponds ici même avant ce soir."; S.botDone = true; }
    setTimeout(function () { ["brand", "creator"].forEach(function (x) { if (x !== session.role && ch === "common") MSG.bot.seen(id, ch, x); }); if (!text) return; MSG.bot.type(id, ch, from, true); setTimeout(function () { MSG.bot.type(id, ch, from, false); MSG.bot.say(id, ch, from, text); }, 2200); }, 1100);
  }
  function simulate() {
    if (isAgent()) MSG.bot.say("c124", "creator", "creator", "Camille, je serais autour de 3 900 € pour l'ensemble.");
    else if (S.role === "marque") MSG.bot.say("c123", "brand", "agent", "Sarah, j'ai de bonnes nouvelles. Je vous fais une proposition dans l'heure.");
    else MSG.bot.say("c123", "creator", "agent", "Lina, on peut tout caler avant le 22. Je vous prépare la suite.");
  }

  /* ---------- Mise à jour : la vue se redessine à partir de ses seules projections ---------- */
  MSG.on(function (op) {
    if (!S.api) return;
    var here = op.conv === S.conv && S.conv && S.ch && S.api.messages(S.conv, S.ch), sc = $("#scroll"), near = sc && sc.scrollHeight - sc.scrollTop - sc.clientHeight < 160;
    if (op.op === "send") {
      var m = op.msg, seen = here && S.api.messages(S.conv, S.ch).some(function (x) { return x.id === m.id; });
      if (seen) { S.fresh[m.id] = 1; if (document.hasFocus() || BRIDGE || !EMBED) S.api.read(S.conv, S.ch); }
      else if (m.from !== "system" && m.from !== S.api.session.role) {
        var c = S.api.get(op.conv), x = c && c.channels.filter(function (k) { var l = S.api.messages(op.conv, k.key); return l && l.some(function (y) { return y.id === m.id; }); })[0];
        if (x) { var w = S.api.messages(op.conv, x.key).filter(function (y) { return y.id === m.id; })[0].who; toast(name(w) + " vous a écrit" + (x.key === "commun" || x.key === "direct" ? "" : " en privé"), link(op.conv, x.key)); }
      }
    }
    if (here && op.op !== "read" && op.op !== "note" && op.op !== "stage") { renderMsgs(); if (near) bottom(); }
    if (here && op.op === "read") renderMsgs();
    if (here && op.op === "state") { var b = $(".th__b"); if (b) b.innerHTML = badge(S.api.get(S.conv)); renderComposer(); }
    refreshSwitcher(); renderRows(); if (op.op !== "typing") { var nt = $("#nt"); if (!(nt && document.activeElement === nt && op.op !== "note")) renderPanel(); }
  });

  /* ---------- Navigation ---------- */
  function route() {
    var h = decodeURIComponent(location.hash.slice(1)).split("/"), r = SESSIONS[h[0]] ? h[0] : "commercial", pk = S.conv, pc = S.ch;
    if (r !== S.role || !S.api) { S.role = r; S.api = MSG.connect(SESSIONS[r]); S.q = ""; S.filter = "toutes"; S.botDone = false; S.conv = null; pk = null; shell(); renderListFrame(); }
    document.title = "Maquette · Conversations · " + { commercial: "Commercial", marque: "Marque", createur: "Créateur" }[r];
    $$("[data-as]").forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-as") === r)); });
    S.conv = h[1] || null; S.ch = h[2] || (S.conv && /^d/.test(S.conv) ? "direct" : S.conv ? "commun" : null);
    var order = ["marque", "commun", "createur", "prive"];
    S.dir = pk && pk === S.conv && pc !== S.ch ? order.indexOf(S.ch) - order.indexOf(pc) : 0;
    if (pk !== S.conv || pc !== S.ch || !$(".pane-thread").innerHTML) {
      if (pk === S.conv && S.conv && S.dir) { /* garder l'indicateur pour qu'il glisse d'un espace à l'autre */
        var from = $(".sw"), at = from && from.style.getPropertyValue("--at"); renderThread(); var s = $(".sw"); if (s && at !== null) { var to = s.style.getPropertyValue("--at"); s.style.setProperty("--at", at); void s.offsetWidth; s.style.setProperty("--at", to); }
        var tab = $('.sw [aria-selected="true"]'); if (tab && S.kb) tab.focus(); S.kb = false;
        var c = S.api.get(S.conv); if (c) say("Vous écrivez maintenant à : " + room(c, S.ch).readers.map(name).join(" et "));
      } else renderThread();
    }
    renderRows(); if (window.innerWidth < 1280 && pk !== S.conv) S.panel = S.panel === true ? false : S.panel; renderPanel();
  }
  function go(key) { if (S.conv && S.api.get(S.conv)) location.hash = link(S.conv, key); }

  /* ---------- Événements ---------- */
  document.addEventListener("click", function (e) {
    var t = e.target.closest("button, a, [data-close]"), pop = e.target.closest(".pop");
    $$(".menu").forEach(function (m) { if (!pop || !pop.contains(m)) { m.hidden = true; var b = $('[data-pop="' + m.id + '"]'); if (b) b.setAttribute("aria-expanded", "false"); } });
    if (e.target.id === "dlg") { $("#dlg").close(); return; }
    if (!t) { var mm = e.target.closest(".m"); if (mm) { var was = mm.classList.contains("is-open"); $$(".m.is-open").forEach(function (x) { x.classList.remove("is-open"); }); mm.classList.toggle("is-open", !was); } return; }
    var g = function (a) { return t.getAttribute(a); };
    if (t.hasAttribute("data-close")) { $("#dlg").close(); return; }
    if (g("data-ch")) return go(g("data-ch"));
    if (g("data-filter")) { S.filter = g("data-filter"); S.q = ""; $("#q").value = ""; return renderRows(); }
    if (g("data-doc")) return openDoc(g("data-doc"), g("data-in"));
    if (g("data-pin")) { var p = S.api.messages(S.conv, S.ch).filter(function (m) { return m.id === g("data-pin"); })[0]; S.api.pin(S.conv, p.id, !p.pin); return say(p.pin ? "Message désépinglé" : "Message épinglé"); }
    if (g("data-agree")) { S.api.agree(S.conv, g("data-agree")); return say("Votre accord est enregistré"); }
    if (g("data-release")) return S.api.release(S.conv, g("data-release"), true);
    if (g("data-refuse")) return S.api.release(S.conv, g("data-refuse"), false);
    if (g("data-report")) { dlg('<form class="stack g4" id="rp"><h2 class="t-section">Signaler ce message</h2><p class="sm c2">Un agent INFLUXX l\'examinera. L\'auteur n\'est pas prévenu.</p><fieldset class="stack"><legend class="label">Motif</legend>' + ["Propos déplacés ou agressifs", "Tentative de sortir de la plateforme", "Soupçon d'usurpation", "Contenu illicite"].map(function (r) { return '<label class="choice"><input type="radio" name="r" required>' + r + "</label>"; }).join("") + '</fieldset><div class="actions"><button class="btn btn--primary" type="submit">Signaler</button><button class="btn btn--text" type="button" data-close>Annuler</button></div></form>'); return; }
    if (g("data-goto")) { var el = document.getElementById(g("data-goto")); if (el) { el.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); el.classList.remove("is-hit"); void el.offsetWidth; el.classList.add("is-hit"); } return; }
    if (g("data-pop")) { var mn = document.getElementById(g("data-pop")); mn.hidden = !mn.hidden; t.setAttribute("aria-expanded", String(!mn.hidden)); if (!mn.hidden) $("button", mn).focus(); return; }
    if (g("data-add")) { var D = DOCS[g("data-add")]; S.docs[dk(S.conv, S.ch)] = { label: D[0], art: D[1], size: D[2] }; renderComposer(); return $("#txt").focus(); }
    if (g("data-emo")) { var x = $("#txt"), a = x.selectionStart; x.setRangeText(g("data-emo"), a, x.selectionEnd, "end"); S.drafts[dk(S.conv, S.ch)] = x.value; $("#pop-emo").hidden = true; canGo(); return x.focus(); }
    if (g("data-as")) { location.hash = g("data-as") + (window.innerWidth >= 1024 ? "/c123/commun" : ""); return; }
    switch (g("data-act")) {
      case "panel": S.panel = !wantPanel(); renderPanel(); break;
      case "who": whoCanRead(); break;
      case "keys": keys(); break;
      case "group": S.group = S.group === "date" ? "campagne" : "date"; t.setAttribute("aria-pressed", String(S.group === "campagne")); renderRows(); break;
      case "clear-q": S.q = ""; $("#q").value = ""; renderRows(); $("#q").focus(); break;
      case "write-influxx": var dct = S.api.list().filter(function (c) { return c.kind === "direct"; })[0]; location.hash = link(dct.id, "direct"); break;
      case "down": bottom(); break;
      case "rm-doc": delete S.docs[dk(S.conv, S.ch)]; renderComposer(); $("#txt").focus(); break;
      case "recap": askRecap(); break;
      case "edit": $("#warn").innerHTML = ""; $("#txt").focus(); break;
      case "force": submit(true); break;
      case "pause": askReason("pause"); break;
      case "close": askReason("close"); break;
      case "resume": S.api.setState(S.conv, "active"); break;
      case "archive": S.api.setState(S.conv, "archivee"); break;
      case "unread": S.api.markUnread(S.conv, S.ch); location.hash = "#" + S.role; break;
      case "simulate": simulate(); break;
      case "theme": var l = document.documentElement.getAttribute("data-theme") === "clair"; setTheme(l ? "sombre" : "clair"); break;
      case "reset": location.reload(); break;
    }
  });
  function setTheme(t) { document.documentElement.setAttribute("data-theme", t); var b = $('[data-act="theme"]'); if (b) { b.setAttribute("aria-pressed", String(t === "clair")); } }
  document.addEventListener("input", function (e) {
    if (e.target.id === "q") { S.q = e.target.value; renderRows(); }
    if (e.target.id === "txt") { var k = dk(S.conv, S.ch), had = !!S.drafts[k]; S.drafts[k] = e.target.value; grow(); canGo(); if (BRIDGE) { if (!had) S.api.setTyping(S.conv, S.ch, true); clearTimeout(S.tt); var a = S.conv, b = S.ch; S.tt = setTimeout(function () { S.api.setTyping(a, b, false); }, 2500); } }
  });
  document.addEventListener("change", function (e) { if (e.target.id === "stage") S.api.setStage(S.conv, e.target.value); });
  document.addEventListener("submit", function (e) {
    e.preventDefault(); var f = e.target;
    if (f.id === "form") submit();
    if (f.id === "nf") { var n = $("#nt"); if (n.value.trim()) { S.api.addNote(S.conv, n.value.trim()); renderPanel(); $("#nt").focus(); } }
    if (f.id === "rf") { var r = new FormData(f).get("r"), kd = f.getAttribute("data-kind"); $("#dlg").close(); S.api.setState(S.conv, kd === "pause" ? "pause" : "close", r); }
    if (f.id === "rp") { dlg('<h2 class="t-section">Signalement reçu</h2><p class="c2">Un agent INFLUXX l\'examine sous un jour ouvré.</p><div class="actions"><button class="btn btn--secondary" type="button" data-close>Fermer</button></div>'); }
    if (f.id === "rcf") { var rows = []; new FormData(f).forEach(function (v, k) { if (v.trim()) rows.push([k, v.trim()]); }); $("#dlg").close(); S.api.send(S.conv, "commun", { recap: rows }); bottom(); }
  });
  document.addEventListener("keydown", function (e) {
    var t = e.target, typing = /INPUT|TEXTAREA|SELECT/.test(t.tagName);
    if (t.id === "txt" && e.key === "Enter" && !e.shiftKey && !e.isComposing && window.innerWidth >= 1024) { e.preventDefault(); submit(); return; }
    if (e.key === "Escape") { var op = $$(".menu").filter(function (m) { return !m.hidden; })[0]; if (op) { op.hidden = true; $('[data-pop="' + op.id + '"]').focus(); } else if (t.id === "q" && S.q) { S.q = ""; t.value = ""; renderRows(); } }
    if (t.getAttribute("role") === "tab" && /^Arrow(Left|Right)$/.test(e.key)) { var tabs = $$(".sw [role=tab]"), i = tabs.indexOf(t) + (e.key === "ArrowRight" ? 1 : -1), n = tabs[(i + tabs.length) % tabs.length]; S.kb = true; e.preventDefault(); go(n.getAttribute("data-ch")); return; }
    if (typing || e.ctrlKey || e.metaKey || e.altKey || $("#dlg").open || !isAgent()) return;
    if (e.key === "/") { e.preventDefault(); $("#q").focus(); }
    if (e.key === "?") keys();
    if (/^[123]$/.test(e.key) && S.conv && !/^d/.test(S.conv)) go(["marque", "commun", "createur"][e.key - 1]);
    if (/^[jk]$/i.test(e.key)) { var a = $$(".cv"), j = a.findIndex(function (x) { return x.getAttribute("aria-current"); }) + (/j/i.test(e.key) ? 1 : -1); if (a[j]) { location.hash = a[j].getAttribute("href"); a[j].scrollIntoView({ block: "nearest" }); } }
  });
  /* Téléphone : glisser d'un espace à l'autre, dans la même géométrie que le sélecteur. */
  var sx = null, sy = 0;
  document.addEventListener("touchstart", function (e) { var r = e.target.closest(".scroll"); sx = r ? e.touches[0].clientX : null; sy = e.touches[0].clientY; }, { passive: true });
  document.addEventListener("touchend", function (e) { if (sx === null) return; var dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy; sx = null; if (Math.abs(dx) < 70 || Math.abs(dy) > 50) return; var tabs = $$(".sw [role=tab]"), i = tabs.findIndex(function (x) { return x.getAttribute("aria-selected") === "true"; }), n = tabs[i + (dx < 0 ? 1 : -1)]; if (n) go(n.getAttribute("data-ch")); }, { passive: true });
  window.addEventListener("resize", function () { if (S.api && S.panel === null) renderPanel(); });
  window.addEventListener("hashchange", route);

  /* Pont entre cadres : seules les opérations circulent, chaque cadre garde ses propres droits d'affichage. */
  if (BRIDGE) { MSG.setBridge(function (op) { parent.postMessage({ influxxOp: op }, "*"); }); window.addEventListener("message", function (e) { if (e.source !== parent || !e.data) return; if (e.data.influxxOp) MSG.receive(e.data.influxxOp); if (e.data.influxxTheme) setTheme(e.data.influxxTheme); if (e.data.influxxGo) location.hash = e.data.influxxGo; }); }
  if (EMBED) document.body.classList.add("is-embed");
  if (/clair/.test(qs)) setTheme("clair");
  if (!location.hash) history.replaceState(null, "", qs + "#commercial" + (window.innerWidth >= 1024 ? "/c123/commun" : ""));
  route();
})();
