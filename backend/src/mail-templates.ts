import type { OutgoingMail } from './mailer.js';

export type MailKind = 'verify' | 'reset';

/** `zh-TW` gets Traditional Chinese, every other locale English (BD12). */
export function isZhTw(locale: string): boolean {
  return locale.toLowerCase() === 'zh-tw';
}

export function mailLink(webOrigin: string, kind: MailKind, token: string): string {
  const path = kind === 'verify' ? 'verify-email' : 'reset-password';
  return `${webOrigin}/${path}?token=${token}`;
}

export function buildMail(
  kind: MailKind,
  to: string,
  locale: string,
  displayName: string,
  link: string,
): OutgoingMail {
  if (isZhTw(locale)) {
    return kind === 'verify'
      ? {
          to,
          subject: '請驗證你的電子郵件地址',
          text: `${displayName} 你好，\n\n請開啟下方連結驗證你的電子郵件地址（24 小時內有效）：\n${link}\n\n如果你沒有註冊，請忽略這封信。\n`,
        }
      : {
          to,
          subject: '重設你的密碼',
          text: `${displayName} 你好，\n\n請開啟下方連結設定新密碼（1 小時內有效，只能使用一次）：\n${link}\n\n如果你沒有要求重設密碼，請忽略這封信。\n`,
        };
  }
  return kind === 'verify'
    ? {
        to,
        subject: 'Verify your email address',
        text: `Hi ${displayName},\n\nOpen the link below to verify your email address (valid for 24 hours):\n${link}\n\nIf you did not sign up, ignore this email.\n`,
      }
    : {
        to,
        subject: 'Reset your password',
        text: `Hi ${displayName},\n\nOpen the link below to set a new password (valid for 1 hour, single use):\n${link}\n\nIf you did not ask for a reset, ignore this email.\n`,
      };
}
