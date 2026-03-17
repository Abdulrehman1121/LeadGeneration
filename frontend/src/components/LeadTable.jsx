import { useState, useMemo } from "react";

function ScoreBar({ score }) {
  const color = score >= 70 ? "var(--hot)" : score >= 40 ? "var(--warm)" : "var(--cold)";
  return (
    <div className="score-bar">
      <div className="score-track">
        <div className="score-fill" style={{ width: `${score}%`, background: color }} />
      </div>
      <span className="score-num" style={{ color }}>{score}</span>
    </div>
  );
}

function TempBadge({ temperature }) {
  const cls = temperature?.toLowerCase() || "cold";
  const icon = cls === "hot" ? "🔥" : cls === "warm" ? "🌡" : "❄";
  return <span className={`temp-badge ${cls}`}>{icon} {temperature}</span>;
}

export default function LeadTable({ leads, onRefresh }) {
  const [search, setSearch] = useState("");
  const [filterTemp, setFilterTemp] = useState("all");
  const [filterPlatform, setFilterPlatform] = useState("all");
  const [sortBy, setSortBy] = useState("score");

  const platforms = useMemo(() => {
    const set = new Set(leads.map(l => l.sourcePlatform).filter(Boolean));
    return Array.from(set);
  }, [leads]);

  const deleteLead = async (leadId) => {
    if (!confirm("Delete this lead?")) return;
    try {
      const res = await fetch(`/api/leads/${leadId}`, { method: "DELETE" });
      if (res.ok) {
        onRefresh();
      } else {
        alert("Failed to delete lead");
      }
    } catch (err) {
      alert("Error deleting lead");
    }
  };

  const deleteAllLeads = async () => {
    if (!confirm("Delete ALL leads? This cannot be undone!")) return;
    try {
      const res = await fetch("/api/leads", { method: "DELETE" });
      if (res.ok) {
        onRefresh();
      } else {
        alert("Failed to delete leads");
      }
    } catch (err) {
      alert("Error deleting leads");
    }
  };

  const filtered = useMemo(() => {
    let out = [...leads];
    if (search.trim()) {
      const q = search.toLowerCase();
      out = out.filter(l =>
        l.companyName?.toLowerCase().includes(q) ||
        l.contactPerson?.toLowerCase().includes(q) ||
        l.contactEmail?.toLowerCase().includes(q) ||
        l.industry?.toLowerCase().includes(q) ||
        l.location?.toLowerCase().includes(q) ||
        l.intentSignal?.toLowerCase().includes(q)
      );
    }
    if (filterTemp !== "all") out = out.filter(l => (l.temperature || "").toLowerCase() === filterTemp);
    if (filterPlatform !== "all") out = out.filter(l => (l.sourcePlatform || "").toLowerCase().replace(/\s+/g, "-") === filterPlatform.toLowerCase().replace(/\s+/g, "-"));
    out.sort((a, b) => {
      if (sortBy === "score") return (b.score || 0) - (a.score || 0);
      if (sortBy === "company") return (a.companyName || "").localeCompare(b.companyName || "");
      if (sortBy === "newest") return new Date(b.createdAt) - new Date(a.createdAt);
      return 0;
    });
    return out;
  }, [leads, search, filterTemp, filterPlatform, sortBy]);

  const exportCSV = () => {
    const headers = ["Company","Contact","Email","Phone","Website","LinkedIn","Location","Industry","Score","Temperature","Intent","Platform","Source Link"];
    const rows = filtered.map(l => [
      l.companyName, l.contactPerson, l.contactEmail, l.contactPhone,
      l.website, l.linkedIn, l.location, l.industry,
      l.score, l.temperature, l.intentSignal, l.sourcePlatform, l.sourceLink
    ].map(v => `"${(v || "").toString().replace(/"/g, '""')}"`));
    const csv = [headers.join(","), ...rows.map(r => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = "leadforge-leads.csv"; a.click();
  };

  return (
    <div className="table-wrap">
      <div className="section-title">
        <span>◉ All Verified Leads</span>
        <span style={{ fontFamily: "var(--font-mono)", fontSize: 13, color: "var(--text3)", fontWeight: 400 }}>
          {filtered.length} / {leads.length}
        </span>
      </div>

      <div className="table-toolbar">
        <input
          className="search-input"
          placeholder="Search company, email, industry, location…"
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
        <select className="filter-select" value={filterTemp} onChange={e => setFilterTemp(e.target.value)}>
          <option value="all">All Temps</option>
          <option value="hot">🔥 Hot</option>
          <option value="warm">🌡 Warm</option>
          <option value="cold">❄ Cold</option>
        </select>
        <select className="filter-select" value={filterPlatform} onChange={e => setFilterPlatform(e.target.value)}>
          <option value="all">All Platforms</option>
          {platforms.map(p => <option key={p} value={p}>{p}</option>)}
        </select>
        <select className="filter-select" value={sortBy} onChange={e => setSortBy(e.target.value)}>
          <option value="score">Sort: Score</option>
          <option value="company">Sort: Company</option>
          <option value="newest">Sort: Newest</option>
        </select>
        <button className="refresh-btn" onClick={onRefresh}>↻ Refresh</button>
        <button className="export-btn" onClick={exportCSV}>⬇ CSV</button>
        <button className="export-btn" onClick={() => window.open("/api/leads/export/excel", "_blank")}>⬇ Excel</button>
        <button className="delete-btn" onClick={deleteAllLeads} style={{ background: "var(--error)", color: "white" }}>🗑 Delete All</button>
      </div>

      {filtered.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">◈</div>
          <div className="empty-state-title">{leads.length === 0 ? "No leads yet" : "No results"}</div>
          <div style={{ color: "var(--text3)", fontSize: 13 }}>
            {leads.length === 0 ? "Launch a campaign to start collecting verified B2B leads" : "Try adjusting your search or filters"}
          </div>
        </div>
      ) : (
        <div style={{ overflowX: "auto", background: "var(--surface)", border: "1px solid var(--border)", borderRadius: "var(--radius2)" }}>
          <table className="leads-table">
            <thead>
              <tr>
                <th>Company</th>
                <th>Contact</th>
                <th>Email</th>
                <th>Phone</th>
                <th>Location</th>
                <th>Score</th>
                <th>Temp</th>
                <th>Intent Signal</th>
                <th>Platform</th>
                <th>Source</th>
                <th>Links</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(lead => (
                <tr key={lead.id} className="fade-in">
                  <td>
                    <div className="company-cell">
                      <span className="company-name">{lead.companyName}</span>
                      <span className="company-industry">{lead.industry}</span>
                    </div>
                  </td>
                  <td>
                    <div className="contact-cell">
                      <span className="contact-name">{lead.contactPerson || "—"}</span>
                    </div>
                  </td>
                  <td>
                    <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                      {lead.emailVerified
                        ? <span className="verified-icon" title="Verified">✓</span>
                        : <span className="unverified-icon" title="Unverified">○</span>}
                      <span className="contact-email" style={{ fontSize: 11 }}>{lead.contactEmail || "—"}</span>
                    </div>
                  </td>
                  <td>
                    <span className="contact-phone">{lead.contactPhone || "—"}</span>
                  </td>
                  <td style={{ fontSize: 12, color: "var(--text2)" }}>{lead.location || "—"}</td>
                  <td><ScoreBar score={lead.score || 0} /></td>
                  <td><TempBadge temperature={lead.temperature} /></td>
                  <td><span className="intent-text" title={lead.intentSignal}>{lead.intentSignal || "—"}</span></td>
                  <td><span className="platform-tag">{lead.sourcePlatform}</span></td>
                  <td>
                    {lead.sourceLink
                      ? <a href={lead.sourceLink} target="_blank" rel="noreferrer" className="source-link">↗ View</a>
                      : <span style={{ color: "var(--text3)", fontSize: 11 }}>—</span>}
                  </td>
                  <td style={{ display: "flex", gap: 6, alignItems: "center" }}>
                    {lead.website && (
                      <a href={lead.website} target="_blank" rel="noreferrer" style={{ color: "var(--text2)", fontSize: 11, textDecoration: "none" }} title="Website">🌐</a>
                    )}
                    {lead.linkedIn && (
                      <a href={lead.linkedIn} target="_blank" rel="noreferrer" style={{ color: "var(--cold)", fontSize: 11, textDecoration: "none" }} title="LinkedIn">in</a>
                    )}
                  </td>
                  <td>
                    <button
                      className="delete-btn"
                      onClick={() => deleteLead(lead.id)}
                      style={{
                        background: "var(--error)",
                        color: "white",
                        border: "none",
                        borderRadius: "var(--radius1)",
                        padding: "4px 8px",
                        fontSize: 11,
                        cursor: "pointer"
                      }}
                      title="Delete lead"
                    >
                      🗑
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
