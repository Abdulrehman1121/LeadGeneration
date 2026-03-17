import { useMemo } from "react";

function MiniBar({ label, value, max, color }) {
  const pct = max > 0 ? Math.round((value / max) * 100) : 0;
  return (
    <div style={{ marginBottom: 12 }}>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
        <span style={{ fontSize: 12, color: "var(--text2)" }}>{label}</span>
        <span style={{ fontFamily: "var(--font-mono)", fontSize: 11, color }}>{value}</span>
      </div>
      <div className="score-track" style={{ height: 6 }}>
        <div className="score-fill" style={{ width: `${pct}%`, background: color }} />
      </div>
    </div>
  );
}

function RecentLeadRow({ lead }) {
  const tempColor = lead.temperature === "Hot" ? "var(--hot)" : lead.temperature === "Warm" ? "var(--warm)" : "var(--cold)";
  return (
    <tr>
      <td>
        <div className="company-cell">
          <span className="company-name" style={{ fontSize: 13 }}>{lead.companyName}</span>
          <span className="company-industry">{lead.industry}</span>
        </div>
      </td>
      <td>
        <span className="temp-badge" style={{ background: `${tempColor}18`, color: tempColor, border: `1px solid ${tempColor}44`, fontSize: 11 }}>
          {lead.temperature === "Hot" ? "🔥" : lead.temperature === "Warm" ? "🌡" : "❄"} {lead.temperature}
        </span>
      </td>
      <td style={{ fontFamily: "var(--font-mono)", fontSize: 11, color: "var(--text2)" }}>{lead.score}</td>
      <td>
        <a href={lead.sourceLink} target="_blank" rel="noreferrer" className="source-link">↗ {lead.sourcePlatform}</a>
      </td>
    </tr>
  );
}

export default function Dashboard({ leads, stats, jobs, setView }) {
  const platformCounts = useMemo(() => {
    const counts = {};
    leads.forEach(l => { counts[l.sourcePlatform] = (counts[l.sourcePlatform] || 0) + 1; });
    return Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 6);
  }, [leads]);

  const recentLeads = leads.slice(0, 8);
  const recentJobs = jobs.slice(0, 5);
  const runningCount = jobs.filter(j => j.status === "running").length;

  const deleteJob = async (jobId) => {
    if (!confirm("Delete this campaign? This will also delete all leads from this campaign.")) return;
    try {
      const res = await fetch(`/api/jobs/${jobId}`, { method: "DELETE" });
      if (res.ok) {
        window.location.reload(); // Refresh to update the dashboard
      } else {
        alert("Failed to delete campaign");
      }
    } catch (err) {
      alert("Error deleting campaign");
    }
  };

  return (
    <div className="dashboard-grid">
      {/* Welcome / CTA */}
      <div className="dash-card span2" style={{ background: "linear-gradient(135deg, var(--surface) 0%, #0d1f2d 100%)", borderColor: "var(--border2)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
          <div>
            <div style={{ fontFamily: "var(--font-mono)", fontSize: 10, color: "var(--text3)", letterSpacing: 2, textTransform: "uppercase", marginBottom: 8 }}>
              AI-Powered B2B Lead Engine
            </div>
            <div style={{ fontFamily: "var(--font-display)", fontSize: 28, fontWeight: 800, color: "var(--text)", letterSpacing: -1, lineHeight: 1.2 }}>
              Real Leads.<br />
              <span style={{ color: "var(--accent)" }}>Zero Fakes.</span>
            </div>
            <div style={{ color: "var(--text2)", fontSize: 13, marginTop: 10, maxWidth: 380 }}>
              Browser-automated scraping across LinkedIn, Reddit, Google Maps, Product Hunt & more. Every lead verified before it enters your pipeline.
            </div>
          </div>
          <button
            className="launch-btn"
            style={{ width: "auto", padding: "12px 24px", fontSize: 14 }}
            onClick={() => setView("wizard")}
          >
            + New Campaign
          </button>
        </div>
      </div>

      {/* Lead temperature breakdown */}
      <div className="dash-card">
        <div className="dash-card-title">⬡ Lead Temperature</div>
        <MiniBar label="🔥 Hot" value={stats.hot || 0} max={stats.total || 1} color="var(--hot)" />
        <MiniBar label="🌡 Warm" value={stats.warm || 0} max={stats.total || 1} color="var(--warm)" />
        <MiniBar label="❄ Cold" value={stats.cold || 0} max={stats.total || 1} color="var(--cold)" />
        <MiniBar label="✓ Verified" value={stats.verified || 0} max={stats.total || 1} color="var(--accent)" />
      </div>

      {/* Platform breakdown */}
      <div className="dash-card">
        <div className="dash-card-title">◈ Top Sources</div>
        {platformCounts.length === 0 ? (
          <div style={{ color: "var(--text3)", fontSize: 12 }}>No leads yet. Launch a campaign.</div>
        ) : platformCounts.map(([platform, count]) => (
          <MiniBar key={platform} label={platform} value={count} max={leads.length || 1} color="var(--cold)" />
        ))}
      </div>

      {/* Recent jobs */}
      <div className="dash-card">
        <div className="dash-card-title">◉ Recent Campaigns</div>
        {recentJobs.length === 0 ? (
          <div style={{ color: "var(--text3)", fontSize: 12 }}>No campaigns run yet.</div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {recentJobs.map(job => {
              const start = new Date(job.createdAt);
              const end = job.finishedAt ? new Date(job.finishedAt) : new Date();
              const diffMs = end - start;
              const diffSecs = Math.floor(diffMs / 1000);
              const hrs = Math.floor(diffSecs / 3600);
              const mins = Math.floor((diffSecs % 3600) / 60);
              const secs = diffSecs % 60;
              const duration = `${hrs > 0 ? `${hrs}h ` : ""}${mins}m ${secs}s`;

              return (
                <div key={job.id} style={{ background: "var(--bg3)", border: "1px solid var(--border)", borderRadius: 8, padding: "10px 12px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <div style={{ display: "flex", flexDirection: "column" }}>
                      <span style={{ fontWeight: 600, fontSize: 12 }}>{job.serviceType}</span>
                      <span style={{ fontSize: 10, color: "var(--text2)", marginTop: 2 }}>
                        {job.leadType} · {job.targetCount} leads · {job.niche ? `${job.niche} in ${job.location}` : job.platforms?.join(", ")}
                      </span>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <span style={{
                        fontSize: 10, padding: "2px 7px", borderRadius: 4, fontFamily: "var(--font-mono)",
                        background: job.status === "done" ? "rgba(0,255,136,0.1)" : job.status === "running" ? "rgba(255,165,2,0.1)" : job.status === "queued" ? "rgba(59,130,246,0.15)" : "var(--surface2)",
                        color: job.status === "done" ? "var(--accent)" : job.status === "running" ? "var(--warm)" : job.status === "queued" ? "#3b82f6" : "var(--text3)"
                      }}>
                        {job.status}
                      </span>  
                      {job.status === "queued" && runningCount > 0 && (
                        <span style={{ fontSize: 8, color: "var(--text3)", marginLeft: 4 }}>
                          (waiting for {runningCount} running job{runningCount > 1 ? "s" : ""})
                        </span>
                      )}
                      <button
                        onClick={() => deleteJob(job.id)}
                        style={{
                          background: "var(--error)",
                          color: "white",
                          border: "none",
                          borderRadius: "var(--radius1)",
                          padding: "2px 6px",
                          fontSize: 10,
                          cursor: "pointer"
                        }}
                        title="Delete campaign"
                      >
                        🗑
                      </button>
                    </div>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", color: "var(--text3)", fontSize: 11, marginTop: 3 }}>
                    <span>{job.leadsFound || 0} / {job.targetCount} leads · {job.leadType}</span>
                    <span style={{ fontFamily: "var(--font-mono)", color: "var(--accent)", opacity: 0.8 }}>⏱ {duration}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Recent leads table */}
      <div className="dash-card span3">
        <div className="dash-card-title" style={{ justifyContent: "space-between" }}>
          <span>◉ Recent Verified Leads</span>
          <button
            onClick={() => setView("leads")}
            style={{ fontSize: 11, color: "var(--accent)", background: "none", border: "none", cursor: "pointer", fontFamily: "var(--font-mono)" }}
          >
            View all →
          </button>
        </div>
        {recentLeads.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">◈</div>
            <div className="empty-state-title">No leads yet</div>
            <div style={{ color: "var(--text3)", fontSize: 13 }}>Launch a campaign to start collecting verified leads</div>
            <button className="launch-btn" style={{ width: "auto", marginTop: 20, padding: "10px 24px" }} onClick={() => setView("wizard")}>
              Start Campaign
            </button>
          </div>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table className="leads-table">
              <thead>
                <tr>
                  <th>Company</th>
                  <th>Temperature</th>
                  <th>Score</th>
                  <th>Source</th>
                </tr>
              </thead>
              <tbody>
                {recentLeads.map(lead => (
                  <RecentLeadRow key={lead.id} lead={lead} />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
