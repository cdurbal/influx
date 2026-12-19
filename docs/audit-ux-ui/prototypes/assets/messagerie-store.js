/*
 * messagerie-store.js — le « serveur » simulé de la maquette de messagerie (Lot 4).
 *
 * Aucun écran ne lit les données brutes : il se connecte avec un rôle et ne reçoit que des projections.
 * Le cloisonnement est fait ici, une seule fois (12 RG115, RG118, RG145, RG146) :
 *   - un canal interdit répond comme un canal inexistant (null) ;
 *   - un membre reçoit deux canaux, « commun » et « prive » : rien ne dit qu'un troisième existe ;
 *   - dernier message, date, ordre de la liste, non-lus, saisie en cours et documents sont calculés
 *     sur les seuls canaux visibles du lecteur.
 * Dans le produit, ce rôle revient à la base (RLS) puis à apps/api, jamais au navigateur.
 */
window.MSG = (function () {
  "use strict";
  var db = null, listeners = [], bridge = null, loaded = Date.now(), seq = 0;

  function now() { return db.now + (Date.now() - loaded); }
  function emit(op) { listeners.forEach(function (f) { f(op); }); }
  function conv(id) { for (var i = 0; i < db.convs.length; i++) if (db.convs[i].id === id) return db.convs[i]; return null; }

  /* ---------- Écritures : des opérations rejouables, pour synchroniser trois écrans ---------- */
  var OPS = {
    send: function (o) { conv(o.conv).msgs.push(o.msg); delete db.typing[o.conv + "|" + o.msg.ch + "|" + o.msg.from]; },
    read: function (o) { var k = o.who + "|" + o.conv + "|" + o.ch; db.read[k] = Math.max(db.read[k] || 0, o.at); },
    unread: function (o) { db.read[o.who + "|" + o.conv + "|" + o.ch] = o.at; },
    typing: function (o) { var k = o.conv + "|" + o.ch + "|" + o.from; if (o.on) db.typing[k] = 1; else delete db.typing[k]; },
    pin: function (o) { msg(o.conv, o.id).pin = o.on; },
    agree: function (o) { msg(o.conv, o.id).recap.ok[o.side] = o.at; },
    doc: function (o) { var m = msg(o.conv, o.id); m.doc.status = o.status; if (o.status === "sent") m.at = o.at; },
    state: function (o) { var c = conv(o.conv); c.state = o.state; c.reason = o.reason || ""; },
    stage: function (o) { conv(o.conv).stage = o.stage; },
    note: function (o) { conv(o.conv).notes.push(o.note); }
  };
  function msg(cid, id) { return conv(cid).msgs.filter(function (m) { return m.id === id; })[0]; }
  function commit(op) { OPS[op.op](op); if (bridge) bridge(op); emit(op); }
  function sortMsgs(c) { c.msgs.sort(function (a, b) { return a.at - b.at; }); }

  /* ---------- Droits ---------- */
  function inner(session, c, key) {
    if (session.role === "agent") {
      if (c.kind === "direct") return key === "direct" ? "direct" : null;
      return { marque: "brand", commun: "common", createur: "creator" }[key] || null;
    }
    if (!isMember(session, c)) return null;
    if (c.kind === "direct") return key === "direct" ? "direct" : null;
    return { commun: "common", prive: session.role }[key] || null;
  }
  function isMember(session, c) {
    if (session.role === "agent") return true;
    return c[session.role] === session.id;
  }
  function keysOf(session, c) {
    if (c.kind === "direct") return ["direct"];
    return session.role === "agent" ? ["marque", "commun", "createur"] : ["commun", "prive"];
  }
  function sideOf(session) { return session.role; }

  function visible(session, c, ch) {
    var me = sideOf(session);
    return c.msgs.filter(function (m) {
      if (m.ch !== ch) return false;
      /* Un document déposé dans le fil commun n'existe que pour son déposant et INFLUXX tant qu'il n'est pas transmis (RG72, RG73). */
      if (m.doc && m.doc.status !== "sent" && me !== "agent" && m.from !== me) return false;
      return true;
    });
  }
  function unreadOf(session, c, ch) {
    var at = db.read[session.role + "|" + c.id + "|" + ch] || 0;
    return visible(session, c, ch).filter(function (m) { return m.from !== session.role && m.from !== "system" && m.at > at; }).length;
  }
  function lastOf(list) { for (var i = list.length - 1; i >= 0; i--) return list[i]; return null; }
  function lastHuman(list) { for (var i = list.length - 1; i >= 0; i--) if (list[i].from !== "system") return list[i]; return null; }

  function person(side, c) {
    if (side === "agent") return db.people.camille;
    return c[side] ? db.people[c[side]] : null;
  }

  function project(session, c) {
    var agent = session.role === "agent", keys = keysOf(session, c), all = [];
    var channels = keys.map(function (k) {
      var ch = inner(session, c, k), list = visible(session, c, ch), last = lastOf(list);
      if (last) all.push({ m: last, key: k });
      return { key: k, unread: unreadOf(session, c, ch), last: last, empty: !lastHuman(list) };
    });
    all.sort(function (a, b) { return b.m.at - a.m.at; });
    var out = {
      id: c.id, kind: c.kind, ref: c.ref || "", state: c.state, opened: c.opened,
      brand: person("brand", c), creator: person("creator", c), agent: person("agent", c),
      campaign: c.campaign ? publicCampaign(db.campaigns[c.campaign], agent) : null,
      subject: c.subject || "", channels: channels,
      unread: channels.reduce(function (n, x) { return n + x.unread; }, 0),
      last: all[0] ? { at: all[0].m.at, key: all[0].key, from: all[0].m.from, msg: all[0].m } : { at: c.opened, key: keys[0], from: "system", msg: null }
    };
    if (agent) {
      out.stage = c.stage; out.reason = c.reason; out.notes = c.notes.slice();
      out.waiting = waiting(session, c, keys);
    }
    return out;
  }
  function publicCampaign(k, agent) {
    var o = { id: k.id, name: k.name, pitch: k.pitch, platform: k.platform, deliverables: k.deliverables, dates: k.dates };
    if (agent) o.budget = k.budget; /* tranche de budget : vue du seul commercial (D78) */
    return o;
  }
  /* Qui attend une réponse d'INFLUXX, depuis quand. Côté agent seulement. */
  function waiting(session, c, keys) {
    if (c.state !== "active" && c.state !== "ouverte") return null;
    var w = null;
    keys.forEach(function (k) {
      var m = lastHuman(visible(session, c, inner(session, c, k)));
      if (!m || m.from === "agent" || m.noreply) return;
      if (!w || m.at < w.since) w = { since: m.at, key: k, who: person(m.from, c).name };
    });
    return w;
  }

  function amounts(text) {
    var out = [], re = /(\d{1,3}(?:[ \u00a0\u202f.]\d{3})+|\d{3,6})\s*(?:€|eur\b|euros?\b)/gi, m;
    while ((m = re.exec(text))) out.push(m[1].replace(/\D/g, ""));
    return out;
  }

  function connect(session) {
    var agent = session.role === "agent";
    function open(id, key) {
      var c = conv(id); if (!c || !isMember(session, c)) return null;
      var ch = inner(session, c, key); return ch ? { c: c, ch: ch } : null;
    }
    return {
      session: session,
      me: agent ? db.people.camille : db.people[session.id],
      list: function () {
        return db.convs.filter(function (c) { return isMember(session, c); })
          .map(function (c) { return project(session, c); })
          .sort(function (a, b) { return b.last.at - a.last.at; });
      },
      get: function (id) { var c = conv(id); return c && isMember(session, c) ? project(session, c) : null; },
      messages: function (id, key) {
        var o = open(id, key); if (!o) return null;
        var cursor = db.read[session.role + "|" + id + "|" + o.ch] || 0, other = session.role === "brand" ? "creator" : "brand";
        var seenAt = !agent && o.ch === "common" ? (db.read[other + "|" + id + "|common"] || 0) : 0;
        return visible(session, o.c, o.ch).map(function (m) {
          return { id: m.id, at: m.at, from: m.from, who: m.from === "system" ? null : person(m.from, o.c), text: m.text, code: m.code, doc: m.doc, recap: m.recap, pin: !!m.pin,
            mine: m.from === session.role, isNew: m.from !== session.role && m.from !== "system" && m.at > cursor,
            seen: m.from === session.role && seenAt >= m.at }; /* accusé entre les deux parties seulement, fil commun seulement (RG53, RG133) */
        });
      },
      typing: function (id, key) {
        var o = open(id, key); if (!o) return [];
        return ["brand", "creator", "agent"].filter(function (s) { return s !== session.role && db.typing[id + "|" + o.ch + "|" + s]; }).map(function (s) { return person(s, o.c); });
      },
      setTyping: function (id, key, on) { var o = open(id, key); if (o) commit({ op: "typing", conv: id, ch: o.ch, from: session.role, on: on }); },
      /* Le canal est obligatoire : sans canal autorisé, rien ne part (RG120). */
      send: function (id, key, body) {
        var o = open(id, key); if (!o || !this.canWrite(id, key)) return null;
        var m = { id: session.role + "-" + Date.now() + "-" + (++seq), ch: o.ch, from: session.role, at: now(), text: body.text || "" };
        if (body.doc) m.doc = { label: body.doc.label, art: body.doc.art, size: body.doc.size, status: o.ch === "common" && !agent ? "check" : "sent" };
        if (body.recap && agent && o.ch === "common") { m.recap = { rows: body.recap, ok: {} }; m.pin = true; }
        commit({ op: "send", conv: id, msg: m });
        commit({ op: "read", who: session.role, conv: id, ch: o.ch, at: m.at });
        if (o.c.state === "ouverte" && o.ch === "common") commit({ op: "state", conv: id, state: "active" });
        return m.id;
      },
      canWrite: function (id, key) {
        var o = open(id, key); if (!o) return false;
        if (o.c.state === "close" || o.c.state === "archivee") return false;
        return !(o.c.state === "pause" && o.ch === "common" && !agent);
      },
      read: function (id, key) { var o = open(id, key); if (o && unreadOf(session, o.c, o.ch)) commit({ op: "read", who: session.role, conv: id, ch: o.ch, at: now() }); },
      markUnread: function (id, key) {
        var o = open(id, key); if (!o) return; var l = visible(session, o.c, o.ch).filter(function (m) { return m.from !== session.role && m.from !== "system"; }).pop();
        if (l) commit({ op: "unread", who: session.role, conv: id, ch: o.ch, at: l.at - 1 });
      },
      agree: function (id, mid) {
        if (agent || !open(id, "commun")) return; var c = conv(id), t = now();
        commit({ op: "agree", conv: id, id: mid, side: session.role, at: t });
        var ok = msg(id, mid).recap.ok;
        if (ok.brand && ok.creator) commit({ op: "send", conv: id, msg: sys(c, "common", "recap.agreed", t + 1) });
      },
      docs: function (id) {
        var c = conv(id), out = []; if (!c || !isMember(session, c)) return out;
        keysOf(session, c).forEach(function (k) { visible(session, c, inner(session, c, k)).forEach(function (m) { if (m.doc) out.push({ id: m.id, key: k, doc: m.doc, at: m.at, who: person(m.from, c), mine: m.from === session.role }); }); });
        return out.sort(function (a, b) { return b.at - a.at; });
      },
      pins: function (id, key) { return (this.messages(id, key) || []).filter(function (m) { return m.pin; }); },
      /* ----- Gestes du commercial ----- */
      pin: function (id, mid, on) { if (agent) commit({ op: "pin", conv: id, id: mid, on: on }); },
      release: function (id, mid, ok) {
        if (!agent) return; var t = now();
        commit({ op: "doc", conv: id, id: mid, status: ok ? "sent" : "refused", at: t }); sortMsgs(conv(id));
        commit({ op: "read", who: "agent", conv: id, ch: "common", at: t });
      },
      setState: function (id, state, reason) {
        if (!agent) return; var c = conv(id), was = c.state, t = now();
        commit({ op: "state", conv: id, state: state, reason: reason });
        var code = state === "pause" ? "paused" : state === "close" ? "closed" : state === "archivee" ? "archived" : was === "close" ? "reopened" : "resumed";
        commit({ op: "send", conv: id, msg: sys(c, c.kind === "direct" ? "direct" : "common", code, t) });
      },
      setStage: function (id, s) { if (agent) commit({ op: "stage", conv: id, stage: s }); },
      addNote: function (id, text) { if (agent) commit({ op: "note", conv: id, note: { at: now(), by: "Vous", text: text } }); },
      /* Garde-fou de confidentialité (RG122) : le montant écrit ici vient-il de l'échange privé de l'autre partie ? */
      guard: function (id, key, text) {
        var c = conv(id); if (!agent || !c || c.kind === "direct") return null;
        var here = inner(session, c, key), found = null, a = amounts(text); if (!a.length) return null;
        ["brand", "creator"].forEach(function (side) {
          if (side === here) return;
          c.msgs.forEach(function (m) { if (m.ch === side && m.from === side) amounts(m.text).forEach(function (x) { if (a.indexOf(x) !== -1) found = { who: person(side, c).name, amount: Number(x) }; }); });
        });
        return found;
      }
    };
  }
  function sys(c, ch, code, at) { return { id: "s-" + at + "-" + (++seq), ch: ch, from: "system", at: at, code: code, text: "" }; }

  return {
    boot: function (d) { if (db) throw new Error("déjà chargé"); db = d; d.convs.forEach(sortMsgs); },
    connect: connect, now: now,
    on: function (f) { listeners.push(f); },
    /* Pont entre les trois cadres de la démonstration simultanée. */
    setBridge: function (f) { bridge = f; },
    receive: function (op) { OPS[op.op](op); if (op.op === "doc") sortMsgs(conv(op.conv)); emit(op); },
    /* Réponses simulées, hors de tout écran. */
    bot: {
      type: function (id, ch, from, on) { commit({ op: "typing", conv: id, ch: ch, from: from, on: on }); },
      say: function (id, ch, from, text) { commit({ op: "send", conv: id, msg: { id: "bot-" + Date.now() + "-" + (++seq), ch: ch, from: from, at: now(), text: text } }); },
      seen: function (id, ch, from) { commit({ op: "read", who: from, conv: id, ch: ch, at: now() }); },
      channel: function (session, id, key) { var c = conv(id); return c ? inner(session, c, key) : null; },
      script: function (id, ch) { var c = conv(id); return c.script && c.script[ch] && c.script[ch].length ? c.script[ch].shift() : null; }
    }
  };
})();
