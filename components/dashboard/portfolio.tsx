import { AssetAllocationChart } from '@/components/trading/asset-allocation-chart'

export function Portfolio({ summary }: { summary: Record<string, number> }) {
  const data = Object.entries(summary).map(([k, v]) => ({ name: k, value: v }))
  return (
    <div className="chart-container-golden space-y-3">
      <h2 className="heading-gold text-lg font-semibold">ترکیب دارایی</h2>
      <AssetAllocationChart data={data} />
    </div>
  )
}
