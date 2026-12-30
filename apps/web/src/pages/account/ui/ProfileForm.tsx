'use client';

import { updateMeRequestSchema, type MeResponse } from '@foodtaste/contracts';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { useSession } from '../../../entities/session';
import { api } from '../../../shared/api';
import { routing } from '../../../shared/config';
import { useRouter } from '../../../shared/i18n';
import { useForm, useHydrated } from '../../../shared/lib';
import {
  ChoiceField,
  FormAlert,
  Icon,
  styles,
  SubmitButton,
  TextArea,
  TextField,
} from '../../../shared/ui';
import own from './Account.module.css';

// Each language is written in itself, so it is not translated.
const languages = { ka: 'ქართული', en: 'English' } as const;
const FIELDS = ['displayName', 'bio'];

export function ProfileForm({ me }: { me: MeResponse }) {
  const t = useTranslations('Profile');
  const locale = useLocale();
  const router = useRouter();
  const { setMe } = useSession();
  const ready = useHydrated();
  const [saved, setSaved] = useState(false);
  const { formProps, errors, pending } = useForm({
    schema: updateMeRequestSchema,
    read: (data) => ({
      displayName: data.get('displayName'),
      bio: data.get('bio'),
      locale: data.get('locale'),
      isPrivate: data.get('visibility') === 'private',
    }),
    send: async (input) => {
      setSaved(false);
      const updated = await api.updateMe(input);
      setMe(updated);
      setSaved(true);
      // A newly chosen language applies to this page right away.
      if (input.locale && input.locale !== locale) {
        router.replace('/account', { locale: input.locale });
      }
    },
  });

  return (
    <section className={own.section}>
      <h2 className={styles.heading}>{t('title')}</h2>
      <form {...formProps} className={styles.stack} onChange={() => setSaved(false)}>
        <FormAlert errors={errors} fields={FIELDS} />
        <TextField
          label={t('displayName')}
          name="displayName"
          defaultValue={me.displayName}
          autoComplete="name"
          maxLength={60}
          required
          error={errors.fields.displayName}
        />
        <TextArea
          label={t('bio')}
          name="bio"
          defaultValue={me.bio}
          maxLength={500}
          error={errors.fields.bio}
        />
        <ChoiceField
          label={t('language')}
          name="locale"
          defaultValue={me.locale}
          options={routing.locales.map((value) => ({ value, label: languages[value], lang: value }))}
        />
        <ChoiceField
          label={t('visibility')}
          name="visibility"
          defaultValue={me.isPrivate ? 'private' : 'public'}
          options={(['public', 'private'] as const).map((value) => ({ value, label: t(value) }))}
          stacked
        />
        <div className={styles.actions}>
          <SubmitButton pending={pending} ready={ready}>
            {t('save')}
          </SubmitButton>
          <p className={saved ? own.done : own.quietStatus} role="status">
            {saved && (
              <>
                <Icon name="check" />
                {t('saved')}
              </>
            )}
          </p>
        </div>
      </form>
    </section>
  );
}
