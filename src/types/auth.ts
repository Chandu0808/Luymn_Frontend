export interface LoginFormData {
  userName: string
  password: string
}

export type UserRole = "Superadmin" | "Admin" | "Operator"

export type FloorPermission = "monitor" | "monitor_control" | "monitor_control_edit"

export interface OperatorFloorAccess {
  floor_id: number
  floor_name: string | null
  floor_permission: FloorPermission
}

export interface LoginResponse {
  access_token: string
  token_type: string
  name: string
  role: string
  change_password: boolean
}

export interface UserProfileResponse {
  name: string
  email: string
  role: string
  change_password: boolean
  floors?: OperatorFloorAccess[]
}

export interface AuthSession {
  name: string
  role: string
  change_password: boolean
  floors?: OperatorFloorAccess[]
}
