import { ChangePasswordForm } from "@/components/account/change-password-form";
import { changeClientPasswordAction } from "@/app/client/actions";

export const metadata = { title: "Account settings" };

export default function ClientSettingsPage() {
  return (
    <div className="client-workspace">
      <header className="client-spinup-heading">
        <p className="client-eyebrow">Account</p>
        <h1>Settings</h1>
        <p>Update the password you use to access your client workspace.</p>
      </header>

      <section className="client-account-settings-panel">
        <div className="client-account-settings-panel__head">
          <h2>Change password</h2>
          <p>Verify your current password before choosing a new one.</p>
        </div>
        <ChangePasswordForm action={changeClientPasswordAction} variant="client" />
      </section>
    </div>
  );
}
