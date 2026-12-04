import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:intl/intl.dart' as intl;

import 'app_localizations_en.dart';
import 'app_localizations_zh.dart';

// ignore_for_file: type=lint

/// Callers can lookup localized strings with an instance of AppLocalizations
/// returned by `AppLocalizations.of(context)`.
///
/// Applications need to include `AppLocalizations.delegate()` in their app's
/// `localizationDelegates` list, and the locales they support in the app's
/// `supportedLocales` list. For example:
///
/// ```dart
/// import 'l10n/app_localizations.dart';
///
/// return MaterialApp(
///   localizationsDelegates: AppLocalizations.localizationsDelegates,
///   supportedLocales: AppLocalizations.supportedLocales,
///   home: MyApplicationHome(),
/// );
/// ```
///
/// ## Update pubspec.yaml
///
/// Please make sure to update your pubspec.yaml to include the following
/// packages:
///
/// ```yaml
/// dependencies:
///   # Internationalization support.
///   flutter_localizations:
///     sdk: flutter
///   intl: any # Use the pinned version from flutter_localizations
///
///   # Rest of dependencies
/// ```
///
/// ## iOS Applications
///
/// iOS applications define key application metadata, including supported
/// locales, in an Info.plist file that is built into the application bundle.
/// To configure the locales supported by your app, you’ll need to edit this
/// file.
///
/// First, open your project’s ios/Runner.xcworkspace Xcode workspace file.
/// Then, in the Project Navigator, open the Info.plist file under the Runner
/// project’s Runner folder.
///
/// Next, select the Information Property List item, select Add Item from the
/// Editor menu, then select Localizations from the pop-up menu.
///
/// Select and expand the newly-created Localizations item then, for each
/// locale your application supports, add a new item and select the locale
/// you wish to add from the pop-up menu in the Value field. This list should
/// be consistent with the languages listed in the AppLocalizations.supportedLocales
/// property.
abstract class AppLocalizations {
  AppLocalizations(String locale) : localeName = intl.Intl.canonicalizedLocale(locale.toString());

  final String localeName;

  static AppLocalizations of(BuildContext context) {
    return Localizations.of<AppLocalizations>(context, AppLocalizations)!;
  }

  static const LocalizationsDelegate<AppLocalizations> delegate = _AppLocalizationsDelegate();

  /// A list of this localizations delegate along with the default localizations
  /// delegates.
  ///
  /// Returns a list of localizations delegates containing this delegate along with
  /// GlobalMaterialLocalizations.delegate, GlobalCupertinoLocalizations.delegate,
  /// and GlobalWidgetsLocalizations.delegate.
  ///
  /// Additional delegates can be added by appending to this list in
  /// MaterialApp. This list does not have to be used at all if a custom list
  /// of delegates is preferred or required.
  static const List<LocalizationsDelegate<dynamic>> localizationsDelegates = <LocalizationsDelegate<dynamic>>[
    delegate,
    GlobalMaterialLocalizations.delegate,
    GlobalCupertinoLocalizations.delegate,
    GlobalWidgetsLocalizations.delegate,
  ];

  /// A list of this localizations delegate's supported locales.
  static const List<Locale> supportedLocales = <Locale>[Locale('en'), Locale('zh'), Locale('zh', 'TW')];

  /// No description provided for @brand.
  ///
  /// In en, this message translates to:
  /// **'Nexlive'**
  String get brand;

  /// No description provided for @navLogin.
  ///
  /// In en, this message translates to:
  /// **'Log in'**
  String get navLogin;

  /// No description provided for @navSignup.
  ///
  /// In en, this message translates to:
  /// **'Sign up'**
  String get navSignup;

  /// No description provided for @navHome.
  ///
  /// In en, this message translates to:
  /// **'Home'**
  String get navHome;

  /// No description provided for @navLogout.
  ///
  /// In en, this message translates to:
  /// **'Log out'**
  String get navLogout;

  /// No description provided for @navSettings.
  ///
  /// In en, this message translates to:
  /// **'Settings'**
  String get navSettings;

  /// No description provided for @navMyChannel.
  ///
  /// In en, this message translates to:
  /// **'My channel'**
  String get navMyChannel;

  /// No description provided for @commonSave.
  ///
  /// In en, this message translates to:
  /// **'Save changes'**
  String get commonSave;

  /// No description provided for @commonSaved.
  ///
  /// In en, this message translates to:
  /// **'Saved.'**
  String get commonSaved;

  /// No description provided for @commonCancel.
  ///
  /// In en, this message translates to:
  /// **'Cancel'**
  String get commonCancel;

  /// No description provided for @commonRetry.
  ///
  /// In en, this message translates to:
  /// **'Try again'**
  String get commonRetry;

  /// No description provided for @commonRequired.
  ///
  /// In en, this message translates to:
  /// **'This field is required.'**
  String get commonRequired;

  /// No description provided for @commonShow.
  ///
  /// In en, this message translates to:
  /// **'Show'**
  String get commonShow;

  /// No description provided for @commonHide.
  ///
  /// In en, this message translates to:
  /// **'Hide'**
  String get commonHide;

  /// No description provided for @statusLive.
  ///
  /// In en, this message translates to:
  /// **'LIVE'**
  String get statusLive;

  /// No description provided for @statusReconnecting.
  ///
  /// In en, this message translates to:
  /// **'Reconnecting'**
  String get statusReconnecting;

  /// No description provided for @statusOffline.
  ///
  /// In en, this message translates to:
  /// **'Offline'**
  String get statusOffline;

  /// No description provided for @statusDisabled.
  ///
  /// In en, this message translates to:
  /// **'Unavailable'**
  String get statusDisabled;

  /// No description provided for @notFoundTitle.
  ///
  /// In en, this message translates to:
  /// **'Page not found'**
  String get notFoundTitle;

  /// No description provided for @notFoundBody.
  ///
  /// In en, this message translates to:
  /// **'The page you\'re looking for doesn\'t exist or has moved.'**
  String get notFoundBody;

  /// No description provided for @loginTitle.
  ///
  /// In en, this message translates to:
  /// **'Welcome back'**
  String get loginTitle;

  /// No description provided for @loginSubtitle.
  ///
  /// In en, this message translates to:
  /// **'Log in to follow your favorite streamers.'**
  String get loginSubtitle;

  /// No description provided for @loginSubmit.
  ///
  /// In en, this message translates to:
  /// **'Log in'**
  String get loginSubmit;

  /// No description provided for @loginForgot.
  ///
  /// In en, this message translates to:
  /// **'Forgot password?'**
  String get loginForgot;

  /// No description provided for @loginNoAccount.
  ///
  /// In en, this message translates to:
  /// **'New here?'**
  String get loginNoAccount;

  /// No description provided for @loginCreate.
  ///
  /// In en, this message translates to:
  /// **'Create an account'**
  String get loginCreate;

  /// No description provided for @loginNotice.
  ///
  /// In en, this message translates to:
  /// **'Password updated. Log in with your new password.'**
  String get loginNotice;

  /// No description provided for @signupTitle.
  ///
  /// In en, this message translates to:
  /// **'Create your account'**
  String get signupTitle;

  /// No description provided for @signupSubtitle.
  ///
  /// In en, this message translates to:
  /// **'Watch, follow and start streaming in minutes.'**
  String get signupSubtitle;

  /// No description provided for @signupSubmit.
  ///
  /// In en, this message translates to:
  /// **'Create account'**
  String get signupSubmit;

  /// No description provided for @signupHaveAccount.
  ///
  /// In en, this message translates to:
  /// **'Already have an account?'**
  String get signupHaveAccount;

  /// No description provided for @signupLogin.
  ///
  /// In en, this message translates to:
  /// **'Log in'**
  String get signupLogin;

  /// No description provided for @signupDoneTitle.
  ///
  /// In en, this message translates to:
  /// **'Check your inbox'**
  String get signupDoneTitle;

  /// No description provided for @signupDoneBody.
  ///
  /// In en, this message translates to:
  /// **'We sent a verification link to {email}. Open it to activate your channel.'**
  String signupDoneBody(String email);

  /// No description provided for @fieldEmail.
  ///
  /// In en, this message translates to:
  /// **'Email'**
  String get fieldEmail;

  /// No description provided for @fieldPassword.
  ///
  /// In en, this message translates to:
  /// **'Password'**
  String get fieldPassword;

  /// No description provided for @fieldPasswordHint.
  ///
  /// In en, this message translates to:
  /// **'At least 8 characters.'**
  String get fieldPasswordHint;

  /// No description provided for @fieldHandle.
  ///
  /// In en, this message translates to:
  /// **'Handle'**
  String get fieldHandle;

  /// No description provided for @fieldHandleHint.
  ///
  /// In en, this message translates to:
  /// **'Your channel will live at /@{handle}. 3–20 characters: a–z, 0–9 and _. It can\'t be changed later.'**
  String fieldHandleHint(String handle);

  /// No description provided for @fieldDisplayName.
  ///
  /// In en, this message translates to:
  /// **'Display name'**
  String get fieldDisplayName;

  /// No description provided for @fieldCurrentPassword.
  ///
  /// In en, this message translates to:
  /// **'Current password'**
  String get fieldCurrentPassword;

  /// No description provided for @fieldNewPassword.
  ///
  /// In en, this message translates to:
  /// **'New password'**
  String get fieldNewPassword;

  /// No description provided for @fieldConfirmPassword.
  ///
  /// In en, this message translates to:
  /// **'Confirm new password'**
  String get fieldConfirmPassword;

  /// No description provided for @validEmail.
  ///
  /// In en, this message translates to:
  /// **'Enter a valid email address.'**
  String get validEmail;

  /// No description provided for @validPasswordMin.
  ///
  /// In en, this message translates to:
  /// **'Use at least 8 characters.'**
  String get validPasswordMin;

  /// No description provided for @validPasswordMatch.
  ///
  /// In en, this message translates to:
  /// **'The passwords don\'t match.'**
  String get validPasswordMatch;

  /// No description provided for @validHandle.
  ///
  /// In en, this message translates to:
  /// **'Use 3–20 characters: a–z, 0–9 and _.'**
  String get validHandle;

  /// No description provided for @validDisplayNameMax.
  ///
  /// In en, this message translates to:
  /// **'Use at most 50 characters.'**
  String get validDisplayNameMax;

  /// No description provided for @verifyTitle.
  ///
  /// In en, this message translates to:
  /// **'Verify your email'**
  String get verifyTitle;

  /// No description provided for @verifySuccessTitle.
  ///
  /// In en, this message translates to:
  /// **'Email verified'**
  String get verifySuccessTitle;

  /// No description provided for @verifySuccessBody.
  ///
  /// In en, this message translates to:
  /// **'Thanks! Your channel is being set up.'**
  String get verifySuccessBody;

  /// No description provided for @verifyFailedTitle.
  ///
  /// In en, this message translates to:
  /// **'This link doesn\'t work'**
  String get verifyFailedTitle;

  /// No description provided for @verifyFailedBody.
  ///
  /// In en, this message translates to:
  /// **'The link is invalid, expired or has already been used.'**
  String get verifyFailedBody;

  /// No description provided for @verifyResend.
  ///
  /// In en, this message translates to:
  /// **'Resend verification email'**
  String get verifyResend;

  /// No description provided for @verifyResent.
  ///
  /// In en, this message translates to:
  /// **'A new verification email is on its way.'**
  String get verifyResent;

  /// No description provided for @forgotTitle.
  ///
  /// In en, this message translates to:
  /// **'Reset your password'**
  String get forgotTitle;

  /// No description provided for @forgotSubtitle.
  ///
  /// In en, this message translates to:
  /// **'Enter your email and we\'ll send you a reset link.'**
  String get forgotSubtitle;

  /// No description provided for @forgotSubmit.
  ///
  /// In en, this message translates to:
  /// **'Send reset link'**
  String get forgotSubmit;

  /// No description provided for @forgotDoneTitle.
  ///
  /// In en, this message translates to:
  /// **'Check your inbox'**
  String get forgotDoneTitle;

  /// No description provided for @forgotDoneBody.
  ///
  /// In en, this message translates to:
  /// **'If an account exists for {email}, a reset link is on its way.'**
  String forgotDoneBody(String email);

  /// No description provided for @forgotBackLogin.
  ///
  /// In en, this message translates to:
  /// **'Back to log in'**
  String get forgotBackLogin;

  /// No description provided for @resetTitle.
  ///
  /// In en, this message translates to:
  /// **'Choose a new password'**
  String get resetTitle;

  /// No description provided for @resetSubtitle.
  ///
  /// In en, this message translates to:
  /// **'Pick a password you haven\'t used before.'**
  String get resetSubtitle;

  /// No description provided for @resetSubmit.
  ///
  /// In en, this message translates to:
  /// **'Set new password'**
  String get resetSubmit;

  /// No description provided for @settingsTitle.
  ///
  /// In en, this message translates to:
  /// **'Settings'**
  String get settingsTitle;

  /// No description provided for @settingsSubtitle.
  ///
  /// In en, this message translates to:
  /// **'Manage your profile, language and security.'**
  String get settingsSubtitle;

  /// No description provided for @settingsProfile.
  ///
  /// In en, this message translates to:
  /// **'Profile'**
  String get settingsProfile;

  /// No description provided for @settingsEmailLabel.
  ///
  /// In en, this message translates to:
  /// **'Email: {email}'**
  String settingsEmailLabel(String email);

  /// No description provided for @settingsHandleLabel.
  ///
  /// In en, this message translates to:
  /// **'Channel: @{handle}'**
  String settingsHandleLabel(String handle);

  /// No description provided for @settingsLanguage.
  ///
  /// In en, this message translates to:
  /// **'Language'**
  String get settingsLanguage;

  /// No description provided for @settingsLanguageHelp.
  ///
  /// In en, this message translates to:
  /// **'Used for the whole interface.'**
  String get settingsLanguageHelp;

  /// No description provided for @settingsPassword.
  ///
  /// In en, this message translates to:
  /// **'Password'**
  String get settingsPassword;

  /// No description provided for @settingsPasswordHelp.
  ///
  /// In en, this message translates to:
  /// **'Changing your password signs you out on your other devices.'**
  String get settingsPasswordHelp;

  /// No description provided for @settingsPasswordSubmit.
  ///
  /// In en, this message translates to:
  /// **'Change password'**
  String get settingsPasswordSubmit;

  /// No description provided for @settingsPasswordChanged.
  ///
  /// In en, this message translates to:
  /// **'Password changed.'**
  String get settingsPasswordChanged;

  /// No description provided for @settingsDanger.
  ///
  /// In en, this message translates to:
  /// **'Delete account'**
  String get settingsDanger;

  /// No description provided for @settingsDangerBody.
  ///
  /// In en, this message translates to:
  /// **'Permanently deletes your account and channel. A live broadcast ends immediately. This can\'t be undone.'**
  String get settingsDangerBody;

  /// No description provided for @settingsDeleteButton.
  ///
  /// In en, this message translates to:
  /// **'Delete my account…'**
  String get settingsDeleteButton;

  /// No description provided for @settingsDeleteTitle.
  ///
  /// In en, this message translates to:
  /// **'Delete your account?'**
  String get settingsDeleteTitle;

  /// No description provided for @settingsDeleteBody.
  ///
  /// In en, this message translates to:
  /// **'Enter your password to confirm. This can\'t be undone.'**
  String get settingsDeleteBody;

  /// No description provided for @settingsDeleteConfirm.
  ///
  /// In en, this message translates to:
  /// **'Delete forever'**
  String get settingsDeleteConfirm;

  /// No description provided for @creatorVerifyTitle.
  ///
  /// In en, this message translates to:
  /// **'Verify your email to unlock your channel'**
  String get creatorVerifyTitle;

  /// No description provided for @creatorVerifyBody.
  ///
  /// In en, this message translates to:
  /// **'We sent a verification link to {email}. Until you verify, you can watch streams but not broadcast.'**
  String creatorVerifyBody(String email);

  /// No description provided for @errorGeneric.
  ///
  /// In en, this message translates to:
  /// **'Something went wrong. Please try again.'**
  String get errorGeneric;

  /// No description provided for @errorNetwork.
  ///
  /// In en, this message translates to:
  /// **'Can\'t reach the server. Check your connection and try again.'**
  String get errorNetwork;

  /// No description provided for @errorStatus400.
  ///
  /// In en, this message translates to:
  /// **'The request was not valid. Check your input and try again.'**
  String get errorStatus400;

  /// No description provided for @errorStatus401.
  ///
  /// In en, this message translates to:
  /// **'Please log in to continue.'**
  String get errorStatus401;

  /// No description provided for @errorStatus403.
  ///
  /// In en, this message translates to:
  /// **'You don\'t have access to this.'**
  String get errorStatus403;

  /// No description provided for @errorStatus404.
  ///
  /// In en, this message translates to:
  /// **'We couldn\'t find what you were looking for.'**
  String get errorStatus404;

  /// No description provided for @errorStatus409.
  ///
  /// In en, this message translates to:
  /// **'That conflicts with something that already exists.'**
  String get errorStatus409;

  /// No description provided for @errorStatus429.
  ///
  /// In en, this message translates to:
  /// **'Too many attempts. Please wait a moment and try again.'**
  String get errorStatus429;

  /// No description provided for @errorStatus500.
  ///
  /// In en, this message translates to:
  /// **'The server ran into a problem. Please try again shortly.'**
  String get errorStatus500;

  /// No description provided for @errorCodeValidationFailed.
  ///
  /// In en, this message translates to:
  /// **'Some fields are not valid. Check them and try again.'**
  String get errorCodeValidationFailed;

  /// No description provided for @errorCodeInvalidPassword.
  ///
  /// In en, this message translates to:
  /// **'That password is not correct.'**
  String get errorCodeInvalidPassword;

  /// No description provided for @errorCodeTokenInvalid.
  ///
  /// In en, this message translates to:
  /// **'This link is invalid, expired or has already been used.'**
  String get errorCodeTokenInvalid;

  /// No description provided for @errorCodeUnauthenticated.
  ///
  /// In en, this message translates to:
  /// **'Your session has ended. Please log in again.'**
  String get errorCodeUnauthenticated;

  /// No description provided for @errorCodeInvalidCredentials.
  ///
  /// In en, this message translates to:
  /// **'Wrong email or password.'**
  String get errorCodeInvalidCredentials;

  /// No description provided for @errorCodeEmailNotVerified.
  ///
  /// In en, this message translates to:
  /// **'Verify your email address first.'**
  String get errorCodeEmailNotVerified;

  /// No description provided for @errorCodeSuspended.
  ///
  /// In en, this message translates to:
  /// **'This account is suspended.'**
  String get errorCodeSuspended;

  /// No description provided for @errorCodeForbidden.
  ///
  /// In en, this message translates to:
  /// **'You don\'t have access to this.'**
  String get errorCodeForbidden;

  /// No description provided for @errorCodeNotFound.
  ///
  /// In en, this message translates to:
  /// **'We couldn\'t find what you were looking for.'**
  String get errorCodeNotFound;

  /// No description provided for @errorCodeHandleTaken.
  ///
  /// In en, this message translates to:
  /// **'That handle is already taken.'**
  String get errorCodeHandleTaken;

  /// No description provided for @errorCodeEmailTaken.
  ///
  /// In en, this message translates to:
  /// **'An account with that email already exists.'**
  String get errorCodeEmailTaken;

  /// No description provided for @errorCodeChannelPreparing.
  ///
  /// In en, this message translates to:
  /// **'Your channel is still being set up. Try again in a moment.'**
  String get errorCodeChannelPreparing;

  /// No description provided for @errorCodeNotLive.
  ///
  /// In en, this message translates to:
  /// **'The channel is not live.'**
  String get errorCodeNotLive;

  /// No description provided for @errorCodeRateLimited.
  ///
  /// In en, this message translates to:
  /// **'Too many attempts. Please wait a moment and try again.'**
  String get errorCodeRateLimited;

  /// No description provided for @commonLoading.
  ///
  /// In en, this message translates to:
  /// **'Loading…'**
  String get commonLoading;

  /// No description provided for @commonBackHome.
  ///
  /// In en, this message translates to:
  /// **'Back to home'**
  String get commonBackHome;

  /// No description provided for @navCreator.
  ///
  /// In en, this message translates to:
  /// **'My channel'**
  String get navCreator;

  /// No description provided for @homePlaceholderTitle.
  ///
  /// In en, this message translates to:
  /// **'Home'**
  String get homePlaceholderTitle;

  /// No description provided for @homePlaceholderBody.
  ///
  /// In en, this message translates to:
  /// **'Live channels will appear here soon.'**
  String get homePlaceholderBody;

  /// No description provided for @channelPlaceholderTitle.
  ///
  /// In en, this message translates to:
  /// **'@{handle}'**
  String channelPlaceholderTitle(String handle);

  /// No description provided for @channelPlaceholderBody.
  ///
  /// In en, this message translates to:
  /// **'The channel page is coming soon.'**
  String get channelPlaceholderBody;

  /// No description provided for @creatorPlaceholderTitle.
  ///
  /// In en, this message translates to:
  /// **'Creator dashboard'**
  String get creatorPlaceholderTitle;

  /// No description provided for @creatorPlaceholderBody.
  ///
  /// In en, this message translates to:
  /// **'Your channel dashboard is coming soon.'**
  String get creatorPlaceholderBody;

  /// No description provided for @verifyTokenLabel.
  ///
  /// In en, this message translates to:
  /// **'Verification token'**
  String get verifyTokenLabel;

  /// No description provided for @verifyTokenHint.
  ///
  /// In en, this message translates to:
  /// **'Paste the token from your email, or the token= part of the link.'**
  String get verifyTokenHint;

  /// No description provided for @verifySubmit.
  ///
  /// In en, this message translates to:
  /// **'Verify email'**
  String get verifySubmit;

  /// No description provided for @verifySubtitle.
  ///
  /// In en, this message translates to:
  /// **'Enter the token from the verification email we sent you.'**
  String get verifySubtitle;

  /// No description provided for @resetTokenLabel.
  ///
  /// In en, this message translates to:
  /// **'Reset token'**
  String get resetTokenLabel;

  /// No description provided for @resetTokenHint.
  ///
  /// In en, this message translates to:
  /// **'Paste the token from your email, or the token= part of the link.'**
  String get resetTokenHint;

  /// No description provided for @resetHaveToken.
  ///
  /// In en, this message translates to:
  /// **'I have a reset token'**
  String get resetHaveToken;

  /// No description provided for @forgotHaveToken.
  ///
  /// In en, this message translates to:
  /// **'I already have a reset token'**
  String get forgotHaveToken;

  /// No description provided for @loginVerifyLink.
  ///
  /// In en, this message translates to:
  /// **'Have a verification token?'**
  String get loginVerifyLink;

  /// No description provided for @settingsLanguageSystem.
  ///
  /// In en, this message translates to:
  /// **'Follow device language'**
  String get settingsLanguageSystem;

  /// No description provided for @settingsDisplayNameSave.
  ///
  /// In en, this message translates to:
  /// **'Save name'**
  String get settingsDisplayNameSave;

  /// No description provided for @languageEnglish.
  ///
  /// In en, this message translates to:
  /// **'English'**
  String get languageEnglish;

  /// No description provided for @languageZhTw.
  ///
  /// In en, this message translates to:
  /// **'繁體中文'**
  String get languageZhTw;

  /// No description provided for @settingsSigningOut.
  ///
  /// In en, this message translates to:
  /// **'Signing out…'**
  String get settingsSigningOut;

  /// No description provided for @guestPrompt.
  ///
  /// In en, this message translates to:
  /// **'Log in to continue.'**
  String get guestPrompt;

  /// No description provided for @signupGoLogin.
  ///
  /// In en, this message translates to:
  /// **'Go to log in'**
  String get signupGoLogin;

  /// No description provided for @verifyLoginToResend.
  ///
  /// In en, this message translates to:
  /// **'Log in to request a new verification email.'**
  String get verifyLoginToResend;

  /// No description provided for @verifyToChannel.
  ///
  /// In en, this message translates to:
  /// **'Go to my channel'**
  String get verifyToChannel;

  /// No description provided for @resetRequestNew.
  ///
  /// In en, this message translates to:
  /// **'Request a new link'**
  String get resetRequestNew;
}

class _AppLocalizationsDelegate extends LocalizationsDelegate<AppLocalizations> {
  const _AppLocalizationsDelegate();

  @override
  Future<AppLocalizations> load(Locale locale) {
    return SynchronousFuture<AppLocalizations>(lookupAppLocalizations(locale));
  }

  @override
  bool isSupported(Locale locale) => <String>['en', 'zh'].contains(locale.languageCode);

  @override
  bool shouldReload(_AppLocalizationsDelegate old) => false;
}

AppLocalizations lookupAppLocalizations(Locale locale) {
  // Lookup logic when language+country codes are specified.
  switch (locale.languageCode) {
    case 'zh':
      {
        switch (locale.countryCode) {
          case 'TW':
            return AppLocalizationsZhTw();
        }
        break;
      }
  }

  // Lookup logic when only language code is specified.
  switch (locale.languageCode) {
    case 'en':
      return AppLocalizationsEn();
    case 'zh':
      return AppLocalizationsZh();
  }

  throw FlutterError(
    'AppLocalizations.delegate failed to load unsupported locale "$locale". This is likely '
    'an issue with the localizations generation tool. Please file an issue '
    'on GitHub with a reproducible sample app and the gen-l10n configuration '
    'that was used.',
  );
}
