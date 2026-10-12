import type { ReactNode } from 'react'
import { Box, Stack, Typography } from '@mui/material'

export type ChartHeadingProps = {
  title?: string | undefined
  subtitle?: string | undefined
  /** Compact type for a chart inside a chat reply. */
  dense?: boolean
}

/** Title and one line of context above a chart. */
export function ChartHeading({ title, subtitle, dense = false }: ChartHeadingProps) {
  if (!title) return null

  return (
    <Box>
      <Typography
        variant={dense ? 'caption' : 'h4'}
        component={dense ? 'p' : 'h2'}
        sx={dense ? { fontWeight: 600, lineHeight: 1.35 } : undefined}
      >
        {title}
      </Typography>
      {subtitle && (
        <Typography variant="caption" component="p" sx={{ color: 'text.secondary' }}>
          {subtitle}
        </Typography>
      )}
    </Box>
  )
}

export type LegendDotProps = {
  color: string
  label: string
}

/** A series legend: one colour dot and its label. */
export function LegendDot({ color, label }: LegendDotProps) {
  return (
    <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
      <Box
        aria-hidden="true"
        sx={{
          width: 8,
          height: 8,
          borderRadius: '50%',
          flexShrink: 0,
          backgroundColor: color,
        }}
      />
      <Typography variant="caption" sx={{ color: 'text.secondary' }}>
        {label}
      </Typography>
    </Stack>
  )
}

export type LabelValueRowProps = {
  label: ReactNode
  value: ReactNode
  /** Optional second line under the label, such as a share. */
  detail?: ReactNode
}

/** A label on the left and its value on the right, on one baseline. */
export function LabelValueRow({ label, value, detail }: LabelValueRowProps) {
  return (
    <Stack direction="row" spacing={2} sx={{ alignItems: 'baseline', justifyContent: 'space-between' }}>
      <Box sx={{ minWidth: 0 }}>
        {label}
        {detail}
      </Box>
      <Box sx={{ flexShrink: 0 }}>{value}</Box>
    </Stack>
  )
}
