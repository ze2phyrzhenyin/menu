import { canManageMenu } from "@/lib/permissions";
import { requireAuthActor } from "@/server/auth/guards";
import { handleRouteError, ok } from "@/server/http";
import { recommendationResultFeedbackInputSchema } from "@/server/schemas/recommendation.schema";
import { DomainError } from "@/server/services/order.service";
import { setRecommendationResultFeedback } from "@/server/services/recommendation-feedback.service";

export async function PATCH(request: Request, { params }: { params: { resultId: string } }) {
  try {
    const actor = await requireAuthActor(request);
    if (!canManageMenu(actor.role)) throw new DomainError("FORBIDDEN", "Actor cannot update recommendation feedback");
    const body = recommendationResultFeedbackInputSchema.parse(await request.json());
    const feedback = await setRecommendationResultFeedback({
      resultId: params.resultId,
      actor,
      feedback: body
    });
    return ok({ feedback });
  } catch (error) {
    return handleRouteError(error);
  }
}
