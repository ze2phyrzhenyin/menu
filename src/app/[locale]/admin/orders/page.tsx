import { AdminDashboard } from "@/components/admin";

export default function AdminOrdersPage({ params }: { params: { locale: string } }) {
  return <AdminDashboard initialSection="orders" locale={params.locale} />;
}
