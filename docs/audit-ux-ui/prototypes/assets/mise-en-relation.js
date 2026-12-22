/*
 * mise-en-relation.js — interface de la maquette de la demande de mise en relation et de la candidature (Lot 4B), sans dépendance.
 * Elle ne connaît que l'API de mise-en-relation-store.js : elle ne peut pas afficher ce qu'elle n'a pas reçu.
 * Adresse : #<rôle>/<écran>[/<argument>[/<variante>]] — marque : profil, demandes, accepter/<id> ;
 *           créateur : campagne, candidater/<campagne>[/recap], candidatures, invitations, accepter/<id> ;
 *           commercial : file.   Cadres : ?cadre masque le bandeau ; ?pont relie trois cadres.
 */
(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var ic = function (n, c) { return '<svg class="i ' + (c == null ? "i--sm" : c) + '" aria-hidden="true"><use href="#i-' + n + '"/></svg>'; };
  var qs = location.search, EMBED = /cadre/.test(qs), BRIDGE = /pont/.test(qs);
  var ROLE = { marque: "brand", createur: "creator", commercial: "agent" };
  var NAMES = { marque: "Nike", createur: "Lina Foulée", commercial: "Camille D." };
  var S = { role: "marque", screen: "", arg: "", v: "", api: null, form: null, req: null, flash: null, tab: "actives", opener: null, local: false };
  var app = $("#app"), dlgEl = $("#dlg"), uid = 0;

  /* ---------- Dates et petites pièces ---------- */
  function two(x) { return String(x).padStart(2, "0"); }
  function fdate(t) { return new Date(t).toLocaleDateString("fr-FR", { day: "numeric", month: "long" }); }
  function ftime(t) { var d = new Date(t); return d.getHours() + " h " + two(d.getMinutes()); }
  function plus7(t) { return fdate(t + 7 * 864e5); }
  function ago(t) { var m = Math.max(1, Math.round((MER.now() - t) / 6e4)); if (m < 60) return "il y a " + m + " min"; if (m < 1440) return "il y a " + Math.floor(m / 60) + " h"; return "il y a " + Math.floor(m / 1440) + " j"; }
  function say(m) { var r = $("#announcer"); r.textContent = ""; setTimeout(function () { r.textContent = m; }, 60); }
  function tip(text, cls) { var id = "tp" + (++uid); return '<span class="tip ' + (cls || "") + '"><button type="button" class="tip__b" aria-label="Précision" aria-describedby="' + id + '">' + ic("info") + '</button><span class="tip__t" role="tooltip" id="' + id + '">' + text + "</span></span>"; }
  function gap(title, text) { return '<details class="gap"><summary>' + ic("triangle-alert") + "<b>Écart · " + esc(title) + "</b></summary><p>" + text + "</p></details>"; }
  function badge(b) { return '<span class="badge' + (b[2] ? " badge--" + b[2] : "") + '">' + ic(b[1], "") + esc(b[0]) + "</span>"; }
  /* Détection d'une coordonnée : elle signale, ne bloque jamais, ne modifie pas le texte et n'en garde aucune copie (D46). */
  function contactish(t) { return /(https?:\/\/|www\.|\b[\w-]+\.(com|fr|io|me|net|org)\b|[\w.+-]+@[\w-]+|@[a-z0-9_.]{3,}|\+?\d[\d .-]{7,}\d)/i.test(t || ""); }
  var SIG = "Votre texte contient ce qui ressemble à une coordonnée. Retirez-la : les échanges avec la marque se font dans INFLUXX.";
  var SIG_B = "Votre texte contient ce qui ressemble à une coordonnée. Retirez-la : les échanges avec le créateur se font dans INFLUXX.";
  var SIG_A = "Ce texte contient ce qui ressemble à une coordonnée. Le texte n'est ni modifié ni copié ; vous pouvez le reformuler avant de valider.";
  function sig(msg) { return '<span class="fmsg fmsg--warn">' + ic("triangle-alert") + "<span>" + esc(msg) + " Vous pouvez envoyer quand même.</span></span>"; }
  function ph(c, cls) { return '<span class="ph ' + (cls || "") + '" aria-hidden="true">' + esc(c) + "</span>"; }
  function plate(b) { return '<span class="av av--brand" aria-hidden="true">' + esc(b.ini) + "</span>"; }
  function agentLine(r) { return "<b>" + esc(r.agent.name) + "</b>, commercial INFLUXX"; }
  function api() { return S.api; }

  /* ---------- Libellés d'état : un seul tableau, jamais dans les écrans ---------- */
  function status(r) {
    var role = S.role === "marque" ? "brand" : "creator", app_ = r.origin === "application", s = r.state, me = role === "brand";
    var T = {
      review: [me ? "En cours d'examen" : "Envoyée", "hourglass", "", me ? "intro.status.review" : "application.status.sent", me ? "En cours d'examen par INFLUXX. Réponse sous 1 jour ouvré." : "Candidature envoyée. Un commercial INFLUXX l'examine. Réponse sous 1 jour ouvré."],
      late: ["Plus long que prévu", "clock", "warning", me ? "intro.status.late" : "application.status.late", me ? "Votre demande prend plus de temps que prévu. Un commercial INFLUXX la traite." : "Votre candidature prend plus de temps que prévu. Un commercial INFLUXX la traite."],
      respond: ["À examiner", "circle-alert", "info", "intro.accept.title", "Cette mise en relation attend votre réponse."],
      waiting: [app_ && !me ? "Transmise à la marque" : "En attente de l'autre partie", app_ && !me ? "circle-check" : "hourglass", "info", app_ && !me ? "application.status.forwarded" : "intro.status.waitingOther",
        app_ && !me ? "Transmise à la marque le " + fdate(r.valAt || 0) + ". Elle répond sous 7 jours." : "Vous avez accepté le " + fdate(r.accAt || 0) + ". Nous attendons la réponse de l'autre partie."],
      opened: ["Ouverte", "handshake", "success", "intro.status.opened", "Mise en relation ouverte — référence " + r.ref + "."],
      refused: ["Non transmise", "circle-x", "error", app_ ? "application.status.rejected" : "intro.refused.typed", r.msg ? r.msg.text : ""],
      declined: ["Clôturée", "circle-x", "", "intro.declined.neutral", "INFLUXX n'a pas pu ouvrir cette mise en relation."],
      withdrawn: ["Retirée", "x", "", "intro.status.withdrawn", "Vous avez retiré " + (me ? "cette demande" : "votre candidature") + " le " + fdate(r.endAt || 0) + "."],
      closed: ["Clôturée", "circle-x", "", app_ ? "application.status.closed" : "intro.status.closed", "Cette mise en relation est clôturée." + (r.closedCause ? " " + r.closedCause : "")]
    };
    var t = T[s]; return { b: [t[0], t[1], t[2]], k: t[3], text: t[4] };
  }

  /* ---------- Coquilles ---------- */
  function shell(inner) {
    var r = S.role, s = S.screen, b = r === "marque";
    if (r === "commercial") {
      app.className = "mx mx--agent bo";
      app.innerHTML = '<aside class="bo-rail mx-rail" aria-label="Navigation du backoffice"><div class="bo-rail__head">INFLUXX<span>Backoffice</span></div><nav class="bo-nav" aria-label="Rubriques">' +
        '<a href="proto-bo-accueil.html">' + ic("layout-grid", "") + 'Tableau de bord</a><a class="is-current" aria-current="page" href="#commercial/file">' + ic("inbox", "") + 'Files<span class="n">' + (MER.connect("agent").queue().filter(function (x) { return x.state === "pending_review" || x.state === "late"; }).length || "") + '</span></a><a href="proto-messagerie.html#commercial">' + ic("message-square", "") + 'Conversations</a><a href="proto-bo-fiche-compte.html">' + ic("users", "") + 'Comptes</a><a href="proto-bo-recherche.html">' + ic("search", "") + 'Créateurs</a><a href="proto-bo-admin.html">' + ic("settings", "") + 'Administration</a></nav>' +
        '<div class="bo-rail__foot stack g2"><button class="btn btn--secondary" type="button">' + ic("log-out") + "Se déconnecter</button></div></aside>" +
        '<div class="bo-env mx-band"><span><b>LOCAL</b><span class="lg-only"> — development — envois : redirigés vers les adresses internes</span></span><span>Camille D. · Commercial</span></div>' +
        '<main class="mx-main"><div class="mer-scroll" id="scroll">' + inner + "</div></main>" +
        '<nav class="mx-tabbar mx-tabbar--2" aria-label="Navigation principale"><a class="is-current" aria-current="page" href="#commercial/file">' + ic("inbox", "") + 'À traiter</a><a href="proto-messagerie.html#commercial">' + ic("message-square", "") + "Conversations</a></nav>";
      return;
    }
    var cur = function (k) { return k ? ' class="m-nav__link is-current" aria-current="page"' : ' class="m-nav__link"'; };
    var cell = function (x) { return '<li class="m-nav__cell"><a' + (x[3] ? ' class="m-nav__link is-current" aria-current="page"' : ' class="m-nav__link"') + ' href="' + x[2] + '">' + ic(x[1], "") + "<span>" + x[0] + "</span></a></li>"; };
    var lst, rel, sub;
    var pend = r === "marque" ? api().requests().filter(function (x) { return x.state === "respond"; }).length : api().invites().filter(function (x) { return x.state === "respond"; }).length;
    var n = pend ? '<span class="n" data-n>' + pend + "</span>" : "";
    if (b) {
      lst = [["Accueil", "house", "proto-accueils.html#marque"], ["Campagnes", "megaphone", "proto-mes-campagnes.html"], ["Créateurs", "users", "proto-recherche.html", s === "profil"]];
      rel = ["Mises en relation", "Relations", "#marque/demandes", s === "demandes" || s === "accepter"];
      sub = [["Demandes" + n, "#marque/demandes", rel[3]], ["Conversations", "proto-messagerie.html#marque", false]];
    } else {
      lst = [["Accueil", "house", "proto-accueils.html#createur"], ["Campagnes", "megaphone", "#createur/campagne", s === "campagne" || s === "candidater"], ["Candidatures", "file-text", "#createur/candidatures", s === "candidatures"]];
      rel = ["Mes relations", "Relations", "#createur/invitations", s === "invitations" || s === "accepter"];
      sub = [["Invitations" + n, "#createur/invitations", rel[3]], ["Conversations", "proto-messagerie.html#createur", false]];
    }
    app.className = "mx mx--member";
    app.innerHTML = '<div class="m-col"><header class="m-head"><a class="m-brand" href="#' + r + '">INFLUXX</a><span class="role role--' + (b ? "brand" : "creator") + '">Espace ' + (b ? "marque" : "créateur") + "</span></header>" +
      '<nav class="m-nav" aria-label="Navigation principale"><ul class="m-nav__list">' + lst.slice(0, b ? 3 : 3).map(cell).join("") +
      '<li class="m-nav__cell"><a class="m-nav__link' + (rel[3] ? " is-ancestor" : "") + '" href="' + rel[2] + '">' + ic("handshake", "") + '<span class="lg-hide">' + rel[1] + '</span><span class="lg-only">' + rel[0] + '</span></a><div class="m-sub">' + sub.map(function (x) { return '<a href="' + x[1] + '"' + (x[2] ? ' class="is-current" aria-current="page"' : "") + ">" + x[0] + "</a>"; }).join("") + "</div></li>" +
      cell(["Compte", "user-round", b ? "proto-profil-marque.html#profil" : "proto-profil.html#profil"]) + "</ul></nav>" +
      '<footer class="m-foot"><p class="sm c2">Connecté avec ' + (b ? "sarah.lemoine" : "lina.foulee") + '@example.test</p><button class="btn btn--secondary" type="button">' + ic("log-out", "") + "Se déconnecter</button></footer></div>" +
      '<main class="mx-main"><div class="mer-scroll" id="scroll">' + inner + "</div></main>";
  }
  function head(title, sub, extra) { return '<header class="page-head"><div class="page-head__row"><div class="stack stack--2"><h1 class="t-page" id="h1" tabindex="-1">' + title + "</h1>" + (sub ? '<p class="c2 measure">' + sub + "</p>" : "") + "</div>" + (extra || "") + "</div></header>"; }
  function page(inner, cls) { return '<div class="m-page mer-page ' + (cls || "") + '">' + inner + "</div>"; }
  function flash() { var f = S.flash; S.flash = null; return f ? '<div class="notice notice--success" role="status">' + ic("circle-check") + "<span>" + f + "</span></div>" : ""; }
  function crumbTabs(cur) {
    var b = S.role === "marque";
    return '<nav class="tabs" aria-label="Mises en relation"><a href="#' + (b ? "marque/demandes" : "createur/invitations") + '"' + (cur ? ' aria-current="page"' : "") + ">" + (b ? "Demandes" : "Invitations") + '</a><a href="proto-messagerie.html#' + S.role + '">Conversations</a></nav>';
  }

  /* ---------- Marque : profil anonymisé et demande (M5) ---------- */
  function scrProfil() {
    var c = api().creator("lina"), p = api().pair("lina"), q = api().counters(), cap = q.queued >= q.cap, box;
    if (p.state === "brand_unpublished") box = '<button class="btn btn--primary btn--block" type="button" aria-disabled="true" aria-describedby="why">Demander une mise en relation</button><p class="notice notice--warning" id="why">' + ic("triangle-alert") + "<span>Publiez le profil de votre marque pour demander une mise en relation. <a class=\"lnk\" href=\"proto-profil-marque.html#profil\">Compléter le profil</a></span></p>";
    else if (p.state === "open") box = '<span class="badge badge--success">' + ic("handshake", "") + "Mise en relation ouverte</span><p class=\"sm c2\">Référence " + esc(p.ref) + '.</p><a class="btn btn--primary btn--block" href="proto-messagerie.html#marque">Ouvrir la conversation</a>';
    else if (p.state === "requested") box = '<button class="btn btn--secondary btn--block" type="button" aria-disabled="true" aria-describedby="why">Demander une mise en relation</button><p class="notice notice--info" id="why" role="status">' + ic("clock") + "<span>Demande envoyée le " + fdate(p.at) + '. <a class="lnk" href="#marque/demandes">Suivre dans Demandes</a></span></p>';
    else if (cap) box = '<button class="btn btn--primary btn--block" type="button" aria-disabled="true" aria-describedby="why">Demander une mise en relation</button><p class="notice notice--warning" id="why">' + ic("triangle-alert") + "<span>Vous avez " + q.cap + " demandes en file, c'est le maximum. Retirez-en une ou attendez une réponse. <a class=\"lnk\" href=\"#marque/demandes\">Voir mes demandes</a></span></p>";
    else box = '<button class="btn btn--primary btn--block btn--lg" type="button" data-act="open-req">Demander une mise en relation</button><p class="sm c2">Un commercial INFLUXX vérifie, puis vous acceptez tous les deux. Rien n\'est communiqué avant.' + tip("Aucune conversation ne s'ouvre sans validation d'un commercial puis acceptation des deux parties (D45). Jamais d'e-mail ni de téléphone (D46).") + "</p>";
    return page(
      '<header class="page-head"><p class="overline">Profil anonymisé</p><div class="pcard">' + ph(c.alias.slice(0, 2)) + '<div><h1 class="pcard__id" id="h1" tabindex="-1">' + esc(c.alias) + '</h1><p class="c2">' + esc(c.line) + "</p></div></div></header>" +
      '<div class="two"><div class="stack stack--5"><section class="card" aria-labelledby="h-com"><h2 class="t-card" id="h-com">Communauté et rythme</h2><dl class="props"><dt>Communauté</dt><dd>' + esc(c.reach) + "</dd><dt>Rythme de publication</dt><dd>" + esc(c.rhythm) + "</dd><dt>Commentaires moyens</dt><dd>" + esc(c.comments) + '</dd></dl></section>' +
      '<p class="notice notice--info">' + ic("eye-off") + "<span>Ce profil est anonymisé. Son identité n'est révélée qu'après l'acceptation des deux parties.</span></p>" +
      '<p class="sm"><a class="lnk" href="proto-profil-anonyme.html">Voir le profil anonymisé complet</a></p></div>' +
      '<aside class="card" aria-labelledby="h-mer"><h2 class="t-card" id="h-mer">Mise en relation</h2>' + box + "</aside></div>");
  }
  function reqDialog() {
    var c = api().creator("lina"), camps = api().campaigns("lina"), st = S.req;
    var opts = '<option value="">Sans campagne</option>' + camps.map(function (x) { return '<option value="' + x.id + '"' + (x.busy ? " disabled" : "") + (st.campaign === x.id ? " selected" : "") + ">" + esc(x.name) + (x.busy ? " — déjà en cours" : "") + "</option>"; }).join("");
    return '<div class="mer-dlg__h"><div class="stack"><h2 class="t-section" id="dlg-t">Demander une mise en relation</h2><p class="sm c2">Profil ' + esc(c.alias) + " · " + esc(c.line) + '</p></div><button class="icb" type="button" data-act="close" aria-label="Fermer">' + ic("x", "") + "</button></div>" +
      '<form novalidate data-form="req" class="stack stack--4"><div id="err"></div>' +
      '<div class="field"><div class="field__top"><div class="field__head"><label class="label" for="f-camp">Campagne</label><span class="req">Facultatif</span></div></div><div class="select"><select class="control" id="f-camp" name="campaign">' + opts + '</select>' + ic("chevron-down") + "</div></div>" +
      '<div class="field"><div class="field__top"><div class="field__head"><label class="label" for="f-motive">Votre message</label><span class="req">Obligatoire</span>' + tip("Ce texte est lu par le commercial INFLUXX qui traitera votre demande. Il n'est pas transmis tel quel.") + '</div><p class="help" id="h-motive">Pourquoi ce créateur ? Ne mettez ni adresse, ni numéro, ni lien : tout se passe dans INFLUXX.</p></div>' +
      '<textarea class="control" id="f-motive" name="motive" rows="4" maxlength="1000" aria-describedby="h-motive sig c-motive">' + esc(st.motive) + '</textarea><div class="row row--between"><div id="sig" aria-live="polite">' + (contactish(st.motive) ? sig(SIG_B) : "") + '</div><span class="count" id="c-motive">' + st.motive.length + " / 1000</span></div></div>" +
      '<section class="stack stack--3" aria-labelledby="h-next"><h3 class="t-block" id="h-next">Ce qui se passe ensuite</h3><ol class="next"><li><span>Un commercial INFLUXX examine votre demande. Réponse sous 1 jour ouvré.</span></li><li><span>S\'il la valide, le créateur est invité à accepter. Il ne voit rien d\'ici là.</span></li><li><span>Si vous avez tous deux accepté, les identités sont révélées et une conversation s\'ouvre avec votre commercial. Jamais d\'e-mail ni de téléphone.</span></li></ol></section>' +
      '<div class="field"><label class="choice"><input type="checkbox" id="f-cgu" name="cgu" aria-describedby="e-cgu"' + (st.cgu ? " checked" : "") + '><span>J\'ai pris connaissance des conditions générales d\'utilisation (version ' + MER.CGU.v + " du " + MER.CGU.date + '), dont la clause de non-contournement. <a class="lnk" href="#" data-act="noop">Lire les CGU</a></span></label><p class="fmsg fmsg--error" id="e-cgu" hidden>' + ic("circle-alert") + "<span>Cochez la case pour envoyer votre demande.</span></p></div>" +
      '<div class="mer-dlg__f"><button class="btn btn--secondary" type="button" data-act="close">Annuler</button><button class="btn btn--primary" type="submit" id="f-go" aria-disabled="' + (st.cgu ? "false" : "true") + '">Envoyer la demande</button></div></form>';
  }
  function reqDone(e) {
    return '<div class="mer-dlg__h"><h2 class="t-section" id="dlg-t" tabindex="-1">Demande envoyée</h2><button class="icb" type="button" data-act="close" aria-label="Fermer">' + ic("x", "") + '</button></div><div class="notice notice--success" role="status">' + ic("circle-check") + "<span>Référence " + esc(e.ref) + ". Un commercial INFLUXX l'examine : réponse sous 1 jour ouvré.</span></div>" +
      '<p class="c2">Le créateur ne reçoit rien tant que votre demande n\'est pas validée. Vous retrouvez son état dans <b>Demandes</b>.</p><div class="mer-dlg__f"><button class="btn btn--secondary" type="button" data-act="close">Fermer</button><a class="btn btn--primary" href="#marque/demandes" data-act="close">Voir mes demandes</a></div>';
  }

  /* ---------- Liste commune des demandes et des candidatures (M6, C8) ---------- */
  function card(r, o) {
    var b = S.role === "marque", st = status(r), t, sub, acts = "";
    if (b) { t = r.party.revealed ? r.party.name + " (" + r.party.alias + ")" : "Profil " + r.party.alias; sub = (r.campaign ? r.campaign.name : "Hors campagne") + " · " + r.party.line; }
    else { t = r.campaign ? r.campaign.name : "Hors campagne"; sub = r.party.name + (r.origin === "application" ? "" : " · invitation"); }
    if (r.state === "respond") acts += '<a class="btn btn--primary" href="#' + S.role + "/accepter/" + r.id + '">Examiner et répondre</a>';
    if (r.convo) acts += '<a class="btn btn--primary" href="proto-messagerie.html#' + S.role + '">' + ic("message-square", "") + "Ouvrir la conversation</a>";
    if (r.canWithdraw) acts += '<button class="btn btn--secondary" type="button" data-act="withdraw" data-id="' + r.id + '">' + (b ? "Retirer la demande" : "Retirer ma candidature") + "</button>";
    if (r.state === "refused" && r.msg && r.msg.fixable && !b && r.campaign) acts += '<a class="btn btn--secondary" href="#createur/candidater/' + r.campaign.id + '">Candidater à nouveau</a>';
    var note = r.state === "refused" && r.msg ? '<p class="sm c2">' + (r.msg.fixable ? "Vous pouvez corriger et " + (b ? "refaire une demande." : "candidater à nouveau.") : "Cette décision ne peut pas être corrigée.") + "</p>" : "";
    var ctx = r.state === "respond" ? "<p>" + esc(banner(r)) + "</p>" : '<p data-k="' + st.k + '">' + esc(st.text) + "</p>";
    return '<li class="rq' + (r.state === "late" ? " rq--late" : "") + (r.state === "respond" ? " rq--act" : "") + '"><div class="rq__top">' + (b ? (r.party.revealed ? ph(r.party.ini, "ph--md") : ph(r.party.alias.slice(0, 2), "ph--md")) : plate(r.brandObj)) + '<div class="grow"><p class="rq__t">' + esc(t) + '</p><p class="rq__s">' + esc(sub) + " · " + esc(r.ref) + " · " + fdate(r.at) + "</p></div>" + badge(st.b) + "</div>" + ctx + note +
      (r.motive && !o.nomotive ? '<p class="rq__m"><span class="sr-only">' + (r.own ? "Votre message : " : "Message de l'autre partie, relu par le commercial : ") + "</span>" + esc(r.motive) + "</p>" : "") + (acts ? '<div class="rq__a">' + acts + "</div>" : "") + "</li>";
  }
  function banner(r) {
    var b = S.role === "marque";
    if (r.origin === "proposal") return b ? "INFLUXX vous propose un créateur pour cette campagne." : "INFLUXX vous propose cette campagne.";
    if (r.origin === "application") return "Un créateur a candidaté à votre campagne — INFLUXX a validé sa candidature.";
    return r.campaign ? "Une marque souhaite vous rencontrer sur cette campagne." : "Une marque souhaite vous rencontrer.";
  }
  function skeleton() { return '<div class="stack stack--3" aria-busy="true" role="status"><span class="sr-only">Chargement…</span>' + [0, 1, 2].map(function () { return '<div class="rq"><div class="skel skel--line" style="width:40%"></div><div class="skel skel--line" style="width:85%"></div><div class="skel skel--line" style="width:30%"></div></div>'; }).join("") + "</div>"; }
  function fail() { return '<div class="notice notice--warning" role="alert">' + ic("triangle-alert") + '<span>Impossible de charger la liste. Vos demandes ne sont pas perdues. <button class="lnk" type="button" data-act="retry">Réessayer</button></span></div>'; }
  function empty(title, text, cta) { return '<div class="empty-state">' + ic("handshake", "i--lg") + '<h2 class="t-card">' + title + '</h2><p class="c2">' + text + "</p>" + (cta || "") + "</div>"; }

  function scrDemandes() {
    var q = api().counters(), L = api().requests().sort(function (a, b) { return (b.state === "respond") - (a.state === "respond"); }), v = S.arg, body;
    if (v === "chargement") body = skeleton(); else if (v === "erreur") body = fail();
    else if (v === "vide" || !L.length) body = empty("Aucune demande pour le moment", "Cherchez un créateur, ouvrez son profil anonymisé et demandez une mise en relation.", '<a class="btn btn--primary" href="proto-recherche.html">Chercher des créateurs</a>');
    else body = '<ul class="stack stack--3" aria-label="Demandes">' + L.map(function (r) { return card(r, {}); }).join("") + "</ul>";
    var full = q.queued >= q.cap;
    return page(head("Mises en relation", "Chaque demande est vérifiée par un commercial INFLUXX avant d'être transmise." + tip("Le créateur ne voit rien d'une demande avant la validation. Un refus de sa part ne vous est jamais détaillé.")) + crumbTabs(true) + flash() +
      '<div class="quota"><div class="row row--between"><span>' + q.queued + " demandes en file sur " + q.cap + '</span>' + (full ? '<span class="late">' + ic("triangle-alert") + "Maximum atteint</span>" : "") + '</div><div class="meter' + (full ? " meter--full" : "") + '" role="meter" aria-valuemin="0" aria-valuemax="' + q.cap + '" aria-valuenow="' + Math.min(q.queued, q.cap) + '" aria-label="Demandes en file"><span style="width:' + Math.min(100, q.queued / q.cap * 100) + '%"></span></div></div>' + body +
      gap("intitulé du sous-menu", "<code>17</code> §4.6 nomme la page « Mises en relation ». La maquette l'intitule ainsi et appelle son sous-menu « Demandes », en face de « Conversations » (D74). À valider."));
  }

  /* ---------- Créateur : fiche campagne, candidature (C6, C7), mes candidatures (C8), invitations ---------- */
  function blocker(campId) {
    var v = S.v || (S.screen === "campagne" ? S.v : ""), q = api().counters(), m = api().mine(campId), c = api().camp(campId);
    if (v === "profilBrouillon") return ["Publiez votre profil pour pouvoir candidater.", "Compléter mon profil", "proto-profil.html#profil", "application.blocked.profileDraft"];
    if (v === "verifie") return ["Cette campagne est réservée aux créateurs au profil vérifié.", "Demander la vérification", "proto-profil.html#verification", "application.blocked.verifiedOnly"];
    if (m || v === "deja") return ["Vous avez déjà candidaté à cette campagne.", "Voir ma candidature", "#createur/candidatures", "application.blocked.alreadyApplied"];
    if (q.used >= q.limit || v === "quota") return ["Vous avez atteint " + q.limit + " candidatures actives. Retirez-en une ou attendez une réponse.", "Voir mes candidatures", "#createur/candidatures", "application.quota.reached"];
    if (v === "format") return ["Cette campagne demande des formats que votre profil ne propose pas.", "Modifier mon profil", "proto-profil.html#formats", "application.blocked.noFormat"];
    return null;
  }
  function scrCampagne() {
    var id = S.arg || "course", c = api().camp(id), q = api().counters(), bl = blocker(id), box;
    var vr = bl ? '<button class="btn btn--primary btn--block btn--lg" type="button" aria-disabled="true" aria-describedby="why">Candidater</button><p class="notice notice--warning" id="why" data-k="' + bl[3] + '">' + ic("triangle-alert") + "<span>" + esc(bl[0]) + ' <a class="lnk" href="' + bl[2] + '">' + bl[1] + "</a></span></p>"
      : '<a class="btn btn--primary btn--block btn--lg" href="#createur/candidater/' + id + '">Candidater</a><p class="sm c2" data-k="campaign.application.validationNotice">Candidater n\'ouvre pas de conversation : votre candidature est examinée par un commercial INFLUXX.</p>';
    box = vr + '<p class="count" data-k="application.quota.remaining">' + q.used + " candidatures actives sur " + q.limit + ".</p>";
    return page('<header class="page-head"><div class="cbar">' + plate(c.brand) + '<div><p class="overline">Campagne · ' + esc(c.brand.name) + '</p><h1 class="t-page" id="h1" tabindex="-1">' + esc(c.name) + "</h1></div></div></header>" +
      '<div class="two"><div class="stack stack--5"><section class="card"><h2 class="t-card">Ce qui vous concerne</h2><dl class="props"><dt>Réseau</dt><dd>' + esc(c.network) + "</dd><dt>Livrables</dt><dd>" + esc(c.deliver) + "</dd><dt>Période</dt><dd>" + esc(c.period) + "</dd><dt>Candidatures jusqu'au</dt><dd>" + esc(c.deadline) + '</dd><dt>Rémunération</dt><dd>Précisée par votre commercial, commission incluse.</dd></dl></section>' +
      '<p class="sm"><a class="lnk" href="proto-campagnes-createur.html">Voir la fiche complète de la campagne</a></p>' +
      gap("bloc « Pour candidater »", "<code>17</code> §5.6 clôt la colonne (RUG-00). La maquette validée de la fiche (<code>proto-campagnes-createur.html</code>) garde un bloc « Candidater » à droite sur poste de travail et une barre fixe sur téléphone : repris tel quel. La ligne « tarif » du bloc est supprimée (D78) : le commercial précise la rémunération.") + "</div>" +
      '<aside class="card" aria-labelledby="h-c">' + '<h2 class="t-card" id="h-c">Pour candidater</h2>' + box + "</aside></div>");
  }
  function formCamp() { return api().camp(S.arg || "course"); }
  function profFormats(camp) { var mine = ["YouTube, vidéo", "YouTube, Short", "Instagram, Reel", "TikTok, vidéo"]; return camp.formats.filter(function (f) { return mine.indexOf(f) !== -1; }); }
  function ensureForm() {
    var id = S.arg || "course"; if (S.form && S.form.camp === id) return;
    var d = api().draft(id); S.form = { camp: id, motivation: d ? d.motivation : "", concept: d ? d.concept : "", formats: d ? d.formats.slice() : [], avail: false, cgu: false, saved: d ? d.at : null };
  }
  function errs() {
    var f = S.form, e = [], c = formCamp();
    if (f.motivation.trim().length < 120) e.push(["f-mot", "Votre motivation doit faire au moins 120 caractères (" + f.motivation.trim().length + " actuellement)."]);
    if (!profFormats(c).some(function (x) { return f.formats.indexOf(x) !== -1; })) e.push(["f-fmt0", "Choisissez au moins un format."]);
    if (!f.avail) e.push(["f-av", "Confirmez votre disponibilité sur la période."]);
    if (!f.cgu) e.push(["f-cgu2", "Cochez la case des conditions générales d'utilisation."]);
    return e;
  }
  function errsum(list) { return '<div class="errsum" role="alert" tabindex="-1" id="errsum"><p class="errsum__title">' + ic("circle-alert") + "Votre candidature n'est pas complète</p><ul>" + list.map(function (x) { return '<li><a href="#" data-act="focus" data-t="' + x[0] + '">' + esc(x[1]) + "</a></li>"; }).join("") + "</ul></div>"; }
  function scrCandidater() {
    var c = formCamp(), q = api().counters(); ensureForm(); var f = S.form, bl = blocker(c.id);
    if (bl) return page(head("Candidater", "") + '<div class="notice notice--warning" role="status" data-k="' + bl[3] + '">' + ic("triangle-alert") + "<span>" + esc(bl[0]) + ' <a class="lnk" href="' + bl[2] + '">' + bl[1] + "</a></span></div>");
    if (S.v === "recap") return scrRecap(c, f, q);
    var fm = profFormats(c), draftNote = f.saved ? "Brouillon repris du " + fdate(f.saved) + "." : "";
    return page(head("Candidater · " + esc(c.name), esc(c.brand.name) + ". Votre candidature est examinée par un commercial INFLUXX avant d'être transmise à la marque.") +
      '<div class="two"><form novalidate data-form="app" class="stack stack--5" aria-label="Candidature"><div id="err"></div>' +
      '<div class="field"><div class="field__top"><div class="field__head"><label class="label" for="f-mot">Votre motivation</label><span class="req">Obligatoire, 120 caractères au moins</span></div><p class="help" id="h-mot">Dites ce qui vous rend pertinent pour cette campagne. Ni adresse, ni numéro, ni lien.</p></div><textarea class="control" id="f-mot" name="motivation" rows="6" maxlength="2000" aria-describedby="h-mot sig-mot c-mot">' + esc(f.motivation) + '</textarea><div class="row row--between"><div id="sig-mot" aria-live="polite">' + (contactish(f.motivation) ? sig(SIG) : "") + '</div><span class="count" id="c-mot">' + f.motivation.length + " / 2000</span></div></div>" +
      '<div class="field"><div class="field__top"><div class="field__head"><label class="label" for="f-con">Votre idée de contenu</label><span class="req">Facultatif</span></div></div><textarea class="control" id="f-con" name="concept" rows="3" maxlength="1000" aria-describedby="sig-con c-con">' + esc(f.concept) + '</textarea><div class="row row--between"><div id="sig-con" aria-live="polite">' + (contactish(f.concept) ? sig(SIG) : "") + '</div><span class="count" id="c-con">' + f.concept.length + " / 1000</span></div></div>" +
      '<fieldset class="field"><legend class="label">Formats proposés <span class="req">Obligatoire</span>' + tip("Seuls les formats à la fois demandés par la campagne et présents sur votre profil sont proposés.") + '</legend><div class="formats">' + (fm.length ? fm.map(function (x, i) { return '<label class="choice"><input type="checkbox" name="fmt" id="f-fmt' + i + '" value="' + esc(x) + '"' + (f.formats.indexOf(x) !== -1 ? " checked" : "") + "><span>" + esc(x) + "</span></label>"; }).join("") : '<p class="c2">Aucun format commun avec votre profil.</p>') + "</div></fieldset>" +
      '<div class="stack stack--2"><label class="choice"><input type="checkbox" id="f-av" name="avail"' + (f.avail ? " checked" : "") + "><span>Je suis disponible sur la période : " + esc(c.period.toLowerCase()) + '.</span></label><label class="choice"><input type="checkbox" id="f-cgu2" name="cgu"' + (f.cgu ? " checked" : "") + "><span>J'ai pris connaissance des conditions générales d'utilisation (version " + MER.CGU.v + " du " + MER.CGU.date + ').</span></label></div>' +
      '<div class="row row--gap"><button class="btn btn--primary btn--lg" type="submit">Vérifier ma candidature</button><button class="btn btn--text" type="button" data-act="save-quit">Enregistrer et quitter</button><span class="saved" id="saved" role="status">' + (draftNote ? ic("check") + draftNote : "") + "</span>" + tip("Un brouillon n'est pas une candidature : INFLUXX ne le voit pas, la marque non plus, et il ne compte pas dans vos " + q.limit + " candidatures actives.", "tip--l") + "</div></form>" +
      '<aside class="stack stack--4"><div class="quota"><span data-k="application.quota.remaining">' + q.used + " candidatures actives sur " + q.limit + '.</span></div><p class="notice notice--info" data-k="application.submit.notice">' + ic("info") + "<span>La marque ne recevra votre candidature qu'après validation par INFLUXX.</span></p>" +
      gap("tarif", "<code>17</code> §5.6 prévoit un tarif proposé et le net estimé. Les deux sont retirés (D78, D48) : aucun montant n'est saisi ni annoncé côté créateur.") + "</aside></div>");
  }
  function scrRecap(c, f, q) {
    var e = errs(); if (e.length) { S.v = ""; return scrCandidater(); }
    return page(head("Vérifiez votre candidature", "Rien n'est encore envoyé.") +
      '<div class="two"><div class="stack stack--5"><dl class="props recap card"><dt>Campagne</dt><dd>' + esc(c.name) + " · " + esc(c.brand.name) + "</dd><dt>Formats</dt><dd>" + esc(f.formats.join(", ")) + "</dd><dt>Motivation</dt><dd>" + esc(f.motivation) + "</dd><dt>Idée de contenu</dt><dd" + (f.concept ? ">" + esc(f.concept) : ' class="empty">Non renseignée') + "</dd><dt>Disponibilité</dt><dd>Confirmée</dd><dt>Rémunération</dt><dd>Précisée par votre commercial, commission incluse.</dd></dl>" +
      (contactish(f.motivation + " " + f.concept) ? '<div class="notice notice--warning" role="status" data-k="application.errors.contactInText">' + ic("triangle-alert") + "<span>" + SIG + " Vous pouvez envoyer quand même ; le commercial pourra la refuser.</span></div>" : "") +
      '<div class="row row--gap"><button class="btn btn--primary btn--lg" type="button" data-act="send-app">Envoyer ma candidature</button><a class="btn btn--secondary" href="#createur/candidater/' + c.id + '">Modifier</a></div></div>' +
      '<aside class="stack stack--4"><div class="notice notice--info" data-k="application.submit.notice">' + ic("info") + "<span>La marque ne recevra votre candidature qu'après validation par INFLUXX.</span></div><div class=\"quota\"><span>Elle comptera parmi vos " + q.limit + " candidatures actives (" + (q.used + 1) + " sur " + q.limit + ").</span></div></aside></div>");
  }
  function scrCandidatures() {
    var q = api().counters(), v = S.arg, all = api().apps(), drafts = api().allDrafts(), act, fin, tab = S.tab, body, full = q.used >= q.limit;
    var ended = { refused: 1, declined: 1, withdrawn: 1, closed: 1 };
    act = all.filter(function (r) { return !ended[r.state]; }); fin = all.filter(function (r) { return ended[r.state]; });
    if (v === "vide") { act = []; fin = []; drafts = []; all = []; }
    var L = tab === "actives" ? act : fin;
    var dr = tab === "actives" ? drafts.map(function (d) { return '<li class="rq"><div class="rq__top">' + ic("pen-line", "") + '<div class="grow"><p class="rq__t">' + esc(d.campaign.name) + '</p><p class="rq__s">' + esc(d.campaign.brand) + " · brouillon du " + fdate(d.at) + '</p></div><span class="badge">' + ic("pen-line", "") + 'Brouillon</span></div><p class="sm c2">Visible de vous seul : ni INFLUXX ni la marque ne le voient, et il ne compte pas dans vos ' + q.limit + ' candidatures actives.</p><div class="rq__a"><a class="btn btn--primary" href="#createur/candidater/' + d.campaign.id + '">Reprendre</a></div></li>'; }).join("") : "";
    if (v === "chargement") body = skeleton(); else if (v === "erreur") body = fail();
    else if (!all.length && !drafts.length) body = empty("Vous n'avez pas encore candidaté", "Parcourez les campagnes ouvertes et candidatez à celles qui vous parlent.", '<a class="btn btn--primary" href="#createur/campagne">Voir les campagnes</a>');
    else body = (L.length || dr ? '<ul class="stack stack--3" aria-label="' + (tab === "actives" ? "Candidatures actives" : "Candidatures terminées") + '">' + dr + L.map(function (r) { return card(r, {}); }).join("") + "</ul>" : empty("Rien dans cet onglet", tab === "actives" ? "Vos candidatures en cours apparaissent ici." : "Les candidatures terminées apparaissent ici."));
    var tabs = '<nav class="tabs" aria-label="Candidatures"><a href="#" data-act="tab" data-t="actives"' + (tab === "actives" ? ' aria-current="page"' : "") + ">Actives " + '<span class="counter">' + (act.length + drafts.length) + '</span></a><a href="#" data-act="tab" data-t="finies"' + (tab === "finies" ? ' aria-current="page"' : "") + ">Terminées " + '<span class="counter">' + fin.length + "</span></a></nav>";
    return page(head("Mes candidatures", "Une candidature n'ouvre pas de conversation : elle est examinée par un commercial INFLUXX." + tip("Compte dans vos " + q.limit + " : une candidature envoyée, en examen ou transmise à la marque. Un brouillon, une mise en relation ouverte ou une candidature terminée ne comptent pas.")) + flash() +
      '<div class="quota"><div class="row row--between"><span data-k="' + (full ? "application.quota.reached" : "application.quota.remaining") + '">' + (full ? "Vous avez atteint " + q.limit + " candidatures actives." : q.used + " candidatures actives sur " + q.limit + ".") + "</span>" + (full ? '<span class="late">' + ic("triangle-alert") + "Maximum atteint</span>" : "") + '</div><div class="meter' + (full ? " meter--full" : "") + '" role="meter" aria-valuemin="0" aria-valuemax="' + q.limit + '" aria-valuenow="' + Math.min(q.used, q.limit) + '" aria-label="Candidatures actives"><span style="width:' + Math.min(100, q.used / q.limit * 100) + '%"></span></div>' + (full ? '<p class="sm">Retirez une candidature ou attendez une réponse pour en envoyer une nouvelle.</p>' : "") + "</div>" + tabs + body);
  }
  function scrInvitations() {
    var L = api().invites(), v = S.arg, body;
    if (v === "chargement") body = skeleton(); else if (v === "erreur") body = fail();
    else if (v === "vide" || !L.length) body = empty("Aucune invitation", "Quand une marque souhaite vous rencontrer, ou qu'INFLUXX vous propose une campagne, l'invitation arrive ici après validation d'un commercial.");
    else body = '<ul class="stack stack--3" aria-label="Invitations">' + L.map(function (r) { return card(r, {}); }).join("") + "</ul>";
    return page(head("Mes relations", "Une marque ne peut vous écrire qu'après votre acceptation et celle de votre commercial INFLUXX." + tip("Une invitation n'apparaît qu'après validation par un commercial INFLUXX.")) + crumbTabs(true) + flash() + body);
  }

  /* ---------- Écran d'acceptation et révélation (17 §7.2, 13 RG66 à RG70) ---------- */
  function scrAccepter() {
    var r = api().get ? api().get(S.arg) : null, b = S.role === "marque";
    if (!r) return page(head("Mise en relation introuvable", "Cette mise en relation n'existe pas ou n'est pas accessible.") + '<a class="btn btn--secondary" href="#' + S.role + (b ? "/demandes" : "/invitations") + '">Retour</a>');
    var st = status(r), back = '<a class="btn btn--secondary" href="#' + S.role + (b ? "/demandes" : "/invitations") + '">Retour à la liste</a>';
    if (r.state === "opened") return page(revealPage(r, b));
    if (r.state === "waiting") return page(head("Réponse enregistrée", "") + '<div class="acc"><div class="notice notice--info" role="status" data-k="intro.status.waitingOther">' + ic("hourglass") + "<span>" + esc(st.text) + "</span></div><p class=\"c2\">Sans réponse de l'autre partie avant le " + plus7(r.valAt || r.at) + ", la mise en relation est clôturée sans que rien ne soit révélé. " + tip("Aucune annulation après acceptation : une acceptation est un engagement (13 RG67).") + "</p>" + back + "</div>");
    if (r.state === "declined" || r.state === "closed" || r.state === "withdrawn") return page(head("Mise en relation clôturée", "") + '<div class="acc"><div class="notice notice--info" role="status">' + ic("info") + "<span>" + esc(st.text) + "</span></div>" + back + "</div>");
    if (r.state !== "respond") return page(head("Mise en relation", "") + '<div class="acc"><div class="notice notice--info">' + ic("info") + "<span>" + esc(st.text) + "</span></div>" + back + "</div>");
    var cinfo = r.campaign ? (b ? MER_CAMP(r.campaign.id) : api().camp(r.campaign.id)) : null;
    var other = b ? '<div class="who">' + ph(r.party.alias.slice(0, 2), "ph--md") + "<div><p><b>Profil " + esc(r.party.alias) + "</b></p><p class=\"sm c2\">" + esc(r.party.line) + " · " + esc(r.party.reach) + '</p></div></div><p class="sm c2">Identité révélée si vous acceptez tous les deux.</p>'
      : '<div class="who">' + plate(r.brandObj) + "<div><p><b>" + esc(r.party.name) + '</b></p><p class="sm c2">Marque. Aucune coordonnée n\'est communiquée.</p></div></div>';
    var h = "Mise en relation " + esc(r.ref), ag = r.agent.name;
    return page(head(h, "") +
      '<form class="acc" novalidate data-form="accept" data-id="' + r.id + '"><div class="acc__ban" role="status">' + ic("handshake", "") + "<span>" + esc(banner(r)) + "</span></div>" +
      '<dl class="props"><dt>Qui propose</dt><dd>' + agentLine(r) + '</dd><dt>Campagne</dt><dd>' + (cinfo ? "<b>" + esc(cinfo.name) + "</b> · " + esc(cinfo.deliver) + " · " + esc(cinfo.period) : "Hors campagne précise") + "</dd><dt>Rémunération</dt><dd>Précisée par " + esc(ag) + ", commission incluse.</dd><dt>" + (b ? "Le créateur" : "La marque") + "</dt><dd>" + other + '</dd><dt>Motif</dt><dd><blockquote class="rq__m">' + esc(r.motive || "—") + "</blockquote></dd></dl>" +
      '<div class="acc__out"><div><h3 class="t-block">' + ic("check") + " Si j'accepte</h3><p class=\"sm\">Mon identité et les informations révélables de mon profil — jamais mon e-mail ni mon téléphone — seront montrées à l'autre partie au même instant que les siennes me seront montrées. Une conversation s'ouvrira avec " + esc(ag) + ". Un e-mail de confirmation nous sera envoyé à tous les deux.</p></div>" +
      '<div><h3 class="t-block">' + ic("x") + " Si je refuse</h3><p class=\"sm\">Rien n'est révélé. L'autre partie n'apprend pas mon motif. Je peux être sollicité" + (b ? "" : "(e)") + " sur une autre campagne.</p></div>" +
      '<div><h3 class="t-block">' + ic("clock") + " Si je ne réponds pas</h3><p class=\"sm\">Une relance, puis clôture au bout de 7 jours (le " + plus7(r.valAt || r.at) + "), sans révélation.</p></div></div>" +
      '<p class="notice notice--info" data-k="intro.accept.ifAccepted">' + ic("shield-check") + "<span>" + esc(ag) + ", commercial INFLUXX, est présent dans la conversation à trois. Il peut aussi ouvrir des échanges séparés, toujours annoncés aux deux parties.</span></p>" +
      '<div class="field"><label class="choice"><input type="checkbox" id="f-acc" name="acc" aria-describedby="e-acc"><span data-k="intro.accept.consent">J\'accepte cette mise en relation. Mon identité et les informations de mon profil seront communiquées à l\'autre partie au moment où les siennes me seront communiquées. J\'ai pris connaissance des conditions générales d\'utilisation (version ' + MER.CGU.v + " du " + MER.CGU.date + '), dont la clause de non-contournement.</span></label><p class="fmsg fmsg--error" id="e-acc" hidden>' + ic("circle-alert") + "<span>Cochez la case pour accepter.</span></p>" +
      '<p class="sm c2">En clair : les échanges et le contrat passent par INFLUXX ; conclure en dehors avec cette ' + (b ? "personne" : "marque") + ' est contraire aux CGU. <a class="lnk" href="#" data-act="noop">Lire les CGU</a></p></div>' +
      '<div class="acc__cta"><button class="btn btn--primary btn--lg" type="submit" id="f-ok" aria-disabled="true">Accepter</button><button class="btn btn--secondary btn--lg" type="button" data-act="decline" data-id="' + r.id + '">Refuser</button></div>' +
      gap("exemple d'adresse web", "<code>17</code> §7.2 montre une adresse web dans le texte d'exemple. Elle est omise : aucune coordonnée ne circule (D46, RU-23).") +
      gap("variantes du bandeau", "<code>13</code> RG66 ne prévoit pas de bandeau pour une demande de contact sans campagne : la maquette retire « sur cette campagne ». À valider.") + "</form>");
  }
  function MER_CAMP(id) { return MER.connect("creator").camp(id); }
  function revealPage(r, b) {
    return head("Mise en relation ouverte", "Référence " + esc(r.ref) + ".") + '<div class="acc"><div class="notice notice--success" role="status" data-k="intro.status.opened">' + ic("circle-check") + "<span>Vous avez tous les deux accepté. Les identités sont révélées.</span></div>" +
      '<section class="card"><h2 class="t-card">' + (b ? "Le créateur" : "La marque") + '</h2><div class="who">' + (b ? ph(r.party.ini, "ph--md") : plate(r.brandObj)) + "<div><p><b>" + esc(r.party.name) + "</b></p>" + (b ? '<p class="sm c2">' + esc(r.party.line) + " · " + esc(r.party.reach) + "</p>" : "") + '</div></div><p class="sm c2">Aucune adresse e-mail ni numéro de téléphone n\'est communiqué : tout se passe dans la conversation.</p></section>' +
      "<p class=\"c2\">Une conversation à trois est ouverte avec " + agentLine(r) + ". Un e-mail de confirmation vous est envoyé, ainsi qu'à l'autre partie.</p>" +
      '<div class="acc__cta"><a class="btn btn--primary btn--lg" href="proto-messagerie.html#' + S.role + '">' + ic("message-square", "") + 'Ouvrir la conversation</a><a class="btn btn--secondary btn--lg" href="#' + S.role + (b ? "/demandes" : "/invitations") + '">Retour à la liste</a></div></div>';
  }

  /* ---------- Commercial : aperçu de la file (la file complète est celle de L4C) ---------- */
  var ORIG = { contact_request: "Demande de contact", application: "Candidature", proposal: "Proposition INFLUXX" };
  var AST = { pending_review: ["En file", "inbox", ""], in_review: ["En cours · Camille D.", "eye", "info"], late: ["En retard", "clock", "warning"], approved: ["Validée", "circle-check", "success"], opened: ["Ouverte", "handshake", "success"], rejected: ["Refusée", "circle-x", "error"], declined: ["Refus d'une partie", "circle-x", ""], withdrawn: ["Retirée", "x", ""], expired: ["Clôturée sans réponse", "clock", ""] };
  function seesOther(x) { if (x.ini === "agent") return x.exposed ? "Invitation reçue" : "Rien"; return x.exposed ? "Invitation reçue" : "Rien"; }
  function scrFile() {
    var Q = api().queue(), act = Q.filter(function (x) { return x.state === "pending_review" || x.state === "in_review" || x.state === "late"; }).sort(function (a, b) { return a.at - b.at; }), oth = Q.filter(function (x) { return act.indexOf(x) === -1; }).sort(function (a, b) { return b.at - a.at; });
    function item(x) {
      var ab = AST[x.state] || ["", "", ""], who = x.ini === "brand" ? x.brandName : x.ini === "creator" ? x.creatorName + " (" + x.alias + ")" : "INFLUXX";
      var actions = "";
      if (x.raw === "pending_review") actions = '<button class="btn btn--primary" type="button" data-act="take" data-id="' + x.id + '">Prendre</button>';
      if (x.raw === "in_review") actions = '<button class="btn btn--primary" type="button" data-act="validate" data-id="' + x.id + '">Valider et transmettre</button>' + (x.origin === "proposal" ? "" : '<button class="btn btn--secondary" type="button" data-act="refuse" data-id="' + x.id + '">Refuser</button>');
      var other = x.exposed ? "Reçoit l'invitation" : "Ne voit rien";
      var det = x.state === "approved" ? "En attente de " + (x.acc.brand ? "le créateur" : "la marque") : x.state === "declined" ? "Motif de la partie : " + (MER.REASONS_B.filter(function (r) { return r[0] === x.declCode; })[0] || ["", "—"])[1] + " (jamais transmis)" : x.state === "rejected" ? "Motif : " + esc((x.reasons.filter(function (r) { return r[0] === x.reasonCode; })[0] || ["", "—"])[1]) : "";
      return '<li class="rq' + (x.late || x.state === "late" ? " rq--late" : "") + '"><div class="rq__top"><span class="badge">' + ORIG[x.origin] + "</span>" + badge(ab) + '<span class="rq__s">' + esc(x.ref) + " · " + ago(x.at) + '</span></div><p class="rq__t">' + esc(x.brandName) + " → " + esc(x.creatorName) + " (" + esc(x.alias) + ")" + (x.campaign ? " · " + esc(x.campaign.name) : " · hors campagne") + '</p><p class="rq__s">Initiée par : ' + esc(who) + ". Autre partie : " + other + (det ? ". " + det : "") + "." + "</p>" +
        (x.motiveRaw ? '<p class="rq__m">' + esc(x.motiveRaw) + "</p>" : "") + (contactish(x.motiveRaw) ? '<p class="fmsg fmsg--warn">' + ic("triangle-alert") + "<span>" + SIG_A + "</span></p>" : "") + (actions ? '<div class="rq__a">' + actions + "</div>" : "") + "</li>";
    }
    return page(head("File de validation", "Rien n'est transmis à l'autre partie avant votre validation." + tip("Délai : 1 jour ouvré. Une entrée hors délai reste en file et passe en retard (D49).") + ' <span class="badge badge--info">Aperçu · la file complète est livrée au Lot 4C</span>') + flash() +
      '<h2 class="t-card">À traiter (' + act.length + ")</h2>" + (act.length ? '<ul class="stack stack--3">' + act.map(item).join("") + "</ul>" : empty("Rien à traiter", "Les nouvelles demandes et candidatures arrivent ici.")) + '<h2 class="t-card">Traitées</h2><ul class="stack stack--3">' + oth.map(item).join("") + "</ul>" +
      gap("file complète", "Cet écran n'est qu'un témoin de ce que voient les deux autres : prise, validation, refus typé. Filtres, SLA, notes internes et apartés restent ceux du Lot 4C."));
  }

  /* ---------- Routage ---------- */
  var TITLES = { profil: "Profil anonymisé", demandes: "Mises en relation", candidatures: "Mes candidatures", invitations: "Mes relations", campagne: "Campagne", candidater: "Candidater", accepter: "Mise en relation", file: "File de validation" };
  function render() {
    S.api = MER.connect(ROLE[S.role]);
    var fn = { profil: scrProfil, demandes: scrDemandes, accepter: scrAccepter, campagne: scrCampagne, candidater: scrCandidater, candidatures: scrCandidatures, invitations: scrInvitations, file: scrFile }[S.screen];
    var keep = $("#scroll") ? $("#scroll").scrollTop : 0, inner = fn ? fn() : page(head("Écran inconnu", ""));
    shell(inner); var sc = $("#scroll"); if (sc) sc.scrollTop = keep;
    document.title = (TITLES[S.screen] || "") + " · INFLUXX (maquette)";
    var sel = $("#demo-screen"); if (sel) { var base = S.role + "/" + S.screen, c = [base + "/" + S.arg + "/" + S.v, base + "/" + S.arg, base].filter(function (v) { return $$("option", sel).some(function (o) { return o.value === v; }); }); if (c[0]) sel.value = c[0]; }
    $$("[data-as]").forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-as") === S.role)); });
  }
  var SCREENS = { marque: [["profil", "Profil anonymisé (M5)"], ["demandes", "Demandes (M6)"], ["demandes/vide", "Demandes, vide"], ["demandes/chargement", "Demandes, chargement"], ["demandes/erreur", "Demandes, erreur"], ["accepter/e3", "Candidature à examiner"], ["accepter/e4", "Proposition acceptée, attente"], ["accepter/e5", "Mise en relation ouverte"]],
    createur: [["campagne", "Fiche campagne (C6)"], ["campagne/course/profilBrouillon", "Candidater : profil brouillon"], ["campagne/course/verifie", "Candidater : profil vérifié requis"], ["campagne/course/quota", "Candidater : plafond atteint"], ["campagne/course/deja", "Candidater : déjà candidaté"], ["campagne/course/format", "Candidater : aucun format commun"], ["candidater/course", "Formulaire (C7)"], ["candidater/nuit", "Formulaire, brouillon repris"], ["candidatures", "Mes candidatures (C8)"], ["candidatures/vide", "Candidatures, vide"], ["candidatures/chargement", "Candidatures, chargement"], ["candidatures/erreur", "Candidatures, erreur"], ["invitations", "Invitations"], ["accepter/i1", "Invitation à examiner"]],
    commercial: [["file", "File de validation (aperçu)"]] };
  function route() {
    var p = location.hash.slice(1).split("/"); if (!ROLE[p[0]]) { p = [S.role, "profil"]; }
    var role = p[0], scr = p[1] || { marque: "profil", createur: "campagne", commercial: "file" }[role];
    S.role = role; S.screen = scr; S.arg = p[2] || ""; S.v = p[3] || "";
    if ((scr === "campagne" || scr === "candidater") && !S.arg) S.arg = "course";
    S.req = S.req || { campaign: "", motive: "", cgu: false };
    if (dlgEl.open) dlgEl.close();
    render(); var h = $("#h1"); if (h) h.focus({ preventScroll: true }); say((TITLES[scr] || "") + (p[2] ? "" : ""));
  }
  function setScreens() {
    var s = $("#demo-screen"); if (!s) return;
    var list = (SCREENS[S.role] || []).filter(function (x) { return x[1]; });
    s.innerHTML = list.map(function (x) { return '<option value="' + S.role + "/" + x[0] + '">' + x[1] + "</option>"; }).join("");
  }
  function go(h) { if (location.hash === "#" + h) route(); else location.hash = h; }

  /* ---------- Actions ---------- */
  function dlg(html, opener) { S.opener = opener || document.activeElement; dlgEl.className = "dlg mer-dlg"; dlgEl.innerHTML = html; if (!dlgEl.open) dlgEl.showModal(); dlgEl.setAttribute("aria-labelledby", "dlg-t"); }
  dlgEl.addEventListener("close", function () { if (S.opener && document.contains(S.opener)) S.opener.focus(); });
  function act(op) { S.local = true; var o = MER.commit(op); S.local = false; return o; }
  var tt; function toast(m, href, label) { var e = $("#toast"); e.innerHTML = '<a href="' + href + '">' + ic("handshake") + "<span>" + esc(m) + "</span><b>" + (label || "Ouvrir") + "</b></a>"; e.hidden = false; say(m); clearTimeout(tt); tt = setTimeout(function () { e.hidden = true; }, 7000); }
  function confirmWithdraw(id) {
    var r = api().get(id), b = S.role === "marque"; if (!r) return;
    dlg('<div class="mer-dlg__h"><h2 class="t-section" id="dlg-t">' + (b ? "Retirer cette demande ?" : "Retirer votre candidature ?") + '</h2></div><p class="c2">' + (b ? "Le créateur n'en a rien su. Vous pourrez faire une autre demande plus tard." : "La marque n'en saura rien si elle ne l'a pas encore reçue. Cela libère une place parmi vos candidatures actives.") + '</p><div class="mer-dlg__f"><button class="btn btn--secondary" type="button" data-act="close">Garder</button><button class="btn btn--danger" type="button" data-act="do-withdraw" data-id="' + id + '">' + (b ? "Retirer la demande" : "Retirer ma candidature") + "</button></div>");
  }
  function validateDlg(id) {
    var x = api().queue().filter(function (q) { return q.id === id; })[0];
    var who = x.ini === "creator" ? "la marque " + x.brandName : x.ini === "brand" ? "le créateur " + x.alias : "les deux parties";
    dlg('<div class="mer-dlg__h"><h2 class="t-section" id="dlg-t">Valider et transmettre</h2><button class="icb" type="button" data-act="close" aria-label="Fermer">' + ic("x", "") + '</button></div><p class="c2">' + esc(x.ref) + " · " + esc(x.brandName) + " et " + esc(x.alias) + '. Après validation, ' + who + ' reçoit l\'invitation à accepter.</p><form novalidate data-form="validate" data-id="' + id + '" class="stack stack--4"><div class="field"><div class="field__top"><label class="label" for="f-shown">Motif montré à l\'autre partie</label><p class="help" id="h-shown">Reformulez si besoin. Sans adresse, numéro ni lien.</p></div><textarea class="control" id="f-shown" rows="4" aria-describedby="h-shown sig-sh">' + esc(x.shownRaw || x.motiveRaw) + '</textarea><div id="sig-sh" aria-live="polite"></div></div><div class="mer-dlg__f"><button class="btn btn--secondary" type="button" data-act="close">Annuler</button><button class="btn btn--primary" type="submit">Valider et transmettre</button></div></form>');
    var t = $("#f-shown"); $("#sig-sh").innerHTML = contactish(t.value) ? sig(SIG_A).replace(" Vous pouvez envoyer quand même.", "") : "";
  }
  function refuseDlg(id) {
    var x = api().queue().filter(function (q) { return q.id === id; })[0];
    dlg('<div class="mer-dlg__h"><h2 class="t-section" id="dlg-t">Refuser</h2><button class="icb" type="button" data-act="close" aria-label="Fermer">' + ic("x", "") + '</button></div><form novalidate data-form="refuse" data-id="' + id + '" class="stack stack--4"><fieldset class="field"><legend class="label">Motif (liste fermée)</legend><div class="select"><select class="control" id="f-reason">' + x.reasons.map(function (r) { return '<option value="' + r[0] + '">' + esc(r[1]) + (r[3] ? "" : " (non corrigible)") + "</option>"; }).join("") + "</select>" + ic("chevron-down") + '</div></fieldset><p class="notice notice--info" id="prev">' + ic("info") + "<span></span></p><div class=\"mer-dlg__f\"><button class=\"btn btn--secondary\" type=\"button\" data-act=\"close\">Annuler</button><button class=\"btn btn--danger\" type=\"submit\">Refuser</button></div></form>");
    var sel = $("#f-reason"), up = function () { var r = x.reasons.filter(function (z) { return z[0] === sel.value; })[0]; $("#prev span").textContent = "Message envoyé à " + (x.ini === "brand" ? "la marque" : "la candidate") + " : « " + r[2] + " » L'autre partie ne saura rien."; }; sel.addEventListener("change", up); up();
  }
  function declineDlg(id) {
    dlg('<div class="mer-dlg__h"><h2 class="t-section" id="dlg-t">Refuser cette mise en relation</h2><button class="icb" type="button" data-act="close" aria-label="Fermer">' + ic("x", "") + '</button></div><form novalidate data-form="decline" data-id="' + id + '" class="stack stack--4"><fieldset class="field"><legend class="label">Pourquoi ? <span class="req">Obligatoire</span></legend><p class="help">Ce motif n\'est jamais communiqué à l\'autre partie.</p>' + MER.REASONS_B.map(function (r, i) { return '<label class="choice"><input type="radio" name="why" value="' + r[0] + '"' + (i === 0 ? " id=\"f-why0\"" : "") + "><span>" + esc(r[1]) + "</span></label>"; }).join("") + '</fieldset><p class="fmsg fmsg--error" id="e-why" hidden>' + ic("circle-alert") + "<span>Choisissez un motif.</span></p><div class=\"mer-dlg__f\"><button class=\"btn btn--secondary\" type=\"button\" data-act=\"close\">Annuler</button><button class=\"btn btn--danger\" type=\"submit\">Refuser</button></div></form>");
  }
  function applyBrandPick() { var m = S.req.motive; return m; }

  document.addEventListener("click", function (e) {
    var t = e.target.closest("[data-act], [data-as], a[href]"); if (!t) return;
    var a = t.getAttribute("data-act"), id = t.getAttribute("data-id");
    if (t.hasAttribute("data-as")) { go(t.getAttribute("data-as") + "/" + { marque: "profil", createur: "campagne", commercial: "file" }[t.getAttribute("data-as")]); return; }
    if (!a) return;
    if (a === "noop") { e.preventDefault(); return; }
    if (a === "close") { if (t.tagName === "A") { dlgEl.close(); return; } dlgEl.close(); return; }
    if (a === "open-req") { S.req = { campaign: "", motive: "", cgu: false }; dlg(reqDialog(), t); return; }
    if (a === "withdraw") confirmWithdraw(id);
    else if (a === "do-withdraw") { act({ t: "withdraw", id: id }); dlgEl.close(); S.flash = "C'est fait. Votre " + (S.role === "marque" ? "demande" : "candidature") + " est retirée."; render(); say("Retirée"); }
    else if (a === "take") { act({ t: "take", id: id }); render(); }
    else if (a === "validate") validateDlg(id);
    else if (a === "refuse") refuseDlg(id);
    else if (a === "decline") declineDlg(id);
    else if (a === "tab") { e.preventDefault(); S.tab = t.getAttribute("data-t"); render(); var h = $("#h1"); }
    else if (a === "retry") { e.preventDefault(); go(S.role + "/" + S.screen); }
    else if (a === "focus") { e.preventDefault(); var f = document.getElementById(t.getAttribute("data-t")); if (f) f.focus(); }
    else if (a === "save-quit") { saveDraft(); S.flash = "Brouillon enregistré. Vous le retrouvez dans Mes candidatures."; go("createur/candidatures"); }
    else if (a === "send-app") {
      var f = S.form, c = formCamp(), en = MER.newEntry({ origin: "application", brand: c.brand.id, creator: "lina", campaign: c.id, motive: f.motivation.trim() + (f.concept.trim() ? "\n" + f.concept.trim() : "") });
      act({ t: "submit", e: en }); api().dropDraft(c.id); S.form = null; S.flash = '<span data-k="application.status.sent">Candidature envoyée.</span> Un commercial INFLUXX l\'examine : réponse sous 1 jour ouvré. Elle compte pour ' + api().counters().used + " sur " + api().counters().limit + ".";
      S.tab = "actives"; go("createur/candidatures");
    }
    else if (a === "sim") { var k = t.getAttribute("data-k"); var on = !MER.flags[k]; act({ t: "flag", k: k, on: on }); t.setAttribute("aria-pressed", String(on)); render(); }
    else if (a === "reset") { MER.reset(); S.form = null; S.flash = null; go(S.role + "/" + { marque: "profil", createur: "campagne", commercial: "file" }[S.role]); render(); }
  });
  function saveDraft() { var f = S.form; if (!f) return; api().saveDraft(f.camp, f); var s = $("#saved"); if (s) s.innerHTML = ic("check") + "Brouillon enregistré à " + ftime(MER.now()) + "."; }
  var dt; function autosave() { var s = $("#saved"); if (s) s.innerHTML = ic("refresh-cw") + "Enregistrement…"; clearTimeout(dt); dt = setTimeout(saveDraft, 600); }
  function sync(id, text, msg) { var el = document.getElementById(id); if (el) el.innerHTML = contactish(text) ? sig(msg) : ""; }

  document.addEventListener("input", function (e) {
    var t = e.target;
    if (t.id === "f-motive") { S.req.motive = t.value; $("#c-motive").textContent = t.value.length + " / 1000"; sync("sig", t.value, SIG_B); }
    else if (t.id === "f-mot" || t.id === "f-con") { var k = t.id === "f-mot" ? "motivation" : "concept"; S.form[k] = t.value; $("#" + (k === "motivation" ? "c-mot" : "c-con")).textContent = t.value.length + " / " + (k === "motivation" ? 2000 : 1000); sync(k === "motivation" ? "sig-mot" : "sig-con", t.value, SIG); autosave(); }
    else if (t.id === "f-shown") { sync("sig-sh", t.value, SIG_A); var n = $("#sig-sh span span"); if (n) n.textContent = SIG_A; }
  });
  document.addEventListener("change", function (e) {
    var t = e.target;
    if (t.id === "f-camp") S.req.campaign = t.value;
    else if (t.id === "f-cgu") { S.req.cgu = t.checked; $("#f-go").setAttribute("aria-disabled", String(!t.checked)); if (t.checked) $("#e-cgu").hidden = true; }
    else if (t.id === "f-acc") { $("#f-ok").setAttribute("aria-disabled", String(!t.checked)); if (t.checked) $("#e-acc").hidden = true; }
    else if (t.name === "fmt") { S.form.formats = $$("input[name=fmt]:checked").map(function (x) { return x.value; }); autosave(); }
    else if (t.id === "f-av") { S.form.avail = t.checked; }
    else if (t.id === "f-cgu2") { S.form.cgu = t.checked; }
    else if (t.id === "demo-screen") { location.hash = t.value; }
  });
  document.addEventListener("submit", function (e) {
    var f = e.target.closest("form[data-form]"); if (!f) return; e.preventDefault();
    var kind = f.getAttribute("data-form"), id = f.getAttribute("data-id");
    if (kind === "req") {
      var st = S.req, errs_ = [];
      if (!st.motive.trim()) errs_.push(["f-motive", "Écrivez un message pour le commercial."]);
      if (!st.cgu) { $("#e-cgu").hidden = false; errs_.push(["f-cgu", "Cochez la case des conditions générales d'utilisation."]); }
      if (errs_.length) { $("#err").innerHTML = errsum(errs_); $("#errsum").focus(); say("Demande incomplète : " + errs_.length + " point(s) à corriger."); return; }
      var en = MER.newEntry({ origin: "contact_request", brand: "nike", creator: "lina", campaign: st.campaign, motive: st.motive.trim() });
      act({ t: "submit", e: en }); dlgEl.innerHTML = reqDone(en); say("Demande envoyée."); $("#dlg-t").focus(); render();
    } else if (kind === "accept") {
      if ($("#f-ok").getAttribute("aria-disabled") === "true") { $("#e-acc").hidden = false; $("#f-acc").focus(); say("Cochez la case pour accepter."); return; }
      act({ t: "accept", id: id, who: S.role === "marque" ? "brand" : "creator" }); render(); var h = $("#h1"); if (h) h.focus(); say("Vous avez accepté.");
    } else if (kind === "decline") {
      var w = $("input[name=why]:checked", f); if (!w) { $("#e-why").hidden = false; $("#f-why0").focus(); return; }
      act({ t: "decline", id: id, who: S.role === "marque" ? "brand" : "creator", reason: w.value }); dlgEl.close(); S.flash = "C'est noté. L'autre partie n'apprendra pas votre motif."; go(S.role + (S.role === "marque" ? "/demandes" : "/invitations"));
    } else if (kind === "validate") { act({ t: "validate", id: id, shown: $("#f-shown").value.trim() }); dlgEl.close(); S.flash = "Validée : l'autre partie reçoit l'invitation."; render(); }
    else if (kind === "refuse") { act({ t: "refuse", id: id, reason: $("#f-reason").value }); dlgEl.close(); S.flash = "Refusé : l'initiateur reçoit le message typé, l'autre partie ne sait rien."; render(); }
    else if (kind === "app") {
      var er = errs(); if (er.length) { $("#err").innerHTML = errsum(er); $("#errsum").focus(); say("Candidature incomplète : " + er.length + " point(s) à corriger."); return; }
      saveDraft(); go("createur/candidater/" + S.form.camp + "/recap");
    }
  });
  /* Le bouton désactivé reste focalisable et explique pourquoi (WCAG) : on intercepte le clic, pas le focus. */
  document.addEventListener("click", function (e) {
    var b = e.target.closest("button[aria-disabled=true]"); if (!b) return;
    if (b.id === "f-go") { e.preventDefault(); $("#e-cgu").hidden = false; $("#f-cgu").focus(); say("Cochez la case pour envoyer votre demande."); }
    else if (b.id === "f-ok") { e.preventDefault(); $("#e-acc").hidden = false; $("#f-acc").focus(); say("Cochez la case pour accepter."); }
    else e.preventDefault();
  }, true);
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && document.activeElement && document.activeElement.closest && document.activeElement.closest(".tip")) document.activeElement.blur(); });

  /* ---------- Opérations venues des autres cadres ---------- */
  var KEEP = { candidater: 1 };
  MER.on(function (op) {
    if (!S.api || op.t === "reset") return;
    if (!S.local) {
      var r = S.role, e = null;
      if (op.t === "submit" && r === "commercial") toast("Nouvelle " + (op.e.origin === "application" ? "candidature" : "demande") + " à traiter", "#commercial/file", "Voir");
      else if (op.t === "validate" && r !== "commercial") { var v = api().get(op.id); if (v && v.state === "respond") toast(r === "marque" ? "INFLUXX a validé une candidature : elle attend votre réponse." : "Une marque souhaite vous rencontrer.", "#" + r + "/accepter/" + op.id, "Examiner"); }
      else if (op.t === "accept" && r !== "commercial") { var o = api().get(op.id); if (o && o.state === "opened") toast("Mise en relation ouverte — référence " + o.ref + ".", "#" + r + "/accepter/" + op.id, "Voir"); }
      else if (op.t === "refuse" && r !== "commercial") { var q = api().get(op.id); if (q) toast("INFLUXX a traité " + (r === "marque" ? "votre demande." : "votre candidature."), "#" + r + (r === "marque" ? "/demandes" : "/candidatures"), "Voir"); }
    }
    if (dlgEl.open || KEEP[S.screen]) return;
    render();
  });

  /* ---------- Démarrage ---------- */
  window.addEventListener("hashchange", function () { setScreens(); route(); });
  if (BRIDGE) { MER.setBridge(function (op) { parent.postMessage({ influxxOp: op }, "*"); }); window.addEventListener("message", function (e) { if (e.source !== parent || !e.data) return; if (e.data.influxxOp) MER.receive(e.data.influxxOp); if (e.data.influxxGo) location.hash = e.data.influxxGo; }); }
  if (EMBED) document.body.classList.add("is-embed");
  if (!location.hash) history.replaceState(null, "", qs + "#marque/profil");
  setScreens(); route();
})();
