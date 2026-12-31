# Maison An — Intelligent Hospitality Management System

Nền tảng quản trị Tập đoàn Khách sạn và Khu nghỉ dưỡng đa cấp theo kiến trúc Clean Layered Architecture.

## Cấu trúc Monorepo
- `client/` — React + TypeScript + Vite + Tailwind CSS + Lucide Icons + Recharts
- `server/` — Node.js + Express + TypeScript + Prisma (SQLite)
  - `server/prisma/schema.prisma` — Lược đồ cơ sở dữ liệu SQLite (`HotelGroups` 1-N `Brands` 1-N `Properties` 1-N `Buildings` 1-N `Floors` 1-N `Rooms`)
  - `server/src/presentation/` — Express routes, RBAC & Data Scope middleware
  - `server/src/application/` — Application services & orchestration
  - `server/src/domain/` — Business entities, RBAC & Data Scope policy, KPI/RevPAR/ADR calculator
  - `server/src/intelligence/` — điều phối công cụ và phê duyệt của Lumi
  - `server/src/dataAccess/` — Repositories, seed SQLite và dữ liệu nghiệp vụ

## Chạy ở môi trường phát triển

Mở `START_MAISON_AN.bat` trên Windows hoặc chạy `npm run dev` từ `maison_an/` để mở [sa bàn](http://localhost:5173/#trai-nghiem-3d) và [quản trị](http://localhost:5173/maisonan/). Trình khởi động kiểm tra kết nối Express, proxy Vite và cầu nối tư vấn cục bộ. Nếu cần tắt cầu nối, đặt `MAISONAN_ADVISOR=off`.

Khi đã có dữ liệu, giữ nguyên SQLite và chạy `npm run verify:local` để kiểm tra import, báo cáo và build. Chỉ dùng các lệnh dưới đây khi khởi tạo mới.

```bash
npm ci
npm run prisma:generate
npm run db:push
npm run dev
```

Các lệnh trên chuẩn bị một bản cài mới. Với dữ liệu đang sử dụng, tiếp tục dùng file SQLite đã có tại `maison_an/server/prisma/dev.db`. Để biên dịch cả hai workspace, chạy `npm run build` tại `maison_an/`.

Mở [Maison An](http://localhost:5173/) và vào [giao diện quản trị](http://localhost:5173/maisonan). API mặc định chạy ở cổng `3001`, với xác thực dưới `/api/auth` và nghiệp vụ dưới `/api/v1`. Trình khởi động ưu tiên cấu hình môi trường tiến trình `MAISONAN_SQLITE_URL` hoặc tên cũ `LUXORA_SQLITE_URL`. Nếu không có cấu hình này và đã có `.audit-demo/v6/demo.db`, trình khởi động chọn bản demo. Khi không có bản demo, Express dùng cấu hình trong `server/.env` hoặc `server/prisma/dev.db`. Sa bàn lưu dữ liệu riêng trong trình duyệt.

Để gửi báo cáo theo đồng hồ Giám đốc, đặt `RESEND_TO` (một địa chỉ quản lý), `RESEND_API_KEY` và `RESEND_FROM` trong `%USERPROFILE%\.maison-an\mail.env` hoặc `.env` rồi khởi động lại. Nếu thiếu khóa, hệ thống dùng SMTP đã cấu hình với người nhận được phép trong `SMTP_TO`. Khi thiếu cả hai, máy chủ chỉ tạo bản xem trước. Không đưa thông tin đăng nhập vào BAT hoặc biến `VITE_*`.

Cơ sở dữ liệu trống sẽ mở trình khởi tạo ba bước từ nút **Đăng ký / Bắt đầu mới**. Wizard tạo tập đoàn, thương hiệu, cơ sở, các phòng thực tế và Super Admin cấp GROUP trong một giao dịch. Mỗi tầng khởi tạo có tối đa 20 phòng. Sau khi đăng nhập, tài khoản được hướng dẫn bốn bước. Có thể mở lại hướng dẫn từ phần Trợ giúp trong Cài đặt nhanh.

Để nạp dữ liệu mẫu trên cơ sở dữ liệu trống, chạy `npm run db:seed` trước khi bắt đầu wizard. Khi đã có tài khoản, lệnh chỉ cập nhật các bản ghi nhận diện được của dữ liệu mẫu Aurelia.

| Email | Vai trò | Phạm vi |
|---|---|---|
| `minh.tran@aurelia.vn` | Group Owner | Tập đoàn |
| `linh.nguyen@aurelia.vn` | Brand Manager | Aurelia Grand |
| `hai.le@aurelia.vn` | Property GM | Saigon |
| `anh.pham@aurelia.vn` | Department Manager | Phú Quốc |
| `dat.vo@aurelia.vn` | Staff | Hanoi |
| `chau.dang@aurelia.vn` | Finance & Auditor | Tập đoàn |

Xem thông tin đăng nhập mẫu trong tệp cục bộ do công cụ cấp tài khoản tạo. Khi hệ thống đã có tài khoản, hồ sơ đăng ký lưu vai trò và cơ sở đề nghị ở trạng thái `PENDING`. Super Admin cấp GROUP vào **Quản trị Tài khoản & Phân quyền** để duyệt, từ chối, đổi quyền, khóa hoặc mở khóa.

Phiên JWT nằm trong cookie HttpOnly. Tùy chọn ghi nhớ giữ cookie tối đa 30 ngày, trong khi phiên thông thường có hạn tối đa 8 giờ. Khi Super Admin khóa hoặc xóa tài khoản, Maison An lưu trạng thái `SUSPENDED`, tăng `tokenVersion` và thu hồi các phiên hiện tại. Xóa ở đây là xóa mềm để giữ hồ sơ kiểm toán. Thiết lập bảo vệ Super Admin cuối cùng của từng tập đoàn.

Khi triển khai ngoài máy phát triển, phục vụ frontend và API qua cùng origin HTTPS. Cấu hình `MAISONAN_JWT_SECRET`, `MAISONAN_SETUP_CODE` cho lần khởi tạo và `MAISONAN_SIGNUP_CODE` cho yêu cầu ghi danh. Mỗi mã nội bộ cần tối thiểu 24 ký tự. Tài khoản mẫu dùng cho môi trường phát triển. Hộp thư do quản trị viên đối chiếu khi phê duyệt. `MAISONAN_SQLITE_URL` có thể trỏ runtime tới một file SQLite khác đã được tạo schema.

## Business & Integrations

Các màn hình Guests, Services & MICE, Billing, Inventory và Channel & Integration Hub sử dụng cùng dữ liệu lưu trú, phòng, giá và Folio của Front Desk. Dữ liệu nghiệp vụ nằm trong SQLite. Các bảng quan hệ lưu cấu trúc tổ chức và phòng, `BusinessRecords` lưu từng bản ghi nghiệp vụ có khóa theo loại và ID, và `WorkspaceState` lưu trạng thái bổ sung của các phân hệ. Dữ liệu phòng dùng để xem trước chỉ gồm các phòng có bản ghi trong Room Rack.

- Hồ sơ khách dùng chung mã khách khi email và tên trùng duy nhất trong tập đoàn. Lịch sử hiển thị theo phạm vi cơ sở được cấp. Loyalty được chỉnh trực tiếp trên hồ sơ. NPS lấy tỷ lệ điểm 9–10 trừ tỷ lệ điểm 0–6. CSAT là tỷ lệ điểm 4–5.
- Tách Folio chuyển các dòng phí được chọn sang Folio cùng lượt lưu trú. Các khoản đã thu và hoàn tiền ở lại Folio gốc. Front Desk kiểm tra số dư từng Folio khi trả phòng.
- Trang Hóa đơn & Thanh toán lấy số dư và phương thức đã lưu ở Đặt phòng. Khi hồ sơ cũ thiếu phương thức đăng ký, trang dùng phương thức của lần thu gần nhất hoặc yêu cầu chọn phương thức thực nhận nếu chưa có giao dịch. Mã `TXN-YYMMDD-NN` được cấp trên máy chủ theo ngày địa phương. Nút xác nhận ghi khoản tiền đã nhận vào Folio.
- Cấu hình `MAISONAN_INVOICE_PROPERTIES` bằng JSON theo mã hoặc ID cơ sở. Mỗi cơ sở khai báo `legalName`, `taxId`, `address` của pháp nhân xuất hóa đơn và đối tượng `vatRates` theo nhóm phí, ví dụ khóa `ROOM_CHARGE`, `FNB`, `LAUNDRY`. Kế toán xác nhận thuế suất trước khi bật phát hành. Với dòng `TAX` ghi riêng, thuế tính từ các nhóm phí phải khớp tổng thuế đã ghi. Với giá gộp, hệ thống tách VAT từ tổng tiền đã ghi sổ.
- Cấu hình `MAISONAN_INVOICE_BRIDGE_URL` (HTTPS) và `MAISONAN_INVOICE_BRIDGE_TOKEN` cho dịch vụ phát hành. Cầu nối nhận POST với Bearer và `Idempotency-Key`; payload gồm `requestId`, `approvedAt`, `invoice`. Kết quả thành công cần trả `requestId` trùng yêu cầu, `status: ISSUED`, `providerId`, `number`, `series`, `issuedAt` theo ISO 8601 và `taxAuthorityCode` nếu áp dụng. Cầu nối trả `status: REJECTED` kèm `requestId` khi từ chối dứt điểm. Yêu cầu đang chờ được gửi lại với cùng khóa. Maison An chỉ mở In / Lưu PDF sau xác nhận phát hành. Với khổ nhiệt, chọn giấy 80 mm trong hộp thoại máy in.
- Chuyển kho kiểm tra tồn tại kho xuất và quyền truy cập cả hai cơ sở. Tồn thấp được đánh dấu khi số lượng nhỏ hơn hoặc bằng mức tối thiểu.

### Cầu nối tích hợp

Mỗi nhà cung cấp dùng `MAISONAN_<CODE>_URL` và `MAISONAN_<CODE>_TOKEN` ở môi trường backend. Các mã hỗ trợ gồm `CHANNEL_MANAGER`, `BOOKING_COM`, `AGODA`, `EXPEDIA`, `PAYMENT_GATEWAY`, `SMART_LOCK` và `RESTAURANT_POS`.

Cầu nối nhận `POST` qua HTTPS, xác thực Bearer và nhận `Idempotency-Key`. Phần dữ liệu chung gồm `schemaVersion`, `operation`, `propertyCode`, `provider` và `currency`. Với `AVAILABILITY_RATES`, trường `days` chứa quỹ phòng và giá 14 ngày theo mã hạng phòng và gói giá. Với `HEALTH_CHECK`, cầu nối kiểm tra kết nối tới hệ thống tương ứng. Cầu nối phải trả 2xx cùng JSON `{"status":"SUCCESS"}` sau khi hệ thống đích xác nhận. Cầu nối chịu trách nhiệm ánh xạ mã cơ sở, phòng, gói giá và gọi API của nhà cung cấp.

Bật tự động trên từng dòng OTA để Maison An kiểm tra thay đổi mỗi 10 giây và gửi khi dữ liệu đổi. Các kết nối thanh toán, khóa và POS hiện có kiểm tra trạng thái qua cầu nối. Hệ thống ghi nhật ký bỏ qua nếu thiếu URL HTTPS hoặc token.

## Trải nghiệm Aurelia và Concierge

`npm run db:seed` bổ sung 15 hồ sơ trải nghiệm của Aurelia. Hạng thành viên được suy ra từ số tiền thực thu ròng và số đêm đã hoàn tất. Hồ sơ SQLite được cập nhật trong cùng giao dịch với sổ thanh toán. Cổng khách chỉ hiển thị tên và đề xuất cá nhân sau xác minh OTP. Lượt đặt trực tuyến thanh toán tại cơ sở qua màn hình Dịch vụ & Tiện ích.

- Cổng khách ở `/guest`. `MAISONAN_CONCIERGE_GROUP` mặc định là `AUR-GRP`. Chế độ xem thử của nhân viên chạy qua tham số `preview=1`.
- Dùng `MAISONAN_OPEN_METEO_API_KEY` để tải dự báo thương mại theo giờ từ Open-Meteo. Có thể đặt `MAISONAN_WEATHER_COORDINATES` bằng JSON theo mã cơ sở và cặp [vĩ độ, kinh độ]. Ba mã LGS, LGH và LPQ mặc định sử dụng tọa độ khu vực. `MAISONAN_WEATHER_DEMO=1` kích hoạt kết nối thử nghiệm trong môi trường phát triển. Khi không có dự báo cập nhật, hệ thống không tạo đề xuất mới.
- QR tạo trên thiết bị. Khi in mã thật, đặt `MAISONAN_GUEST_ORIGIN` thành địa chỉ HTTPS mà điện thoại khách có thể truy cập. Mã dẫn tới menu dịch vụ của từng vị trí. Xem thử chỉ mô phỏng thao tác gửi yêu cầu. Bảng điều phối dùng SSE và cập nhật định kỳ khi kết nối trực tiếp gián đoạn.
- Cầu nối khách nhận thêm mẫu `TEA_EVENING_FOLLOWUP` cùng `propertyName` và `message` theo ngôn ngữ của khách. Cầu nối cần xử lý `Idempotency-Key` để ngăn gửi lại khi ứng dụng thử lại sau gián đoạn.
- Cấu hình `MAISONAN_GUEST_BRIDGE_URL`, `MAISONAN_GUEST_BRIDGE_TOKEN` và `MAISONAN_GUEST_ORIGIN` cho OTP và gửi khảo sát. Cầu nối nhận HTTPS POST với Bearer và `Idempotency-Key`. Payload có `contact`, `language` và `template`. `CONCIERGE_VERIFY` có `code`, `propertyName`. `EXPERIENCE_SURVEY` có `context`, `link` và `reviewUrl` nếu áp dụng. Phản hồi 2xx xác nhận tiếp nhận. Khi chưa cấu hình gửi khảo sát, nhân viên có thể chia sẻ liên kết từ hàng đợi.
- `MAISONAN_REVIEW_FEED_URL` và `MAISONAN_REVIEW_FEED_TOKEN` kết nối nguồn đánh giá đã được cấp quyền. Cầu nối nhận HTTPS POST với `propertyCode` và trả `reviews` gồm `source`, `reference`, `rating`, `comment` và tùy chọn `confirmationCode` đã đối chiếu. Phản hồi có thể bổ sung `averageRating`, `totalReviewCount` và `ranks` gồm `keyword`, `position`, `location`, `source`. Khóa theo cơ sở, nguồn và mã đánh giá giúp đồng bộ lặp lại.
- Liên kết Google xuất hiện với mọi mức điểm sau trải nghiệm. Ưu đãi quay lại 10% được cấp theo lượt hoàn tất và áp dụng độc lập với khảo sát hay đánh giá. Thứ hạng hiển thị theo bản quan sát có nguồn và ngày ghi nhận.

## Tự động hóa và tính lương

Quản lý bật từng quy tắc theo cơ sở trong Trung tâm Tự động hóa. Đóng/mở bán mặc định tắt. Khi bật cho Booking.com hoặc Agoda, mỗi dòng quỹ phòng gửi thêm `stopSell`. Cầu nối áp dụng `true` khi còn tối đa hai phòng và `false` khi quỹ tăng trên ngưỡng. Các cảnh báo SLA và công nợ hiển thị trong ứng dụng cho vai trò phụ trách.

Quản lý nhập định mức lương, phụ cấp, hoa hồng và mức khấu trừ BHXH, thuế cho nhân viên. Bảng lương lấy ca đã kết thúc, phiếu buồng phòng đã nghiệm thu và khoản bán thêm đã thu đủ. Quỹ phí phục vụ bằng 5% số thực thu ròng trong kỳ và chia theo số phút công thường. Duyệt theo thứ tự quản lý cơ sở rồi kế toán. Lumi chỉ đọc dòng lương của người đang đăng nhập.

## Trung tâm Điều phối và Lumi

Lumi định tuyến câu hỏi tiếng Việt hoặc tiếng Anh theo trang hiện tại. Công cụ đọc chạy ở máy chủ theo phạm vi dữ liệu đang chọn. Khung chat hiển thị bản tóm tắt và thẻ xác nhận. Trung tâm Điều phối hiển thị nhật ký công cụ theo quyền kiểm toán. Bộ thực thi nhận dữ liệu đề xuất cố định từ máy chủ sau khi có quyết định phê duyệt. Mọi công cụ dùng API nghiệp vụ hoặc repository đã định nghĩa.

- Dự báo công suất sử dụng dữ liệu gần đây, ưu tiên lịch sử cùng thứ khi đủ mẫu, với số phòng đã đặt làm mức sàn. Độ chính xác hiển thị bằng 100 trừ sai số tuyệt đối trung bình tính theo điểm phần trăm trong kiểm định tuần tự. Doanh thu và định biên là ước tính. RevPAR tháng dùng doanh thu phòng chia cho tổng đêm phòng khả dụng.
- Cảnh báo Finance/Auditor gồm hoàn tiền từ 10 triệu VND hoặc 30% số đã thu, giá chốt thấp hơn giá kế hoạch tham chiếu hiện tại trên 20%, và tỷ lệ hủy OTA tăng từ 20 điểm phần trăm và ít nhất 1,5 lần giữa hai nhóm đặt phòng đủ mẫu trong 7 ngày. Người kiểm tra xác nhận kết quả bằng mã cá nhân.
- Group Owner và Property GM duyệt điều chỉnh giá trong phạm vi được cấp. Department Manager có thể duyệt đề xuất nghiệp vụ ngoài điều chỉnh giá. Đề xuất nhập hàng đã duyệt là phiếu đề xuất và chờ nhân viên xử lý nghiệp vụ nhập kho. Phiếu dọn và điều chỉnh giá được thực thi qua các dịch vụ nghiệp vụ khi dữ liệu vẫn hợp lệ.
- Cấu hình biến backend `MAISONAN_APPROVAL_KEYS` bằng đối tượng JSON ánh xạ chính xác ID persona sang mã băm SHA-256 dạng hex của mã phê duyệt ngẫu nhiên riêng của người đó. Dùng mã ít nhất 16 ký tự và nhập mã gốc tại màn hình xác nhận. Với cấu hình rỗng, người dùng vẫn xem và tạo nháp. Máy chủ yêu cầu mã trước khi ghi quyết định hoặc xác nhận kiểm tra rủi ro. Khi triển khai chung, áp dụng đăng nhập thật và phục vụ qua HTTPS.
- Đề xuất, ToolExecutions và AuditLogs được lưu trong SQLite. Nhật ký nghiệp vụ ghi người thực hiện theo phiên đăng nhập.


## Tài nguyên cục bộ

Video LED không lưu trong Git. Chạy `npm run gen:billboard-video` trước khi build để tạo video, hoặc sử dụng hiệu ứng canvas có sẵn. Với SMTP, địa chỉ RESEND_TO phải thuộc danh sách SMTP_TO. Không lưu địa chỉ người nhận thật trong mã nguồn.
