import type { CSSProperties } from 'react'
import { createTheme } from '@mui/material/styles'
import { durations } from './lib/motion'

declare module '@mui/material/styles' {
  interface TypographyVariants {
    /** Headline number: large, semibold and on tabular figures. */
    metric: CSSProperties
  }

  interface TypographyVariantsOptions {
    metric?: CSSProperties
  }
}

declare module '@mui/material/Typography' {
  interface TypographyPropsVariantOverrides {
    metric: true
  }
}

/**
 * Primer-style roles, not hues. Every token is named for the job it does, so a
 * component never has to know which palette it sits in. Literals live here and
 * nowhere else; the rest of the app reads roles from the theme or from
 * `brand[mode]`.
 */
export type ColorMode = 'light' | 'dark'

type BrandTokens = {
  canvas: string
  muted: string
  border: string
  text: string
  textMuted: string
  accent: string
  accentHover: string
  accentLight: string
  accentSoft: string
  success: string
  successHover: string
  successLight: string
  danger: string
  dangerHover: string
  dangerLight: string
  done: string
  doneHover: string
  doneLight: string
  attention: string
  attentionHover: string
  attentionLight: string
  /** Text and icons placed on a saturated fill. */
  onEmphasis: string
  /** Text placed on the soft lavender secondary fill. */
  onSecondary: string
  /** Channel triples for building translucent overlays. */
  textRgb: string
  accentRgb: string
  doneRgb: string
}

export const brand = {
  light: {
    canvas: '#FBFBFB',
    muted: '#E9E8EC',
    border: '#D4D3D8',
    text: '#181818',
    textMuted: '#636468',
    accent: '#363536',
    accentHover: '#181818',
    accentLight: '#7A7B7F',
    accentSoft: '#ECEBEF',
    success: '#3E6B4B',
    successHover: '#325A3E',
    successLight: '#74A183',
    danger: '#A03A44',
    dangerHover: '#84303A',
    dangerLight: '#CB8189',
    done: '#6A6B6F',
    doneHover: '#55565A',
    doneLight: '#A9AAAE',
    attention: '#7D5F14',
    attentionHover: '#654C10',
    attentionLight: '#C3A25C',
    onEmphasis: '#FBFBFB',
    onSecondary: '#FBFBFB',
    textRgb: '24, 24, 24',
    accentRgb: '54, 53, 54',
    doneRgb: '106, 107, 111',
  },
  dark: {
    canvas: '#181818',
    muted: '#242425',
    border: '#363536',
    text: '#FBFBFB',
    textMuted: '#A6A6AA',
    accent: '#E9E8EC',
    accentHover: '#FBFBFB',
    accentLight: '#FBFBFB',
    accentSoft: '#2C2C2E',
    success: '#8DBB99',
    successHover: '#A6CEAF',
    successLight: '#A6CEAF',
    danger: '#E39AA2',
    dangerHover: '#EFB3B9',
    dangerLight: '#EFB3B9',
    done: '#8A8B90',
    doneHover: '#A0A1A6',
    doneLight: '#B4B5BA',
    attention: '#D0B06A',
    attentionHover: '#DFC383',
    attentionLight: '#DFC383',
    onEmphasis: '#181818',
    onSecondary: '#181818',
    textRgb: '251, 251, 251',
    accentRgb: '233, 232, 236',
    doneRgb: '138, 139, 144',
  },
} satisfies Record<ColorMode, BrandTokens>

/** Builds a neutral overlay from the text token instead of pure black. */
export const textAlpha = (mode: ColorMode, alpha: number) =>
  `rgba(${brand[mode].textRgb}, ${alpha})`

/** Builds an accent-tinted wash for selected or highlighted surfaces. */
export const accentAlpha = (mode: ColorMode, alpha: number) =>
  `rgba(${brand[mode].accentRgb}, ${alpha})`

/** Builds a done-tinted glow used by hero and CTA gradients. */
export const doneAlpha = (mode: ColorMode, alpha: number) =>
  `rgba(${brand[mode].doneRgb}, ${alpha})`

/**
 * Soft page wash behind the landing hero and the auth card. Dark mode uses a
 * stronger alpha because the same tint disappears on a near-black canvas.
 */
export const pageWash = (mode: ColorMode) =>
  `radial-gradient(60% 55% at 88% 0%, ${doneAlpha(mode, mode === 'dark' ? 0.22 : 0.12)}, transparent 70%), radial-gradient(50% 50% at 0% 25%, ${accentAlpha(mode, mode === 'dark' ? 0.16 : 0.09)}, transparent 70%)`

/** Slightly flatter wash for the workspace frame. */
export const workspaceWash = (mode: ColorMode) =>
  `radial-gradient(60% 45% at 90% 0%, ${doneAlpha(mode, mode === 'dark' ? 0.18 : 0.1)}, transparent 70%), radial-gradient(50% 50% at 0% 30%, ${accentAlpha(mode, mode === 'dark' ? 0.14 : 0.08)}, transparent 70%)`

/** Resting card elevation. Dark mode leans on black instead of grey ink. */
export const cardShadow = (mode: ColorMode) =>
  mode === 'dark'
    ? '0 1px 2px rgba(1, 1, 1, 0.6), 0 28px 64px -36px rgba(1, 1, 1, 0.95)'
    : '0 1px 2px rgba(24, 24, 24, 0.04), 0 28px 64px -36px rgba(24, 24, 24, 0.2)'

/** Small floating chip that sits above a card. */
export const floatShadow = (mode: ColorMode) =>
  mode === 'dark'
    ? '0 8px 24px -12px rgba(1, 1, 1, 0.9)'
    : '0 8px 24px -12px rgba(24, 24, 24, 0.35)'

/** Menus and popovers that float above the page. */
export const popShadow = (mode: ColorMode) =>
  mode === 'dark'
    ? '0 16px 40px -20px rgba(1, 1, 1, 0.95)'
    : '0 16px 40px -20px rgba(24, 24, 24, 0.28)'

/** Colour-blind-friendly series colours shared by charts and legends. */
export const chartColors: Record<ColorMode, readonly string[]> = {
  light: [
    brand.light.accent,
    brand.light.success,
    brand.light.danger,
    brand.light.done,
    brand.light.attention,
  ],
  dark: [
    brand.dark.accent,
    brand.dark.success,
    brand.dark.danger,
    brand.dark.done,
    brand.dark.attention,
  ],
}

/**
 * Шкала радиусов. Держим интерфейс собранным: без «таблеток» и
 * больших скруглений там, где они не несут смысла.
 */
export const radii = {
  subtle: 4,
  control: 8,
  surface: 12,
  panel: 16,
} as const

/** Neutral ramp, inverted in dark mode so `grey.50` stays a soft surface. */
const greys: Record<ColorMode, Record<number, string>> = {
  light: {
    50: brand.light.muted,
    100: '#EFEEF1',
    200: brand.light.border,
    300: '#B4B5BA',
    400: '#8E8F94',
    500: brand.light.accentLight,
    600: brand.light.textMuted,
    700: '#4A4A4C',
    800: brand.light.accent,
    900: brand.light.text,
  },
  dark: {
    // One step above the paper surface (#242425): at the same value the
    // assistant bubble disappears into the chat panel in dark mode.
    50: '#303032',
    100: '#2C2C2E',
    200: brand.dark.border,
    300: '#444446',
    400: '#5E5F63',
    500: brand.light.accentLight,
    600: '#9A9B9F',
    700: '#B9B9BD',
    800: '#DEDEE1',
    900: brand.dark.text,
  },
}

export function createAppTheme(mode: ColorMode) {
  const tokens = brand[mode]
  const { canvas, muted, text, textMuted, accent, accentHover, done } = tokens
  const hairline = tokens.border
  const paper = mode === 'dark' ? muted : canvas

  return createTheme({
    palette: {
      mode,
      primary: {
        main: accent,
        dark: accentHover,
        light: tokens.accentLight,
        contrastText: tokens.onEmphasis,
      },
      secondary: {
        main: done,
        dark: tokens.doneHover,
        light: tokens.doneLight,
        contrastText: tokens.onSecondary,
      },
      error: {
        main: tokens.danger,
        dark: tokens.dangerHover,
        light: tokens.dangerLight,
        contrastText: tokens.onEmphasis,
      },
      warning: {
        main: tokens.attention,
        dark: tokens.attentionHover,
        light: tokens.attentionLight,
        contrastText: tokens.onEmphasis,
      },
      info: {
        main: accent,
        dark: accentHover,
        light: tokens.accentLight,
        contrastText: tokens.onEmphasis,
      },
      success: {
        main: tokens.success,
        dark: tokens.successHover,
        light: tokens.successLight,
        contrastText: tokens.onEmphasis,
      },
      background: {
        default: canvas,
        paper,
      },
      text: {
        primary: text,
        secondary: textMuted,
        disabled: textAlpha(mode, 0.4),
      },
      divider: hairline,
      grey: greys[mode],
      action: {
        hover: textAlpha(mode, mode === 'dark' ? 0.08 : 0.05),
        hoverOpacity: mode === 'dark' ? 0.08 : 0.05,
        selected: accentAlpha(mode, mode === 'dark' ? 0.16 : 0.1),
        selectedOpacity: mode === 'dark' ? 0.16 : 0.1,
        focus: accentAlpha(mode, mode === 'dark' ? 0.24 : 0.16),
        focusOpacity: mode === 'dark' ? 0.24 : 0.16,
        disabled: textAlpha(mode, 0.34),
        disabledBackground: textAlpha(mode, mode === 'dark' ? 0.12 : 0.08),
        disabledOpacity: 0.34,
      },
    },
    shape: {
      borderRadius: radii.control,
    },
    typography: {
      fontFamily: '"Allo", system-ui, -apple-system, "Segoe UI", sans-serif',
      h1: {
        fontSize: 'clamp(2.5rem, 5vw, 4rem)',
        fontWeight: 500,
        lineHeight: 1.06,
        letterSpacing: '-0.03em',
      },
      h2: {
        fontSize: 'clamp(2rem, 4.2vw, 2.75rem)',
        fontWeight: 500,
        lineHeight: 1.12,
        letterSpacing: '-0.025em',
      },
      h3: {
        fontSize: '1.375rem',
        fontWeight: 600,
        lineHeight: 1.25,
        letterSpacing: '-0.02em',
      },
      // Card and dialog titles. Sections use h4, item headers use h5, so a
      // component never picks its own size for a heading.
      h4: {
        fontSize: '1.125rem',
        fontWeight: 600,
        lineHeight: 1.3,
        letterSpacing: '-0.015em',
      },
      h5: {
        fontSize: '1.0625rem',
        fontWeight: 600,
        lineHeight: 1.35,
        letterSpacing: '-0.01em',
      },
      // The one size for a headline number, always on tabular figures so a
      // changing value keeps its column.
      metric: {
        fontSize: '1.75rem',
        fontWeight: 600,
        lineHeight: 1.1,
        letterSpacing: '-0.02em',
        fontVariantNumeric: 'tabular-nums',
      },
      body1: {
        fontSize: '1.0625rem',
        lineHeight: 1.65,
        letterSpacing: '-0.005em',
      },
      body2: {
        fontSize: '0.9375rem',
        lineHeight: 1.6,
      },
      overline: {
        fontSize: '0.75rem',
        fontWeight: 600,
        lineHeight: 1.5,
        letterSpacing: '0.14em',
        textTransform: 'uppercase',
      },
      caption: {
        fontSize: '0.8125rem',
        lineHeight: 1.5,
      },
      button: {
        fontSize: '0.9375rem',
        fontWeight: 500,
        letterSpacing: '-0.005em',
        textTransform: 'none',
      },
    },
    components: {
      MuiCssBaseline: {
        styleOverrides: {
          // Exposed to plain CSS (selection, focus ring) so global styles
          // follow the active mode instead of hardcoding a hue.
          ':root': {
            '--mira-accent': accent,
            '--mira-on-accent': tokens.onEmphasis,
            // Plain CSS animations (theme reveal, streamed chunks) read their
            // timing from the same scale as the TypeScript motion.
            '--mira-duration-theme': `${durations.theme}ms`,
            '--mira-duration-stream': `${durations.stream}ms`,
            '--mira-duration-hover': `${durations.hover}ms`,
          },
          // The canvas is painted on `html` too, so overscroll and the area
          // behind the app never flash white in dark mode.
          html: {
            backgroundColor: canvas,
            colorScheme: mode,
          },
          body: {
            backgroundColor: canvas,
            fontFeatureSettings: '"kern", "liga"',
          },
        },
      },
      MuiPaper: {
        styleOverrides: {
          // MUI lays a light gradient over Paper in dark mode; we keep the
          // surfaces flat and let the border define the edge.
          root: {
            backgroundImage: 'none',
          },
        },
      },
      MuiContainer: {
        styleOverrides: {
          root: {
            paddingLeft: 24,
            paddingRight: 24,
            '@media (min-width: 600px)': {
              paddingLeft: 32,
              paddingRight: 32,
            },
          },
        },
      },
      MuiButton: {
        defaultProps: {
          disableElevation: true,
        },
        styleOverrides: {
          root: {
            borderRadius: radii.control,
            minHeight: 44,
            padding: '10px 20px',
            transition: `background-color ${durations.hover}ms ease, color ${durations.hover}ms ease, border-color ${durations.hover}ms ease, transform ${durations.press}ms ease`,
            '&:active': {
              transform: 'scale(0.96)',
            },
            // A scaled press is motion; users who ask for less get colour
            // feedback only.
            '@media (prefers-reduced-motion: reduce)': {
              '&:active': { transform: 'none' },
            },
            '&.MuiButton-containedPrimary': {
              boxShadow: 'none',
              '&:hover': {
                backgroundColor: accentHover,
                boxShadow: 'none',
              },
            },
          },
          outlined: {
            borderColor: hairline,
            color: text,
            backgroundColor: 'transparent',
            '&:hover': {
              borderColor: textAlpha(mode, 0.28),
              backgroundColor: textAlpha(mode, 0.03),
            },
          },
          text: {
            padding: '10px 12px',
            '&:hover': {
              backgroundColor: textAlpha(mode, 0.05),
            },
          },
          // The landing hero uses the same component as every other page; the
          // larger variant only changes height, not the whole type scale.
          sizeLarge: {
            minHeight: 52,
            padding: '14px 24px',
          },
        },
      },
      MuiButtonBase: {
        styleOverrides: {
          // One ring for every control; index.css paints plain focusable
          // elements (links, textareas) with the same colour.
          root: {
            '&.Mui-focusVisible': {
              outline: `2px solid ${accent}`,
              outlineOffset: 3,
            },
          },
        },
      },
      MuiIconButton: {
        styleOverrides: {
          root: {
            minWidth: 44,
            minHeight: 44,
          },
        },
      },
      MuiListItemButton: {
        styleOverrides: {
          root: {
            minHeight: 44,
            borderRadius: radii.control,
            transition: `background-color ${durations.hover}ms ease, color ${durations.hover}ms ease`,
          },
        },
      },
      MuiToggleButtonGroup: {
        styleOverrides: {
          root: {
            borderRadius: radii.control,
            gap: 2,
          },
          grouped: {
            border: `1px solid ${hairline}`,
            borderRadius: `${radii.control}px !important`,
            margin: 0,
          },
        },
      },
      MuiToggleButton: {
        styleOverrides: {
          root: {
            minHeight: 36,
            padding: '6px 12px',
            border: `1px solid ${hairline}`,
            textTransform: 'none',
            fontWeight: 500,
            color: textMuted,
            '&.Mui-selected': {
              backgroundColor: tokens.accentSoft,
              color: text,
              '&:hover': { backgroundColor: tokens.accentSoft },
            },
          },
        },
      },
      MuiLinearProgress: {
        styleOverrides: {
          root: {
            height: 4,
            borderRadius: radii.subtle,
          },
          bar: {
            borderRadius: radii.subtle,
          },
        },
      },
      MuiSkeleton: {
        styleOverrides: {
          root: {
            borderRadius: radii.subtle,
            backgroundColor: textAlpha(mode, mode === 'dark' ? 0.1 : 0.07),
          },
        },
      },
      MuiSnackbar: {
        defaultProps: {
          autoHideDuration: durations.noticeLong,
        },
      },
      MuiDialogActions: {
        styleOverrides: {
          root: {
            paddingInline: 24,
            paddingBottom: 16,
          },
        },
      },
      MuiAccordion: {
        defaultProps: {
          disableGutters: true,
          elevation: 0,
        },
        styleOverrides: {
          root: {
            background: 'transparent',
            boxShadow: 'none',
            borderBottom: `1px solid ${hairline}`,
            '&::before': { display: 'none' },
            '&.Mui-expanded': { margin: 0 },
          },
        },
      },
      MuiAccordionSummary: {
        styleOverrides: {
          root: {
            padding: 0,
            minHeight: 64,
            '&.Mui-expanded': { minHeight: 64 },
            '&:hover .MuiAccordionSummary-expandIconWrapper': {
              color: text,
            },
          },
          content: {
            margin: '12px 0',
            '&.Mui-expanded': { margin: '12px 0' },
          },
          expandIconWrapper: {
            color: textMuted,
            transition: `transform ${durations.hover}ms ease, color ${durations.hover}ms ease`,
          },
        },
      },
      MuiAccordionDetails: {
        styleOverrides: {
          root: {
            padding: 0,
            paddingInlineEnd: 48,
            paddingBottom: 16,
            color: textMuted,
          },
        },
      },
      MuiDialog: {
        styleOverrides: {
          paper: {
            borderRadius: radii.surface,
            border: `1px solid ${hairline}`,
            backgroundImage: 'none',
            boxShadow:
              mode === 'dark'
                ? '0 1px 2px rgba(1, 1, 1, 0.6), 0 32px 80px -32px rgba(1, 1, 1, 0.95)'
                : '0 1px 2px rgba(24, 24, 24, 0.04), 0 32px 80px -32px rgba(24, 24, 24, 0.32)',
          },
        },
      },
      MuiAvatar: {
        styleOverrides: {
          // The standard avatar is a 32 px square-ish tile; larger profile
          // avatars override the size locally.
          root: {
            borderRadius: radii.control,
            width: 32,
            height: 32,
          },
        },
      },
      MuiChip: {
        styleOverrides: {
          root: {
            borderRadius: radii.subtle,
          },
        },
      },
      MuiMenu: {
        styleOverrides: {
          paper: {
            borderRadius: radii.control,
          },
        },
      },
      MuiTextField: {
        defaultProps: {
          variant: 'outlined',
        },
      },
      MuiOutlinedInput: {
        styleOverrides: {
          root: {
            borderRadius: radii.control,
            backgroundColor: canvas,
            '& .MuiOutlinedInput-notchedOutline': {
              borderColor: hairline,
            },
            '&:hover .MuiOutlinedInput-notchedOutline': {
              borderColor: textAlpha(mode, 0.3),
            },
          },
        },
      },
    },
  })
}
