'use client';

import { PHOTOS_PER_LOG, type Log } from '@foodtaste/contracts';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import {
  changedLogSchema,
  FailedPhotos,
  formStyles,
  LOG_FIELDS,
  LogFields,
  logStyles,
  PhotoPicker,
  readChangedLog,
  uploadPhotos,
  type FailedPhoto,
} from '../../../entities/log';
import { api, ApiError } from '../../../shared/api';
import { Link, useRouter } from '../../../shared/i18n';
import { useForm, useHydrated } from '../../../shared/lib';
import { FormAlert, Name, styles, SubmitButton } from '../../../shared/ui';

/** Nothing changes until "Save": removing a photo only marks it. */
export function EditLogForm({ log }: { log: Log }) {
  const t = useTranslations('EditLog');
  const tPhotos = useTranslations('Photos');
  const tCard = useTranslations('LogCard');
  const router = useRouter();
  const ready = useHydrated();
  const [removed, setRemoved] = useState<string[]>([]);
  const [files, setFiles] = useState<File[]>([]);
  const [uploading, setUploading] = useState(0);
  const [failed, setFailed] = useState<FailedPhoto[]>();
  const kept = log.photos.length - removed.length;

  const { formProps, errors, pending } = useForm({
    schema: changedLogSchema,
    read: readChangedLog,
    send: async (input) => {
      await api.updateLog(log.id, input);
      // Removed first, to make room for the new ones.
      for (const photoId of removed) {
        try {
          await api.deleteLogPhoto(log.id, photoId);
        } catch (error) {
          // Already gone, after an earlier try that stopped halfway.
          if (!(error instanceof ApiError) || error.code !== 'not_found') throw error;
        }
      }
      const lost = await uploadPhotos(files, (file) => api.addLogPhoto(log.id, file), setUploading);
      if (lost.length > 0) {
        setFailed(lost);
      } else {
        router.replace(`/logs/${log.id}`);
      }
      router.refresh();
    },
  });

  if (failed) return <FailedPhotos logId={log.id} failed={failed} />;

  const photos = (
    <div className={logStyles.picker}>
      {log.photos.length > 0 && (
        <ul className={logStyles.thumbs}>
          {log.photos.map((photo, index) => {
            const gone = removed.includes(photo.id);
            return (
              <li key={photo.id} className={logStyles.kept}>
                {gone ? (
                  <p className={logStyles.gone} role="status">
                    {tPhotos('willBeRemoved', { number: index + 1 })}
                  </p>
                ) : (
                  <img
                    className={logStyles.thumbImage}
                    src={api.photoUrl(photo.url)}
                    alt={tPhotos('current', { number: index + 1 })}
                  />
                )}
                <button
                  type="button"
                  className={styles.secondary}
                  aria-label={tPhotos(gone ? 'keepNumbered' : 'removeNumbered', {
                    number: index + 1,
                  })}
                  // Keeping it again is possible only while there is room.
                  disabled={pending || (gone && kept + files.length >= PHOTOS_PER_LOG)}
                  onClick={() =>
                    setRemoved(
                      gone ? removed.filter((id) => id !== photo.id) : [...removed, photo.id],
                    )
                  }
                >
                  {tPhotos(gone ? 'keep' : 'remove')}
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <PhotoPicker files={files} onChange={setFiles} taken={kept} />
    </div>
  );

  return (
    <>
      <p className={formStyles.subject}>
        <span className={formStyles.subjectName}>
          {log.dish ? <Name of={log.dish} /> : tCard('wholePlace')}
        </span>
        <span className={formStyles.subjectPlace}>
          <Name of={log.place} />
        </span>
      </p>
      {log.hiddenReason !== null && (
        <p className={styles.alert}>{tCard('hidden', { reason: log.hiddenReason })}</p>
      )}
      <form {...formProps} className={formStyles.form}>
        <FormAlert errors={errors} fields={LOG_FIELDS} />
        <LogFields errors={errors} currency={log.currency} log={log} photos={photos} />
        <div className={formStyles.save}>
          <p className={styles.hint} role="status">
            {pending &&
              uploading > 0 &&
              tPhotos('uploading', { number: uploading, total: files.length })}
          </p>
          <SubmitButton pending={pending} ready={ready}>
            {t('submit')}
          </SubmitButton>
        </div>
        <Link className={formStyles.cancel} href={`/logs/${log.id}`}>
          {t('cancel')}
        </Link>
      </form>
    </>
  );
}
