import { LayoutDashboard, Zap, List, Settings } from "lucide-react";

export default function Sidebar({ view, setView, activeJob }) {
  const menuItems = [
    { id: "dashboard", label: "Dashboard", icon: <LayoutDashboard size={20} /> },
    { id: "wizard", label: "New Campaign", icon: <Zap size={20} /> },
    { id: "leads", label: "Lead Database", icon: <List size={20} /> },
  ];

  return (
    <aside className="sidebar">
      <div className="sidebar-logo">
        <div className="logo-icon">LF</div>
        <span>LeadForge</span>
      </div>

      <nav className="sidebar-nav">
        {menuItems.map((item) => (
          <button
            key={item.id}
            className={`nav-item ${view === item.id ? "active" : ""}`}
            onClick={() => setView(item.id)}
          >
            {item.icon}
            <span>{item.label}</span>
          </button>
        ))}
      </nav>

      <div className="sidebar-footer">
        {activeJob && (
          <div className="active-job-indicator">
            <div className="pulse"></div>
            <span>Campaign Running</span>
          </div>
        )}
        <button className="nav-item">
          <Settings size={20} />
          <span>Settings</span>
        </button>
      </div>
    </aside>
  );
}
