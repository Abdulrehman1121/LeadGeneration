# main.py
import os
import sys
if hasattr(sys.stdout, 'reconfigure'):
    try:
        sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    except Exception:
        pass
import uvicorn
from datetime import datetime
from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

load_dotenv()

# Import libs
from lib.db import Database
from lib.queue_manager import QueueManager
from routes.leads import get_leads_router
from routes.jobs import get_jobs_router
from workers.scraper import processScrapingJob

app = FastAPI(title="LeadForge API", version="3.0")

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Initialize components
db = Database()
queue_mgr = QueueManager(db)
queue_mgr.register_process_fn(processScrapingJob)

# Include routes
app.include_router(get_leads_router(db), prefix="/api/leads")
app.include_router(get_jobs_router(db, queue_mgr), prefix="/api/jobs")

def init_db():
    # Initialize schema
    print("Initializing database tables...")
    db.query("""
        CREATE TABLE IF NOT EXISTS leads (
            id VARCHAR(36) PRIMARY KEY,
            company_name VARCHAR(255) NOT NULL,
            contact_person VARCHAR(255),
            contact_email VARCHAR(255),
            contact_phone VARCHAR(255),
            website TEXT,
            linkedin TEXT,
            location VARCHAR(255),
            industry VARCHAR(255),
            service_tags JSON,
            score INT DEFAULT 0,
            temperature VARCHAR(50) DEFAULT 'Cold',
            intent_signal TEXT,
            source_platform VARCHAR(100) NOT NULL,
            source_link VARCHAR(500) NOT NULL,
            email_verified BOOLEAN DEFAULT FALSE,
            phone_verified BOOLEAN DEFAULT FALSE,
            job_id VARCHAR(36),
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            UNIQUE KEY unique_source_link (source_link, contact_email)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    """)

    db.query("""
        CREATE TABLE IF NOT EXISTS jobs (
            id VARCHAR(36) PRIMARY KEY,
            lead_type VARCHAR(50) NOT NULL,
            service_type VARCHAR(100),
            services_selected JSON,
            platforms JSON,
            target_count INT DEFAULT 25,
            leads_found INT DEFAULT 0,
            status VARCHAR(50) DEFAULT 'queued',
            log JSON,
            niche VARCHAR(255),
            location VARCHAR(255),
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            finished_at TIMESTAMP NULL
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    """)

    # Run migrations / column check in Python
    def column_exists(table, column):
        res = db.query(f"SHOW COLUMNS FROM {table} LIKE '{column}'")
        return len(res.rows) > 0

    if not column_exists("leads", "service_tags"):
        db.query("ALTER TABLE leads ADD COLUMN service_tags JSON")
        
    if not column_exists("jobs", "niche"):
        db.query("ALTER TABLE jobs ADD COLUMN niche VARCHAR(255)")
        
    if not column_exists("jobs", "location"):
        db.query("ALTER TABLE jobs ADD COLUMN location VARCHAR(255)")
        
    if not column_exists("jobs", "services_selected"):
        db.query("ALTER TABLE jobs ADD COLUMN services_selected JSON")
        db.query("UPDATE jobs SET services_selected = JSON_ARRAY(service_type) WHERE services_selected IS NULL AND service_type IS NOT NULL")

    # Add indexes if missing
    def add_index_if_missing(table, index_name, column):
        res = db.query(f"SHOW INDEX FROM {table} WHERE Key_name = '{index_name}'")
        if len(res.rows) == 0:
            db.query(f"ALTER TABLE {table} ADD INDEX {index_name} ({column})")

    add_index_if_missing("leads", "idx_leads_score", "score")
    add_index_if_missing("leads", "idx_leads_temp", "temperature")
    add_index_if_missing("leads", "idx_leads_job", "job_id")

    print("[OK] Database schema initialized and migrated successfully")

def recover_stuck_jobs():
    try:
        # Fetch stuck queued jobs
        res = db.query(
            "SELECT id, lead_type, service_type, services_selected, platforms, target_count, niche, location FROM jobs WHERE status = 'queued' LIMIT 50"
        )
        if res.rows:
            print(f"[Recovering] Recovering {len(res.rows)} stuck jobs from database...")
            for row in res.rows:
                job_id = str(row.get("id"))
                services_selected = row.get("services_selected") or []
                if not services_selected and row.get("service_type"):
                    services_selected = [row.get("service_type")]

                job_data = {
                    "jobId": job_id,
                    "leadType": row.get("lead_type"),
                    "serviceType": row.get("service_type") or (services_selected[0] if services_selected else "General"),
                    "services": services_selected,
                    "platforms": row.get("platforms"),
                    "targetCount": row.get("target_count"),
                    "niche": row.get("niche"),
                    "location": row.get("location")
                }
                # Re-queue
                queue_mgr.add(job_data)
                print(f"  [OK] Re-queued job: {job_id}")

            db.query(
                "UPDATE jobs SET status = 'running' WHERE status = 'queued' AND id IN (SELECT id FROM jobs WHERE status = 'queued' LIMIT 50)"
            )
            print(f"[OK] Recovery complete: {len(res.rows)} jobs re-queued")
    except Exception as e:
        print(f"[Warning] stuck jobs recovery failed: {e}")

@app.on_event("startup")
def startup_event():
    init_db()
    # Recover stuck jobs
    recover_stuck_jobs()

# GET /api/health
@app.get("/api/health")
def health_check():
    return {
        "status": "ok",
        "timestamp": datetime.now()
    }

if __name__ == "__main__":
    port = int(os.getenv("PORT", "4000"))
    print(f"Starting LeadForge Python API on port {port}...")
    uvicorn.run("main:app", host="0.0.0.0", port=port, reload=False)
