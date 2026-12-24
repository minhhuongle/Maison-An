import { Language, languages } from '../domain/entities/language';

const messages = {
  vipTask: ["Tạo phiếu dọn phòng ưu tiên","Create priority housekeeping tasks","Créer des tâches de nettoyage prioritaires","優先清掃タスクを作成","우선 청소 작업 만들기","创建优先清洁任务"],
  vipImpact: ["Bộ phận buồng phòng nhận phiếu dọn mức ưu tiên cao.","Housekeeping receives high-priority cleaning tasks.","Le service des étages reçoit des tâches de nettoyage prioritaires.","客室清掃担当に優先度の高いタスクが割り当てられます。","객실 관리 부서에 우선순위가 높은 청소 작업이 전달됩니다.","客房清洁部门将收到高优先级清洁任务。"],
  stockTask: ["Đề xuất bổ sung vật tư","Request stock replenishment","Demander un réapprovisionnement","在庫補充を申請","재고 보충 요청","申请补充库存"],
  stockItem: ["Mặt hàng trong kho","Stock item","Article en stock","在庫品目","재고 품목","库存物品"],
  requestedQuantity: ["Số lượng đề xuất","Requested quantity","Quantité demandée","申請数量","요청 수량","申请数量"],
  rateTask: ["Điều chỉnh giá phòng","Adjust room rate","Ajuster le tarif de la chambre","客室料金を調整","객실 요금 조정","调整客房价格"],
  roomType: ["Hạng phòng","Room type","Type de chambre","客室タイプ","객실 유형","房型"],
  property: ["Cơ sở","Property","Établissement","施設","시설","门店"],
  scopeCount: ["Số cơ sở trong phạm vi đã chọn · {count}","Properties in scope · {count}","Établissements dans le périmètre · {count}","対象施設数：{count}","조회 범위 내 시설 수 · {count}","所选范围内门店数：{count}"],
  emptyScope: ["Chưa có cơ sở trong phạm vi đã chọn","No properties in scope","Aucun établissement dans ce périmètre","対象範囲に施設がありません","조회 범위에 시설이 없습니다","所选范围内没有门店"],
  stockPrompt: ["Tạo nháp đề xuất nhập hàng","Draft a replenishment request","Préparer une demande de réapprovisionnement","在庫補充申請の下書きを作成","재고 보충 요청 초안 만들기","起草补货申请"],
  vipPrompt: ["Khách VIP nào sắp nhận phòng?","Which VIP guests are arriving soon?","Quels clients VIP arrivent prochainement ?","まもなく到着するVIPのお客様は？","곧 체크인할 VIP 고객은 누구인가요?","哪些 VIP 宾客即将入住？"],
  forecastPrompt: ["Dự báo tỷ lệ lấp đầy 14 ngày tới","Show the 14-day occupancy forecast","Afficher les prévisions d’occupation à 14 jours","今後14日間の客室稼働率予測を表示","향후 14일 객실 점유율 예측 보기","查看未来 14 天的入住率预测"],
  payrollPrompt: ["Lương tạm tính tháng này của tôi là bao nhiêu?","What is my estimated pay this month?","Quel est mon salaire estimé ce mois-ci ?","今月の給与見込みはいくらですか？","이번 달 제 예상 급여는 얼마인가요?","我本月的预估工资是多少？"],
  payrollReady: ["Đây là số tiền thực nhận của bạn trong bảng lương tháng này.","Here is your take-home pay for this month.","Voici votre salaire net pour ce mois-ci.","今月の手取り額はこちらです。","이번 달 실수령액입니다.","这是您本月的实发工资。"],
  payrollMissing: ["Chưa có bảng lương tháng này của bạn. Số tiền sẽ hiện sau khi quản lý tạo bảng lương nháp.","Your estimate will appear after your manager creates this month’s draft.","Votre estimation sera disponible après la préparation du bulletin provisoire par votre responsable.","管理者が今月の給与明細の下書きを作成すると、見込み額が表示されます。","관리자가 이번 달 급여 초안을 만들면 예상액이 표시됩니다.","主管创建本月工资草稿后，您就可以查看预估金额。"],
  payrollApproved: ["Bảng lương đã được duyệt","Approved payroll","Paie approuvée","承認済みの給与明細","승인된 급여","工资已审批"],
  payrollPending: ["Tạm tính, đang chờ duyệt","Estimate pending approval","Estimation en attente d’approbation","見込み額・承認待ち","예상액 · 승인 대기","预估金额，待审批"],
  vipDraft: ["Lumi đã soạn đề xuất dọn phòng VIP. Bạn có thể xem từng đề xuất bên dưới.","Lumi prepared the VIP housekeeping proposals below.","Lumi a préparé les propositions de nettoyage pour les chambres VIP ci-dessous.","LumiがVIP客室の清掃提案を作成しました。以下からご確認ください。","Lumi가 아래에 VIP 객실 청소 제안을 준비했습니다.","Lumi 已准备好下方的 VIP 客房清洁提案。"],
  vipNoTasks: ["Hiện chưa có phòng VIP trống cần dọn trước khi khách đến.","No vacant VIP arrival rooms currently need cleaning.","Aucune chambre libre destinée à une arrivée VIP ne nécessite de nettoyage pour le moment.","現在、VIPのお客様の到着前に清掃が必要な空室はありません。","현재 VIP 고객 도착 전에 청소해야 할 빈 객실이 없습니다.","目前没有需要在 VIP 宾客抵达前清洁的空房。"],
  stockPrepared: ["Lumi đã chuẩn bị các đề xuất bổ sung vật tư để bạn xem xét.","Lumi prepared the stock replenishment proposals below.","Lumi a préparé les propositions de réapprovisionnement ci-dessous.","Lumiが在庫補充の提案を作成しました。以下からご確認ください。","Lumi가 아래에 재고 보충 제안을 준비했습니다.","Lumi 已准备好下方的补货提案。"],
  stockNoTasks: ["Hiện chưa có đề xuất bổ sung vật tư mới cần xử lý.","There are no new replenishment proposals to review.","Aucune nouvelle proposition de réapprovisionnement n’est à examiner.","確認が必要な新しい在庫補充提案はありません。","검토할 새 재고 보충 제안이 없습니다.","目前没有需要审核的新补货提案。"],
  revenue: ["Doanh thu","Revenue","Chiffre d’affaires","売上高","매출","营收"],
  period: ["{metric} theo cơ sở trong kỳ {month}, tính đến ngày có số liệu gần nhất.","{metric} by property for {month}, through the latest available date.","{metric} par établissement pour {month}, jusqu’à la dernière date disponible.","{month}の施設別{metric}です。直近の集計日までのデータを含みます。","{month} 시설별 {metric}입니다. 최신 집계일까지의 데이터입니다.","以下为 {month} 各门店的{metric}，统计截至最近有数据的日期。"],
  missing: ["Chưa có dữ liệu","No data yet","Aucune donnée disponible","データはまだありません","아직 데이터가 없습니다","暂无数据"],
  sampleDays: ["Số ngày có số liệu · {count}","Days with data · {count}","Nombre de jours renseignés · {count}","データのある日数：{count}","데이터 집계 일수 · {count}","有数据的天数：{count}"],
  risks: ["Số giao dịch hoặc biến động cần kế toán kiểm tra trong Trung tâm Điều phối · {count}","Transactions or trends to review in the Intelligence Center · {count}","Opérations ou tendances à vérifier dans le Centre de pilotage · {count}","運営支援センターで確認が必要な取引・傾向：{count}件","운영 지원 센터에서 검토할 거래 또는 추세 · {count}건","运营决策中心待核查的交易或异常变化：{count} 项"],
  noRisks: ["Chưa phát hiện bất thường trong dữ liệu hiện tại.","No unusual activity was found in the current data.","Aucune anomalie n’a été détectée dans les données actuelles.","現在のデータから異常は検出されませんでした。","현재 데이터에서 이상 징후를 찾지 못했습니다.","当前数据中未发现异常。"],
  peak: ["Dự kiến cao nhất {percent} vào {date}.","Expected peak of {percent} on {date}.","Pic d’occupation prévu de {percent} le {date}.","{date}に最高{percent}となる見込みです。","{date}에 최고 {percent}를 기록할 것으로 예상됩니다.","预计 {date} 将达到峰值 {percent}。"],
  forecastReady: ["Đây là các ngày dự kiến có tỷ lệ lấp đầy cao nhất trong 14 ngày tới.","Here are the expected occupancy peaks over the next 14 days.","Voici les pics d’occupation prévus pour les 14 prochains jours.","今後14日間で客室稼働率が最も高くなる見込みの日を表示しています。","향후 14일간 객실 점유율이 가장 높을 것으로 예상되는 날짜입니다.","以下是未来 14 天内预计入住率最高的日期。"],
  forecastMissing: ["Chưa đủ số liệu để dự báo tỷ lệ lấp đầy cho phạm vi này.","There is not enough data to forecast occupancy for this scope.","Les données sont insuffisantes pour prévoir l’occupation de ce périmètre.","この対象範囲の客室稼働率を予測するためのデータが不足しています。","현재 범위의 객실 점유율을 예측할 데이터가 부족합니다.","当前范围内的数据不足以预测入住率。"],
  room: ["Phòng {rooms}","Room {rooms}","Chambre {rooms}","客室 {rooms}","객실 {rooms}","客房 {rooms}"],
  roomUnassigned: ["Chưa gán phòng","Room not assigned","Chambre non attribuée","客室未割り当て","객실 미배정","尚未分配客房"],
  vipCount: ["Số lượt khách VIP dự kiến nhận phòng đến ba ngày tới · {count}","VIP arrivals expected through the next three days · {count}","Arrivées VIP attendues dans les trois prochains jours · {count}","今後3日間のVIP到着予定：{count}件","향후 3일 내 VIP 도착 예정 · {count}건","未来三天内预计入住的 VIP 宾客：{count} 位"],
  vipEmpty: ["Chưa có khách VIP dự kiến nhận phòng trong ba ngày tới.","No VIP arrivals are expected in the next three days.","Aucune arrivée VIP n’est prévue dans les trois prochains jours.","今後3日間にVIPのお客様の到着予定はありません。","향후 3일 내 도착 예정인 VIP 고객이 없습니다.","未来三天内没有预计入住的 VIP 宾客。"],
  stockData: ["Còn {quantity} {unit} · Ngưỡng tối thiểu {min}","{quantity} {unit} remaining · Minimum {min}","Stock restant : {quantity} {unit} · Seuil minimum : {min}","残量：{quantity} {unit}・最低在庫：{min}","남은 재고: {quantity} {unit} · 최소 재고: {min}","剩余 {quantity} {unit} · 最低库存 {min}"],
  stockCount: ["Số mặt hàng đã chạm hoặc dưới ngưỡng tối thiểu · {count}","Items at or below minimum stock · {count}","Articles au seuil minimum ou en dessous · {count}","最低在庫以下の品目：{count}件","최소 재고 이하인 품목 · {count}개","达到或低于最低库存的物品：{count} 项"],
  stockEmpty: ["Các mặt hàng đều trên ngưỡng tồn kho tối thiểu.","Stock levels are above their minimum thresholds.","Tous les articles sont au-dessus du seuil de stock minimum.","すべての品目の在庫が最低基準を上回っています。","모든 품목이 최소 재고 기준을 초과합니다.","所有物品均高于最低库存。"],
  greeting: ["Chào bạn! Lumi có thể giúp gì hôm nay?","Hello! How can Lumi help you today?","Bonjour ! Comment puis-je vous aider aujourd’hui ?","こんにちは。今日はどのようなご用件ですか？","안녕하세요! Lumi가 무엇을 도와드릴까요?","您好！今天 Lumi 能为您做些什么？"],
  dashboardReady: ["Đây là tình hình vận hành trong phạm vi đã chọn.","Here is the operational snapshot for your selected scope.","Voici un aperçu des opérations dans le périmètre sélectionné.","選択した範囲の運営状況です。","선택한 범위의 운영 현황입니다.","以下是所选范围内的运营概况。"],
  occupancy: ["Tỷ lệ lấp đầy","Occupancy","Taux d’occupation","客室稼働率","객실 점유율","入住率"],
  alerts: ["Cảnh báo đang mở","Open alerts","Alertes en cours","対応中のアラート","미처리 알림","待处理警报"],
  help: ["Lumi có thể hỗ trợ dự báo lấp đầy, khách VIP, tồn kho và lương cá nhân theo quyền hiện tại của bạn.","Lumi can help with occupancy forecasts, VIP arrivals, stock levels and your own pay, based on your access.","Selon vos droits, Lumi peut vous renseigner sur les prévisions d’occupation, les arrivées VIP, les stocks et votre propre paie.","Lumiは権限の範囲内で、稼働率予測、VIPの到着、在庫、個人の給与についてお手伝いできます。","Lumi는 권한에 따라 점유율 예측, VIP 도착, 재고 및 본인의 급여를 안내할 수 있습니다.","Lumi 可在您的权限范围内提供入住率预测、VIP 到店、库存和个人工资信息。"],
  dashboard: ["Tổng quan điều hành","Executive dashboard","Tableau de bord de direction","経営ダッシュボード","경영 대시보드","经营总览"],
  reservations: ["Đặt phòng","Reservations","Réservations","予約","예약","预订"],
  frontDesk: ["Lễ tân","Front desk","Réception","フロント","프런트 데스크","前台"],
  inventory: ["Quản lý kho","Inventory","Stocks","在庫管理","재고 관리","库存管理"],
  workforce: ["Nhân sự & Tính lương","Workforce & payroll","Personnel et paie","人事と給与","인력 및 급여","人事与薪资"],
  automation: ["Trung tâm Tự động hóa","Automation Center","Centre d’automatisation","自動化センター","자동화 센터","自动化中心"],
  workspace: ["Không gian làm việc","Workspace","Espace de travail","ワークスペース","작업 공간","工作台"],
  stockQuestion: ["Vật tư nào sắp hết?","Which items are low in stock?","Quels articles sont bientôt en rupture de stock ?","在庫が少ない品目は何ですか？","재고가 부족한 품목은 무엇인가요?","哪些物品库存不足？"],
  vipQuestion: ["Tạo phiếu dọn phòng ưu tiên cho khách VIP","Create priority cleaning tasks for VIP rooms","Créer des tâches de nettoyage prioritaires pour les chambres VIP","VIP客室の優先清掃タスクを作成","VIP 객실 우선 청소 작업 만들기","创建 VIP 客房优先清洁任务"],
  revparPrompt: ["So sánh RevPAR giữa các cơ sở tháng này","Compare RevPAR across properties this month","Comparer le RevPAR des établissements ce mois-ci","今月の施設別RevPARを比較","이번 달 시설별 RevPAR 비교","比较本月各门店的 RevPAR"],
} satisfies Record<string, readonly [string, string, string, string, string, string]>;

export function lumiText(language: Language) {
  const index = languages.indexOf(language);
  return (key: keyof typeof messages, values: Record<string, string | number> = {}) =>
    messages[key][index].replace(/\{(\w+)\}/g, (_token, name: string) => String(values[name] ?? ''));
}

export function lumiIntent(question: string) {
  const query = question.normalize('NFKC').toLowerCase().replace(/\p{Script=Latin}+/gu,
    (word) => word.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd'));
  const draft = /\b(tao|lap|soan|de xuat|draft|create|prepare|request|creer|preparer|rediger|proposer)\b|作成|起票|초안|만들|생성|작성|起草|创建|建立|生成/.test(query);
  const cleaning = /don phong|buong phong|housekeeping|clean|nettoy|清掃|ハウスキーピング|청소|하우스키핑|清洁|清掃|打扫/.test(query);
  const stock = /ton kho|vat tu|sap het|\bkho\b|stock|inventory|reapprovision|approvision|在庫|補充|재고|보충|库存|物资|补货|補貨/.test(query);
  const vip = /vip|特別顧客|贵宾|貴賓/.test(query);
  const pricing = /chinh sach gia|\bgia\b|pricing|\brates?\b|tarif|prix|料金|価格|요금|房价|房價|定价/.test(query);
  return {
    query, vip, stock, pricing,
    payroll: /\bluong\b|payroll|salary|\bpay(check)?\b|salaire|fiche de paie|remuneration|給与|給料|手取り|급여|월급|실수령|薪资|工资|薪資|工資/.test(query),
    vipDraft: draft && vip && cleaning,
    stockDraft: draft && (stock || /nhap hang|nhap kho|restock|replenish|purchase/.test(query)),
    metrics: /\b(revpar|adr)\b|so sanh.*doanh thu|compar.+(revenue|chiffre d.affaires)|施設別.*売上|売上.*比較|매출.*비교|비교.*매출|比较.*营收|營收.*比較/.test(query),
    risks: /rui ro|bat thuong|hoan tien|huy ota|giam gia|risk|anomal|refund|risqu|rembours|異常|返金|リスク|위험|이상 거래|환불|风险|風險|退款|异常/.test(query),
    forecast: pricing || /du bao|lap day|cong suat|dinh bien|doanh thu|forecast|occupancy|prevision|occupation|稼働率|予測|점유율|예측|入住率|预测|預測/.test(query),
    arrivals: vip || /check.in|so thich|arrival|arrivee|チェックイン|到着|체크인|도착|入住|抵达/.test(query),
    dashboard: /canh bao|chi so|dashboard|\bkpi\b|tableau de bord|alert|ダッシュボード|指標|대시보드|지표|总览|總覽|指标/.test(query),
  };
}
