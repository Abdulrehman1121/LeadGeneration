# tests/test_backend.py
import pytest
from unittest.mock import patch, MagicMock
from fastapi.testclient import TestClient

# Dictionary to hold mocked database state
mock_jobs = {}

# Mock the database class before importing main/app to avoid connection errors during startup
import lib.db
with patch('lib.db.Database.__init__', lambda self, *args, **kwargs: None):
    with patch('lib.db.Database.query') as mock_query:
        # Mock database initialization query to do nothing
        mock_query.return_value = MagicMock(rows=[], rowCount=0)
        
        # Import app
        from main import app

client = TestClient(app)

# Helper class to mock database query result
class MockQueryResult:
    def __init__(self, rows, row_count=1):
        self.rows = rows
        self.rowCount = row_count

@pytest.fixture(autouse=True)
def mock_db_queries():
    global mock_jobs
    mock_jobs = {}
    with patch('lib.db.Database.query') as mock_q:
        def side_effect(sql, params=None):
            sql_lower = sql.lower()
            
            if "select * from jobs where id =" in sql_lower:
                job_id = params[0] if params else "mock-id"
                job = mock_jobs.get(job_id)
                if not job:
                    job = {
                        "id": job_id,
                        "lead_type": "hot",
                        "service_type": "website-dev",
                        "platforms": ["linkedin"],
                        "target_count": 10,
                        "leads_found": 0,
                        "niche": None,
                        "location": None,
                        "status": "queued",
                        "log": [],
                        "created_at": None,
                        "finished_at": None
                    }
                return MockQueryResult([job])
            elif "insert into jobs" in sql_lower:
                if params and len(params) >= 8:
                    job_id = params[0]
                    mock_jobs[job_id] = {
                        "id": job_id,
                        "lead_type": params[1],
                        "service_type": params[2],
                        "services_selected": params[3],
                        "platforms": params[4],
                        "target_count": params[5],
                        "niche": params[6],
                        "location": params[7],
                        "leads_found": 0,
                        "status": "queued",
                        "log": [],
                        "created_at": None,
                        "finished_at": None
                    }
                return MockQueryResult([], row_count=1)
            elif "select * from jobs order by created_at" in sql_lower:
                # Return list of all mocked jobs or a default if none
                rows = list(mock_jobs.values())
                if not rows:
                    rows = [{
                        "id": "mock-job-id",
                        "lead_type": "hot",
                        "service_type": "website-dev",
                        "platforms": ["linkedin"],
                        "target_count": 10,
                        "leads_found": 0,
                        "niche": None,
                        "location": None,
                        "status": "queued",
                        "log": [],
                        "created_at": None,
                        "finished_at": None
                    }]
                return MockQueryResult(rows)
            elif "select * from leads order by score" in sql_lower:
                return MockQueryResult([{
                    "id": "mock-lead-id",
                    "company_name": "Test Company",
                    "contact_person": "John Doe",
                    "contact_email": "john@test.com",
                    "contact_phone": "+12024561111",
                    "website": "test.com",
                    "linkedin": "linkedin.com/in/john",
                    "location": "US",
                    "industry": "website-dev",
                    "score": 80,
                    "temperature": "Hot",
                    "intent_signal": "Need a dev",
                    "source_platform": "linkedin",
                    "source_link": "linkedin.com/posts/1",
                    "email_verified": True,
                    "phone_verified": True,
                    "created_at": None
                }])
            elif "sum(case when temperature" in sql_lower:
                return MockQueryResult([{
                    "total": 1,
                    "hot": 1,
                    "warm": 0,
                    "cold": 0,
                    "verified": 1
                }])
            elif "delete from leads" in sql_lower:
                return MockQueryResult([], row_count=1)
            elif "delete from jobs" in sql_lower:
                return MockQueryResult([], row_count=1)
                
            return MockQueryResult([], row_count=0)
            
        mock_q.side_effect = side_effect
        yield mock_q

def test_health():
    response = client.get("/api/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "ok"
    assert "timestamp" in data

def test_create_hot_job():
    payload = {
        "leadType": "hot",
        "services": ["website-dev", "seo", "digital-marketing"],
        "platforms": ["linkedin", "reddit"],
        "targetCount": 10
    }
    response = client.post("/api/jobs", json=payload)
    assert response.status_code == 201
    data = response.json()
    assert "job" in data
    assert "id" in data["job"]
    assert data["job"]["leadType"] == "hot"
    assert data["job"]["status"] in ["queued", "running", "done", "failed"]

def test_create_cold_job():
    payload = {
        "leadType": "cold",
        "services": ["branding", "social-media", "website-dev"],
        "platforms": ["google-maps"],
        "targetCount": 10,
        "niche": "Restaurants",
        "location": "Dubai, UAE"
    }
    response = client.post("/api/jobs", json=payload)
    assert response.status_code == 201
    data = response.json()
    assert "job" in data
    assert data["job"]["id"] is not None
    assert data["job"]["leadType"] == "cold"

def test_reject_no_services():
    payload = {
        "leadType": "hot",
        "services": [],
        "platforms": ["linkedin"]
    }
    response = client.post("/api/jobs", json=payload)
    assert response.status_code == 400

def test_reject_no_platforms():
    payload = {
        "leadType": "hot",
        "services": ["seo"],
        "platforms": []
    }
    response = client.post("/api/jobs", json=payload)
    assert response.status_code == 400

def test_reject_cold_no_location():
    payload = {
        "leadType": "cold",
        "services": ["seo"],
        "platforms": ["google-maps"],
        "niche": "Restaurants",
        "location": ""
    }
    response = client.post("/api/jobs", json=payload)
    assert response.status_code == 400

def test_get_leads():
    response = client.get("/api/leads")
    assert response.status_code == 200
    data = response.json()
    assert "leads" in data
    assert "stats" in data
    assert isinstance(data["leads"], list)

def test_get_invalid_job_id():
    # Setup mock to return empty list for invalid job ID
    with patch('lib.db.Database.query') as mock_q:
        mock_q.return_value = MockQueryResult([], row_count=0)
        response = client.get("/api/jobs/00000000-0000-0000-0000-000000000099")
        assert response.status_code == 404
