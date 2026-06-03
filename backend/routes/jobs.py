# routes/jobs.py
import uuid
import json
from typing import List, Optional
from fastapi import APIRouter, HTTPException, Response, status
from pydantic import BaseModel, Field

class JobCreate(BaseModel):
    leadType: str
    serviceType: Optional[str] = None
    services: Optional[List[str]] = None
    platforms: List[str]
    targetCount: Optional[int] = 25
    niche: Optional[str] = None
    location: Optional[str] = None

def get_jobs_router(db, queue_mgr):
    router = APIRouter()

    # GET /api/jobs
    @router.get("")
    @router.get("/")
    def get_jobs():
        try:
            res = db.query("SELECT * FROM jobs ORDER BY created_at DESC LIMIT 50")
            jobs = []
            for row in res.rows:
                job_id = str(row.get("id"))
                db_status = row.get("status")
                
                # Check status in queue manager to synchronize
                q_state = queue_mgr.get_job_state(job_id)
                if q_state:
                    if q_state == "active":
                        job_status = "running"
                    elif q_state in ["waiting", "delayed"]:
                        job_status = "queued"
                    elif q_state == "completed":
                        job_status = "done"
                    elif q_state == "failed":
                        job_status = "failed"
                    else:
                        job_status = db_status
                else:
                    # Job not in queue. If DB says queued, sync it as failed
                    if db_status == "queued":
                        job_status = "failed"
                        db.query("UPDATE jobs SET status = 'failed' WHERE id = %s", (job_id,))
                    else:
                        job_status = db_status

                jobs.append({**map_job(row), "status": job_status})

            return {"jobs": jobs}
        except Exception as e:
            print(f"GET jobs failed: {e}")
            raise HTTPException(status_code=500, detail="Database error")

    # POST /api/jobs
    @router.post("", status_code=201)
    @router.post("/", status_code=201)
    def create_job(payload: JobCreate):
        leadType = payload.leadType
        serviceType = payload.serviceType
        services = payload.services
        platforms = payload.platforms
        targetCount = payload.targetCount
        niche = payload.niche
        location = payload.location

        services_selected = services if isinstance(services, list) else ([serviceType] if serviceType else [])

        if not leadType or not services_selected or not platforms:
            raise HTTPException(
                status_code=400, 
                detail="leadType, services (one or more), and platforms are required"
            )

        if leadType == "cold":
            niche_trim = niche.strip() if niche else ""
            location_trim = location.strip() if location else ""
            if not niche_trim or not location_trim:
                raise HTTPException(
                    status_code=400,
                    detail="Niche and Location are required for cold leads and cannot be empty"
                )

        if leadType not in ["hot", "cold", "warm"]:
            raise HTTPException(status_code=400, detail="leadType must be hot, warm, or cold")

        HOT_PLATFORMS = [
            "linkedin", "twitter", "x", "reddit", "product-hunt",
            "indiehackers", "facebook", "instagram", "youtube", "tiktok",
            "quora", "discord", "wellfound", "crunchbase", "behance", "dribbble"
        ]

        COLD_PLATFORMS = [
            "google-maps", "yelp", "clutch", "yellow-pages", "bbb",
            "bark", "angi", "houzz", "justdial", "trustpilot", "foursquare"
        ]

        # Validate platform compatibility with campaign type
        incompatible = []
        for p in platforms:
            p_lower = p.lower()
            if leadType == "hot" and p_lower in COLD_PLATFORMS:
                incompatible.append(f'"{p}" cannot be used in a Hot Lead campaign — it is a Cold Lead directory platform')
            if leadType == "cold" and p_lower in HOT_PLATFORMS:
                incompatible.append(f'"{p}" cannot be used in a Cold Lead campaign — it is a Hot Lead intent platform')

        if incompatible:
            raise HTTPException(
                status_code=400,
                detail={
                    "error": "Incompatible platforms for campaign type",
                    "details": incompatible
                }
            )

        count = min(max(int(targetCount or 25), 1), 500)

        try:
            job_id = str(uuid.uuid4())
            niche_val = niche.strip() if leadType == "cold" and niche else None
            location_val = location.strip() if leadType == "cold" and location else None
            first_service = services_selected[0] if services_selected else "General"

            # Save job record to DB
            db.query(
                """INSERT INTO jobs (id, lead_type, service_type, services_selected, platforms, target_count, niche, location, status)
                   VALUES (%s, %s, %s, %s, %s, %s, %s, %s, 'queued')""",
                (job_id, leadType, first_service, json.dumps(services_selected), json.dumps(platforms), count, niche_val, location_val)
            )

            # Enqueue scraping work
            job_data = {
                "jobId": job_id,
                "leadType": leadType,
                "serviceType": first_service,
                "services": services_selected,
                "platforms": platforms,
                "targetCount": count,
                "niche": niche_val,
                "location": location_val
            }

            try:
                queue_mgr.add(job_data)
            except Exception as q_err:
                # Remove job record if queueing fails
                db.query("DELETE FROM jobs WHERE id = %s", (job_id,))
                print(f"Queue add failed, job row removed: {q_err}")
                raise HTTPException(status_code=500, detail="Failed to enqueue job")

            # Fetch created job
            res = db.query("SELECT * FROM jobs WHERE id = %s", (job_id,))
            if not res.rows:
                raise HTTPException(status_code=500, detail="Job creation failed")

            return {"job": map_job(res.rows[0])}

        except Exception as e:
            print(f"POST job creation failed: {e}")
            if isinstance(e, HTTPException):
                raise e
            raise HTTPException(status_code=500, detail="Failed to create job")

    # GET /api/jobs/:id
    @router.get("/{job_id}")
    def get_job(job_id: str):
        try:
            res = db.query("SELECT * FROM jobs WHERE id = %s", (job_id,))
            if not res.rows:
                raise HTTPException(status_code=404, detail="Job not found")
            return {"job": map_job(res.rows[0])}
        except Exception as e:
            if isinstance(e, HTTPException):
                raise e
            print(f"GET job {job_id} failed: {e}")
            raise HTTPException(status_code=500, detail="Database error")

    # DELETE /api/jobs/:id
    @router.delete("/{job_id}")
    def delete_job(job_id: str):
        try:
            # Delete associated leads first
            db.query("DELETE FROM leads WHERE job_id = %s", (job_id,))
            # Delete job
            res = db.query("DELETE FROM jobs WHERE id = %s", (job_id,))
            if res.rowCount == 0:
                raise HTTPException(status_code=404, detail="Job not found")
            return {"message": "Job and associated leads deleted successfully"}
        except Exception as e:
            if isinstance(e, HTTPException):
                raise e
            print(f"DELETE job {job_id} failed: {e}")
            raise HTTPException(status_code=500, detail="Failed to delete job")

    # DELETE /api/jobs (delete all jobs)
    @router.delete("")
    @router.delete("/")
    def delete_all_jobs():
        try:
            # Delete all leads first
            db.query("DELETE FROM leads")
            # Delete all jobs
            res = db.query("DELETE FROM jobs")
            return {"message": f"{res.rowCount} jobs and all leads deleted successfully"}
        except Exception as e:
            print(f"DELETE all jobs failed: {e}")
            raise HTTPException(status_code=500, detail="Failed to delete jobs")

    return router

def map_job(row):
    return {
        "id": str(row.get("id")),
        "leadType": row.get("lead_type"),
        "serviceType": row.get("service_type"),
        "platforms": row.get("platforms"),
        "targetCount": row.get("target_count"),
        "leadsFound": row.get("leads_found"),
        "niche": row.get("niche"),
        "location": row.get("location"),
        "status": row.get("status"),
        "log": row.get("log") or [],
        "createdAt": row.get("created_at").isoformat() if row.get("created_at") else None,
        "finishedAt": row.get("finished_at").isoformat() if row.get("finished_at") else None,
    }
