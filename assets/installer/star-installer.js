/* STAR ENTREPRISE : bouton « Installer l'application » universel (téléphone, tablette, ordinateur, iPhone, iPad).
   - Android et ordinateur (Chrome, Edge) : installation en un toucher quand le navigateur la propose.
   - iPhone, iPad, Firefox, navigateurs intégrés (Facebook, Instagram, TikTok, WhatsApp) : explications adaptées, étape par étape.
   - N'apparaît pas si l'application est déjà installée, ni si la page a déjà un bouton d'installation visible.
   - Mode « inline » (data-mode="inline") : pas de bouton flottant, seulement l'API  StarInstaller.installer() / .aide() / .installe().
   Utilisation : <script src="/assets/installer/star-installer.js" defer></script>  (option : data-nom="ALPHA SCANNE") */
(function () {
  'use strict';
  if (window.StarInstaller) return;
  var me = document.currentScript || document.querySelector('script[src*="star-installer"]'), mode = (me && me.getAttribute('data-mode')) || 'flottant';
  var nomApp = (me && me.getAttribute('data-nom')) || (document.title || 'cette application').split(/[—–|·-]/)[0].trim() || 'cette application';
  var ua = navigator.userAgent || '', inv = null;
  var iOS = /iphone|ipad|ipod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var android = /android/i.test(ua), mobile = iOS || android || /mobile/i.test(ua);
  var integre = /FBAN|FBAV|FB_IAB|Instagram|musical_ly|TikTok|Line\/|Snapchat|MicroMessenger|; wv\)/i.test(ua);   // navigateur intégré à une autre application
  var samsung = /SamsungBrowser/i.test(ua), firefox = /firefox|fxios/i.test(ua), edge = /edg\//i.test(ua), chrome = /chrome|crios/i.test(ua) && !edge && !samsung;
  var safari = /safari/i.test(ua) && !/chrome|crios|fxios|edg|android/i.test(ua);
  function installe() { return (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true || (window.matchMedia && matchMedia('(display-mode: window-controls-overlay)').matches); }
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); inv = e; majBouton(); });
  window.addEventListener('appinstalled', function () { inv = null; majBouton(); });

  var css = '.stin-b{position:fixed;left:14px;bottom:calc(14px + env(safe-area-inset-bottom,0px));z-index:99990;display:flex;align-items:center;gap:9px;max-width:calc(100vw - 100px);padding:12px 18px 12px 14px;border-radius:30px;border:1.5px solid rgba(232,195,104,.85);background:rgba(10,12,32,.94);color:#fff;font:700 15px/1.2 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.45);cursor:pointer;-webkit-tap-highlight-color:transparent}' +
    '.stin-b svg{width:20px;height:20px;flex:none;stroke:#e8c368;fill:none;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}.stin-b:active{transform:scale(.97)}.stin-b[hidden]{display:none}' +
    '.stin-x{margin-left:4px;opacity:.6;font-size:18px;padding:0 4px}' +
    '.stin-f{position:fixed;inset:0;z-index:99995;background:rgba(3,4,14,.72);display:flex;align-items:flex-end;justify-content:center;padding:0}' +
    '.stin-m{width:100%;max-width:520px;max-height:88vh;overflow:auto;background:#10132b;color:#f2f4fc;border:1.5px solid rgba(232,195,104,.6);border-radius:24px 24px 0 0;padding:22px 22px calc(22px + env(safe-area-inset-bottom,0px));font:400 16px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}' +
    '@media(min-width:700px){.stin-f{align-items:center}.stin-m{border-radius:24px}}' +
    '.stin-m h2{font-size:21px;margin:0 0 6px;color:#fff}.stin-m .sub{color:#aab0d4;font-size:14px;margin-bottom:14px}.stin-m ol{padding-left:0;list-style:none;counter-reset:s;margin:10px 0}' +
    '.stin-m li{counter-increment:s;display:flex;gap:12px;align-items:flex-start;margin:10px 0}.stin-m li:before{content:counter(s);flex:none;width:30px;height:30px;border-radius:50%;background:#e8c368;color:#1b1204;font-weight:800;display:flex;align-items:center;justify-content:center}' +
    '.stin-m .note{background:rgba(139,107,255,.16);border:1px solid rgba(139,107,255,.4);border-radius:14px;padding:10px 14px;font-size:14px;margin-top:12px}' +
    '.stin-m .bt{display:block;width:100%;margin-top:10px;padding:13px 16px;border-radius:14px;border:1.5px solid rgba(255,255,255,.25);background:rgba(255,255,255,.07);color:#fff;font:700 16px system-ui,sans-serif;cursor:pointer}' +
    '.stin-m .bt.or{background:linear-gradient(180deg,#fff0c2,#e8c368);color:#1b1204;border-color:transparent}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  var ICO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12M7 11l5 5 5-5M4 20h16"/></svg>';

  function etapes() {
    var P = { titre: 'Installer ' + nomApp, sub: '', li: [], note: '' };
    if (installe()) { P.titre = nomApp + ' est déjà installée ✓'; P.sub = 'Vous l\'utilisez déjà comme une vraie application.'; return P; }
    if (dejaSurAppareil) { P.titre = nomApp + ' est déjà installée sur cet appareil ✓'; P.sub = 'C\'est pour cela que Chrome ne propose plus « Installer ». Cherchez son icône sur votre écran d\'accueil ou dans la liste de vos applications, et ouvrez-la depuis là.'; return P; }
    if (integre) {
      P.sub = 'Ce lien est ouvert dans la fenêtre intégrée d\'une autre application (Facebook, Instagram, TikTok, WhatsApp…), qui ne sait pas installer.';
      P.li = ['Touchez les trois points <b>⋮</b> (ou <b>⋯</b>) en haut ou en bas de l\'écran.', 'Choisissez <b>« Ouvrir dans le navigateur »</b> (Chrome sur Android, Safari sur iPhone).', 'Une fois la page ouverte dans le navigateur, touchez de nouveau <b>« Installer »</b>.'];
      P.note = 'Astuce : vous pouvez aussi copier le lien ci-dessous et le coller dans Chrome ou Safari.'; return P;
    }
    if (iOS) {
      P.sub = 'Sur iPhone et iPad, l\'installation se fait par le menu Partager.';
      if (!safari) { P.li.push('Si vous n\'êtes pas dans <b>Safari</b>, ouvrez ce lien dans Safari (copiez le lien ci-dessous).'); }
      P.li.push('Touchez le bouton <b>Partager</b> (le carré avec une flèche vers le haut ⬆︎), en bas de l\'écran (en haut sur iPad).', 'Faites défiler et touchez <b>« Sur l\'écran d\'accueil »</b>.', 'Touchez <b>« Ajouter »</b> en haut à droite. L\'icône apparaît sur votre écran d\'accueil.');
      P.note = 'L\'installation depuis le bouton automatique n\'existe pas sur iPhone : c\'est une règle d\'Apple, pas un défaut de l\'application.'; return P;
    }
    if (android) {
      if (samsung) { P.li = ['Touchez le menu <b>≡</b> en bas à droite.', 'Touchez <b>« Ajouter la page à »</b>, puis <b>« Écran d\'accueil »</b>.', 'Confirmez avec <b>« Ajouter »</b>.']; }
      else if (firefox) { P.li = ['Touchez le menu <b>⋮</b>.', 'Touchez <b>« Installer »</b>.', 'Confirmez.']; }
      else { P.li = ['Touchez le menu <b>⋮</b> de Chrome, puis <b>faites défiler vers le bas</b> : cherchez <b>« Installer l\'application »</b>, <b>« Installer et créer un raccourci »</b> ou <b>« Ajouter à l\'écran d\'accueil »</b>. Le nom change selon la version de Chrome.', 'Touchez cette ligne, puis confirmez avec <b>« Installer »</b> ou <b>« Ajouter »</b>.', 'L\'icône apparaît sur votre écran d\'accueil ou dans la liste de vos applications.']; }
      P.sub = 'Sur Android, l\'installation se fait depuis le menu du navigateur.';
      P.note = '<b>Vous ne voyez aucune de ces lignes ?</b><br>1) L\'application est peut-être <b>déjà installée</b> : cherchez son icône sur l\'écran d\'accueil ou dans la liste des applications.<br>2) Si la page s\'est ouverte depuis WhatsApp ou Messenger avec une croix ✕ en haut à gauche, touchez <b>⋮ puis « Ouvrir dans Chrome »</b>, et recommencez.<br>3) Essayez aussi <b>« Partager… »</b> puis <b>« Ajouter à l\'écran d\'accueil »</b>, ou <b>« Commandes du site »</b>.'; return P;
    }
    if (firefox) { P.sub = 'Firefox sur ordinateur ne sait pas installer les applications web.'; P.li = ['Ouvrez ce lien dans <b>Chrome</b> ou <b>Edge</b> (copiez le lien ci-dessous).', 'Cliquez sur l\'icône <b>Installer</b> à droite de la barre d\'adresse.']; return P; }
    if (safari) { P.sub = 'Sur Mac, avec Safari 17 ou plus récent :'; P.li = ['Ouvrez le menu <b>Fichier</b>.', 'Cliquez sur <b>« Ajouter au Dock »</b>.']; P.note = 'Avec Chrome ou Edge, vous trouverez l\'icône « Installer » dans la barre d\'adresse.'; return P; }
    P.sub = 'Sur ordinateur (Chrome ou Edge) :'; P.li = ['Regardez à <b>droite de la barre d\'adresse</b> : cliquez sur l\'icône <b>Installer</b> (un écran avec une flèche).', 'Ou ouvrez le menu <b>⋮</b>, puis <b>« Installer ' + nomApp + '… »</b>.', 'Confirmez avec <b>« Installer »</b>.']; return P;
  }
  function aide() {
    var P = etapes(), f = document.createElement('div'); f.className = 'stin-f'; f.setAttribute('role', 'dialog'); f.setAttribute('aria-modal', 'true');
    f.innerHTML = '<div class="stin-m"><h2>' + P.titre.replace(/</g, '&lt;') + '</h2>' + (P.sub ? '<div class="sub">' + P.sub + '</div>' : '') + (P.li.length ? '<ol>' + P.li.map(function (x) { return '<li><span>' + x + '</span></li>'; }).join('') + '</ol>' : '') + (P.note ? '<div class="note">' + P.note + '</div>' : '') +
      (installe() ? '' : '<button class="bt" data-a="copier">Copier le lien de cette page</button>') + '<button class="bt or" data-a="fermer">J\'ai compris</button></div>';
    function fermer() { if (f.parentNode) f.parentNode.removeChild(f); }
    f.addEventListener('click', function (e) { var a = e.target.getAttribute && e.target.getAttribute('data-a'); if (e.target === f || a === 'fermer') fermer(); if (a === 'copier') { var u = location.href.split('#')[0], bt = e.target; function ok() { bt.textContent = 'Lien copié ✓'; } if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(u).then(ok, function () { prompt('Copiez ce lien :', u); }); else prompt('Copiez ce lien :', u); } });
    document.body.appendChild(f);
  }
  function installer() {
    if (installe() || dejaSurAppareil) { aide(); return; }
    if (inv) { var e = inv; inv = null; e.prompt(); if (e.userChoice) e.userChoice.then(function () { majBouton(); }); majBouton(); return; }
    aide();
  }
  // bouton flottant
  var bt = null, ferme = false;
  function autreBoutonVisible() {
    var els = Array.prototype.slice.call(document.querySelectorAll('button,a,[role=button]'));
    return els.some(function (e) { if (e === bt || (bt && bt.contains(e))) return false; if (e.closest && e.closest('.stin-f')) return false; var t = (e.textContent || '') + ' ' + (e.id || '') + ' ' + (e.className && e.className.baseVal === undefined ? e.className : '');
      if (!/install/i.test(t) || /d[ée]sinstall|install[ée]e? ✓/i.test(t)) return false; var r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < (window.innerHeight || 800) && s.visibility !== 'hidden' && s.display !== 'none' && !e.hidden && s.opacity !== '0'; });
  }
  function majBouton() { if (!bt) return; bt.hidden = installe() || ferme || autreBoutonVisible(); if (dejaSurAppareil) { var sp = bt.querySelector('span'); if (sp) sp.textContent = 'Déjà installée : où la trouver ?'; } }
  function creer() {
    if (bt || mode === 'inline' || installe() || /[?&](kiosque|ecran)=/.test(location.search) || window.STAR_INSTALLER_OFF) return;
    bt = document.createElement('button'); bt.type = 'button'; bt.className = 'stin-b'; bt.setAttribute('aria-label', 'Installer l\'application'); bt.innerHTML = ICO + '<span>Installer l\'application</span><span class="stin-x" role="button" aria-label="Masquer" data-x="1">×</span>';
    bt.addEventListener('click', function (e) { if (e.target.getAttribute && e.target.getAttribute('data-x')) { ferme = true; majBouton(); return; } installer(); });
    document.body.appendChild(bt); majBouton(); var n = 0, iv = setInterval(function () { majBouton(); if (++n > 40) clearInterval(iv); }, 1000);
  }
  var swUrl = me && me.getAttribute('data-sw');
  if (swUrl && 'serviceWorker' in navigator) { navigator.serviceWorker.getRegistrations().then(function (r) { if (!r.length) navigator.serviceWorker.register(swUrl).catch(function () { }); }).catch(function () { }); }
  var dejaSurAppareil = false;
  function sonderInstallation() { try { if (navigator.getInstalledRelatedApps) navigator.getInstalledRelatedApps().then(function (l) { dejaSurAppareil = !!(l && l.length); majBouton(); }).catch(function () { }); } catch (e) { } }
  sonderInstallation();
  window.StarInstaller = { installer: installer, aide: aide, installe: installe, pret: function () { return !!inv; } };
  function debut() { setTimeout(creer, 1800); }
  if (document.readyState === 'complete') debut(); else window.addEventListener('load', debut);
})();
