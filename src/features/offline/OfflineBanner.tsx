import { useTranslation } from 'react-i18next';
import { Icon } from '../../components/ui';
import { useOnlineStatus } from './useOnlineStatus';

export function OfflineBanner() {
  const { t } = useTranslation();
  const { isOnline } = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="kora-enter border-b border-warning-border bg-warning-bg text-warning-ink"
    >
      <div className="mx-auto flex max-w-[1100px] items-center gap-2.5 px-4 py-2.5 text-start text-xs font-semibold sm:px-6 sm:text-sm">
        <Icon name="wifi-off" size={16} className="shrink-0" />
        <span>{t('offline.banner')}</span>
      </div>
    </div>
  );
}
