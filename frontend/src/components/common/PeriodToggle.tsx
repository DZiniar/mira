import {
  ToggleButton,
  ToggleButtonGroup,
  type SxProps,
  type Theme,
} from '@mui/material'

export type PeriodOption<T extends string> = {
  value: T
  label: string
}

export type PeriodToggleProps<T extends string> = {
  value: T
  options: readonly PeriodOption<T>[]
  onChange: (value: T) => void
  /** Accessible name, such as "Reporting period". */
  label: string
  sx?: SxProps<Theme>
}

/**
 * The period switch on Usage and Analytics. Same width, height and selected
 * fill in both places; the theme supplies the colour states.
 */
export function PeriodToggle<T extends string>({
  value,
  options,
  onChange,
  label,
  sx,
}: PeriodToggleProps<T>) {
  return (
    <ToggleButtonGroup
      exclusive
      value={value}
      onChange={(_event, next: T | null) => {
        if (next) onChange(next)
      }}
      aria-label={label}
      sx={[
        {
          flexShrink: 0,
          '& .MuiToggleButton-root': {
            minHeight: 44,
            minWidth: 88,
            px: 2,
          },
        },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      {options.map((option) => (
        <ToggleButton key={option.value} value={option.value}>
          {option.label}
        </ToggleButton>
      ))}
    </ToggleButtonGroup>
  )
}
