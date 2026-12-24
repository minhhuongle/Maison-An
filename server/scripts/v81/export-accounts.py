"""Local fixture export only. Validate the two approved workbooks using the V6 API tests."""
from pathlib import Path
from datetime import datetime
import json, os, secrets, socket, sqlite3, subprocess, sys, time
from contextlib import closing
from openpyxl import Workbook, load_workbook
from openpyxl.styles import Font, PatternFill, Alignment
ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT / 'server/scripts/v6'))
import verify
from workbooks import rows, db

os.chdir(ROOT)
vault = ROOT / '.audit-demo'
src = vault / 'v6/demo.db'
private = vault / 'private-exports'
run = datetime.now().strftime('%Y%m%d-%H%M%S') + '-' + secrets.token_hex(4)
target = private / run
port = 18631
verify.url = f'http://127.0.0.1:{port}/api/'

def require(ok):
    if not ok:
        raise RuntimeError('Không đạt điều kiện xác minh tệp hoặc môi trường demo.')

def start_api(folder):
    with socket.socket() as probe:
        probe.bind(('127.0.0.1', port))
    proc = subprocess.Popen(['node','--import','tsx','scripts/v81/export-api.mjs',folder.name],
                            cwd='server',stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    try:
        for _ in range(150):
            require(proc.poll() is None)
            try:
                if verify.new().get(verify.url+'v1/health',timeout=2).ok:
                    return proc
            except verify.requests.RequestException:
                pass
            time.sleep(.4)
        raise TimeoutError()
    except BaseException:
        proc.terminate()
        proc.wait(15)
        raise

def test(people, folder):
    result={r['ref']:[] for r in people}
    for _ in range(2):
        api=start_api(folder)
        try:
            for row in people:
                try:
                    expected,actual,scope=verify.verify(row)
                    answer=('PASS',actual,scope)
                except AssertionError as exc:
                    args=exc.args[0] if exc.args else ()
                    code=args[1] if isinstance(args,tuple) and len(args)>1 else None
                    answer=({401:'Thông tin không khớp',403:'Bị chặn',404:'Không có hồ sơ',429:'Giới hạn lượt đăng nhập'}.get(code,'Sai quyền hoặc hồ sơ'),'','')
                except Exception:
                    answer=('Chưa xác minh','','')
                result[row['ref']].append(answer)
        finally:
            api.terminate()
            api.wait(15)
    return result

def workbook(guest,people,verified):
    book=Workbook()
    ws=book.active
    ws.title='Aurelia' if guest else 'Maison An'
    table=[['Họ tên','Email','Mật khẩu test','Mã KH' if guest else 'Chức danh',
            'Hạng thành viên' if guest else 'Phạm vi quyền','Cổng đăng nhập','Đăng nhập','Sau khởi động lại','Ghi chú','Dòng nguồn']]
    for r in people:
        if guest != r['ref'].startswith('K'):
            continue
        first,last=verified[r['ref']]
        role=last[1] or first[1]
        fields=[r['code'],r['tier']] if guest else [role.split(' ')[0],(' '.join(role.split(' ')[1:])+' · '+(last[2] or first[2]).split(' · ')[0]).strip()]
        table.append([r['name'],r['email'],str(r['password']),*fields,
                      'http://localhost:15602/'+('aurelia-saigon' if guest else 'login'),first[0],last[0],
                      'Demo SQLite riêng' if first[0]==last[0]=='PASS' else 'Kiểm tra lại hồ sơ demo',r['ref']])
    require(len(table)==(16 if guest else 12))
    for i,line in enumerate(table,1):
        for j,v in enumerate(line,1):
            cell=ws.cell(i,j)
            cell.value=str(v)
            cell.data_type='s'
            cell.number_format='@'
            cell.font=Font(name='Calibri',bold=i==1,color='FFFFFF' if i==1 else '0F172A')
            cell.fill=PatternFill('solid',fgColor='0F172A' if i==1 else 'FAF6F0' if i%2 else 'FFFFFF')
            cell.alignment=Alignment(vertical='center')
        ws.row_dimensions[i].height=24
    for j,w in enumerate((27,42,21,32,31,47,26,26,32,14),1):
        ws.column_dimensions[ws.cell(1,j).column_letter].width=w
    ws.freeze_panes='B2'
    ws.auto_filter.ref=ws.dimensions
    path=target/('Aurelia_Tai_Khoan_Khach_Hang_Test.xlsx' if guest else 'Maison_An_Tai_Khoan_Nhan_Vien_Test.xlsx')
    require(not path.exists())
    book.save(path)
    check=load_workbook(path)
    sheet=check.active
    require(sheet.auto_filter.ref==sheet.dimensions and [list(row) for row in sheet.values]==table)
    require(all(cell.data_type=='s' for row in sheet for cell in row))
    check.close()
    print(path.name,len(table)-1,'double PASS',sum(line[6:8]==['PASS','PASS'] for line in table[1:]))

def main():
    require(__debug__ and os.environ.get('NODE_ENV')!='production')
    require(all(p.resolve()==p for p in (vault,src,private)) and src.is_file() and src.stat().st_nlink==1)
    require(subprocess.run(['git','check-ignore','-q',str(target/'test.xlsx')]).returncode==0)
    people=list(rows())
    require(len(people)==len({r['email'] for r in people})==26)
    require([r.get('code') for r in people[:15]]==[f'KH-{i:03}' for i in range(1,16)])
    require([r['ref'] for r in people[15:]]==[f'A{i}' for i in range(2,7)]+[f'R{i}' for i in range(5,11)])
    folder=vault/('export-qa-'+run)
    folder.mkdir(mode=0o700)
    with closing(db(src)) as original:
        require(original.execute("select count(*) from WorkspaceState where namespace in ('local-demo-sample-passwords-v1','system-audit-demo-v1')").fetchone()[0]==2)
        with closing(sqlite3.connect(folder/'demo.db')) as copy:
            original.backup(copy)
    verified=test(people,folder)
    target.mkdir(parents=True,mode=0o700)
    for guest in (False,True):
        workbook(guest,people,verified)
    dest=ROOT.parent/'docs/maison-an-v8.1/evidence'
    dest.mkdir(exist_ok=True,parents=True)
    (dest/'accounts.json').write_text(json.dumps(verified,ensure_ascii=False,indent=2),encoding='utf8')
    print('Local run',run)

if __name__=='__main__':
    main()
