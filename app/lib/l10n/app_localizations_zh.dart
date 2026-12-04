// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for Chinese (`zh`).
class AppLocalizationsZh extends AppLocalizations {
  AppLocalizationsZh([String locale = 'zh']) : super(locale);

  @override
  String get brand => 'Nexlive';

  @override
  String get navLogin => 'Log in';

  @override
  String get navSignup => 'Sign up';

  @override
  String get navHome => 'Home';

  @override
  String get navLogout => 'Log out';

  @override
  String get navSettings => 'Settings';

  @override
  String get navMyChannel => 'My channel';

  @override
  String get commonSave => 'Save changes';

  @override
  String get commonSaved => 'Saved.';

  @override
  String get commonCancel => 'Cancel';

  @override
  String get commonRetry => 'Try again';

  @override
  String get commonRequired => 'This field is required.';

  @override
  String get commonShow => 'Show';

  @override
  String get commonHide => 'Hide';

  @override
  String get statusLive => 'LIVE';

  @override
  String get statusReconnecting => 'Reconnecting';

  @override
  String get statusOffline => 'Offline';

  @override
  String get statusDisabled => 'Unavailable';

  @override
  String get notFoundTitle => 'Page not found';

  @override
  String get notFoundBody => 'The page you\'re looking for doesn\'t exist or has moved.';

  @override
  String get loginTitle => 'Welcome back';

  @override
  String get loginSubtitle => 'Log in to follow your favorite streamers.';

  @override
  String get loginSubmit => 'Log in';

  @override
  String get loginForgot => 'Forgot password?';

  @override
  String get loginNoAccount => 'New here?';

  @override
  String get loginCreate => 'Create an account';

  @override
  String get loginNotice => 'Password updated. Log in with your new password.';

  @override
  String get signupTitle => 'Create your account';

  @override
  String get signupSubtitle => 'Watch, follow and start streaming in minutes.';

  @override
  String get signupSubmit => 'Create account';

  @override
  String get signupHaveAccount => 'Already have an account?';

  @override
  String get signupLogin => 'Log in';

  @override
  String get signupDoneTitle => 'Check your inbox';

  @override
  String signupDoneBody(String email) {
    return 'We sent a verification link to $email. Open it to activate your channel.';
  }

  @override
  String get fieldEmail => 'Email';

  @override
  String get fieldPassword => 'Password';

  @override
  String get fieldPasswordHint => 'At least 8 characters.';

  @override
  String get fieldHandle => 'Handle';

  @override
  String fieldHandleHint(String handle) {
    return 'Your channel will live at /@$handle. 3–20 characters: a–z, 0–9 and _. It can\'t be changed later.';
  }

  @override
  String get fieldDisplayName => 'Display name';

  @override
  String get fieldCurrentPassword => 'Current password';

  @override
  String get fieldNewPassword => 'New password';

  @override
  String get fieldConfirmPassword => 'Confirm new password';

  @override
  String get validEmail => 'Enter a valid email address.';

  @override
  String get validPasswordMin => 'Use at least 8 characters.';

  @override
  String get validPasswordMatch => 'The passwords don\'t match.';

  @override
  String get validHandle => 'Use 3–20 characters: a–z, 0–9 and _.';

  @override
  String get validDisplayNameMax => 'Use at most 50 characters.';

  @override
  String get verifyTitle => 'Verify your email';

  @override
  String get verifySuccessTitle => 'Email verified';

  @override
  String get verifySuccessBody => 'Thanks! Your channel is being set up.';

  @override
  String get verifyFailedTitle => 'This link doesn\'t work';

  @override
  String get verifyFailedBody => 'The link is invalid, expired or has already been used.';

  @override
  String get verifyResend => 'Resend verification email';

  @override
  String get verifyResent => 'A new verification email is on its way.';

  @override
  String get forgotTitle => 'Reset your password';

  @override
  String get forgotSubtitle => 'Enter your email and we\'ll send you a reset link.';

  @override
  String get forgotSubmit => 'Send reset link';

  @override
  String get forgotDoneTitle => 'Check your inbox';

  @override
  String forgotDoneBody(String email) {
    return 'If an account exists for $email, a reset link is on its way.';
  }

  @override
  String get forgotBackLogin => 'Back to log in';

  @override
  String get resetTitle => 'Choose a new password';

  @override
  String get resetSubtitle => 'Pick a password you haven\'t used before.';

  @override
  String get resetSubmit => 'Set new password';

  @override
  String get settingsTitle => 'Settings';

  @override
  String get settingsSubtitle => 'Manage your profile, language and security.';

  @override
  String get settingsProfile => 'Profile';

  @override
  String settingsEmailLabel(String email) {
    return 'Email: $email';
  }

  @override
  String settingsHandleLabel(String handle) {
    return 'Channel: @$handle';
  }

  @override
  String get settingsLanguage => 'Language';

  @override
  String get settingsLanguageHelp => 'Used for the whole interface.';

  @override
  String get settingsPassword => 'Password';

  @override
  String get settingsPasswordHelp => 'Changing your password signs you out on your other devices.';

  @override
  String get settingsPasswordSubmit => 'Change password';

  @override
  String get settingsPasswordChanged => 'Password changed.';

  @override
  String get settingsDanger => 'Delete account';

  @override
  String get settingsDangerBody =>
      'Permanently deletes your account and channel. A live broadcast ends immediately. This can\'t be undone.';

  @override
  String get settingsDeleteButton => 'Delete my account…';

  @override
  String get settingsDeleteTitle => 'Delete your account?';

  @override
  String get settingsDeleteBody => 'Enter your password to confirm. This can\'t be undone.';

  @override
  String get settingsDeleteConfirm => 'Delete forever';

  @override
  String get creatorVerifyTitle => 'Verify your email to unlock your channel';

  @override
  String creatorVerifyBody(String email) {
    return 'We sent a verification link to $email. Until you verify, you can watch streams but not broadcast.';
  }

  @override
  String get errorGeneric => 'Something went wrong. Please try again.';

  @override
  String get errorNetwork => 'Can\'t reach the server. Check your connection and try again.';

  @override
  String get errorStatus400 => 'The request was not valid. Check your input and try again.';

  @override
  String get errorStatus401 => 'Please log in to continue.';

  @override
  String get errorStatus403 => 'You don\'t have access to this.';

  @override
  String get errorStatus404 => 'We couldn\'t find what you were looking for.';

  @override
  String get errorStatus409 => 'That conflicts with something that already exists.';

  @override
  String get errorStatus429 => 'Too many attempts. Please wait a moment and try again.';

  @override
  String get errorStatus500 => 'The server ran into a problem. Please try again shortly.';

  @override
  String get errorCodeValidationFailed => 'Some fields are not valid. Check them and try again.';

  @override
  String get errorCodeInvalidPassword => 'That password is not correct.';

  @override
  String get errorCodeTokenInvalid => 'This link is invalid, expired or has already been used.';

  @override
  String get errorCodeUnauthenticated => 'Your session has ended. Please log in again.';

  @override
  String get errorCodeInvalidCredentials => 'Wrong email or password.';

  @override
  String get errorCodeEmailNotVerified => 'Verify your email address first.';

  @override
  String get errorCodeSuspended => 'This account is suspended.';

  @override
  String get errorCodeForbidden => 'You don\'t have access to this.';

  @override
  String get errorCodeNotFound => 'We couldn\'t find what you were looking for.';

  @override
  String get errorCodeHandleTaken => 'That handle is already taken.';

  @override
  String get errorCodeEmailTaken => 'An account with that email already exists.';

  @override
  String get errorCodeChannelPreparing => 'Your channel is still being set up. Try again in a moment.';

  @override
  String get errorCodeNotLive => 'The channel is not live.';

  @override
  String get errorCodeRateLimited => 'Too many attempts. Please wait a moment and try again.';

  @override
  String get commonLoading => 'Loading…';

  @override
  String get commonBackHome => 'Back to home';

  @override
  String get navCreator => 'My channel';

  @override
  String get homePlaceholderTitle => 'Home';

  @override
  String get homePlaceholderBody => 'Live channels will appear here soon.';

  @override
  String channelPlaceholderTitle(String handle) {
    return '@$handle';
  }

  @override
  String get channelPlaceholderBody => 'The channel page is coming soon.';

  @override
  String get creatorPlaceholderTitle => 'Creator dashboard';

  @override
  String get creatorPlaceholderBody => 'Your channel dashboard is coming soon.';

  @override
  String get verifyTokenLabel => 'Verification token';

  @override
  String get verifyTokenHint => 'Paste the token from your email, or the token= part of the link.';

  @override
  String get verifySubmit => 'Verify email';

  @override
  String get verifySubtitle => 'Enter the token from the verification email we sent you.';

  @override
  String get resetTokenLabel => 'Reset token';

  @override
  String get resetTokenHint => 'Paste the token from your email, or the token= part of the link.';

  @override
  String get resetHaveToken => 'I have a reset token';

  @override
  String get forgotHaveToken => 'I already have a reset token';

  @override
  String get loginVerifyLink => 'Have a verification token?';

  @override
  String get settingsLanguageSystem => 'Follow device language';

  @override
  String get settingsDisplayNameSave => 'Save name';

  @override
  String get languageEnglish => 'English';

  @override
  String get languageZhTw => '繁體中文';

  @override
  String get settingsSigningOut => 'Signing out…';

  @override
  String get guestPrompt => 'Log in to continue.';

  @override
  String get signupGoLogin => 'Go to log in';

  @override
  String get verifyLoginToResend => 'Log in to request a new verification email.';

  @override
  String get verifyToChannel => 'Go to my channel';

  @override
  String get resetRequestNew => 'Request a new link';
}

/// The translations for Chinese, as used in Taiwan (`zh_TW`).
class AppLocalizationsZhTw extends AppLocalizationsZh {
  AppLocalizationsZhTw() : super('zh_TW');

  @override
  String get brand => 'Nexlive';

  @override
  String get navLogin => '登入';

  @override
  String get navSignup => '註冊';

  @override
  String get navHome => '首頁';

  @override
  String get navLogout => '登出';

  @override
  String get navSettings => '設定';

  @override
  String get navMyChannel => '我的頻道';

  @override
  String get commonSave => '儲存變更';

  @override
  String get commonSaved => '已儲存。';

  @override
  String get commonCancel => '取消';

  @override
  String get commonRetry => '再試一次';

  @override
  String get commonRequired => '此欄位為必填。';

  @override
  String get commonShow => '顯示';

  @override
  String get commonHide => '隱藏';

  @override
  String get statusLive => '直播中';

  @override
  String get statusReconnecting => '重新連線中';

  @override
  String get statusOffline => '離線';

  @override
  String get statusDisabled => '無法使用';

  @override
  String get notFoundTitle => '找不到頁面';

  @override
  String get notFoundBody => '你要找的頁面不存在，或已經移動。';

  @override
  String get loginTitle => '歡迎回來';

  @override
  String get loginSubtitle => '登入後即可追蹤你喜愛的實況主。';

  @override
  String get loginSubmit => '登入';

  @override
  String get loginForgot => '忘記密碼？';

  @override
  String get loginNoAccount => '第一次來嗎？';

  @override
  String get loginCreate => '建立帳號';

  @override
  String get loginNotice => '密碼已更新，請用新密碼登入。';

  @override
  String get signupTitle => '建立你的帳號';

  @override
  String get signupSubtitle => '幾分鐘內就能開始觀看、追蹤與直播。';

  @override
  String get signupSubmit => '建立帳號';

  @override
  String get signupHaveAccount => '已經有帳號了？';

  @override
  String get signupLogin => '登入';

  @override
  String get signupDoneTitle => '請查看你的信箱';

  @override
  String signupDoneBody(String email) {
    return '我們已將驗證連結寄到 $email，開啟連結即可啟用你的頻道。';
  }

  @override
  String get fieldEmail => '電子郵件';

  @override
  String get fieldPassword => '密碼';

  @override
  String get fieldPasswordHint => '至少 8 個字元。';

  @override
  String get fieldHandle => '頻道代號';

  @override
  String fieldHandleHint(String handle) {
    return '你的頻道網址會是 /@$handle。3–20 個字元：a–z、0–9 與 _，之後無法更改。';
  }

  @override
  String get fieldDisplayName => '顯示名稱';

  @override
  String get fieldCurrentPassword => '目前的密碼';

  @override
  String get fieldNewPassword => '新密碼';

  @override
  String get fieldConfirmPassword => '確認新密碼';

  @override
  String get validEmail => '請輸入有效的電子郵件。';

  @override
  String get validPasswordMin => '請至少使用 8 個字元。';

  @override
  String get validPasswordMatch => '兩次輸入的密碼不一致。';

  @override
  String get validHandle => '請使用 3–20 個字元：a–z、0–9 與 _。';

  @override
  String get validDisplayNameMax => '最多 50 個字元。';

  @override
  String get verifyTitle => '驗證你的電子郵件';

  @override
  String get verifySuccessTitle => '電子郵件已驗證';

  @override
  String get verifySuccessBody => '謝謝！我們正在建立你的頻道。';

  @override
  String get verifyFailedTitle => '這個連結無法使用';

  @override
  String get verifyFailedBody => '連結無效、已過期或已經使用過。';

  @override
  String get verifyResend => '重新寄送驗證信';

  @override
  String get verifyResent => '新的驗證信已寄出。';

  @override
  String get forgotTitle => '重設密碼';

  @override
  String get forgotSubtitle => '輸入你的電子郵件，我們會寄送重設連結給你。';

  @override
  String get forgotSubmit => '寄送重設連結';

  @override
  String get forgotDoneTitle => '請查看你的信箱';

  @override
  String forgotDoneBody(String email) {
    return '如果 $email 有註冊帳號，重設連結已在路上。';
  }

  @override
  String get forgotBackLogin => '回到登入';

  @override
  String get resetTitle => '設定新密碼';

  @override
  String get resetSubtitle => '請選一組沒用過的密碼。';

  @override
  String get resetSubmit => '設定新密碼';

  @override
  String get settingsTitle => '設定';

  @override
  String get settingsSubtitle => '管理你的個人資料、語言與安全性。';

  @override
  String get settingsProfile => '個人資料';

  @override
  String settingsEmailLabel(String email) {
    return '電子郵件：$email';
  }

  @override
  String settingsHandleLabel(String handle) {
    return '頻道：@$handle';
  }

  @override
  String get settingsLanguage => '語言';

  @override
  String get settingsLanguageHelp => '套用到整個介面。';

  @override
  String get settingsPassword => '密碼';

  @override
  String get settingsPasswordHelp => '變更密碼後，你在其他裝置上的登入會被登出。';

  @override
  String get settingsPasswordSubmit => '變更密碼';

  @override
  String get settingsPasswordChanged => '密碼已變更。';

  @override
  String get settingsDanger => '刪除帳號';

  @override
  String get settingsDangerBody => '將永久刪除你的帳號與頻道，進行中的直播會立即結束，且無法復原。';

  @override
  String get settingsDeleteButton => '刪除我的帳號…';

  @override
  String get settingsDeleteTitle => '要刪除你的帳號嗎？';

  @override
  String get settingsDeleteBody => '請輸入密碼確認，此動作無法復原。';

  @override
  String get settingsDeleteConfirm => '永久刪除';

  @override
  String get creatorVerifyTitle => '驗證電子郵件以解鎖你的頻道';

  @override
  String creatorVerifyBody(String email) {
    return '我們已將驗證連結寄到 $email。驗證之前，你可以觀看直播，但無法開播。';
  }

  @override
  String get errorGeneric => '發生了一些問題，請再試一次。';

  @override
  String get errorNetwork => '無法連線到伺服器，請檢查網路後再試一次。';

  @override
  String get errorStatus400 => '請求內容無效，請檢查輸入後再試一次。';

  @override
  String get errorStatus401 => '請先登入再繼續。';

  @override
  String get errorStatus403 => '你沒有權限執行此操作。';

  @override
  String get errorStatus404 => '找不到你要的內容。';

  @override
  String get errorStatus409 => '與已存在的資料衝突。';

  @override
  String get errorStatus429 => '嘗試次數過多，請稍候再試。';

  @override
  String get errorStatus500 => '伺服器發生問題，請稍後再試。';

  @override
  String get errorCodeValidationFailed => '部分欄位內容無效，請檢查後再試一次。';

  @override
  String get errorCodeInvalidPassword => '密碼不正確。';

  @override
  String get errorCodeTokenInvalid => '這個連結無效、已過期或已經使用過。';

  @override
  String get errorCodeUnauthenticated => '你的登入已失效，請重新登入。';

  @override
  String get errorCodeInvalidCredentials => '電子郵件或密碼錯誤。';

  @override
  String get errorCodeEmailNotVerified => '請先驗證你的電子郵件。';

  @override
  String get errorCodeSuspended => '此帳號已被停權。';

  @override
  String get errorCodeForbidden => '你沒有權限執行此操作。';

  @override
  String get errorCodeNotFound => '找不到你要的內容。';

  @override
  String get errorCodeHandleTaken => '這個頻道代號已被使用。';

  @override
  String get errorCodeEmailTaken => '這個電子郵件已經註冊過了。';

  @override
  String get errorCodeChannelPreparing => '你的頻道仍在建立中，請稍後再試。';

  @override
  String get errorCodeNotLive => '頻道目前沒有在直播。';

  @override
  String get errorCodeRateLimited => '嘗試次數過多，請稍候再試。';

  @override
  String get commonLoading => '載入中…';

  @override
  String get commonBackHome => '回到首頁';

  @override
  String get navCreator => '我的頻道';

  @override
  String get homePlaceholderTitle => '首頁';

  @override
  String get homePlaceholderBody => '直播頻道即將顯示在這裡。';

  @override
  String channelPlaceholderTitle(String handle) {
    return '@$handle';
  }

  @override
  String get channelPlaceholderBody => '頻道頁面即將推出。';

  @override
  String get creatorPlaceholderTitle => '創作者後台';

  @override
  String get creatorPlaceholderBody => '你的頻道後台即將推出。';

  @override
  String get verifyTokenLabel => '驗證碼';

  @override
  String get verifyTokenHint => '貼上信件中的驗證碼，或連結裡 token= 後面的內容。';

  @override
  String get verifySubmit => '驗證電子郵件';

  @override
  String get verifySubtitle => '輸入我們寄給你的驗證信中的驗證碼。';

  @override
  String get resetTokenLabel => '重設碼';

  @override
  String get resetTokenHint => '貼上信件中的重設碼，或連結裡 token= 後面的內容。';

  @override
  String get resetHaveToken => '我有重設碼';

  @override
  String get forgotHaveToken => '我已經有重設碼';

  @override
  String get loginVerifyLink => '有驗證碼嗎？';

  @override
  String get settingsLanguageSystem => '跟隨裝置語言';

  @override
  String get settingsDisplayNameSave => '儲存名稱';

  @override
  String get languageEnglish => 'English';

  @override
  String get languageZhTw => '繁體中文';

  @override
  String get settingsSigningOut => '正在登出…';

  @override
  String get guestPrompt => '請登入以繼續。';

  @override
  String get signupGoLogin => '前往登入';

  @override
  String get verifyLoginToResend => '請先登入，才能重新寄送驗證信。';

  @override
  String get verifyToChannel => '前往我的頻道';

  @override
  String get resetRequestNew => '重新申請連結';
}
