'use client';

import { PHOTO_TYPES, PHOTOS_PER_LOG } from '@foodtaste/contracts';
import { useTranslations } from 'next-intl';
import { useCallback, useId, useState } from 'react';
import { styles } from '../../../shared/ui';
import { pickPhotos } from '../model/log';
import own from './log.module.css';

/** A picture of a file that is still only on this device. */
function Preview({ file, alt }: { file: File; alt: string }) {
  // Gives the image a temporary address, and frees it when the image goes away.
  const show = useCallback(
    (image: HTMLImageElement) => {
      const address = URL.createObjectURL(file);
      image.src = address;
      return () => URL.revokeObjectURL(address);
    },
    [file],
  );
  return <img ref={show} className={own.image} alt={alt} />;
}

export function PhotoPicker({
  files,
  onChange,
  taken = 0,
}: {
  files: File[];
  onChange: (files: File[]) => void;
  /** Photos the log already has and keeps. */
  taken?: number;
}) {
  const t = useTranslations('Photos');
  const id = useId();
  const [refused, setRefused] = useState<ReturnType<typeof pickPhotos>['refused']>([]);
  const full = taken + files.length >= PHOTOS_PER_LOG;

  return (
    <div className={styles.field}>
      <label htmlFor={id}>{t('label')}</label>
      <input
        id={id}
        className={styles.input}
        type="file"
        multiple
        accept={PHOTO_TYPES.join(',')}
        disabled={full}
        aria-describedby={`${id}-hint`}
        onChange={(event) => {
          const picked = pickPhotos(Array.from(event.target.files ?? []), taken + files.length);
          // Cleared, so that a removed file can be picked again.
          event.target.value = '';
          setRefused(picked.refused);
          onChange([...files, ...picked.files]);
        }}
      />
      <p id={`${id}-hint`} className={styles.hint}>
        {t('hint', { count: PHOTOS_PER_LOG })}
      </p>
      {refused.length > 0 && (
        <div className={styles.error} role="alert">
          {refused.map(({ name, problem }, index) => (
            <p key={index}>{t(`refused.${problem}`, { name })}</p>
          ))}
        </div>
      )}
      {files.length > 0 && (
        <ul className={own.photos}>
          {files.map((file, index) => (
            <li key={`${index} ${file.name}`} className={own.photo}>
              <Preview file={file} alt={t('preview', { name: file.name })} />
              <button
                type="button"
                className={styles.secondary}
                aria-label={t('removeNamed', { name: file.name })}
                onClick={() => {
                  setRefused([]);
                  onChange(files.filter((other) => other !== file));
                }}
              >
                {t('remove')}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
