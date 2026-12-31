# Maison An trên Cloudflare Pages

## Phạm vi hoạt động

Trang chủ và `/#trai-nghiem-3d` sử dụng dữ liệu sa bàn trong trình duyệt. Không cần máy chủ quản trị để mở trang hay điều khiển 3D. Truy cập trực tiếp `/maisonan/` mới khởi động kiểm tra phiên PMS. Các dấu trang quản trị cũ được chuẩn hóa về tuyến này, với đích đến nằm trong danh sách cho phép. Khi chưa cấu hình PMS hoặc dịch vụ gián đoạn, khách có thể thử bảng công suất phòng ngoại tuyến. Không tạo tài khoản, cookie đặc quyền hoặc kết nối cơ sở dữ liệu trong chế độ đó.

## Thiết lập Pages

| Mục | Giá trị |
| --- | --- |
| Thư mục gốc của dự án Pages | `client` nếu repository là `maison_an`, hoặc `maison_an/client` nếu dùng repository cha |
| Node | `NODE_VERSION=22` |
| Lệnh build | `npm run build` |
| Thư mục kết quả | `dist` |
| Functions | `functions/` cùng cấp với `dist/`, tại thư mục gốc dự án Pages |
| Đường dẫn gốc web | `/` (để trống `VITE_APP_BASE`) |

Dùng Git integration hoặc Wrangler từ đúng thư mục có `functions/`. Chỉ chép các tệp tĩnh trong `dist` sẽ thiếu các API. Không dùng bản build riêng `build:showcase` cho site đầy đủ. Nếu cần buộc quy trình cài đặt dùng lockfile riêng của client, đặt `SKIP_DEPENDENCY_INSTALL=1` và dùng `npm ci --workspaces=false --include=dev && npm run build`.

## API và cấu hình máy chủ

- Chọn một trong hai cách kết nối. Dùng biến `PMS_ORIGIN` có giá trị là origin HTTPS của backend Express đang chạy, không có đường dẫn hoặc tham số. Hoặc dùng service binding `PMS` tới Worker cung cấp các tuyến PMS tương ứng. Không đặt origin trùng tên miền Pages.
- Máy chủ Express cần cho phép `MAISONAN_FRONTEND_ORIGINS=https://maison-an.pages.dev`, có bí mật ký phiên và SQLite trên bộ nhớ bền vững theo cấu hình production hiện có. Không đưa tệp SQLite vào Pages. Kiểm tra cookie đăng nhập có Path=/ và không đóng đinh Domain của máy chủ nguồn.
- Function xác thực xử lý tuyến, phương thức, nguồn và chuyển tiếp phiên. PMS tiếp tục kiểm tra mật khẩu, vai trò, tokenVersion, ghi nhật ký và xử lý nghiệp vụ. Khi thiếu kết nối, API trả 503. Demo không cấp quyền PMS.
- Đặt `RESEND_API_KEY` ở **Secrets** của Pages, đặt `RESEND_TO` là một địa chỉ nhận báo cáo ở phía máy chủ, đặt `RESEND_FROM` là địa chỉ đã được phép gửi. Không dùng tiền tố `VITE_` cho bí mật. Cấu hình riêng cho từng môi trường. Không gắn khóa sản xuất cho các bản xem trước công khai.
- Hai đường dẫn POST `/api/send-timeline-report` và `/api/report/gm` dùng chung mã gửi. Có kiểm tra nguồn, cấu trúc, kích thước, người nhận cố định và khóa idempotency. Vì sa bàn công khai, nên giới hạn tần suất cho cả hai đường dẫn tại Cloudflare trước khi mở gửi thư thật. Kiểm tra Origin không thay thế xác thực người gửi.
- Mốc 08:30 và 18:30 theo đồng hồ phiên Giám đốc đang chạy trong trình duyệt. Khi trang đóng hoặc phiên tạm dừng, không có tiến trình nền theo giờ thực. Thiếu khóa trên Pages trả 503. Trên loopback khi thiếu khóa, API trả `preview: true` và ghi bản xem trước trong terminal. Có khóa thật thì ngay cả môi trường cục bộ cũng có thể gửi thư.
- Sau khi cấu hình, cần tạo bản triển khai mới để áp dụng cấu hình tương ứng.

## Kiểm tra tại máy

Từ thư mục client, trong bản sao kiểm thử riêng không có tệp bí mật, chạy từng lệnh sau.

```sh
npm ci --workspaces=false --include=dev
npm run check:imports
node scripts/check-pages.mjs
npm run build
npx wrangler@4 pages dev dist --ip 127.0.0.1 --port 8788 --compatibility-date=2025-09-01
```

Vite dùng `npm run dev` ở cổng 5173. Có thể đổi đích proxy Express bằng `PMS_DEV_ORIGIN`. Vite cũng đọc cấu hình Resend từ thư mục cha. Chạy `npm run test:gm-reports` tại gốc maison_an với các phụ thuộc workspace để kiểm tra hai báo cáo bằng API giả lập.

Trên trình duyệt, mở trang chủ rồi mở trực tiếp `/#trai-nghiem-3d`. Kiểm tra Network không có yêu cầu `/api/auth`. Chọn đồ họa cao và cuộn ra khỏi sa bàn hơn 1,5 giây, sau đó quay lại và kiểm tra canvas mới. Trong vai Giám đốc, chọn 08:29 và tua qua 18:30, kiểm tra đúng hai POST. Mở `/maisonan/` với PMS chưa cấu hình để thử Demo. Với PMS đã cấu hình, phiên chưa đăng nhập phải trả 401 và hiển thị form đăng nhập.

Tài liệu [Cloudflare Pages Functions](https://developers.cloudflare.com/pages/functions/get-started/), [bindings và secrets](https://developers.cloudflare.com/pages/functions/bindings/), [Resend Send Email](https://resend.com/docs/api-reference/emails/send-email).

## Biên bản kiểm thử cục bộ

| Phép thử | Kết quả |
| --- | --- |
| Windows, Node 26.15, checkout client độc lập | `npm ci --workspaces=false --include=dev` thành công. Đã build lại từ bộ tệp không bao gồm MP3, .env hoặc node_modules của workspace. |
| Thư mục dự án có dấu & | `npm run build` trả 0. TypeScript và Vite không báo lỗi. Không tăng giới hạn cảnh báo 500 kB. |
| Gói JS lớn | three-core 375,14 kB, three-renderer 342,04 kB, HotelExperience 296,91 kB, charts 280,98 kB. Đây là kích thước từng gói, không phải tổng tải 3D. |
| Kiểm tra hoa thường | 215 module, 854 tham chiếu tương đối, 0 lỗi. Đã thêm workflow Ubuntu. Chưa chạy runner Linux từ xa. |
| Edge với Vite 5173 và Wrangler 8788 | Mở trang chủ, đóng và mở hai tab truy cập trực tiếp sa bàn ở mỗi môi trường. Không có request xác thực trên trang công khai. Mỗi tab sa bàn ghi nhận 186 lệnh vẽ khi kiểm tra. |
| Edge đồ họa cao trên Wrangler | Bốn vòng rời và trở lại, mỗi lần tháo canvas đều ghi nhận mất context chủ động. Khung 819 px CSS dùng 1.227 px vùng vẽ ở DPR thiết bị 2. Heap JS sau thu gom từng vòng lần lượt 10,1 / 10,9 / 11,1 / 11,2 MiB. Không crash trong lượt thử. Chưa đo VRAM hay khả năng chạy liên tục nhiều giờ. |
| PMS tắt hoặc trả HTML | Demo mở được, đổi thành 17/40 phòng. Dấu trang /rooms/ chuyển qua /maisonan/ và giữ đích đến. Với HTTP 401 giả lập, form đăng nhập hiện đúng. |
| Function xác thực biên dịch bằng Wrangler, chạy bằng Miniflare | Đã nối với router Express thực trên loopback và một SQLite mới riêng cho QA. Khởi tạo tài khoản 201, đăng nhập 200, đọc phiên 200, đăng xuất 200, dùng lại cookie cũ 401. Không dùng dữ liệu PMS đang vận hành. |
| Giờ giả lập 08:29 → 18:31 | Hai POST về Wrangler đều trả 200 dạng preview. Mỗi mốc chỉ có một khóa phiên. Bài kiểm tra GM còn kiểm tra chuyển việc qua ngày, chống trùng, HTML, sai nguồn và phản hồi 429. |
| Resend | Trong Miniflare, dùng khóa thử và chặn toàn bộ HTTP đi ra bằng dịch vụ giả lập. Cả hai tuyến đều gửi đúng POST tới địa chỉ API dự kiến. Không gửi email ra ngoài và chưa xác nhận thư thực đến hộp thư. |

Chưa triển khai hoặc kiểm thử bản sửa trên tên miền production. Máy thử Windows không đại diện cho mọi thiết bị. Nhật ký Wrangler xác định phản hồi 404 ở lần thử đầu đến từ /favicon.ico. Đã thêm biểu tượng trực tiếp trong HTML.

## Danh sách tệp thay đổi

Đường dẫn tính từ gốc repository maison_an.

| Tệp | Thay đổi |
| --- | --- |
| `.gitignore` | Chặn cấu hình bí mật và trạng thái Wrangler. |
| `.github/workflows/pages-check.yml` | Mới. Kiểm tra Ubuntu, không triển khai. |
| `package-lock.json` | Cập nhật mục workspace client. |
| `client/package.json`, `client/package-lock.json` | Khai báo phiên bản Node, phụ thuộc và lệnh độc lập. Lockfile client mới. |
| `client/.env.example` | Mẫu proxy cục bộ được phép đưa vào Git. |
| `client/scripts/tool.mjs` | Mới. Chạy CLI qua Node, tránh lỗi dấu & của tệp .cmd. |
| `client/scripts/check-import-case.mjs` | Mới. Đối chiếu tên import với từng thành phần đường dẫn. |
| `client/scripts/check-pages.mjs` | Mới. Kiểm tra gateway, cookie, nguồn, phương thức và trạng thái offline. |
| `client/scripts/verify-timeline-report.ts` | Chạy kiểm thử GM trên Function trong client. |
| `client/tsconfig.json` | Bật kiểm tra nhất quán chữ hoa thường. |
| `client/index.html` | Dùng ngôi sao của Maison An làm biểu tượng tab, không cần yêu cầu favicon.ico riêng. |
| `client/vite.config.ts`, `client/vite.graphics.ts` | Proxy, entry HTML cho liên kết trực tiếp, chia gói JS. |
| `client/maison-mail.mjs`, `client/timeline-mail.mjs` | Tương thích Node và dùng chung mã gửi của Pages trong Vite. |
| `client/cloud/pms.js` | Mới. Cầu nối tới PMS đã cấu hình, chọn lọc cookie và giới hạn chờ xác thực. |
| `client/functions/api/auth/[[action]].js`, `client/functions/api/[[path]].js` | Mới. Tuyến xác thực và các nhóm API được chuyển tiếp. |
| `client/functions/api/send-timeline-report.js`, `client/functions/api/report/gm.js` | Mới trong client. Hai URL dùng chung trình xử lý email. |
| `client/src/main.tsx`, `client/src/config/staffRoutes.ts` | Phân tách public và quản trị. Cấu hình tuyến dùng chung mới. |
| `client/src/components/auth/AuthGate.tsx`, `client/src/components/auth/AuthScreen.tsx` | Phân biệt lỗi hạ tầng và lỗi thông tin đăng nhập, thử lại và mở Demo. |
| `client/src/components/auth/OfflineWorkspace.tsx` | Mới. Bảng công suất độc lập. |
| `client/src/services/apiOrigin.ts`, `client/src/services/auth.ts` | URL cùng nguồn, thời hạn chờ và kiểm tra dữ liệu phản hồi. |
| `client/src/services/registrationContact.ts`, `client/aurelia-saigon/src/main.js` | Bổ sung bộ kiểm tra số điện thoại tương đương bản server vào client để build độc lập. Liên kết quản trị về /maisonan/. |
| `client/src/pages/Editorial.tsx` | Tải sa bàn khi cần và sửa liên kết PMS. |
| `client/src/pages/hotel-tour/HotelExperience.tsx` | Theo dõi vùng hiển thị, dừng và tháo canvas, giữ phiên. |
| `client/src/pages/hotel-tour/ShowcaseScene.tsx`, `client/src/pages/hotel-tour/releaseRenderer.ts` | Giới hạn DPR, bỏ sự kiện canvas đã tháo. Thêm hàm giải phóng tài nguyên. |
| `client/src/pages/hotel-tour/OperationsScene.tsx` | Gom cập nhật tư thế nhân viên theo tầng với nhịp riêng. |
| `client/src/pages/hotel-tour/management/simulation/ExecutiveWorkspace.tsx` | Gộp bước tua thời gian, tạm dừng ngoài vùng hiển thị. |
| `client/src/pages/hotel-tour/management/provider.ts` | Giới hạn gọi dịch vụ AI máy cá nhân trong môi trường phát triển. |
| `client/src/pages/hotel-tour/music/TourMusic.tsx` | Không bắt buộc tệp nhạc riêng bị Git bỏ qua. |
| `client/CLOUDFLARE.md` | Mới. Hướng dẫn, nghiệm thu và danh sách tệp. |
