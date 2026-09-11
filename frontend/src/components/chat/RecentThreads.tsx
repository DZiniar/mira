import {
  Box,
  CircularProgress,
  IconButton,
  ListItemButton,
  Stack,
  Tooltip,
  Typography,
} from '@mui/material'
import { AddCommentOutlined } from '@mui/icons-material'
import { radii } from '../../theme'
import {
  formatThreadTime,
  type ChatThreadSummary,
} from '../../lib/chat-threads'

type RecentThreadsProps = {
  threads: readonly ChatThreadSummary[]
  activeThreadId: string | null
  loadingThreadId: string | null
  error: string | null
  onSelect: (threadId: string) => void
  onNew: () => void
}

/**
 * Conversation history rail: the newest saved threads, with the active one
 * highlighted. Selecting an item loads it into the chat panel.
 */
export function RecentThreads({
  threads,
  activeThreadId,
  loadingThreadId,
  error,
  onSelect,
  onNew,
}: RecentThreadsProps) {
  return (
    <Stack
      component="nav"
      aria-label="Recent conversations"
      sx={{
        height: '100%',
        minHeight: 0,
        backgroundColor: 'rgba(247, 242, 232, 0.65)',
      }}
    >
      <Stack
        direction="row"
        spacing={1}
        sx={{
          alignItems: 'center',
          pl: 2,
          pr: 1,
          py: 1.5,
          flexShrink: 0,
          borderBottom: '1px solid',
          borderColor: 'divider',
        }}
      >
        <Typography
          variant="overline"
          component="h2"
          sx={{ flex: 1, color: 'text.secondary' }}
        >
          Recent
        </Typography>
        <Tooltip title="Start a new conversation">
          <IconButton
            size="small"
            aria-label="Start a new conversation"
            onClick={onNew}
            sx={{ color: 'text.secondary' }}
          >
            <AddCommentOutlined fontSize="small" />
          </IconButton>
        </Tooltip>
      </Stack>

      <Box
        sx={{
          flex: 1,
          minHeight: 0,
          overflowY: 'auto',
          overscrollBehavior: 'contain',
          px: 1,
          py: 1.5,
        }}
      >
        {error ? (
          <Typography
            variant="caption"
            component="p"
            sx={{ px: 1, py: 2, color: 'text.secondary' }}
          >
            {error}
          </Typography>
        ) : threads.length === 0 ? (
          <Typography
            variant="caption"
            component="p"
            sx={{ px: 1, py: 2, color: 'text.secondary' }}
          >
            No conversations yet. Your chats will appear here.
          </Typography>
        ) : (
          <Stack spacing={0.5}>
            {threads.map((thread) => {
              const isActive = thread.id === activeThreadId
              const isLoading = thread.id === loadingThreadId

              return (
                <ListItemButton
                  key={thread.id}
                  selected={isActive}
                  onClick={() => onSelect(thread.id)}
                  aria-current={isActive ? 'true' : undefined}
                  sx={{
                    flexDirection: 'column',
                    alignItems: 'stretch',
                    gap: 0.25,
                    px: 1.5,
                    py: 1,
                    borderRadius: `${radii.control}px`,
                    '&.Mui-selected': {
                      backgroundColor: 'rgba(30, 91, 69, 0.1)',
                      '&:hover': {
                        backgroundColor: 'rgba(30, 91, 69, 0.14)',
                      },
                    },
                  }}
                >
                  <Stack
                    direction="row"
                    spacing={1}
                    sx={{ alignItems: 'center' }}
                  >
                    <Typography
                      variant="body2"
                      noWrap
                      sx={{ flex: 1, fontWeight: 600 }}
                    >
                      {thread.title}
                    </Typography>
                    {isLoading ? (
                      <CircularProgress size={12} sx={{ flexShrink: 0 }} />
                    ) : (
                      <Typography
                        variant="caption"
                        component="span"
                        sx={{ flexShrink: 0, color: 'text.secondary' }}
                      >
                        {formatThreadTime(thread.updatedAt)}
                      </Typography>
                    )}
                  </Stack>
                  {thread.preview && (
                    <Typography
                      variant="caption"
                      noWrap
                      component="span"
                      sx={{ color: 'text.secondary' }}
                    >
                      {thread.preview}
                    </Typography>
                  )}
                </ListItemButton>
              )
            })}
          </Stack>
        )}
      </Box>
    </Stack>
  )
}
