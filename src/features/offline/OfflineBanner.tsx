import { useTranslation } from 'react-i18next';
import { useOnlineStatus } from './useOnlineStatus';

export function OfflineBanner() {
  const { t } = useTranslation();
  const { isOnline } = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="border-b border-amber-300 bg-amber-100 text-amber-950"
    >
      <div className="mx-auto flex max-w-3xl items-center gap-2 px-4 py-2 text-start text-xs font-medium">
        <span
          aria-hidden="true"
          className="inline-block h-2 w-2 shrink-0 rounded-full bg-amber-600"
        />
        <span>{t('offline.banner')}</span>
      </div>
    </div>
  );
}
