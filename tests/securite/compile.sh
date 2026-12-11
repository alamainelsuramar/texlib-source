#!/usr/bin/env bash
# Envoie un document au service de compilation de l'instance et affiche le résultat
# et les lignes RESULT/LEAK/OK du journal. Tout s'exécute dans le conteneur sharelatex (Node).
# usage: compile.sh <nom> <fichier.tex> [timeout_s] [image]
set -uo pipefail
nom=$1; tex=$2; to=${3:-60}; image=${4:-texlive/texlive:latest-full}
id=$(printf '%08x%08x%08x' $RANDOM$RANDOM $RANDOM$RANDOM $RANDOM$RANDOM | cut -c1-24)
docker exec -i -e ID="$id" -e TO="$to" -e IMAGE="$image" -e NOM="$nom" sharelatex node -e '
let src = ""; process.stdin.on("data", d => src += d).on("end", async () => {
  const corps = { compile: { options: { compiler: "pdflatex", compileGroup: "standard", timeout: +process.env.TO, imageName: process.env.IMAGE },
    rootResourcePath: "main.tex", resources: [{ path: "main.tex", content: src }] } }
  const r = await fetch(`http://127.0.0.1:3013/project/${process.env.ID}/compile`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) })
  const c = (await r.json()).compile
  console.log(`== ${process.env.NOM}: ${c.status} ${c.error || ""}`)
  const log = (c.outputFiles || []).find(f => f.path === "output.log")
  if (log) {
    const t = await (await fetch(log.url)).text()
    t.split("\n").filter(l => /^(RESULT|LEAK|OK)/.test(l)).slice(0, 20).forEach(l => console.log(l))
  }
})' < "$tex"
