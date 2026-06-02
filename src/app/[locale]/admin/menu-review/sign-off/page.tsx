import { MenuReviewSignOffSummary } from "@/components/admin";

export default function MenuReviewSignOffPage({ searchParams }: { searchParams: { restaurantSlug?: string } }) {
  return <MenuReviewSignOffSummary restaurantSlug={searchParams.restaurantSlug ?? "demo-bistro"} />;
}
