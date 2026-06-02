import { AdminDashboard } from "@/components/admin";

export default function AdminRecommendationsPage({ params }: { params: { locale: string } }) {
  return <AdminDashboard initialSection="recommendations" locale={params.locale} />;
}
