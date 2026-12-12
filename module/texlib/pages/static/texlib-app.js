// TexLib — comportements liés à la session : navigation, modèles, formulaires, liste des documents.
(function () {
  function meta(n) { var m = document.querySelector('meta[name="' + n + '"]'); return m ? m.content : ''; }
  var csrf = meta('texlib-csrf');
  var session = meta('texlib-session') || 'aucune';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  function envoyer(url, methode, corps) {
    var o = { method: methode, credentials: 'same-origin', headers: { 'X-Csrf-Token': csrf, Accept: 'application/json' } };
    if (corps instanceof FormData) o.body = corps;
    else if (corps) { o.headers['Content-Type'] = 'application/json'; o.body = JSON.stringify(corps); }
    return fetch(url, o).then(function (r) {
      return r.text().then(function (t) { var j = {}; try { j = JSON.parse(t); } catch (e) {} j._code = r.status; return j; });
    });
  }
  function echapper(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  // Navigation selon la session
  $$('.nav a[href^="/inscription#connexion"]').forEach(function (a) {
    if (session === 'compte') { a.href = '/logout'; a.textContent = 'Se déconnecter'; }
    else if (session === 'visiteur') { a.href = '/inscription'; a.textContent = 'Garder mes fichiers'; }
  });
  if (session !== 'aucune') {
    $$('.nav').forEach(function (nav) {
      if (!$('a[href="/tableau"]', nav)) {
        var a = document.createElement('a'); a.href = '/tableau'; a.textContent = session === 'compte' ? 'Mes projets' : 'Mes documents';
        nav.insertBefore(a, nav.firstChild);
      }
    });
  }

  // Choix du modèle : un clic crée le document (POST protégé par le jeton CSRF)
  var fNouveau = document.getElementById('f-nouveau');
  if (fNouveau) {
    $$('[data-modele]').forEach(function (a) {
      a.addEventListener('click', function (e) {
        e.preventDefault();
        if (fNouveau.dataset.envoye) return;
        fNouveau.dataset.envoye = '1';
        fNouveau.elements.modele.value = a.dataset.modele;
        a.setAttribute('aria-busy', 'true');
        fNouveau.submit();
      });
    });
  }

  // Inscription, conversion et connexion
  var messages = {
    email: 'Adresse e-mail invalide.', password: 'Le mot de passe doit compter de 8 à 72 caractères.',
    email_pris: 'Un compte existe déjà avec cette adresse. Connectez-vous.', conditions: 'Acceptez les conditions pour continuer.',
    quota: 'Trop de tentatives. Réessayez dans quelques minutes.', defaut: 'Une erreur est survenue. Réessayez.',
  };
  function brancher(form, action) {
    if (!form) return;
    var err = $('[data-erreur]', form);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      err.textContent = '';
      var c = $('input[type=checkbox][required]', form);
      if (c && !c.checked) { err.textContent = messages.conditions; c.focus(); return; }
      var bouton = $('button[type=submit]', form); bouton.disabled = true;
      action({ email: form.elements.email.value, password: form.elements.password.value }).then(function (r) {
        bouton.disabled = false;
        if (r._code === 200 && (r.ok || r.redir)) { location.href = r.redir || '/tableau'; return; }
        if (r._code === 429) { err.textContent = messages.quota; return; }
        var codes = r.erreurs || [];
        err.textContent = codes.length ? codes.map(function (k) { return messages[k] || messages.defaut; }).join(' ')
          : (r.message && r.message.text) || messages.defaut;
      }, function () { bouton.disabled = false; err.textContent = messages.defaut; });
    });
  }
  var pIns = document.getElementById('p-ins');
  if (pIns) {
    brancher(pIns, function (d) {
      return envoyer(session === 'visiteur' ? '/visiteur/garder' : '/inscription', 'POST', d);
    });
    brancher(document.getElementById('p-con'), function (d) { return envoyer('/login', 'POST', d); });
    if (session === 'visiteur') {
      envoyer('/visiteur/etat', 'GET').then(function (r) {
        if (!r.visiteur) return;
        var bloc = document.getElementById('conversion');
        $('[data-nb-docs]', bloc).textContent = r.projets + (r.projets > 1 ? ' documents' : ' document');
        bloc.hidden = false;
      });
    }
  }

  // Tableau de bord
  var corps = document.getElementById('docs');
  if (corps) {
    var donnees = { projets: [] }, filtre = 'tous', recherche = '';
    var jour = 86400000;
    function quand(d) {
      var t = new Date(d), ecart = Date.now() - t.getTime();
      if (ecart < 3600000) { var m = Math.max(1, Math.round(ecart / 60000)); return 'Il y a ' + m + ' minute' + (m > 1 ? 's' : ''); }
      if (ecart < jour) { var h = Math.round(ecart / 3600000); return 'Il y a ' + h + ' heure' + (h > 1 ? 's' : ''); }
      if (ecart < 2 * jour) return 'Hier';
      if (ecart < 30 * jour) return 'Il y a ' + Math.round(ecart / jour) + ' jours';
      return t.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
    }
    function vignette(nom) {
      return /^Pr[ée]sentation/i.test(nom)
        ? '<div class="page-trait diapo" aria-hidden="true"><i class="t"></i><i class="p"></i><i class="c"></i></div>'
        : '<div class="page-trait" aria-hidden="true"><i class="t"></i><i></i><i class="c"></i><i class="p"></i></div>';
    }
    function visibles() {
      return donnees.projets.filter(function (p) {
        if (filtre === 'archives') { if (!p.archive) return false; } else if (p.archive) return false;
        if (filtre === 'miens' && !p.proprietaire) return false;
        if (filtre === 'partages' && p.proprietaire) return false;
        return !recherche || p.nom.toLowerCase().indexOf(recherche) >= 0;
      });
    }
    function afficher() {
      var v = visibles();
      corps.innerHTML = v.map(function (p) {
        var jours = donnees.visiteur
          ? '<td><span class="jours' + (donnees.joursRestants <= 5 ? ' bientot' : '') + '">' + donnees.joursRestants + ' jour' + (donnees.joursRestants > 1 ? 's' : '') + '</span></td>' : '';
        var suppr = p.proprietaire ? '<button type="button" class="btn btn-second" data-supprimer="' + p.id + '" aria-label="Supprimer ' + echapper(p.nom) + '">Supprimer</button>' : '';
        return '<tr><td class="col-doc"><div class="doc">' + vignette(p.nom) + '<div><a href="/project/' + p.id + '">' + echapper(p.nom) + '</a><small>' + echapper(p.detail) + '</small></div></div></td>' +
          '<td class="col-type">' + echapper(p.proprietaire ? 'Vous' : p.proprietaireNom) + '</td><td class="col-date">' + quand(p.modifie) + '</td>' + jours +
          '<td><div class="actions-doc"><a class="btn btn-second" href="/project/' + p.id + '">Ouvrir</a>' +
          '<a class="btn btn-second" href="/Project/' + p.id + '/download/zip" aria-label="Télécharger ' + echapper(p.nom) + ' en .zip">.zip</a>' + suppr + '</div></td></tr>';
      }).join('');
      document.getElementById('vide-liste').hidden = v.length > 0;
      var n = donnees.projets.filter(function (p) { return !p.archive; }).length;
      document.getElementById('compte-docs').textContent = n + (donnees.visiteur ? ' document' : ' projet') + (n > 1 ? 's' : '') +
        (donnees.visiteur ? ' sur ' + donnees.maxProjets + ' possibles sans compte' : '');
      ['tous', 'miens', 'partages', 'archives'].forEach(function (f) {
        var el = $('[data-nb="' + f + '"]'); if (!el) return;
        var sauve = filtre, s2 = recherche; filtre = f; recherche = ''; el.textContent = visibles().length; filtre = sauve; recherche = s2;
      });
      var np = $('[data-nb-projets]'); if (np) np.textContent = donnees.projets.filter(function (p) { return p.proprietaire; }).length;
    }
    function charger() {
      return envoyer('/texlib/api/projets', 'GET').then(function (r) {
        if (r._code !== 200) { document.getElementById('erreur-liste').textContent = messages.defaut; return; }
        donnees = r;
        var visiteur = !!r.visiteur;
        document.getElementById('bandeau').hidden = !visiteur;
        document.getElementById('etat-session').hidden = !visiteur;
        document.getElementById('col-jours').hidden = !visiteur;
        document.getElementById('note-partage').hidden = !visiteur;
        document.getElementById('filtres').hidden = visiteur;
        document.getElementById('encart').hidden = visiteur;
        document.getElementById('surtitre').hidden = visiteur;
        document.getElementById('titre-liste').textContent = visiteur ? 'Mes documents' : 'Mes projets';
        document.getElementById('cote').style.gridTemplateColumns = visiteur ? '1fr' : '';
        var inv = r.invitations || [];
        document.getElementById('invitations').hidden = inv.length === 0;
        document.getElementById('liste-invitations').innerHTML = inv.map(function (i) {
          return '<li><p>' + (i.de ? '<strong>' + echapper(i.de) + '</strong> <span>vous invite à rejoindre</span> ' : '<span>Invitation à rejoindre</span> ') +
            '<em>' + echapper(i.projet) + '</em></p><a class="btn btn-second" href="' + echapper(i.lien) + '">Voir l\'invitation</a></li>';
        }).join('');
        afficher();
      });
    }
    $$('[data-filtre]').forEach(function (a) {
      a.addEventListener('click', function (e) {
        e.preventDefault(); filtre = a.dataset.filtre;
        $$('[data-filtre]').forEach(function (b) { b.removeAttribute('aria-current'); }); a.setAttribute('aria-current', 'page');
        afficher();
      });
    });
    document.getElementById('r').addEventListener('input', function (e) { recherche = e.target.value.trim().toLowerCase(); afficher(); });
    corps.addEventListener('click', function (e) {
      var b = e.target.closest('[data-supprimer]'); if (!b) return;
      var question = 'Supprimer ce document ? Cette action est définitive.';
      if (!confirm(window.TexLibLangue ? window.TexLibLangue.t(question) : question)) return;
      envoyer('/project/' + b.dataset.supprimer, 'DELETE').then(function (r) {
        if (r._code >= 400) document.getElementById('erreur-liste').textContent = messages.defaut; charger();
      });
    });
    var fichier = document.getElementById('importer');
    document.getElementById('importer-bouton').addEventListener('click', function () { fichier.click(); });
    fichier.addEventListener('change', function () {
      if (!fichier.files[0]) return;
      var fd = new FormData(); fd.append('name', fichier.files[0].name); fd.append('qqfile', fichier.files[0]);
      envoyer('/project/new/upload', 'POST', fd).then(function (r) {
        if (r.success && r.project_id) location.href = '/project/' + r.project_id;
        else document.getElementById('erreur-liste').textContent = r.erreur === 'quota_projets'
          ? 'Limite de ' + r.max + ' documents sans compte atteinte. Créez un compte pour en ajouter.' : 'Import impossible : vérifiez l\'archive .zip.';
      });
    });
    if (location.hash === '#importer') setTimeout(function () { document.getElementById('importer-bouton').focus(); }, 0);
    charger();
  }
})();
