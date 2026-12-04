import 'package:material_ui/material_ui.dart';

import 'tokens.g.dart';

/// Dark Material 3 theme, "Midnight cinema" (design §7), built from the generated tokens.
ThemeData buildAppTheme() {
  const scheme = ColorScheme(
    brightness: Brightness.dark,
    primary: NxColors.accentFrom,
    onPrimary: NxColors.onAccent,
    secondary: NxColors.accentTo,
    onSecondary: NxColors.onAccent,
    error: NxColors.danger,
    onError: NxColors.onAccent,
    surface: NxColors.surface,
    onSurface: NxColors.text,
    onSurfaceVariant: NxColors.textMuted,
    outline: NxColors.borderStrong,
    outlineVariant: NxColors.border,
    surfaceContainerLowest: NxColors.background,
    surfaceContainerLow: NxColors.surface,
    surfaceContainer: NxColors.surface,
    surfaceContainerHigh: NxColors.surfaceRaised,
    surfaceContainerHighest: NxColors.surfaceRaised,
  );

  TextStyle style(double size, FontWeight weight, {double? height, double? spacing, Color? color}) => TextStyle(
    fontFamily: NxType.fontFamily,
    fontFamilyFallback: NxType.fontFamilyFallback,
    fontSize: size,
    fontWeight: weight,
    height: height,
    letterSpacing: spacing == null ? null : spacing * size,
    color: color ?? NxColors.text,
  );

  final textTheme = TextTheme(
    displaySmall: style(
      NxType.size3xl,
      NxType.weightExtrabold,
      height: NxType.leadingTight,
      spacing: NxType.trackingTight,
    ),
    headlineMedium: style(
      NxType.size2xl,
      NxType.weightBold,
      height: NxType.leadingTight,
      spacing: NxType.trackingTight,
    ),
    headlineSmall: style(NxType.sizeXl, NxType.weightBold, height: NxType.leadingSnug, spacing: NxType.trackingTight),
    titleLarge: style(NxType.sizeXl, NxType.weightSemibold, height: NxType.leadingSnug),
    titleMedium: style(NxType.sizeLg, NxType.weightSemibold, height: NxType.leadingSnug),
    titleSmall: style(NxType.sizeBase, NxType.weightSemibold, height: NxType.leadingSnug),
    bodyLarge: style(NxType.sizeBase, NxType.weightRegular, height: NxType.leadingNormal),
    bodyMedium: style(NxType.sizeSm, NxType.weightRegular, height: NxType.leadingNormal),
    bodySmall: style(NxType.sizeXs, NxType.weightRegular, height: NxType.leadingNormal, color: NxColors.textMuted),
    labelLarge: style(NxType.sizeBase, NxType.weightSemibold),
    labelMedium: style(NxType.sizeSm, NxType.weightMedium),
    labelSmall: style(NxType.sizeXs, NxType.weightBold, spacing: NxType.trackingWide),
  );

  final fieldBorder = OutlineInputBorder(
    borderRadius: BorderRadius.circular(NxRadius.md),
    borderSide: const BorderSide(color: NxColors.borderStrong),
  );

  return ThemeData(
    useMaterial3: true,
    brightness: Brightness.dark,
    colorScheme: scheme,
    scaffoldBackgroundColor: NxColors.background,
    canvasColor: NxColors.background,
    fontFamily: NxType.fontFamily,
    fontFamilyFallback: NxType.fontFamilyFallback,
    textTheme: textTheme,
    dividerColor: NxColors.border,
    appBarTheme: AppBarTheme(
      backgroundColor: NxColors.surfaceGlass,
      surfaceTintColor: Colors.transparent,
      elevation: 0,
      scrolledUnderElevation: 0,
      titleTextStyle: textTheme.titleLarge,
    ),
    navigationBarTheme: NavigationBarThemeData(
      backgroundColor: NxColors.surface,
      surfaceTintColor: Colors.transparent,
      indicatorColor: NxColors.surfaceRaised,
      labelTextStyle: WidgetStatePropertyAll(textTheme.labelSmall!.copyWith(letterSpacing: 0)),
      iconTheme: WidgetStateProperty.resolveWith(
        (states) =>
            IconThemeData(color: states.contains(WidgetState.selected) ? NxColors.accentFrom : NxColors.textMuted),
      ),
    ),
    cardTheme: CardThemeData(
      color: NxColors.surface,
      elevation: 0,
      margin: EdgeInsets.zero,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(NxRadius.lg),
        side: const BorderSide(color: NxColors.border),
      ),
    ),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: NxColors.surfaceRaised,
      contentPadding: const EdgeInsets.symmetric(horizontal: NxSpace.s4, vertical: NxSpace.s3 + 2),
      border: fieldBorder,
      enabledBorder: fieldBorder,
      focusedBorder: fieldBorder.copyWith(borderSide: const BorderSide(color: NxColors.accentTo, width: 2)),
      errorBorder: fieldBorder.copyWith(borderSide: const BorderSide(color: NxColors.danger)),
      focusedErrorBorder: fieldBorder.copyWith(borderSide: const BorderSide(color: NxColors.danger, width: 2)),
      labelStyle: textTheme.bodyMedium!.copyWith(color: NxColors.textMuted),
      helperStyle: textTheme.bodySmall,
      helperMaxLines: 4,
      errorStyle: textTheme.bodySmall!.copyWith(color: NxColors.danger),
      errorMaxLines: 3,
    ),
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(
        minimumSize: const Size.fromHeight(48),
        backgroundColor: NxColors.surfaceRaised,
        foregroundColor: NxColors.text,
        textStyle: textTheme.labelLarge,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(NxRadius.md)),
      ),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: OutlinedButton.styleFrom(
        minimumSize: const Size.fromHeight(48),
        foregroundColor: NxColors.text,
        side: const BorderSide(color: NxColors.borderStrong),
        textStyle: textTheme.labelLarge,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(NxRadius.md)),
      ),
    ),
    textButtonTheme: TextButtonThemeData(
      style: TextButton.styleFrom(foregroundColor: NxColors.accentFrom, textStyle: textTheme.labelMedium),
    ),
    dialogTheme: DialogThemeData(
      backgroundColor: NxColors.surfaceRaised,
      surfaceTintColor: Colors.transparent,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(NxRadius.xl)),
    ),
    snackBarTheme: SnackBarThemeData(
      behavior: SnackBarBehavior.floating,
      backgroundColor: NxColors.surfaceRaised,
      contentTextStyle: textTheme.bodyMedium,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(NxRadius.md)),
    ),
    segmentedButtonTheme: SegmentedButtonThemeData(
      style: SegmentedButton.styleFrom(
        backgroundColor: NxColors.surfaceRaised,
        foregroundColor: NxColors.textMuted,
        selectedBackgroundColor: NxColors.accentTo,
        selectedForegroundColor: NxColors.onAccent,
        side: const BorderSide(color: NxColors.borderStrong),
      ),
    ),
  );
}
