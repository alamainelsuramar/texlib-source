#!/usr/bin/env bash
# Une compilation en échec ne doit pas bloquer la suivante (instance démarrée).
# Sans « -g » (image/texlib-settings.js), latexmk répond « Nothing to do » tant que le
# source n'a pas changé, et l'éditeur reste sur « Pas de PDF ».
# Compile deux fois le même document en erreur et vérifie que pdflatex tourne la 2e fois.
set -uo pipefail
id=$(printf '%08x%08x%08x' $RANDOM$RANDOM $RANDOM$RANDOM $RANDOM$RANDOM | cut -c1-24)
MSYS_NO_PATHCONV=1 docker exec -e ID="$id" sharelatex node -e '
const corps = { compile: { options: { compiler: "pdflatex", compileGroup: "standard", timeout: 60 },
  rootResourcePath: "main.tex",
  resources: [{ path: "main.tex", content: "\\documentclass{article}\\begin{document}\\commandeinconnue\\end{document}\n" }] } }
const compiler = async () => {
  const r = await fetch(`http://127.0.0.1:3013/project/${process.env.ID}/compile`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) })
  const c = (await r.json()).compile
  const sortie = (c.outputFiles || []).find(f => f.path === "output.stdout")
  return sortie ? await (await fetch(sortie.url)).text() : ""
}
;(async () => {
  await compiler()
  const t = await compiler()
  const ok = /Run number 1 of rule .pdflatex./.test(t) && !/No rules were run because there were errors/.test(t)
  console.log(ok ? "ok   - une compilation en échec ne bloque pas la suivante" : "ÉCHEC - latexmk refuse de recompiler après un échec")
  await fetch(`http://127.0.0.1:3013/project/${process.env.ID}`, { method: "DELETE" })
  process.exit(ok ? 0 : 1)
})()'
