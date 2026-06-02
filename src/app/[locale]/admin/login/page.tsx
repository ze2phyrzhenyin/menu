import { LoginForm } from "@/components/auth";
import { opsT } from "@/i18n/ops";

export default function AdminLoginPage({ params, searchParams }: { params: { locale: string }; searchParams: { restaurantSlug?: string } }) {
  const restaurantQuery = searchParams.restaurantSlug ? `?restaurantSlug=${encodeURIComponent(searchParams.restaurantSlug)}` : "";
  return (
    <main className="ops-page">
      <LoginForm
        defaultEmail={searchParams.restaurantSlug === "au-gascon" ? "au-owner@example.invalid" : "owner@example.invalid"}
        locale={params.locale}
        redirectTo={`/${params.locale}/admin${restaurantQuery}`}
        title={opsT(params.locale, "adminLogin")}
      />
    </main>
  );
}
