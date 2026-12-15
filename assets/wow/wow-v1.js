/* STAR ENTREPRISE — couche « waouh » additive (voir wow-v1.css). Sans effet si les éléments sont absents. */
(function () {
  "use strict";
  var fine = matchMedia("(hover:hover) and (pointer:fine)").matches;
  /* 1. Lumière qui suit le pointeur sur les cartes (souris) ou s'allume au toucher */
  document.querySelectorAll(".card,.eco-card,.testi-card,.process-step").forEach(function (c) {
    c.classList.add("wow-card");
    function pos(e) { var r = c.getBoundingClientRect(), t = e.touches ? e.touches[0] : e; c.style.setProperty("--wx", (t.clientX - r.left) + "px"); c.style.setProperty("--wy", (t.clientY - r.top) + "px"); }
    if (fine) c.addEventListener("pointermove", pos);
    else { c.addEventListener("touchstart", function (e) { pos(e); c.classList.add("wow-on"); }, { passive: true }); c.addEventListener("touchend", function () { setTimeout(function () { c.classList.remove("wow-on"); }, 600); }, { passive: true }); }
  });
  /* 2. Rail de navigation en verre (côté droit), sous-menus en accordéon */
  var I = {
    pl: '<svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg>',
    h: '<svg viewBox="0 0 24 24"><path d="M3 11l9-8 9 8M5 10v10h14V10"/></svg>',
    e: '<svg viewBox="0 0 24 24"><path d="M12 2l3 7 7 .6-5.3 4.7 1.7 7L12 17.5 5.6 21.3l1.7-7L2 9.6 9 9z"/></svg>',
    s: '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="14" rx="2"/><path d="M8 21h8M12 18v3"/></svg>',
    p: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    c: '<svg viewBox="0 0 24 24"><path d="M4 5h16v12H8l-4 4z"/></svg>'
  };
  var items = [
    { t: "Accueil", i: I.h, href: "#top" },
    { t: "Réalisations", i: I.e, sel: "#ecosysteme", sous: [["Notre écosystème", "#ecosysteme"]] },
    { t: "Services", i: I.s, sel: "#services", sous: [["Tous nos services", "#services"], ["Page Services", "services.html"], ["Réalisations", "realisations.html"]] },
    { t: "Démarche", i: I.p, sel: "section:nth-of-type(3)", sous: [["Nos 4 étapes", "#etapes"]] },
    { t: "Contact", i: I.c, href: "contact.html", sous: [["Devis gratuit", "devis.html"], ["Parlons projet", "parlons-projet.html"], ["WhatsApp direct", "https://wa.me/242055972427"]] }
  ];
  var secs = document.querySelectorAll("main section, body > section"); if (!secs.length) secs = document.querySelectorAll("section");
  if (secs[2] && !secs[2].id) secs[2].id = "etapes";
  var rail = document.createElement("nav"); rail.className = "wow-rail"; rail.setAttribute("aria-label", "Accès rapide");
  var h = '<button class="wow-poignee" aria-label="Ouvrir ou fermer le menu rapide" aria-expanded="false"><span class="wow-ico">' + I.pl + '</span></button>';
  items.forEach(function (it, k) {
    if (it.sous) {
      h += '<div class="wow-g"><button data-g="' + k + '"><span class="wow-ico">' + it.i + '</span><span class="wow-lib">' + it.t + '</span><span class="wow-chev">▶</span></button><div class="wow-sous"><div>' +
        it.sous.map(function (s) { return '<a href="' + s[1] + '"' + (/^http/.test(s[1]) ? ' target="_blank" rel="noopener"' : "") + '>' + s[0] + '</a>'; }).join("") + '</div></div></div>';
    } else h += '<a href="' + it.href + '"><span class="wow-ico">' + it.i + '</span><span class="wow-lib">' + it.t + '</span></a>';
  });
  rail.innerHTML = h; document.body.appendChild(rail);
  var po = rail.querySelector(".wow-poignee");
  po.addEventListener("click", function () { var o = rail.classList.toggle("ouvert"); po.setAttribute("aria-expanded", o); if (!o) rail.querySelectorAll(".wow-g").forEach(function (g) { g.classList.remove("ouvert"); }); });
  rail.querySelectorAll(".wow-g > button").forEach(function (b) { b.addEventListener("click", function () { if (!rail.classList.contains("ouvert")) rail.classList.add("ouvert"); var g = b.parentNode, o = g.classList.contains("ouvert"); rail.querySelectorAll(".wow-g").forEach(function (x) { x.classList.remove("ouvert"); }); if (!o) g.classList.add("ouvert"); }); });
  rail.addEventListener("click", function (e) { var a = e.target.closest("a"); if (a && a.getAttribute("href").charAt(0) === "#") { e.preventDefault(); var t = a.getAttribute("href") === "#top" ? document.body : document.querySelector(a.getAttribute("href")); if (t) t.scrollIntoView({ behavior: "smooth", block: "start" }); rail.classList.remove("ouvert"); } });
  document.addEventListener("click", function (e) { if (!rail.contains(e.target)) { rail.classList.remove("ouvert"); } });
})();
