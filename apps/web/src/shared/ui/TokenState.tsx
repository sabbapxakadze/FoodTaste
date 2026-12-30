import type { ReactNode } from 'react';
import { Icon } from './Icon';
import own from './TokenState.module.css';
import styles from './ui.module.css';

/**
 * For screens opened from a link that carries a token: a skeleton while it is being read
 * (`undefined`), a way on when there is none (`null`), else the form.
 */
export function TokenState({
  token,
  missing,
  action,
  children,
}: {
  token: string | null | undefined;
  missing: string;
  action: ReactNode;
  children: ReactNode;
}) {
  if (token === undefined) {
    return (
      <div className={styles.skeleton} aria-hidden="true">
        <span />
        <span />
        <span />
      </div>
    );
  }
  if (token === null) {
    return (
      <div className={own.missing}>
        <Icon name="link" className={own.icon} />
        <p>{missing}</p>
        {action}
      </div>
    );
  }
  return children;
}
