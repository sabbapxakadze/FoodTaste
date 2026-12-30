'use client';

import { PHOTO_TYPES, PHOTOS_PER_LOG } from '@foodtaste/contracts';
import { useTranslations } from 'next-intl';
import { useCallback, useId, useState } from 'react';
import { styles } from '../../../shared/ui';
import { pickPhotos } from '../model/log';
import { CameraIcon, CloseIcon } from './icons';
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
  return <img ref={show} className={own.thumbImage} alt={alt} />;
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
  const [over, setOver] = useState(false);
  const full = taken + files.length >= PHOTOS_PER_LOG;

  return (
    <div className={own.picker}>
      <label className={own.pickerLabel} htmlFor={id}>
        {t('label')}
      </label>
      {files.length > 0 && (
        <ul className={own.thumbs}>
          {files.map((file, index) => (
            <li key={`${index} ${file.name}`} className={own.thumb}>
              <Preview file={file} alt={t('preview', { name: file.name })} />
              <button
                type="button"
                className={own.remove}
                aria-label={t('removeNamed', { name: file.name })}
                onClick={() => {
                  setRefused([]);
                  onChange(files.filter((other) => other !== file));
                }}
              >
                <CloseIcon />
              </button>
            </li>
          ))}
        </ul>
      )}
      {/* The file input covers the whole area, so a click and a dropped file both reach it. */}
      <div className={full ? own.dropFull : over ? own.dropOver : own.drop}>
        <CameraIcon />
        <span className={own.dropTitle} aria-hidden="true">
          {full ? t('full', { count: PHOTOS_PER_LOG }) : t('add')}
        </span>
        {!full && (
          <span className={own.dropNote} aria-hidden="true">
            {t('drop')}
          </span>
        )}
        <input
          id={id}
          className={own.file}
          type="file"
          multiple
          accept={PHOTO_TYPES.join(',')}
          disabled={full}
          aria-describedby={`${id}-hint`}
          onDragEnter={() => setOver(true)}
          onDragLeave={() => setOver(false)}
          onDrop={() => setOver(false)}
          onChange={(event) => {
            const picked = pickPhotos(Array.from(event.target.files ?? []), taken + files.length);
            // Cleared, so that a removed file can be picked again.
            event.target.value = '';
            setRefused(picked.refused);
            onChange([...files, ...picked.files]);
          }}
        />
      </div>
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
    </div>
  );
}
