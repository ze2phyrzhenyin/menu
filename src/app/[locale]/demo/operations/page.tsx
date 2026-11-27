import { DemoOperations } from "@/components/demo/DemoOperations";

export default function DemoOperationsPage({ params }: { params: { locale: string } }) {
  return <DemoOperations locale={params.locale} />;
}
