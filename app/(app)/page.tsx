import { redirect } from "next/navigation";
import { getContext } from "@/lib/context";
import { homeFor } from "@/lib/nav";

export default async function Home() {
  const { household } = await getContext();
  redirect(household ? homeFor(household.role) : "/ajustes");
}
