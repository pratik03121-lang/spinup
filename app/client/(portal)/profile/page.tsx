import { requireClient } from "@/lib/client/auth";

export default async function ClientProfilePage() {
  const account = await requireClient();
  return (
    <>
      <h1>My profile</h1>
      <p>{account.email}</p>
    </>
  );
}
