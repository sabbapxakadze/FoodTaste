import type { Score } from '@foodtaste/contracts';
import { useFormatter, useTranslations } from 'next-intl';

/** The average once the API gives one (from 3 raters), else only how many rated. */
export function ScoreText({ score }: { score: Score | undefined }) {
  const t = useTranslations('Score');
  const format = useFormatter();
  const count = score?.raters ?? 0;

  if (!score || score.average === null) return <span>{t('count', { count })}</span>;
  const average = format.number(score.average, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
  return <span>{t('average', { average, count })}</span>;
}
