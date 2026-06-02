import { MenuPublishGatePanel } from "@/components/admin";

export default function MenuPublishGatePage({ searchParams }: { searchParams: { restaurantSlug?: string } }) {
  return <MenuPublishGatePanel restaurantSlug={searchParams.restaurantSlug ?? "demo-bistro"} />;
}
