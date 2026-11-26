import { redirect } from "next/navigation";
import { getUser } from "../../lib/auth";
import AuthForm from "../../components/AuthForm";

export const metadata = { title: "Log in – FloodWatch" };

export default async function Login({ searchParams }) {
  const next = typeof searchParams?.next === "string" && searchParams.next.startsWith("/") && !searchParams.next.startsWith("//") ? searchParams.next : "/dashboard";
  if (await getUser()) redirect(next);
  return (
    <main className="page narrow">
      <AuthForm next={next} />
    </main>
  );
}
