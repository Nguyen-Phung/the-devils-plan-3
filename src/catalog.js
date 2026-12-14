/* ================= DANH MỤC GAME ================= */
export const GAMES = {
  wallgo: {
    name: "Wall Go II",
    sub: "월고 II",
    min: 2,
    max: 3,
    winPieces: 3,
    desc: "Bàn 7×7 — di chuyển quân tròn/vuông, dựng tường, chia lãnh thổ. Ai nhiều đất nhất thắng.",
  },
  hitstay: {
    name: "Hit, Stay",
    sub: "힛 스테이",
    min: 2,
    max: 6,
    winPieces: 5,
    desc: "Bộ 35 lá −1…7, cược chip qua 2 vòng, Hit/Stay theo giới hạn xúc xắc 5–12. Người cuối cùng còn chip thắng.",
  },
  equation: {
    name: "Phương Trình",
    sub: "신호등 방정식",
    min: 2,
    max: 2,
    winPieces: 4,
    desc: "Mỗi người tạo một phương trình bí mật đúng 9 ô cho đối thủ đoán; chấm xanh/vàng/đỏ theo số lượng.",
  },
  colorlink: {
    name: "Color Link",
    sub: "컬러 링크",
    min: 2,
    max: 2,
    winPieces: 2,
    desc: "14 màu A–N, mỗi màu 2 quân. Đặt quân theo lượt, tuyên bố “Không thể nối” và chứng minh nối tất cả các cặp (đường ≥ 6 ô).",
  },
  cubes: {
    name: "Count the Cubes",
    sub: "큐브 세기",
    min: 2,
    max: 6,
    winPieces: 3,
    desc: "Đếm tổng số khối lập phương — kể cả khối bị khuất và khối đỡ ở dưới. Đúng và nhanh nhất ăn điểm.",
  },
  hiddenword: {
    name: "Hidden Word",
    sub: "히든 워드",
    min: 2,
    max: 6,
    winPieces: 3,
    desc: "Luân phiên ra đề từ phong bì riêng: gợi ý tiếng Việt tự do được mô hình ngữ nghĩa chấm % tương đồng, cả phòng đoán đồng bộ, đấu 2 vòng.",
  },
}
export const GAME_ORDER = ["wallgo", "hitstay", "equation", "colorlink", "cubes", "hiddenword"]
