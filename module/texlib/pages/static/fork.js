// TexLib — pages du logiciel d'origine (connexion, mot de passe, erreurs, réglages…) :
// thème jour / nuit repris des pages TexLib (même stockage que texlib.js), bascules Jour | Nuit
// et FR | EN. Chargé dans <head>, avant l'affichage, pour éviter un éclair de fond blanc la nuit.
(function () {
  var racine = document.documentElement;
  var memo = {
    get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
  };
  racine.classList.add('texlib-site');
  function appliquerTheme(t) { racine.setAttribute('data-theme', t === 'nuit' ? 'nuit' : 'jour'); }
  appliquerTheme(memo.get('texlib-theme'));

  var en = (racine.lang || 'fr').slice(0, 2) === 'en';
  function basculerLangue(l) {
    memo.set('texlib-langue', l);
    document.cookie = 'texlib-langue=' + l + '; path=/; max-age=31536000; samesite=lax' + (location.protocol === 'https:' ? '; secure' : '');
    location.reload();
  }
  function choisirTheme(t) {
    memo.set('texlib-theme', t); memo.set('texlib-theme-choisi', '1');
    appliquerTheme(t); dessiner(true);
  }
  function bouton(texte, actif, action, lang) {
    var b = document.createElement('button');
    b.type = 'button'; b.textContent = texte;
    b.setAttribute('aria-pressed', actif ? 'true' : 'false');
    if (lang) b.lang = lang;
    b.addEventListener('click', function () { if (!actif) action(); });
    return b;
  }
  function dessiner(refaire) {
    var ancien = document.getElementById('texlib-bascules-site');
    if (ancien && !refaire) return;
    if (ancien) ancien.remove();
    if (document.querySelector('nav.navbar, .navbar-default')) racine.classList.add('avec-navbar');
    var nuit = racine.getAttribute('data-theme') === 'nuit';
    var g = document.createElement('div'); g.id = 'texlib-bascules-site';
    var th = document.createElement('div'); th.className = 'paire'; th.setAttribute('role', 'group');
    th.setAttribute('aria-label', en ? 'Theme' : 'Thème'); th.title = 'Alt + Maj + N';
    th.appendChild(bouton(en ? 'Day' : 'Jour', !nuit, function () { choisirTheme('jour'); }));
    th.appendChild(bouton(en ? 'Night' : 'Nuit', nuit, function () { choisirTheme('nuit'); }));
    var lg = document.createElement('div'); lg.className = 'paire'; lg.setAttribute('role', 'group');
    lg.setAttribute('aria-label', en ? 'Language' : 'Langue'); lg.title = 'Alt + Maj + L';
    lg.appendChild(bouton('FR', !en, function () { basculerLangue('fr'); }, 'fr'));
    lg.appendChild(bouton('EN', en, function () { basculerLangue('en'); }, 'en'));
    g.appendChild(th); g.appendChild(lg);
    document.body.appendChild(g);
  }
  // Bouton « Home » des pages d'erreur, écrit en dur en anglais dans le logiciel d'origine
  function traduire() {
    document.querySelectorAll('a.error-btn').forEach(function (a) { if (a.textContent.trim() === 'Home' && !en) a.textContent = 'Accueil'; });
    // Pied de page du logiciel : crédit du logiciel d'origine (licence conservée) et lien vers notre code source
    var m = document.querySelector('meta[name="texlib-source"]');
    document.querySelectorAll('footer a[href*="overleaf.com"]').forEach(function (a) {
      a.href = 'https://github.com/overleaf/overleaf';
      a.textContent = en ? 'Based on Overleaf Community Edition (AGPL v3)' : 'D\u2019apr\u00e8s Overleaf Community Edition (AGPL v3)';
    });
    document.querySelectorAll('footer a[href="https://github.com/overleaf/overleaf"]:not([data-texlib])').forEach(function (a, i) {
      if (/github/i.test(a.textContent) && m) { a.href = m.content; a.textContent = en ? 'Source code' : 'Code source'; a.setAttribute('data-texlib', '1'); }
    });
  }
  document.addEventListener('DOMContentLoaded', traduire);
  if (document.body) dessiner(); else document.addEventListener('DOMContentLoaded', function () { dessiner(); });

  document.addEventListener('keydown', function (e) {
    if (!e.altKey || !e.shiftKey || e.ctrlKey || e.metaKey) return;
    if (e.code === 'KeyN') { e.preventDefault(); choisirTheme(racine.getAttribute('data-theme') === 'nuit' ? 'jour' : 'nuit'); }
    if (e.code === 'KeyL') { e.preventDefault(); basculerLangue(en ? 'fr' : 'en'); }
  });
})();
