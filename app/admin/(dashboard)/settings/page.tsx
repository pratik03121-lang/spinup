import { ChangePasswordForm } from "@/components/account/change-password-form";
import { changeAdminPasswordAction } from "@/app/admin/actions";

export const metadata = { title: "Account settings" };

export default function AdminSettingsPage() {
  return (
    <div className="admin-page">
      <header className="admin-page__head">
        <div>
          <p className="admin-eyebrow">Account</p>
          <h1 className="admin-title">Settings</h1>
          <p className="admin-subtitle">Manage the password used to access the admin workspace.</p>
        </div>
      </header>

      <section className="admin-panel admin-settings-panel">
        <div className="admin-panel__head">
          <div>
            <h2>Change password</h2>
            <p>Verify your current password before choosing a new one.</p>
          </div>
        </div>
        <ChangePasswordForm action={changeAdminPasswordAction} variant="admin" />
      </section>
    </div>
  );
}
