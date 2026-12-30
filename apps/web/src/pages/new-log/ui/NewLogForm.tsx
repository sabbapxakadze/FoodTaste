'use client';

import type { Branch, DishSummary } from '@foodtaste/contracts';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useId, useState } from 'react';
import {
  FailedPhotos,
  formStyles,
  LOG_FIELDS,
  LogFields,
  newLogSchema,
  PhotoPicker,
  readNewLog,
  uploadPhotos,
  type FailedPhoto,
} from '../../../entities/log';
import { SignedInOnly } from '../../../entities/session';
import { api } from '../../../shared/api';
import { Link, useRouter } from '../../../shared/i18n';
import { localAddress, localName, useForm, useHydrated } from '../../../shared/lib';
import { FormAlert, SelectField, styles, SubmitButton } from '../../../shared/ui';

interface Props {
  place: string;
  closed: boolean;
  branches: (Branch & { currency?: string })[];
  dishes: DishSummary[];
  dish?: string;
}

/**
 * What was typed before leaving to add a dish. Kept in memory only, never in browser storage,
 * so reloading the page drops it.
 */
let draft: { place: string; fields: [string, string][]; files: File[]; branchId: string } | undefined;

export function NewLogForm(props: Props) {
  const next = `/log/new?place=${props.place}`;
  return (
    <SignedInOnly next={props.dish ? `${next}&dish=${props.dish}` : next}>
      <Form {...props} />
    </SignedInOnly>
  );
}

function Form({ place, closed, branches, dishes, dish }: Props) {
  const t = useTranslations('NewLog');
  const tPhotos = useTranslations('Photos');
  const tPlaces = useTranslations('Places');
  const locale = useLocale();
  const router = useRouter();
  const ready = useHydrated();
  const [restored] = useState(() => (draft?.place === place ? draft : undefined));
  // useForm holds the ref of the form, so it is found by its id here.
  const formId = useId();
  const [files, setFiles] = useState<File[]>(restored?.files ?? []);
  const [uploading, setUploading] = useState(0);
  const [saved, setSaved] = useState<{ id: string; failed: FailedPhoto[] }>();
  // Stays true while the next page loads, so that a second press cannot add a second log.
  const [done, setDone] = useState(false);
  // With one branch there is nothing to choose.
  const [branchId, setBranchId] = useState(
    restored?.branchId || (branches.length === 1 ? branches[0]!.id : ''),
  );
  const currency = (branches.find((b) => b.id === branchId) ?? branches[0])?.currency;

  useEffect(() => {
    for (const [name, value] of restored?.fields ?? []) {
      const form = document.getElementById(formId) as HTMLFormElement | null;
      const field = form?.elements.namedItem(name);
      // A group of radio buttons takes a value the same way one field does.
      if (field && 'value' in field) field.value = value;
    }
    draft = undefined;
  }, [restored, formId]);

  function keepDraft() {
    const fields: [string, string][] = [];
    for (const [name, value] of new FormData(document.getElementById(formId) as HTMLFormElement)) {
      // The dish comes from the address, and the branch is kept on its own.
      if (typeof value === 'string' && !['dishSlug', 'branchId'].includes(name)) {
        fields.push([name, value]);
      }
    }
    draft = { place, fields, files, branchId };
  }

  const { formProps, errors, pending } = useForm({
    schema: newLogSchema,
    read: (data) => readNewLog(data, branchId),
    send: async (input) => {
      const { id } = await api.createLog(input);
      setDone(true);
      const failed = await uploadPhotos(files, (file) => api.addLogPhoto(id, file), setUploading);
      if (failed.length > 0) {
        setSaved({ id, failed });
      } else {
        router.replace(`/logs/${id}`);
      }
      // Drops pages kept in the browser, whose scores and reviews are now old.
      router.refresh();
    },
  });

  if (saved) return <FailedPhotos logId={saved.id} failed={saved.failed} />;

  return (
    <form {...formProps} id={formId} className={formStyles.form}>
      <FormAlert errors={errors} fields={[...LOG_FIELDS, 'branchId']} />
      <LogFields
        errors={errors}
        currency={currency}
        before={
          <div className={styles.stack}>
            {branches.length > 1 && (
              <SelectField
                label={t('branch')}
                name="branchId"
                value={branchId}
                onChange={(event) => setBranchId(event.target.value)}
                error={errors.fields.branchId}
              >
                <option value="">{t('chooseBranch')}</option>
                {branches.map((branch) => (
                  <option key={branch.id} value={branch.id}>
                    {localAddress(branch, locale).text ||
                      `${branch.lat.toFixed(4)}, ${branch.lng.toFixed(4)}`}
                    {branch.status === 'closed' && ` (${tPlaces('closed')})`}
                  </option>
                ))}
              </SelectField>
            )}
            <SelectField label={t('dish')} name="dishSlug" defaultValue={dish ?? ''}>
              <option value="">{t('wholePlace')}</option>
              {dishes.map((entry) => (
                <option key={entry.slug} value={entry.slug}>
                  {localName(entry, locale).text}
                </option>
              ))}
            </SelectField>
            {!closed && (
              <Link
                className={styles.link}
                href={`/places/${place}/dishes/new?from=log`}
                onClick={keepDraft}
              >
                {t('addDish')}
              </Link>
            )}
          </div>
        }
        photos={<PhotoPicker files={files} onChange={setFiles} />}
      />
      <div className={formStyles.save}>
        <p className={styles.hint} role="status">
          {pending &&
            uploading > 0 &&
            tPhotos('uploading', { number: uploading, total: files.length })}
        </p>
        <SubmitButton pending={pending || done} ready={ready}>
          {t('submit')}
        </SubmitButton>
      </div>
    </form>
  );
}
