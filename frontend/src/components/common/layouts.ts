/** Page padding: the same top and bottom on every screen. */
export const pageSx = {
  flex: 1,
  py: { xs: 3, md: 4 },
} as const

/** KPI tiles: one column, two, then four. */
export const statGrid = {
  display: 'grid',
  gridTemplateColumns: {
    xs: '1fr',
    sm: 'repeat(2, minmax(0, 1fr))',
    lg: 'repeat(4, minmax(0, 1fr))',
  },
  gap: 3,
} as const

/** Content cards: one column, two, then three. */
export const cardGrid = {
  display: 'grid',
  gridTemplateColumns: {
    xs: '1fr',
    md: 'repeat(2, minmax(0, 1fr))',
    lg: 'repeat(3, minmax(0, 1fr))',
  },
  gap: 3,
} as const
