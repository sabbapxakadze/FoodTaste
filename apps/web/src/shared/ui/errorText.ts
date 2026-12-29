'use client';

import { useTranslations } from 'next-intl';
import type { ApiErrorCode } from '../api';

/** A text for this field and reason, else for the reason, else a general one. */
export function useFieldErrorText() {
  const t = useTranslations('FieldErrors');
  return (field: string, code: string) => {
    const own = `${field}.${code}`;
    if (t.has(own)) return t(own);
    const common = `common.${code}`;
    return t.has(common) ? t(common) : t('common.invalid');
  };
}

export function useErrorText() {
  const t = useTranslations('Errors');
  return (code: ApiErrorCode) => t(code);
}
