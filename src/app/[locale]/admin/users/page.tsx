import { AdminDashboard } from "@/components/admin";

export default function AdminUsersPage({ params }: { params: { locale: string } }) {
  return <AdminDashboard initialSection="users" locale={params.locale} />;
}
