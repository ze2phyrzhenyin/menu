import { AdminMenuItemEditor } from "@/components/admin";

export default function EditMenuItemPage({ params }: { params: { itemId: string; locale: string } }) {
  return <AdminMenuItemEditor itemId={params.itemId} locale={params.locale} />;
}
