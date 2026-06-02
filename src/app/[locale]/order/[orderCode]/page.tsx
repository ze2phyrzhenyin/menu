import { OrderStatusExperience } from "@/components/orders";

export default function OrderStatusPage({ params }: { params: { orderCode: string; locale: string } }) {
  return <OrderStatusExperience locale={params.locale} orderCode={params.orderCode} />;
}
