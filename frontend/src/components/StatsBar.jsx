export default function StatsBar({ stats, activeJob }) {
  const cards = [
    { label: "Total Leads", value: stats.total, color: "var(--text-main)" },
    { label: "Hot Leads", value: stats.hot, color: "#ff4d4d", glow: "rgba(255, 77, 77, 0.2)" },
    { label: "Warm Leads", value: stats.warm, color: "#ffa500", glow: "rgba(255, 165, 0, 0.2)" },
    { label: "Email Verified", value: stats.verified, color: "#00ff88", glow: "rgba(0, 255, 136, 0.2)" },
  ];

  return (
    <div className="stats-bar">
      <div className="stats-grid">
        {cards.map((card, i) => (
          <div key={i} className="stat-card" style={{ "--glow-color": card.glow }}>
            <span className="stat-label">{card.label}</span>
            <span className="stat-value" style={{ color: card.color }}>{card.value.toLocaleString()}</span>
          </div>
        ))}
      </div>

      {activeJob && (
        <div className="job-progress-card">
          <div className="job-info">
            <span className="job-type">{activeJob.serviceType}</span>
            <span className="job-count">{activeJob.leadsFound} / {activeJob.targetCount} found</span>
          </div>
          <div className="progress-bg">
            <div 
              className="progress-fill" 
              style={{ width: `${(activeJob.leadsFound / activeJob.targetCount) * 100}%` }}
            ></div>
          </div>
        </div>
      )}
    </div>
  );
}
