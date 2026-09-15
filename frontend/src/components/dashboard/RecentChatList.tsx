import { useId, useState } from 'react'
import {
  Box,
  Button,
  Collapse,
  List,
  ListItemButton,
  Typography,
  useMediaQuery,
} from '@mui/material'
import { ExpandMoreRounded } from '@mui/icons-material'
import { Link as RouterLink, useLocation } from 'react-router-dom'
import { radii } from '../../theme'
import {
  formatThreadTime,
  useChatThreads,
  type ChatThreadSummary,
} from '../../lib/chat-threads'

/** How many conversations fit in the sidebar before it has to grow. */
const COLLAPSED_COUNT = 3

/**
 * Workspace conversations under the Chat item. The three newest stay visible
 * by default; "Show all" expands the rest with a short height animation
 * inside the sidebar's scroll area.
 */
export function RecentChatList({ onNavigate }: { onNavigate: () => void }) {
  const { threads, error } = useChatThreads()
  const { pathname } = useLocation()
  const [expanded, setExpanded] = useState(false)
  const extraListId = useId()
  const reduceMotion = useMediaQuery('(prefers-reduced-motion: reduce)')

  const firstThreads = threads.slice(0, COLLAPSED_COUNT)
  const extraThreads = threads.slice(COLLAPSED_COUNT)

  const renderThread = (thread: ChatThreadSummary, index: number) => {
    const to = `/dashboard/chats/${thread.id}`
    const active = pathname === to

    return (
      <ListItemButton
        key={thread.id}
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
          animation: 'mira-recent-in 220ms ease-out both',
          animationDelay: `${Math.min(index, 5) * 30}ms`,
          transition:
            'background-color 160ms ease, color 160ms ease',
          '&:hover': {
            color: 'text.primary',
            backgroundColor: 'rgba(31, 35, 40, 0.05)',
          },
          '&.Mui-selected': {
            color: 'text.primary',
            backgroundColor: 'rgba(9, 105, 218, 0.08)',
          },
          '&.Mui-selected:hover': {
            backgroundColor: 'rgba(9, 105, 218, 0.12)',
          },
        }}
      >
        <Typography
          variant="body2"
          noWrap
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
        {firstThreads.map(renderThread)}
      </List>

      {extraThreads.length > 0 && (
        <Collapse
          in={expanded}
          timeout={reduceMotion ? 0 : 220}
          easing={{
            enter: 'cubic-bezier(0.2, 0, 0, 1)',
            exit: 'cubic-bezier(0.4, 0, 1, 1)',
          }}
          unmountOnExit
        >
          <List
            id={extraListId}
            component="div"
            aria-label="Older conversations"
            disablePadding
            sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}
          >
            {extraThreads.map((thread, index) =>
              renderThread(thread, index + firstThreads.length),
            )}
          </List>
        </Collapse>
      )}

      {extraThreads.length > 0 && (
        <Button
          variant="text"
          size="small"
          onClick={() => setExpanded((value) => !value)}
          aria-expanded={expanded}
          aria-controls={extraListId}
          endIcon={
            <ExpandMoreRounded
              fontSize="small"
              sx={{
                transition: 'transform 220ms cubic-bezier(0.2, 0, 0, 1)',
                transform: expanded ? 'rotate(180deg)' : 'none',
              }}
            />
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
