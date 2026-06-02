import { AdminDashboard } from "@/components/admin";

export default function AdminQRCodesPage({ params }: { params: { locale: string } }) {
  return <AdminDashboard initialSection="qrcodes" locale={params.locale} />;
}
