import own from './log.module.css';

/** One stroke and one weight for every icon here. */
function Icon({ path }: { path: string }) {
  return (
    <svg className={own.icon} viewBox="0 0 24 24" aria-hidden="true">
      <path d={path} />
    </svg>
  );
}

export const CameraIcon = () => (
  <Icon path="M4 8h3l2-3h6l2 3h3v11H4ZM12 10a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z" />
);

export const CloseIcon = () => <Icon path="M6 6l12 12M18 6 6 18" />;
