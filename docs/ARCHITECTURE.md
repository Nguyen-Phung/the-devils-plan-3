# Kiến trúc V2

## Lý do chọn công cụ

Kho ban đầu chỉ có HTML. ES modules cho phép mang nguyên các luật đang chạy sang Node để thử độc lập. TypeScript có lợi khi mở rộng kiểu gói tin, nhưng chuyển đổi ngay toàn bộ engine có thể làm sai lệch hành vi. Gói tin mạng vẫn cần xác thực lúc chạy. Vite có dev server và quản lý tài nguyên tốt, dự án hiện chỉ cần ghép bốn entry và CSS cho Pages ở thư mục con. Chọn esbuild, node:test và Playwright, khóa phiên bản bằng npm. Không có máy chủ ứng dụng.

## Đường đi của một lượt

1. src/main.js nối màn hình và phiên. src/ui chứa các bảng, thư viện, hướng dẫn, hộp thoại và âm thanh. src/storage.js lưu tên, âm thanh, độ khó và mã nối lại theo phạm vi khác nhau. Bảng điểm ở RAM.
2. src/net/transport.js tải PeerJS khi cần, nối khách với chủ phòng. protocol.js kiểm tra dữ liệu, lượt và thứ tự. host.js gọi đồng hồ, chạy luật và ghi điểm một lần. Mỗi lần phát có revision tăng. Thay đổi đồng hồ trên UI không đòi hỏi phát lại toàn bộ phòng.
3. src/game.js khởi tạo và chuyển hành động cho một trong sáu engine tại src/engines. Các hàm quy tắc và phép tính thuần ở src/rules. Mỗi hành động đồng bộ, ngoại trừ điểm gợi ý được chủ phòng tính trước bằng worker. Tác vụ hết hạn bị bỏ qua theo trạng thái và khóa của lần gửi.
4. src/net/view.js lọc riêng theo ghế. src/ai/worker.js chỉ nhận bản đã lọc. Bot trả danh sách hành động, từng bước đi qua engine. Game mới thay mã trận, ra sảnh dừng bot.
5. scripts/build.js tạo assets/game.js, bot.js, model-worker.js, peer.js, CSS, phông có giấy phép và họa tiết SVG gốc trong scripts/emblem.js. GitHub Pages dùng trực tiếp các tệp ở gốc và assets. scripts/server.js chỉ dùng để thử bản build.

## Chiến lược

- Wall Go II ước lượng vùng kiểm soát bằng khoảng cách đa nguồn trên lưới có tường. Hai mức cao xét nước đáp trả bất lợi trên một số ứng viên, tối đa 5 ứng viên × 10 đáp trả, tăng độ rộng cuối trận.
- Hit, Stay trừ các lá đã biết khỏi phân phối. Tính kỳ vọng rút, lấy mẫu cặp bài úp không hoàn lại và so xác suất thắng với giá theo cược. Các mức sau dùng 6, 20 hoặc 64 mẫu. Đây là ước lượng, chưa dự đoán chính xác mọi quyết định rút của đối thủ.
- Color Link tìm kiếm quay lui qua nhiều cặp, tính cả vị trí đầu mút còn thiếu, loại nhánh không đủ diện tích. Ngân sách từ 100 đến 6.000 nút mỗi lần tìm, gấp ba khi chứng minh. Hết ngân sách là chưa biết. Bot có thể chấp nhận thua khi không kịp tìm.
- Phương Trình lọc 300 mẫu theo phản hồi, dùng phân hoạch theo màu ở hai mức cao. Với đề ngoài tập mẫu, giữ ô xanh và dò hữu hạn các ký hiệu còn lại.
- Hidden Word xếp hạng theo các gợi ý đã công khai, số gợi ý xem xét tùy cấp. Count the Cubes đếm cột từ hình học công khai, các mức dưới có thể bỏ sót cột. Thời gian phản hồi bot từ 5 tới 10,5 giây.
