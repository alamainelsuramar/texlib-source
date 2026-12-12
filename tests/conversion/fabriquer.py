"""Fabrique les documents d'essai de tests/conversion/documents/ (déjà commités ; à relancer si on les change).

Usage : python tests/conversion/fabriquer.py
Prérequis : pandoc (2.19 ou plus), python-docx, Pillow, Docker (image TeX Live, pour le PDF).
Les documents sont faits à la main pour couvrir les défauts d'un vrai Word : faux titres en gras,
numérotation tapée, lignes vides, bibliographie en texte, citation Zotero, résumé.
"""
import json
import os
import subprocess
import zipfile
from pathlib import Path

import docx
from docx.oxml.ns import qn
from docx.oxml import OxmlElement
from docx.shared import Pt, RGBColor
from PIL import Image, ImageDraw

ICI = Path(__file__).resolve().parent
DOCS = ICI / 'documents'
TRAVAIL = ICI / '.travail'
DOCS.mkdir(exist_ok=True)
TRAVAIL.mkdir(exist_ok=True)


def pandoc(*args):
    subprocess.run(['pandoc', *args], check=True, cwd=TRAVAIL)


def image():
    im = Image.new('RGB', (600, 300), 'white')
    d = ImageDraw.Draw(im)
    for i in range(10):
        d.rectangle([40 + i * 52, 280 - i * 24, 80 + i * 52, 280], fill=(31, 95, 255))
    im.save(TRAVAIL / 'figure1.png')


SOURCE = r'''---
title: "Effet de la température sur la résistance des bétons"
author: "Équipe de test"
lang: fr
---

# Résumé

Ce document d'essai couvre les cas courants d'un rapport écrit dans un traitement de texte.

# 1. Introduction

Le béton est le matériau le plus utilisé au monde[^1]. Cette étude porte sur l'effet de la température.

[^1]: Selon les chiffres de l'industrie, plus de 10 milliards de tonnes par an.

## Objectifs

Les objectifs sont :

- mesurer la résistance à 28 jours ;
- comparer trois formulations ;
    - formulation A, témoin ;
    - formulation B, avec cendres volantes.
- proposer un modèle.

# 2. Méthode

La loi d'Arrhenius s'écrit $k = A \exp\left(-\frac{E_a}{RT}\right)$ et la maturité vaut :

$$M(t) = \int_0^t \left(T(\tau) - T_0\right)\,d\tau$$

$$\sigma = \begin{pmatrix} \sigma_{11} & \sigma_{12} \\ \sigma_{21} & \sigma_{22} \end{pmatrix}, \quad \sum_{i=1}^{n} x_i^2 \leq \sqrt{\alpha + \beta}$$

| Formulation | Ciment (kg/m³) | E/C | $f_{c28}$ (MPa) |
|:--|--:|--:|--:|
| A | 350 | 0,50 | 38,2 |
| B | 280 | 0,48 | 41,7 |
| C | 300 | 0,45 | 45,1 |

: Composition et résistance des trois formulations

![Évolution de la résistance en fonction du temps](figure1.png){width=80%}

# 3. Résultats

Les résultats confirment **l'hypothèse initiale** et *l'effet* de la cure, comme le montre la figure 1. Le tableau 1 donne les compositions.

> Citation longue mise en retrait, comme on en trouve souvent dans les rapports.

# 4. Conclusion

Fin du document.
'''


def champ_zotero(paragraphe, texte, items, entete='ADDIN ZOTERO_ITEM CSL_CITATION'):
    """Citation Zotero : champ ADDIN ZOTERO_ITEM CSL_CITATION, tel que l'écrit le module Zotero pour Word.
    Mendeley écrit le même JSON CSL derrière ADDIN CSL_CITATION."""
    donnees = {
        'citationID': 'essai1',
        'properties': {'formattedCitation': texte, 'plainCitation': texte},
        'citationItems': [{'id': i['id'], 'uris': [f"http://zotero.org/users/1/items/{i['id']}"], 'itemData': i} for i in items],
        'schema': 'https://github.com/citation-style-language/schema/raw/master/csl-citation.json',
    }
    champ(paragraphe, texte, entete + ' ' + json.dumps(donnees, ensure_ascii=False))


def champ_endnote(paragraphe, texte, auteur, annee, numero, titre, editeur):
    """Citation EndNote : champ ADDIN EN.CITE suivi de l'enregistrement EndNote en XML."""
    xml = (f'<EndNote><Cite><Author>{auteur.split(",")[0]}</Author><Year>{annee}</Year><RecNum>{numero}</RecNum>'
           f'<DisplayText>{texte}</DisplayText><record><rec-number>{numero}</rec-number>'
           '<ref-type name="Book">6</ref-type>'
           f'<contributors><authors><author>{auteur}</author></authors></contributors>'
           f'<titles><title>{titre}</title></titles><dates><year>{annee}</year></dates>'
           f'<publisher>{editeur}</publisher></record></Cite></EndNote>')
    champ(paragraphe, texte, 'ADDIN EN.CITE ' + xml)


def champ(paragraphe, texte, instruction):
    """Champ Word (begin, instruction, separate, texte affiché, end) ajouté au paragraphe."""
    def run_fld(type_):
        r = OxmlElement('w:r'); f = OxmlElement('w:fldChar'); f.set(qn('w:fldCharType'), type_); r.append(f); return r

    p = paragraphe._p
    p.append(run_fld('begin'))
    r = OxmlElement('w:r'); t = OxmlElement('w:instrText'); t.set(qn('xml:space'), 'preserve')
    t.text = ' ' + instruction + ' '
    r.append(t); p.append(r)
    p.append(run_fld('separate'))
    r = OxmlElement('w:r'); t = OxmlElement('w:t'); t.text = texte; r.append(t); p.append(r)
    p.append(run_fld('end'))


def word():
    (TRAVAIL / 'source.md').write_text(SOURCE, encoding='utf-8')
    pandoc('source.md', '-o', 'base.docx', '--resource-path=.')
    d = docx.Document(TRAVAIL / 'base.docx')
    p = d.add_paragraph(); r = p.add_run('4.1 Discussion complémentaire'); r.bold = True; r.font.size = Pt(14)
    d.add_paragraph('')
    d.add_paragraph('')
    p = d.add_paragraph('Texte avec ')
    r = p.add_run('mise en forme directe en rouge'); r.font.color.rgb = RGBColor(0xC0, 0, 0)
    p.add_run(' et un espace insécable avant les deux-points : fin. Selon la littérature ')
    champ_zotero(p, '(Neville, 2011)', [{
        'id': 101, 'type': 'book', 'title': 'Properties of Concrete',
        'author': [{'family': 'Neville', 'given': 'Adam M.'}], 'issued': {'date-parts': [[2011]]}, 'publisher': 'Pearson',
    }])
    p.add_run(', le béton évolue.')
    d.add_paragraph('1) Numérotation tapée à la main')
    d.add_paragraph('2) Deuxième point tapé à la main')
    d.add_paragraph('Texte\tavec\ttabulations\tpour\taligner.')
    d.add_page_break()
    d.add_paragraph('Références', style='Heading 1')
    d.add_paragraph('[1] Neville, A. M. (2011). Properties of Concrete. Pearson.')
    d.add_paragraph('[2] Mehta, P. K., Monteiro, P. (2014). Concrete. McGraw-Hill.')
    d.save(DOCS / 'rapport.docx')


def citations():
    """Mendeley, EndNote et deux références de même auteur et même année (clés neville2011, neville2011b)."""
    d = docx.Document()
    d.add_paragraph('Citations', style='Heading 1')
    p = d.add_paragraph('Mendeley : ')
    champ_zotero(p, '(Neville, 2011)', [{
        'id': 'ITEM-1', 'type': 'book', 'title': 'Properties of Concrete',
        'author': [{'family': 'Neville', 'given': 'Adam M.'}], 'issued': {'date-parts': [[2011]]}, 'publisher': 'Pearson',
    }], entete='ADDIN CSL_CITATION')
    p.add_run('.')
    p = d.add_paragraph('Même auteur, même année : ')
    champ_zotero(p, '(Neville, 2011b)', [{
        'id': 'ITEM-2', 'type': 'article-journal', 'title': 'Concrete: Neville\'s Insights and Issues',
        'author': [{'family': 'Neville', 'given': 'Adam M.'}], 'issued': {'date-parts': [[2011]]},
    }], entete='ADDIN CSL_CITATION')
    p.add_run('.')
    p = d.add_paragraph('EndNote : ')
    champ_endnote(p, '(Mehta, 2014)', 'Mehta, P. Kumar', 2014, 12, 'Concrete: Microstructure, Properties, and Materials', 'McGraw-Hill')
    p.add_run('.')
    d.save(DOCS / 'citations.docx')


DIAPOS = r'''---
title: Soutenance de test
author: Équipe
---

# Contexte

- Premier point
    - sous-point
- Deuxième point avec $E = mc^2$

::: notes
Notes de l'orateur pour la diapositive.
:::

# Résultats

| Essai | Valeur |
|--|--|
| A | 1,0 |
| B | 2,0 |

# Figure

![Résistance](figure1.png)
'''


def autres():
    (TRAVAIL / 'diapos.md').write_text(DIAPOS, encoding='utf-8')
    pandoc('diapos.md', '-o', str(DOCS / 'soutenance.pptx'))
    court = '---\ntitle: Note courte\n---\n\n# Objet\n\nUne note en ODT, avec une liste :\n\n- un ;\n- deux.\n\n# Suite\n\nUne équation $a^2 + b^2 = c^2$ et un tableau.\n\n| a | b |\n|--|--|\n| 1 | 2 |\n'
    (TRAVAIL / 'court.md').write_text(court, encoding='utf-8')
    pandoc('court.md', '-o', str(DOCS / 'note.odt'))
    pandoc('court.md', '-s', '-o', str(DOCS / 'note.rtf'))
    (DOCS / 'note.md').write_text(court, encoding='utf-8')


ARTICLE_PDF = r'''\documentclass[twocolumn]{article}
\usepackage[T1]{fontenc}\usepackage[french]{babel}\usepackage{lmodern}
\begin{document}
\section{Introduction}
Le béton armé est un matériau composite dont la résistance dépend fortement des conditions de cure. Les essais de
compression réalisés à vingt-huit jours montrent une dispersion importante entre les formulations étudiées.
\section{Méthode}
\subsection{Matériaux}
Trois formulations ont été préparées avec des ciments différents, puis conservées en chambre humide jusqu'à l'essai.
La température de cure varie de cinq à quarante degrés selon les séries.
\section{Conclusion}
La température de cure modifie la résistance finale ; un modèle de maturité permet de la prévoir.
\end{document}
'''


def pdf():
    (TRAVAIL / 'article.tex').write_text(ARTICLE_PDF, encoding='utf-8')
    subprocess.run(['docker', 'run', '--rm', '--network', 'none', '-v', f'{TRAVAIL}:/w', '-w', '/w',
                    'texlive/texlive:latest-full', 'pdflatex', '-interaction=nonstopmode', 'article.tex'],
                   check=True, stdout=subprocess.DEVNULL, env={**os.environ, 'MSYS_NO_PATHCONV': '1'})
    (DOCS / 'article.pdf').write_bytes((TRAVAIL / 'article.pdf').read_bytes())
    Image.open(TRAVAIL / 'figure1.png').convert('RGB').save(DOCS / 'scan.pdf')


def hostiles():
    # Bombe de décompression : 2 Mo compressés, 2 Go une fois ouverts.
    with zipfile.ZipFile(DOCS / 'bombe.docx', 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as z:
        z.writestr('[Content_Types].xml', '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"/>')
        with z.open('word/document.xml', 'w', force_zip64=True) as f:
            f.write(b'<?xml version="1.0"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>')
            bloc = b'A' * (1 << 20)
            for _ in range(2000):
                f.write(bloc)
            f.write(b'</w:t></w:r></w:p></w:body></w:document>')
    # Exécutable renommé en .docx.
    (DOCS / 'faux.docx').write_bytes(b'MZ\x90\x00' + bytes(range(256)) * 8)


if __name__ == '__main__':
    image()
    word()
    citations()
    autres()
    pdf()
    hostiles()
    for f in sorted(DOCS.iterdir()):
        print(f'{f.name:20} {f.stat().st_size:>10} octets')
