import ResetForm from "../../components/ResetForm";

export const metadata = { title: "Reset password – FloodWatch" };

export default function Page({ searchParams }) {
  const token = typeof searchParams?.token === "string" ? searchParams.token : "";
  return (
    <main className="page narrow">
      <ResetForm token={token} />
    </main>
  );
}
