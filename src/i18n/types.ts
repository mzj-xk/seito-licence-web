import type { MessageSchema } from './messages/zh-CN'

type DotKeys<T, Prefix extends string = ''> = {
  [K in keyof T & string]: T[K] extends string
    ? `${Prefix}${K}`
    : DotKeys<T[K], `${Prefix}${K}.`>
}[keyof T & string]

/** 所有文案键的联合类型，供路由 meta 等动态场景使用 */
export type MessageKey = DotKeys<MessageSchema>
