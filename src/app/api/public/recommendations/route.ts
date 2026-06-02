import { handleRouteError, ok } from "@/server/http";
import { recommendationRequestSchema } from "@/server/schemas/recommendation.schema";
import { createStructuredRecommendations } from "@/server/services/recommendation.service";

export async function POST(request: Request) {
  try {
    const body = recommendationRequestSchema.parse(await request.json());
    return ok(await createStructuredRecommendations(body));
  } catch (error) {
    return handleRouteError(error);
  }
}
