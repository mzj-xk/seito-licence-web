/** 客户 / 服务主体（旧版 li_client.type = Office） */
export interface ClientSummary {
  clientCode: string
  name: string
  nameEn: string | null
  chainCode: string | null
  chainName: string | null
  tel: string | null
  email: string | null
  region: string
  maActive: boolean
  /** 名下门店数 */
  shopCount: number
}

export interface ClientDetail extends ClientSummary {
  billName: string | null
  maName: string | null
  fax: string | null
  address1: string | null
  address2: string | null
  address3: string | null
  warrantyStart: string | null
  warrantyEnd: string | null
  remark: string | null
  createdAt: string
  updatedAt: string
}

/** 工单/门店里引用客户时的最小形状 */
export interface ClientRef {
  clientCode: string
  name: string
}
