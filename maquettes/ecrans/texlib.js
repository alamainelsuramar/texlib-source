// TexLib — comportements communs des maquettes : symbole, jour/nuit, taille du texte, apparitions.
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
  var pas = [0.875, 1, 1.125, 1.25, 1.375];
  var i = Math.max(0, pas.indexOf(+memo.get('texlib-echelle')));
  if (i < 0 || !memo.get('texlib-echelle')) i = 1;
  function appliquerTaille() {
    racine.style.setProperty('--echelle', pas[i]);
    document.querySelectorAll('[data-taille="0"]').forEach(function (b) { b.textContent = Math.round(pas[i] * 100) + ' %'; });
    memo.set('texlib-echelle', pas[i]);
  }
  function appliquerTheme(t) {
    racine.dataset.theme = t;
    document.querySelectorAll('[data-theme-bascule]').forEach(function (b) {
      b.textContent = t === 'nuit' ? 'Jour' : 'Nuit';
      b.setAttribute('aria-pressed', t === 'nuit');
    });
    memo.set('texlib-theme', t);
  }
  document.querySelectorAll('[data-taille]').forEach(function (b) {
    b.addEventListener('click', function () {
      var d = +b.dataset.taille;
      i = d === 0 ? 1 : Math.max(0, Math.min(pas.length - 1, i + d));
      appliquerTaille();
    });
  });
  document.querySelectorAll('[data-theme-bascule]').forEach(function (b) {
    b.addEventListener('click', function () { appliquerTheme(racine.dataset.theme === 'nuit' ? 'jour' : 'nuit'); });
  });
  appliquerTaille();
  appliquerTheme(memo.get('texlib-theme') || 'jour');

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
