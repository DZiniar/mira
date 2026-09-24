import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import {
  Box,
  Button,
  List,
  ListItemButton,
  Skeleton,
  Typography,
} from '@mui/material'
import { ExpandMoreRounded } from '@mui/icons-material'
import { Link as RouterLink, useLocation } from 'react-router-dom'
import { radii } from '../../theme'
import {
  formatThreadTime,
  useChatThreads,
  type ChatThreadSummary,
} from '../../lib/chat-threads'
import {
  ENTER_EASE,
  EXIT_EASE,
  prefersReducedMotion,
  useEnterMotion,
} from '../../lib/motion'

/** How many conversations fit in the sidebar before it has to grow. */
const COLLAPSED_COUNT = 3
const COLLAPSE_DURATION = 280
/** Title widths of the placeholder rows, so the block reads as real rows. */
const SKELETON_TITLE_WIDTHS = ['62%', '46%', '71%']

/**
 * Workspace conversations under the Chat item. The three newest stay visible
 * by default; "Show all" expands the rest with a short height animation
 * inside the sidebar's scroll area.
 */
export function RecentChatList({ onNavigate }: { onNavigate: () => void }) {
  const { threads, error, loading } = useChatThreads()
  const { pathname } = useLocation()
  const [expanded, setExpanded] = useState(false)
  const extraListId = useId()
  const chevronRef = useRef<SVGSVGElement>(null)
  const chevronAngle = useRef(0)

  const firstThreads = threads.slice(0, COLLAPSED_COUNT)
  const extraThreads = threads.slice(COLLAPSED_COUNT)

  // The chevron turns over instead of jumping when the list opens or closes.
  useEffect(() => {
    const element = chevronRef.current
    if (!element || prefersReducedMotion()) return

    const from = chevronAngle.current
    const to = expanded ? 180 : 0
    chevronAngle.current = to

    const animation = element.animate(
      [
        { transform: `rotate(${from}deg)` },
        { transform: `rotate(${to}deg)` },
      ],
      { duration: COLLAPSE_DURATION, easing: ENTER_EASE, fill: 'forwards' },
    )

    return () => {
      animation.cancel()
    }
  }, [expanded])

  if (loading) {
    return <RecentChatSkeleton />
  }

  if (error) {
    return (
      <Typography
        variant="caption"
        component="p"
        sx={{ pl: 4.5, pr: 1, py: 0.5, color: 'text.secondary' }}
      >
        {error}
      </Typography>
    )
  }

  if (threads.length === 0) {
    return (
      <Typography
        variant="caption"
        component="p"
        sx={{ pl: 4.5, pr: 1, py: 0.5, color: 'text.secondary' }}
      >
        No conversations yet.
      </Typography>
    )
  }

  return (
    <Box sx={{ minWidth: 0 }}>
      <List
        component="div"
        aria-label="Recent conversations"
        disablePadding
        sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}
      >
        {firstThreads.map((thread, index) => (
          <RecentChatItem
            key={thread.id}
            thread={thread}
            index={index}
            active={pathname === `/dashboard/chats/${thread.id}`}
            onNavigate={onNavigate}
          />
        ))}
      </List>

      {extraThreads.length > 0 && (
        <AnimatedCollapse open={expanded} id={extraListId}>
          <List
            component="div"
            aria-label="Older conversations"
            disablePadding
            sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}
          >
            {extraThreads.map((thread, index) => (
              <RecentChatItem
                key={thread.id}
                thread={thread}
                index={index + firstThreads.length}
                active={pathname === `/dashboard/chats/${thread.id}`}
                onNavigate={onNavigate}
              />
            ))}
          </List>
        </AnimatedCollapse>
      )}

      {extraThreads.length > 0 && (
        <Button
          variant="text"
          size="small"
          onClick={() => setExpanded((value) => !value)}
          aria-expanded={expanded}
          aria-controls={extraListId}
          endIcon={
            <ExpandMoreRounded fontSize="small" ref={chevronRef} />
          }
          sx={{
            justifyContent: 'flex-start',
            minHeight: 44,
            pl: 4.5,
            pr: 1,
            ml: 0,
            fontSize: '0.8125rem',
            color: 'text.secondary',
            transition: 'color 160ms ease',
            '&:hover': { color: 'text.primary' },
          }}
        >
          {expanded ? 'Show less' : `Show all (${threads.length})`}
        </Button>
      )}
    </Box>
  )
}

/**
 * Placeholder rows for the first load of the list. They copy the real row
 * metrics (44 px tall, same insets) so nothing shifts when conversations
 * arrive, and the wave is the only motion here: the rows themselves are
 * static, so the panel stays calm while the chat is untouched.
 */
function RecentChatSkeleton() {
  const animation = prefersReducedMotion() ? false : 'wave'

  return (
    <Box
      aria-busy="true"
      sx={{
        pl: 4.5,
        pr: 1,
        minWidth: 0,
        display: 'flex',
        flexDirection: 'column',
        gap: 0.25,
      }}
    >
      {SKELETON_TITLE_WIDTHS.map((width) => (
        <Box
          key={width}
          aria-hidden
          sx={{
            minHeight: 44,
            display: 'flex',
            alignItems: 'center',
            gap: 1,
          }}
        >
          <Skeleton
            variant="rounded"
            animation={animation}
            width={width}
            height={10}
            sx={{
              flexShrink: 0,
              borderRadius: `${radii.subtle}px`,
              backgroundColor: 'action.hover',
            }}
          />
          <Skeleton
            variant="rounded"
            animation={animation}
            width={26}
            height={8}
            sx={{
              flexShrink: 0,
              ml: 'auto',
              borderRadius: `${radii.subtle}px`,
              backgroundColor: 'action.hover',
            }}
          />
        </Box>
      ))}
      <Typography
        variant="caption"
        role="status"
        sx={{
          position: 'absolute',
          width: 1,
          height: 1,
          overflow: 'hidden',
          clip: 'rect(0 0 0 0)',
          whiteSpace: 'nowrap',
        }}
      >
        Loading conversations…
      </Typography>
    </Box>
  )
}

type RecentChatItemProps = {
  thread: ChatThreadSummary
  index: number
  active: boolean
  onNavigate: () => void
}

/**
 * One conversation row. It fades and slides in with a small per-row stagger the
 * first time it appears, including the rows revealed by "Show all".
 */
function RecentChatItem({
  thread,
  index,
  active,
  onNavigate,
}: RecentChatItemProps) {
  const ref = useEnterMotion<HTMLAnchorElement>({
    delay: Math.min(index, 5) * 40,
  })
  const to = `/dashboard/chats/${thread.id}`

  return (
    <ListItemButton
      ref={ref}
      component={RouterLink}
      to={to}
      selected={active}
      aria-current={active ? 'page' : undefined}
      onClick={onNavigate}
      sx={{
        minHeight: 44,
        pl: 4.5,
        pr: 1,
        py: 0.25,
        gap: 1,
        alignItems: 'center',
        borderRadius: `${radii.control}px`,
        color: 'text.secondary',
        transition: 'background-color 160ms ease, color 160ms ease',
        '&:hover': {
          color: 'text.primary',
          backgroundColor: 'action.hover',
        },
        '&.Mui-selected': {
          color: 'text.primary',
          backgroundColor: 'action.selected',
        },
        '&.Mui-selected:hover': {
          backgroundColor: 'action.focus',
        },
      }}
    >
      <Typography
        variant="body2"
        noWrap
        // The row is one line; keep the cut title readable on hover.
        title={thread.title}
        sx={{
          flex: 1,
          minWidth: 0,
          fontSize: '0.8125rem',
          fontWeight: active ? 600 : 500,
          color: 'inherit',
        }}
      >
        {thread.title}
      </Typography>
      <Typography
        variant="caption"
        component="span"
        sx={{ flexShrink: 0, color: 'text.secondary' }}
      >
        {formatThreadTime(thread.updatedAt)}
      </Typography>
    </ListItemButton>
  )
}

type AnimatedCollapseProps = {
  open: boolean
  id: string
  children: ReactNode
}

/**
 * Height reveal for the older conversations. The rows stay
 * mounted behind an inert wrapper, so a closed list is unreachable by keyboard
 * while the wrapper settles on `height: auto` when open.
 */
function AnimatedCollapse({ open, id, children }: AnimatedCollapseProps) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const element = ref.current
    if (!element) return

    if (prefersReducedMotion()) {
      element.style.height = open ? 'auto' : '0px'
      return
    }

    const from = element.getBoundingClientRect().height
    const to = open ? element.scrollHeight : 0
    element.style.height = `${from}px`

    const animation = element.animate(
      [{ height: `${from}px` }, { height: `${to}px` }],
      {
        duration: COLLAPSE_DURATION,
        easing: open ? ENTER_EASE : EXIT_EASE,
        fill: 'forwards',
      },
    )

    animation.finished
      .then(() => {
        element.style.height = open ? 'auto' : '0px'
        animation.cancel()
      })
      .catch(() => undefined)

    return () => {
      animation.cancel()
    }
  }, [open])

  return (
    <div
      ref={ref}
      id={id}
      inert={!open}
      aria-hidden={!open}
      style={{ height: 0, overflow: 'hidden' }}
    >
      {children}
    </div>
  )
}
