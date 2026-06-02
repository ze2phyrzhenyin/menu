import { LoginForm } from "@/components/auth";
import { opsT } from "@/i18n/ops";

export default function KitchenLoginPage({ params, searchParams }: { params: { locale: string }; searchParams: { restaurantSlug?: string } }) {
  const restaurantQuery = searchParams.restaurantSlug ? `?restaurantSlug=${encodeURIComponent(searchParams.restaurantSlug)}` : "";
  return (
    <main className="ops-page">
      <LoginForm
        defaultEmail={searchParams.restaurantSlug === "au-gascon" ? "au-kitchen@example.invalid" : "kitchen@example.invalid"}
        locale={params.locale}
        redirectTo={`/${params.locale}/kitchen${restaurantQuery}`}
        title={opsT(params.locale, "kitchenLogin")}
      />
    </main>
  );
}
