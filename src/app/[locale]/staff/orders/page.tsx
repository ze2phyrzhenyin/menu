import { StaffOrdersBoard } from "@/components/staff";

export default function StaffOrdersPage({ params, searchParams }: { params: { locale: string }; searchParams: { restaurantSlug?: string } }) {
  return <StaffOrdersBoard locale={params.locale} restaurantSlug={searchParams.restaurantSlug} />;
}
