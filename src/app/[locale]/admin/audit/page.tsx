import { AdminDashboard } from "@/components/admin";

export default function AdminAuditPage({ params }: { params: { locale: string } }) {
  return <AdminDashboard initialSection="audit" locale={params.locale} />;
}
