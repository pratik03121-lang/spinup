import type { ReactNode } from "react";
import "./client.css";

export const metadata = {
  title: {
    default: "Client portal",
    template: "%s | Client portal",
  },
  robots: { index: false, follow: false },
};

export default function ClientLayout({ children }: { children: ReactNode }) {
  return <div className="client-app">{children}</div>;
}
