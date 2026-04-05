import { redirect } from "next/navigation";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Redirect /super-admin to /super-admin/dashboard
  return children;
}
