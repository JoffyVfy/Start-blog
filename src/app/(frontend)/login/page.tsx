import { getSafeInternalRedirect } from '@/lib/safe-redirect'

import { LoginForm } from './LoginForm'

export const dynamic = 'force-dynamic'

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ redirect?: string | string[] }>
}) {
  const { redirect: rawRedirect } = await searchParams
  const cleanRedirect = getSafeInternalRedirect(rawRedirect) || undefined

  return <LoginForm redirectTo={cleanRedirect} />
}
