-- Lecteur Pandoc TexLib : texte brut extrait d'un PDF (pdftotext) -> document.
-- Paragraphes séparés par une ligne vide ; lignes recollées ; mots coupés en fin de ligne recollés ;
-- ligne courte et numérotée (« 2.3 Méthode ») -> titre. La mise en page du PDF est perdue.

local function titre(ligne)
  local n, reste = ligne:match('^(%d+[%.%d]*)%.?%s+(%u.*)$')
  if n and pandoc.text.len(ligne) <= 80 and not ligne:match('[%.;,]$') then
    local _, k = n:gsub('%.%d', '')
    return math.min(k + 1, 3), reste
  end
  return nil
end

function Reader(input)
  local brut = tostring(input):gsub('\r\n', '\n'):gsub('\f', '\n\n')
  local blocs, numero = pandoc.List(), nil
  for para in (brut .. '\n\n'):gmatch('(.-)\n%s*\n') do
    local lignes = {}
    for l in para:gmatch('[^\n]+') do
      l = l:gsub('^%s+', ''):gsub('%s+$', '')
      if l ~= '' then table.insert(lignes, l) end
    end
    -- Numéro de section seul, puis titre au paragraphe suivant (sortie habituelle de pdftotext).
    -- Sinon, le nombre seul était un numéro de page : ignoré.
    if numero and #lignes == 1 and titre(numero .. ' ' .. lignes[1]) then lignes[1] = numero .. ' ' .. lignes[1] end
    local n = (#lignes == 1 and lignes[1]:match('^%d+[%.%d]*$')) and lignes[1] or nil
    numero = n
    if n then
      -- attendre le paragraphe suivant
    elseif #lignes == 1 and titre(lignes[1]) then
      local niv, reste = titre(lignes[1])
      blocs:insert(pandoc.Header(niv, pandoc.Inlines(reste)))
    elseif #lignes > 0 then
      local s = lignes[1]
      for k = 2, #lignes do
        if s:match('%a%-$') and lignes[k]:match('^%l') then s = s:sub(1, -2) .. lignes[k]
        else s = s .. ' ' .. lignes[k] end
      end
      -- Numéro de page seul : ignoré.
      if not s:match('^%d+$') then blocs:insert(pandoc.Para(pandoc.Inlines(s))) end
    end
  end
  return pandoc.Pandoc(blocs)
end
