import { ChangePasswordForm } from "@/components/account/change-password-form";
import { changeEmployeePasswordAction } from "@/app/employee/actions";

export const metadata = { title: "Account settings" };

export default function EmployeeSettingsPage() {
  return (
    <div className="employee-page">
      <header className="employee-page__head">
        <div>
          <p className="employee-eyebrow">Account</p>
          <h1>Settings</h1>
          <p>Manage the password used to access your employee workspace.</p>
        </div>
      </header>

      <section className="employee-panel employee-panel--narrow">
        <div className="employee-panel__head">
          <div>
            <h2>Change password</h2>
            <p>Verify your current password before choosing a new one.</p>
          </div>
        </div>
        <ChangePasswordForm action={changeEmployeePasswordAction} variant="employee" />
      </section>
    </div>
  );
}
