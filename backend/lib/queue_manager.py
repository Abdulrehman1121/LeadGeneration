# lib/queue_manager.py
import os
import json
import threading
import queue
import time
from redis import Redis

class QueueManager:
    def __init__(self, db_pool):
        self.db = db_pool
        self.redis_host = os.getenv("REDIS_HOST", "")
        self.redis_port = int(os.getenv("REDIS_PORT", "6379"))
        self.redis = None
        self.use_redis = False
        
        # In-memory fallback
        self.in_memory_queue = queue.Queue()
        self.in_memory_states = {} # job_id -> state ("waiting", "active", "completed", "failed")
        
        # Scraping function to be registered later to avoid circular import
        self.process_job_fn = None

        if self.redis_host:
            try:
                print(f"Connecting to Redis at {self.redis_host}:{self.redis_port}...")
                self.redis = Redis(host=self.redis_host, port=self.redis_port, socket_timeout=3)
                self.redis.ping()
                self.use_redis = True
                print("✓ Connected to Redis Queue")
            except Exception as e:
                print(f"⚠️ Redis connection failed: {e}. Falling back to In-Memory Queue.")
                self.use_redis = False

        # Start worker thread
        self.worker_thread = threading.Thread(target=self._worker_loop, daemon=True)
        self.worker_thread.start()
        print("✓ Background queue worker started")

    def register_process_fn(self, fn):
        self.process_job_fn = fn

    def add(self, job_data, options=None):
        job_id = job_data["jobId"]
        if self.use_redis:
            try:
                # Store job data in Redis
                self.redis.set(f"leadforge:job:{job_id}", json.dumps(job_data))
                self.redis.set(f"leadforge:job_state:{job_id}", "waiting")
                # Push job_id to the list queue
                self.redis.lpush("leadforge:scraping_queue", job_id)
                print(f"Enqueued job {job_id} on Redis list")
                return True
            except Exception as e:
                print(f"Redis add failed: {e}, falling back to memory")
        
        # Fallback to in-memory
        self.in_memory_states[job_id] = "waiting"
        self.in_memory_queue.put(job_data)
        print(f"Enqueued job {job_id} in memory queue")
        return True

    def get_job_state(self, job_id):
        if self.use_redis:
            try:
                state = self.redis.get(f"leadforge:job_state:{job_id}")
                if state:
                    # Map redis state values to Bull Queue equivalent states
                    # "waiting" -> queued, "active" -> running, "completed" -> done, "failed" -> failed
                    s = state.decode("utf-8")
                    if s == "waiting": return "waiting"
                    if s == "active": return "active"
                    if s == "completed": return "completed"
                    if s == "failed": return "failed"
            except Exception:
                pass
        
        # Fallback to in-memory dictionary
        return self.in_memory_states.get(job_id)

    def _set_state(self, job_id, state):
        if self.use_redis:
            try:
                self.redis.set(f"leadforge:job_state:{job_id}", state)
            except Exception:
                pass
        self.in_memory_states[job_id] = state

    def _worker_loop(self):
        while True:
            job_data = None
            job_id = None
            
            try:
                if self.use_redis:
                    try:
                        # Block until job is available in the queue
                        # brpop returns (key, value)
                        res = self.redis.brpop("leadforge:scraping_queue", timeout=2)
                        if res:
                            job_id = res[1].decode("utf-8")
                            raw_data = self.redis.get(f"leadforge:job:{job_id}")
                            if raw_data:
                                job_data = json.loads(raw_data.decode("utf-8"))
                    except Exception as e:
                        print(f"Redis BRPOP error: {e}")
                        time.sleep(2)
                
                # If Redis didn't yield anything or is disabled, check in-memory queue
                if not job_data:
                    try:
                        # Wait for a job in-memory, check every 1 second
                        job_data = self.in_memory_queue.get(timeout=1)
                        job_id = job_data["jobId"]
                    except queue.Empty:
                        continue

                # Process the job
                if job_data and self.process_job_fn:
                    print(f"--- Queue Worker starts job: {job_id} ---")
                    self._set_state(job_id, "active")
                    
                    # Update database status to running
                    try:
                        self.db.query("UPDATE jobs SET status = 'running' WHERE id = %s", (job_id,))
                    except Exception as db_err:
                        print(f"Failed to update job status to running in DB: {db_err}")

                    try:
                        # Call campaign orchestrator
                        # process_job_fn is processScrapingJob(job_data, db)
                        result = self.process_job_fn(job_data, self.db)
                        
                        self._set_state(job_id, "completed")
                        leads_found = result.get("leadsFound", 0) if result else 0
                        
                        # Update database status to done
                        self.db.query(
                            "UPDATE jobs SET status = 'done', leads_found = %s, finished_at = NOW() WHERE id = %s",
                            (leads_found, job_id)
                        )
                        print(f"--- Queue Worker finished job {job_id} | leads_found={leads_found} ---")
                    except Exception as err:
                        self._set_state(job_id, "failed")
                        # Update database status to failed
                        try:
                            self.db.query(
                                "UPDATE jobs SET status = 'failed', finished_at = NOW() WHERE id = %s",
                                (job_id,)
                            )
                        except Exception:
                            pass
                        print(f"❌ Queue Worker failed job {job_id}: {err}")
            except Exception as loop_err:
                print(f"Error in queue worker loop: {loop_err}")
                time.sleep(2)
