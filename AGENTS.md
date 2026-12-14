# Hướng dẫn đóng góp

- Giữ giao diện và hướng dẫn người chơi bằng tiếng Việt. Dùng mô-đun ES và đường dẫn tương đối để chạy ở thư mục con GitHub Pages.
- Sửa luật trong src/rules và chuyển trạng thái trong src/engines. Engine không đọc DOM. Khi thay đổi luật, ghi nguồn, phần quy ước riêng và thêm test hồi quy.
- Truyền cho bot và khách dữ liệu từ sanitizeState. Không thêm khóa nối lại, bộ bài hoặc đáp án vào view. Kiểm tra cả lượt bình thường, đồng thời và hết giờ.
- Chạy npm ci, npm run check, npm run simulate và npm audit. Với thay đổi ngữ nghĩa, chạy npm run semantic. Dùng CAPTURE=1 khi cần cập nhật ảnh sau thay đổi và xem lại bố cục. Giữ nguyên ảnh before.
- Build lại bằng npm run build khi sửa nguồn. Đưa assets sinh ra cùng PR và kiểm tra git diff. Không sửa tay bundle. Xem README về Pages, docs/TEST_REPORT.md về giới hạn mạng.
