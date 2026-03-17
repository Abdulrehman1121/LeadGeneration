// lib/serviceIndustries.js
// Unified Lead Engine v3.0: Service-Based Industry Mapping and Logic

// Map API/frontend service IDs to SERVICE_DATA keys (display names)
const SERVICE_ID_TO_KEY = {
  "website-dev": "Website Development",
  "mobile-app": "Mobile App Development",
  "saas-dev": "SaaS Development",
  "ui-ux": "UI/UX Design",
  "seo": "SEO",
  "digital-marketing": "Digital Marketing",
  "ai-automation": "AI Automation",
  "chatbot": "Chatbot Development",
  "erp-crm": "ERP / CRM Development",
  "branding": "Branding",
  "ml": "Machine Learning",
  "social-media": "Social Media Management",
};

const SERVICE_DATA = {
  "Website Development": {
    targetIndustries: [
      "Local service businesses", "Restaurants & cafes", "Law firms",
      "Medical & dental clinics", "Real estate", "Coaches & consultants",
      "Retail shops", "Gyms & wellness", "Hotels & hospitality",
      "Construction & contractors", "Freelancers & solopreneurs",
      "Beauty & lifestyle", "Event planners", "Accounting & finance firms",
      "Small business", "Professional services", "E-commerce", "Marketing", "Consulting", "Local business",
      "Hiring", "Jobs", "Business", "Service", "Company", "Agency"
    ],
    acceptSignals: [
      "no website listed", "website looks outdated", "still using Wix/Weebly",
      "site not mobile-friendly", "we need a new website", "just opened our business",
      "need a landing page", "online presence is weak", "looking for web developer",
      "site hasn't been updated"
    ],
    rejectSignals: [
      "just launched new website", "have in-house dev team", "happy with current site"
    ]
  },
  "Mobile App Development": {
    targetIndustries: [
      "Startups", "Logistics & delivery", "Healthcare & clinics", "EdTech",
      "Fitness & wellness", "Retail & e-commerce", "Real estate",
      "Restaurants & cafes", "Fintech", "SaaS companies",
      "On-demand service businesses", "Travel & booking platforms"
    ],
    acceptSignals: [
      "need a mobile app", "want to go digital", "managing orders manually",
      "booking via phone still", "delivery app idea", "customer app needed",
      "raised seed funding", "expanding our business", "patients book manually",
      "no app for our service"
    ],
    rejectSignals: [
      "already have iOS and Android app", "happy with current app", "just released app update"
    ]
  },
  "SaaS Development": {
    targetIndustries: [
      "Tech startups", "B2B companies", "HR & payroll platforms",
      "Project management tools", "Real estate", "LegalTech",
      "HealthTech", "EdTech", "FinTech", "Logistics platforms",
      "Agency software", "PropTech", "InsurTech"
    ],
    acceptSignals: [
      "building a SaaS product", "need subscription platform", "want to productize service",
      "currently on spreadsheets", "looking for tech co-founder", "need MVP built",
      "raised pre-seed/seed", "building B2B tool", "want to automate workflow",
      "idea stage startup"
    ],
    rejectSignals: [
      "already have engineering team", "product is live and profitable", "not looking for dev partners"
    ]
  },
  "UI/UX Design": {
    targetIndustries: [
      "Tech startups", "SaaS companies", "Mobile app companies", "E-commerce",
      "Fintech", "EdTech", "Enterprise software", "Healthcare platforms",
      "Travel & booking", "B2B tools"
    ],
    acceptSignals: [
      "app has bad UX reviews", "users drop off", "conversion rate is low",
      "redesign needed", "MVP is functional but ugly", "need design system",
      "investors said UI needs work", "Figma prototype needed",
      "onboarding is confusing", "users can't find features"
    ],
    rejectSignals: [
      "just hired senior UX team", "design system is complete", "happy with current UI"
    ]
  },
  "SEO": {
    targetIndustries: [
      "E-commerce", "Local service businesses", "Law firms",
      "Medical & dental clinics", "Real estate", "SaaS blogs",
      "Travel & hospitality", "Education", "Finance & accounting",
      "Contractors", "Restaurants & cafes", "Agencies"
    ],
    acceptSignals: [
      "not showing on Google", "competitors rank above us", "traffic dropped",
      "no organic leads", "rely only on paid ads", "blog gets no visits",
      "just launched website", "need Google visibility", "local SEO help needed",
      "e-commerce sales slow"
    ],
    rejectSignals: [
      "ranking #1 for all keywords", "happy with our SEO agency", "no website"
    ]
  },
  "Digital Marketing": {
    targetIndustries: [
      "E-commerce", "Local businesses", "Startups", "Real estate",
      "Restaurants & cafes", "Gyms & wellness", "Salons", "EdTech", "Travel",
      "Finance", "Insurance", "Retail", "Coaching & consulting",
      "Health & wellness", "Fashion & lifestyle",
      "Home services", "B2B services", "Manufacturing", "Automotive", "Local business",
      "Hiring", "Jobs", "Business", "Service", "Company", "Agency"
    ],
    acceptSignals: [
      "need more customers", "ads aren't working", "Facebook ads, no ROI",
      "low sales", "just launched product", "need lead generation",
      "want to scale business", "no marketing strategy",
      "wasted money on Google Ads", "no funnel in place"
    ],
    rejectSignals: [
      "in-house team handling everything", "already with a top agency", "not looking for marketing"
    ]
  },
  "AI Automation": {
    targetIndustries: [
      "E-commerce", "Logistics", "HR & recruitment", "Finance", "Healthcare & clinics",
      "Legal firms", "Customer support", "Manufacturing", "Real estate", "Insurance",
      "SaaS platforms", "Agencies", "Accounting firms", "Supply chain businesses"
    ],
    acceptSignals: [
      "team doing repetitive tasks", "slow manual processes", "data entry is overwhelming",
      "need workflow automation", "exploring AI tools", "want to reduce ops costs",
      "customer support overloaded", "invoice processing manual", "scaling is painful",
      "too much admin work"
    ],
    rejectSignals: [
      "fully automated already", "have in-house AI/ML team", "not interested in AI"
    ]
  },
  "Chatbot Development": {
    targetIndustries: [
      "E-commerce", "Healthcare & clinics", "Real estate", "Hospitality", "EdTech",
      "Legal firms", "Insurance", "Travel & booking", "Banking & finance", "Retail shops", "SaaS platforms",
      "High-volume customer support businesses", "Medical & dental clinics", "Restaurants & cafes",
      "Property management"
    ],
    acceptSignals: [
      "support team overwhelmed", "response time is slow", "getting same questions daily",
      "need 24/7 support", "high chat volume", "WhatsApp support needed",
      "booking still via phone", "live chat not automated",
      "customer service costs high", "FAQ handling is manual"
    ],
    rejectSignals: [
      "already have live bot on Intercom/Drift", "happy with current support system"
    ]
  },
  "ERP / CRM Development": {
    targetIndustries: [
      "Manufacturing", "Wholesale & distribution", "Retail chains", "Construction",
      "Healthcare & clinics", "Real estate", "Education institutions",
      "Logistics", "Legal firms", "Financial services", "Large agencies", "Import/Export"
    ],
    acceptSignals: [
      "using spreadsheets for operations", "departments not synced",
      "inventory management is manual", "no CRM in place",
      "sales team has no pipeline tool", "HR data all over the place",
      "need custom business software", "Salesforce too expensive",
      "QuickBooks not enough anymore"
    ],
    rejectSignals: [
      "already on SAP/Oracle and happy", "small team, no ERP needed"
    ]
  },
  "Branding": {
    targetIndustries: [
      "Startups", "New businesses", "Rebranding companies", "Restaurants & cafes",
      "Fashion & lifestyle", "Retail shops", "Coaching & consulting", "Medical & dental clinics",
      "Real estate", "Law firms", "Product companies", "E-commerce brands", "Events"
    ],
    acceptSignals: [
      "just started business", "no logo yet", "brand looks outdated",
      "rebranding our company", "inconsistent visual identity", "need brand guidelines",
      "website and social don't match", "new product launch", "entering new market",
      "business name change", "preparing for funding round", "visual identity is a mess"
    ],
    rejectSignals: [
      "brand recently done by top agency", "happy with our current identity"
    ]
  },
  "Machine Learning": {
    targetIndustries: [
      "FinTech", "HealthTech", "E-commerce", "Logistics", "Cybersecurity",
      "SaaS platforms", "Retail analytics", "Real estate", "AgriTech",
      "Insurance", "EdTech", "Research institutions", "Manufacturing", "Supply chain"
    ],
    acceptSignals: [
      "need predictive analytics", "recommendation engine", "fraud detection system",
      "large dataset unused", "want AI-powered features", "churn prediction needed",
      "demand forecasting", "computer vision project", "NLP for our product",
      "Series A/B funded startup", "data science roadmap needed", "just hired data analysts"
    ],
    rejectSignals: [
      "have in-house data science team", "already using ML in production", "not ready for AI"
    ]
  },
  "Social Media Management": {
    targetIndustries: [
      "Restaurants & cafes", "Retail & fashion", "Gyms & wellness", "Real estate",
      "Healthcare & clinics", "Hotels & hospitality", "Startups", "E-commerce",
      "Coaches & consultants", "Local businesses", "Events & entertainment",
      "Beauty & lifestyle", "Schools"
    ],
    acceptSignals: [
      "inactive social media", "no content strategy", "last post was months ago",
      "low engagement", "no followers despite good product", "inconsistent posting",
      "need Instagram/TikTok presence", "no time for content", "want to grow online",
      "social media is a mess"
    ],
    rejectSignals: [
      "have in-house social team", "already with social agency", "accounts growing fast"
    ]
  }
};

/**
 * Merges target industries and signals for multiple services.
 * @param {string[]} selectedServices 
 */
function getMergedServiceConfig(selectedServices) {
  const merged = {
    industries: new Set(),
    acceptSignals: [],
    rejectSignals: [],
    serviceMap: {} // industry -> string[] services
  };

  selectedServices.forEach(service => {
    const key = SERVICE_ID_TO_KEY[service] || service;
    const data = SERVICE_DATA[key];
    if (data) {
      data.targetIndustries.forEach(ind => {
        const normalized = ind.toLowerCase();
        merged.industries.add(normalized);
        if (!merged.serviceMap[normalized]) merged.serviceMap[normalized] = [];
        merged.serviceMap[normalized].push(service);
      });
      merged.acceptSignals.push(...data.acceptSignals);
      merged.rejectSignals.push(...data.rejectSignals);
    }
  });

  return {
    industries: Array.from(merged.industries),
    acceptSignals: merged.acceptSignals,
    rejectSignals: merged.rejectSignals,
    serviceMap: merged.serviceMap
  };
}

/**
 * Checks if a lead's industry matches any of the merged target industries.
 * Also tags the lead with relevant services.
 */
function filterAndTagLead(leadIndustry, mergedConfig) {
  if (!leadIndustry) return null;
  const normalizedLead = leadIndustry.toLowerCase();
  
  // Direct match or partial match check
  let matchedIndustries = mergedConfig.industries.filter(ind => 
    normalizedLead.includes(ind) || ind.includes(normalizedLead)
  );

  if (matchedIndustries.length === 0) return null;

  const tags = new Set();
  matchedIndustries.forEach(ind => {
    const services = mergedConfig.serviceMap[ind];
    if (services) services.forEach(s => tags.add(s));
  });

  return {
    matched: true,
    serviceTags: Array.from(tags)
  };
}

module.exports = {
  SERVICE_DATA,
  getMergedServiceConfig,
  filterAndTagLead
};
