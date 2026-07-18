import { authGet, authPatch, authPost } from "./client"

export type UserRole = "Superadmin" | "Admin" | "Operator"
export type FloorPermission = "monitor" | "monitor_control" | "monitor_control_edit"

export interface UserPermissionRecord {
  floor_id: number
  floor_name?: string | null
  permission_type: FloorPermission
}

export interface WorkspaceUser {
  id: number
  name: string
  email: string
  role: UserRole
  user_permissions?: UserPermissionRecord[]
}

interface UsersListResponse {
  status: string
  count: number
  data: WorkspaceUser[]
}

interface UserMutationResponse {
  status: string
  message: string
  data?: WorkspaceUser
}

interface DeleteUserResponse {
  status: string
  deleted_id: number
  message: string
}

export interface CreateUserInput {
  name: string
  email: string
  password: string
  role: UserRole
  floor?: Array<{ floor_id: number; floor_permission: FloorPermission }>
}

export interface UpdateUserInput {
  name?: string
  email?: string
  password?: string
  floor?: Array<{ floor_id: number; floor_permission: FloorPermission }>
}

export async function fetchWorkspaceUsers(): Promise<WorkspaceUser[]> {
  const response = await authGet<UsersListResponse>("/users")
  return response.data ?? []
}

export async function createWorkspaceUser(input: CreateUserInput): Promise<WorkspaceUser> {
  const response = await authPost<UserMutationResponse>("/users/create", input)
  if (!response.data) {
    throw new Error(response.message || "Failed to create user")
  }
  return response.data
}

export async function updateWorkspaceUser(
  userId: number,
  input: UpdateUserInput,
): Promise<WorkspaceUser> {
  const response = await authPatch<UserMutationResponse>("/users/update", input, {
    user_id: userId,
  })
  if (!response.data) {
    throw new Error(response.message || "Failed to update user")
  }
  return response.data
}

export async function deleteWorkspaceUser(userId: number): Promise<void> {
  await authPost<DeleteUserResponse>("/users/delete", undefined, { user_id: userId })
}
