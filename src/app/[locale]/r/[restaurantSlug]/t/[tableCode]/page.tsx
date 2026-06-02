import { PublicMenuExperience } from "@/components/menu";

export default function TableMenuPage({ params }: { params: { locale: string; restaurantSlug: string; tableCode: string } }) {
  return <PublicMenuExperience locale={params.locale} restaurantSlug={params.restaurantSlug} tableCode={params.tableCode} />;
}
