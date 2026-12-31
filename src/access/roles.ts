import type { Access, FieldAccess } from 'payload'

export type UserRole = 'super-admin' | 'author' | 'visitor'

export function getUserRole(user: unknown): UserRole | null {
  if (!user || typeof user !== 'object') {
    return null
  }
  const role = (user as { role?: unknown }).role
  if (role === 'super-admin' || role === 'author' || role === 'visitor') {
    return role
  }
  return null
}

export function getUserId(user: unknown): number | string | null {
  if (!user || typeof user !== 'object') {
    return null
  }
  const id = (user as { id?: unknown }).id
  if (typeof id === 'number' || typeof id === 'string') {
    return id
  }
  return null
}

export const isSuperAdmin: Access = ({ req: { user } }) => getUserRole(user) === 'super-admin'

export const isStaffUser = (user: unknown): boolean => {
  const role = getUserRole(user)
  return role === 'super-admin' || role === 'author'
}

export const isStaff: Access = ({ req: { user } }) => isStaffUser(user)

export const isAdminAccess = ({ req: { user } }: { req: { user?: unknown } }): boolean =>
  getUserRole(user) === 'super-admin'

export const isSuperAdminField: FieldAccess = ({ req: { user } }) =>
  getUserRole(user) === 'super-admin'

export const isStaffField: FieldAccess = ({ req: { user } }) => isStaffUser(user)

export function extractRelationId(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value
  }
  if (typeof value === 'string' && /^\d+$/.test(value)) {
    return Number(value)
  }
  if (value && typeof value === 'object' && 'id' in value) {
    return extractRelationId((value as { id?: unknown }).id)
  }
  return null
}

export function shouldAutoApproveUser(user: unknown, autoApproveNormalVisitors = false): boolean {
  const role = getUserRole(user)
  if (role === 'super-admin' || role === 'author') {
    return true
  }
  if (role === 'visitor' && user && typeof user === 'object') {
    if (autoApproveNormalVisitors) {
      return true
    }
    return (user as { trustLevel?: unknown }).trustLevel === 'trusted'
  }
  return false
}
