const source = `
Visa / Mastercard|Thẻ Visa / Mastercard|Carte Visa / Mastercard|Visa / Mastercard カード|Visa / Mastercard 카드|Visa / Mastercard 银行卡
Transfer reference|Nội dung chuyển khoản|Référence du virement|振込メモ|이체 메모|转账备注
Refresh balance|Cập nhật số dư|Actualiser le solde|残高を更新|잔액 새로 고침|刷新余额
Real QR. No transfer needed for the demo.|QR thật · Không cần chuyển tiền khi dùng thử.|QR réel. Aucun virement nécessaire pour la démo.|実際のQRです。デモでは送金不要です。|실제 QR입니다. 체험 시 송금할 필요가 없습니다.|真实收款码，演示无需转账。
Pay at the hotel upon arrival.|Quý khách thanh toán tại quầy khi đến khách sạn.|Réglez à la réception à votre arrivée.|ご到着時にフロントでお支払いください。|도착 시 프런트에서 결제하세요.|抵达酒店后请在前台付款。
Continue to payment|Tiếp tục thanh toán|Procéder au paiement|お支払いに進む|결제 진행|继续付款
Check the recipient before transferring. Payment requires reconciliation.|Kiểm tra người nhận trước khi chuyển. Khách sạn sẽ xác nhận sau khi đối soát.|Vérifiez le bénéficiaire. L’hôtel confirmera après vérification.|振込先をご確認ください。入金確認後に反映されます。|수취인을 확인하세요. 호텔에서 입금 확인 후 반영합니다.|请核对收款人。酒店将在核账后确认。
Demo payment · no funds are collected.|Thanh toán thử nghiệm, không thu tiền.|Paiement test sans débit.|テスト決済です。請求はありません。|테스트 결제로 청구되지 않습니다.|测试付款，不会扣款。
Confirm demo payment|Xác nhận thanh toán thử|Confirmer le paiement test|テスト決済を確定|테스트 결제 확인|确认测试付款
Test payment|Thanh toán thử|Paiement test|テスト決済|테스트 결제|测试付款
Cash|Tiền mặt|Espèces|現金|현금|现金
Card|Thẻ|Carte|カード|카드|银行卡
Bank transfer|Chuyển khoản|Virement|銀行振込|계좌 이체|银行转账
Payment history|Lịch sử thanh toán|Historique des paiements|お支払い履歴|결제 내역|付款记录
Concierge request|Yêu cầu Concierge|Demande à la conciergerie|コンシェルジュへの依頼|컨시어지 요청|礼宾服务请求
Assigned|Đã phân công|Attribuée|担当者決定|담당자 배정|已分派
In progress|Đang xử lý|En cours|対応中|처리 중|处理中
Service completed|Dịch vụ đã hoàn tất|Service terminé|対応完了|서비스 완료|服务已完成
Service confirmed|Đã xác nhận dịch vụ|Service confirmé|確認済み|서비스 확인 완료|已确认服务
Confirm service completed|Xác nhận đã được phục vụ|Confirmer la réalisation|対応完了を確認|서비스 완료 확인|确认服务已完成
Rooms & Suites|Phòng & Suite|Chambres et suites|客室・スイート|객실 및 스위트|客房与套房
Afternoon Tea Lounge|Trà chiều Lounge|Salon de thé|アフタヌーンティー|애프터눈 티 라운지|下午茶廊
Pool & Cabana|Hồ bơi & Cabana|Piscine et cabanas|プール・カバナ|수영장 및 카바나|泳池与凉亭
Bookings & Bills|Hóa đơn & Đặt chỗ|Réservations et factures|予約・お支払い|예약 및 청구서|预订与账单
Reviews|Đánh giá|Avis|レビュー|리뷰|宾客评价
Sign in|Đăng nhập|Connexion|ログイン|로그인|登录
Register|Đăng ký|Inscription|新規登録|회원가입|注册
Sign out|Đăng xuất|Se déconnecter|ログアウト|로그아웃|退出登录
Profile & Preferences|Hồ sơ & Sở thích|Profil et préférences|プロフィール・ご希望|프로필 및 선호 사항|个人资料与偏好
Bookings & Services History|Lịch sử Đặt phòng & Dịch vụ|Historique des réservations et services|予約・サービス履歴|예약 및 서비스 내역|预订与服务记录
My Electronic Invoices|Hóa đơn Điện tử của tôi|Mes factures électroniques|電子請求書|내 전자 청구서|我的电子发票
Language|Ngôn ngữ|Langue|言語|언어|语言
Navigation|Điều hướng|Navigation|メニュー|메뉴|导航
Hotel administration|Quản trị khách sạn|Administration de l’hôtel|ホテル管理|호텔 관리|酒店管理
DON KHOI · HO CHI MINH CITY|ĐỒNG KHỞI · SÀI GÒN|DONG KHOI · HÔ CHI MINH-VILLE|ドンコイ通り · ホーチミン|동코이 · 호찌민시|同起街 · 胡志明市
Saigon,|Sài Gòn,|Saïgon,|サイゴン、|사이공,|西贡，
at its most refined.|tinh tế theo cách riêng.|dans toute son élégance.|洗練をまとうひととき。|가장 우아한 순간.|尽显雅致。
A landmark stay on Dong Khoi, with skyline suites, afternoons over tea and quiet moments by the water.|Một kỳ nghỉ trên phố Đồng Khởi, với suite nhìn ra thành phố, những buổi trà chiều và phút thư thái bên hồ bơi.|Un séjour sur Dong Khoi, entre suites panoramiques, thé de l’après-midi et instants paisibles au bord de l’eau.|ドンコイ通りで、街を望むスイート、アフタヌーンティー、プールサイドの静かな時間を。|동코이에서 도심 전망의 스위트, 애프터눈 티, 물가의 고요한 순간을 만나보세요.|下榻同起街，享受天际线套房、午后茶会与泳池畔的宁静时光。
Explore our rooms|Khám phá hạng phòng|Découvrir les chambres|客室を見る|객실 둘러보기|探索客房
Your Saigon stay|Kỳ nghỉ của bạn|Votre séjour|ご滞在|나의 투숙 일정|您的西贡之旅
Check-in|Nhận phòng|Arrivée|チェックイン|체크인|入住
Check-out|Trả phòng|Départ|チェックアウト|체크아웃|退房
Guests|Số khách|Voyageurs|人数|투숙객|宾客人数
Check availability|Kiểm tra phòng trống|Voir les disponibilités|空室を確認|객실 확인|查询空房
STAY IN SAIGON|LƯU TRÚ TẠI SÀI GÒN|SÉJOURNER À SAÏGON|サイゴンに泊まる|사이공에서의 숙박|下榻西贡
Rooms with a sense of place.|Không gian lưu trú đậm dấu ấn Sài Gòn.|Des chambres à l’âme saïgonnaise.|街の魅力を感じる客室。|사이공의 정취를 담은 객실.|融入城市风情的客房。
Quiet interiors, generous space and a new perspective on the city.|Nội thất thanh nhã, không gian rộng mở và góc nhìn riêng về thành phố.|Des intérieurs paisibles, des volumes généreux et un autre regard sur la ville.|落ち着いたインテリア、広々とした空間、新しい街の眺め。|차분한 인테리어와 넉넉한 공간, 도시를 바라보는 새로운 시선.|宁静的室内、舒展的空间与别样的城市视角。
A restful retreat with the city just beyond your window.|Chốn nghỉ ngơi yên tĩnh với thành phố ngay ngoài khung cửa.|Un havre paisible, la ville au-delà de votre fenêtre.|窓の向こうに街が広がる、静かな隠れ家。|창 너머 도시를 바라보는 고요한 휴식처.|窗外即是城市风景的静谧居所。
Separate living space and panoramic views over Saigon.|Phòng khách riêng và tầm nhìn toàn cảnh Sài Gòn.|Salon séparé et panorama sur Saïgon.|独立したリビングとサイゴンのパノラマ。|별도의 거실과 사이공 파노라마 전망.|独立起居室与西贡全景。
Generous private spaces for an exceptional stay above the city.|Không gian riêng rộng rãi cho kỳ nghỉ đặc biệt giữa lòng thành phố.|Des espaces privés généreux pour un séjour d’exception.|街の上で特別な滞在を叶える、広々としたプライベート空間。|도시 위에서 특별한 시간을 보내는 넉넉한 프라이빗 공간.|宽敞私密的空间，成就城市之上的非凡住宿。
From|Từ|À partir de|料金|최저|起
per night|mỗi đêm|par nuit|1泊|1박|每晚
per guest|khách|personne|名|인|人
Book this room|Đặt phòng này|Réserver cette chambre|この客室を予約|이 객실 예약|预订此房型
AFTERNOONS AT AURELIA|BUỔI CHIỀU TẠI AURELIA|LES APRÈS-MIDI CHEZ AURELIA|オーレリアの午後|아우렐리아의 오후|奥蕾莉亚的午后
Afternoon tea, beautifully paced.|Một buổi trà chiều thong thả.|L’art du thé de l’après-midi.|優雅なアフタヌーンティー。|여유롭게 즐기는 애프터눈 티.|从容雅致的下午茶。
Seasonal pastries and carefully selected teas, served in the Lounge each afternoon.|Bánh ngọt theo mùa và trà tuyển chọn, phục vụ mỗi chiều tại Lounge.|Pâtisseries de saison et thés choisis avec soin, servis au salon chaque après-midi.|旬のペストリーと厳選したお茶を、毎日ラウンジで。|매일 오후 라운지에서 즐기는 제철 페이스트리와 엄선한 차.|每天下午在茶廊品尝时令甜点与精选茶饮。
Reserve afternoon tea|Đặt bàn Trà chiều|Réserver un thé|アフタヌーンティーを予約|애프터눈 티 예약|预订下午茶
Classic Set|Set Cổ điển|Formule Classique|クラシックセット|클래식 세트|经典套餐
Royal Set|Set Hoàng gia|Formule Royale|ロイヤルセット|로열 세트|皇家套餐
Herbal Set|Set Thảo mộc|Formule aux herbes|ハーブセット|허브 세트|草本套餐
BY THE WATER|BÊN HỒ BƠI|AU BORD DE L’EAU|水辺のひととき|물가에서|水畔时光
A quieter side of the city.|Một khoảng lặng giữa lòng thành phố.|Une parenthèse au cœur de la ville.|街中の静かなひととき。|도심 속 조용한 여유.|城市中的静谧一隅。
Settle into a private cabana or spend the day by the infinity pool.|Thư giãn trong Cabana riêng hoặc dành trọn một ngày bên hồ bơi vô cực.|Installez-vous dans une cabana privée ou profitez de la piscine à débordement.|プライベートカバナやインフィニティプールでゆったりと。|프라이빗 카바나 또는 인피니티 풀에서 여유를 즐겨 보세요.|在私人凉亭放松，或在无边泳池畔度过惬意一天。
Private Cabana|Cabana riêng|Cabana privée|プライベートカバナ|프라이빗 카바나|私人凉亭
Pool Day Pass|Vé hồ bơi ngày|Pass piscine journée|プール1日券|수영장 일일권|泳池日票
Reserve the pool|Đặt chỗ Hồ bơi|Réserver la piscine|プールを予約|수영장 예약|预订泳池
Your reservations, together.|Mọi đặt chỗ của bạn tại một nơi.|Vos réservations au même endroit.|ご予約をひとまとめに。|모든 예약을 한 곳에서.|一处管理您的预订。
Review your bookings, check your folio and access electronic invoices.|Xem lịch đặt, kiểm tra chi phí và mở hóa đơn điện tử của bạn.|Consultez vos réservations, votre folio et vos factures électroniques.|ご予約、利用明細、電子請求書をご確認いただけます。|예약, 이용 내역, 전자 청구서를 확인하세요.|查看预订、账单明细和电子发票。
Find a booking|Tra cứu đặt chỗ|Retrouver une réservation|予約を探す|예약 조회|查询预订
Tell us about your stay.|Chia sẻ trải nghiệm của bạn.|Parlez-nous de votre séjour.|ご滞在の感想をお聞かせください。|이용 경험을 들려주세요.|分享您的住宿体验。
We would love to hear about your visit, from check-in to your last afternoon by the pool.|Hãy chia sẻ với chúng tôi về kỳ nghỉ, từ lúc nhận phòng đến buổi chiều cuối bên hồ bơi.|Racontez-nous votre séjour, de l’arrivée au dernier après-midi au bord de la piscine.|チェックインからプールサイドでの最後の午後まで、ご感想をお聞かせください。|체크인부터 마지막 수영장 오후까지, 경험을 들려주세요.|从入住到泳池边的最后一个午后，欢迎与我们分享您的体验。
Share feedback|Gửi đánh giá|Donner un avis|感想を送る|후기 보내기|提交评价
Review on Google Maps|Đánh giá trên Google Maps|Donner un avis sur Google Maps|Google マップでレビューする|Google 지도에서 리뷰 남기기|在 Google 地图上评价
Full name|Họ và tên|Nom complet|氏名|성명|姓名
Email address|Địa chỉ email|Adresse e-mail|メールアドレス|이메일 주소|电子邮箱
Phone number|Số điện thoại|Téléphone|電話番号|전화번호|手机号码
Password|Mật khẩu|Mot de passe|パスワード|비밀번호|密码
Room preferences|Sở thích lưu trú|Préférences de chambre|客室のご希望|객실 선호 사항|客房偏好
Dietary preferences|Sở thích ẩm thực|Préférences alimentaires|お食事のご希望|식사 선호 사항|餐饮偏好
Email or phone number|Email hoặc số điện thoại|E-mail ou téléphone|メールまたは電話番号|이메일 또는 전화번호|电子邮箱或手机号
Booking reference|Mã đặt phòng|Référence de réservation|予約番号|예약 번호|预订编号
Send verification code|Gửi mã xác minh|Envoyer le code|確認コードを送信|인증 코드 보내기|发送验证码
Enter the code sent to your contact details.|Nhập mã đã gửi đến thông tin liên hệ của bạn.|Saisissez le code envoyé à votre contact.|連絡先に送信されたコードを入力してください。|연락처로 전송된 인증 코드를 입력하세요.|请输入已发送至联系方式的验证码。
Email code|Mã email|Code e-mail|メールのコード|이메일 코드|邮箱验证码
Phone code|Mã điện thoại|Code SMS|SMSコード|문자 코드|短信验证码
Confirm code|Xác nhận mã|Confirmer le code|コードを確認|코드 확인|确认验证码
Invalid or expired code.|Mã không hợp lệ hoặc đã hết hạn.|Code invalide ou expiré.|コードが無効か期限切れです。|코드가 유효하지 않거나 만료되었습니다.|验证码无效或已过期。
Incorrect email or password.|Email hoặc mật khẩu chưa đúng.|E-mail ou mot de passe incorrect.|メールまたはパスワードが正しくありません。|이메일 또는 비밀번호가 올바르지 않습니다.|邮箱或密码有误。
Save preferences|Lưu sở thích|Enregistrer les préférences|ご希望を保存|선호 사항 저장|保存偏好
Preferences saved.|Đã lưu sở thích của bạn.|Préférences enregistrées.|ご希望を保存しました。|선호 사항을 저장했습니다.|偏好已保存。
We could not complete your request. Please try again.|Chúng tôi chưa thể hoàn tất yêu cầu. Vui lòng thử lại.|Impossible de traiter votre demande. Réessayez.|ご依頼を完了できませんでした。もう一度お試しください。|요청을 완료할 수 없습니다. 다시 시도해 주세요.|暂时无法完成您的请求，请重试。
Select a room|Chọn hạng phòng|Choisir une chambre|客室を選択|객실 선택|选择房型
Room type|Hạng phòng|Type de chambre|客室タイプ|객실 유형|房型
Special requests|Yêu cầu đặc biệt|Demandes particulières|特別なご要望|특별 요청|特殊要求
Confirm room booking|Xác nhận Đặt phòng|Confirmer la réservation|客室予約を確定|객실 예약 확정|确认客房预订
Room booking confirmed.|Đã xác nhận đặt phòng.|Réservation confirmée.|客室予約が確定しました。|객실 예약이 확정되었습니다.|客房预订已确认。
Price for your stay|Giá cho cả kỳ lưu trú|Prix du séjour|滞在料金|전체 숙박 요금|住宿总价
Booking unavailable|Hạng phòng đã hết chỗ|Chambre indisponible|空室なし|객실 마감|房间已订满
Sign in to complete your booking.|Đăng nhập để hoàn tất đặt chỗ.|Connectez-vous pour confirmer la réservation.|予約完了にはログインが必要です。|예약을 완료하려면 로그인하세요.|请登录以完成预订。
Service date|Ngày sử dụng|Date du service|ご利用日|이용 날짜|使用日期
Time|Khung giờ|Créneau|時間帯|시간대|时段
Package|Gói trải nghiệm|Formule|プラン|패키지|套餐
Area|Khu vực|Espace|エリア|구역|区域
Lounge|Sảnh Lounge|Salon|ラウンジ|라운지|茶廊
Garden|Khu vườn|Jardin|庭園|정원|花园
Rooftop|Sân thượng|Terrasse|屋上|루프탑|露台
Food allergies / dietary needs|Dị ứng / yêu cầu ăn uống|Allergies / régimes|アレルギー・食事制限|식품 알레르기 및 식이 요청|食物过敏或饮食需求
Pay directly|Thanh toán trực tiếp|Paiement direct|直接支払い|직접 결제|直接支付
Charge to my room|Ghi nợ vào hóa đơn phòng|Porter à ma chambre|お部屋付け|객실 요금에 합산|记入客房账单
Confirm experience booking|Xác nhận đặt trải nghiệm|Confirmer l’expérience|体験の予約を確定|체험 예약 확정|确认体验预订
Experience booking confirmed.|Đã xác nhận đặt trải nghiệm.|Expérience confirmée.|体験の予約が確定しました。|체험 예약이 확정되었습니다.|体验预订已确认。
Day-pass sales are paused for your selected date.|Vé ngày tạm ngừng bán vào ngày đã chọn.|La vente des pass est suspendue pour cette date.|選択日の一日券の販売は休止しています。|선택한 날짜의 일일권 판매가 중지되었습니다.|所选日期的日票暂停销售。
Select a time|Chọn giờ phục vụ|Choisir un créneau|時間帯を選択|시간대 선택|选择服务时间
Loading…|Đang tải…|Chargement…|読み込み中…|불러오는 중…|正在加载…
No bookings or services yet.|Bạn chưa có đặt chỗ hoặc dịch vụ.|Aucune réservation pour l’instant.|ご予約はまだありません。|아직 예약이 없습니다.|暂无预订或服务。
Your bookings|Đặt chỗ của bạn|Vos réservations|ご予約一覧|나의 예약|您的预订
Charge|Khoản phí|Frais|明細|청구 항목|费用
Total|Tổng tiền|Total|合計|합계|总额
Paid|Đã thanh toán|Payé|支払い済み|결제 완료|已支付
Balance due|Số dư cần thanh toán|Reste à payer|お支払い残高|결제 잔액|待支付余额
Pay online|Thanh toán trực tuyến|Payer en ligne|オンライン決済|온라인 결제|在线支付
International card|Thẻ quốc tế|Carte internationale|国際カード|해외 카드|国际银行卡
Online payments are currently unavailable.|Thanh toán trực tuyến hiện chưa khả dụng.|Le paiement en ligne est indisponible.|オンライン決済は現在ご利用いただけません。|현재 온라인 결제를 이용할 수 없습니다.|在线支付暂不可用。
Request an electronic invoice|Yêu cầu xuất hóa đơn điện tử|Demander une facture électronique|電子請求書を申請|전자 청구서 요청|申请电子发票
Print / save PDF|In / Lưu PDF|Imprimer / enregistrer en PDF|印刷・PDF保存|인쇄 / PDF 저장|打印／保存 PDF
Download invoice PDF|Tải hóa đơn PDF|Télécharger la facture PDF|請求書PDFをダウンロード|전자 청구서 PDF 다운로드|下载 PDF 发票
Invoice requested|Đang chờ phát hành|Facture demandée|発行申請済み|발행 요청 완료|待开具
Company name|Tên công ty|Nom de l’entreprise|会社名|회사명|公司名称
Tax ID|Mã số thuế|Numéro fiscal|税番号|납세자 번호|税号
Billing address|Địa chỉ xuất hóa đơn|Adresse de facturation|請求先住所|청구 주소|开票地址
Submit request|Gửi yêu cầu|Envoyer la demande|依頼を送信|요청 제출|提交申请
Official tax invoice|Hóa đơn điện tử chính thức|Facture fiscale officielle|正式税務請求書|공식 세금계산서|正式税务发票
Experience|Trải nghiệm|Expérience|体験|체험|体验项目
Rating|Điểm đánh giá|Note|評価|평점|评分
Your comments|Nhận xét của bạn|Vos commentaires|ご感想|의견|您的评价
Send feedback|Gửi nhận xét|Envoyer l’avis|感想を送信|의견 보내기|提交反馈
Thank you for sharing your experience with Aurelia.|Cảm ơn bạn đã chia sẻ trải nghiệm với Aurelia.|Merci d’avoir partagé votre expérience chez Aurelia.|オーレリアでのご感想をお寄せいただきありがとうございます。|아우렐리아에서의 경험을 공유해 주셔서 감사합니다.|感谢您分享在奥蕾莉亚的体验。
Our team will look into your feedback promptly.|Đội ngũ sẽ sớm xem xét phản hồi của bạn.|Notre équipe examinera rapidement votre retour.|担当スタッフが速やかに確認いたします。|담당 팀이 신속하게 확인하겠습니다.|我们的团队将尽快处理您的反馈。
Choose a completed booking to review.|Chọn một trải nghiệm đã hoàn thành để đánh giá.|Choisissez une expérience terminée.|完了した体験をお選びください。|완료한 체험을 선택하세요.|请选择已完成的体验。
Concierge|Concierge|Conciergerie|コンシェルジュ|컨시어지|礼宾服务
How may we assist you?|Aurelia có thể hỗ trợ gì cho bạn?|Comment pouvons-nous vous aider ?|どのようなお手伝いをご希望ですか。|무엇을 도와드릴까요?|请问有什么可以为您效劳？
Write a message|Nhắn cho Concierge|Écrire un message|メッセージを入力|메시지 작성|发送消息
Send|Gửi|Envoyer|送信|보내기|发送
Ask the hotel team|Nhờ đội ngũ khách sạn hỗ trợ|Contacter l’équipe de l’hôtel|ホテルスタッフに相談|호텔 직원에게 문의|联系酒店团队
The hotel team received your request.|Đội ngũ khách sạn đã nhận yêu cầu.|L’équipe de l’hôtel a reçu votre demande.|ホテルスタッフがご依頼を受け付けました。|호텔 팀이 요청을 받았습니다.|酒店团队已收到您的请求。
Return offer · 10%|Ưu đãi quay lại · 10%|Offre de retour · 10 %|再来店特典・10%|재방문 혜택 · 10%|回访礼遇 · 九折
Offer code|Mã ưu đãi|Code d’offre|特典コード|혜택 코드|优惠代码
Close|Đóng|Fermer|閉じる|닫기|关闭
Service charge 5%|Phí phục vụ 5%|Service 5 %|サービス料5%|봉사료 5%|5% 服务费
VAT included where shown|Đã gồm VAT khi có số liệu|TVA comprise si indiquée|表示時はVAT込み|표시된 경우 부가세 포함|如有显示则已含增值税
Main content|Nội dung chính|Contenu principal|本文|본문|主要内容
Confirmed|Đã xác nhận|Confirmée|予約確定|예약 확정|已确认
Checked in|Đang lưu trú|En séjour|滞在中|투숙 중|已入住
Checked out|Đã trả phòng|Séjour terminé|チェックアウト済み|체크아웃 완료|已退房
Cancelled|Đã hủy|Annulée|取消済み|취소됨|已取消
No-show|Khách không đến|Non-présentation|不泊|노쇼|未到店
Completed|Đã hoàn tất|Terminée|完了|완료|已完成
Arrived|Đã đến|Arrivée enregistrée|到着済み|도착|已到达
Payment method|Phương thức thanh toán|Mode de paiement|お支払い方法|결제 방법|付款方式
Verification code|Mã xác minh|Code de vérification|確認コード|인증 코드|验证码
Enter your full name.|Vui lòng nhập họ và tên.|Saisissez votre nom complet.|氏名を入力してください。|성명을 입력해 주세요.|请输入您的姓名。
Enter a valid email address.|Vui lòng nhập email hợp lệ.|Saisissez une adresse e-mail valide.|有効なメールアドレスを入力してください。|올바른 이메일 주소를 입력해 주세요.|请输入有效的电子邮箱地址。
Enter your phone number.|Vui lòng nhập số điện thoại.|Saisissez votre numéro de téléphone.|電話番号を入力してください。|전화번호를 입력해 주세요.|请输入您的电话号码。
Enter a valid phone number with 8–15 digits.|Vui lòng nhập số điện thoại hợp lệ gồm 8–15 chữ số.|Saisissez un numéro de téléphone valide de 8 à 15 chiffres.|8〜15桁の有効な電話番号を入力してください。|8~15자리의 올바른 전화번호를 입력해 주세요.|请输入 8 至 15 位数字的有效电话号码。
Online registration is currently unavailable. Please contact reception.|Đăng ký trực tuyến hiện chưa khả dụng. Vui lòng liên hệ Lễ tân.|L’inscription en ligne est actuellement indisponible. Veuillez contacter la réception.|オンライン登録は現在ご利用いただけません。フロントまでお問い合わせください。|현재 온라인 등록이 불가능합니다. 프런트 데스크에 문의해 주세요.|目前暂无法在线注册，请联系前台。
Loading registration options…|Đang kiểm tra phương thức xác minh…|Chargement des options de vérification…|確認方法を読み込み中…|인증 방법을 불러오는 중…|正在加载验证方式…
Verify your account|Xác thực tài khoản|Vérifier votre compte|アカウント認証|계정 인증|验证账户
Enter the verification code to complete your Aurelia Grand Saigon registration.|Vui lòng nhập mã xác thực để hoàn tất đăng ký tài khoản Aurelia Grand Saigon.|Saisissez le code de vérification pour terminer votre inscription à Aurelia Grand Saigon.|確認コードを入力して Aurelia Grand Saigon のアカウント登録を完了してください。|인증 코드를 입력하여 Aurelia Grand Saigon 계정 등록을 완료해 주세요.|请输入验证码以完成 Aurelia Grand Saigon 账户注册。
Your demo verification code is:|Mã OTP trải nghiệm của bạn là:|Votre code de vérification de démonstration :|デモ用確認コード：|데모 인증 코드:|您的演示验证码为：
Digit|Chữ số|Chiffre|桁|숫자|数字
Confirm registration|Xác nhận đăng ký|Confirmer l’inscription|登録を確定|등록 확인|确认注册
Resend code|Gửi lại mã|Renvoyer le code|コードを再送|코드 다시 보내기|重新发送验证码
Edit registration details|Quay lại chỉnh sửa thông tin|Modifier les informations d’inscription|登録情報を編集|등록 정보 수정|返回修改注册信息
The verification code is incorrect.|Mã xác thực chưa chính xác.|Le code de vérification est incorrect.|確認コードが正しくありません。|인증 코드가 올바르지 않습니다.|验证码不正确。
Show password|Hiện mật khẩu|Afficher le mot de passe|パスワードを表示|비밀번호 표시|显示密码
Hide password|Ẩn mật khẩu|Masquer le mot de passe|パスワードを隠す|비밀번호 숨기기|隐藏密码
Signing in…|Đang đăng nhập…|Connexion en cours…|ログイン中…|로그인 중…|正在登录…
Cannot connect to the server. Please try again.|Không thể kết nối máy chủ. Vui lòng thử lại.|Impossible de joindre le serveur. Veuillez réessayer.|サーバーに接続できません。もう一度お試しください。|서버에 연결할 수 없습니다. 다시 시도해 주세요.|无法连接服务器，请重试。
The sign-in service is temporarily unavailable. Please try again.|Dịch vụ đăng nhập tạm thời gián đoạn. Vui lòng thử lại.|Le service de connexion est temporairement indisponible. Veuillez réessayer.|ログインサービスは一時的に利用できません。もう一度お試しください。|로그인 서비스를 일시적으로 이용할 수 없습니다. 다시 시도해 주세요.|登录服务暂不可用，请重试。
`;
const index = { vi: 0, fr: 1, ja: 2, ko: 3, zh: 4 };
const dictionary = new Map(source.trim().split('\n').map((line) => {
  const [key, ...messages] = line.split('|');
  return [key, messages];
}));
export const languages = { vi: 'VI', en: 'EN', fr: 'FR', ja: 'JA', ko: 'KO', zh: 'ZH' };
export const locales = { vi: 'vi-VN', en: 'en-GB', fr: 'fr-FR', ja: 'ja-JP', ko: 'ko-KR', zh: 'zh-CN' };
export const translate = (key, language) => dictionary.get(key)?.[index[language]] || key;

