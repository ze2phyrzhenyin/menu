import { AdminDashboard } from "@/components/admin";

export default function AdminTablesPage({ params }: { params: { locale: string } }) {
  return <AdminDashboard initialSection="tables" locale={params.locale} />;
}
