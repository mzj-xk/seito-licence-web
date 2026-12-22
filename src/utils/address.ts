/** 旧库地址拆成三行，展示时按非空顺序拼接（仅前端展示用） */
export function formatAddress(parts: {
  address1?: string | null
  address2?: string | null
  address3?: string | null
}): string {
  return [parts.address1, parts.address2, parts.address3]
    .filter((part): part is string => Boolean(part))
    .join(' ')
}
