import { Route, Routes } from 'react-router';
import { useTranslation } from 'react-i18next';
import type { Me } from '../api/types';
import { MailIcon } from '../components/Icons';
import { AuthCard } from './AuthCard';
import { ChannelSettings } from './creator/ChannelSettings';
import { Dashboard } from './creator/Dashboard';
import { Guide } from './creator/Guide';
import { Replays } from './creator/Replays';
import { NotFound } from './NotFound';
import { ResendVerification } from './VerifyEmail';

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
      <Route path="replays" element={<Replays />} />
      <Route path="guide" element={<Guide />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
