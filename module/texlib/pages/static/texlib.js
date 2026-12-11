// TexLib — comportements communs des pages : symbole, jour/nuit, langue, apparitions.
(function () {
  var racine = document.documentElement;
  racine.classList.add('js');

  // Symbole partagé (trois boîtes, colle, ligne de base)
  var sprite = '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><symbol id="symbole" viewBox="0 0 48 48">' +
    '<rect x="5.5" y="11.5" width="11" height="20" fill="none" stroke="var(--boite)" stroke-width="2"/>' +
    '<rect x="18.5" y="19.5" width="11" height="18" fill="none" stroke="var(--boite)" stroke-width="2"/>' +
    '<rect x="31.5" y="11.5" width="11" height="20" fill="none" stroke="var(--boite)" stroke-width="2"/>' +
    '<rect x="16.5" y="28" width="2" height="3.5" fill="#FFCF24"/><rect x="29.5" y="28" width="2" height="3.5" fill="#FFCF24"/>' +
    '<line x1="2" y1="31.5" x2="46" y2="31.5" stroke="var(--base)" stroke-width="1.5"/></symbol></svg>';
  document.body.insertAdjacentHTML('afterbegin', sprite);

  // Préférences gardées entre les écrans
  var memo = { get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
               set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
  // Taille du texte : celle du navigateur (Ctrl + / Ctrl −). Ancien réglage A− / A+ effacé.
  racine.style.removeProperty('--echelle');
  try { localStorage.removeItem('texlib-echelle'); } catch (e) {}

  // Jour | Nuit et FR | EN : deux paires de boutons, l'option active est marquée (aria-pressed).
  // Dans l'en-tête de chaque page ; raccourcis Alt + Maj + N et Alt + Maj + L.
  function paires(classe) {
    return '<div class="groupe paire" role="group" aria-label="Thème" title="Alt + Maj + N">' +
      '<button type="button" class="' + classe + '" data-choix-theme="jour">Jour</button>' +
      '<button type="button" class="' + classe + '" data-choix-theme="nuit">Nuit</button></div>' +
      '<div class="groupe paire" role="group" aria-label="Langue" title="Alt + Maj + L" data-sans-traduction>' +
      '<button type="button" class="' + classe + '" data-choix-langue="fr" lang="fr" aria-label="Français">FR</button>' +
      '<button type="button" class="' + classe + '" data-choix-langue="en" lang="en" aria-label="English">EN</button></div>';
  }
  var entete = document.querySelector('.entete .cadre');
  if (entete && !entete.querySelector('.bascules')) {
    entete.insertAdjacentHTML('beforeend', '<div class="bascules">' + paires('bascule') + '</div>');
  }
  function marquer(attribut, valeur) {
    document.querySelectorAll('[' + attribut + ']').forEach(function (b) {
      b.setAttribute('aria-pressed', b.getAttribute(attribut) === valeur ? 'true' : 'false');
    });
  }
  function appliquerTheme(t) {
    t = t === 'nuit' ? 'nuit' : 'jour';
    racine.dataset.theme = t;
    marquer('data-choix-theme', t);
    memo.set('texlib-theme', t);
  }
  function appliquerLangue(l) {
    l = l === 'en' ? 'en' : 'fr';
    memo.set('texlib-langue', l);
    // Même choix pour l'éditeur : le module lit ce cookie à chaque requête.
    document.cookie = 'texlib-langue=' + l + '; path=/; max-age=31536000; samesite=lax' + (location.protocol === 'https:' ? '; secure' : '');
    marquer('data-choix-langue', l);
    if (window.TexLibLangue) window.TexLibLangue.appliquer(l);
    try { document.dispatchEvent(new CustomEvent('texlib:langue', { detail: l })); } catch (e) {}
  }
  function choisirTheme(t) { memo.set('texlib-theme-choisi', '1'); appliquerTheme(t); }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-choix-theme], [data-choix-langue]');
    if (!b) return;
    if (b.hasAttribute('data-choix-theme')) choisirTheme(b.getAttribute('data-choix-theme'));
    else appliquerLangue(b.getAttribute('data-choix-langue'));
  });
  document.addEventListener('keydown', function (e) {
    if (!e.altKey || !e.shiftKey || e.ctrlKey || e.metaKey) return;
    if (e.code === 'KeyN') { e.preventDefault(); choisirTheme(racine.dataset.theme === 'nuit' ? 'jour' : 'nuit'); }
    else if (e.code === 'KeyL') { e.preventDefault(); appliquerLangue(memo.get('texlib-langue') === 'en' ? 'fr' : 'en'); }
  });

  appliquerTheme(memo.get('texlib-theme') || 'jour');
  var cookieLangue = (document.cookie.match(/(?:^|;\s*)texlib-langue=(fr|en)/) || [])[1];
  appliquerLangue(cookieLangue || memo.get('texlib-langue') || 'fr');

  // Apparitions discrètes
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('vu'); io.unobserve(e.target); } });
    }, { threshold: 0.06 });
    document.querySelectorAll('.apparait').forEach(function (el) { io.observe(el); });
  } else {
    document.querySelectorAll('.apparait').forEach(function (el) { el.classList.add('vu'); });
  }
})();
