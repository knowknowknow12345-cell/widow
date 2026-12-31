import { Stage03Director } from './Stage03Director';
import { Stage04Director } from './Stage04Director';

/** The story layer of a selectable stage. */
export type RouteDirector = Stage03Director | Stage04Director;
export const isRouteDirector = (d: unknown): d is RouteDirector => d instanceof Stage03Director || d instanceof Stage04Director;
