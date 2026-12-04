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

  /// No description provided for @commonViewers.
  ///
  /// In en, this message translates to:
  /// **'{count} watching'**
  String commonViewers(String count);

  /// No description provided for @commonViewersAria.
  ///
  /// In en, this message translates to:
  /// **'{count} viewers'**
  String commonViewersAria(String count);

  /// No description provided for @homeFeatured.
  ///
  /// In en, this message translates to:
  /// **'Featured'**
  String get homeFeatured;

  /// No description provided for @homeLiveNow.
  ///
  /// In en, this message translates to:
  /// **'Live now'**
  String get homeLiveNow;

  /// No description provided for @homeWatchNow.
  ///
  /// In en, this message translates to:
  /// **'Watch now'**
  String get homeWatchNow;

  /// No description provided for @homeCount.
  ///
  /// In en, this message translates to:
  /// **'{count} live'**
  String homeCount(String count);

  /// No description provided for @homeEmptyTitle.
  ///
  /// In en, this message translates to:
  /// **'Nobody is live right now'**
  String get homeEmptyTitle;

  /// No description provided for @homeEmptyBody.
  ///
  /// In en, this message translates to:
  /// **'Streams show up here the moment they start. Check back in a moment.'**
  String get homeEmptyBody;

  /// No description provided for @homeErrorTitle.
  ///
  /// In en, this message translates to:
  /// **'Couldn\'t load live channels'**
  String get homeErrorTitle;

  /// No description provided for @homeErrorBody.
  ///
  /// In en, this message translates to:
  /// **'We\'ll keep trying. You can also retry right now.'**
  String get homeErrorBody;

  /// No description provided for @homeDefaultTitle.
  ///
  /// In en, this message translates to:
  /// **'{name}\'s live'**
  String homeDefaultTitle(String name);

  /// No description provided for @homePreviewLabel.
  ///
  /// In en, this message translates to:
  /// **'Muted live preview of {name}'**
  String homePreviewLabel(String name);

  /// No description provided for @channelOfflineTitle.
  ///
  /// In en, this message translates to:
  /// **'{name} is offline'**
  String channelOfflineTitle(String name);

  /// No description provided for @channelOfflineBody.
  ///
  /// In en, this message translates to:
  /// **'This channel isn\'t streaming right now. Come back a little later.'**
  String get channelOfflineBody;

  /// No description provided for @channelReconnectingTitle.
  ///
  /// In en, this message translates to:
  /// **'Reconnecting…'**
  String get channelReconnectingTitle;

  /// No description provided for @channelReconnectingBody.
  ///
  /// In en, this message translates to:
  /// **'The stream was interrupted. It should be back in a moment.'**
  String get channelReconnectingBody;

  /// No description provided for @channelUnavailableTitle.
  ///
  /// In en, this message translates to:
  /// **'This channel is unavailable'**
  String get channelUnavailableTitle;

  /// No description provided for @channelUnavailableBody.
  ///
  /// In en, this message translates to:
  /// **'The channel has been disabled and can\'t be watched right now.'**
  String get channelUnavailableBody;

  /// No description provided for @channelNotFoundTitle.
  ///
  /// In en, this message translates to:
  /// **'Channel not found'**
  String get channelNotFoundTitle;

  /// No description provided for @channelNotFoundBody.
  ///
  /// In en, this message translates to:
  /// **'There is no channel with the handle @{handle}.'**
  String channelNotFoundBody(String handle);

  /// No description provided for @channelPlayerLabel.
  ///
  /// In en, this message translates to:
  /// **'Stream player'**
  String get channelPlayerLabel;

  /// No description provided for @channelPlay.
  ///
  /// In en, this message translates to:
  /// **'Play'**
  String get channelPlay;

  /// No description provided for @channelErrorTitle.
  ///
  /// In en, this message translates to:
  /// **'Couldn\'t load this channel'**
  String get channelErrorTitle;

  /// No description provided for @verifyChecking.
  ///
  /// In en, this message translates to:
  /// **'Verifying your email…'**
  String get verifyChecking;

  /// No description provided for @verifyMissingBody.
  ///
  /// In en, this message translates to:
  /// **'Open the verification link from your email to finish. You can also request a new one.'**
  String get verifyMissingBody;

  /// No description provided for @resetMissingTitle.
  ///
  /// In en, this message translates to:
  /// **'Reset link missing'**
  String get resetMissingTitle;

  /// No description provided for @resetMissingBody.
  ///
  /// In en, this message translates to:
  /// **'Open the reset link from your email, or request a new one.'**
  String get resetMissingBody;

  /// No description provided for @creatorNavAria.
  ///
  /// In en, this message translates to:
  /// **'Creator navigation'**
  String get creatorNavAria;

  /// No description provided for @creatorNavDashboard.
  ///
  /// In en, this message translates to:
  /// **'Dashboard'**
  String get creatorNavDashboard;

  /// No description provided for @creatorNavSettings.
  ///
  /// In en, this message translates to:
  /// **'Channel settings'**
  String get creatorNavSettings;

  /// No description provided for @creatorNavGuide.
  ///
  /// In en, this message translates to:
  /// **'Setup guide'**
  String get creatorNavGuide;

  /// No description provided for @creatorTitle.
  ///
  /// In en, this message translates to:
  /// **'Creator dashboard'**
  String get creatorTitle;

  /// No description provided for @creatorSubtitle.
  ///
  /// In en, this message translates to:
  /// **'Manage your channel and go live.'**
  String get creatorSubtitle;

  /// No description provided for @creatorLoadErrorTitle.
  ///
  /// In en, this message translates to:
  /// **'Couldn\'t load your channel'**
  String get creatorLoadErrorTitle;

  /// No description provided for @creatorStatusPreparingTitle.
  ///
  /// In en, this message translates to:
  /// **'Preparing your channel…'**
  String get creatorStatusPreparingTitle;

  /// No description provided for @creatorStatusPreparingBody.
  ///
  /// In en, this message translates to:
  /// **'This usually takes a few seconds. Your Server URL and stream key appear here as soon as it\'s ready.'**
  String get creatorStatusPreparingBody;

  /// No description provided for @creatorStatusOfflineTitle.
  ///
  /// In en, this message translates to:
  /// **'You\'re offline'**
  String get creatorStatusOfflineTitle;

  /// No description provided for @creatorStatusOfflineBody.
  ///
  /// In en, this message translates to:
  /// **'Start your encoder with the Server URL and stream key below to go live.'**
  String get creatorStatusOfflineBody;

  /// No description provided for @creatorStatusLiveTitle.
  ///
  /// In en, this message translates to:
  /// **'You\'re live'**
  String get creatorStatusLiveTitle;

  /// No description provided for @creatorStatusLiveBody.
  ///
  /// In en, this message translates to:
  /// **'Viewers can watch on your channel page.'**
  String get creatorStatusLiveBody;

  /// No description provided for @creatorLiveFor.
  ///
  /// In en, this message translates to:
  /// **'Live for {duration}'**
  String creatorLiveFor(String duration);

  /// No description provided for @creatorStatusReconnectingTitle.
  ///
  /// In en, this message translates to:
  /// **'Reconnecting…'**
  String get creatorStatusReconnectingTitle;

  /// No description provided for @creatorStatusReconnectingBody.
  ///
  /// In en, this message translates to:
  /// **'Your encoder\'s connection was interrupted. Viewers see a reconnecting screen until it comes back.'**
  String get creatorStatusReconnectingBody;

  /// No description provided for @creatorStatusDisabledTitle.
  ///
  /// In en, this message translates to:
  /// **'Disabled by operator'**
  String get creatorStatusDisabledTitle;

  /// No description provided for @creatorStatusDisabledBody.
  ///
  /// In en, this message translates to:
  /// **'An operator disabled your channel. Publishing is denied and your channel page is unavailable until it is enabled again.'**
  String get creatorStatusDisabledBody;

  /// No description provided for @creatorEndBroadcast.
  ///
  /// In en, this message translates to:
  /// **'End broadcast'**
  String get creatorEndBroadcast;

  /// No description provided for @creatorEndTitle.
  ///
  /// In en, this message translates to:
  /// **'End this broadcast?'**
  String get creatorEndTitle;

  /// No description provided for @creatorEndBody.
  ///
  /// In en, this message translates to:
  /// **'Your channel goes offline for viewers right away.'**
  String get creatorEndBody;

  /// No description provided for @creatorEndEncoder.
  ///
  /// In en, this message translates to:
  /// **'Also stop your encoder (OBS, Larix…). If it keeps sending, a reconnect starts a new broadcast.'**
  String get creatorEndEncoder;

  /// No description provided for @creatorConnection.
  ///
  /// In en, this message translates to:
  /// **'Connect your encoder'**
  String get creatorConnection;

  /// No description provided for @creatorConnectionHelp.
  ///
  /// In en, this message translates to:
  /// **'Paste these into OBS, Larix or any RTMPS encoder. The setup guide shows where.'**
  String get creatorConnectionHelp;

  /// No description provided for @creatorServerUrl.
  ///
  /// In en, this message translates to:
  /// **'Server URL'**
  String get creatorServerUrl;

  /// No description provided for @creatorStreamKey.
  ///
  /// In en, this message translates to:
  /// **'Stream key'**
  String get creatorStreamKey;

  /// No description provided for @creatorStreamKeyHidden.
  ///
  /// In en, this message translates to:
  /// **'Stream key hidden'**
  String get creatorStreamKeyHidden;

  /// No description provided for @creatorStreamKeyPrivate.
  ///
  /// In en, this message translates to:
  /// **'Keep your stream key private. Anyone who has it can broadcast on your channel.'**
  String get creatorStreamKeyPrivate;

  /// No description provided for @creatorCopy.
  ///
  /// In en, this message translates to:
  /// **'Copy'**
  String get creatorCopy;

  /// No description provided for @creatorCopied.
  ///
  /// In en, this message translates to:
  /// **'Copied'**
  String get creatorCopied;

  /// No description provided for @creatorCopyFailed.
  ///
  /// In en, this message translates to:
  /// **'Copy failed'**
  String get creatorCopyFailed;

  /// No description provided for @creatorReset.
  ///
  /// In en, this message translates to:
  /// **'Reset'**
  String get creatorReset;

  /// No description provided for @creatorResetTitle.
  ///
  /// In en, this message translates to:
  /// **'Reset your stream key?'**
  String get creatorResetTitle;

  /// No description provided for @creatorResetBody.
  ///
  /// In en, this message translates to:
  /// **'A new stream key is generated. The old key stops working for new publishes, so update it in your encoder.'**
  String get creatorResetBody;

  /// No description provided for @creatorResetConfirm.
  ///
  /// In en, this message translates to:
  /// **'Reset key'**
  String get creatorResetConfirm;

  /// No description provided for @creatorUrlChangedTitle.
  ///
  /// In en, this message translates to:
  /// **'Server URL changed — update it in your encoder'**
  String get creatorUrlChangedTitle;

  /// No description provided for @creatorUrlChangedBody.
  ///
  /// In en, this message translates to:
  /// **'Your quality mode changed. For your next broadcast, your encoder must use this new Server URL:'**
  String get creatorUrlChangedBody;

  /// No description provided for @creatorPreview.
  ///
  /// In en, this message translates to:
  /// **'Preview my channel'**
  String get creatorPreview;

  /// No description provided for @creatorRecent.
  ///
  /// In en, this message translates to:
  /// **'Recent broadcasts'**
  String get creatorRecent;

  /// No description provided for @creatorRecentEmpty.
  ///
  /// In en, this message translates to:
  /// **'No broadcasts yet. They show up here after you go live.'**
  String get creatorRecentEmpty;

  /// No description provided for @creatorBroadcastLive.
  ///
  /// In en, this message translates to:
  /// **'Live'**
  String get creatorBroadcastLive;

  /// No description provided for @creatorBroadcastInterrupted.
  ///
  /// In en, this message translates to:
  /// **'Interrupted'**
  String get creatorBroadcastInterrupted;

  /// No description provided for @creatorBroadcastEnded.
  ///
  /// In en, this message translates to:
  /// **'Ended'**
  String get creatorBroadcastEnded;

  /// No description provided for @creatorBroadcastDuration.
  ///
  /// In en, this message translates to:
  /// **'Duration {duration}'**
  String creatorBroadcastDuration(String duration);

  /// No description provided for @fieldChannelTitle.
  ///
  /// In en, this message translates to:
  /// **'Channel title'**
  String get fieldChannelTitle;

  /// No description provided for @validChannelTitleMax.
  ///
  /// In en, this message translates to:
  /// **'Use at most 100 characters.'**
  String get validChannelTitleMax;

  /// No description provided for @chSettingsTitle.
  ///
  /// In en, this message translates to:
  /// **'Channel settings'**
  String get chSettingsTitle;

  /// No description provided for @chSettingsSubtitle.
  ///
  /// In en, this message translates to:
  /// **'Title, cover and quality of your channel.'**
  String get chSettingsSubtitle;

  /// No description provided for @chTitleSection.
  ///
  /// In en, this message translates to:
  /// **'Title'**
  String get chTitleSection;

  /// No description provided for @chTitleHelp.
  ///
  /// In en, this message translates to:
  /// **'Shown on your channel page and on cards. Leave it empty to use the default.'**
  String get chTitleHelp;

  /// No description provided for @chCoverSection.
  ///
  /// In en, this message translates to:
  /// **'Cover image'**
  String get chCoverSection;

  /// No description provided for @chCoverHelp.
  ///
  /// In en, this message translates to:
  /// **'JPEG, PNG or WebP, up to 5 MB. Without one, a generated cover is used.'**
  String get chCoverHelp;

  /// No description provided for @chCoverChoose.
  ///
  /// In en, this message translates to:
  /// **'Choose image'**
  String get chCoverChoose;

  /// No description provided for @chCoverNone.
  ///
  /// In en, this message translates to:
  /// **'No file chosen'**
  String get chCoverNone;

  /// No description provided for @chCoverUpload.
  ///
  /// In en, this message translates to:
  /// **'Upload cover'**
  String get chCoverUpload;

  /// No description provided for @chCoverPreviewNote.
  ///
  /// In en, this message translates to:
  /// **'Preview — not uploaded yet'**
  String get chCoverPreviewNote;

  /// No description provided for @chCoverBadType.
  ///
  /// In en, this message translates to:
  /// **'Use a JPEG, PNG or WebP image.'**
  String get chCoverBadType;

  /// No description provided for @chCoverTooBig.
  ///
  /// In en, this message translates to:
  /// **'The image is larger than 5 MB.'**
  String get chCoverTooBig;

  /// No description provided for @chCoverSaved.
  ///
  /// In en, this message translates to:
  /// **'Cover updated.'**
  String get chCoverSaved;

  /// No description provided for @chQualitySection.
  ///
  /// In en, this message translates to:
  /// **'Quality'**
  String get chQualitySection;

  /// No description provided for @chQualityHelp.
  ///
  /// In en, this message translates to:
  /// **'How your stream is delivered to viewers.'**
  String get chQualityHelp;

  /// No description provided for @chQualitySourceTitle.
  ///
  /// In en, this message translates to:
  /// **'Original quality only'**
  String get chQualitySourceTitle;

  /// No description provided for @chQualitySourceNote.
  ///
  /// In en, this message translates to:
  /// **'H.264 video + AAC audio only, no transcoding.'**
  String get chQualitySourceNote;

  /// No description provided for @chQualityAbrTitle.
  ///
  /// In en, this message translates to:
  /// **'Multiple qualities'**
  String get chQualityAbrTitle;

  /// No description provided for @chQualityAbrNote.
  ///
  /// In en, this message translates to:
  /// **'Any codec; viewers on slow networks get lower qualities.'**
  String get chQualityAbrNote;

  /// No description provided for @chQualityWarning.
  ///
  /// In en, this message translates to:
  /// **'A quality change applies to your next broadcast and changes your Server URL. You will need to update the Server URL in your encoder.'**
  String get chQualityWarning;

  /// No description provided for @chQualitySaved.
  ///
  /// In en, this message translates to:
  /// **'Quality saved. Your new Server URL is {url} — update it in your encoder before your next broadcast.'**
  String chQualitySaved(String url);

  /// No description provided for @chQualityToDashboard.
  ///
  /// In en, this message translates to:
  /// **'Go to dashboard'**
  String get chQualityToDashboard;

  /// No description provided for @guideTitle.
  ///
  /// In en, this message translates to:
  /// **'Setup guide'**
  String get guideTitle;

  /// No description provided for @guideSubtitle.
  ///
  /// In en, this message translates to:
  /// **'Connect OBS on your computer or Larix Broadcaster on your phone.'**
  String get guideSubtitle;

  /// No description provided for @guideTabsAria.
  ///
  /// In en, this message translates to:
  /// **'Encoder'**
  String get guideTabsAria;

  /// No description provided for @guideTabObs.
  ///
  /// In en, this message translates to:
  /// **'OBS (desktop)'**
  String get guideTabObs;

  /// No description provided for @guideTabLarix.
  ///
  /// In en, this message translates to:
  /// **'Larix Broadcaster (phone)'**
  String get guideTabLarix;

  /// No description provided for @guidePreparing.
  ///
  /// In en, this message translates to:
  /// **'Your channel is still being prepared. Your Server URL and stream key appear here once it is ready.'**
  String get guidePreparing;

  /// No description provided for @guideObs1.
  ///
  /// In en, this message translates to:
  /// **'Open OBS Studio, then Settings → Stream.'**
  String get guideObs1;

  /// No description provided for @guideObs2.
  ///
  /// In en, this message translates to:
  /// **'Set Service to “Custom…”.'**
  String get guideObs2;

  /// No description provided for @guideObs3.
  ///
  /// In en, this message translates to:
  /// **'Paste this into Server:'**
  String get guideObs3;

  /// No description provided for @guideObs4.
  ///
  /// In en, this message translates to:
  /// **'Paste this into Stream Key:'**
  String get guideObs4;

  /// No description provided for @guideObs5.
  ///
  /// In en, this message translates to:
  /// **'Open Settings → Output and apply the recommended settings below.'**
  String get guideObs5;

  /// No description provided for @guideObs6.
  ///
  /// In en, this message translates to:
  /// **'Click Start Streaming. Your dashboard shows LIVE within a few seconds.'**
  String get guideObs6;

  /// No description provided for @guideLarix1.
  ///
  /// In en, this message translates to:
  /// **'Install Larix Broadcaster from the App Store or Google Play.'**
  String get guideLarix1;

  /// No description provided for @guideLarix2.
  ///
  /// In en, this message translates to:
  /// **'Open Settings → Connections → New connection.'**
  String get guideLarix2;

  /// No description provided for @guideLarix3.
  ///
  /// In en, this message translates to:
  /// **'Choose any name and paste this full URL into URL (Server URL, a slash, then your stream key):'**
  String get guideLarix3;

  /// No description provided for @guideLarix4.
  ///
  /// In en, this message translates to:
  /// **'If your version has separate fields, use the Server URL and the stream key from your dashboard instead.'**
  String get guideLarix4;

  /// No description provided for @guideLarix5.
  ///
  /// In en, this message translates to:
  /// **'Open Settings → Video and Audio and apply the recommended settings below.'**
  String get guideLarix5;

  /// No description provided for @guideLarix6.
  ///
  /// In en, this message translates to:
  /// **'Go back to the camera view and tap the red record button.'**
  String get guideLarix6;

  /// No description provided for @guideFullUrl.
  ///
  /// In en, this message translates to:
  /// **'Full URL'**
  String get guideFullUrl;

  /// No description provided for @guideRecommended.
  ///
  /// In en, this message translates to:
  /// **'Recommended encoder settings'**
  String get guideRecommended;

  /// No description provided for @guideSetVideoEncoder.
  ///
  /// In en, this message translates to:
  /// **'Video encoder'**
  String get guideSetVideoEncoder;

  /// No description provided for @guideValVideoEncoder.
  ///
  /// In en, this message translates to:
  /// **'x264, or a hardware H.264 encoder'**
  String get guideValVideoEncoder;

  /// No description provided for @guideSetRate.
  ///
  /// In en, this message translates to:
  /// **'Rate control'**
  String get guideSetRate;

  /// No description provided for @guideValRate.
  ///
  /// In en, this message translates to:
  /// **'CBR'**
  String get guideValRate;

  /// No description provided for @guideSetVideo.
  ///
  /// In en, this message translates to:
  /// **'Video'**
  String get guideSetVideo;

  /// No description provided for @guideValLarixVideo.
  ///
  /// In en, this message translates to:
  /// **'H.264, 1280×720, 30 fps'**
  String get guideValLarixVideo;

  /// No description provided for @guideSetBitrate.
  ///
  /// In en, this message translates to:
  /// **'Bitrate'**
  String get guideSetBitrate;

  /// No description provided for @guideValObsBitrate.
  ///
  /// In en, this message translates to:
  /// **'3000–6000 Kbps'**
  String get guideValObsBitrate;

  /// No description provided for @guideValLarixBitrate.
  ///
  /// In en, this message translates to:
  /// **'2000–4000 Kbps'**
  String get guideValLarixBitrate;

  /// No description provided for @guideSetKeyframe.
  ///
  /// In en, this message translates to:
  /// **'Keyframe interval'**
  String get guideSetKeyframe;

  /// No description provided for @guideValKeyframe.
  ///
  /// In en, this message translates to:
  /// **'2 seconds'**
  String get guideValKeyframe;

  /// No description provided for @guideSetAudio.
  ///
  /// In en, this message translates to:
  /// **'Audio'**
  String get guideSetAudio;

  /// No description provided for @guideValAudio.
  ///
  /// In en, this message translates to:
  /// **'AAC, 128 Kbps'**
  String get guideValAudio;

  /// No description provided for @guideCodecTitle.
  ///
  /// In en, this message translates to:
  /// **'Codec rule'**
  String get guideCodecTitle;

  /// No description provided for @guideCodecSource.
  ///
  /// In en, this message translates to:
  /// **'Original quality only: send H.264 video and AAC audio. Other codecs are not accepted.'**
  String get guideCodecSource;

  /// No description provided for @guideCodecAbr.
  ///
  /// In en, this message translates to:
  /// **'Multiple qualities: any codec is accepted.'**
  String get guideCodecAbr;

  /// No description provided for @guideCodecCurrent.
  ///
  /// In en, this message translates to:
  /// **'Your channel uses: {mode}.'**
  String guideCodecCurrent(String mode);

  /// No description provided for @guideAbrNote.
  ///
  /// In en, this message translates to:
  /// **'Multiple qualities may be unavailable in test environments. If your stream does not start, switch to Original quality only in Channel settings.'**
  String get guideAbrNote;

  /// No description provided for @commonLoadMore.
  ///
  /// In en, this message translates to:
  /// **'Load more'**
  String get commonLoadMore;

  /// No description provided for @searchLabel.
  ///
  /// In en, this message translates to:
  /// **'Search channels'**
  String get searchLabel;

  /// No description provided for @searchPlaceholder.
  ///
  /// In en, this message translates to:
  /// **'Search channels'**
  String get searchPlaceholder;

  /// No description provided for @searchTitle.
  ///
  /// In en, this message translates to:
  /// **'Search'**
  String get searchTitle;

  /// No description provided for @searchResultsFor.
  ///
  /// In en, this message translates to:
  /// **'Results for “{q}”'**
  String searchResultsFor(String q);

  /// No description provided for @searchCount.
  ///
  /// In en, this message translates to:
  /// **'{count} channels'**
  String searchCount(String count);

  /// No description provided for @searchHintTitle.
  ///
  /// In en, this message translates to:
  /// **'Search for a channel'**
  String get searchHintTitle;

  /// No description provided for @searchHint.
  ///
  /// In en, this message translates to:
  /// **'Type at least {min} characters and press Enter to search by name, handle or title.'**
  String searchHint(String min);

  /// No description provided for @searchEmptyTitle.
  ///
  /// In en, this message translates to:
  /// **'No channels found'**
  String get searchEmptyTitle;

  /// No description provided for @searchEmptyBody.
  ///
  /// In en, this message translates to:
  /// **'Nothing matches “{q}”. Try another name or a shorter word.'**
  String searchEmptyBody(String q);

  /// No description provided for @searchErrorTitle.
  ///
  /// In en, this message translates to:
  /// **'Couldn\'t search'**
  String get searchErrorTitle;

  /// No description provided for @replaysTitle.
  ///
  /// In en, this message translates to:
  /// **'Replays'**
  String get replaysTitle;

  /// No description provided for @replaysEmpty.
  ///
  /// In en, this message translates to:
  /// **'No replays yet. Past broadcasts show up here.'**
  String get replaysEmpty;

  /// No description provided for @replayDurationAria.
  ///
  /// In en, this message translates to:
  /// **'Duration {duration}'**
  String replayDurationAria(String duration);

  /// No description provided for @replayPlayerLabel.
  ///
  /// In en, this message translates to:
  /// **'Replay player'**
  String get replayPlayerLabel;

  /// No description provided for @replayNotFoundTitle.
  ///
  /// In en, this message translates to:
  /// **'Replay not found'**
  String get replayNotFoundTitle;

  /// No description provided for @replayNotFoundBody.
  ///
  /// In en, this message translates to:
  /// **'This replay doesn\'t exist, was deleted or isn\'t available right now.'**
  String get replayNotFoundBody;

  /// No description provided for @replayErrorTitle.
  ///
  /// In en, this message translates to:
  /// **'Couldn\'t load this replay'**
  String get replayErrorTitle;

  /// No description provided for @replayWatch.
  ///
  /// In en, this message translates to:
  /// **'Watch replay'**
  String get replayWatch;

  /// No description provided for @replayStateProcessing.
  ///
  /// In en, this message translates to:
  /// **'Processing'**
  String get replayStateProcessing;

  /// No description provided for @replayStateReady.
  ///
  /// In en, this message translates to:
  /// **'Ready'**
  String get replayStateReady;

  /// No description provided for @replayStateFailed.
  ///
  /// In en, this message translates to:
  /// **'Failed'**
  String get replayStateFailed;

  /// No description provided for @creatorNavReplays.
  ///
  /// In en, this message translates to:
  /// **'Replays'**
  String get creatorNavReplays;

  /// No description provided for @creatorReplaysTitle.
  ///
  /// In en, this message translates to:
  /// **'Replays'**
  String get creatorReplaysTitle;

  /// No description provided for @creatorReplaysSubtitle.
  ///
  /// In en, this message translates to:
  /// **'Recordings of your past broadcasts.'**
  String get creatorReplaysSubtitle;

  /// No description provided for @creatorReplaysEmpty.
  ///
  /// In en, this message translates to:
  /// **'No replays yet. A broadcast is saved here when it ends, if Save replays is on.'**
  String get creatorReplaysEmpty;

  /// No description provided for @creatorReplaysErrorTitle.
  ///
  /// In en, this message translates to:
  /// **'Couldn\'t load your replays'**
  String get creatorReplaysErrorTitle;

  /// No description provided for @creatorReplayDelete.
  ///
  /// In en, this message translates to:
  /// **'Delete'**
  String get creatorReplayDelete;

  /// No description provided for @creatorReplayDeleteTitle.
  ///
  /// In en, this message translates to:
  /// **'Delete this replay?'**
  String get creatorReplayDeleteTitle;

  /// No description provided for @creatorReplayDeleteBody.
  ///
  /// In en, this message translates to:
  /// **'The recording and its chat replay are removed for good. This can\'t be undone.'**
  String get creatorReplayDeleteBody;

  /// No description provided for @creatorReplayDeleteConfirm.
  ///
  /// In en, this message translates to:
  /// **'Delete replay'**
  String get creatorReplayDeleteConfirm;

  /// No description provided for @creatorRecentWatch.
  ///
  /// In en, this message translates to:
  /// **'Watch replay'**
  String get creatorRecentWatch;

  /// No description provided for @chReplaysSection.
  ///
  /// In en, this message translates to:
  /// **'Replays'**
  String get chReplaysSection;

  /// No description provided for @chReplaysHelp.
  ///
  /// In en, this message translates to:
  /// **'Keep a recording of each broadcast so viewers can watch it afterwards.'**
  String get chReplaysHelp;

  /// No description provided for @chSaveReplaysLabel.
  ///
  /// In en, this message translates to:
  /// **'Save replays'**
  String get chSaveReplaysLabel;

  /// No description provided for @chSaveReplaysNote.
  ///
  /// In en, this message translates to:
  /// **'Applies to the next broadcast.'**
  String get chSaveReplaysNote;

  /// No description provided for @replayPause.
  ///
  /// In en, this message translates to:
  /// **'Pause'**
  String get replayPause;

  /// No description provided for @chatTitle.
  ///
  /// In en, this message translates to:
  /// **'Live chat'**
  String get chatTitle;

  /// No description provided for @chatReplayTitle.
  ///
  /// In en, this message translates to:
  /// **'Chat replay'**
  String get chatReplayTitle;

  /// No description provided for @chatListLabel.
  ///
  /// In en, this message translates to:
  /// **'Chat messages'**
  String get chatListLabel;

  /// No description provided for @chatEmpty.
  ///
  /// In en, this message translates to:
  /// **'No messages yet. Say hello!'**
  String get chatEmpty;

  /// No description provided for @chatReplayEmpty.
  ///
  /// In en, this message translates to:
  /// **'Messages show up here as the replay plays.'**
  String get chatReplayEmpty;

  /// No description provided for @chatBadgeStreamer.
  ///
  /// In en, this message translates to:
  /// **'Streamer'**
  String get chatBadgeStreamer;

  /// No description provided for @chatConnecting.
  ///
  /// In en, this message translates to:
  /// **'Connecting…'**
  String get chatConnecting;

  /// No description provided for @chatReconnecting.
  ///
  /// In en, this message translates to:
  /// **'Reconnecting…'**
  String get chatReconnecting;

  /// No description provided for @chatUnavailable.
  ///
  /// In en, this message translates to:
  /// **'Chat isn\'t available right now.'**
  String get chatUnavailable;

  /// No description provided for @chatLoginPrompt.
  ///
  /// In en, this message translates to:
  /// **'Log in to join the chat.'**
  String get chatLoginPrompt;

  /// No description provided for @chatLoginAction.
  ///
  /// In en, this message translates to:
  /// **'Log in'**
  String get chatLoginAction;

  /// No description provided for @chatVerifyPrompt.
  ///
  /// In en, this message translates to:
  /// **'Verify your email address to chat.'**
  String get chatVerifyPrompt;

  /// No description provided for @chatVerifyAction.
  ///
  /// In en, this message translates to:
  /// **'Verify email'**
  String get chatVerifyAction;

  /// No description provided for @chatOperatorNote.
  ///
  /// In en, this message translates to:
  /// **'Operator accounts can read the chat but can\'t post.'**
  String get chatOperatorNote;

  /// No description provided for @chatBannedNote.
  ///
  /// In en, this message translates to:
  /// **'You\'re banned from this chat. You can still read it.'**
  String get chatBannedNote;

  /// No description provided for @chatClosedNote.
  ///
  /// In en, this message translates to:
  /// **'The chat is closed while the channel is offline.'**
  String get chatClosedNote;

  /// No description provided for @chatInputLabel.
  ///
  /// In en, this message translates to:
  /// **'Message'**
  String get chatInputLabel;

  /// No description provided for @chatInputPlaceholder.
  ///
  /// In en, this message translates to:
  /// **'Send a message'**
  String get chatInputPlaceholder;

  /// No description provided for @chatSend.
  ///
  /// In en, this message translates to:
  /// **'Send'**
  String get chatSend;

  /// No description provided for @chatCounterAria.
  ///
  /// In en, this message translates to:
  /// **'{count} of {max} characters'**
  String chatCounterAria(int count, int max);

  /// No description provided for @chatErrRateLimited.
  ///
  /// In en, this message translates to:
  /// **'Slow down, you\'re posting too fast.'**
  String get chatErrRateLimited;

  /// No description provided for @chatRetry.
  ///
  /// In en, this message translates to:
  /// **'Send again'**
  String get chatRetry;

  /// No description provided for @chatErrTooLong.
  ///
  /// In en, this message translates to:
  /// **'That message is too long (at most {max} characters).'**
  String chatErrTooLong(int max);

  /// No description provided for @chatErrEmpty.
  ///
  /// In en, this message translates to:
  /// **'Write something first.'**
  String get chatErrEmpty;

  /// No description provided for @chatErrRoomClosed.
  ///
  /// In en, this message translates to:
  /// **'The chat is closed.'**
  String get chatErrRoomClosed;

  /// No description provided for @chatErrNotAllowed.
  ///
  /// In en, this message translates to:
  /// **'You can\'t post in this chat.'**
  String get chatErrNotAllowed;

  /// No description provided for @chatModMenu.
  ///
  /// In en, this message translates to:
  /// **'Actions for the message of {name}'**
  String chatModMenu(String name);

  /// No description provided for @chatModDelete.
  ///
  /// In en, this message translates to:
  /// **'Delete message'**
  String get chatModDelete;

  /// No description provided for @chatModBan.
  ///
  /// In en, this message translates to:
  /// **'Ban user'**
  String get chatModBan;

  /// No description provided for @chatBanTitle.
  ///
  /// In en, this message translates to:
  /// **'Ban {name}?'**
  String chatBanTitle(String name);

  /// No description provided for @chatBanBody.
  ///
  /// In en, this message translates to:
  /// **'They won\'t be able to post in your chat until you unban them. Their messages stay.'**
  String get chatBanBody;

  /// No description provided for @chatBanConfirm.
  ///
  /// In en, this message translates to:
  /// **'Ban user'**
  String get chatBanConfirm;

  /// No description provided for @chatBanned.
  ///
  /// In en, this message translates to:
  /// **'{name} is banned from your chat.'**
  String chatBanned(String name);

  /// No description provided for @chBansSection.
  ///
  /// In en, this message translates to:
  /// **'Banned users'**
  String get chBansSection;

  /// No description provided for @chBansHelp.
  ///
  /// In en, this message translates to:
  /// **'People banned from your chat can still read it but can\'t post.'**
  String get chBansHelp;

  /// No description provided for @chBansEmpty.
  ///
  /// In en, this message translates to:
  /// **'No one is banned.'**
  String get chBansEmpty;

  /// No description provided for @chBansBannedAt.
  ///
  /// In en, this message translates to:
  /// **'Banned {date}'**
  String chBansBannedAt(String date);

  /// No description provided for @chBansUnban.
  ///
  /// In en, this message translates to:
  /// **'Unban'**
  String get chBansUnban;

  /// No description provided for @chBansUnbanAria.
  ///
  /// In en, this message translates to:
  /// **'Unban {name}'**
  String chBansUnbanAria(String name);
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
