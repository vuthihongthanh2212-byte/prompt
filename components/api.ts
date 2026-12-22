export async function api<T = unknown>(path: string, method = "GET", data?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api/${path}`, {
      method, headers: data ? { "Content-Type": "application/json" } : undefined, body: data ? JSON.stringify(data) : undefined,
    });
  } catch {
    throw new Error("Không kết nối được máy chủ. Hãy kiểm tra mạng rồi thử lại.");
  }
  const json = await res.json().catch(() => ({}));
  if (res.status === 401 && !path.startsWith("auth/")) location.href = "/dang-nhap";
  if (!res.ok) throw new Error(json.error ?? `Máy chủ trả về lỗi ${res.status}.`);
  return json as T;
}
