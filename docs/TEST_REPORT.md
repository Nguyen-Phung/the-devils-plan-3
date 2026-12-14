# Báo cáo kiểm thử V2.0

Ngày 14/12/2026, Cloud Linux, Node 24.22.3, Chromium 156.0.8078.79. Bản ứng dụng ee58b4a, đối chứng b41f6a7. Kết quả dưới đây là kiểm thử trước phát hành. Lịch sử CI và triển khai trên [GitHub Actions](https://github.com/Nguyen-Phung/the-devils-plan-3/actions) ghi theo commit.

| Hạng mục | Kết quả thực chạy |
|---|---|
| npm ci, npm run build, npm audit | Cài sạch và build thành công, 0 cảnh báo lỗ hổng |
| node:test | 30/30 đạt, không bỏ qua. Bao gồm 128 kiểu phân vùng, 512 mức góp pot, 300 đề và 3.000 cặp phản hồi, bàn tối đa người của sáu trò |
| Playwright | 6 trò × 4 chiều rộng 320, 375, 768 và 1366 px. Không tràn ngang hoặc ngoại lệ trang trong luồng thử. Đã dùng bàn phím, thao tác mô phỏng thiết bị cảm ứng và chế độ giảm chuyển động |
| Mạng | Hai ngữ cảnh riêng, tạo và vào phòng, tên có thẻ, gửi đồng thời, reload khách ở câu 2, khôi phục, đủ 5 câu, đối chiếu kết quả và Piece, chơi lại, về sảnh, đóng host |
| Hidden Word | 18 cặp trên mô hình thật, nạp lại cache, mô phỏng lỗi worker và nút thử lại, chặn gửi trùng, loại kết quả muộn |
| Mô phỏng | 60.000/60.000 hoàn tất, 0 lỗi trong các điều kiện đã đo. Xem [số liệu và giới hạn](SIMULATION_REPORT.md) |
| Pages | Dùng bản static đã build dưới /the-devils-plan-3/, đường dẫn tương đối, không yêu cầu backend |
| Rà soát | Kiểm tra diff, gói triển khai và ảnh trước/sau. Sửa chọn đường phá tường, biên ảnh khối, mất ghế, hết giờ, bộ chấm lỗi và trường hợp host không phát sự kiện đóng |

### Ảnh trình duyệt

| Màn hình | Trước | Sau |
|---|---|---|
| Trang chủ máy tính | [1366](images/before-home-1366.png) | [1366](images/after-home-1366.png) |
| Trang chủ điện thoại | [375](images/before-home-375.png) | [375](images/after-home-375.png) |
| Sảnh | [375](images/before-lobby-375.png) | [375](images/after-lobby-375.png) |
| Wall Go II | [375](images/before-wallgo-375.png) | [375](images/after-wallgo-375.png) |

[Hit, Stay](images/after-hitstay-375.png) · [Phương Trình](images/after-equation-375.png) · [Color Link](images/after-colorlink-375.png) · [Count the Cubes](images/after-cubes-375.png) · [Hidden Word khi chặn worker](images/after-hiddenword-375.png) · [Khách nối lại](images/after-online-375.png) · [Tất cả ảnh](images)

### Tái hiện

Chạy lệnh trong README. npm run check ghép build, node:test và Playwright. Với trình duyệt không cho UDP trực tiếp, có thể đặt TEST_TURN là đối tượng JSON RTCIceServer của relay thử nghiệm cho hai ngữ cảnh. Cloud dùng coturn chỉ lắng nghe loopback và chỉ chuyển giữa hai máy khách cục bộ qua TCP. Không thay đổi mã triển khai. Lần thử mặc định trên Cloud chỉ trao đổi được báo hiệu. Thử tiếp với PeerJS Cloud và TURN đã tạo phòng, tham gia và chuyển câu. Toàn bộ kịch bản trong bộ kiểm thử mặc định dùng báo hiệu Playwright, kênh dữ liệu WebRTC thật.

    SITE_URL=https://nguyen-phung.github.io/the-devils-plan-3/ PUBLIC_PEER=1 npm run e2e

Lệnh này mở website, chơi thử trên bốn kích thước rồi tạo phòng ngắn hạn giữa hai phiên của người kiểm thử. Mạng sản xuất có thể cho kết quả khác. Bộ semantic chạy riêng để tải mô hình thật. Xem [hiệu năng](PERFORMANCE_REPORT.md), [an toàn](SECURITY_REPORT.md), [giới hạn](KNOWN_LIMITATIONS.md).
