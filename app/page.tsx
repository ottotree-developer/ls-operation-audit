import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { HomeScreen } from "@/components/home/HomeScreen";

export default async function Home() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  return <HomeScreen inspectorId={user.id} inspectorEmail={user.email ?? ""} />;
}
