/*
 * messagerie-data.js — jeu de données fictif de la maquette de messagerie.
 * Personnes, échanges, montants et campagnes sont inventés. « Nike » vient du scénario demandé : aucun
 * lien avec la société, aucun logo reproduit. Horloge de la démonstration : jeudi 17 décembre 2026, 15 h 10.
 */
(function () {
  "use strict";
  var n = 0;
  function t(s) { var m = s.match(/(\d+)\/(\d+) (\d+):(\d+)/); return new Date(2026, +m[2] - 1, +m[1], +m[3], +m[4]).getTime(); }
  var SIDE = { M: "brand", C: "creator", I: "agent", S: "system" };
  /* m("M", "17/12 10:02", "texte", {extra}) */
  function chan(ch, rows) {
    return rows.map(function (r) { var o = { id: "m" + (++n), ch: ch, from: SIDE[r[0]], at: t(r[1]), text: r[2] || "" }; if (r[0] === "S") { o.code = r[2]; o.text = ""; } for (var k in r[3] || {}) o[k] = r[3][k]; return o; });
  }
  function doc(label, art, size) { return { doc: { label: label, art: art, size: size, status: "sent" } }; }

  var people = {
    camille: { id: "camille", side: "agent", name: "Camille", full: "Camille Durand", role: "INFLUXX", sub: "Votre interlocuteur INFLUXX", ini: "CD" },
    nike: { id: "nike", side: "brand", name: "Nike", full: "Nike", role: "Marque", sub: "Sarah Lemoine, responsable influence", ini: "NIKE", mini: "N" },
    azur: { id: "azur", side: "brand", name: "Maison Azur", full: "Maison Azur", role: "Marque", sub: "Claire Morel, cheffe de produit", ini: "MA" },
    the: { id: "the", side: "brand", name: "Terre & Thé", full: "Terre & Thé", role: "Marque", sub: "Benoît Claes, fondateur", ini: "T&T", mini: "T" },
    velo: { id: "velo", side: "brand", name: "Vélo Urbain", full: "Vélo Urbain Bruxelles", role: "Marque", sub: "Anouk Peeters, communication", ini: "VU" },
    kintsugi: { id: "kintsugi", side: "brand", name: "Kintsugi Studio", full: "Kintsugi Studio", role: "Marque", sub: "Hugo Petit, directeur artistique", ini: "KS" },
    lina: { id: "lina", side: "creator", name: "Lina Foulée", full: "Lina Foulée", role: "Créateur", sub: "YouTube, course à pied", ini: "LF", hue: 3 },
    karim: { id: "karim", side: "creator", name: "Karim Dénivelé", full: "Karim Dénivelé", role: "Créateur", sub: "YouTube et Instagram, trail", ini: "KD", hue: 2 },
    ninon: { id: "ninon", side: "creator", name: "Ninon Sprint", full: "Ninon Sprint", role: "Créateur", sub: "TikTok, athlétisme", ini: "NS", hue: 4 },
    ines: { id: "ines", side: "creator", name: "Inès Carnet", full: "Inès Carnet", role: "Créateur", sub: "Instagram, beauté", ini: "IC", hue: 4 },
    jules: { id: "jules", side: "creator", name: "Jules Nocturne", full: "Jules Nocturne", role: "Créateur", sub: "Instagram, photo de nuit", ini: "JN", hue: 1 },
    mei: { id: "mei", side: "creator", name: "Mei Atelier", full: "Mei Atelier", role: "Créateur", sub: "YouTube, céramique", ini: "ME", hue: 1 },
    tom: { id: "tom", side: "creator", name: "Tom Grain", full: "Tom Grain", role: "Créateur", sub: "Instagram, café", ini: "TG", hue: 3 }
  };

  var campaigns = {
    course: { id: "course", name: "Reprendre la course", pitch: "Accompagner les débutants pendant leurs huit premières semaines.", platform: "YouTube", deliverables: ["1 vidéo de 8 à 12 min", "2 Shorts"], dates: "Publication du 12 au 25 janvier 2027", budget: "5 000 à 10 000 € par créateur" },
    nuit: { id: "nuit", name: "Courir la nuit", pitch: "La visibilité du coureur, en ville, après 18 h.", platform: "Instagram", deliverables: ["3 Reels"], dates: "Novembre 2026", budget: "2 000 à 5 000 € par créateur" },
    baume: { id: "baume", name: "Baume lèvres SPF 30", pitch: "Le soin qu'on garde dans la poche, à la montagne.", platform: "Instagram", deliverables: ["2 Reels", "4 Stories"], dates: "Publication du 1er au 15 février 2027", budget: "1 000 à 2 000 € par créateur" },
    printemps: { id: "printemps", name: "Collection printemps 2027", pitch: "Trois infusions à découvrir après l'effort.", platform: "YouTube", deliverables: ["1 vidéo intégrée de 60 s"], dates: "Mars 2027", budget: "2 000 à 5 000 € par créateur" },
    boulot: { id: "boulot", name: "Au boulot à vélo", pitch: "Une semaine de trajets domicile-travail à vélo, par tous les temps.", platform: "YouTube", deliverables: ["1 vidéo de 6 à 8 min", "1 Short"], dates: "Tournage la semaine du 18 janvier 2027", budget: "2 000 à 5 000 € par créateur" },
    kin: { id: "kin", name: "Réparer plutôt que jeter", pitch: "Un kit de réparation pris en main à l'atelier.", platform: "YouTube", deliverables: ["1 vidéo de 10 min"], dates: "Publiée le 3 décembre 2026", budget: "1 000 à 2 000 € par créateur" }
  };

  var convs = [
    /* ---------- Scénarios 1, 2 et 3 : Nike × Lina Foulée ---------- */
    { id: "c123", kind: "relation", ref: "MER-2026-000123", campaign: "course", brand: "nike", creator: "lina", state: "active", stage: "negotiating", opened: t("14/12 09:30"), reason: "",
      notes: [{ at: t("16/12 17:40"), by: "Vous", text: "Nike veut signer avant les fêtes. Lina part le 22 : viser un accord vendredi." }],
      msgs: [].concat(
        chan("common", [
          ["S", "14/12 09:30", "opened"],
          ["I", "14/12 09:42", "Bonjour Sarah, bonjour Lina. Je suis Camille, je vous accompagne sur cette collaboration. Sarah, je vous laisse présenter la campagne en quelques mots."],
          ["M", "14/12 10:15", "Bonjour Lina ! Nous lançons en janvier une campagne pour les personnes qui reprennent la course à pied. Pas les marathoniens : ceux qui ont ressorti leurs baskets du placard."],
          ["M", "14/12 10:16", "Votre série sur la reprise après blessure nous a beaucoup plu. Le ton est juste, sans culpabiliser."],
          ["C", "14/12 11:48", "Merci beaucoup, ça me touche. C'est exactement mon public : deux tiers de mes abonnés courent moins de trois fois par semaine."],
          ["C", "14/12 11:49", "Vous imaginez une vidéo dédiée ou une intégration dans un épisode existant ?"],
          ["M", "14/12 14:05", "Une vidéo dédiée, et deux Shorts pour prolonger. Je vous partage le moodboard.", { noreply: 1 }],
          ["M", "14/12 14:06", "", doc("Moodboard", "track", "Image, 2,4 Mo")],
          ["C", "15/12 09:20", "J'adore la piste au petit matin. Je propose de filmer trois séances réelles avec une débutante de ma communauté, semaines 1, 4 et 8."],
          ["M", "15/12 10:02", "Excellente idée, une vraie progression. Est-ce compatible avec une publication avant le 25 janvier ?"],
          ["C", "15/12 10:31", "Pas si on attend la semaine 8. Je peux publier les semaines 1 à 4 dans la vidéo, et garder la suite pour les Shorts."],
          ["I", "15/12 11:10", "Très bon compromis. Je résume pour que tout le monde parte sur la même base.", { }],
          ["I", "15/12 11:12", "", { pin: true, recap: { rows: [["Livrables", "1 vidéo de 8 à 12 min, 2 Shorts"], ["Calendrier", "Vidéo le 19 janvier, Shorts les 26 janvier et 9 février"], ["Validation", "Un aller-retour de la marque avant publication"], ["Droits", "Réutilisation par la marque, réseaux sociaux, 3 mois"]], ok: { brand: t("15/12 11:40") } } }],
          ["M", "15/12 11:41", "C'est parfait pour nous."],
          ["C", "16/12 18:22", "Une question sur les droits : les 3 mois couvrent aussi la publicité payante, ou seulement vos comptes ?"],
          ["M", "17/12 09:08", "Seulement nos comptes, sans publicité payante. Si cela change, nous en reparlons ici."],
          ["C", "17/12 14:20", "Super, c'est clair. Voici le déroulé que j'imagine pour la première séance."],
          ["C", "17/12 14:21", "", doc("Planning", "board", "Image, 1,1 Mo")]
        ]),
        chan("brand", [
          ["I", "14/12 09:50", "Sarah, cet échange reste entre nous : Lina n'y a pas accès. Quelle enveloppe avez-vous en tête pour l'ensemble ?"],
          ["M", "14/12 10:25", "Nous avons prévu 7 000 €, commission INFLUXX incluse. Je peux monter à 7 500 € si le contenu est vraiment exclusif."],
          ["I", "14/12 10:40", "C'est noté. Avez-vous une contrainte d'exclusivité vis-à-vis d'autres marques de sport ?"],
          ["M", "14/12 11:02", "Oui, pas d'autre équipementier pendant les trois mois de la campagne. C'est le point le plus important pour nous."],
          ["I", "15/12 16:30", "INFLUXX vous propose une exclusivité de 3 mois limitée aux chaussures, en gardant votre enveloppe. Cela vous irait ?"],
          ["M", "16/12 09:12", "Limitée aux chaussures, d'accord. Le textile n'est pas un sujet sur cette campagne."],
          ["I", "16/12 09:30", "Parfait, je reviens vers vous dès que j'ai avancé.", { pin: true }],
          ["M", "17/12 14:41", "Petit point de calendrier : notre comité se réunit demain à 11 h. Un accord d'ici là me permettrait de tout valider avant les fêtes."],
          ["M", "17/12 14:42", "Pensez-vous que ce soit jouable ?"]
        ]),
        chan("creator", [
          ["I", "14/12 12:05", "Lina, ici nous sommes entre nous : Nike n'y a pas accès. Comment se situe votre tarif pour une vidéo dédiée et deux Shorts ?"],
          ["C", "14/12 12:40", "Pour une vidéo dédiée je suis à 4 400 € net pour moi. Avec les deux Shorts, je dirais 4 800 €."],
          ["C", "14/12 12:41", "Je préfère être transparente : en dessous de 4 500 € je ne peux pas payer ma monteuse correctement."],
          ["I", "14/12 13:15", "Merci pour votre franchise. Je garde cela pour moi. Êtes-vous libre de tout engagement avec un équipementier ?"],
          ["C", "14/12 13:32", "Oui pour les chaussures. J'ai un partenariat textile jusqu'en mars, en revanche."],
          ["I", "15/12 16:45", "INFLUXX vous propose 4 550 € net, avec une exclusivité de 3 mois sur les chaussures uniquement. Votre partenariat textile n'est pas touché."],
          ["C", "16/12 18:30", "Ça me va bien sur le principe. Comment se passe le paiement ?"],
          ["I", "17/12 09:40", "Le contrat précise l'échéancier. Je vous l'explique point par point avant toute signature."],
          ["C", "17/12 14:52", "Merci Camille. Dernière chose : je suis absente du 22 au 2. On peut tout caler avant ?"]
        ])),
      script: { brand: ["Merci Camille, c'est rassurant. J'attends votre retour avant 11 h demain.", "Très bien, je préviens le comité."], creator: ["Parfait, je bloque ma matinée de demain au cas où.", "Merci pour tout, c'est très clair."], common: [["brand", "Merci Camille. Le déroulé de Lina nous convient très bien."], ["creator", "Super, je réserve la piste pour le 5 janvier !"]] } },

    { id: "c124", kind: "relation", ref: "MER-2026-000124", campaign: "course", brand: "nike", creator: "karim", state: "active", stage: "open", opened: t("15/12 10:00"), reason: "", notes: [],
      msgs: [].concat(
        chan("common", [
          ["S", "15/12 10:00", "opened"],
          ["I", "15/12 10:05", "Bonjour Sarah, bonjour Karim. Je suis Camille, votre interlocuteur INFLUXX. Karim, voulez-vous commencer par votre idée ?"],
          ["C", "15/12 12:30", "Bonjour ! Ma communauté est plutôt trail, mais beaucoup débutent. Je pensais à un premier 5 km en forêt, sans chrono."],
          ["M", "16/12 11:20", "Le sans chrono nous parle beaucoup. Quel format imaginez-vous ?"],
          ["C", "17/12 11:05", "Une vidéo de 10 min et deux Shorts. Je peux montrer un montage similaire si besoin."]
        ]),
        chan("creator", [
          ["I", "15/12 10:20", "Karim, ici Nike ne voit pas nos messages. Une fourchette de tarif en tête ?"],
          ["C", "15/12 12:34", "Je vous donne ça demain, je dois vérifier mon planning de tournage."]
        ])),
      script: { common: [["brand", "Volontiers, un exemple de montage nous aiderait."]], creator: ["Merci, je vous envoie ma fourchette ce soir."] } },

    { id: "c131", kind: "relation", ref: "MER-2026-000131", campaign: "course", brand: "nike", creator: "ninon", state: "ouverte", stage: "open", opened: t("17/12 13:45"), reason: "", notes: [],
      msgs: chan("common", [["S", "17/12 13:45", "opened"]]), script: {} },

    { id: "c126", kind: "relation", ref: "MER-2026-000126", campaign: "boulot", brand: "velo", creator: "lina", state: "active", stage: "contract_sent", opened: t("04/12 14:00"), reason: "", notes: [{ at: t("11/12 10:00"), by: "Vous", text: "Contrat envoyé par e-mail le 11/12. Relancer Anouk lundi si rien." }],
      msgs: [].concat(
        chan("common", [
          ["S", "04/12 14:00", "opened"],
          ["I", "04/12 14:10", "Bonjour Anouk, bonjour Lina. Bienvenue à toutes les deux."],
          ["M", "04/12 15:22", "Bonjour Lina, nous cherchons quelqu'un qui raconte une vraie semaine de trajets, pluie comprise."],
          ["C", "04/12 17:05", "À Bruxelles en janvier, la pluie est garantie ! Je suis partante."],
          ["M", "09/12 10:30", "Nous avons validé le déroulé en interne. Hâte de voir le résultat."],
          ["I", "11/12 10:05", "Le contrat vous a été adressé ce matin à toutes les deux. Prenez le temps de le lire, je suis là pour vos questions."],
          ["M", "16/12 15:48", "Bien reçu, la signature est prévue en fin de semaine.", { noreply: 1 }]
        ]),
        chan("creator", [
          ["C", "11/12 12:15", "J'ai bien reçu le contrat. Le vélo m'est prêté ou je le garde ?"],
          ["I", "11/12 14:00", "Il vous est prêté pour le tournage, c'est l'article 4."],
          ["C", "11/12 14:06", "Parfait, merci !", { noreply: 1 }]
        ])),
      script: {} },

    { id: "c119", kind: "relation", ref: "MER-2026-000119", campaign: "baume", brand: "azur", creator: "ines", state: "active", stage: "negotiating", opened: t("10/12 09:00"), reason: "", notes: [],
      msgs: [].concat(
        chan("common", [
          ["S", "10/12 09:00", "opened"],
          ["I", "10/12 09:12", "Bonjour Claire, bonjour Inès. Voici votre espace commun pour préparer la campagne."],
          ["M", "10/12 11:40", "Bonjour Inès ! Le baume vous a bien été livré ?"],
          ["C", "10/12 18:02", "Oui, reçu hier. La texture est top, je le teste ce week-end au ski."],
          ["M", "15/12 09:30", "Alors, ce test ?"],
          ["C", "15/12 10:12", "Il tient vraiment, même avec le vent. J'ai plein d'images."]
        ]),
        chan("brand", [
          ["M", "15/12 16:20", "Camille, notre budget a été revu : 1 600 € maximum pour les deux Reels et les Stories. Est-ce que cela reste réaliste ?"]
        ])),
      script: { brand: ["D'accord, merci. Je vois avec ma direction et je vous réponds demain."] } },

    { id: "c112", kind: "relation", ref: "MER-2026-000112", campaign: "printemps", brand: "the", creator: "lina", state: "pause", stage: "stalled", opened: t("26/11 11:00"), reason: "Calendrier à redéfinir", notes: [{ at: t("08/12 15:00"), by: "Vous", text: "Benoît décale le lancement. Reprendre contact le 6 janvier." }],
      msgs: [].concat(
        chan("common", [
          ["S", "26/11 11:00", "opened"],
          ["I", "26/11 11:08", "Bonjour Benoît, bonjour Lina. Je vous laisse faire connaissance."],
          ["M", "26/11 14:30", "Bonjour Lina, nous aimerions présenter nos infusions comme un rituel d'après-course."],
          ["C", "27/11 08:50", "Très bonne idée, c'est déjà mon habitude au retour."],
          ["M", "08/12 14:20", "Notre lancement est décalé, je dois revoir les dates avec mon équipe."],
          ["S", "08/12 14:55", "paused"]
        ]),
        chan("creator", [["I", "08/12 15:02", "Lina, rien d'inquiétant : la marque revoit son calendrier. Je vous tiens au courant début janvier."], ["C", "08/12 16:10", "Pas de souci, merci de prévenir.", { noreply: 1 }]])),
      script: {} },

    { id: "c098", kind: "relation", ref: "MER-2026-000098", campaign: "nuit", brand: "nike", creator: "jules", state: "close", stage: "commission_received", opened: t("12/10 10:00"), reason: "Affaire signée", notes: [],
      msgs: chan("common", [
        ["S", "12/10 10:00", "opened"],
        ["I", "12/10 10:15", "Bonjour Sarah, bonjour Jules."],
        ["M", "13/10 09:40", "Bonjour Jules, vos photos de nuit sont magnifiques."],
        ["C", "13/10 12:00", "Merci ! J'ai déjà un parcours en tête, le long du canal."],
        ["C", "20/11 19:30", "Le dernier Reel est en ligne. Merci à vous deux."],
        ["M", "23/11 09:10", "Bravo Jules, un très beau travail."],
        ["S", "24/11 10:00", "closed"]
      ]), script: {} },

    { id: "c087", kind: "relation", ref: "MER-2026-000087", campaign: "kin", brand: "kintsugi", creator: "mei", state: "close", stage: "signed", opened: t("02/11 09:00"), reason: "Affaire signée", notes: [],
      msgs: chan("common", [["S", "02/11 09:00", "opened"], ["I", "02/11 09:20", "Bonjour Hugo, bonjour Mei."], ["M", "03/11 10:00", "Bonjour Mei, ravi de vous parler enfin."], ["C", "04/12 11:20", "La vidéo est en ligne, les premiers retours sont très bons."], ["S", "07/12 16:00", "closed"]]), script: {} },

    /* ---------- Échanges directs avec INFLUXX, hors campagne ---------- */
    { id: "d01", kind: "direct", brand: "nike", subject: "Campagnes du printemps", state: "active", opened: t("09/12 10:00"), notes: [], reason: "",
      msgs: chan("direct", [
        ["M", "09/12 10:00", "Bonjour Camille, nous préparons deux campagnes pour le printemps. Quand faut-il les publier pour avoir assez de candidatures ?"],
        ["I", "09/12 10:35", "Bonjour Sarah. Comptez six semaines avant la date de publication souhaitée. Pour avril, l'idéal est de déposer le brief fin janvier."],
        ["M", "09/12 11:02", "Très clair, merci. Je reviens vers vous en janvier.", { noreply: 1 }]
      ]), script: { direct: ["Merci Camille, c'est noté."] } },
    { id: "d02", kind: "direct", creator: "lina", subject: "Vérification de ma chaîne", state: "active", opened: t("01/12 09:00"), notes: [], reason: "",
      msgs: chan("direct", [
        ["C", "01/12 09:00", "Bonjour, j'ai changé le nom de ma chaîne. Est-ce que je perds la vérification ?"],
        ["I", "01/12 10:20", "Bonjour Lina. Non, mais elle doit être refaite sur le nouveau nom. Déposez une capture récente depuis « Mes réseaux », je m'en occupe."],
        ["C", "01/12 11:15", "C'est fait, merci !", { noreply: 1 }],
        ["I", "02/12 09:30", "Vérifié ce matin. Tout est à jour."]
      ]), script: { direct: ["Merci beaucoup !"] } },
    { id: "d03", kind: "direct", creator: "tom", subject: "Candidater à une campagne", state: "active", opened: t("17/12 12:10"), notes: [], reason: "",
      msgs: chan("direct", [["C", "17/12 12:10", "Bonjour, mon profil est publié depuis hier. Combien de campagnes puis-je viser en même temps ?"]]), script: { direct: ["Merci, je me lance !"] } }
  ];

  /* Curseurs de lecture : « rôle|conversation|canal ». Tout est lu, sauf ce qui suit. */
  var read = {}, NOW = t("17/12 15:10");
  convs.forEach(function (c) { ["agent", "brand", "creator"].forEach(function (r) { ["common", "brand", "creator", "direct"].forEach(function (ch) { read[r + "|" + c.id + "|" + ch] = NOW - 1; }); }); });
  read["agent|c123|common"] = t("17/12 14:30");
  read["agent|c123|brand"] = t("16/12 10:00");
  read["agent|c123|creator"] = t("17/12 10:00");
  read["agent|c124|common"] = t("16/12 12:00");
  read["agent|c119|brand"] = t("15/12 10:00");
  read["agent|d03|direct"] = 0;
  read["brand|c123|common"] = t("17/12 10:00");
  read["brand|c124|common"] = t("16/12 12:00");
  read["creator|c123|creator"] = t("17/12 15:00");
  read["creator|c123|common"] = t("17/12 08:00");
  read["creator|c126|common"] = t("12/12 08:00");

  window.MSG.boot({ now: NOW, people: people, campaigns: campaigns, convs: convs, read: read, typing: {} });
})();
