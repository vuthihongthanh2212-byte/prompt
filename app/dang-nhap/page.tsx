import { redirect } from "next/navigation";
import Login from "@/components/Login";
import Setup from "@/components/Setup";
import { currentUser } from "@/lib/auth";
import { databaseUrl } from "@/lib/db";
import { googleEnabled } from "@/lib/google";

export const dynamic = "force-dynamic";
export const metadata = { title: "Đăng nhập | Kho Prompt" };

const ERRORS: Record<string, string> = {
  huy: "Bạn đã huỷ đăng nhập bằng Google.",
  google: "Chưa đăng nhập được bằng Google. Hãy thử lại.",
  trung: "Email này đã có tài khoản khác. Hãy đăng nhập bằng mật khẩu.",
  quyen: "Email này chưa được phép đăng ký. Hãy liên hệ người quản lý kho.",
};

export default async function Page({ searchParams }: { searchParams: Promise<{ loi?: string }> }) {
  if (!databaseUrl()) return <Setup />;
  if (await currentUser()) redirect("/");
  const { loi } = await searchParams;
  return <Login google={googleEnabled()} initialError={typeof loi === "string" && Object.hasOwn(ERRORS, loi) ? ERRORS[loi] : ""} />;
}
