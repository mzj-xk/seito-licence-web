import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { i18n } from '@/i18n'
import { logsApi } from '@/api/logs'
import type { LogQueryResult } from '@/api/logs'
import LogsView from '../LogsView.vue'

vi.mock('@/api/logs', () => ({
  logsApi: {
    dates: vi.fn<() => Promise<{ dates: string[] }>>(),
    query:
      vi.fn<
        (params: { date?: string; level?: string; tail?: number }) => Promise<LogQueryResult>
      >(),
    download: vi.fn<() => Promise<Blob>>(),
  },
}))

const result: LogQueryResult = {
  date: '2026-12-30',
  lines: [
    {
      time: '2026-12-30 09:00:00.001',
      level: 'ERROR',
      context: 'RecordsService',
      message: 'submit failed',
    },
    {
      time: '2026-12-30 09:00:01.000',
      level: 'LOG',
      context: 'HTTP',
      message: 'GET /api/jobs 200',
    },
  ],
  totalLines: 2,
  truncated: false,
}

function mountView() {
  return mount(LogsView, {
    global: { plugins: [i18n] },
  })
}

describe('LogsView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    i18n.global.locale.value = 'zh-TW'
    vi.mocked(logsApi.dates).mockResolvedValue({
      dates: ['2026-12-30', '2026-12-29'],
    })
    vi.mocked(logsApi.query).mockResolvedValue(result)
  })

  it('默认查询最新日期并渲染日志行', async () => {
    const wrapper = mountView()
    await flushPromises()

    expect(logsApi.query).toHaveBeenCalledWith({
      date: '2026-12-30',
      level: '',
      tail: 1000,
    })

    const rows = wrapper.findAll('[data-testid="log-row"]')

    expect(rows).toHaveLength(2)
    expect(rows[0]?.text()).toContain('ERROR')
    expect(rows[0]?.text()).toContain('RecordsService')
    expect(rows[0]?.text()).toContain('submit failed')
    expect(rows[1]?.text()).toContain('LOG')
  })

  it('truncated 时提示仅显示最近 N 行', async () => {
    vi.mocked(logsApi.query).mockResolvedValue({
      ...result,
      totalLines: 5000,
      truncated: true,
    })

    const wrapper = mountView()
    await flushPromises()

    expect(wrapper.text()).toContain('僅顯示最近')
    expect(wrapper.text()).toContain('共 5000 行')
  })

  it('没有日志时显示空态', async () => {
    vi.mocked(logsApi.query).mockResolvedValue({
      ...result,
      lines: [],
      totalLines: 0,
    })

    const wrapper = mountView()
    await flushPromises()

    expect(wrapper.findAll('[data-testid="log-row"]')).toHaveLength(0)
    expect(wrapper.text()).toContain('當天沒有日誌')
  })

  it('点击复制按钮把整行文本写入剪贴板', async () => {
    const writeText = vi.fn<(text: string) => Promise<void>>().mockResolvedValue()
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    })

    const wrapper = mountView()
    await flushPromises()

    await wrapper.findAll('[data-testid="log-copy"]')[0]?.trigger('click')
    await flushPromises()

    expect(writeText).toHaveBeenCalledWith(
      '2026-12-30 09:00:00.001 [ERROR] [RecordsService] submit failed',
    )
  })

  it('点击下载调用下载接口', async () => {
    vi.mocked(logsApi.download).mockResolvedValue(new Blob(['log']))
    const createObjectURL = vi.fn<() => string>(() => 'blob:mock')
    const revokeObjectURL = vi.fn<(url: string) => void>()
    URL.createObjectURL = createObjectURL
    URL.revokeObjectURL = revokeObjectURL
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})

    const wrapper = mountView()
    await flushPromises()

    await wrapper.get('[data-testid="log-download"]').trigger('click')
    await flushPromises()

    expect(logsApi.download).toHaveBeenCalledWith('2026-12-30')
    expect(createObjectURL).toHaveBeenCalled()
    expect(click).toHaveBeenCalled()
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:mock')
  })
})
