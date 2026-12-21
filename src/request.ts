// Pure request-body helpers for normalizingFetch (kept out of bot.ts so jest can import them).

// Mistral 5 Flash rejects these sampling fields (HTTP 400 for presence_penalty,
// non-default temperature refused), so they are dropped from the outgoing body.
const MISTRAL_5_FLASH_MODELS = new Set(['mistral-5-flash', 'mistral-5-0-flash'])
const INCOMPATIBLE_SAMPLING_FIELDS = [
  'temperature',
  'top_p',
  'presence_penalty',
  'frequency_penalty'
]

export const omitIncompatibleSamplingFields = (
  body: string | undefined
): string | undefined => {
  if (typeof body !== 'string') return body
  let parsed: any
  try {
    parsed = JSON.parse(body)
  } catch {
    return body // not JSON: leave the request untouched
  }
  if (
    typeof parsed !== 'object' ||
    parsed === null ||
    typeof parsed.model !== 'string' ||
    !MISTRAL_5_FLASH_MODELS.has(parsed.model)
  ) {
    return body
  }
  for (const field of INCOMPATIBLE_SAMPLING_FIELDS) {
    delete parsed[field]
  }
  return JSON.stringify(parsed)
}
