import {
  EmployeeAccessForm,
  EmployeeAccountForm,
  EmployeeDeleteForm,
  EmployeeEditForm,
  EmployeeResetPasswordForm,
} from "@/components/admin/employee-account-form";
import { readClientAccounts } from "@/lib/client/store";
import { databaseSetup, needsClientDatabase } from "@/lib/client/postgres";
import { employeeSessionConfigured } from "@/lib/employee/auth";
import { readEmployeeAccounts } from "@/lib/employee/store";

export const dynamic = "force-dynamic";
export const metadata = { title: "Employees" };

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

export default async function AdminEmployeesPage() {
  const [employees, clients] = await Promise.all([
    readEmployeeAccounts(),
    readClientAccounts(),
  ]);
  const clientsByEmployee = new Map<string, number>();
  for (const client of clients) {
    if (client.employeeId) {
      clientsByEmployee.set(client.employeeId, (clientsByEmployee.get(client.employeeId) ?? 0) + 1);
    }
  }

  return (
    <div className="admin-page">
      <header className="admin-page__head">
        <div>
          <p className="admin-eyebrow">Access management</p>
          <h1 className="admin-title">Employees</h1>
          <p className="admin-subtitle">
            Create and disable employee sales accounts. Employees cannot create or manage other employees.
          </p>
        </div>
      </header>

      {needsClientDatabase && (
        <p className="admin-alert admin-alert--error" role="alert">{databaseSetup}</p>
      )}
      {!employeeSessionConfigured() && (
        <p className="admin-alert admin-alert--error" role="alert">
          Set EMPLOYEE_SESSION_SECRET before creating or enabling employee accounts.
        </p>
      )}

      <section className="admin-panel">
        <div className="admin-panel__head">
          <div>
            <h2>Employee accounts</h2>
            <p>{employees.length} total · {employees.filter((employee) => employee.isActive).length} active</p>
          </div>
        </div>
        {employees.length === 0 ? (
          <p className="admin-empty">No employee accounts have been created.</p>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th scope="col">Employee</th>
                  <th scope="col">Phone</th>
                  <th scope="col">Clients</th>
                  <th scope="col">Access</th>
                  <th scope="col">Created</th>
                  <th scope="col"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {employees.map((employee) => {
                  const fullName = [employee.firstName, employee.lastName].filter(Boolean).join(" ").trim();
                  return (
                  <tr key={employee.id}>
                    <td data-label="Employee">
                      <strong className="admin-table__strong">{fullName || employee.email}</strong>
                      <span className="admin-table__sub">{employee.email}</span>
                    </td>
                    <td data-label="Phone">{employee.phone || <span className="admin-muted">—</span>}</td>
                    <td data-label="Clients">{clientsByEmployee.get(employee.id) ?? 0}</td>
                    <td data-label="Access">
                      <span className={`admin-pill admin-pill--${employee.isActive ? "published" : "archived"}`}>
                        {employee.isActive ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td data-label="Created">{formatDate(employee.createdAt)}</td>
                    <td className="admin-table__actions" data-label="Actions">
                      <EmployeeEditForm
                        employee={{
                          id: employee.id,
                          firstName: employee.firstName,
                          lastName: employee.lastName,
                          phone: employee.phone,
                          email: employee.email,
                          permissions: employee.permissions,
                        }}
                      />
                      <EmployeeAccessForm
                        employee={{ id: employee.id, email: employee.email, isActive: employee.isActive }}
                      />
                      <EmployeeResetPasswordForm
                        employee={{ id: employee.id, email: employee.email }}
                      />
                      <EmployeeDeleteForm
                        employee={{ id: employee.id, email: employee.email }}
                      />
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {!needsClientDatabase && employeeSessionConfigured() && (
        <section className="admin-panel">
          <EmployeeAccountForm />
        </section>
      )}
    </div>
  );
}
