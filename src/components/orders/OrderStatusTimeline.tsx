import { formatOrderStatus } from "@/lib/format";

const statusSteps = ["SUBMITTED", "ACCEPTED", "PREPARING", "READY", "SERVED"] as const;

export function OrderStatusTimeline({ status, locale }: { status: string; locale: string }) {
  const activeIndex = statusSteps.findIndex((step) => step === status);
  return (
    <div className="timeline">
      {statusSteps.map((step, index) => (
        <div className={`timeline-step ${index <= activeIndex ? "timeline-step-active" : ""}`} key={step}>
          {formatOrderStatus(step, locale)}
        </div>
      ))}
      {status === "REJECTED" || status === "CANCELLED" ? (
        <div className="timeline-step timeline-step-active">{formatOrderStatus(status, locale)}</div>
      ) : null}
    </div>
  );
}
