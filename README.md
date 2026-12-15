# GudoLens — AI Framing & Composition Camera PWA

Ứng dụng camera AI căn bố cục theo thời gian thực (lấy cảm hứng từ **GudoCam**), chạy trực tiếp trên **Safari iPhone (PWA toàn màn hình)**, không cần trả phí thuê bao và không bị hết hạn 7 ngày như sideload `.ipa`.

## Tính năng nổi bật

- **AI Nhận diện bối cảnh & Tìm thế đứng mẫu (`Pose Scout`)**: Tự động phân loại 7 kiểu phong cảnh (Biển/Hoàng hôn, Núi & Cây xanh, Đường dẫn hội tụ, Kiến trúc/Phố, Quán Café đèn ấm, Cảnh đêm Bokeh, Không gian mở), xác định phía đứng thoáng ánh sáng (`1/3 trái/phải` hoặc `điểm tụ`), vẽ silhouette thế đứng AR trực tiếp lên camera hoặc ảnh tải lên, kèm 3 dáng gợi ý và thông số góc máy (`2x`, hạ góc `30°`, khóa AE/AF, EV).
- **Khung gợi ý AR chuẩn GudoCam**: Đường căn cam `#FF9F0A`, khung mục tiêu vàng `#FFD60A`, mũi tên chỉ hướng di chuyển máy và khóa xanh lá `#30D158` khi đạt bố cục >= 85/100 điểm.
- **Kho 16 mẫu bố cục thực chiến**: Auto AI, 1/3 Chân trời thấp, 2/3 Tiền cảnh, Du lịch Người nhỏ Cảnh lớn, Tỷ lệ vàng (Xoắn ốc Phi), Đường dẫn hội tụ, Đối xứng Kiến trúc, 4 mẫu Chân dung (Toàn thân, 1/3, Tele 3x, Lệch tâm), 5 mẫu Đồ ăn & Café (Góc bàn, 1 điểm vàng, 2 điểm chéo, Tam giác, Flat-lay 90°).
- **Cảm biến con quay hồi chuyển (Gyroscope Level)**: Thước cân bằng ngang `0.0°` và tâm ngắm 2D Bullseye cho chụp thẳng `90°` từ trên xuống.
- **Màu phim trực tiếp & Chỉnh EV**: 6 preset màu (Gốc, Fuji Film, Kodak Gold, Biển Trong, Điện ảnh, Leica B&W) cùng thanh chỉnh sáng EV trực tiếp.
- **Chấm điểm ảnh 5 trục & AI Cắt tối ưu (Before/After)**: Sau khi chụp (hoặc tải ảnh có sẵn từ thư viện iPhone), chấm điểm 0–100, so sánh **Ảnh gốc vs AI Cắt tối ưu**, và lưu thẳng vào Thư viện Ảnh iPhone.

## Cách dùng trên iPhone như App thật

1. Mở link GitHub Pages bằng trình duyệt **Safari** trên iPhone.
2. Bấm nút **Chia sẻ (Share)** ở thanh dưới cùng -> chọn **Thêm vào Màn hình chính (Add to Home Screen)**.
3. Mở biểu tượng **GudoLens** ngoài màn hình chính, cấp quyền Camera và bấm nút `0°` góc trên để bật cảm biến cân bằng ngang.

## Ghi nhận mã nguồn tham khảo

- Công thức bố cục di động tham khảo [slaycamera/composition-guides](https://github.com/slaycamera/composition-guides) (CC BY 4.0 — slaycamera.com).
- Ý tưởng kiến trúc căn bố cục & thước chân trời tham khảo [emlavankhoahienma-hue/ai-smart-framing-camera](https://github.com/emlavankhoahienma-hue/ai-smart-framing-camera) (MIT).

## Giấy phép

MIT License.
