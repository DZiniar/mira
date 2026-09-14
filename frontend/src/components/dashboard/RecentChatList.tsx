import { useState } from 'react'
import {
  Box,
  Button,
  List,
  ListItemButton,
  Typography,
} from '@mui/material'
import { ExpandLessRounded, ExpandMoreRounded } from '@mui/icons-material'
import { Link as RouterLink, useLocation } from 'react-router-dom'
import { radii } from '../../theme'
import { formatThreadTime, useChatThreads } from '../../lib/chat-threads'

/** How many conversations fit in the sidebar before it has to grow. */
const COLLAPSED_COUNT = 3

/**
 * Workspace conversations under the Chat item. The three newest stay visible
 * by default; "Show all" expands the list inside the sidebar's scroll area.
 */
export function RecentChatList({ onNavigate }: { onNavigate: () => void }) {
  const { threads, error } = useChatThreads()
  const { pathname } = useLocation()
  const [expanded, setExpanded] = useState(false)

  const visible = expanded ? threads : threads.slice(0, COLLAPSED_COUNT)

  if (error) {
    return (
      <Typography
        variant="caption"
        component="p"
        sx={{ pl: 6, pr: 1, py: 0.5, color: 'text.secondary' }}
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
        sx={{ pl: 6, pr: 1, py: 0.5, color: 'text.secondary' }}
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
        {visible.map((thread) => {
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
                pl: 6,
                pr: 1,
                py: 0.5,
                gap: 1,
                alignItems: 'center',
                borderRadius: `${radii.control}px`,
                color: 'text.secondary',
                '&:hover': {
                  color: 'text.primary',
                  backgroundColor: 'rgba(29, 26, 21, 0.05)',
                },
                '&.Mui-selected': {
                  color: 'text.primary',
                  backgroundColor: 'rgba(27, 88, 65, 0.08)',
                },
                '&.Mui-selected:hover': {
                  backgroundColor: 'rgba(27, 88, 65, 0.12)',
                },
              }}
            >
              <Typography
                variant="body2"
                noWrap
                sx={{
                  flex: 1,
                  minWidth: 0,
                  fontSize: '0.875rem',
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
        })}
      </List>

      {threads.length > COLLAPSED_COUNT && (
        <Button
          variant="text"
          size="small"
          onClick={() => setExpanded((value) => !value)}
          endIcon={
            expanded ? (
              <ExpandLessRounded fontSize="small" />
            ) : (
              <ExpandMoreRounded fontSize="small" />
            )
          }
          sx={{
            justifyContent: 'flex-start',
            minHeight: 44,
            pl: 6,
            pr: 1,
            ml: 0,
            color: 'text.secondary',
          }}
        >
          {expanded ? 'Show less' : `Show all (${threads.length})`}
        </Button>
      )}
    </Box>
  )
}
