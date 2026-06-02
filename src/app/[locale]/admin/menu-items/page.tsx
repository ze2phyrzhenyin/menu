import { AdminDashboard } from "@/components/admin";

export default function AdminMenuItemsPage({ params }: { params: { locale: string } }) {
  return <AdminDashboard initialSection="menu" locale={params.locale} />;
}
