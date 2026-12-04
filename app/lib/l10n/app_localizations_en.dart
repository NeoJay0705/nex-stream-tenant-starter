// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for English (`en`).
class AppLocalizationsEn extends AppLocalizations {
  AppLocalizationsEn([String locale = 'en']) : super(locale);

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
