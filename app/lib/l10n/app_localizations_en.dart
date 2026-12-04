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

  @override
  String commonViewers(String count) {
    return '$count watching';
  }

  @override
  String commonViewersAria(String count) {
    return '$count viewers';
  }

  @override
  String get homeFeatured => 'Featured';

  @override
  String get homeLiveNow => 'Live now';

  @override
  String get homeWatchNow => 'Watch now';

  @override
  String homeCount(String count) {
    return '$count live';
  }

  @override
  String get homeEmptyTitle => 'Nobody is live right now';

  @override
  String get homeEmptyBody => 'Streams show up here the moment they start. Check back in a moment.';

  @override
  String get homeErrorTitle => 'Couldn\'t load live channels';

  @override
  String get homeErrorBody => 'We\'ll keep trying. You can also retry right now.';

  @override
  String homeDefaultTitle(String name) {
    return '$name\'s live';
  }

  @override
  String homePreviewLabel(String name) {
    return 'Muted live preview of $name';
  }

  @override
  String channelOfflineTitle(String name) {
    return '$name is offline';
  }

  @override
  String get channelOfflineBody => 'This channel isn\'t streaming right now. Come back a little later.';

  @override
  String get channelReconnectingTitle => 'Reconnecting…';

  @override
  String get channelReconnectingBody => 'The stream was interrupted. It should be back in a moment.';

  @override
  String get channelUnavailableTitle => 'This channel is unavailable';

  @override
  String get channelUnavailableBody => 'The channel has been disabled and can\'t be watched right now.';

  @override
  String get channelNotFoundTitle => 'Channel not found';

  @override
  String channelNotFoundBody(String handle) {
    return 'There is no channel with the handle @$handle.';
  }

  @override
  String get channelPlayerLabel => 'Stream player';

  @override
  String get channelPlay => 'Play';

  @override
  String get channelErrorTitle => 'Couldn\'t load this channel';

  @override
  String get verifyChecking => 'Verifying your email…';

  @override
  String get verifyMissingBody =>
      'Open the verification link from your email to finish. You can also request a new one.';

  @override
  String get resetMissingTitle => 'Reset link missing';

  @override
  String get resetMissingBody => 'Open the reset link from your email, or request a new one.';

  @override
  String get creatorNavAria => 'Creator navigation';

  @override
  String get creatorNavDashboard => 'Dashboard';

  @override
  String get creatorNavSettings => 'Channel settings';

  @override
  String get creatorNavGuide => 'Setup guide';

  @override
  String get creatorTitle => 'Creator dashboard';

  @override
  String get creatorSubtitle => 'Manage your channel and go live.';

  @override
  String get creatorLoadErrorTitle => 'Couldn\'t load your channel';

  @override
  String get creatorStatusPreparingTitle => 'Preparing your channel…';

  @override
  String get creatorStatusPreparingBody =>
      'This usually takes a few seconds. Your Server URL and stream key appear here as soon as it\'s ready.';

  @override
  String get creatorStatusOfflineTitle => 'You\'re offline';

  @override
  String get creatorStatusOfflineBody => 'Start your encoder with the Server URL and stream key below to go live.';

  @override
  String get creatorStatusLiveTitle => 'You\'re live';

  @override
  String get creatorStatusLiveBody => 'Viewers can watch on your channel page.';

  @override
  String creatorLiveFor(String duration) {
    return 'Live for $duration';
  }

  @override
  String get creatorStatusReconnectingTitle => 'Reconnecting…';

  @override
  String get creatorStatusReconnectingBody =>
      'Your encoder\'s connection was interrupted. Viewers see a reconnecting screen until it comes back.';

  @override
  String get creatorStatusDisabledTitle => 'Disabled by operator';

  @override
  String get creatorStatusDisabledBody =>
      'An operator disabled your channel. Publishing is denied and your channel page is unavailable until it is enabled again.';

  @override
  String get creatorEndBroadcast => 'End broadcast';

  @override
  String get creatorEndTitle => 'End this broadcast?';

  @override
  String get creatorEndBody => 'Your channel goes offline for viewers right away.';

  @override
  String get creatorEndEncoder =>
      'Also stop your encoder (OBS, Larix…). If it keeps sending, a reconnect starts a new broadcast.';

  @override
  String get creatorConnection => 'Connect your encoder';

  @override
  String get creatorConnectionHelp => 'Paste these into OBS, Larix or any RTMPS encoder. The setup guide shows where.';

  @override
  String get creatorServerUrl => 'Server URL';

  @override
  String get creatorStreamKey => 'Stream key';

  @override
  String get creatorStreamKeyHidden => 'Stream key hidden';

  @override
  String get creatorStreamKeyPrivate =>
      'Keep your stream key private. Anyone who has it can broadcast on your channel.';

  @override
  String get creatorCopy => 'Copy';

  @override
  String get creatorCopied => 'Copied';

  @override
  String get creatorCopyFailed => 'Copy failed';

  @override
  String get creatorReset => 'Reset';

  @override
  String get creatorResetTitle => 'Reset your stream key?';

  @override
  String get creatorResetBody =>
      'A new stream key is generated. The old key stops working for new publishes, so update it in your encoder.';

  @override
  String get creatorResetConfirm => 'Reset key';

  @override
  String get creatorUrlChangedTitle => 'Server URL changed — update it in your encoder';

  @override
  String get creatorUrlChangedBody =>
      'Your quality mode changed. For your next broadcast, your encoder must use this new Server URL:';

  @override
  String get creatorPreview => 'Preview my channel';

  @override
  String get creatorRecent => 'Recent broadcasts';

  @override
  String get creatorRecentEmpty => 'No broadcasts yet. They show up here after you go live.';

  @override
  String get creatorBroadcastLive => 'Live';

  @override
  String get creatorBroadcastInterrupted => 'Interrupted';

  @override
  String get creatorBroadcastEnded => 'Ended';

  @override
  String creatorBroadcastDuration(String duration) {
    return 'Duration $duration';
  }

  @override
  String get fieldChannelTitle => 'Channel title';

  @override
  String get validChannelTitleMax => 'Use at most 100 characters.';

  @override
  String get chSettingsTitle => 'Channel settings';

  @override
  String get chSettingsSubtitle => 'Title, cover and quality of your channel.';

  @override
  String get chTitleSection => 'Title';

  @override
  String get chTitleHelp => 'Shown on your channel page and on cards. Leave it empty to use the default.';

  @override
  String get chCoverSection => 'Cover image';

  @override
  String get chCoverHelp => 'JPEG, PNG or WebP, up to 5 MB. Without one, a generated cover is used.';

  @override
  String get chCoverChoose => 'Choose image';

  @override
  String get chCoverNone => 'No file chosen';

  @override
  String get chCoverUpload => 'Upload cover';

  @override
  String get chCoverPreviewNote => 'Preview — not uploaded yet';

  @override
  String get chCoverBadType => 'Use a JPEG, PNG or WebP image.';

  @override
  String get chCoverTooBig => 'The image is larger than 5 MB.';

  @override
  String get chCoverSaved => 'Cover updated.';

  @override
  String get chQualitySection => 'Quality';

  @override
  String get chQualityHelp => 'How your stream is delivered to viewers.';

  @override
  String get chQualitySourceTitle => 'Original quality only';

  @override
  String get chQualitySourceNote => 'H.264 video + AAC audio only, no transcoding.';

  @override
  String get chQualityAbrTitle => 'Multiple qualities';

  @override
  String get chQualityAbrNote => 'Any codec; viewers on slow networks get lower qualities.';

  @override
  String get chQualityWarning =>
      'A quality change applies to your next broadcast and changes your Server URL. You will need to update the Server URL in your encoder.';

  @override
  String chQualitySaved(String url) {
    return 'Quality saved. Your new Server URL is $url — update it in your encoder before your next broadcast.';
  }

  @override
  String get chQualityToDashboard => 'Go to dashboard';

  @override
  String get guideTitle => 'Setup guide';

  @override
  String get guideSubtitle => 'Connect OBS on your computer or Larix Broadcaster on your phone.';

  @override
  String get guideTabsAria => 'Encoder';

  @override
  String get guideTabObs => 'OBS (desktop)';

  @override
  String get guideTabLarix => 'Larix Broadcaster (phone)';

  @override
  String get guidePreparing =>
      'Your channel is still being prepared. Your Server URL and stream key appear here once it is ready.';

  @override
  String get guideObs1 => 'Open OBS Studio, then Settings → Stream.';

  @override
  String get guideObs2 => 'Set Service to “Custom…”.';

  @override
  String get guideObs3 => 'Paste this into Server:';

  @override
  String get guideObs4 => 'Paste this into Stream Key:';

  @override
  String get guideObs5 => 'Open Settings → Output and apply the recommended settings below.';

  @override
  String get guideObs6 => 'Click Start Streaming. Your dashboard shows LIVE within a few seconds.';

  @override
  String get guideLarix1 => 'Install Larix Broadcaster from the App Store or Google Play.';

  @override
  String get guideLarix2 => 'Open Settings → Connections → New connection.';

  @override
  String get guideLarix3 =>
      'Choose any name and paste this full URL into URL (Server URL, a slash, then your stream key):';

  @override
  String get guideLarix4 =>
      'If your version has separate fields, use the Server URL and the stream key from your dashboard instead.';

  @override
  String get guideLarix5 => 'Open Settings → Video and Audio and apply the recommended settings below.';

  @override
  String get guideLarix6 => 'Go back to the camera view and tap the red record button.';

  @override
  String get guideFullUrl => 'Full URL';

  @override
  String get guideRecommended => 'Recommended encoder settings';

  @override
  String get guideSetVideoEncoder => 'Video encoder';

  @override
  String get guideValVideoEncoder => 'x264, or a hardware H.264 encoder';

  @override
  String get guideSetRate => 'Rate control';

  @override
  String get guideValRate => 'CBR';

  @override
  String get guideSetVideo => 'Video';

  @override
  String get guideValLarixVideo => 'H.264, 1280×720, 30 fps';

  @override
  String get guideSetBitrate => 'Bitrate';

  @override
  String get guideValObsBitrate => '3000–6000 Kbps';

  @override
  String get guideValLarixBitrate => '2000–4000 Kbps';

  @override
  String get guideSetKeyframe => 'Keyframe interval';

  @override
  String get guideValKeyframe => '2 seconds';

  @override
  String get guideSetAudio => 'Audio';

  @override
  String get guideValAudio => 'AAC, 128 Kbps';

  @override
  String get guideCodecTitle => 'Codec rule';

  @override
  String get guideCodecSource =>
      'Original quality only: send H.264 video and AAC audio. Other codecs are not accepted.';

  @override
  String get guideCodecAbr => 'Multiple qualities: any codec is accepted.';

  @override
  String guideCodecCurrent(String mode) {
    return 'Your channel uses: $mode.';
  }

  @override
  String get guideAbrNote =>
      'Multiple qualities may be unavailable in test environments. If your stream does not start, switch to Original quality only in Channel settings.';

  @override
  String get commonLoadMore => 'Load more';

  @override
  String get searchLabel => 'Search channels';

  @override
  String get searchPlaceholder => 'Search channels';

  @override
  String get searchTitle => 'Search';

  @override
  String searchResultsFor(String q) {
    return 'Results for “$q”';
  }

  @override
  String searchCount(String count) {
    return '$count channels';
  }

  @override
  String get searchHintTitle => 'Search for a channel';

  @override
  String searchHint(String min) {
    return 'Type at least $min characters and press Enter to search by name, handle or title.';
  }

  @override
  String get searchEmptyTitle => 'No channels found';

  @override
  String searchEmptyBody(String q) {
    return 'Nothing matches “$q”. Try another name or a shorter word.';
  }

  @override
  String get searchErrorTitle => 'Couldn\'t search';

  @override
  String get replaysTitle => 'Replays';

  @override
  String get replaysEmpty => 'No replays yet. Past broadcasts show up here.';

  @override
  String replayDurationAria(String duration) {
    return 'Duration $duration';
  }

  @override
  String get replayPlayerLabel => 'Replay player';

  @override
  String get replayNotFoundTitle => 'Replay not found';

  @override
  String get replayNotFoundBody => 'This replay doesn\'t exist, was deleted or isn\'t available right now.';

  @override
  String get replayErrorTitle => 'Couldn\'t load this replay';

  @override
  String get replayWatch => 'Watch replay';

  @override
  String get replayStateProcessing => 'Processing';

  @override
  String get replayStateReady => 'Ready';

  @override
  String get replayStateFailed => 'Failed';

  @override
  String get creatorNavReplays => 'Replays';

  @override
  String get creatorReplaysTitle => 'Replays';

  @override
  String get creatorReplaysSubtitle => 'Recordings of your past broadcasts.';

  @override
  String get creatorReplaysEmpty => 'No replays yet. A broadcast is saved here when it ends, if Save replays is on.';

  @override
  String get creatorReplaysErrorTitle => 'Couldn\'t load your replays';

  @override
  String get creatorReplayDelete => 'Delete';

  @override
  String get creatorReplayDeleteTitle => 'Delete this replay?';

  @override
  String get creatorReplayDeleteBody =>
      'The recording and its chat replay are removed for good. This can\'t be undone.';

  @override
  String get creatorReplayDeleteConfirm => 'Delete replay';

  @override
  String get creatorRecentWatch => 'Watch replay';

  @override
  String get chReplaysSection => 'Replays';

  @override
  String get chReplaysHelp => 'Keep a recording of each broadcast so viewers can watch it afterwards.';

  @override
  String get chSaveReplaysLabel => 'Save replays';

  @override
  String get chSaveReplaysNote => 'Applies to the next broadcast.';

  @override
  String get replayPause => 'Pause';

  @override
  String get chatTitle => 'Live chat';

  @override
  String get chatReplayTitle => 'Chat replay';

  @override
  String get chatListLabel => 'Chat messages';

  @override
  String get chatEmpty => 'No messages yet. Say hello!';

  @override
  String get chatReplayEmpty => 'Messages show up here as the replay plays.';

  @override
  String get chatBadgeStreamer => 'Streamer';

  @override
  String get chatConnecting => 'Connecting…';

  @override
  String get chatReconnecting => 'Reconnecting…';

  @override
  String get chatUnavailable => 'Chat isn\'t available right now.';

  @override
  String get chatLoginPrompt => 'Log in to join the chat.';

  @override
  String get chatLoginAction => 'Log in';

  @override
  String get chatVerifyPrompt => 'Verify your email address to chat.';

  @override
  String get chatVerifyAction => 'Verify email';

  @override
  String get chatOperatorNote => 'Operator accounts can read the chat but can\'t post.';

  @override
  String get chatBannedNote => 'You\'re banned from this chat. You can still read it.';

  @override
  String get chatClosedNote => 'The chat is closed while the channel is offline.';

  @override
  String get chatInputLabel => 'Message';

  @override
  String get chatInputPlaceholder => 'Send a message';

  @override
  String get chatSend => 'Send';

  @override
  String chatCounterAria(int count, int max) {
    return '$count of $max characters';
  }

  @override
  String get chatErrRateLimited => 'Slow down, you\'re posting too fast.';

  @override
  String get chatRetry => 'Send again';

  @override
  String chatErrTooLong(int max) {
    return 'That message is too long (at most $max characters).';
  }

  @override
  String get chatErrEmpty => 'Write something first.';

  @override
  String get chatErrRoomClosed => 'The chat is closed.';

  @override
  String get chatErrNotAllowed => 'You can\'t post in this chat.';

  @override
  String chatModMenu(String name) {
    return 'Actions for the message of $name';
  }

  @override
  String get chatModDelete => 'Delete message';

  @override
  String get chatModBan => 'Ban user';

  @override
  String chatBanTitle(String name) {
    return 'Ban $name?';
  }

  @override
  String get chatBanBody => 'They won\'t be able to post in your chat until you unban them. Their messages stay.';

  @override
  String get chatBanConfirm => 'Ban user';

  @override
  String chatBanned(String name) {
    return '$name is banned from your chat.';
  }

  @override
  String get chBansSection => 'Banned users';

  @override
  String get chBansHelp => 'People banned from your chat can still read it but can\'t post.';

  @override
  String get chBansEmpty => 'No one is banned.';

  @override
  String chBansBannedAt(String date) {
    return 'Banned $date';
  }

  @override
  String get chBansUnban => 'Unban';

  @override
  String chBansUnbanAria(String name) {
    return 'Unban $name';
  }
}
