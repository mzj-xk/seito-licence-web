/**
 * 工号与姓名一起展示时的统一格式：`1000001 - 陳大文`。
 * 工号本身是 7 位数字，不再带前缀。
 */
export function staffLabel(staff: { staffId: string; name: string }): string {
  return `${staff.staffId} - ${staff.name}`
}
