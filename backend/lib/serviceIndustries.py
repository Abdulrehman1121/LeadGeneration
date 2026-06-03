# lib/serviceIndustries.py
# Unified Lead Engine v3.0: Service-Based Industry Mapping and Logic

SERVICE_ID_TO_KEY = {
    # Original categories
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

    # AI & Chatbot Automation
    "ai-automation-solutions": "AI Automation",
    "intelligent-chatbot-development": "Chatbot Development",
    "ai-agents-workflow-automation": "AI Automation",
    "ai-agents-&-workflow-automation": "AI Automation",
    "business-process-automation": "AI Automation",
    "workflow-automation-solutions": "AI Automation",
    "ai-consulting-services": "AI Automation",
    "custom-gpt-development": "Chatbot Development",
    
    # Machine Learning, RAG & LLMs
    "rag-retrieval-augmented-generation-solutions": "Machine Learning",
    "rag-solutions": "Machine Learning",
    "llm-integration-services": "Machine Learning",
    "semantic-search-systems": "Machine Learning",
    "business-intelligence-dashboards": "Machine Learning",
    "data-analytics-solutions": "Machine Learning",
    "machine-learning": "Machine Learning",

    # Custom Software & SaaS
    "custom-software-development": "SaaS Development",
    "saas-product-development": "SaaS Development",
    "startup-mvp-development": "SaaS Development",
    "enterprise-software-development": "SaaS Development",
    "web-application-development": "SaaS Development",
    "technology-consulting": "SaaS Development",
    "digital-transformation-consulting": "SaaS Development",
    "cloud-devops-services": "SaaS Development",
    "cloud-&-devops-services": "SaaS Development",
    "devops-ci-cd-implementation": "SaaS Development",
    "devops-&-ci/cd-implementation": "SaaS Development",
    "cloud-migration-services": "SaaS Development",
    "security-compliance-solutions": "SaaS Development",
    "security-&-compliance-solutions": "SaaS Development",
    "enterprise-integration-services": "SaaS Development",
    "api-development-integration": "SaaS Development",
    "api-development-&-integration": "SaaS Development",

    # Web & E-commerce
    "custom-website-development": "Website Development",
    "e-commerce-storefront-development": "Website Development",
    "shopify-development": "Website Development",
    "headless-commerce-development": "Website Development",
    "landing-page-design-development": "Website Development",
    "landing-page-design-&-development": "Website Development",
    "website-maintenance-management": "Website Development",
    "website-maintenance-&-management": "Website Development",
    "software-maintenance-support": "Website Development",
    "software-maintenance-&-support": "Website Development",
    "technical-support-maintenance": "Website Development",
    "technical-support-&-maintenance": "Website Development",
    "performance-optimization-services": "Website Development",

    # Mobile App Development
    "mobile-app-development": "Mobile App Development",

    # Design & UI/UX
    "ui-ux-design-prototyping": "UI/UX Design",
    "ui/ux-design-&-prototyping": "UI/UX Design",
    "mobile-ui-ux-design": "UI/UX Design",
    "mobile-ui/ux-design": "UI/UX Design",

    # Business Management Systems
    "crm-development": "ERP / CRM Development",
    "erp-development": "ERP / CRM Development",
    "custom-database-development": "ERP / CRM Development",
    "database-architecture-optimization": "ERP / CRM Development",
    "database-architecture-&-optimization": "ERP / CRM Development",
    "custom-business-management-systems": "ERP / CRM Development",
    "inventory-management-systems": "ERP / CRM Development",
    "hr-management-systems": "ERP / CRM Development",
    "school-management-systems": "ERP / CRM Development",
    "hospital-management-systems": "ERP / CRM Development",
    "real-estate-management-systems": "ERP / CRM Development",
    "accounting-finance-software-development": "ERP / CRM Development",
    "accounting-&-finance-software-development": "ERP / CRM Development",
    "customer-portal-development": "ERP / CRM Development",
    "admin-dashboard-development": "ERP / CRM Development",

    # Branding, Video & Animation
    "brand-identity-design": "Branding",
    "2d-animation-design": "Branding",
    "3d-animation-modeling": "Branding",
    "3d-animation-&-modeling": "Branding",
    "professional-video-editing": "Branding",
    "motion-graphics-design": "Branding",
    "product-visualization": "Branding",

    # Social Media & Marketing
    "social-media-management": "Social Media Management",
    "social-media-post-design": "Social Media Management",
    "digital-marketing": "Digital Marketing",
    "ppc-advertising": "Digital Marketing",
    "lead-generation-funnels": "Digital Marketing",
    "search-engine-optimization-seo": "SEO",
    "search-engine-optimization-(seo)": "SEO",
    "search-engine-optimization": "SEO",
}

SERVICE_DATA = {
    "Website Development": {
        "targetIndustries": [
            "Local service businesses", "Restaurants & cafes", "Law firms",
            "Medical & dental clinics", "Real estate", "Coaches & consultants",
            "Retail shops", "Gyms & wellness", "Hotels & hospitality",
            "Construction & contractors", "Freelancers & solopreneurs",
            "Beauty & lifestyle", "Event planners", "Accounting & finance firms",
            "Small business", "Professional services", "E-commerce", "Marketing", "Consulting", "Local business",
            "Hiring", "Jobs", "Business", "Service", "Company", "Agency"
        ],
        "acceptSignals": [
            "no website listed", "website looks outdated", "still using Wix/Weebly",
            "site not mobile-friendly", "we need a new website", "just opened our business",
            "need a landing page", "online presence is weak", "looking for web developer",
            "site hasn't been updated"
        ],
        "rejectSignals": [
            "just launched new website", "have in-house dev team", "happy with current site"
        ]
    },
    "Mobile App Development": {
        "targetIndustries": [
            "Startups", "Logistics & delivery", "Healthcare & clinics", "EdTech",
            "Fitness & wellness", "Retail & e-commerce", "Real estate",
            "Restaurants & cafes", "Fintech", "SaaS companies",
            "On-demand service businesses", "Travel & booking platforms"
        ],
        "acceptSignals": [
            "need a mobile app", "want to go digital", "managing orders manually",
            "booking via phone still", "delivery app idea", "customer app needed",
            "raised seed funding", "expanding our business", "patients book manually",
            "no app for our service"
        ],
        "rejectSignals": [
            "already have iOS and Android app", "happy with current app", "just released app update"
        ]
    },
    "SaaS Development": {
        "targetIndustries": [
            "Tech startups", "B2B companies", "HR & payroll platforms",
            "Project management tools", "Real estate", "LegalTech",
            "HealthTech", "EdTech", "FinTech", "Logistics platforms",
            "Agency software", "PropTech", "InsurTech"
        ],
        "acceptSignals": [
            "building a SaaS product", "need subscription platform", "want to productize service",
            "currently on spreadsheets", "looking for tech co-founder", "need MVP built",
            "raised pre-seed/seed", "building B2B tool", "want to automate workflow",
            "idea stage startup"
        ],
        "rejectSignals": [
            "already have engineering team", "product is live and profitable", "not looking for dev partners"
        ]
    },
    "UI/UX Design": {
        "targetIndustries": [
            "Tech startups", "SaaS companies", "Mobile app companies", "E-commerce",
            "Fintech", "EdTech", "Enterprise software", "Healthcare platforms",
            "Travel & booking", "B2B tools"
        ],
        "acceptSignals": [
            "app has bad UX reviews", "users drop off", "conversion rate is low",
            "redesign needed", "MVP is functional but ugly", "need design system",
            "investors said UI needs work", "Figma prototype needed",
            "onboarding is confusing", "users can't find features"
        ],
        "rejectSignals": [
            "just hired senior UX team", "design system is complete", "happy with current UI"
        ]
    },
    "SEO": {
        "targetIndustries": [
            "E-commerce", "Local service businesses", "Law firms",
            "Medical & dental clinics", "Real estate", "SaaS blogs",
            "Travel & hospitality", "Education", "Finance & accounting",
            "Contractors", "Restaurants & cafes", "Agencies"
        ],
        "acceptSignals": [
            "not showing on Google", "competitors rank above us", "traffic dropped",
            "no organic leads", "rely only on paid ads", "blog gets no visits",
            "just launched website", "need Google visibility", "local SEO help needed",
            "e-commerce sales slow"
        ],
        "rejectSignals": [
            "ranking #1 for all keywords", "happy with our SEO agency", "no website"
        ]
    },
    "Digital Marketing": {
        "targetIndustries": [
            "E-commerce", "Local businesses", "Startups", "Real estate",
            "Restaurants & cafes", "Gyms & wellness", "Salons", "EdTech", "Travel",
            "Finance", "Insurance", "Retail", "Coaching & consulting",
            "Health & wellness", "Fashion & lifestyle",
            "Home services", "B2B services", "Manufacturing", "Automotive", "Local business",
            "Hiring", "Jobs", "Business", "Service", "Company", "Agency"
        ],
        "acceptSignals": [
            "need more customers", "ads aren't working", "Facebook ads, no ROI",
            "low sales", "just launched product", "need lead generation",
            "want to scale business", "no marketing strategy",
            "wasted money on Google Ads", "no funnel in place"
        ],
        "rejectSignals": [
            "in-house team handling everything", "already with a top agency", "not looking for marketing"
        ]
    },
    "AI Automation": {
        "targetIndustries": [
            "E-commerce", "Logistics", "HR & recruitment", "Finance", "Healthcare & clinics",
            "Legal firms", "Customer support", "Manufacturing", "Real estate", "Insurance",
            "SaaS platforms", "Agencies", "Accounting firms", "Supply chain businesses"
        ],
        "acceptSignals": [
            "team doing repetitive tasks", "slow manual processes", "data entry is overwhelming",
            "need workflow automation", "exploring AI tools", "want to reduce ops costs",
            "customer support overloaded", "invoice processing manual", "scaling is painful",
            "too much admin work"
        ],
        "rejectSignals": [
            "fully automated already", "have in-house AI/ML team", "not interested in AI"
        ]
    },
    "Chatbot Development": {
        "targetIndustries": [
            "E-commerce", "Healthcare & clinics", "Real estate", "Hospitality", "EdTech",
            "Legal firms", "Insurance", "Travel & booking", "Banking & finance", "Retail shops", "SaaS platforms",
            "High-volume customer support businesses", "Medical & dental clinics", "Restaurants & cafes",
            "Property management"
        ],
        "acceptSignals": [
            "support team overwhelmed", "response time is slow", "getting same questions daily",
            "need 24/7 support", "high chat volume", "WhatsApp support needed",
            "booking still via phone", "live chat not automated",
            "customer service costs high", "FAQ handling is manual"
        ],
        "rejectSignals": [
            "already have live bot on Intercom/Drift", "happy with current support system"
        ]
    },
    "ERP / CRM Development": {
        "targetIndustries": [
            "Manufacturing", "Wholesale & distribution", "Retail chains", "Construction",
            "Healthcare & clinics", "Real estate", "Education institutions",
            "Logistics", "Legal firms", "Financial services", "Large agencies", "Import/Export"
        ],
        "acceptSignals": [
            "using spreadsheets for operations", "departments not synced",
            "inventory management is manual", "no CRM in place",
            "sales team has no pipeline tool", "HR data all over the place",
            "need custom business software", "Salesforce too expensive",
            "QuickBooks not enough anymore"
        ],
        "rejectSignals": [
            "already on SAP/Oracle and happy", "small team, no ERP needed"
        ]
    },
    "Branding": {
        "targetIndustries": [
            "Startups", "New businesses", "Rebranding companies", "Restaurants & cafes",
            "Fashion & lifestyle", "Retail shops", "Coaching & consulting", "Medical & dental clinics",
            "Real estate", "Law firms", "Product companies", "E-commerce brands", "Events"
        ],
        "acceptSignals": [
            "just started business", "no logo yet", "brand looks outdated",
            "rebranding our company", "inconsistent visual identity", "need brand guidelines",
            "website and social don't match", "new product launch", "entering new market",
            "business name change", "preparing for funding round", "visual identity is a mess"
        ],
        "rejectSignals": [
            "brand recently done by top agency", "happy with our current identity"
        ]
    },
    "Machine Learning": {
        "targetIndustries": [
            "FinTech", "HealthTech", "E-commerce", "Logistics", "Cybersecurity",
            "SaaS platforms", "Retail analytics", "Real estate", "AgriTech",
            "Insurance", "EdTech", "Research institutions", "Manufacturing", "Supply chain"
        ],
        "acceptSignals": [
            "need predictive analytics", "recommendation engine", "fraud detection system",
            "large dataset unused", "want AI-powered features", "churn prediction needed",
            "demand forecasting", "computer vision project", "NLP for our product",
            "Series A/B funded startup", "data science roadmap needed", "just hired data analysts"
        ],
        "rejectSignals": [
            "have in-house data science team", "already using ML in production", "not ready for AI"
        ]
    },
    "Social Media Management": {
        "targetIndustries": [
            "Restaurants & cafes", "Retail & fashion", "Gyms & wellness", "Real estate",
            "Healthcare & clinics", "Hotels & hospitality", "Startups", "E-commerce",
            "Coaches & consultants", "Local businesses", "Events & entertainment",
            "Beauty & lifestyle", "Schools"
        ],
        "acceptSignals": [
            "inactive social media", "no content strategy", "last post was months ago",
            "low engagement", "no followers despite good product", "inconsistent posting",
            "need Instagram/TikTok presence", "no time for content", "want to grow online",
            "social media is a mess"
        ],
        "rejectSignals": [
            "have in-house social team", "already with social agency", "accounts growing fast"
        ]
    }
}

def getMergedServiceConfig(selected_services):
    import re
    merged_industries = set()
    accept_signals = []
    reject_signals = []
    service_map = {}  # industry -> list of services

    for service in selected_services:
        # Normalize key: lowercase, replace spaces/slashes/ampersands with hyphens, clean up duplicate hyphens
        norm_service = service.lower().strip()
        norm_service = re.sub(r'[\s_\/&]+', '-', norm_service)
        norm_service = re.sub(r'[^a-z0-9\-]', '', norm_service)
        norm_service = re.sub(r'\-+', '-', norm_service).strip('-')

        key = SERVICE_ID_TO_KEY.get(norm_service, SERVICE_ID_TO_KEY.get(service, service))
        data = SERVICE_DATA.get(key)
        if data:
            for ind in data["targetIndustries"]:
                normalized = ind.lower()
                merged_industries.add(normalized)
                if normalized not in service_map:
                    service_map[normalized] = []
                if service not in service_map[normalized]:
                    service_map[normalized].append(service)
            accept_signals.extend(data["acceptSignals"])
            reject_signals.extend(data["rejectSignals"])

    return {
        "industries": list(merged_industries),
        "acceptSignals": accept_signals,
        "rejectSignals": reject_signals,
        "serviceMap": service_map
    }

def filterAndTagLead(lead_industry, merged_config):
    if not lead_industry:
        return None
    normalized_lead = lead_industry.lower()

    matched_industries = [
        ind for ind in merged_config["industries"]
        if normalized_lead in ind or ind in normalized_lead
    ]

    if not matched_industries:
        return None

    tags = set()
    for ind in matched_industries:
        services = merged_config["serviceMap"].get(ind)
        if services:
            for s in services:
                tags.add(s)

    return {
        "matched": True,
        "serviceTags": list(tags)
    }
