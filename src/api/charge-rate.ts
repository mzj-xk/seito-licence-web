import { http } from './http'
import type { ChargeRate } from '@/types/charge-rate'

export const chargeRateApi = {
  async list(): Promise<ChargeRate[]> {
    const data = await http.get<{ rates: ChargeRate[] }>('/charge-rates')
    return data.rates
  },
}
