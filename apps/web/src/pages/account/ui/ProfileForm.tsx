'use client';

import { updateMeRequestSchema, type MeResponse } from '@foodtaste/contracts';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { useSession } from '../../../entities/session';
import { api } from '../../../shared/api';
import { routing } from '../../../shared/config';
import { useRouter } from '../../../shared/i18n';
import { useForm, useHydrated } from '../../../shared/lib';
import { FormAlert, styles, SubmitButton, TextArea, TextField } from '../../../shared/ui';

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
    <section className={styles.section}>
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
        <fieldset className={styles.field}>
          <legend>{t('language')}</legend>
          {routing.locales.map((value) => (
            <label key={value} className={styles.row} lang={value}>
              <input type="radio" name="locale" value={value} defaultChecked={me.locale === value} />
              {languages[value]}
            </label>
          ))}
        </fieldset>
        <fieldset className={styles.field}>
          <legend>{t('visibility')}</legend>
          {(['public', 'private'] as const).map((value) => (
            <label key={value} className={styles.row}>
              <input
                type="radio"
                name="visibility"
                value={value}
                defaultChecked={me.isPrivate === (value === 'private')}
              />
              {t(value)}
            </label>
          ))}
        </fieldset>
        <SubmitButton pending={pending} ready={ready}>
          {t('save')}
        </SubmitButton>
        <p className={saved ? styles.notice : undefined} role="status">
          {saved && t('saved')}
        </p>
      </form>
    </section>
  );
}
