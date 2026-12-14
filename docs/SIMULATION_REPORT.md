# Báo cáo 60.000 trận

Mỗi trò chạy seed 1–10.000 theo thứ tự. Mỗi cặp trong 5 chính sách gặp nhau 1.000 lần, đổi ghế sau mỗi seed. Mỗi chính sách tham gia 4.000 trận mỗi trò. Mức 0 là đối chứng ngẫu nhiên có giới hạn, chỉ dùng trong mô phỏng. Đo thời gian ra quyết định bằng performance.now, dùng đồng hồ ảo tăng 100 ms mỗi hành động cho luật. Thời gian thực thi phụ thuộc máy.

Cả sáu trò đều hoàn thành 10.000/10.000. Mỗi trò có 0 ngoại lệ, 0 hành động bị từ chối, 0 vi phạm bất biến được kiểm và 0 trận không tiến triển hoặc quá giới hạn 10.000 quyết định. Dữ liệu từng trò ở liên kết trong bảng.

| Trò | Hòa | Bên đầu thắng | Chênh lệch bên đầu − bên sau | Quyết định/trận | Hành động/trận | ms/quyết định |
|---|---:|---:|---:|---:|---:|---:|
| [Wall Go II](data/wallgo.json) | 15.18% | 42.89% | +0.96 đpt | 52.52 | 101.04 | 0.2033 |
| [Hit, Stay](data/hitstay.json) | 0.00% | 50.05% | +0.10 đpt | 240.00 | 240.00 | 0.0034 |
| [Phương Trình](data/equation.json) | 0.00% | 49.93% | -0.14 đpt | 10.72 | 10.72 | 0.1732 |
| [Color Link](data/colorlink.json) | 0.00% | 53.96% | +7.92 đpt | 26.13 | 27.20 | 0.2593 |
| [Count the Cubes](data/cubes.json) | 8.75% | 45.18% | -0.89 đpt | 10.00 | 10.00 | 0.0006 |
| [Hidden Word](data/hiddenword.json) | 10.88% | 44.88% | +0.64 đpt | 39.58 | 39.58 | 0.0241 |

Bên đầu là bên đi trước trong ván mở màn, nhà cái đầu tiên với Hit, Stay, người ra đề đầu tiên với Hidden Word. Với hai trò trả lời đồng thời, đây là ghế A. Chênh lệch tính bằng điểm phần trăm trên mọi trận, tách hòa khỏi cả hai bên. Color Link có chênh lệch lớn nhất. Cần thử đảo ghế trên cùng bố cục để phân biệt hiệu ứng bố cục và thứ tự. Lượt bot là một quyết định, có thể gồm cả di chuyển và dựng tường, hoặc nhiều bước chứng minh. Độ trễ không gồm dựng hình, chờ hiển thị, mạng, truyền sang worker hoặc MiniLM.

## Tỷ lệ thắng tuyệt đối

| Trò | Ngẫu nhiên | Mới chơi | Thường | Khó | Cao thủ |
|---|---:|---:|---:|---:|---:|
| Wall Go II | 12.80% | 11.85% | 52.92% | 65.33% | 69.15% |
| Hit, Stay | 2.67% | 24.90% | 69.30% | 77.05% | 76.08% |
| Phương Trình | 1.60% | 41.58% | 62.27% | 69.20% | 75.35% |
| Color Link | 14.43% | 13.97% | 63.92% | 71.08% | 86.60% |
| Count the Cubes | 1.48% | 16.25% | 49.48% | 69.55% | 91.38% |
| Hidden Word | 4.42% | 21.80% | 45.08% | 69.75% | 81.75% |

Cao thủ thắng nhiều hơn đối chứng trên cả sáu trò. Hit, Stay mức Khó nhỉnh hơn Cao thủ ở lần chạy này. Mức Mới chơi của Wall Go II và Color Link gần đối chứng. Ngân sách tăng không đảm bảo thắng nhiều hơn mọi đối thủ.

## Giới hạn và tái hiện

- Chạy `npm run simulate` hoặc `npm run simulate -- colorlink 1 42` để chạy riêng seed 42. Dữ liệu mới ở results, lỗi lưu seed, hành động và stack. Mỗi seed khởi tạo lại PRNG và thời gian. Không dùng thời gian thật để cắt nhánh.
- Mô phỏng hai người qua engine thật và bản dữ liệu đã che. Kiểm tổng ô và tường, tổng chip và số lá, tính đúng đề, cặp màu và chứng minh, số vòng, điểm và người thắng. Bộ test riêng chạy từng trò ở số người tối đa.
- Hidden Word dùng chế độ không chấm điểm. Đánh giá mẫu tiếng Việt có mô hình trong PERFORMANCE_REPORT. Cubes giả lập trả lời nhanh như nhau, Phương Trình dùng đề sinh từ pool. Không suy rộng thành tỷ lệ thắng trước con người.
