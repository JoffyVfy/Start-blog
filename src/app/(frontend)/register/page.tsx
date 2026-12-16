import { headers as getHeaders } from 'next/headers.js'
import { redirect } from 'next/navigation.js'
import { getPayload } from 'payload'

import { getSafeInternalRedirect } from '@/lib/safe-redirect'
import config from '@/payload.config'
import { RegisterForm } from './RegisterForm'

export const dynamic = 'force-dynamic'

export const metadata = {
  title: '注册',
}

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ redirect?: string | string[] }>
}) {
  const [{ redirect: rawRedirect }, requestHeaders] = await Promise.all([
    searchParams,
    getHeaders(),
  ])
  const payload = await getPayload({ config })
  const { user } = await payload.auth({ headers: requestHeaders })

  if (user) {
    redirect('/account')
  }

  const cleanRedirect = getSafeInternalRedirect(rawRedirect) || undefined
  return <RegisterForm redirectTo={cleanRedirect} />
}
