import { AdminDashboard } from "@/components/admin";

export default function AdminCategoriesPage({ params }: { params: { locale: string } }) {
  return <AdminDashboard initialSection="categories" locale={params.locale} />;
}
