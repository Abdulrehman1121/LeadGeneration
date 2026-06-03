# backend/scratch/trigger_test_campaign.py
import sys
import time
import json
import urllib.request
import urllib.error

def make_request(url, method="GET", payload=None):
    req = urllib.request.Request(url, method=method)
    if payload:
        data = json.dumps(payload).encode("utf-8")
        req.add_header("Content-Type", "application/json")
        req.data = data
    
    try:
        with urllib.request.urlopen(req, timeout=10) as response:
            return response.getcode(), json.loads(response.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        try:
            err_body = json.loads(e.read().decode("utf-8"))
        except Exception:
            err_body = e.reason
        return e.code, err_body
    except urllib.error.URLError as e:
        return 0, str(e.reason)

def trigger_and_monitor():
    url = "http://localhost:4000/api/jobs"
    
    # Available platforms
    ALL_HOT_PLATFORMS = [
        "linkedin", "x", "facebook", "instagram", "reddit", "youtube", 
        "tiktok", "quora", "discord", "indiehackers", "product-hunt", 
        "wellfound", "crunchbase", "behance", "dribbble"
    ]
    
    print("\n==================================================")
    print("      LeadForge CLI Campaign Trigger Utility      ")
    print("==================================================\n")
    
    # 1. Select campaign type
    lead_type = input("Enter campaign type (hot/cold) [default: hot]: ").strip().lower() or "hot"
    
    # 2. Select service/niche
    services_input = input("Enter services to target (comma-separated) [default: website-dev]: ").strip()
    services = [s.strip() for s in services_input.split(",") if s.strip()] if services_input else ["website-dev"]
    
    # 3. Choose platforms
    print("\nAvailable platforms:")
    print("  " + ", ".join(ALL_HOT_PLATFORMS))
    print("  (For cold campaigns: google-maps, yelp, clutch)")
    platforms_input = input("\nEnter platforms to scrape (comma-separated) [Enter for ALL hot platforms]: ").strip()
    
    if platforms_input:
        platforms = [p.strip().lower() for p in platforms_input.split(",") if p.strip()]
    else:
        if lead_type == "hot":
            platforms = ALL_HOT_PLATFORMS
        else:
            platforms = ["google-maps", "yelp"]
            
    # 4. Target count
    try:
        target_count_input = input("\nEnter target number of leads [default: 10]: ").strip()
        target_count = int(target_count_input) if target_count_input else 10
    except ValueError:
        target_count = 10
        
    # Build payload
    payload = {
      "leadType": lead_type,
      "services": services,
      "platforms": platforms,
      "targetCount": target_count
    }
    
    # Cold campaigns require niche & location
    if lead_type == "cold":
        niche = input("\nEnter niche (e.g. Restaurants) [default: Web Development]: ").strip() or "Web Development"
        location = input("Enter location (e.g. New York, USA) [default: London, UK]: ").strip() or "London, UK"
        payload["niche"] = niche
        payload["location"] = location

    print("\n--------------------------------------------------")
    print("Creating campaign with details:")
    print(f"  Type:      {lead_type.upper()}")
    print(f"  Services:  {', '.join(services)}")
    print(f"  Platforms: {', '.join(platforms)}")
    print(f"  Target:    {target_count} verified leads")
    if lead_type == "cold":
        print(f"  Niche:     {payload['niche']}")
        print(f"  Location:  {payload['location']}")
    print("--------------------------------------------------\n")
    
    print("Sending POST request to trigger campaign...")
    status_code, response_data = make_request(url, method="POST", payload=payload)
    
    if status_code == 0:
        print("\n[Error] Could not connect to FastAPI server at http://localhost:4000.")
        print("Please make sure you started the backend server first by running:")
        print("  python backend/run_backend.py\n")
        sys.exit(1)
        
    if status_code != 201:
        print(f"[Error] Failed to create job. Server returned status code {status_code}.")
        print(response_data)
        sys.exit(1)
        
    job_id = response_data["job"]["id"]
    print(f"\n[Success] Scraping campaign created successfully! Job ID: {job_id}")
    print("Monitoring progress in real-time...\n")
    
    seen_logs = set()
    
    while True:
        try:
            status_url = f"http://localhost:4000/api/jobs/{job_id}"
            code, res_data = make_request(status_url)
            if code != 200:
                print(f"[Error] Failed to fetch job status: {code}")
                time.sleep(2)
                continue
                
            job = res_data["job"]
            status = job["status"]
            leads_found = job.get("leadsFound", 0)
            
            # Print new logs
            logs = job.get("log") or []
            if isinstance(logs, str):
                try:
                    logs = json.loads(logs)
                except Exception:
                    logs = [logs]
            
            for log_line in logs:
                if log_line not in seen_logs:
                    print(log_line)
                    seen_logs.add(log_line)
                    
            if status in ["done", "completed"]:
                print(f"\n[Complete] Campaign finished! Total verified hot leads found: {leads_found}")
                break
            elif status == "failed":
                print(f"\n[Failed] Campaign execution failed.")
                break
                
        except KeyboardInterrupt:
            print("\nMonitoring stopped by user. The scraper is still running in the background.")
            break
        except Exception as e:
            print(f"[Warning] Error during polling: {e}")
            
        time.sleep(2)

if __name__ == "__main__":
    trigger_and_monitor()
