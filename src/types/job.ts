export const JobStatus = {
  Open: 'OPEN',
  Schedule: 'SCHEDULE',
  Following: 'FOLLOWING',
  Closed: 'CLOSED',
  Unknown: 'UNKNOWN',
} as const

export type JobStatus = (typeof JobStatus)[keyof typeof JobStatus]

/** 历史工单：已关闭 + 跟进中 */
export type HistoryJobStatus = Extract<JobStatus, 'CLOSED' | 'FOLLOWING'>

export type JobCategory =
  | 'urgent'
  | 'booked_today'
  | 'booked_future'
  | 'normal'

export type JobPriority = 'NORMAL' | 'URGENT'

/** 负责人进度（App P05） */
export type MyStatus =
  | 'pending'
  | 'enRoute'
  | 'onSite'
  | 'repairing'
  | 'awaitingSign'
  | 'completed'


/** 旧库 job_type，对应桌面端 Job Type 下拉 */
export const JOB_TYPES = [
  'SC',
  'TS',
  'IN',
  'RE',
  'PM',
  'DY',
  'RQ',
  'FM',
  'TR',
  'PJ',
] as const

/** 旧库 action_type：上门 / 电话 / 远程 / 内修 / 培训 / 取消 / 作废 */
export const ACTION_TYPES = ['ON', 'PH', 'RM', 'IH', 'TR', 'CL', 'VD'] as const

export interface StaffSummary {
  staffId: string
  name: string
  nameEn: string | null
  shortName: string | null
  initials: string
  status: string | null
}

export interface JobShopRef {
  shopCode: string
  name: string
  address1: string | null
  address2: string | null
  address3: string | null
  contact: string | null
  tel: string | null
}

export interface JobClientRef {
  clientCode: string
  name: string
}

export interface JobDetail {
  jobId: string
  jobNo: string
  jobType: string | null
  actionType: string | null
  status: JobStatus
  myStatus: MyStatus
  priority: JobPriority
  category: JobCategory
  shop: JobShopRef
  client: JobClientRef
  assignee: StaffSummary
  problem: string | null
  createdAt: string | null
  updatedAt: string | null
  expectedArriveAt: string | null
  bookingStartInMin: number | null
  distanceHintM: number | null
  maintenanceType: string | null
  maintenanceNote: string | null
  maintenanceAt: string | null
  createdById: string | null
  createdByName: string | null
  departedAt: string | null
  arrivedAt: string | null
  arrivedLat: number | null
  arrivedLng: number | null
}

/** 新建工单：只允许 Web 调试端使用，App 不得调用 */
export interface CreateJobPayload {
  /** 门店编号（type='S'）或客户编号（type='C'） */
  clientCode: string
  problem: string
  jobType?: string
  actionType?: string
  urgent?: boolean
  expectedArriveAt?: string | null
  assigneeId?: string
  contact?: string
  tel?: string
}

/** 修改工单内容：只传要改的字段，`null` 表示清空（Web 调试端专用） */
export interface UpdateJobPayload {
  clientCode?: string
  jobType?: string
  actionType?: string
  contact?: string | null
  tel?: string | null
  problem?: string
  urgent?: boolean
  expectedArriveAt?: string | null
}
