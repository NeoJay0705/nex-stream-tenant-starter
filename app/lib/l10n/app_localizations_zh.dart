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

  @override
  String commonViewers(String count) {
    return '$count 人正在觀看';
  }

  @override
  String commonViewersAria(String count) {
    return '$count 位觀眾';
  }

  @override
  String get homeFeatured => '精選直播';

  @override
  String get homeLiveNow => '正在直播';

  @override
  String get homeWatchNow => '立即觀看';

  @override
  String homeCount(String count) {
    return '$count 個直播';
  }

  @override
  String get homeEmptyTitle => '目前沒有人在直播';

  @override
  String get homeEmptyBody => '直播一開始就會出現在這裡，稍後再回來看看。';

  @override
  String get homeErrorTitle => '無法載入直播頻道';

  @override
  String get homeErrorBody => '我們會持續重試，你也可以立即重試。';

  @override
  String homeDefaultTitle(String name) {
    return '$name 的直播';
  }

  @override
  String homePreviewLabel(String name) {
    return '$name 的靜音直播預覽';
  }

  @override
  String channelOfflineTitle(String name) {
    return '$name 目前離線';
  }

  @override
  String get channelOfflineBody => '這個頻道現在沒有在直播，請稍後再回來。';

  @override
  String get channelReconnectingTitle => '重新連線中…';

  @override
  String get channelReconnectingBody => '直播暫時中斷，很快就會恢復。';

  @override
  String get channelUnavailableTitle => '此頻道無法使用';

  @override
  String get channelUnavailableBody => '這個頻道已被停用，目前無法觀看。';

  @override
  String get channelNotFoundTitle => '找不到頻道';

  @override
  String channelNotFoundBody(String handle) {
    return '沒有代號為 @$handle 的頻道。';
  }

  @override
  String get channelPlayerLabel => '直播播放器';

  @override
  String get channelPlay => '播放';

  @override
  String get channelErrorTitle => '無法載入此頻道';

  @override
  String get verifyChecking => '正在驗證你的電子郵件…';

  @override
  String get verifyMissingBody => '請開啟信件中的驗證連結來完成驗證，也可以重新寄送一封。';

  @override
  String get resetMissingTitle => '缺少重設連結';

  @override
  String get resetMissingBody => '請開啟信件中的重設連結，或重新申請。';

  @override
  String get creatorNavAria => '創作者導覽';

  @override
  String get creatorNavDashboard => '後台';

  @override
  String get creatorNavSettings => '頻道設定';

  @override
  String get creatorNavGuide => '設定教學';

  @override
  String get creatorTitle => '創作者後台';

  @override
  String get creatorSubtitle => '管理你的頻道並開始直播。';

  @override
  String get creatorLoadErrorTitle => '無法載入你的頻道';

  @override
  String get creatorStatusPreparingTitle => '正在準備你的頻道…';

  @override
  String get creatorStatusPreparingBody => '通常只需要幾秒鐘。準備好後，伺服器網址與串流金鑰會立刻顯示在這裡。';

  @override
  String get creatorStatusOfflineTitle => '目前離線';

  @override
  String get creatorStatusOfflineBody => '用下方的伺服器網址與串流金鑰啟動你的編碼器，即可開始直播。';

  @override
  String get creatorStatusLiveTitle => '直播中';

  @override
  String get creatorStatusLiveBody => '觀眾可以在你的頻道頁觀看。';

  @override
  String creatorLiveFor(String duration) {
    return '已直播 $duration';
  }

  @override
  String get creatorStatusReconnectingTitle => '重新連線中…';

  @override
  String get creatorStatusReconnectingBody => '你的編碼器連線中斷了。恢復之前，觀眾會看到重新連線畫面。';

  @override
  String get creatorStatusDisabledTitle => '已被營運人員停用';

  @override
  String get creatorStatusDisabledBody => '營運人員已停用你的頻道。在重新啟用之前，無法推流，頻道頁也無法瀏覽。';

  @override
  String get creatorEndBroadcast => '結束直播';

  @override
  String get creatorEndTitle => '要結束這場直播嗎？';

  @override
  String get creatorEndBody => '你的頻道會立刻對觀眾顯示為離線。';

  @override
  String get creatorEndEncoder => '請同時停止你的編碼器（OBS、Larix…）。如果它持續推流，重新連線會開始一場新的直播。';

  @override
  String get creatorConnection => '連接你的編碼器';

  @override
  String get creatorConnectionHelp => '把這些貼到 OBS、Larix 或任何 RTMPS 編碼器。設定教學會說明貼在哪裡。';

  @override
  String get creatorServerUrl => '伺服器網址';

  @override
  String get creatorStreamKey => '串流金鑰';

  @override
  String get creatorStreamKeyHidden => '串流金鑰已隱藏';

  @override
  String get creatorStreamKeyPrivate => '請妥善保管串流金鑰。任何人拿到它都能在你的頻道上直播。';

  @override
  String get creatorCopy => '複製';

  @override
  String get creatorCopied => '已複製';

  @override
  String get creatorCopyFailed => '複製失敗';

  @override
  String get creatorReset => '重設';

  @override
  String get creatorResetTitle => '要重設串流金鑰嗎？';

  @override
  String get creatorResetBody => '會產生新的串流金鑰。舊金鑰無法再用於新的推流，請記得在編碼器中更新。';

  @override
  String get creatorResetConfirm => '重設金鑰';

  @override
  String get creatorUrlChangedTitle => '伺服器網址已變更 — 請在編碼器中更新';

  @override
  String get creatorUrlChangedBody => '你的畫質模式已變更。下一場直播時，編碼器必須使用這個新的伺服器網址：';

  @override
  String get creatorPreview => '預覽我的頻道';

  @override
  String get creatorRecent => '最近的直播';

  @override
  String get creatorRecentEmpty => '還沒有直播紀錄。開始直播後會顯示在這裡。';

  @override
  String get creatorBroadcastLive => '直播中';

  @override
  String get creatorBroadcastInterrupted => '中斷';

  @override
  String get creatorBroadcastEnded => '已結束';

  @override
  String creatorBroadcastDuration(String duration) {
    return '時長 $duration';
  }

  @override
  String get fieldChannelTitle => '頻道標題';

  @override
  String get validChannelTitleMax => '最多 100 個字元。';

  @override
  String get chSettingsTitle => '頻道設定';

  @override
  String get chSettingsSubtitle => '頻道的標題、封面與畫質。';

  @override
  String get chTitleSection => '標題';

  @override
  String get chTitleHelp => '顯示在頻道頁與卡片上。留空則使用預設標題。';

  @override
  String get chCoverSection => '封面圖片';

  @override
  String get chCoverHelp => 'JPEG、PNG 或 WebP，最大 5 MB。未上傳時會使用自動產生的封面。';

  @override
  String get chCoverChoose => '選擇圖片';

  @override
  String get chCoverNone => '尚未選擇檔案';

  @override
  String get chCoverUpload => '上傳封面';

  @override
  String get chCoverPreviewNote => '預覽 — 尚未上傳';

  @override
  String get chCoverBadType => '請使用 JPEG、PNG 或 WebP 圖片。';

  @override
  String get chCoverTooBig => '圖片超過 5 MB。';

  @override
  String get chCoverSaved => '封面已更新。';

  @override
  String get chQualitySection => '畫質';

  @override
  String get chQualityHelp => '決定你的直播如何傳送給觀眾。';

  @override
  String get chQualitySourceTitle => '僅原始畫質';

  @override
  String get chQualitySourceNote => '僅限 H.264 影像 + AAC 音訊，不轉碼。';

  @override
  String get chQualityAbrTitle => '多種畫質';

  @override
  String get chQualityAbrNote => '不限編碼；網路較慢的觀眾會看到較低畫質。';

  @override
  String get chQualityWarning => '畫質變更會套用到下一場直播，並且會更改伺服器網址。你需要在編碼器中更新伺服器網址。';

  @override
  String chQualitySaved(String url) {
    return '畫質已儲存。你的新伺服器網址是 $url — 請在下一場直播前於編碼器中更新。';
  }

  @override
  String get chQualityToDashboard => '前往後台';

  @override
  String get guideTitle => '設定教學';

  @override
  String get guideSubtitle => '連接電腦上的 OBS，或手機上的 Larix Broadcaster。';

  @override
  String get guideTabsAria => '編碼器';

  @override
  String get guideTabObs => 'OBS（桌面）';

  @override
  String get guideTabLarix => 'Larix Broadcaster（手機）';

  @override
  String get guidePreparing => '你的頻道仍在準備中。準備好後，伺服器網址與串流金鑰會顯示在這裡。';

  @override
  String get guideObs1 => '開啟 OBS Studio，進入「設定」→「直播」。';

  @override
  String get guideObs2 => '將「服務」設為「自訂…」。';

  @override
  String get guideObs3 => '把這個貼到「伺服器」：';

  @override
  String get guideObs4 => '把這個貼到「串流金鑰」：';

  @override
  String get guideObs5 => '開啟「設定」→「輸出」，套用下方的建議設定。';

  @override
  String get guideObs6 => '按下「開始直播」。你的後台會在幾秒內顯示直播中。';

  @override
  String get guideLarix1 => '從 App Store 或 Google Play 安裝 Larix Broadcaster。';

  @override
  String get guideLarix2 => '開啟 Settings → Connections → New connection。';

  @override
  String get guideLarix3 => '名稱隨意，並把這個完整網址貼到 URL（伺服器網址、一個斜線，再接串流金鑰）：';

  @override
  String get guideLarix4 => '如果你的版本把網址與金鑰分成兩個欄位，請改用後台的伺服器網址與串流金鑰。';

  @override
  String get guideLarix5 => '開啟 Settings → Video 與 Audio，套用下方的建議設定。';

  @override
  String get guideLarix6 => '回到相機畫面，按下紅色錄影鈕。';

  @override
  String get guideFullUrl => '完整網址';

  @override
  String get guideRecommended => '建議的編碼器設定';

  @override
  String get guideSetVideoEncoder => '影像編碼器';

  @override
  String get guideValVideoEncoder => 'x264，或硬體 H.264 編碼器';

  @override
  String get guideSetRate => '位元率控制';

  @override
  String get guideValRate => 'CBR';

  @override
  String get guideSetVideo => '影像';

  @override
  String get guideValLarixVideo => 'H.264、1280×720、30 fps';

  @override
  String get guideSetBitrate => '位元率';

  @override
  String get guideValObsBitrate => '3000–6000 Kbps';

  @override
  String get guideValLarixBitrate => '2000–4000 Kbps';

  @override
  String get guideSetKeyframe => '關鍵影格間隔';

  @override
  String get guideValKeyframe => '2 秒';

  @override
  String get guideSetAudio => '音訊';

  @override
  String get guideValAudio => 'AAC、128 Kbps';

  @override
  String get guideCodecTitle => '編碼規則';

  @override
  String get guideCodecSource => '僅原始畫質：請送出 H.264 影像與 AAC 音訊，其他編碼不被接受。';

  @override
  String get guideCodecAbr => '多種畫質：接受任何編碼。';

  @override
  String guideCodecCurrent(String mode) {
    return '你的頻道目前使用：$mode。';
  }

  @override
  String get guideAbrNote => '測試環境中可能無法使用多種畫質。如果直播無法開始，請到頻道設定改回「僅原始畫質」。';

  @override
  String get commonLoadMore => '載入更多';

  @override
  String get searchLabel => '搜尋頻道';

  @override
  String get searchPlaceholder => '搜尋頻道';

  @override
  String get searchTitle => '搜尋';

  @override
  String searchResultsFor(String q) {
    return '「$q」的搜尋結果';
  }

  @override
  String searchCount(String count) {
    return '$count 個頻道';
  }

  @override
  String get searchHintTitle => '搜尋頻道';

  @override
  String searchHint(String min) {
    return '請輸入至少 $min 個字元，按 Enter 以名稱、帳號或標題搜尋。';
  }

  @override
  String get searchEmptyTitle => '找不到頻道';

  @override
  String searchEmptyBody(String q) {
    return '沒有符合「$q」的頻道。請試試其他名稱或較短的關鍵字。';
  }

  @override
  String get searchErrorTitle => '無法搜尋';

  @override
  String get replaysTitle => '重播';

  @override
  String get replaysEmpty => '還沒有重播。過去的直播會顯示在這裡。';

  @override
  String replayDurationAria(String duration) {
    return '長度 $duration';
  }

  @override
  String get replayPlayerLabel => '重播播放器';

  @override
  String get replayNotFoundTitle => '找不到重播';

  @override
  String get replayNotFoundBody => '這個重播不存在、已被刪除，或目前無法觀看。';

  @override
  String get replayErrorTitle => '無法載入這個重播';

  @override
  String get replayWatch => '觀看重播';

  @override
  String get replayStateProcessing => '處理中';

  @override
  String get replayStateReady => '已就緒';

  @override
  String get replayStateFailed => '失敗';

  @override
  String get creatorNavReplays => '重播';

  @override
  String get creatorReplaysTitle => '重播';

  @override
  String get creatorReplaysSubtitle => '你過去直播的錄影。';

  @override
  String get creatorReplaysEmpty => '還沒有重播。開啟「儲存重播」時，直播結束後會儲存在這裡。';

  @override
  String get creatorReplaysErrorTitle => '無法載入你的重播';

  @override
  String get creatorReplayDelete => '刪除';

  @override
  String get creatorReplayDeleteTitle => '要刪除這個重播嗎？';

  @override
  String get creatorReplayDeleteBody => '錄影與其聊天重播會被永久移除，無法復原。';

  @override
  String get creatorReplayDeleteConfirm => '刪除重播';

  @override
  String get creatorRecentWatch => '觀看重播';

  @override
  String get chReplaysSection => '重播';

  @override
  String get chReplaysHelp => '保留每場直播的錄影，讓觀眾之後可以觀看。';

  @override
  String get chSaveReplaysLabel => '儲存重播';

  @override
  String get chSaveReplaysNote => '套用於下一場直播。';

  @override
  String get replayPause => '暫停';

  @override
  String get chatTitle => '直播聊天室';

  @override
  String get chatReplayTitle => '聊天重播';

  @override
  String get chatListLabel => '聊天訊息';

  @override
  String get chatEmpty => '還沒有訊息，來打個招呼吧！';

  @override
  String get chatReplayEmpty => '重播進行時，訊息會顯示在這裡。';

  @override
  String get chatBadgeStreamer => '實況主';

  @override
  String get chatConnecting => '連線中…';

  @override
  String get chatReconnecting => '重新連線中…';

  @override
  String get chatUnavailable => '聊天室目前無法使用。';

  @override
  String get chatLoginPrompt => '登入後即可參與聊天。';

  @override
  String get chatLoginAction => '登入';

  @override
  String get chatVerifyPrompt => '驗證電子郵件後即可發言。';

  @override
  String get chatVerifyAction => '驗證電子郵件';

  @override
  String get chatOperatorNote => '營運人員帳號可以閱讀聊天室，但無法發言。';

  @override
  String get chatBannedNote => '你已被禁止在此聊天室發言，仍可閱讀。';

  @override
  String get chatClosedNote => '頻道離線時聊天室關閉。';

  @override
  String get chatInputLabel => '訊息';

  @override
  String get chatInputPlaceholder => '傳送訊息';

  @override
  String get chatSend => '傳送';

  @override
  String chatCounterAria(int count, int max) {
    return '$count / $max 個字元';
  }

  @override
  String get chatErrRateLimited => '請慢一點，發言太快了。';

  @override
  String get chatRetry => '再傳一次';

  @override
  String chatErrTooLong(int max) {
    return '訊息太長（最多 $max 個字元）。';
  }

  @override
  String get chatErrEmpty => '請先輸入內容。';

  @override
  String get chatErrRoomClosed => '聊天室已關閉。';

  @override
  String get chatErrNotAllowed => '你無法在此聊天室發言。';

  @override
  String chatModMenu(String name) {
    return '$name 的訊息操作';
  }

  @override
  String get chatModDelete => '刪除訊息';

  @override
  String get chatModBan => '封鎖使用者';

  @override
  String chatBanTitle(String name) {
    return '封鎖 $name？';
  }

  @override
  String get chatBanBody => '在你解除封鎖之前，對方無法在你的聊天室發言，其訊息會保留。';

  @override
  String get chatBanConfirm => '封鎖使用者';

  @override
  String chatBanned(String name) {
    return '已在你的聊天室封鎖 $name。';
  }

  @override
  String get chBansSection => '已封鎖的使用者';

  @override
  String get chBansHelp => '被封鎖的人仍可閱讀你的聊天室，但無法發言。';

  @override
  String get chBansEmpty => '目前沒有封鎖任何人。';

  @override
  String chBansBannedAt(String date) {
    return '封鎖於 $date';
  }

  @override
  String get chBansUnban => '解除封鎖';

  @override
  String chBansUnbanAria(String name) {
    return '解除封鎖 $name';
  }
}
