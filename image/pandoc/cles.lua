-- cles.lua : clés bibliographiques lisibles pour les citations importées de Word.
-- Zotero, Mendeley et EndNote donnent des identifiants techniques (« 101 », « ITEM-1 »...).
-- Chaque référence prend la clé nomannée (« neville2011 »), suivie de b, c... si elle existe déjà ;
-- les citations du texte suivent. Appliqué aux deux passes (references.bib et main.tex) :
-- la clé ne dépend que de la référence et de son rang, donc elle est la même dans les deux.

local function texte(v)
  if v == nil then return '' end
  if type(v) == 'string' then return v end
  return pandoc.utils.stringify(v)
end

local ACCENTS = {
  ['à']='a',['â']='a',['ä']='a',['á']='a',['ã']='a',['å']='a',['ç']='c',['é']='e',['è']='e',['ê']='e',['ë']='e',
  ['í']='i',['ì']='i',['î']='i',['ï']='i',['ñ']='n',['ó']='o',['ò']='o',['ô']='o',['ö']='o',['õ']='o',['ø']='o',
  ['ú']='u',['ù']='u',['û']='u',['ü']='u',['ý']='y',['ÿ']='y',['œ']='oe',['æ']='ae',['ß']='ss',
}

local function ascii(s)
  s = pandoc.text.lower(s)
  local out = {}
  for _, c in utf8.codes(s) do
    local ch = utf8.char(c)
    ch = ACCENTS[ch] or ch
    if ch:match('^[a-z0-9]+$') then out[#out + 1] = ch end
  end
  return table.concat(out)
end

local function cle(ref)
  local nom = ''
  local auteurs = ref.author or ref.editor
  if auteurs and auteurs[1] then
    local a = auteurs[1]
    nom = texte(a.family or a.literal or a)
  end
  if nom == '' then
    local mots = {}
    for m in texte(ref.title):gmatch('[^%s]+') do mots[#mots + 1] = m; if #mots == 1 then break end end
    nom = mots[1] or 'ref'
  end
  nom = ascii(nom):sub(1, 20)
  if nom == '' then nom = 'ref' end
  local annee = texte(ref.issued):match('(%d%d%d%d)') or ''
  return nom .. annee
end

function Pandoc(doc)
  local refs = doc.meta.references
  if not refs or #refs == 0 then return nil end
  local nouvelles, prises = {}, {}
  for _, ref in ipairs(refs) do
    local ancien = texte(ref.id)
    local base = cle(ref)
    local k, i = base, 1
    while prises[k] do i = i + 1; k = base .. string.char(96 + math.min(i, 26)) end
    prises[k] = true
    if ancien ~= '' then nouvelles[ancien] = k end
    ref.id = k
  end
  doc.meta.references = refs
  doc = doc:walk({
    Cite = function(c)
      for _, cit in ipairs(c.citations) do
        local k = nouvelles[cit.id]
        if k then cit.id = k end
      end
      return c
    end,
  })
  return doc
end
