import { StaffOrdersBoard } from "@/components/staff";

export default function StaffOrderDetailPage({
  params,
  searchParams
}: {
  params: { locale: string; orderId: string };
  searchParams: { restaurantSlug?: string };
}) {
  return <StaffOrdersBoard focusOrderId={params.orderId} locale={params.locale} restaurantSlug={searchParams.restaurantSlug} />;
}
