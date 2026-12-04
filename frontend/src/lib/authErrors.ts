export const BROWN_ONLY_MESSAGE =
  'Only brown.edu accounts can sign in. Please use your Brown Google account or your @brown.edu email address.'

export function isBrownEmail(email: string): boolean {
  return /@brown\.edu$/i.test(email.trim())
}

// the database (handle_new_user) should reject non-brown emails
// Supabase would give a generic error so we specifiy the error
export function friendlyAuthError(raw: string): string {
  if (/database error|brown\.edu|not allowed/i.test(raw)) return BROWN_ONLY_MESSAGE
  return `Sign-in failed: ${raw}`
}

// if failed Google sign in Supabase should redirect with the error in the URL
export function errorFromUrl(): string | null {
  const query = new URLSearchParams(window.location.search)
  const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''))
  const description = query.get('error_description') ?? hash.get('error_description')
  const code = query.get('error') ?? hash.get('error')
  if (!description && !code) return null
  return friendlyAuthError(description ?? code ?? '')
}