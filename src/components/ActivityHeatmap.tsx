import type { ActivityHeatmapData } from '@/lib/activity-heatmap'
import './ActivityHeatmap.css'

export function ActivityHeatmap({
  data,
  title = '创作热力图',
}: {
  data: ActivityHeatmapData
  title?: string
}) {
  return (
    <section className="heatmap-panel" aria-label={title}>
      <div className="heatmap-head">
        <div className="heatmap-title-group">
          <h3 className="heatmap-title">{title}</h3>
          <span className="heatmap-sub">近半年写作活跃记录</span>
        </div>
        <div className="heatmap-stats">
          <span>
            共 <strong>{data.totalItems}</strong> 篇
          </span>
          <span className="heatmap-dot" aria-hidden="true">
            ·
          </span>
          <span>
            活跃 <strong>{data.activeDays}</strong> 天
          </span>
        </div>
      </div>

      <div className="heatmap-scroll">
        <div className="heatmap-months" aria-hidden="true">
          {data.weeks.map((_, wIdx) => {
            const label = data.monthLabels.find((m) => m.weekIndex === wIdx)?.label
            return (
              <span key={wIdx} className="heatmap-month-cell">
                {label ?? ''}
              </span>
            )
          })}
        </div>

        <div className="heatmap-grid" role="img" aria-label={`近半年共发布 ${data.totalItems} 篇文章`}>
          {data.weeks.map((week, wIdx) => (
            <div key={wIdx} className="heatmap-col">
              {week.map((cell) => (
                <span
                  key={cell.date}
                  className={`heatmap-cell level-${cell.level}`}
                  title={
                    cell.count > 0 ? `${cell.date} · 发布 ${cell.count} 篇` : `${cell.date} · 无更新`
                  }
                />
              ))}
            </div>
          ))}
        </div>
      </div>

      <div className="heatmap-legend" aria-hidden="true">
        <span>少</span>
        <i className="heatmap-cell level-0" />
        <i className="heatmap-cell level-1" />
        <i className="heatmap-cell level-2" />
        <i className="heatmap-cell level-3" />
        <i className="heatmap-cell level-4" />
        <span>多</span>
      </div>
    </section>
  )
}
