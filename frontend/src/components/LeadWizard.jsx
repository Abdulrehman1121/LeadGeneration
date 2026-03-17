import { useState } from "react";

const SERVICES = [
  { id: "website-dev", icon: "🌐", label: "Website Development" },
  { id: "mobile-app", icon: "📱", label: "Mobile App Dev" },
  { id: "saas-dev", icon: "⚙️", label: "SaaS Development" },
  { id: "ui-ux", icon: "🎨", label: "UI/UX Design" },
  { id: "seo", icon: "🔍", label: "SEO" },
  { id: "digital-marketing", icon: "📢", label: "Digital Marketing" },
  { id: "ai-automation", icon: "🤖", label: "AI Automation" },
  { id: "chatbot", icon: "💬", label: "Chatbot Dev" },
  { id: "erp-crm", icon: "🏢", label: "ERP / CRM" },
  { id: "branding", icon: "✦", label: "Branding" },
  { id: "ml", icon: "🧠", label: "Machine Learning" },
  { id: "social-media", icon: "📣", label: "Social Media" },
];

const PLATFORM_GROUPS = {
  hot: [
    { id: "linkedin",     label: "LinkedIn",      icon: "in" },
    { id: "twitter",      label: "Twitter/X",     icon: "𝕏" },
    { id: "reddit",       label: "Reddit",        icon: "◉" },
    { id: "product-hunt", label: "Product Hunt",  icon: "🐱" },
    { id: "indiehackers", label: "IndieHackers",  icon: "🤝" },
    { id: "facebook",     label: "Facebook",      icon: "f" },
    { id: "wellfound",    label: "Wellfound",     icon: "🚀" },
  ],
  warm: [
    { id: "indeed",       label: "Indeed",        icon: "💼" },
    { id: "glassdoor",    label: "Glassdoor",     icon: "🚪" },
    { id: "remoteok",     label: "RemoteOK",      icon: "🌍" },
    { id: "wellfound",    label: "Wellfound",     icon: "🚀" },
  ],
  cold: [
    { id: "google-maps",  label: "Google Maps",   icon: "📍" },
    { id: "yelp",         label: "Yelp",          icon: "⭐" },
    { id: "clutch",       label: "Clutch",        icon: "◈" },
    { id: "bbb",          label: "BBB",           icon: "✓"  },
    { id: "bark",         label: "Bark",          icon: "🔔" },
    { id: "angi",         label: "Angi",          icon: "🔨" },
    { id: "houzz",        label: "Houzz",         icon: "🏠" },
    { id: "yellow-pages", label: "Yellow Pages",  icon: "📒" },
    { id: "trustpilot",   label: "Trustpilot",    icon: "⭐" },
    { id: "justdial",     label: "JustDial",      icon: "📞" },
  ]
};

export default function LeadWizard({ onJobStarted }) {
  const [leadType, setLeadType] = useState(null); // "hot" | "cold"
  const [selectedServices, setSelectedServices] = useState([]);
  const [platforms, setPlatforms] = useState(["linkedin", "reddit", "google-maps", "indeed", "product-hunt"]);
  const [niche, setNiche] = useState("");
  const [location, setLocation] = useState("");
  const [count, setCount] = useState(25);
  const [launching, setLaunching] = useState(false);
  const [error, setError] = useState(null);

  const togglePlatform = (id) => {
    // Only allow toggling platforms within the current leadType group
    const allowed = PLATFORM_GROUPS[leadType]?.map(p => p.id) || [];
    if (!allowed.includes(id)) return;
    setPlatforms(prev => prev.includes(id) ? prev.filter(p => (p !== id)) : [...prev, id]);
  };

  const toggleService = (id) => {
    setSelectedServices(prev => prev.includes(id) ? prev.filter(s => s !== id) : [...prev, id]);
  };

  const setTemperature = (type) => {
    setLeadType(type);
    setSelectedServices([]);
    if (type === "cold") {
      setPlatforms(["google-maps"]);
    } else if (type === "warm") {
      setPlatforms(["indeed", "glassdoor", "remoteok", "wellfound"]);
    } else {
      setPlatforms(["linkedin", "reddit", "product-hunt", "facebook", "twitter"]);
    }
  }

  const canLaunch = leadType && selectedServices.length > 0 && platforms.length > 0 && count >= 1 && (leadType === "hot" || (niche?.trim() && location?.trim()));

  const launchError = !leadType ? "Select a lead type"
    : selectedServices.length === 0 ? "Please select at least one service"
    : platforms.length === 0 ? "Select at least one platform"
    : (leadType === "cold" && (!niche?.trim() || !location?.trim())) ? "Niche and Location are required for Cold Leads"
    : null;

  const handleLaunch = async () => {
    if (!canLaunch) {
      setError(launchError);
      return;
    }
    setLaunching(true);
    setError(null);
    try {
      const res = await fetch("/api/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          leadType, 
          serviceType: selectedServices[0], 
          services: selectedServices,
          platforms, 
          targetCount: count,
          niche: leadType === "cold" ? niche : null,
          location: leadType === "cold" ? location : null
        }),
      });
      if (!res.ok) {
        const errorData = await res.json().catch(() => ({ error: "Server error" }));
        throw new Error(errorData.error || "Failed to start campaign");
      }
      const data = await res.json();
      onJobStarted(data.job);
    } catch (e) {
      setError(e.message || "Failed to start campaign");
      setLaunching(false);
    }
  };

  return (
    <div className="wizard-wrap fade-in">
      <div className="wizard-title">New Lead Campaign</div>
      <div className="wizard-sub">Configure your targeting parameters. Only verified, real leads will be returned.</div>

      {/* Step 1: Lead Type */}
      <div className="wizard-step">
        <div className="step-label">Campaign Setup</div>
        <div className="step-title">1. Select Lead Temperature</div>
        <div className="lead-type-grid">
          <button
            className={`lead-type-btn ${leadType === "hot" ? "selected hot" : ""}`}
            onClick={() => setTemperature("hot")}
          >
            <div className="lead-type-icon">🔥</div>
            <div className="lead-type-name">Hot Leads</div>
            <div className="lead-type-desc">People actively requesting services. Hiring posts, "looking for", urgent needs.</div>
          </button>
          <button
            className={`lead-type-btn ${leadType === "warm" ? "selected warm" : ""}`}
            onClick={() => setTemperature("warm")}
          >
            <div className="lead-type-icon">🌡️</div>
            <div className="lead-type-name">Warm Leads</div>
            <div className="lead-type-desc">Companies actively hiring or growing on job networks.</div>
          </button>
          <button
            className={`lead-type-btn ${leadType === "cold" ? "selected cold" : ""}`}
            onClick={() => setTemperature("cold")}
          >
            <div className="lead-type-icon">❄️</div>
            <div className="lead-type-name">Cold Leads</div>
            <div className="lead-type-desc">Businesses with growth potential based on niche and location.</div>
          </button>
        </div>
      </div>

      {/* Step 2: Service Discovery (Show for all except when leadType is null) */}
      {leadType && (
        <div className="wizard-step fade-in">
          <div className="step-label">Targeting Signal</div>
          <div className="step-title">2. Which service(s) do you want to find leads for?</div>
          <div className="service-grid">
            {SERVICES.map(s => (
              <button
                key={s.id}
                className={`service-btn ${selectedServices.includes(s.id) ? "selected" : ""}`}
                onClick={() => toggleService(s.id)}
              >
                <span>{s.icon}</span>
                {s.label}
              </button>
            ))}
          </div>
          {selectedServices.length === 0 && (
            <div style={{ color: "var(--text3)", fontSize: 12, marginTop: 8 }}>Select at least one service</div>
          )}
        </div>
      )}

      {/* Step 3: Cold Lead Targeting Parameters */}
      {leadType === "cold" && (
        <div className="wizard-step fade-in">
          <div className="step-label">Cold Targeting</div>
          <div className="step-title">3. Niche & Location</div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "20px" }}>
            <div className="input-group">
              <label style={{ display: "block", color: "var(--text2)", fontSize: 13, marginBottom: 8 }}>What business niche do you want to target?</label>
              <input 
                className="count-input" 
                style={{ width: "100%" }}
                placeholder="e.g. Restaurants, Dentists, Law Firms"
                value={niche}
                onChange={e => setNiche(e.target.value)}
              />
            </div>
            <div className="input-group">
              <label style={{ display: "block", color: "var(--text2)", fontSize: 13, marginBottom: 8 }}>Enter the target location (Country or City)</label>
              <input 
                className="count-input" 
                style={{ width: "100%" }}
                placeholder="e.g. New York, London, Canada"
                value={location}
                onChange={e => setLocation(e.target.value)}
              />
            </div>
          </div>
        </div>
      )}


      {/* Step 3: Platforms & Parameters */}
      <div className="wizard-step" style={{ opacity: leadType ? 1 : 0.5, pointerEvents: leadType ? 'auto' : 'none' }}>
        <div className="step-label">Advanced Scan</div>
        <div className="step-title">{leadType === "hot" ? "3" : "4"}. Scraping Platforms & Count</div>
        <p className="platform-note" style={{ color: "var(--text3)", fontSize: 13, marginBottom: 10 }}>
          {leadType === "hot" && "🔥 Hot Lead platforms — these have intent signals"}
          {leadType === "cold" && "❄️ Cold Lead platforms — business directories only"}
          {leadType === "warm" && "🌡️ Warm Lead platforms — hiring networks and job boards"}
        </p>
        <div className="platform-grid">
          {(PLATFORM_GROUPS[leadType] || []).map(p => (
            <button
              key={p.id}
              className={`platform-btn ${platforms.includes(p.id) ? "selected" : ""}`}
              onClick={() => togglePlatform(p.id)}
            >
              <span className="platform-icon">{p.icon}</span>
              {p.label}
            </button>
          ))}
        </div>
        
        <div className="count-wrap" style={{ marginTop: 20 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 15 }}>
            <span style={{ color: "var(--text2)", fontSize: 14 }}>Lead Count:</span>
            <input
              type="number"
              className="count-input"
              value={count}
              min={1}
              max={500}
              onChange={e => setCount(Number(e.target.value))}
            />
          </div>
          <div style={{ color: "var(--text3)", fontSize: 12, marginTop: 8 }}>
            System will discard leads missing Full Name, Phone, or Email.
          </div>
        </div>
      </div>

      {error && (
        <div style={{ background: "rgba(255,71,87,0.1)", border: "1px solid rgba(255,71,87,0.3)", borderRadius: 8, padding: "12px 16px", color: "var(--hot)", fontSize: 13, marginBottom: 16 }}>
          ⚠ {error}
        </div>
      )}

      <button
        className="launch-btn"
        disabled={!canLaunch || launching}
        onClick={handleLaunch}
      >
        {launching ? "🔄 Launching AI Scrapers…" : launchError ? `⚠ ${launchError}` : `🚀 Launch ${leadType ? leadType.toUpperCase() : ''} Campaign`}
      </button>

      {!canLaunch && !launching && (
        <div style={{ textAlign: "center", color: "var(--hot)", fontSize: 12, marginTop: 10, fontWeight: 500 }}>
          {launchError}
        </div>
      )}
    </div>
  );
}
