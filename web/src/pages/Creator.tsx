import { Route, Routes } from 'react-router';
import { useTranslation } from 'react-i18next';
import { useReplaysAndChat } from '../api/queries';
import type { Me } from '../api/types';
import { MailIcon } from '../components/Icons';
import { AuthCard } from './AuthCard';
import { ChannelSettings } from './creator/ChannelSettings';
import { Dashboard } from './creator/Dashboard';
import { CreatorShell, LoadingBlock } from './creator/parts';
import { Guide } from './creator/Guide';
import { Replays } from './creator/Replays';
import { NotFound } from './NotFound';
import { ResendVerification } from './VerifyEmail';

/** K1: the Replays route is Not found unless `/features` says replays are available. */
function ReplaysGate() {
  const { t } = useTranslation();
  const feature = useReplaysAndChat();
  if (feature === 'on') return <Replays />;
  if (feature === 'off') return <NotFound />;
  return (
    <CreatorShell
      title={t('creatorReplaysTitle')}
      subtitle={t('creatorReplaysSubtitle')}
      testId="creator-replays-page"
    >
      <LoadingBlock />
    </CreatorShell>
  );
}

/** `/creator/*`: the verify prompt for unverified users, else dashboard, settings, replays and guide. */
export function Creator({ me }: { me: Me }) {
  const { t } = useTranslation();
  if (!me.email_verified) {
    return (
      <AuthCard
        testId="creator-verify"
        icon={<MailIcon width={36} height={36} className="text-accent-from" />}
        title={t('creatorVerifyTitle')}
        subtitle={t('creatorVerifyBody', { email: me.email })}
      >
        <ResendVerification />
      </AuthCard>
    );
  }
  return (
    <Routes>
      <Route index element={<Dashboard me={me} />} />
      <Route path="settings" element={<ChannelSettings me={me} />} />
      <Route path="replays" element={<ReplaysGate />} />
      <Route path="guide" element={<Guide />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
