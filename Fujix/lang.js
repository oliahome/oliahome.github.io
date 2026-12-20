// Tiếng Anh là mặc định; chữ gốc trong mã viết tiếng Việt, tra bảng này khi dùng tiếng Anh.
const EN = {
  "Chọn ảnh khác": "Choose another photo", "Hoàn tác": "Undo", "Làm lại": "Redo", "So sánh trước và sau": "Compare before and after", "Về ảnh gốc": "Back to original", "Lưu": "Save", "Gốc": "Original", "Sau": "After", "Chọn ảnh": "Choose photo",
  "Ảnh được xử lý ngay trên máy này, không tải lên mạng.": "Photos are edited on this device and never uploaded.", "Ảnh đã chỉnh": "Edited photo", "Đóng": "Close", "Lưu vào Ảnh": "Save to Photos", "Tải ảnh về": "Download",
  "Phơi sáng": "Exposure", "Tương phản": "Contrast", "Vùng sáng": "Highlights", "Vùng tối": "Shadows", "Trắng": "Whites", "Đen": "Blacks", "Nhiệt độ": "Temp", "Sắc độ": "Tint", "Tươi màu": "Vibrance", "Bão hoà": "Saturation",
  "Rõ nét": "Clarity", "Kết cấu": "Texture", "Khử mờ": "Dehaze", "Phai màu": "Fade", "Toả sáng": "Glow", "Hạt phim": "Grain", "Viền tối": "Vignette", "Làm nét": "Sharpen", "Giảm nhiễu": "Noise",
  "Đỏ": "Red", "Cam": "Orange", "Vàng": "Yellow", "Lục": "Green", "Ngọc": "Aqua", "Lam": "Blue", "Tím": "Purple", "Hồng": "Magenta", "Sắc màu": "Hue", "Độ đậm": "Saturation", "Độ sáng": "Luminance",
  "Bộ lọc": "Looks", "Ánh sáng": "Light", "Màu sắc": "Color", "Dải màu": "Mixer", "Hiệu ứng": "Effects", "Cắt": "Crop", "Yêu thích": "Favorites", "Tất cả": "All", "Đen trắng": "B&W", "Độ mạnh": "Strength", "Cân thẳng": "Straighten", "Xoay 90°": "Rotate 90°", "Lật ngang": "Flip",
  "Đang mở ảnh…": "Opening photo…", "RAW: dùng ảnh JPEG máy ảnh lưu trong tệp": "RAW: using the camera JPEG inside the file", "Không mở được ảnh này": "Couldn't open this photo", "Chọn một màu rồi bấm ♥ để lưu vào đây.": "Pick a look, then tap ♥ to keep it here.",
  "Đang lưu ảnh đủ nét…": "Saving full quality…", "Chưa lưu được, bạn thử lại": "Couldn't save. Please try again.", ". Bấm nút rồi chọn “Lưu hình ảnh”.": ". Tap the button, then choose “Save Image”.", "Nhấn giữ ảnh để lưu": "Touch and hold the photo to save",
  "Đã về ảnh gốc, bấm ↶ để lấy lại": "Back to original. Tap ↶ to undo.", "Trình duyệt này chưa hỗ trợ. Bạn mở bằng Safari bản mới nhé.": "This browser isn't supported. Please use an up-to-date Safari.",
  "Trong Sáng": "Clear & Bright", "Không Khí": "Airy", "Rừng Chiều": "Forest Dusk", "Gold 200 dịu": "Soft Gold 200", "Gold 200 trời trầm": "Gold 200 Deep Sky", "Gold 200 sương mềm": "Gold 200 Soft Mist", "Nền sáng dịu": "Soft Bright Base", "Chân dung áo tối, váy sáng": "Portrait, Dark & Light", "Sương mù nổi khối": "Sculpted Mist", "Ban ngày sáng trong": "Clear Daylight", "Chiều ngược sáng ấm": "Warm Backlit Dusk", "Hoà Bình": "Peace",
};
let en = (() => { try { return localStorage.getItem("fujix.lang") !== "vi"; } catch { return true; } })();
const L = s => en ? EN[s] ?? s : s;
