import type { ReactNode } from 'react';
import { Link } from '../i18n';
import styles from './DishCard.module.css';

/** Cards side by side, as many as fit. */
export function CardGrid({ children }: { children: ReactNode }) {
  return <ul className={styles.grid}>{children}</ul>;
}

/**
 * A dish (or a place) as a picture with its name and score. The whole card is one link.
 * Without a picture it becomes a typographic card, never a fake photo.
 */
export function DishCard({
  href,
  title,
  subtitle,
  image,
  score,
  scoreNote,
  meta,
}: {
  href: string;
  title: ReactNode;
  subtitle?: ReactNode;
  image?: { src: string; alt: string };
  /** Already formatted, such as "8.7". Left out below 3 ratings. */
  score?: string;
  /** How many ratings stand behind it, in words. */
  scoreNote?: string;
  /** A price or a distance. */
  meta?: ReactNode;
}) {
  return (
    <li className={styles.card}>
      <Link className={image ? styles.pictured : styles.plain} href={href}>
        {image && <img className={styles.image} src={image.src} alt={image.alt} loading="lazy" />}
        <span className={styles.words}>
          <span className={styles.text}>
            <span className={styles.title}>{title}</span>
            {subtitle && <span className={styles.subtitle}>{subtitle}</span>}
          </span>
          {score && <span className={styles.score}>{score}</span>}
        </span>
        {(scoreNote || meta) && (
          <span className={styles.foot}>
            <span>{scoreNote}</span>
            <span>{meta}</span>
          </span>
        )}
      </Link>
    </li>
  );
}
