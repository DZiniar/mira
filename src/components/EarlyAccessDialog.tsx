import { useState } from 'react'
import {
  Box,
  Button,
  Dialog,
  DialogContent,
  IconButton,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import { CheckCircleRounded, CloseRounded } from '@mui/icons-material'

type EarlyAccessDialogProps = {
  open: boolean
  onClose: () => void
}

export function EarlyAccessDialog({ open, onClose }: EarlyAccessDialogProps) {
  const [submitted, setSubmitted] = useState(false)

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="xs"
      fullWidth
      aria-labelledby="early-access-title"
      aria-describedby="early-access-description"
      slotProps={{
        transition: {
          onExited: () => setSubmitted(false),
        },
      }}
    >
      <DialogContent sx={{ p: { xs: 3, sm: 4 } }}>
        <IconButton
          aria-label="Close"
          onClick={onClose}
          sx={{
            position: 'absolute',
            top: 12,
            right: 12,
            color: 'text.secondary',
          }}
        >
          <CloseRounded />
        </IconButton>

        {submitted ? (
          <Stack sx={{ alignItems: 'flex-start', py: 1 }}>
            <CheckCircleRounded
              sx={{ fontSize: 44, color: 'primary.main', mb: 2 }}
              aria-hidden="true"
            />
            <Typography
              id="early-access-title"
              variant="h3"
              component="h2"
              sx={{ mb: 1.5 }}
            >
              You&apos;re on the list.
            </Typography>
            <Typography
              id="early-access-description"
              variant="body2"
              sx={{ color: 'text.secondary', mb: 3 }}
            >
              We&apos;ll send one email as soon as a spot opens. No newsletter,
              no noise.
            </Typography>
            <Button variant="outlined" onClick={onClose}>
              Close
            </Button>
          </Stack>
        ) : (
          <>
            <Typography
              id="early-access-title"
              variant="h3"
              component="h2"
              sx={{ mb: 1.5, pr: 4 }}
            >
              Mira is opening gradually.
            </Typography>
            <Typography
              id="early-access-description"
              variant="body2"
              sx={{ color: 'text.secondary' }}
            >
              Leave your email and we&apos;ll send an invite as soon as a spot
              opens. Sign-in is the next thing we are building.
            </Typography>

            <Box
              component="form"
              noValidate
              onSubmit={(event) => {
                event.preventDefault()
                // TODO: connect to the backend / waitlist service.
                setSubmitted(true)
              }}
              sx={{ mt: 3 }}
            >
              <TextField
                label="Email"
                name="email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                required
                fullWidth
                autoFocus
              />
              <Button
                type="submit"
                variant="contained"
                fullWidth
                sx={{ mt: 2 }}
              >
                Request access
              </Button>
              <Typography
                variant="caption"
                component="p"
                sx={{ mt: 1.5, color: 'text.secondary' }}
              >
                No spam. Just one email when your invite is ready.
              </Typography>
            </Box>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
