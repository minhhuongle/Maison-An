"""Generate measurements from on-disk V8.2 evidence. No calls to any service."""
from pathlib import Path
from statistics import median
import json
base=Path(__file__).resolve().parents[3]
doc=base.parent/'docs/maison-an-v8.2'
ev=doc/'evidence'
def data(file):return json.loads((ev/(file+'.json')).read_text('utf8'))
def pct(xs,p=.95):return sorted(xs)[min(len(xs)-1,int(len(xs)*p))] if xs else 0
def pretty(n):return ('%g'%n).replace('.',',')
def md(row):return '| '+' | '.join(map(str,row))+' |'
def write(name,x):(doc/name).write_text(x,encoding='utf8')
def measure():
 raw=[]
 for tag in ('before','optimized'):
  rows=data(tag+'-bench')
  assert len(rows)==6
  for row in rows:
   trace=tag+'-'+row['role']+str(row['run']-1)
   dt=data(trace)
   assert not dt['calls'] and not dt['errors']
   lens=[x[2] for x in dt['save']]
   row.update(tag=tag,trace=trace,chars=median(lens) if lens else 0,cold=dt['cold'],
     canvas=str(dt['width'])+'×'+str(dt['height']),elapsed=dt['elapsed'])
   raw.append(row)
 tables={}
 for role in ['management','guest']:
  tables[role]=[]
  for tag in ('before','optimized'):
   subset=[r for r in raw if r['tag']==tag and r['role']==role]
   tables[role].append({k:median(r[k] for r in subset) for k in subset[0] if isinstance(subset[0][k],(int,float))})
 a,b=tables['management']
 intro=f"""# Maison An V8.2 · Sa bàn Aurelia Grand Saigon

[▶ Xem cùng một Bellboy trước và sau · tốc độ thật và chậm 0,5×](evidence/bellboy-comparison.mp4)

**Giám đốc A02 tại sảnh** · Trung vị ba lượt 60 giây. Thời gian xử lý nhịp mô phỏng p95 **{pretty(a['ticks'])} → {pretty(b['ticks'])} ms**. Nhịp khung hình trung vị **{pretty(a['fps'])} → {pretty(b['fps'])} FPS**. Nhóm 1% chậm nhất **{pretty(a['low'])} → {pretty(b['low'])} FPS**.

![Sảnh sau khi thay gạch bo góc bằng đá nguyên mặt và thảm viền đồng](evidence/optimized-management-lobby.jpg)

[Ảnh cũ cùng góc](evidence/before-management-lobby.jpg) · [Thư viện so sánh](index.html) · [Số liệu](PERFORMANCE.md) · [14 ca nghiệm thu](ACCEPTANCE.md)
"""
 from collections import Counter
 import re
 counts=Counter(re.findall(r'X[0-9]+ · W[0-9]+ \| ([A-Z ]+) ',(doc/'ACCEPTANCE.md').read_text('utf8')))
 intro+=f"\n**Nghiệm thu V8.2** · {counts['PASS']} PASS, {counts['FAIL']} FAIL, {counts['BLOCKED']} BLOCKED trên 14 ca. Xem các tiêu chí còn thiếu trong bảng nghiệm thu.\n\n"
 write('README.md',intro+(doc/'IMPLEMENTATION.md').read_text('utf8'))
 lines=['# Đo hiệu năng V8.2','',
 'Microsoft Edge Chromium chạy headless trên Windows, ANGLE Intel UHD Graphics 0x4626 Direct3D 11. Playwright mở bản tĩnh đã build trên loopback. Không ghi hình trong cửa sổ lấy mẫu. Mỗi vai dùng hồ sơ trình duyệt riêng. Seed 4217, viewport 1366×768, DPR thiết bị 1, chất lượng Thấp, POV, điểm xuất phát ở cổng. A02 bắt đầu 08:55 ở 1×. Cả hai đi qua cửa, chờ ổn định, chụp ảnh và làm nóng thêm 5,5 giây. Sau đó đo ba cửa sổ liên tiếp, không khởi động lại giữa các lượt. Cột tải lạnh tính đến khi canvas có số lượt vẽ, gồm thao tác chọn đồ họa. Đồng hồ thực của máy và tải nền không được cố định.','',
 '## Sảnh sau khi qua cửa','',
 'Mỗi ô ghi trước → sau, dùng trung vị ba lượt trừ các hàng tổng. FPS tính theo 1000 chia trung vị khoảng cách requestAnimationFrame. 1% thấp dùng 1000 chia trung bình 1% khoảng thời gian dài nhất. Đây là nhịp trình duyệt, không chứng minh màn hình đã trình bày từng khung hình.','',
 '| Chỉ tiêu | A02 | Khách |','|---|---:|---:|']
 for title,key in [('Tải lạnh (giây)','cold'),('FPS trung vị','fps'),('1% thấp (FPS)','low'),('Khung p95 (ms)','p95'),('Khung p99 (ms)','p99'),('Tổng khung >50 ms','over50'),('Tổng tác vụ dài','long'),('Lượt vẽ','draw'),('Tam giác','tri'),('Thời gian nhịp 2 giây p95 (ms)','ticks'),('Mã hóa p95 (ms)','encode'),('Ghi storage p95 (ms)','save'),('Độ dài mỗi lần ghi (ký tự)','chars'),('JS heap cuối lượt (MiB)','heap')]:
  line=[title]
  for role in tables:
   def val(r):
    if key=='heap':return round(r[key]/1048576,2)
    if key in ('over50','long'):return sum(x[key] for x in raw if x['role']==role and x['tag']==r['tag'])
    return r[key]
   line.append(' → '.join(pretty(val({**r,'tag':tag})) for r,tag in zip(tables[role],('before','optimized'))))
  lines.append(md(line))
 lines.extend(['','## Từng lượt và dữ liệu thô','',
 'Độ trễ tính bằng ms. Các cột nhịp mô phỏng, mã hóa và ghi dùng p95. Giá trị 0 cũng có thể do không có hoạt động được bắt trong mẫu. JS heap là ước lượng ở cuối cửa sổ, tính theo MiB. Kích thước là bộ đệm WebGL, khác kích thước CSS.','',
 '| Phiên | Lượt | Thời gian (s) | Buffer | FPS | 1% | p95 | p99 | >50 | Dài | Vẽ | Tam giác | Heap | Ghi | Ký tự/lần | Nhịp | Mã hóa | Ghi đĩa¹ |','|---|'+'---:|'*17])
 for r in raw:
  name=('Cũ' if r['tag']=='before' else 'Mới')+(' A02' if r['role']=='management' else ' khách')
  lines.append(md([f"[{name}](evidence/{r['trace']}.json)",r['run'],round(r['elapsed']/1000,2),r['canvas']]+[r[k] for k in ['fps','low','p95','p99','over50','long','draw','tri']]+[round(r['heap']/1048576,1)]+[r[k] for k in ['saves','chars','ticks','encode','save']]))
 lines.extend(['','¹ Đo thời gian gọi Storage.setItem trên luồng chính, không đo lúc phần cứng hoàn thành ghi. Mã hóa chỉ tính JSON.stringify trên 10.000 ký tự. Bộ đếm nhịp bắt handler có chu kỳ 2.000 ms. Bản ghi frames chứa thời gian giữa hai khung hình, số lượt vẽ và số tam giác. Thống kê vẽ được lấy mẫu từ dataset của canvas.','',
 '[Bản gốc](evidence/before-bench.json) · [Bản trung gian](evidence/after-bench.json) · [Trước khi gộp hình học](evidence/release-bench.json) · [Bản bàn giao](evidence/optimized-bench.json). Bản trung gian chỉ để truy vết, không thay số đo của bản bàn giao.','',
 '## Phiên dài với bộ nhớ giả lập',''])
 check=data('check')
 lines.append(f"{len(check['cost'])} mẫu. Tổng {check['writes']} lần ghi và {check['bytes']:,} byte UTF-8 theo phép đo Node. Trình tự đi qua nửa đêm, tải lại ở chín mốc, so sánh lịch sử và sổ ca. Có mô phỏng lỗi quota và phiên lỗi thời. [Dữ liệu](evidence/check.json).")
 lines.extend(['','| Bước | p95 (ms) |','|---|---:|'])
 for k,name in [('advance','Đồng hồ'),('shift','Xử lý ca'),('encode','Mã hóa'),('write','Ghi trong bộ nhớ'),('notify','Thông báo subscriber')]:
  lines.append(md([name,round(pct([c[k] for c in check['cost']]),4)]))
 lines.extend(['','Chi phí thông báo trong Node không đo render React. Không cộng các p95 để suy ra p95 tổng.',''])
 if (ev/'batched-release-costs.json').exists():
  lines+=['## Phiên đo phụ trong 15 giây','',
  'Lấy mẫu độc lập bằng React DevTools hook, CDP và WebGL timer query nếu driver cho phép. Có thêm chi phí đo. Số commit không đo thời lượng render React. Các nhóm Chibi có cờ visible không phản ánh số NPC thực sự lọt vào khung nhìn và không gồm hình instanced.','',
  '| Bản | Callback rAF p95 (ms) | Mẫu GPU | GPU p95 (ms) | React commit | Script (s) | Layout (s) | Nhóm Chibi |','|---|---:|---:|---:|---:|---:|---:|---:|']
  for tag in ['before','optimized']:
   row=data('batched-'+('release' if tag=='optimized' else tag)+'-costs')
   lines.append(md([f"[{tag}](evidence/batched-{('release' if tag=='optimized' else tag)}-costs.json)",round(pct(row['cpu']),3),len(row['gpu']),round(pct(row['gpu']),3) if row['gpu'] else 'n/a',sum(row['commits'].values()),round(row['metrics']['ScriptDuration'],3),round(row['metrics']['LayoutDuration'],3),row['visibleChibi']]))
  lines.append('')
 lines+=['## Giới hạn','',
  'Chưa có ba lượt 60 giây cho từng cảnh phòng họp đông, thang máy, cuộc gọi 3× hoặc trên thiết bị di động thật. Chưa tách được toàn bộ chi phí GPU, React và số người thực sự nhìn thấy. Các bài chặn đường gọi dịch vụ bên ngoài. Không có phép so sánh với Qwen đang chạy.','']
 write('PERFORMANCE.md','\n'.join(lines).replace('Ghi đĩa¹','setItem¹'))
if __name__=='__main__':measure()
