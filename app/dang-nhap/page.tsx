import { redirect } from "next/navigation";
import Login from "@/components/Login";
import Setup from "@/components/Setup";
import { currentUser } from "@/lib/auth";
import { databaseUrl } from "@/lib/db";

export const dynamic = "force-dynamic";
export const metadata = { title: "Đăng nhập | Kho Prompt" };

export default async function Page() {
  if (!databaseUrl()) return <Setup />;
  if (await currentUser()) redirect("/");
  return <Login />;
}
