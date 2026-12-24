"""Render the PDF exported by Microsoft Word for page-by-page QA."""
from pathlib import Path
import pymupdf as pdf
ev=Path(__file__).resolve().parents[4]/'docs/maison-an-v8.3/evidence'
for path in ev.glob('Maison_An_*.pdf'):
 doc=pdf.open(path)
 tag=path.stem.split('_')[-2]
 for i,page in enumerate(doc):
  lines=page.get_text().splitlines()
  print(tag,i+1,len(lines),lines[:4],lines[-4:])
  page.get_pixmap(matrix=pdf.Matrix(1.15,1.15)).save(ev/f'word-{tag}-{i+1}.png')
