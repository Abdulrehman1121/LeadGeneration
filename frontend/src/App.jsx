import { useState, useEffect, useCallback } from "react";
import Dashboard from "./components/Dashboard";
import LeadWizard from "./components/LeadWizard";
import LeadTable from "./components/LeadTable";
import StatsBar from "./components/StatsBar";
import Sidebar from "./components/Sidebar";
import "./styles/globals.css";

export default function App() {
  const [view, setView] = useState("dashboard"); // dashboard | wizard | leads
  const [leads, setLeads] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [activeJob, setActiveJob] = useState(null);
  const [stats, setStats] = useState({ total: 0, hot: 0, warm: 0, cold: 0, verified: 0 });

  const fetchLeads = useCallback(async () => {
    try {
      const res = await fetch("/api/leads");
      const data = await res.json();
      setLeads(data.leads || []);
      setStats(data.stats || stats);
    } catch (e) { console.error(e); }
  }, []);

  const fetchJobs = useCallback(async () => {
    try {
      const res = await fetch("/api/jobs");
      const data = await res.json();
      setJobs(data.jobs || []);
      const running = data.jobs?.find(j => j.status === "running" || j.status === "queued");
      setActiveJob(running || null);
    } catch (e) { console.error(e); }
  }, []);

  useEffect(() => {
    fetchLeads();
    fetchJobs();
    const interval = setInterval(() => { fetchLeads(); fetchJobs(); }, 5000);
    return () => clearInterval(interval);
  }, [fetchLeads, fetchJobs]);

  return (
    <div className="app-root">
      <Sidebar view={view} setView={setView} activeJob={activeJob} />
      <main className="app-main">
        <StatsBar stats={stats} activeJob={activeJob} />
        {view === "dashboard" && (
          <Dashboard leads={leads} stats={stats} jobs={jobs} setView={setView} />
        )}
        {view === "wizard" && (
          <LeadWizard
            onJobStarted={(job) => { setActiveJob(job); setView("leads"); fetchJobs(); }}
          />
        )}
        {view === "leads" && (
          <LeadTable leads={leads} onRefresh={fetchLeads} />
        )}
      </main>
    </div>
  );
}
