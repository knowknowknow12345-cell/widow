import type { RouteId } from '../story/Routes';
import { buildBiolabStage } from './BiolabStage';
import { buildFoundryStage } from './FoundryStage';
import type { StageData } from './StageData';

/** The maps of the selectable stages. A stage without a builder does not exist yet (`ROUTES[id].built` says the same). */
export const ROUTE_STAGES: Partial<Record<RouteId, () => StageData>> = { stage03: buildFoundryStage, stage04: buildBiolabStage };

const points = new Map<RouteId, readonly { id: string; label: string }[]>();

/** Checkpoints of a selectable stage in route order (read from its map once). */
export function routePoints(id: RouteId): readonly { id: string; label: string }[] {
  let p = points.get(id);
  if (!p) points.set(id, (p = (ROUTE_STAGES[id]?.().gimmicks ?? []).flatMap((s) => (s.kind === 'checkpoint' ? [{ id: s.id, label: s.label }] : []))));
  return p;
}
