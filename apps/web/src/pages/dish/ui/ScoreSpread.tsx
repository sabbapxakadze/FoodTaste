import own from './DishPage.module.css';

/**
 * How many people gave each score from 1 to 10. Drawn in SVG, because the script policy
 * forbids style attributes and these heights come from data.
 */
export function ScoreSpread({
  spread,
  label,
}: {
  spread: number[];
  label: (score: number, count: number) => string;
}) {
  const most = Math.max(...spread, 1);
  return (
    <figure className={own.spread}>
      <svg className={own.bars} viewBox="0 0 100 40" preserveAspectRatio="none" role="list">
        {spread.map((count, index) => {
          // An empty score keeps a thin foot, so the scale stays readable.
          const height = count === 0 ? 1 : (count / most) * 40;
          return (
            <rect
              key={index}
              className={count === 0 ? own.barEmpty : own.bar}
              x={index * 10 + 1}
              y={40 - height}
              width={8}
              height={height}
              role="listitem"
              aria-label={label(index + 1, count)}
            >
              <title>{label(index + 1, count)}</title>
            </rect>
          );
        })}
      </svg>
      <div className={own.scale} aria-hidden="true">
        {spread.map((_, index) => (
          <span key={index}>{index + 1}</span>
        ))}
      </div>
    </figure>
  );
}
