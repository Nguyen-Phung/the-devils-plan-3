# The Devil’s Plan V2.0

[Chơi trên GitHub Pages](https://nguyen-phung.github.io/the-devils-plan-3/) · [Luật và nguồn](docs/GAME_RULES.md) · [Kiểm thử](docs/TEST_REPORT.md) · [60.000 trận](docs/SIMULATION_REPORT.md)

Sáu trò đấu trí tiếng Việt do người hâm mộ thực hiện. Chọn **Luyện tập với bot** để chọn độ khó, hoặc **Chơi cùng bạn** để tạo phòng và gửi mã mời. Chủ phòng phải giữ tab mở. Khách có thể nhập lại mã ở cùng tab nếu mạng bị ngắt. Nút **Luật chơi** có câu hỏi thực hành cho từng trò. Bảng Piece chỉ tồn tại trong phiên.

![Trang chủ V2.0](docs/images/after-home-1366.png)

## Chạy trên máy

Cần Node.js 22.12 trở lên, khuyến nghị Node 24 và npm. Từ thư mục kho chạy lần lượt các lệnh sau.

    npm ci
    npm run build
    npm start

Mở http://127.0.0.1:4173/the-devils-plan-3/ trong trình duyệt. Không cần tài khoản, máy chủ riêng hoặc API trả phí. Lần đầu mở Hidden Word, máy chủ phòng cần Internet để tải Transformers.js và MiniLM đa ngôn ngữ. Nếu lỗi, có thể thử lại hoặc gửi gợi ý không chấm điểm, giao diện sẽ ghi rõ.

## Kiểm thử

    npx playwright install chromium
    npm run check
    npm run simulate
    npm run semantic
    npm audit

Bộ kiểm thử chọn Chromium hệ thống nếu có, có thể đặt CHROMIUM_PATH. Kiểm thử mạng mặc định mô phỏng phần báo hiệu trong Playwright và truyền dữ liệu qua WebRTC thật. Đặt PUBLIC_PEER=1 để dùng dịch vụ báo hiệu PeerJS. Xem [điều kiện mạng và lệnh kiểm tra website](docs/TEST_REPORT.md). Chỉ chạy semantic khi có thể tải mô hình.

## Triển khai

Pages của kho dùng **Deploy from a branch**, nhánh main, thư mục gốc. Build tái tạo assets và sao chép trang vào dist. Commit riêng mã nguồn và tài nguyên đã build cùng một phiên bản. Giữ .nojekyll và đường dẫn tương đối. Không đưa node_modules, dist hoặc results lên Git. Mở PR vào main, kiểm tra Quality gates, đối soát ảnh, mô hình và báo cáo rồi mới merge theo ủy quyền. Pages tự triển khai khi main đổi. Kiểm tra workflow pages build and deployment trên đúng commit và chạy lại bài thử URL thật. Khi cần khôi phục, tạo PR hoàn tác bản phát hành, chạy lại kiểm thử và chờ Pages hoàn tất.

[Kiến trúc](docs/ARCHITECTURE.md) · [Hiệu năng](docs/PERFORMANCE_REPORT.md) · [An toàn](docs/SECURITY_REPORT.md) · [Giới hạn](docs/KNOWN_LIMITATIONS.md) · [Bản gốc](docs/BASELINE_AUDIT.md)
