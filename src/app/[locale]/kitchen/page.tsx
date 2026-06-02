import { KitchenBoard } from "@/components/kitchen";

export default function KitchenPage({ params, searchParams }: { params: { locale: string }; searchParams: { restaurantSlug?: string } }) {
  return <KitchenBoard locale={params.locale} restaurantSlug={searchParams.restaurantSlug} />;
}
