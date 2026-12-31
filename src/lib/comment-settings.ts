import type { Payload, PayloadRequest } from 'payload'

export async function getAutoApproveNormalVisitors(
  payload: Payload,
  req?: PayloadRequest,
): Promise<boolean> {
  try {
    const settings = await payload.findGlobal({
      slug: 'comment-settings',
      req,
      overrideAccess: true,
      depth: 0,
    })
    return Boolean(settings?.autoApproveNormalVisitors)
  } catch {
    return false
  }
}

export async function getOpenNewUserAccess(
  payload: Payload,
  req?: PayloadRequest,
): Promise<boolean> {
  try {
    const settings = await payload.findGlobal({
      slug: 'comment-settings',
      req,
      overrideAccess: true,
      depth: 0,
    })
    return Boolean(settings?.openNewUserAccess)
  } catch {
    return false
  }
}
