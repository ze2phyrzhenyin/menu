import { AdminDashboard } from "@/components/admin";

export default function AdminPage({ params }: { params: { locale: string } }) {
  return <AdminDashboard initialSection="overview" locale={params.locale} />;
}
