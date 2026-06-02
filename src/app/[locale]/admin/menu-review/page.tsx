import { AdminDashboard } from "@/components/admin";

export default function AdminMenuReviewPage({
  params,
  searchParams
}: {
  params: { locale: string };
  searchParams: { restaurantSlug?: string };
}) {
  return <AdminDashboard initialSection="menu-review" locale={params.locale} restaurantSlug={searchParams.restaurantSlug ?? "demo-bistro"} />;
}
