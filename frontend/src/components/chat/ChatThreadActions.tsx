import { useState } from 'react'
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Snackbar,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material'
import {
  CheckRounded,
  ContentCopyRounded,
  FileDownloadOutlined,
  IosShareRounded,
  LinkRounded,
  ShareOutlined,
} from '@mui/icons-material'
import { createChatShareLink, downloadChatExport } from '../../lib/chat-share'

const headerAction = {
  width: 44,
  height: 44,
  color: 'text.secondary',
  '&:hover': { color: 'text.primary', backgroundColor: 'rgba(29, 26, 21, 0.06)' },
  '&.Mui-disabled': { color: 'rgba(29, 26, 21, 0.25)' },
} as const

type ChatThreadActionsProps = {
  threadId: string | null
  title: string
}

/**
 * Header controls for the open conversation: a public read-only share link and
 * a Markdown transcript download. Both need a saved thread, so they stay
 * disabled until the first message creates one.
 */
export function ChatThreadActions({ threadId, title }: ChatThreadActionsProps) {
  const [open, setOpen] = useState(false)
  const [link, setLink] = useState<string | null>(null)
  const [linkError, setLinkError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [creating, setCreating] = useState(false)

  const openShareDialog = () => {
    setOpen(true)
    // One link per thread: never create a second one.
    if (!threadId || link || creating) return

    setCreating(true)
    setLinkError(null)
    createChatShareLink(threadId).then(
      (url) => {
        setLink(url)
        setCreating(false)
      },
      () => {
        setLinkError('Could not create a share link. Try again.')
        setCreating(false)
      },
    )
  }

  const copyLink = () => {
    if (!link || !navigator.clipboard) return
    void navigator.clipboard.writeText(link).then(
      () => {
        setCopied(true)
        window.setTimeout(() => setCopied(false), 1600)
      },
      () => setLinkError('Could not copy the link. Copy it manually.'),
    )
  }

  const shareNatively = () => {
    if (!link) return
    void navigator.share({ title, url: link }).catch(() => {
      // The user dismissed the sheet; the link is still in the field.
    })
  }

  const exportConversation = () => {
    if (!threadId) return
    downloadChatExport(threadId, title).catch(() => {
      setNotice('Could not export the conversation.')
    })
  }

  const canShare = Boolean(navigator.share)

  return (
    <>
      <Tooltip title="Export conversation">
        <span>
          <IconButton
            aria-label="Export conversation"
            disabled={!threadId}
            onClick={exportConversation}
            sx={{ ...headerAction, display: { xs: 'none', sm: 'inline-flex' } }}
          >
            <FileDownloadOutlined fontSize="small" />
          </IconButton>
        </span>
      </Tooltip>
      <Tooltip title="Share conversation">
        <span>
          <IconButton
            aria-label="Share conversation"
            disabled={!threadId}
            onClick={openShareDialog}
            sx={headerAction}
          >
            <ShareOutlined fontSize="small" />
          </IconButton>
        </span>
      </Tooltip>

      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle sx={{ pb: 1 }}>Share this conversation</DialogTitle>
        <DialogContent>
          <Typography variant="body2" sx={{ color: 'text.secondary', mb: 2 }}>
            Anyone with the link can read this chat. Messages stay in place;
            the link is read-only.
          </Typography>
          {linkError && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {linkError}
            </Alert>
          )}
          <TextField
            value={link ?? (creating ? 'Creating link…' : '')}
            placeholder="Share link"
            fullWidth
            size="small"
            slotProps={{
              input: {
                readOnly: true,
                startAdornment: (
                  <LinkRounded fontSize="small" sx={{ mr: 1, color: 'text.secondary' }} />
                ),
              },
            }}
          />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 3 }}>
          <Button onClick={() => setOpen(false)}>Close</Button>
          {canShare && (
            <Button
              variant="outlined"
              startIcon={<IosShareRounded />}
              onClick={shareNatively}
              disabled={!link}
            >
              Share…
            </Button>
          )}
          <Button
            variant="contained"
            startIcon={copied ? <CheckRounded /> : <ContentCopyRounded />}
            onClick={copyLink}
            disabled={!link}
          >
            {copied ? 'Copied' : 'Copy link'}
          </Button>
        </DialogActions>
      </Dialog>
      <Snackbar
        open={notice !== null}
        autoHideDuration={3200}
        onClose={() => setNotice(null)}
        message={notice}
      />
    </>
  )
}
