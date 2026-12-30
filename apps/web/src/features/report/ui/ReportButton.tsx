'use client';

import {
  createReportRequestSchema,
  reportReasonSchema,
  type ReportTarget,
} from '@foodtaste/contracts';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { useSession } from '../../../entities/session';
import { api } from '../../../shared/api';
import { optionalText, useForm, useHydrated } from '../../../shared/lib';
import { FormAlert, SelectField, styles, SubmitButton, TextArea } from '../../../shared/ui';
import own from './ReportButton.module.css';

interface Props {
  type: ReportTarget;
  /** A log or photo id, a place slug or a username. */
  target: string;
  /** Whose content it is, so that nobody is offered to report their own. */
  owner?: string;
}

/** For signed-in people. A quiet text button first, the form once it is pressed. */
export function ReportButton({ type, target, owner }: Props) {
  const t = useTranslations('Report');
  const session = useSession();
  const [state, setState] = useState<'closed' | 'open' | 'sent'>('closed');

  if (session.status !== 'signed-in' || session.me.username === owner) return null;

  if (state === 'sent') {
    return (
      <p className={styles.notice} role="status">
        {t('sent')}
      </p>
    );
  }
  if (state === 'closed') {
    return (
      <button
        type="button"
        className={styles.quiet}
        onClick={() => setState('open')}
      >
        {t(`open.${type}`)}
      </button>
    );
  }
  return (
    <ReportForm
      type={type}
      target={target}
      onSent={() => setState('sent')}
      onCancel={() => setState('closed')}
    />
  );
}

function ReportForm({
  type,
  target,
  onSent,
  onCancel,
}: {
  type: ReportTarget;
  target: string;
  onSent: () => void;
  onCancel: () => void;
}) {
  const t = useTranslations('Report');
  const ready = useHydrated();
  const reason = useRef<HTMLDivElement>(null);
  const { formProps, errors, pending } = useForm({
    schema: createReportRequestSchema,
    read: (data) => ({
      targetType: type,
      target,
      reason: data.get('reason'),
      note: optionalText(data.get('note'))?.replace(/\r\n/g, '\n'),
    }),
    send: async (input) => {
      await api.report(input);
      onSent();
    },
  });

  useEffect(() => reason.current?.querySelector('select')?.focus(), []);

  // "Not their own photo" makes no sense for a place or a person.
  const reasons = reportReasonSchema.options.filter(
    (value) => value !== 'not_own_photo' || type === 'log' || type === 'photo',
  );

  return (
    <form {...formProps} className={own.form} aria-label={t(`open.${type}`)}>
      <p className={own.title} aria-hidden="true">
        {t(`open.${type}`)}
      </p>
      <FormAlert errors={errors} fields={['reason', 'note']} />
      <div ref={reason}>
        <SelectField label={t('reason')} name="reason" error={errors.fields.reason}>
          <option value="">{t('choose')}</option>
          {reasons.map((value) => (
            <option key={value} value={value}>
              {t(`reasons.${value}`)}
            </option>
          ))}
        </SelectField>
      </div>
      <TextArea label={t('note')} name="note" maxLength={500} error={errors.fields.note} />
      <div className={own.actions}>
        <SubmitButton pending={pending} ready={ready}>
          {t('send')}
        </SubmitButton>
        <button type="button" className={styles.secondary} disabled={pending} onClick={onCancel}>
          {t('cancel')}
        </button>
      </div>
    </form>
  );
}
