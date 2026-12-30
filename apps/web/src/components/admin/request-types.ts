export type PendingUser = {
  id: string; email: string; name: string; firstName: string
  lastName: string; title: string; createdAt: string
  institution: { name: string; city: string }
}

export type RoleRequest = {
  id: string; requestedAt: string
  user: { id: string; email: string; name: string; firstName: string; lastName: string; title: string; institution: { name: string; city: string } }
}

export type InstitutionRequest = {
  id: string; requestedAt: string
  requestedInstitution: { id: string; name: string; city: string }
  user: { id: string; email: string; name: string; role: string }
}
