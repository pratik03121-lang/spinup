import { requireEmployee } from "@/lib/employee/auth";

export default async function EmployeeProfilePage() {
  const employee = await requireEmployee();
  return (
    <>
      <h1>My profile</h1>
      <p>{employee.email}</p>
    </>
  );
}
