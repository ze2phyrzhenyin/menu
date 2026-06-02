import { buildStructuredRecommendation } from "@/lib/recommendations";
import { findOpenTableSessionForRecommendation } from "@/server/repositories/recommendation.repository";
import { getPublicMenu } from "@/server/services/menu.service";
import { recordRecommendationAudit } from "@/server/services/recommendation-audit.service";
import type { RecommendationRequestInput } from "@/server/schemas/recommendation.schema";
import type { RecommendationResponseDTO } from "@/types/recommendation";

export async function createStructuredRecommendations(input: RecommendationRequestInput): Promise<RecommendationResponseDTO> {
  const menu = await getPublicMenu(input.restaurantSlug, input.locale);
  const recommendation = buildStructuredRecommendation(menu, input);
  const tableSession = await findOpenTableSessionForRecommendation({
    restaurantId: menu.restaurant.id,
    sessionToken: input.sessionToken
  });
  await recordRecommendationAudit({
    restaurantId: menu.restaurant.id,
    tableSessionId: tableSession?.id ?? null,
    criteria: recommendation.criteria,
    plans: recommendation.plans
  });
  return recommendation;
}
