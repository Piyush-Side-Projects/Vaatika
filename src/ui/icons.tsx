import {
  Droplets,
  FlaskConical,
  Scissors,
  SprayCan,
  Shovel,
  ShoppingBasket,
  Bug,
  Ruler,
  NotebookPen,
  type LucideIcon,
} from 'lucide-react';

export const ACTIVITIES = ['Water', 'Fertilize', 'Spray', 'Prune', 'Repot'] as const;
export type Activity = (typeof ACTIVITIES)[number];

export const activityIcon: Record<string, LucideIcon> = {
  Water: Droplets,
  Fertilize: FlaskConical,
  Spray: SprayCan,
  Prune: Scissors,
  Repot: Shovel,
  Harvest: ShoppingBasket,
  Pest: Bug,
  Growth: Ruler,
  Diary: NotebookPen,
};
export const activityLabel: Record<string, string> = {
  Water: 'Watered',
  Fertilize: 'Fed',
  Spray: 'Sprayed',
  Prune: 'Pruned',
  Repot: 'Repotted',
  Harvest: 'Harvested',
  Pest: 'Pest noted',
  Growth: 'Measured',
  Diary: 'Note',
};
export const actClass = (a: string) => `act-${a.toLowerCase()}`;

export function ActivityIcon({ activity }: { activity: string }) {
  const Icon = activityIcon[activity] || Droplets;
  return (
    <span className={`act-icon ${actClass(activity)}`} aria-hidden="true">
      <Icon />
    </span>
  );
}
