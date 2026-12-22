"use client";
import { useState } from "react";
import { api } from "./api";

export default function Login({ google, initialError }: { google: boolean; initialError: string }) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [error, setError] = useState(initialError);
  const [busy, setBusy] = useState(false);
  const [topic, setTopic] = useState("");
  const isNew = mode === "register";

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError("");
    try {
      await api(`auth/${mode}`, "POST", { email: f.get("email"), password: f.get("password") });
      location.href = "/";
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <main className="login">
      <section className="login-demo">
        <p className="brand"><Mark /> Kho Prompt</p>
        <h1>Cất prompt một lần, điền chỗ trống là dùng</h1>
        <div className="login-sample prose">
          Giải thích <input className="slot" aria-label="Thử điền khái niệm" placeholder="khái niệm" size={Math.max(12, topic.length + 1)}
            value={topic} onChange={(e) => setTopic(e.target.value)} /> cho sinh viên năm nhất. Bắt đầu bằng ý tưởng cốt lõi trong hai câu, rồi một ví dụ có số.
        </div>
      </section>
      <form className="login-form" onSubmit={submit}>
        <h2>{isNew ? "Tạo tài khoản" : "Đăng nhập"}</h2>
        {google && <>
          <a className="button" href="/api/auth/google">Tiếp tục với Google</a>
          <p className="or">hoặc dùng email và mật khẩu</p>
        </>}
        <label>Email<input name="email" type="email" autoComplete="email" required /></label>
        <label>Mật khẩu
          <input key={mode} name="password" type="password" autoComplete={isNew ? "new-password" : "current-password"} minLength={isNew ? 8 : 1} required />
          {isNew && <small>Ít nhất 8 ký tự. Hãy lưu lại, vì app chưa gửi email khôi phục.</small>}
        </label>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="primary" disabled={busy}>{busy ? "Đang xử lý…" : isNew ? "Tạo tài khoản" : "Đăng nhập"}</button>
        <button type="button" className="link" onClick={() => { setMode(isNew ? "login" : "register"); setError(""); }}>
          {isNew ? "Đã có tài khoản? Đăng nhập" : "Chưa có tài khoản? Tạo mới"}
        </button>
      </form>
    </main>
  );
}

export function Mark() {
  return (
    <svg viewBox="0 0 32 32" width="26" height="26" aria-hidden="true">
      <path d="M10 5H5v22h5M22 5h5v22h-5" fill="none" stroke="currentColor" strokeWidth="3" /><rect x="12" y="12" width="8" height="8" fill="#ffd95e" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}
