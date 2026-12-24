"""Read downloaded documents in isolated Word instances and save QA edits to disposable copies."""
import shutil, tempfile
def open_copy(path):
 app=com.DispatchEx('Word.Application')
 app.Visible=False
 app.DisplayAlerts=0
 return app,app.Documents.Open(str(path),ReadOnly=False,AddToRecentFiles=False)
from pathlib import Path
import win32com.client as com
ev=Path(__file__).resolve().parents[4]/'docs/maison-an-v8.3/evidence'
notes=[]
for code in ['1700','2359']:
 source=ev/('Maison_An_Aurelia_Grand_Saigon_2026-12-21_'+code+'_v01.docx')
 with tempfile.TemporaryDirectory() as tmp:
  path=Path(tmp)/source.name
  shutil.copyfile(source,path)
  app,doc=open_copy(path)
  try:
   doc.Repaginate()
   product=('WPS Office' if 'kingsoft' in app.Path.lower() else app.Name)+' '+app.Version
   print(code,product,app.Path,'readOnly',doc.ReadOnly,'pages',doc.ComputeStatistics(2),flush=True)
   doc.ExportAsFixedFormat(str(source.with_suffix('.pdf')),17)
   pages=doc.ComputeStatistics(2);tables=doc.Tables.Count
   doc.Content.InsertAfter('QA editable copy')
   doc.Save()
   doc.Close(0)
   try:app.Quit(0)
   except Exception:pass
   app,copy=open_copy(path)
   assert 'QA editable copy' in copy.Content.Text
   copy.Close(0)
   notes.append(f'{source.name} · {product} · {pages} pages · {tables} tables · edit, save and reopen PASS')
   print(notes[-1],flush=True)
  finally:
   try:app.Quit(0)
   except Exception:pass
(ev/'word.txt').write_text('\n'.join(notes),encoding='utf8')
