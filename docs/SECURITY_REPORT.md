# An toàn dữ liệu và phạm vi bảo vệ

Đánh giá mã nguồn, kiểm thử phòng vệ cục bộ và kiểm tra phụ thuộc ngày 14/12/2026. npm audit trên lockfile trả về 0 cảnh báo. Kết quả này chỉ bao phủ phụ thuộc npm đã cài.

| Khu vực | Thay đổi và bằng chứng |
|---|---|
| Ghế | Chủ phòng cấp pid ngẫu nhiên, khóa nối lại riêng lưu trong sessionStorage và đổi khi nối. Không dùng pid tự khai. Kiểm tra khóa cũ và sự kiện đóng tới muộn. |
| Lượt | Mỗi kết nối có số thứ tự. Mã trận và khóa pha cho phép hai người gửi đáp án cùng đợt. Bản trạng thái cũ bị bỏ qua. Ghi Piece đúng một lần. |
| Dữ liệu riêng | Lọc trạng thái trước khi gửi cho khách và bot. Đã loại từ đã chọn của người khác, bài úp, bộ bài, biểu thức, đáp án chưa công bố, điểm sớm và lưới tương lai. |
| Đầu vào | Tên tối đa 24 ký tự, gợi ý 200. Danh sách hành động hợp lệ, số nguyên và giới hạn đường. Không nhận điểm, tick hoặc thông tin nội bộ từ khách. Giới hạn 40 gói mỗi giây mỗi liên kết, 16.000 ký tự trước khi xử lý nội dung. |
| Hiển thị | textContent, escape tên và văn bản trong mẫu HTML, lọc trường dùng cho tọa độ và thuộc tính. CSP cấm script nội tuyến trên trang chính. Kiểm thử tên chứa thẻ, không phát sinh thẻ HTML. |
| Phụ thuộc | Phông và PeerJS phân phối cùng trang. Tải Transformers.js 2.17.2 từ jsDelivr và MiniLM ghim revision từ Hugging Face trong worker. Chỉ tải tài nguyên mô hình, xử lý nội dung trên máy chủ phòng. Không có khóa API riêng trong mã. |

**Giới hạn.** Host có toàn bộ sự thật của trận và có thể gian lận. Mã sáu ký tự để mời bạn bè, không xác thực danh tính ngoài phòng. Khách có thể suy ra số khối từ hình học. Dữ liệu được giải mã bởi PeerJS trước bước kiểm tra ứng dụng. Giới hạn gói không ngăn mọi hình thức quá tải. CSP trang chính không bảo đảm tính toàn vẹn của mô hình hoặc mã từ CDN trong worker. Nên kiểm tra phụ thuộc khi nâng phiên bản, không nhập thông tin riêng tư vào tên hoặc gợi ý.
