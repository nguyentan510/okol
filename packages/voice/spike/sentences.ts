// 10 câu cố định cho phép thử giọng (docs/adr/0014-*.md). Cùng nhịp văn bản của video một (chip AI),
// không có chữ số để lời đọc và lời chép lại so được từng chữ. Không được đổi: đổi câu là đổi phép thử.
export const SPIKE_SENTENCES: readonly string[] = [
  "Mọi con chip đều bắt đầu từ một hạt cát.",
  "Cát được nấu chảy, rồi kéo thành một thanh silicon tinh khiết.",
  "Thanh silicon được cắt thành những tấm wafer mỏng như giấy.",
  "Trên mỗi tấm wafer có hàng chục tỷ bóng bán dẫn nhỏ hơn một sợi virus.",
  "Ánh sáng cực tím khắc từng lớp mạch lên tấm wafer trong nhà máy sạch hơn phòng mổ.",
  "Sau hàng trăm bước, tấm wafer được cắt ra thành từng con chip riêng lẻ.",
  "Mỗi con chip được gắn vào bo mạch, rồi xếp vào giá máy chủ.",
  "Hàng nghìn giá máy chủ nằm trong một trung tâm dữ liệu rộng như vài sân bóng.",
  "Khi bạn gõ một câu hỏi, nó đi qua cáp quang tới những con chip ấy.",
  "Chưa đầy ba giây sau, câu trả lời hiện lên trên màn hình của bạn.",
];

export const SPIKE_SEED = 20261130;
