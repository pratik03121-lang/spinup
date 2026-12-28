"use client";

import { ChangePasswordForm } from "@/components/account/change-password-form";
import { changeClientPasswordAction } from "@/app/client/actions";

export const metadata = { title: "Account settings" };

export default function ClientSettingsPage() {
  return (
    <div className="client-portal-settings">
      <header className="client-portal-settings__head">
        <div>
          <p className="client-eyebrow">Account</p>
          <h1 className="client-portal-settings__title">Settings</h1>
          <p className="client-portal-settings__subtitle">
            Manage the password used to access your client portal.
          </p>
        </div>
      </header>

      <section className="client-account-settings-panel client-portal-settings__panel">
        <div className="client-portal-settings__panel-head">
          <div>
            <h2>Change password</h2>
            <p>Verify your current password before choosing a new one.</p>
          </div>
        </div>
        <ChangePasswordForm action={changeClientPasswordAction} variant="client" />
      </section>
    </div>
  );
}
