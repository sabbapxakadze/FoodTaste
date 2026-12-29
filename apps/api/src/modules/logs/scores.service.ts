import { Injectable } from '@nestjs/common';
import type { PlaceScores, Score } from '@foodtaste/contracts';
import type { Executor } from '../../infra/database.js';
import { LogsRepository } from './logs.repository.js';
import { ScoresRepository, type ScoreTarget } from './scores.repository.js';

/** `m` in the formula of docs/database.md: how many ratings it takes to trust an average. */
const WEIGHT = 5;
const SHOWN_FROM = 3;

/** A log with a dish counts for the dish; without one, for the place. */
export const targetOf = (log: { placeId: string; dishId: string | null }): ScoreTarget =>
  log.dishId ? { kind: 'dish', id: log.dishId } : { kind: 'place', id: log.placeId };

export function scoreView(row: { raters: number; average: number } | undefined): Score {
  const raters = row?.raters ?? 0;
  return {
    raters,
    average: row && raters >= SHOWN_FROM ? Math.round(row.average * 100) / 100 : null,
  };
}

@Injectable()
export class ScoresService {
  constructor(
    private readonly repository: ScoresRepository,
    private readonly logs: LogsRepository,
  ) {}

  /** Call in the transaction that changed the logs, after the change. */
  async recalculate(targets: ScoreTarget[], tx: Executor) {
    const byKey = new Map(targets.map((target) => [`score:${target.kind}:${target.id}`, target]));
    // Always locked in the same order, so two transactions cannot wait for each other.
    for (const key of [...byKey.keys()].sort()) {
      // One at a time per dish or place. Whoever waited then sees what the other one saved.
      await this.logs.lock(key, tx);
      const target = byKey.get(key)!;
      const { raters, average } = await this.repository.count(target, tx);
      if (raters === 0) {
        await this.repository.remove(target, tx);
        continue;
      }
      const others = await this.repository.others(target, tx);
      const overall = (others.sum + average) / (others.count + 1);
      const score = (raters * average + WEIGHT * overall) / (raters + WEIGHT);
      await this.repository.save(target, { raters, average, score }, tx);
    }
  }

  async ofPlace(placeId: string, dishes: { id: string; slug: string }[]): Promise<PlaceScores> {
    const [place, rows] = await Promise.all([
      this.repository.ofPlace(placeId),
      this.repository.ofDishes(dishes.map((dish) => dish.id)),
    ]);
    const byDish = new Map(rows.map((row) => [row.dishId, row]));
    return {
      place: scoreView(place),
      dishes: dishes
        .filter((dish) => byDish.has(dish.id))
        .map((dish) => ({ slug: dish.slug, score: scoreView(byDish.get(dish.id)) })),
    };
  }
}
