import { GAMES } from "../catalog.js"
import { openModal } from "./components.js"
/* ---------- Luật chơi ---------- */
const RULES = {
  wallgo: `<ul><li>Bàn 7×7. Trận 2 người: quân tròn đặt sẵn (A: B2, F6 · B: F2, B6), đặt quân vuông theo thứ tự A → B → B → A, không có phá tường. Trận 3 người: thứ tự A → B → C → C → B → A, mỗi người 1 tròn + 1 vuông và 1 lượt phá tường cả ván.</li><li>Mỗi lượt: di chuyển 1 quân rồi dựng 1 tường trên cạnh của ô đích. Quân tròn đi 1 bước thẳng hoặc 2 bước rẽ 90°; quân vuông đi 1–2 bước cùng một hướng. Không đi qua ô có quân; qua tường chỉ khi dùng lượt phá (tối đa 1 tường/lượt, trừ quyền khi dựng tường xong). Có thể hủy nước đi trước khi dựng tường.</li><li>Lãnh thổ: vùng liên thông chỉ chứa quân của một người thì thuộc người đó. Trận kết thúc khi mọi vùng có quân đều đơn chủ (hoặc bế tắc). Xếp hạng theo tổng diện tích, hòa thì so vùng lớn nhất. Mỗi lượt tối đa 90 giây — hết giờ hệ thống đi ngẫu nhiên.</li></ul>`,
  hitstay: `<ul><li>Bộ 35 lá: −1×7, 1×7, 2×6, 3×5, 4×4, 5×3, 6×2, 7×1; xáo lại mỗi ván. Chip đầu = 30 + Piece mang vào. Mỗi ván góp ante (ván 1–10: 1, tăng dần), xúc xắc ra giới hạn 5–12.</li><li>Luồng ván: chọn 1 lá công khai → cược vòng 1 → Hit/Stay (lá Hit lật ngửa) → cược vòng 2 → so bài. Trần cược mỗi vòng = số chip nhỏ nhất của người còn tranh pot lúc đầu vòng; thiếu chip được all-in. Pot phụ chia theo số chip đã đóng góp. Sau 90 giây, hệ thống chọn lá đầu, Check, Fold khi phải theo, Stay hoặc sang ván tiếp theo.</li><li>So bài: tổng lớn nhất không vượt giới hạn thắng; bằng tổng thì nhiều lá hơn thắng; tất cả cùng vượt giới hạn thì chia pot cho tất cả người còn tranh pot. Hết chip thì bị loại; người cuối cùng còn chip thắng trận (+5 Piece).</li></ul>`,
  equation: `<ul><li>Mỗi người tạo một phương trình bí mật ĐÚNG gồm đúng 9 ô (số 0–9 và + − × ÷ = ^) cho đối thủ đoán trong 5 phút; hết giờ hệ thống tự tạo đề hợp lệ.</li><li>Mỗi lượt, cả hai cùng gửi một chuỗi đoán 9 ô (chỉ cần đúng khuôn dạng, không cần đúng toán). Màu chỉ công bố khi cả hai đã gửi: xanh = đúng ký hiệu đúng vị trí; vàng = có ký hiệu đó nhưng sai vị trí (tính theo số lượng); đỏ = không có.</li><li>Ai giải đúng đề của đối thủ trước thì thắng (+4 Piece). Cả hai cùng đúng một lượt thì hòa ván, tạo đề mới đấu lại.</li></ul>`,
  colorlink: `<ul><li>Kho 14 màu A–N, mỗi màu đúng 2 quân (X/Y là cặp cố định in sẵn trên một số bàn). Lượt mở đầu đặt 1 quân; các lượt sau đặt 2 quân KHÁC MÀU. Quân đã xác nhận không di chuyển được.</li><li>Đến lượt, thay vì đặt quân, bạn có thể tuyên bố “Không thể nối” — người đặt gần nhất phải chứng minh: bổ sung quân thứ hai cho màu đang lẻ (nếu cần) và vẽ đường nối mọi cặp, mỗi đường ít nhất 6 ô, đi ô kề cạnh, không chung ô, không qua quân lạ.</li><li>Chứng minh đúng: người chứng minh ghi 1 điểm; sai/hết 5 phút: người thách đấu ghi 1 điểm. Thắng trận khi đạt 3 điểm hoặc cao điểm hơn sau tối đa 5 ván.</li></ul>`,
  cubes: `<ul><li>5 câu, độ khó tăng dần. Mỗi câu hiện một chồng khối lập phương trong thời gian giới hạn (30–40 giây).</li><li>Đếm TẤT CẢ các khối — kể cả khối bị khuất hoàn toàn và khối đỡ ở dưới. Mọi người trả lời đồng thời; đáp án của người khác giữ kín cho tới khi cả phòng trả lời xong hoặc hết giờ.</li><li>Đúng: 100 điểm + 2 điểm × số giây còn lại. Sai hoặc bỏ qua: 0 điểm. Tổng điểm cao nhất sau 5 câu thắng (+3 Piece).</li></ul>`,
  hiddenword: `<ul><li>Mỗi người nhận phong bì riêng 5 danh từ và chọn 1 từ bí mật (chỉ mình thấy). Người ra đề luân phiên; trận 2 vòng, mỗi vòng mọi người ra đề một lần; điểm vòng 2 gấp đôi.</li><li>Mỗi lượt ra đề tối đa 3 đợt. Mỗi đợt: người ra đề gửi tối đa 10 gợi ý — gợi ý là từ đơn, từ ghép hoặc cụm từ tiếng Việt TỰ DO (tối đa 200 ký tự), không cần có sẵn trong từ điển. Mỗi gợi ý được mô hình ngữ nghĩa chạy tại máy chủ phòng chấm % tương đồng trên toàn bộ nội dung và công khai (điểm tương đồng do mô hình ước lượng, khi mô hình lỗi sẽ ghi rõ không chấm và vẫn cho gửi). Gợi ý chứa nguyên từ bí mật sẽ bị chặn. Đạt ≥95% hoặc đủ 10 gợi ý thì sang phần đoán (kết thúc sớm sẽ công khai thêm gợi ý gần nghĩa nhất).</li><li>Phần đoán đồng bộ: mọi người (trừ người ra đề) nộp 1 đáp án giữ kín — đáp án cũng nhập tự do, nhưng chỉ tính ĐÚNG khi khớp từ chuẩn hoặc biến thể đã duyệt, điểm tương đồng cao không tự tính là đúng. Có thể tốn 1 Piece để nộp 2 đáp án (mỗi người 1 lần cho mỗi từ bí mật). Đoán đúng: vòng 1 +1, vòng 2 +2 điểm. Không ai đúng: người ra đề nhận điểm giữ bí mật bằng số đợt (vòng 2 gấp đôi).</li></ul>`,
}
export function openRules(game) {
  const g = GAMES[game]
  openModal("Luật chơi", g.name, g.desc, `<div class="rules">${RULES[game]}</div>`, [
    { label: "Thử một lượt", fn: () => quiz(game) },
    { label: "Đóng", cls: "btn dark" },
  ])
}
const lessons = {
  wallgo: [
    "Quân tròn đi hai bước như thế nào?",
    ["Rẽ góc vuông", "Đi thẳng cả hai bước"],
    0,
    "Đi một bước ngang hoặc dọc, rồi rẽ 90°. Sau khi di chuyển, dựng tường ở ô đích.",
  ],
  equation: [
    "Đề có một số 7. Bạn đoán hai số 7, một số đúng vị trí. Số còn lại có màu gì?",
    ["Vàng", "Đỏ"],
    1,
    "Khớp đúng vị trí được ưu tiên và dùng hết lượt xuất hiện của số 7.",
  ],
  hitstay: [
    "Giới hạn là 9. Ai thắng khi so bài?",
    ["Tổng 10 với 4 lá", "Tổng 8 với 3 lá"],
    1,
    "Tổng 10 đã vượt giới hạn. Chỉ so số lá khi hai tổng hợp lệ bằng nhau.",
  ],
  colorlink: [
    "Một đường đã nối hai đầu qua 4 ô ở giữa. Đường có đủ dài chưa?",
    ["Đủ", "Chưa"],
    0,
    "Cả hai đầu đều được tính, tổng cộng 6 ô. Các đường phải tách biệt.",
  ],
  cubes: [
    "Hai cột cao 3 và 2 khối, một khối bị che. Bạn nhập bao nhiêu?",
    ["4", "5"],
    1,
    "Cộng cả khối khuất và khối đỡ, tức 3 + 2.",
  ],
  hiddenword: [
    "Gợi ý đạt 95% thì ai được điểm ngay?",
    ["Người ra đề", "Chưa ai"],
    1,
    "Ngưỡng này kết thúc phần gợi ý. Mọi người còn phải nộp đáp án.",
  ],
}
function quiz(game) {
  const [question, options, correct, why] = lessons[game]
  openModal(
    "Thử một lượt",
    GAMES[game].name,
    question,
    "",
    options.map((label, i) => ({
      label,
      fn: () =>
        openModal("Giải thích", i === correct ? "Chính xác" : "Thử lại nhé", why, "", [
          { label: "Xem luật", fn: () => openRules(game) },
          { label: "Đóng", cls: "btn dark" },
        ]),
    })),
  )
}
