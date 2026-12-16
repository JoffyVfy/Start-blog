import type { NextRequest } from 'next/server'
import { NextResponse } from 'next/server'

import { getSafeInternalRedirect } from './lib/safe-redirect'

export function proxy(request: NextRequest) {
  const safeRedirect = getSafeInternalRedirect(request.nextUrl.searchParams.get('redirect'))
  const target = new URL('/login', request.url)
  if (safeRedirect) {
    target.searchParams.set('redirect', safeRedirect)
  }
  return NextResponse.redirect(target)
}

export const config = {
  matcher: ['/admin/login'],
}
