export default function Setup() {
  return (
    <main className="setup">
      <h1>Chưa nối cơ sở dữ liệu</h1>
      <p>App đã chạy nhưng chưa có biến <code>DATABASE_URL</code>.</p>
      <p>Trên Vercel: mở dự án, vào Storage, tạo cơ sở dữ liệu Neon (Postgres) và nối với dự án. Sau đó vào Deployments và chọn Redeploy.</p>
      <p>Khi chạy trên máy: chép <code>.env.example</code> thành <code>.env.local</code> rồi điền chuỗi kết nối.</p>
    </main>
  );
}
