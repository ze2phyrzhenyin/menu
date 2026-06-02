import { LoginForm } from "@/components/auth";
import { opsT } from "@/i18n/ops";

export default function StaffLoginPage({ params, searchParams }: { params: { locale: string }; searchParams: { restaurantSlug?: string } }) {
  const restaurantQuery = searchParams.restaurantSlug ? `?restaurantSlug=${encodeURIComponent(searchParams.restaurantSlug)}` : "";
  return (
    <main className="ops-page">
      <LoginForm
        defaultEmail={searchParams.restaurantSlug === "au-gascon" ? "au-waiter@example.invalid" : "waiter@example.invalid"}
        locale={params.locale}
        redirectTo={`/${params.locale}/staff/orders${restaurantQuery}`}
        title={opsT(params.locale, "staffLogin")}
      />
    </main>
  );
}
