import type { ReactNode } from 'react'
import { Box, type SxProps, type Theme } from '@mui/material'
import { useChartReveal } from '../lib/motion'

type ChartFrameProps = {
  /** Describes the chart for assistive technology. */
  label: string
  sx?: SxProps<Theme>
  children: ReactNode
}

/**
 * Wrapper around every chart card. Charts animate through the Web Animations
 * API rather than the MUI chart transitions (which run at a fixed 300 ms), so
 * the entrance can be as calm as the rest of the app. Key it by the selected
 * period to replay the reveal when the data changes.
 */
export function ChartFrame({ label, sx, children }: ChartFrameProps) {
  const ref = useChartReveal<HTMLDivElement>()

  return (
    <Box ref={ref} role="img" aria-label={label} sx={sx}>
      {children}
    </Box>
  )
}
