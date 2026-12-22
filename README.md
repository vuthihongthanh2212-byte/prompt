# Kho Prompt

App web lưu trữ, phân loại và gợi ý prompt. Giao diện tiếng Việt, dùng được trên điện thoại.

## Chức năng

- Đăng nhập bằng Google (Gmail), hoặc bằng email và mật khẩu; mỗi tài khoản có kho riêng.
- Thêm, sửa, xoá, tìm kiếm (gõ không dấu vẫn ra), đánh dấu yêu thích, gắn nhãn.
- Danh mục tuỳ chỉnh. App tự đoán danh mục theo từ khoá và theo những prompt bạn đã xếp.
- Gợi ý prompt theo việc cần làm, từ kho của bạn và thư viện mẫu; gợi ý cách viết prompt rõ hơn.
- Chỗ trống `{{tên}}` trong prompt, điền trực tiếp rồi sao chép.
- Nhập và xuất tệp `.json`, tự bỏ qua bản trùng.

Phần phân loại và gợi ý chạy bằng thuật toán trong app, không gọi dịch vụ AI nên không cần khoá API.

## Công nghệ

Next.js (App Router, TypeScript) cho cả front-end và back-end, Postgres làm cơ sở dữ liệu. Mật khẩu băm bằng scrypt, phiên đăng nhập lưu trong cookie httpOnly.

## Deploy lên Vercel

1. Import kho này vào Vercel.
2. Trong dự án, mở **Storage**, tạo **Neon (Postgres)** ở vùng Singapore và nối với dự án. Biến `DATABASE_URL` được điền tự động.
3. **Deployments**, chọn **Redeploy**. Bảng dữ liệu được tạo ở lần truy cập đầu tiên.

Tuỳ chọn: đặt biến `ALLOWED_EMAILS` (các email cách nhau bằng dấu phẩy) để chỉ những email đó đăng ký được.

## Bật đăng nhập bằng Google

1. Mở [Google Cloud Console](https://console.cloud.google.com/auth/overview), tạo dự án, khai báo tên app và email hỗ trợ, chọn đối tượng **External**.
2. Vào **Clients**, tạo client loại **Web application**. Ở **Authorized redirect URIs**, điền `https://<địa-chỉ-app>/api/auth/google/callback`.
3. Trên Vercel, mở **Settings > Environment Variables**, thêm `GOOGLE_CLIENT_ID` và `GOOGLE_CLIENT_SECRET`, rồi Redeploy.
4. Trong Google Cloud, vào **Audience** và bấm **Publish app**. Nếu để ở chế độ Testing, chỉ những email trong danh sách thử mới đăng nhập được.

App chỉ xin quyền xem địa chỉ email, không đọc thư hay Drive. Dữ liệu nằm trong Postgres của app, tách riêng theo từng tài khoản.
Nếu một Gmail đã đăng ký bằng mật khẩu, lần đầu đăng nhập bằng Google sẽ nối vào kho cũ và xoá mật khẩu cũ để bảo vệ chủ email; có thể đặt lại trong mục Tài khoản.

## Chạy trên máy

Cần Node.js 22 trở lên và Postgres 13 trở lên.

```bash
npm install
cp .env.example .env.local   # điền DATABASE_URL
npm run dev
npm test
```

## Định dạng JSON

```json
[
  {
    "title": "Tóm tắt bài báo",
    "content": "Tóm tắt bài báo sau: {{nội dung}}",
    "category": "Nghiên cứu",
    "tags": ["bài báo"],
    "note": "",
    "favorite": false
  }
]
```

Chỉ `content` (hoặc `prompt`) là bắt buộc. App cũng đọc được `{"prompts": [...]}` và `{"tên": "nội dung"}`.

## Giới hạn hiện tại

Chưa xác minh email và chưa có khôi phục mật khẩu qua email, vì cần thêm một dịch vụ gửi thư.
