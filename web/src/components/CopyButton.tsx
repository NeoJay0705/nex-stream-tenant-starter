import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CheckIcon } from './Icons';

/** Copies text; falls back to `execCommand` where the async clipboard needs a secure context (LAN over http). */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fall through to the legacy path
  }
  const area = document.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', '');
  area.style.position = 'fixed';
  area.style.opacity = '0';
  document.body.appendChild(area);
  area.select();
  try {
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    area.remove();
  }
}

/** A Copy button; `getText` may fetch the value (for example the hidden stream key) on click. */
export function CopyButton({
  getText,
  testId,
  label,
}: {
  getText: () => string | Promise<string>;
  testId?: string;
  label?: string;
}) {
  const { t } = useTranslation();
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const onClick = async () => {
    let ok: boolean;
    try {
      ok = await copyText(await getText());
    } catch {
      ok = false;
    }
    setState(ok ? 'copied' : 'failed');
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setState('idle'), 2000);
  };

  return (
    <button
      type="button"
      className="btn btn-ghost"
      data-testid={testId}
      data-state={state}
      aria-label={label}
      onClick={() => void onClick()}
    >
      {state === 'copied' && <CheckIcon width={16} height={16} className="text-success" />}
      <span aria-live="polite">
        {state === 'copied'
          ? t('creatorCopied')
          : state === 'failed'
            ? t('creatorCopyFailed')
            : t('creatorCopy')}
      </span>
    </button>
  );
}
