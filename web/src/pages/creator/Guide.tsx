import { useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { CreatorChannel } from '../../api/types';
import { Alert } from '../../components/ui';
import { CreatorShell, ServerUrlRow, StreamKeyRow, WithChannel } from './parts';

type Tab = 'obs' | 'larix';
const TABS: Tab[] = ['obs', 'larix'];

function Steps({ children }: { children: ReactNode }) {
  return <ol className="flex list-none flex-col gap-6 [counter-reset:step]">{children}</ol>;
}

function Step({ text, children }: { text: string; children?: ReactNode }) {
  return (
    <li className="flex min-w-0 gap-4 [counter-increment:step]">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-full border border-line-strong bg-white/[0.04] text-sm font-bold before:content-[counter(step)]" />
      <div className="flex min-w-0 flex-1 flex-col gap-3 pt-1">
        <p className="break-words">{text}</p>
        {children}
      </div>
    </li>
  );
}

function Settings({ rows }: { rows: [string, string][] }) {
  const { t } = useTranslation();
  return (
    <section className="rounded-lg border border-line bg-white/[0.03] p-4">
      <h3 className="mb-3 text-base">{t('guideRecommended')}</h3>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
        {rows.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-muted">{k}</dt>
            <dd className="font-semibold break-words">{v}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function ObsSteps({ serverUrl }: { serverUrl: string }) {
  const { t } = useTranslation();
  return (
    <>
      <Steps>
        <Step text={t('guideObs1')} />
        <Step text={t('guideObs2')} />
        <Step text={t('guideObs3')}>
          <ServerUrlRow url={serverUrl} />
        </Step>
        <Step text={t('guideObs4')}>
          <StreamKeyRow label={t('creatorStreamKey')} testId="guide-stream-key" />
        </Step>
        <Step text={t('guideObs5')} />
        <Step text={t('guideObs6')} />
      </Steps>
      <Settings
        rows={[
          [t('guideSetVideoEncoder'), t('guideValVideoEncoder')],
          [t('guideSetRate'), t('guideValRate')],
          [t('guideSetBitrate'), t('guideValObsBitrate')],
          [t('guideSetKeyframe'), t('guideValKeyframe')],
          [t('guideSetAudio'), t('guideValAudio')],
        ]}
      />
    </>
  );
}

function LarixSteps({ serverUrl }: { serverUrl: string }) {
  const { t } = useTranslation();
  return (
    <>
      <Steps>
        <Step text={t('guideLarix1')} />
        <Step text={t('guideLarix2')} />
        <Step text={t('guideLarix3')}>
          <StreamKeyRow
            label={t('guideFullUrl')}
            prefix={`${serverUrl}/`}
            testId="guide-full-url"
          />
          <p className="text-sm break-words text-faint">{t('guideLarix4')}</p>
        </Step>
        <Step text={t('guideLarix5')} />
        <Step text={t('guideLarix6')} />
      </Steps>
      <Settings
        rows={[
          [t('guideSetVideo'), t('guideValLarixVideo')],
          [t('guideSetBitrate'), t('guideValLarixBitrate')],
          [t('guideSetKeyframe'), t('guideValKeyframe')],
          [t('guideSetAudio'), t('guideValAudio')],
        ]}
      />
    </>
  );
}

function CodecRule({ channel }: { channel: CreatorChannel }) {
  const { t } = useTranslation();
  const source = channel.quality_mode === 'source_only';
  const mode = source ? t('chQualitySourceTitle') : t('chQualityAbrTitle');
  return (
    <section className="panel flex flex-col gap-3 p-5 sm:p-6" data-testid="guide-codec-rule">
      <h2 className="text-xl">{t('guideCodecTitle')}</h2>
      <ul className="flex flex-col gap-2 text-sm break-words text-muted">
        <li className={source ? 'font-semibold text-fg' : ''}>{t('guideCodecSource')}</li>
        <li className={source ? '' : 'font-semibold text-fg'}>{t('guideCodecAbr')}</li>
      </ul>
      <p className="text-sm break-words">{t('guideCodecCurrent', { mode })}</p>
      <Alert tone="info" testId="guide-abr-note">
        {t('guideAbrNote')}
      </Alert>
    </section>
  );
}

function GuideBody({ channel }: { channel: CreatorChannel }) {
  const { t } = useTranslation();
  const [tab, setTab] = useState<Tab>('obs');
  const refs = useRef<Record<Tab, HTMLButtonElement | null>>({ obs: null, larix: null });
  const label: Record<Tab, string> = { obs: t('guideTabObs'), larix: t('guideTabLarix') };

  const onKey = (e: KeyboardEvent) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const next = TABS[
      (TABS.indexOf(tab) + (e.key === 'ArrowRight' ? 1 : TABS.length - 1)) % TABS.length
    ] as Tab;
    setTab(next);
    refs.current[next]?.focus();
  };

  return (
    <>
      <div className="panel flex flex-col gap-5 p-5 sm:p-6">
        <div
          role="tablist"
          aria-label={t('guideTabsAria')}
          className="flex flex-wrap gap-2"
          onKeyDown={onKey}
        >
          {TABS.map((id) => (
            <button
              key={id}
              ref={(el) => {
                refs.current[id] = el;
              }}
              type="button"
              role="tab"
              id={`guide-tab-${id}`}
              aria-selected={tab === id}
              aria-controls="guide-panel"
              tabIndex={tab === id ? 0 : -1}
              data-testid={`guide-tab-${id}`}
              onClick={() => setTab(id)}
              className={`btn border ${
                tab === id
                  ? 'border-accent-to bg-accent-to/15 text-fg'
                  : 'border-line-strong text-muted hover:text-fg'
              }`}
            >
              {label[id]}
            </button>
          ))}
        </div>
        <div
          role="tabpanel"
          id="guide-panel"
          aria-labelledby={`guide-tab-${tab}`}
          className="flex flex-col gap-6"
          data-testid={`guide-panel-${tab}`}
        >
          {channel.status === 'preparing' || !channel.server_url ? (
            <Alert tone="info" testId="guide-preparing">
              {t('guidePreparing')}
            </Alert>
          ) : tab === 'obs' ? (
            <ObsSteps serverUrl={channel.server_url} />
          ) : (
            <LarixSteps serverUrl={channel.server_url} />
          )}
        </div>
      </div>
      <CodecRule channel={channel} />
    </>
  );
}

export function Guide() {
  const { t } = useTranslation();
  return (
    <CreatorShell title={t('guideTitle')} subtitle={t('guideSubtitle')} testId="guide-page">
      <WithChannel>{(channel) => <GuideBody channel={channel} />}</WithChannel>
    </CreatorShell>
  );
}
