import { createTheme } from '@mui/material/styles'

/**
 * Brand palette: warm paper neutrals, a deep evergreen as the primary and
 * burnt clay as the accent. The ramps below are the only place colour
 * literals live in the theme, so the UI keeps one warm temperature.
 */
export const brand = {
  ink: '#1D1A15',
  inkMuted: '#5F584C',
  cream: '#F7F2E7',
  sand: '#F1E9DB',
  surface: '#FFFDF8',
  surfaceRaised: '#FFFFFF',
  green: '#1B5841',
  greenDark: '#133F2E',
  greenLight: '#2E7A5C',
  greenWash: '#DCE9E1',
  clay: '#AF5028',
  clayDark: '#8C3D1C',
  clayLight: '#C9744C',
  clayWash: '#F4E1D4',
  gold: '#B8862F',
  teal: '#4E6E7E',
  onGreen: '#FBF8F0',
  onClay: '#FFF8F2',
} as const

/** Builds an ink-tinted overlay so surfaces stay warm instead of grey. */
export const inkAlpha = (alpha: number) =>
  `rgba(29, 26, 21, ${alpha})`

/** Builds a green-tinted wash for selected or highlighted surfaces. */
export const greenAlpha = (alpha: number) =>
  `rgba(27, 88, 65, ${alpha})`

/** Builds a clay-tinted glow used by hero and CTA gradients. */
export const clayAlpha = (alpha: number) =>
  `rgba(175, 80, 40, ${alpha})`

const ink = brand.ink
const inkMuted = brand.inkMuted
const cream = brand.cream
const surface = brand.surface
const green = brand.green
const greenDark = brand.greenDark
const terracotta = brand.clay
const hairline = inkAlpha(0.12)

/** Colour-blind-friendly series colours shared by charts and legends. */
export const chartColors = [
  brand.green,
  brand.clay,
  '#6F8F7B',
  '#C08A3E',
  brand.teal,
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
      main: green,
      dark: greenDark,
      light: brand.greenLight,
      contrastText: brand.onGreen,
    },
    secondary: {
      main: terracotta,
      dark: brand.clayDark,
      light: brand.clayLight,
      contrastText: brand.onClay,
    },
    error: {
      main: '#A32A1F',
      dark: '#7E1D15',
      light: '#C6554A',
      contrastText: '#FFF8F5',
    },
    warning: {
      main: '#9A6A12',
      dark: '#78500A',
      light: '#C08A3E',
      contrastText: '#FFF9EF',
    },
    info: {
      main: '#3F6678',
      dark: '#2F4D5C',
      light: '#648895',
      contrastText: '#F5FAFC',
    },
    success: {
      main: '#2C6A4E',
      dark: '#1F5139',
      light: '#4E8A6C',
      contrastText: '#F5FBF7',
    },
    background: {
      default: cream,
      paper: surface,
    },
    text: {
      primary: ink,
      secondary: inkMuted,
      disabled: inkAlpha(0.4),
    },
    divider: hairline,
    grey: {
      50: '#FAF6EE',
      100: brand.sand,
      200: '#E8DFCF',
      300: '#D7CBB5',
      400: '#B5AA96',
      500: '#8C8272',
      600: '#6B6355',
      700: '#514A3F',
      800: '#36302A',
      900: brand.ink,
    },
    action: {
      hover: inkAlpha(0.05),
      hoverOpacity: 0.05,
      selected: greenAlpha(0.1),
      selectedOpacity: 0.1,
      focus: greenAlpha(0.16),
      focusOpacity: 0.16,
      disabled: inkAlpha(0.34),
      disabledBackground: inkAlpha(0.08),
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
          backgroundColor: cream,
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
              backgroundColor: greenDark,
              boxShadow: 'none',
            },
          },
        },
        outlined: {
          borderColor: hairline,
          color: ink,
          backgroundColor: 'transparent',
          '&:hover': {
            borderColor: inkAlpha(0.28),
            backgroundColor: inkAlpha(0.04),
          },
        },
        text: {
          padding: '12px',
          '&:hover': {
            backgroundColor: inkAlpha(0.05),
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
            color: ink,
          },
        },
        content: {
          margin: '12px 0',
          '&.Mui-expanded': { margin: '12px 0' },
        },
        expandIconWrapper: {
          color: inkMuted,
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
          color: inkMuted,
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
            '0 1px 2px rgba(29, 26, 21, 0.04), 0 32px 80px -32px rgba(29, 26, 21, 0.32)',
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
          backgroundColor: brand.surface,
          '& .MuiOutlinedInput-notchedOutline': {
            borderColor: hairline,
          },
          '&:hover .MuiOutlinedInput-notchedOutline': {
            borderColor: inkAlpha(0.3),
          },
        },
      },
    },
  },
})
