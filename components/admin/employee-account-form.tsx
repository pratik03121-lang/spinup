"use client";

import { useActionState } from "react";
import {
  createEmployeeAction,
  deleteEmployeeAction,
  resetEmployeePasswordAction,
  toggleEmployeeAction,
  updateEmployeeAction,
} from "@/app/admin/employee-actions";
import type { ActionState } from "@/app/admin/actions";
import type { EmployeeAccount } from "@/lib/employee/types";
import { DEFAULT_EMPLOYEE_PERMISSIONS, EMPLOYEE_PERMISSION_LABELS, employeePermissions, type EmployeePermissionKey } from "@/lib/employee/permissions";

const PERMISSION_KEYS = Object.keys(DEFAULT_EMPLOYEE_PERMISSIONS) as EmployeePermissionKey[];

function PermissionCheckboxes({ checked }: { checked?: Partial<Record<EmployeePermissionKey, boolean>> }) {
  const values = employeePermissions({ permissions: checked });
  return (
    <div className="admin-form__grid">
      {PERMISSION_KEYS.map((key) => (
        <label key={key} className="admin-check">
          <input type="checkbox" name={key} defaultChecked={values[key]} /> {EMPLOYEE_PERMISSION_LABELS[key]}
        </label>
      ))}
    </div>
  );
}

const initial: ActionState = { ok: false };

function EmployeeFormStatus({ state }: { state: ActionState }) {
  if (!state.message) return null;
  return (
    <p
      className={`admin-alert ${state.ok ? "admin-alert--success" : "admin-alert--error"}`}
      role={state.ok ? "status" : "alert"}
    >
      {state.message}
    </p>
  );
}

export function EmployeeAccountForm() {
  const [state, action, pending] = useActionState(createEmployeeAction, initial);
  return (
    <form action={action} className="admin-form">
      <section className="admin-form__section">
        <div className="admin-form__head">
          <div>
            <h2>Create employee login</h2>
            <p>Only Master Admin can create employee accounts. Share the password privately; employees sign in at /employee/login.</p>
          </div>
        </div>
        <div className="admin-form__grid">
          <label className="admin-field">
            <span className="admin-label">First name</span>
            <input
              className="admin-input"
              name="firstName"
              type="text"
              autoComplete="given-name"
              minLength={2}
              maxLength={80}
              required
              placeholder="First name"
            />
          </label>
          <label className="admin-field">
            <span className="admin-label">Last name</span>
            <input
              className="admin-input"
              name="lastName"
              type="text"
              autoComplete="family-name"
              minLength={2}
              maxLength={80}
              required
              placeholder="Last name"
            />
          </label>
          <label className="admin-field">
            <span className="admin-label">Phone number</span>
            <input
              className="admin-input"
              name="phone"
              type="tel"
              autoComplete="tel"
              minLength={7}
              maxLength={30}
              required
              placeholder="+1 555 010 2030"
            />
          </label>
          <label className="admin-field">
            <span className="admin-label">Email ID</span>
            <input
              className="admin-input"
              name="email"
              type="email"
              autoComplete="email"
              maxLength={254}
              required
              placeholder="employee@example.com"
            />
            <span className="admin-field__hint">Used as the employee login username.</span>
          </label>
          <label className="admin-field admin-field--wide">
            <span className="admin-label">Initial password</span>
            <input
              className="admin-input"
              name="password"
              type="password"
              autoComplete="new-password"
              minLength={12}
              maxLength={128}
              required
            />
            <span className="admin-field__hint">At least 12 characters. Share it privately.</span>
          </label>
        </div>
      </section>
      <section className="admin-form__section">
        <div className="admin-form__head"><div><h2>Permissions</h2><p>Defaults let employees create clients and work their assigned inbox. Publish, SEO and domain powers are off until granted.</p></div></div>
        <PermissionCheckboxes />
      </section>
      <div className="admin-form__footer">
        <EmployeeFormStatus state={state} />
        <button className="admin-button admin-button--primary" type="submit" disabled={pending}>
          {pending ? "Creating…" : "Create employee"}
        </button>
      </div>
    </form>
  );
}

export function EmployeeEditForm({
  employee,
}: {
  employee: Pick<EmployeeAccount, "id" | "firstName" | "lastName" | "phone" | "email" | "permissions">;
}) {
  const [state, action, pending] = useActionState(updateEmployeeAction, initial);
  return (
    <details>
      <summary className="admin-text-link" style={{ cursor: "pointer" }}>
        Edit
      </summary>
      <form action={action} className="admin-form" style={{ marginTop: "0.6rem", minWidth: "240px" }}>
        <input type="hidden" name="employeeId" value={employee.id} />
        <div className="admin-form__grid">
          <input
            className="admin-input"
            name="firstName"
            defaultValue={employee.firstName}
            minLength={2}
            maxLength={80}
            required
            aria-label={`First name for ${employee.email}`}
            placeholder="First name"
          />
          <input
            className="admin-input"
            name="lastName"
            defaultValue={employee.lastName}
            minLength={2}
            maxLength={80}
            required
            aria-label={`Last name for ${employee.email}`}
            placeholder="Last name"
          />
          <input
            className="admin-input"
            name="phone"
            type="tel"
            defaultValue={employee.phone}
            minLength={7}
            maxLength={30}
            required
            aria-label={`Phone for ${employee.email}`}
            placeholder="Phone number"
          />
          <input
            className="admin-input"
            name="email"
            type="email"
            defaultValue={employee.email}
            maxLength={254}
            required
            aria-label={`Email for ${employee.email}`}
            placeholder="Email ID"
          />
        </div>
        <fieldset style={{ marginTop: "0.45rem" }}>
          <legend>Permissions</legend>
          <PermissionCheckboxes checked={employee.permissions} />
        </fieldset>
        <div className="admin-row-actions" style={{ marginTop: "0.45rem", flexWrap: "wrap" }}>
          <button type="submit" className="admin-button admin-button--small admin-button--primary" disabled={pending}>
            {pending ? "Saving…" : "Save"}
          </button>
          <EmployeeFormStatus state={state} />
        </div>
      </form>
    </details>
  );
}

export function EmployeeAccessForm({
  employee,
}: {
  employee: Pick<EmployeeAccount, "id" | "email" | "isActive">;
}) {
  const [state, action, pending] = useActionState(toggleEmployeeAction, initial);
  const intent = employee.isActive ? "disable" : "enable";
  return (
    <form
      action={action}
      onSubmit={(event) => {
        if (intent === "disable" && !window.confirm(`Deactivate employee access for ${employee.email}?`)) {
          event.preventDefault();
        }
      }}
    >
      <input type="hidden" name="employeeId" value={employee.id} />
      <input type="hidden" name="intent" value={intent} />
      <button type="submit" className="admin-text-link" disabled={pending}>
        {pending ? "Saving…" : employee.isActive ? "Deactivate" : "Activate"}
      </button>
      <EmployeeFormStatus state={state} />
    </form>
  );
}

export function EmployeeDeleteForm({
  employee,
}: {
  employee: Pick<EmployeeAccount, "id" | "email">;
}) {
  const [state, action, pending] = useActionState(deleteEmployeeAction, initial);
  return (
    <form
      action={action}
      onSubmit={(event) => {
        if (!window.confirm(`Delete employee account ${employee.email}? This cannot be undone.`)) {
          event.preventDefault();
        }
      }}
    >
      <input type="hidden" name="employeeId" value={employee.id} />
      <button
        type="submit"
        className="admin-text-link"
        disabled={pending}
        style={{ color: "#a33a2c" }}
      >
        {pending ? "Deleting…" : "Delete"}
      </button>
      <EmployeeFormStatus state={state} />
    </form>
  );
}

export function EmployeeResetPasswordForm({
  employee,
}: {
  employee: Pick<EmployeeAccount, "id" | "email">;
}) {
  const [state, action, pending] = useActionState(resetEmployeePasswordAction, initial);
  return (
    <details>
      <summary className="admin-text-link" style={{ cursor: "pointer" }}>
        Reset password
      </summary>
      <form action={action} className="admin-row-actions" style={{ marginTop: "0.5rem", flexWrap: "wrap" }}>
        <input type="hidden" name="employeeId" value={employee.id} />
        <input
          className="admin-input"
          name="password"
          type="password"
          autoComplete="new-password"
          minLength={12}
          maxLength={128}
          required
          aria-label={`New password for ${employee.email}`}
          placeholder="New password (12+ chars)"
          style={{ maxWidth: "220px" }}
        />
        <button type="submit" className="admin-button admin-button--small" disabled={pending}>
          {pending ? "Saving…" : "Update"}
        </button>
        <EmployeeFormStatus state={state} />
      </form>
    </details>
  );
}
