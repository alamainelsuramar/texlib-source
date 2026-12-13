// TexLib — bascules jour / nuit et français / anglais dans l'éditeur, comme sur les pages.
// Boutons en haut à droite ; raccourcis Alt + Maj + N (thème) et Alt + Maj + L (langue).
// Thème : réglage « overallTheme » du fork (vide = nuit, « light- » = jour), enregistré puis rechargé.
// Langue : cookie « texlib-langue », lu par le module à chaque requête, puis rechargement.
// Le choix est partagé avec les pages (même stockage que texlib.js).
(function () {
  function meta(n) { var m = document.querySelector('meta[name="' + n + '"]'); return m ? m.content : ''; }
  var memo = {
    get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
  };
  function themeEditeur() {
    try { return JSON.parse(meta('ol-userSettings') || '{}').overallTheme === 'light-' ? 'jour' : 'nuit'; } catch (e) { return 'nuit'; }
  }
  var langue = (document.documentElement.lang || 'fr').slice(0, 2) === 'en' ? 'en' : 'fr';
  var occupe = false;

  function enregistrerTheme(t) {
    if (occupe) return;
    occupe = true;
    memo.set('texlib-theme', t);
    memo.set('texlib-theme-choisi', '1');
    fetch('/user/settings', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', 'X-Csrf-Token': meta('ol-csrfToken') },
      body: JSON.stringify({ overallTheme: t === 'jour' ? 'light-' : '' }),
    }).then(function (r) { if (r.ok) location.reload(); else occupe = false; }, function () { occupe = false; });
  }
  function basculerTheme() { enregistrerTheme(themeEditeur() === 'jour' ? 'nuit' : 'jour'); }
  function basculerLangue() {
    var l = langue === 'en' ? 'fr' : 'en';
    memo.set('texlib-langue', l);
    document.cookie = 'texlib-langue=' + l + '; path=/; max-age=31536000; samesite=lax' + (location.protocol === 'https:' ? '; secure' : '');
    location.reload();
  }

  // Thème choisi sur les pages : l'éditeur le reprend une fois, s'il diffère.
  var choisi = memo.get('texlib-theme-choisi') === '1' ? memo.get('texlib-theme') : null;
  var dejaSynchro = null;
  try { dejaSynchro = sessionStorage.getItem('texlib-theme-synchro'); } catch (e) {}
  if ((choisi === 'jour' || choisi === 'nuit') && choisi !== themeEditeur() && dejaSynchro !== choisi) {
    try { sessionStorage.setItem('texlib-theme-synchro', choisi); } catch (e) {}
    enregistrerTheme(choisi);
  }

  // Deux paires, comme sur les pages : Jour | Nuit et FR | EN, l'option active marquée.
  function bouton(texte, actif, action, lang) {
    var b = document.createElement('button');
    b.type = 'button';
    b.textContent = texte;
    b.setAttribute('aria-pressed', actif ? 'true' : 'false');
    if (lang) b.lang = lang;
    b.addEventListener('click', function () { if (!actif) action(); });
    return b;
  }
  function dessiner() {
    if (document.getElementById('texlib-bascules')) return;
    var t = themeEditeur(), en = langue === 'en';
    var g = document.createElement('div');
    g.id = 'texlib-bascules';
    var theme = document.createElement('div');
    theme.className = 'paire'; theme.setAttribute('role', 'group');
    theme.setAttribute('aria-label', en ? 'Theme' : 'Thème');
    theme.title = 'Alt + Maj + N';
    theme.appendChild(bouton(en ? 'Day' : 'Jour', t === 'jour', basculerTheme));
    theme.appendChild(bouton(en ? 'Night' : 'Nuit', t === 'nuit', basculerTheme));
    var lg = document.createElement('div');
    lg.className = 'paire'; lg.setAttribute('role', 'group');
    lg.setAttribute('aria-label', en ? 'Language' : 'Langue');
    lg.title = 'Alt + Maj + L';
    lg.appendChild(bouton('FR', !en, basculerLangue, 'fr'));
    lg.appendChild(bouton('EN', en, basculerLangue, 'en'));
    g.appendChild(theme); g.appendChild(lg);
    document.body.appendChild(g);
  }
  if (document.body) dessiner(); else document.addEventListener('DOMContentLoaded', dessiner);

  document.addEventListener('keydown', function (e) {
    if (!e.altKey || !e.shiftKey || e.ctrlKey || e.metaKey) return;
    if (e.code === 'KeyN') { e.preventDefault(); basculerTheme(); }
    else if (e.code === 'KeyL') { e.preventDefault(); basculerLangue(); }
  }, true);

  // Première ouverture juste après un import : l'éditeur ouvre parfois le projet sans fichier
  // (« Aucun fichier sélectionné ») et ne lance alors pas la compilation automatique.
  // Filet : on ouvre le fichier principal, puis on compile une fois si aucun PDF n'est apparu.
  if (/^\/project\/[0-9a-f]{24}\/?$/.test(location.pathname)) {
    var debut = Date.now(), compileLancee = false, fichierOuvert = false;
    var signaler = function (action) {
      try {
        fetch('/texlib/api/editeur/filet', {
          method: 'POST', credentials: 'same-origin', keepalive: true,
          headers: { 'Content-Type': 'application/json', 'X-Csrf-Token': meta('ol-csrfToken') },
          body: JSON.stringify({ action: action, projet: location.pathname.split('/')[2] }),
        }).catch(function () {});
      } catch (e) {}
    };
    var sansFichier = function () {
      var t = document.body ? document.body.innerText : '';
      return t.indexOf('Aucun fichier sélectionné') >= 0 || t.indexOf('no file is selected') >= 0;
    };
    var principal = function () {
      var items = document.querySelectorAll('[role="treeitem"]');
      for (var i = 0; i < items.length; i++) if (items[i].getAttribute('aria-label') === 'main.tex') return items[i];
      for (var j = 0; j < items.length; j++) if (/\.tex$/.test(items[j].getAttribute('aria-label') || '')) return items[j];
      return null;
    };
    var veille = setInterval(function () {
      var ecoule = Date.now() - debut;
      if (!fichierOuvert && ecoule > 4000 && sansFichier()) {
        var p = principal();
        if (p) { fichierOuvert = true; (p.querySelector('.item-name-button, button, span') || p).click(); p.click(); signaler('fichier'); }
      }
      var pdf = document.querySelector('.pdfViewer .page, .logs-pane-content .log-entry, .log-entry');
      var bouton = document.querySelector('button.compile-button');
      var enCours = bouton && (bouton.disabled || /Compilation|Compiling/.test(bouton.textContent));
      if (!compileLancee && ecoule > 12000 && !pdf && bouton && !enCours) { compileLancee = true; bouton.click(); signaler('compilation'); }
      if (ecoule > 40000 || (pdf && !sansFichier())) clearInterval(veille);
    }, 1000);
  }
})();
