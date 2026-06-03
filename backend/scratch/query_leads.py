# backend/scratch/query_leads.py
import pymysql

def query():
    try:
        conn = pymysql.connect(
            host="localhost",
            port=3307,
            user="root",
            password="",
            database="leadforge",
            cursorclass=pymysql.cursors.DictCursor
        )
        cursor = conn.cursor()
        cursor.execute("SELECT COUNT(*) as cnt FROM leads")
        cnt = cursor.fetchone()["cnt"]
        print(f"Total leads in DB: {cnt}")
        
        cursor.execute("SELECT * FROM leads ORDER BY created_at DESC LIMIT 10")
        leads = cursor.fetchall()
        for i, lead in enumerate(leads, 1):
            print(f"{i}. COMPANY: {lead.get('company_name')}")
            print(f"   CONTACT PERSON: {lead.get('contact_person')}")
            print(f"   EMAIL: {lead.get('contact_email')}")
            print(f"   PHONE: {lead.get('contact_phone')}")
            print(f"   PLATFORM: {lead.get('source_platform')} | TEMP: {lead.get('temperature')} | SCORE: {lead.get('score')}")
            print(f"   SERVICES: {lead.get('service_tags')}")
            print("-"*50)
            
        cursor.close()
        conn.close()
    except Exception as e:
        print(f"DB Error: {e}")

if __name__ == "__main__":
    query()
