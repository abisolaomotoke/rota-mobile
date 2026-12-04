// Rota theme. Colors and typography come from the "rota" tokens in design tokens.json.
// Every screen must use these values. No random colors or sizes in screens.

export const colors = {
    primary: "#142d4e",
    onPrimary: "#ffffff",
    primaryContainer: "#d8e5f5",
    onPrimaryContainer: "#102a46",
    secondary: "#1b7a73",
    onSecondary: "#ffffff",
    secondaryContainer: "#d0f0eb",
    onSecondaryContainer: "#064e49",
    tertiary: "#536a8a",
    onTertiary: "#ffffff",
    tertiaryContainer: "#dce5f2",
    onTertiaryContainer: "#1b304b",
    surface: "#ffffff",
    onSurface: "#17212f",
    surfaceVariant: "#e9eef3",
    onSurfaceVariant: "#475569",
    error: "#ba1a1a",
    onError: "#ffffff",
    errorContainer: "#ffdad6",
    onErrorContainer: "#410002",
    inverseSurface: "#293746",
    inverseOnSurface: "#eff1f5",
    surfaceTint: "#142d4e",
} as const;

// Font names after loading Inter with @expo-google-fonts/inter
const font = {
    regular: "Inter_400Regular",
    medium: "Inter_500Medium",
    semibold: "Inter_600SemiBold",
} as const;

export const typography = {
    displayLarge: { fontFamily: font.medium, fontSize: 32, lineHeight: 48, letterSpacing: -1.28 },
    displayMedium: { fontFamily: font.medium, fontSize: 28, lineHeight: 42, letterSpacing: -0.84 },
    headlineLarge: { fontFamily: font.semibold, fontSize: 24, lineHeight: 36, letterSpacing: -0.24 },
    headlineMedium: { fontFamily: font.regular, fontSize: 20, lineHeight: 30, letterSpacing: -0.2 },
    headlineSmall: { fontFamily: font.regular, fontSize: 18, lineHeight: 27, letterSpacing: -0.18 },
    titleLarge: { fontFamily: font.medium, fontSize: 16, lineHeight: 24, letterSpacing: 0 },
    titleMedium: { fontFamily: font.regular, fontSize: 14, lineHeight: 21, letterSpacing: 0 },
    titleSmall: { fontFamily: font.regular, fontSize: 12, lineHeight: 18, letterSpacing: 0 },
    bodyLarge: { fontFamily: font.medium, fontSize: 16, lineHeight: 24, letterSpacing: 0 },
    bodyMedium: { fontFamily: font.medium, fontSize: 14, lineHeight: 21, letterSpacing: 0 },
    bodySmall: { fontFamily: font.medium, fontSize: 12, lineHeight: 18, letterSpacing: 0 },
    labelLarge: { fontFamily: font.medium, fontSize: 14, lineHeight: 21, letterSpacing: 0 },
    labelMedium: { fontFamily: font.medium, fontSize: 12, lineHeight: 18, letterSpacing: 0 },
    labelSmall: { fontFamily: font.medium, fontSize: 11, lineHeight: 16.5, letterSpacing: 0 },
    button: { fontFamily: font.semibold, fontSize: 14, lineHeight: 20, letterSpacing: 0.014 },
} as const;

// DEFAULTS. Not from your file. Replace them with your own values.
export const spacing = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 } as const;

export const radius = { sm: 4, md: 8, lg: 12, full: 999 } as const;

export const shadows = {
    small: {
        shadowColor: "#000000",
        shadowOpacity: 0.1,
        shadowRadius: 4,
        shadowOffset: { width: 0, height: 2 },
        elevation: 2,
    },
} as const;