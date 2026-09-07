import { Box, Typography } from '@mui/material'
import { useTokenUsage } from '../../lib/token-usage'

const tokenFormat = new Intl.NumberFormat('en-US')

/**
 * Token spend of the finished replies, read from the localStorage-backed
 * counter. Sits in the chat header so the cost stays visible while chatting.
 */
export function TokenUsage() {
  const usage = useTokenUsage()
  const total = usage.inputTokens + usage.outputTokens
  const replyWord = usage.replies === 1 ? 'reply' : 'replies'
  const details = `${tokenFormat.format(usage.inputTokens)} sent, ${tokenFormat.format(
    usage.outputTokens,
  )} received in ${usage.replies} ${replyWord}. Stored in this browser.`

  return (
    <Box
      title={details}
      sx={{ ml: 'auto', flexShrink: 0, textAlign: 'right' }}
    >
      <Typography
        variant="caption"
        component="p"
        sx={{ color: 'text.secondary' }}
      >
        Tokens used
      </Typography>
      <Typography
        variant="body2"
        component="p"
        sx={{ fontWeight: 600, lineHeight: 1.2, fontVariantNumeric: 'tabular-nums' }}
      >
        {tokenFormat.format(total)}
      </Typography>
    </Box>
  )
}
