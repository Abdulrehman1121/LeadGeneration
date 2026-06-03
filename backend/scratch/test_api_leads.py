# backend/scratch/test_api_leads.py
import urllib.request
import json

def test():
    url = "http://localhost:4000/api/leads"
    try:
        req = urllib.request.Request(url, method="GET")
        with urllib.request.urlopen(req, timeout=10) as response:
            res_data = json.loads(response.read().decode("utf-8"))
            print(f"Status Code: {response.getcode()}")
            print("Stats:", json.dumps(res_data.get("stats"), indent=2))
            leads = res_data.get("leads") or []
            print(f"Leads returned: {len(leads)}")
            for l in leads:
                print(f"- Company: {l['companyName']}, Person: {l['contactPerson']}, Email: {l['contactEmail']}, Temp: {l['temperature']}, Score: {l['score']}")
    except Exception as e:
        print(f"Failed to fetch leads from API: {e}")

if __name__ == "__main__":
    test()
