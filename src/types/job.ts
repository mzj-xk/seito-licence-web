import type { ClientRef } from './client'
import type { ShopRef } from './shop'

export const JobCategory = {
  Urgent: 'urgent',
  BookedToday: 'booked_today',
  NoMa: 'no_ma',
  BookedFuture: 'booked_future',
  Normal: 'normal',
} as const

export type JobCategory = (typeof JobCategory)[keyof typeof JobCategory]

export const JobPriority = {
  Normal: 'NORMAL',
  Urgent: 'URGENT',
} as const

export type JobPriority = (typeof JobPriority)[keyof typeof JobPriority]

export const JobType = {
  FieldSupport: 'FIELD_SUPPORT',
  Remote: 'REMOTE',
} as const

export type JobType = (typeof JobType)[keyof typeof JobType]

export const JobStatus = {
  Open: 'OPEN',
  Completed: 'COMPLETED',
  Cancelled: 'CANCELLED',
} as const

export type JobStatus = (typeof JobStatus)[keyof typeof JobStatus]

export type MyStatus =
  | 'pending'
  | 'enRoute'
  | 'onSite'
  | 'repairing'
  | 'awaitingSign'
  | 'completed'

export interface StaffSummary {
  staffId: string
  name: string
  nameEn: string | null
  position: string | null
  initials: string | null
}

export interface JobDetail {
  jobId: string
  jobNo: string
  category: JobCategory
  shop: ShopRef
  client: ClientRef
  assignee: StaffSummary
  problem: string
  priority?: JobPriority
  status: JobStatus
  myStatus: MyStatus
  createdAt: string
  expectedArriveAt: string | null
  bookingStartInMin: number | null
  distanceHintM: number | null
  maintenanceType: string | null
  maintenanceNote: string | null
  maintenanceAt: string | null
}

export interface UpdateJobPayload {
  shopCode?: string
  assigneeId?: string
  problem?: string
  expectedArriveAt?: string | null
  maintenanceType?: string | null
  maintenanceNote?: string | null
  maintenanceAt?: string | null
  priority?: JobPriority
}

export interface CreateJobPayload {
  shopCode: string
  assigneeId: string
  problem: string
  expectedArriveAt?: string
  maintenanceType?: string
  maintenanceNote?: string
  maintenanceAt?: string
  priority?: JobPriority
  type?: JobType
}

export const JobEventType = {
  Created: 'job.created',
  Updated: 'job.updated',
  Deleted: 'job.deleted',
  Reassigned: 'job.reassigned',
} as const

export type JobEventType = (typeof JobEventType)[keyof typeof JobEventType]

/** 后端推送的 CloudEvents 1.0 事件，纯结构化数据，不含文案 */
export interface JobCloudEvent {
  specversion: '1.0'
  id: string
  source: string
  type: JobEventType
  subject: string
  time: string
  traceid: string
  data: {
    jobId: string
    jobNo: string
    assigneeId: string
    category: JobCategory
  }
}
