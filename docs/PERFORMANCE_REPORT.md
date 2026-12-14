# Báo cáo hiệu năng

Mỗi cấu hình chạy năm lần xen kẽ bản gốc và V2 trên cùng Chromium 156 Linux, tab cách ly mới, HTTP localhost, cao 850 px. Bản cũ gọi web font và PeerJS bên ngoài. Chờ phông tải xong và 400 ms trước mẫu heap. Mở solo, chọn Wall Go II và bắt đầu trong cùng tác vụ, lấy thời gian tới khung hình thứ hai. Dưới đây là trung vị từ [20 lượt đo](data/metrics.json). Thời gian máy Cloud không đại diện mọi mạng hoặc thiết bị.

| Chỉ số | 1366 trước | 1366 sau | 375 trước | 375 sau |
|---|---:|---:|---:|---:|
| DOMContentLoaded (ms) | 316,6 | 202,4 | 331,3 | 196,4 |
| Nội dung đầu tiên FCP (ms) | 380 | 328 | 368 | 236 |
| Dựng bàn (ms) | 24,8 | 21,8 | 26,3 | 18,4 |
| JS heap xấp xỉ (byte) | 2.190.784 | 1.971.343 | 2.190.784 | 1.971.343 |

HTML từ 211.571 còn 6.428 byte nhờ tách mã. Bundle chính 151.446 byte, CSS 23.198 byte. Tổng tài nguyên trang đầu đo trong E2E khoảng 318 KB chưa nén, chưa tính HTML. Chênh lệch HTML không phải mức giảm tổng tải. PeerJS 116.648 byte chỉ tải khi kết nối. Bot, thư viện mô hình và trọng số nằm ngoài đường tải ban đầu. Heap là số gần đúng trình duyệt cung cấp, không bao gồm toàn bộ worker, WASM hay GPU.

## Chấm tiếng Việt

[Tập thử](../tests/semantic-data.json) và [kết quả](data/semantic.txt). Lần chạy bổ sung với bản build, MiniLM lượng tử hóa sẵn sàng sau 14,33 giây. Worker mới dùng cache cần 1,64 giây. 18 cặp đầu mất 13–178 ms mỗi cặp. Lặp cặp đã có trong cache được làm tròn thành 0 ms. Cache ứng dụng tối đa 160 vector. Không tính các thời gian này vào mô phỏng.

“Thư viện” với “nơi đọc sách” đạt 59%, với “sấm sét” vẫn 36%. “Bàn học” và “bàn bạc kế hoạch” so với “bàn” lần lượt 85% và 51%. Phủ định giảm cặp “mèo” và “một loài thú cưng” từ 47% xuống 10%. Ba cặp đồng nghĩa có quy tắc hiệu chỉnh 98%, không dùng để suy ra độ chính xác tổng quát. Mẫu “điện thoại” không dấu chỉ đạt 20%, nên ứng dụng để người gửi tự xác nhận gợi ý dấu. Các điểm này là ước lượng, không phải xác suất trả lời đúng.
