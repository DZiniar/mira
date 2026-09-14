import { createTheme } from '@mui/material/styles'

/**
 * Primer-style roles, not hues. Every token is named for the job it does, so a
 * component never has to know which palette it sits in. Literals live here and
 * nowhere else; the rest of the app reads roles from the theme or from `brand`.
 */
export const brand = {
  canvas: '#FFFFFF',
  muted: '#F6F8FA',
  border: '#D1D9E0',
  text: '#1F2328',
  textMuted: '#59636E',
  accent: '#0969DA',
  accentHover: '#0550AE',
  accentLight: '#218BFF',
  accentSoft: '#DDF4FF',
  success: '#1F883D',
  successHover: '#1A7F37',
  successLight: '#4AC26B',
  danger: '#CF222E',
  dangerHover: '#A40E26',
  dangerLight: '#FF8182',
  done: '#8250DF',
  doneHover: '#6639BA',
  doneLight: '#A475F9',
  attention: '#9A6700',
  attentionHover: '#7D4E00',
  attentionLight: '#BF8700',
  onEmphasis: '#FFFFFF',
} as const

/** Builds a neutral overlay from the text token instead of pure black. */
export const textAlpha = (alpha: number) => `rgba(31, 35, 40, ${alpha})`

/** Builds an accent-tinted wash for selected or highlighted surfaces. */
export const accentAlpha = (alpha: number) => `rgba(9, 105, 218, ${alpha})`

/** Builds a done-tinted glow used by hero and CTA gradients. */
export const doneAlpha = (alpha: number) => `rgba(130, 80, 223, ${alpha})`

const canvas = brand.canvas
const muted = brand.muted
const text = brand.text
const textMuted = brand.textMuted
const accent = brand.accent
const accentHover = brand.accentHover
const done = brand.done
const hairline = brand.border

/** Colour-blind-friendly series colours shared by charts and legends. */
export const chartColors = [
  brand.accent,
  brand.success,
  brand.danger,
  brand.done,
  brand.attention,
] as const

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

export const theme = createTheme({
  palette: {
    mode: 'light',
    primary: {
      main: accent,
      dark: accentHover,
      light: brand.accentLight,
      contrastText: brand.onEmphasis,
    },
    secondary: {
      main: done,
      dark: brand.doneHover,
      light: brand.doneLight,
      contrastText: brand.onEmphasis,
    },
    error: {
      main: brand.danger,
      dark: brand.dangerHover,
      light: brand.dangerLight,
      contrastText: brand.onEmphasis,
    },
    warning: {
      main: brand.attention,
      dark: brand.attentionHover,
      light: brand.attentionLight,
      contrastText: brand.onEmphasis,
    },
    info: {
      main: accent,
      dark: accentHover,
      light: brand.accentLight,
      contrastText: brand.onEmphasis,
    },
    success: {
      main: brand.success,
      dark: brand.successHover,
      light: brand.successLight,
      contrastText: brand.onEmphasis,
    },
    background: {
      default: canvas,
      paper: canvas,
    },
    text: {
      primary: text,
      secondary: textMuted,
      disabled: textAlpha(0.4),
    },
    divider: hairline,
    grey: {
      50: muted,
      100: '#EAEEF2',
      200: brand.border,
      300: '#AFB8C1',
      400: '#8C959F',
      500: '#6E7781',
      600: '#57606A',
      700: '#424A53',
      800: '#32383F',
      900: brand.text,
    },
    action: {
      hover: textAlpha(0.05),
      hoverOpacity: 0.05,
      selected: accentAlpha(0.1),
      selectedOpacity: 0.1,
      focus: accentAlpha(0.16),
      focusOpacity: 0.16,
      disabled: textAlpha(0.34),
      disabledBackground: textAlpha(0.08),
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
        body: {
          backgroundColor: canvas,
          fontFeatureSettings: '"kern", "liga"',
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
          padding: '12px 20px',
          transition:
            'background-color 200ms ease, color 200ms ease, border-color 200ms ease, transform 120ms ease',
          '&:active': {
            transform: 'scale(0.96)',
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
            borderColor: textAlpha(0.28),
            backgroundColor: textAlpha(0.03),
          },
        },
        text: {
          padding: '12px',
          '&:hover': {
            backgroundColor: textAlpha(0.05),
          },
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
          transition: 'transform 200ms ease, color 200ms ease',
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
            '0 1px 2px rgba(31, 35, 40, 0.04), 0 32px 80px -32px rgba(31, 35, 40, 0.32)',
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
            borderColor: textAlpha(0.3),
          },
        },
      },
    },
  },
})
