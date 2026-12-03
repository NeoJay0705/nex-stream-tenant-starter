import { useTranslation } from 'react-i18next';

export type BadgeStatus = 'live' | 'reconnecting' | 'offline' | 'disabled';

const LABEL: Record<BadgeStatus, string> = {
  live: 'statusLive',
  reconnecting: 'statusReconnecting',
  offline: 'statusOffline',
  disabled: 'statusDisabled',
};

/** Pulsing LIVE pill; other statuses use calmer tones. */
export function LiveBadge({ status }: { status: BadgeStatus }) {
  const { t } = useTranslation();
  return (
    <span className="live-pill" data-tone={status} data-testid="status-badge" data-status={status}>
      {t(LABEL[status])}
    </span>
  );
}
