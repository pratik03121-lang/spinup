import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./employee.css";

export const metadata: Metadata = {
  title: {
    default: "Employee workspace",
    template: "%s | SPINUP Employee",
  },
  robots: { index: false, follow: false },
};

export default function EmployeeRootLayout({ children }: { children: ReactNode }) {
  return <div className="employee-app">{children}</div>;
}
