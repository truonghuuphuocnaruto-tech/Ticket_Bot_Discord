# Discord Ticket Bot (Buy & Support)

Bot ticket Discord gọn nhẹ, giao diện Panel giống Tickets v2 với 2 mục riêng biệt **Buy** và **Support**, hỗ trợ chỉnh sửa **Form câu hỏi** và **Nội dung hướng dẫn** trực tiếp bằng lệnh Discord hoặc file `config.json`.

## Tính năng chính
- **Panel mở ticket** có ảnh thumbnail, ảnh banner, footer và 2 nút `Buy` / `Support`.
- **Cấu hình riêng cho từng loại (`Buy` và `Support`):**
  - **Form hỏi thông tin (Modal)** hiện ra khi bấm nút (có thể bật/tắt hoặc sửa câu hỏi bất kỳ lúc nào).
  - **Tin nhắn hướng dẫn (Welcome Embed)** tự động gửi khi kênh ticket được tạo (hỗ trợ `{user}`, ảnh hướng dẫn / mã QR thanh toán, màu sắc riêng).
  - Category riêng, prefix kênh riêng (`buy-ten-0001`, `support-ten-0001`).
- **Quản lý trong ticket:** nút `Claim` (nhận xử lý), `Close` (đóng), `Reopen` (mở lại), `Transcript` (xuất lịch sử `.txt`), `Delete` (xoá kênh) + tự động gửi transcript về kênh log.

## Cài đặt nhanh (3 phút)

### 1. Tạo Bot trên Discord Developer Portal
1. Vào https://discord.com/developers/applications → **New Application** → đặt tên bot.
2. Vào mục **Bot**:
   - Bấm **Reset Token** và copy token.
   - Bật **Message Content Intent** (trong *Privileged Gateway Intents*) để lưu được đầy đủ nội dung transcript.
3. Vào mục **OAuth2 → URL Generator**:
   - Scopes: tick `bot` và `applications.commands`.
   - Bot Permissions: tick `Manage Channels`, `View Channels`, `Send Messages`, `Embed Links`, `Attach Files`, `Read Message History`, `Manage Messages`.
   - Mở link vừa tạo để mời bot vào server.

### 2. Cấu hình môi trường
```bash
cd discord-ticket-bot
cp env.example .env
```
Mở `.env` và điền `DISCORD_TOKEN`, `CLIENT_ID` (Application ID), `GUILD_ID` (Server ID).

### 3. Chạy bot
```bash
npm install
npm start
```
Bot sẽ tự động đăng ký các lệnh slash ngay khi online.

## Các lệnh Slash trong Discord (Admin / Manage Server)

| Lệnh | Công dụng |
| --- | --- |
| `/ticket-config` | Cài `staff_role`, `log_channel`, `buy_category`, `support_category`, `max_open` |
| `/ticket-panel` | Gửi bảng chọn mở ticket (`Buy` / `Support`) vào kênh |
| `/ticket-edit-welcome <buy\|support>` | Sửa tiêu đề, nội dung hướng dẫn, ảnh minh hoạ/QR khi mở ticket |
| `/ticket-edit-form <buy\|support>` | Bật/tắt và chỉnh các câu hỏi form (tối đa 5 câu, cú pháp `Tên câu hỏi \| Gợi ý \| short/paragraph \| required/optional`) |
| `/ticket-edit-panel` | Sửa tiêu đề, mô tả, ảnh thumbnail, ảnh banner và footer của Panel |
| `/ticket-add @user` | Thêm thành viên vào ticket hiện tại (Staff) |
| `/ticket-remove @user` | Gỡ thành viên khỏi ticket hiện tại (Staff) |

> Mọi thay đổi từ các lệnh `/ticket-edit-*` và `/ticket-config` đều tự động lưu vào `config.json` và áp dụng ngay không cần khởi động lại bot. Bạn cũng có thể sửa trực tiếp file `config.json`.
