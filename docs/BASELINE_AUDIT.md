# Khảo sát trước nâng cấp

Commit b41f6a796c93073108bb2a634a185541a9013a7e, hai nhánh cùng điểm xuất phát. HTML tải từ Pages có SHA-256 9b9a5a72737ce8bf1e7623f51a86261621ff8c503b01af54e7cfcc4a03e430a9 giống bản Git. Kho chỉ có README và 211.571 byte HTML, chưa có build hay bộ test. Chủ phòng chạy engine đồng bộ, sao chép và lọc view theo người nhận. Gợi ý được chấm bất đồng bộ. Dùng PeerJS 1.5.4 từ unpkg, Google Fonts và Transformers.js 2.17.2 từ jsDelivr với MiniLM từ Hugging Face.

Đã chạy Chromium qua Playwright trên HTTP cục bộ trước khi sửa, với kho CA của Cloud cho trình duyệt thử nghiệm. Khởi tạo đủ sáu engine, vào solo, chọn Wall Go và chụp màn hình. Ở 1366×850 và 375×850, DOMContentLoaded lần lượt 508 và 257 ms, FCP 600 và 312 ms. Xem [máy tính](images/before-home-1366.png), [điện thoại](images/before-home-375.png), [sảnh](images/before-lobby-375.png), [bàn](images/before-wallgo-375.png). Lần đầu thiếu kho CA, trình duyệt từ chối cả font và PeerJS. Đã cấu hình lại trust store riêng và chạy lại thành công.

| Mức | Phát hiện trên bản gốc | Hậu quả |
|---|---|---|
| Critical | Host nhận pid từ hello, kể cả pid có sẵn. Hidden Word còn hwUsedWords của mọi người trong view, tái hiện thấy 1 từ của đối thủ sau pick. | Mất quyền kiểm soát ghế và bí mật. |
| High | Không có số thứ tự, định danh trận hay xác thực lại khi nối. Sự kiện đóng cũ có thể xóa kết nối mới. | Lặp hành động, lạc lượt, kẹt phòng đầy. |
| High | Hit, Stay nhận amount không kiểm tra số nguyên, chia cả pot khi có đóng góp lệch, lộ lá chọn sớm. Không có hạn lượt. | Sai chip, lợi thế thông tin và chờ vô hạn. |
| High | Đề 12-5=7+0 chỉ có 8 ô, 1/12 mẫu bị từ chối. Bot bốc lại ngẫu nhiên, có thể im lặng khi lỗi. | Đề tự tạo không thể đoán hoặc treo. |
| High | Color Link nhận hàng 0,5 trong thử nghiệm. Chạm quân bổ sung luôn xóa nên khó hoàn thành đường. DFS từng cặp không phân biệt hết ngân sách. | Chứng minh sai hoặc không nộp được. |
| High | Gợi ý tự động chứa từ khóa, dự phòng bằng điểm bảng không ghi nguồn. Hai tác vụ chấm có thể giải phóng cùng khóa, bot ngừng nếu tải lỗi. | Lộ đáp án, sai nhịp đợt. |
| High | Bot Cubes đọc total, máy khách thấy cả lưới tương lai và biến động điểm sớm, có thể trả lời sau hạn. | Lợi thế không công bằng. |
| Medium | Wall Go nhận tọa độ không nguyên. Bot chọn ngẫu nhiên. Chọn ô có hai lộ trình có thể tốn quyền phá ngoài ý muốn. | Nước sai hoặc kém hợp lý. |
| Medium | Mỗi giây stringify toàn bộ state hai lần, lịch sử cược và cache vector không giới hạn. Tải thư viện đồng bộ. | Tăng chi phí theo thời gian. |
| Medium | Toàn bộ UI dựng qua HTML, có nội suy số từ mạng, SVG chỉ nhận chuột. 9 ô và 8 khe rộng 354px ở màn hình nhỏ. | Rủi ro chèn nội dung, khó dùng bàn phím và tràn ngang. |
| Low | Tiêu đề dài lặp cả trong trận, lời mời sao chép mã vẫn hiện khi luyện tập. | Đẩy bàn chơi xuống dưới. |

Luật, chuyển pha, giới hạn xác minh và khác biệt với bản truyền hình được ghi riêng trong GAME_RULES.md. Đây là đánh giá phòng vệ mã nguồn của dự án.
