import { redirect } from "next/navigation";
import App from "@/components/App";
import Setup from "@/components/Setup";
import { currentUser } from "@/lib/auth";
import { databaseUrl } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function Page() {
  if (!databaseUrl()) return <Setup />;
  const user = await currentUser();
  if (!user) redirect("/dang-nhap");
  return <App email={user.email} hasPassword={user.hasPassword} />;
}
