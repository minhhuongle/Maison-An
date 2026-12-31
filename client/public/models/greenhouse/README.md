# Model tùy chọn cho Aurelia Grand Saigon

Đặt tệp trước khi khởi động Vite hoặc chạy build. Dùng đúng chữ thường trên Linux.
Mỗi model là một GLB độc lập với texture nhúng, trục Y hướng lên, tâm hình học gần gốc, không đặt thêm camera hoặc đèn. Dùng mesh nhẹ và vật liệu chuẩn glTF. Không cần tải asset khi thiếu tệp.

| Đường dẫn từ client/public/models | Nội dung |
| --- | --- |
| santa_sleigh.glb | Ông già Noel, xe và túi quà, hướng +X, không kèm tuần lộc |
| reindeer.glb | Một tuần lộc hướng +X. 12 bản sao dùng chung hình học, tách bộ xương |
| greenhouse/spring.glb | Bình hoa xuân |
| greenhouse/summer.glb | Chậu lá nhiệt đới |
| greenhouse/autumn.glb | Chậu phong |
| greenhouse/winter.glb | Cây thông trang trí |

Đoàn xe tự đi theo quỹ đạo, ưu tiên clip tại chỗ có tên gallop, run, fly hoặc wave. Chọn clip đầu tiên nếu không có tên phù hợp. Model tĩnh cần clip của tác giả nếu muốn khớp chuyển động như bản dựng mặc định. Cây thay thế chậu ở góc trái phía sau nhà kính. Dùng cây dáng đứng, cao 1,56 đơn vị sau khi chuẩn hóa, tán rộng và sâu tối đa 1,32 đơn vị để không chạm kính. Nếu không có tệp hoặc tải lỗi, sa bàn dùng cây dựng sẵn theo mùa. Giữ đế chậu ngang và gọn. Khi thay tệp cần khởi động lại dev server hoặc build lại.
