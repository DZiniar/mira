import { createTheme } from '@mui/material/styles'

const ink = '#211D17'
const inkMuted = '#6C6458'
const cream = '#F7F2E8'
const surface = '#FFFCF5'
const green = '#1E5B45'
const greenDark = '#174836'
const terracotta = '#A8502D'
const hairline = 'rgba(33, 29, 23, 0.12)'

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
      contrastText: '#FBF7EF',
    },
    secondary: {
      main: terracotta,
      contrastText: '#FFF8F2',
    },
    background: {
      default: cream,
      paper: surface,
    },
    text: {
      primary: ink,
      secondary: inkMuted,
    },
    divider: hairline,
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
            borderColor: 'rgba(33, 29, 23, 0.28)',
            backgroundColor: 'rgba(33, 29, 23, 0.04)',
          },
        },
        text: {
          padding: '12px',
          '&:hover': {
            backgroundColor: 'rgba(33, 29, 23, 0.05)',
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
            '0 1px 2px rgba(33, 29, 23, 0.04), 0 32px 80px -32px rgba(33, 29, 23, 0.32)',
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
          backgroundColor: '#FFFDF9',
          '& .MuiOutlinedInput-notchedOutline': {
            borderColor: hairline,
          },
          '&:hover .MuiOutlinedInput-notchedOutline': {
            borderColor: 'rgba(33, 29, 23, 0.3)',
          },
        },
      },
    },
  },
})
