-- Filtre TexLib : structuration d'un document importé (Word, ODT, RTF, PowerPoint, Markdown, PDF).
-- Lancé par l'enveloppe pandoc-texlib.sh, dans le conteneur de conversion jetable et sans réseau.
-- Écrit aussi conversion.json (statistiques pour le rapport de conversion), lu puis retiré par le module.
-- Tests : tests/conversion/test-image.sh.

local stats = {
  source = 'docx', langue = nil,
  titres = 0, faux_titres = {}, numeros_retires = 0, listes_tapees = 0,
  equations = 0, tableaux = 0, figures = 0, notes = 0, citations = 0,
  renvois = 0, bibliographie_texte = 0, resume = false, diapositives = 0,
}

local function texte(x) return pandoc.utils.stringify(x) end

-- Identifiants lisibles : « Méthode » -> « methode ».
local ACCENTS = {
  ['à']='a',['â']='a',['ä']='a',['á']='a',['ã']='a',['ç']='c',['é']='e',['è']='e',['ê']='e',['ë']='e',
  ['î']='i',['ï']='i',['í']='i',['ô']='o',['ö']='o',['ó']='o',['õ']='o',['ù']='u',['û']='u',['ü']='u',
  ['ú']='u',['ÿ']='y',['ñ']='n',['œ']='oe',['æ']='ae',
}
local function slug(s)
  s = pandoc.text.lower(s)
  for k, v in pairs(ACCENTS) do s = s:gsub(k, v) end
  s = s:gsub('[^%w]+', '-'):gsub('^-+', ''):gsub('-+$', '')
  if #s > 40 then s = s:sub(1, 40):gsub('-+$', '') end
  return s ~= '' and s or 'section'
end
local pris = {}
local function unique(id)
  local base, n = id, 2
  while pris[id] do id = base .. '-' .. n; n = n + 1 end
  pris[id] = true
  return id
end

-- Paragraphe vide (espaces, sauts de ligne) : supprimé.
local function vide(b)
  if b.t ~= 'Para' and b.t ~= 'Plain' then return false end
  for _, i in ipairs(b.content) do
    if i.t ~= 'Space' and i.t ~= 'SoftBreak' and i.t ~= 'LineBreak' then
      if not (i.t == 'Str' and i.text:match('^%s*$')) then return false end
    end
  end
  return true
end

-- Numéro tapé en tête d'un titre : « 2.3 », « 2.3. », « 1) », « IV. », « A. ».
local function numero(s)
  local n, reste = s:match('^(%d+[%.%d]*)[%.%)]?%s+(.+)$')
  if n then local _, k = n:gsub('%.%d', ''); return k + 1, reste end
  n, reste = s:match('^([IVX]+)[%.%)]%s+(.+)$')
  if n then return 1, reste end
  n, reste = s:match('^([A-H])[%.%)]%s+(.+)$')
  if n then return 2, reste end
  return nil, s
end

-- Faux titre : paragraphe court entièrement en gras, sans ponctuation finale.
local function fauxTitre(b)
  if b.t ~= 'Para' then return nil end
  local utiles = {}
  for _, i in ipairs(b.content) do
    if i.t ~= 'Space' and i.t ~= 'SoftBreak' then table.insert(utiles, i) end
  end
  if #utiles ~= 1 or utiles[1].t ~= 'Strong' then return nil end
  local s = texte(utiles[1]):gsub('^%s+', ''):gsub('%s+$', '')
  if #s == 0 or pandoc.text.len(s) > 90 or s:match('[%.;,!?]$') then return nil end
  return s
end

-- Ligne de liste tapée à la main : « 1) texte », « 1. texte », « - texte », « • texte ».
local function itemTape(b)
  if b.t ~= 'Para' then return nil end
  local s = texte(b.content)
  local corps = s:match('^%d+[%)%.]%s+(.+)$')
  if corps then return 'num', corps end
  corps = s:match('^[%-•–▪◦]%s+(.+)$')
  if corps then return 'puce', corps end
  return nil
end

-- Retire le marqueur tapé au début des éléments en ligne.
local function sansMarqueur(inlines)
  local l = pandoc.List(inlines)
  while #l > 0 and (l[1].t == 'Space' or l[1].t == 'SoftBreak') do l:remove(1) end
  if #l > 0 and l[1].t == 'Str' then
    local reste = l[1].text:gsub('^%d+[%)%.]', ''):gsub('^[%-•–▪◦]', '')
    if reste == '' then l:remove(1) else l[1] = pandoc.Str(reste) end
  end
  while #l > 0 and (l[1].t == 'Space' or l[1].t == 'SoftBreak') do l:remove(1) end
  return l
end

local TITRES_BIBLIO = { ['références']=1, ['references']=1, ['bibliographie']=1, ['bibliography']=1,
  ['références bibliographiques']=1, ['works cited']=1, ['ouvrages cités']=1 }
local TITRES_RESUME = { ['résumé']=1, ['resume']=1, ['abstract']=1, ['summary']=1 }

-- Langue : mots outils les plus fréquents.
local FR = { le=1, la=1, les=1, des=1, et=1, est=1, une=1, du=1, dans=1, pour=1, que=1, sur=1, au=1, par=1 }
local EN = { the=1, ['and']=1, of=1, is=1, to=1, ['in']=1, that=1, ['for']=1, are=1, with=1, this=1, on=1 }
local function langue(doc)
  local fr, en = 0, 0
  doc:walk({ Str = function(s)
    local m = pandoc.text.lower(s.text):gsub('[^%a]', '')
    if FR[m] then fr = fr + 1 elseif EN[m] then en = en + 1 end
  end })
  if fr + en < 5 then return nil end
  return fr >= en and 'fr' or 'en'
end

-- Renvois : « figure 2 », « tableau 1 », « table 3 », « fig. 2 » -> \ref, si la cible existe.
local MOTS_RENVOI = { figure='fig', fig='fig', ['fig.']='fig', tableau='tab', table='tab', tab='tab', ['tab.']='tab' }
local function renvois(inlines, cibles)
  local out, i = pandoc.List(), 1
  while i <= #inlines do
    local a, b, c = inlines[i], inlines[i + 1], inlines[i + 2]
    local pref = a.t == 'Str' and MOTS_RENVOI[pandoc.text.lower(a.text)]
    if pref and b and b.t == 'Space' and c and c.t == 'Str' then
      local n, suite = c.text:match('^(%d+)(.*)$')
      if n and cibles[pref .. ':' .. n] then
        out:insert(a); out:insert(pandoc.RawInline('latex', '~'))
        out:insert(pandoc.RawInline('latex', '\\ref{' .. pref .. ':' .. n .. '}'))
        if suite ~= '' then out:insert(pandoc.Str(suite)) end
        stats.renvois = stats.renvois + 1
        i = i + 3
        goto continue
      end
    end
    out:insert(a); i = i + 1
    ::continue::
  end
  return out
end

-- Tableau dans un tableau : longtable ne s'imbrique pas (« Forbidden control sequence »).
-- Le tableau intérieur devient un tabular simple, colonnes de largeur égale.
local function tabularBrut(t)
  local n = math.max(#t.colspecs, 1)
  local lignes = {}
  local function ajouter(rows)
    for _, r in ipairs(rows or {}) do
      local cellules = {}
      for _, c in ipairs(r.cells) do
        local tex = pandoc.write(pandoc.Pandoc(c.contents), 'latex'):gsub('%s+$', ''):gsub('\n\n+', '\\par ')
        local span = c.col_span or 1
        if span > 1 then tex = '\\multicolumn{' .. span .. '}{p{\\dimexpr(\\linewidth*' .. span .. ')/' .. n .. '-2\\tabcolsep\\relax}}{' .. tex .. '}' end
        cellules[#cellules + 1] = tex
      end
      lignes[#lignes + 1] = table.concat(cellules, ' & ') .. ' \\\\'
    end
  end
  ajouter(t.head and t.head.rows)
  for _, b in ipairs(t.bodies or {}) do ajouter(b.head); ajouter(b.body) end
  ajouter(t.foot and t.foot.rows)
  local col = 'p{\\dimexpr\\linewidth/' .. n .. '-2\\tabcolsep\\relax}'
  return pandoc.RawBlock('latex', '\\begin{tabular}{@{}' .. string.rep(col, n) .. '@{}}\n' .. table.concat(lignes, '\n') .. '\n\\end{tabular}')
end

local function aplatirImbriques(doc)
  if FORMAT ~= 'latex' and FORMAT ~= 'beamer' then return doc end
  local imbriques = 0
  local interieur = { Table = function(t) imbriques = imbriques + 1; return tabularBrut(t) end }
  doc = doc:walk({
    Table = function(t)
      for _, rows in ipairs({ t.head and t.head.rows or {}, t.foot and t.foot.rows or {} }) do
        for _, r in ipairs(rows) do for _, c in ipairs(r.cells) do c.contents = c.contents:walk(interieur) end end
      end
      for _, b in ipairs(t.bodies or {}) do
        for _, rows in ipairs({ b.head or {}, b.body or {} }) do
          for _, r in ipairs(rows) do for _, c in ipairs(r.cells) do c.contents = c.contents:walk(interieur) end end
        end
      end
      return t
    end,
  })
  return doc, imbriques
end

function Pandoc(doc)
  stats.source = (doc.meta['texlib-source'] and texte(doc.meta['texlib-source'])) or stats.source
  doc.meta['texlib-source'] = nil

  local blocs, niveauCourant, dansBiblio = pandoc.List(), 0, false
  local i, b = 1, doc.blocks
  while i <= #b do
    local x = b[i]
    if vide(x) then
      i = i + 1
    else
      -- PowerPoint : chaque diapositive a déjà son titre ; un mot en gras (« Oui », « Non ») n'en est pas un.
      local ft = FORMAT ~= 'beamer' and fauxTitre(x)
      if ft and i < #b then
        local niv, reste = numero(ft)
        niv = math.min(niv or math.max(1, math.min(niveauCourant + 1, 3)), 3)
        if niveauCourant == 0 and niv > 1 then niv = 1 end
        table.insert(stats.faux_titres, reste)
        x = pandoc.Header(niv, pandoc.Inlines(reste))
      end
      if x.t == 'Header' then
        local niv, reste = numero(texte(x.content))
        if niv then x.content = pandoc.Inlines(reste); stats.numeros_retires = stats.numeros_retires + 1 end
        niveauCourant = x.level
        local t = pandoc.text.lower(texte(x.content))
        dansBiblio = TITRES_BIBLIO[t] ~= nil
        if TITRES_RESUME[t] and not doc.meta.abstract and x.level == 1 then
          -- Résumé : paragraphes suivants jusqu'au titre suivant -> métadonnée abstract.
          local corps, j = pandoc.List(), i + 1
          while j <= #b and b[j].t ~= 'Header' and not fauxTitre(b[j]) do corps:insert(b[j]); j = j + 1 end
          if #corps > 0 then doc.meta.abstract = pandoc.MetaBlocks(corps); stats.resume = true; i = j; goto suivant end
        end
        -- Signets vides (ODT, Word) dans un titre : retirés.
        x.content = x.content:filter(function(i) return not (i.t == 'Span' and #i.content == 0) end)
        x.identifier = unique('sec:' .. slug(texte(x.content)))
        stats.titres = stats.titres + 1
        blocs:insert(x); i = i + 1
      else
        local genre = itemTape(x)
        local genre2 = b[i + 1] and itemTape(b[i + 1])
        if genre and genre == genre2 then
          local items = pandoc.List()
          while b[i] and itemTape(b[i]) == genre do
            items:insert({ pandoc.Plain(sansMarqueur(b[i].content)) }); i = i + 1
          end
          blocs:insert(genre == 'num' and pandoc.OrderedList(items) or pandoc.BulletList(items))
          stats.listes_tapees = stats.listes_tapees + 1
        else
          if dansBiblio and (x.t == 'Para' or x.t == 'Plain') then stats.bibliographie_texte = stats.bibliographie_texte + 1 end
          blocs:insert(x); i = i + 1
        end
      end
    end
    ::suivant::
  end
  doc.blocks = blocs

  local imbriques
  doc, imbriques = aplatirImbriques(doc)
  if imbriques and imbriques > 0 then stats.tableaux_imbriques = imbriques end

  -- Figures et tableaux numérotés dans l'ordre : fig:1, tab:1.
  local cibles, nf, nt = {}, 0, 0
  doc = doc:walk({
    Figure = function(f) nf = nf + 1; f.identifier = 'fig:' .. nf; cibles[f.identifier] = true; stats.figures = nf; return f end,
    Table = function(t) nt = nt + 1; t.identifier = 'tab:' .. nt; cibles[t.identifier] = true; stats.tableaux = nt; return t end,
  })
  local images = 0
  doc:walk({ Image = function() images = images + 1 end })
  stats.images = images
  doc = doc:walk({
    Inlines = function(l) return renvois(l, cibles) end,
    Math = function(m) stats.equations = stats.equations + 1 end,
    Note = function() stats.notes = stats.notes + 1 end,
    Cite = function() stats.citations = stats.citations + 1 end,
  })

  local l = langue(doc)
  if l then
    stats.langue = l
    if not doc.meta.lang then doc.meta.lang = pandoc.MetaString(l) end
  end
  if FORMAT == 'beamer' then stats.diapositives = stats.titres end

  local f = io.open('conversion.json', 'w')
  if f then f:write(pandoc.json.encode(stats)); f:close() end
  return doc
end
