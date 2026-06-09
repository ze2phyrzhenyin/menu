import { formatOrderStatus } from "@/lib/format";

const statusSteps = ["SUBMITTED", "ACCEPTED", "PREPARING", "READY", "SERVED"] as const;

export function OrderStatusTimeline({ status, locale }: { status: string; locale: string }) {
  const activeIndex = statusSteps.findIndex((step) => step === status);
  return (
    <div className="timeline">
      {statusSteps.map((step, index) => {
        const isReached = index <= activeIndex;
        const isCurrent = index === activeIndex;
        return (
          <div
            className={`timeline-step ${isReached ? "timeline-step-active" : ""} ${isCurrent ? "timeline-step-current" : ""}`}
            key={step}
          >
            {formatOrderStatus(step, locale)}
          </div>
        );
      })}
      {status === "REJECTED" || status === "CANCELLED" ? (
        <div className="timeline-step timeline-step-active timeline-step-current">{formatOrderStatus(status, locale)}</div>
      ) : null}
    </div>
  );
}
