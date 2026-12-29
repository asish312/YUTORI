import { createGateway } from '../platform/gateway.mjs';
import { todayRoutes } from '../modules/today/index.mjs';
import { captureRoutes } from '../modules/capture/index.mjs';
import { commitmentRoutes } from '../modules/commitments/index.mjs';
import { intelligenceRoutes } from '../modules/intelligence/index.mjs';
import { inboxRoutes } from '../modules/inbox/index.mjs';
import { observatoryRoutes } from '../modules/observatory/index.mjs';
/** @typedef {{today:import('../modules/today/index.mjs').TodayPort, capture:import('../modules/capture/index.mjs').CapturePort, commitments:import('../modules/commitments/index.mjs').CommitmentsPort, intelligence:import('../modules/intelligence/index.mjs').IntelligencePort, inbox:import('../modules/inbox/index.mjs').InboxPort, observatory:import('../modules/observatory/index.mjs').ObservatoryPort, guard:import('../platform/gateway.mjs').Guard}} Dependencies */
/** @param {Dependencies} deps */
export function createApplication(deps) {
  return createGateway(
    {
      ...todayRoutes(deps.today),
      ...captureRoutes(deps.capture),
      ...commitmentRoutes(deps.commitments),
      ...intelligenceRoutes(deps.intelligence),
      ...inboxRoutes(deps.inbox),
      ...observatoryRoutes(deps.observatory)
    },
    deps.guard
  );
}
