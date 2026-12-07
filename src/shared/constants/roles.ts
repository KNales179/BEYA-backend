export const USER_ROLES = {
  TEACHER: "TEACHER",
  ADMIN: "ADMIN",
} as const;

export type UserRole =
  (typeof USER_ROLES)[keyof typeof USER_ROLES];

export const USER_STATUSES = {
  ACTIVE: "ACTIVE",
  SUSPENDED: "SUSPENDED",
  DISABLED: "DISABLED",
} as const;

export type UserStatus =
  (typeof USER_STATUSES)[keyof typeof USER_STATUSES];