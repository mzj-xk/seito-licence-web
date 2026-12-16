/**
 * 全局测试装配：注册 Element Plus，使组件测试可以直接挂载 el-* 组件。
 * 业务测试仍可各自传 `global.plugins`（如 i18n），两者会合并。
 */
import { config } from '@vue/test-utils'
import ElementPlus from 'element-plus'

config.global.plugins = [ElementPlus]
