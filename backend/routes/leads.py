# routes/leads.py
from fastapi import APIRouter, Response, HTTPException
from fastapi.responses import StreamingResponse
from io import BytesIO
import openpyxl
from openpyxl.styles import Font, PatternFill

def get_leads_router(db):
    router = APIRouter()

    # GET /api/leads
    @router.get("")
    @router.get("/")
    def get_leads():
        try:
            res = db.query(
                "SELECT * FROM leads ORDER BY score DESC, created_at DESC LIMIT 1000"
            )
            leads = [map_lead(row) for row in res.rows]

            stats_res = db.query("""
                SELECT
                    COUNT(*) AS total,
                    SUM(CASE WHEN temperature = 'Hot' THEN 1 ELSE 0 END) AS hot,
                    SUM(CASE WHEN temperature = 'Warm' THEN 1 ELSE 0 END) AS warm,
                    SUM(CASE WHEN temperature = 'Cold' THEN 1 ELSE 0 END) AS cold,
                    SUM(CASE WHEN email_verified = 1 OR email_verified = TRUE THEN 1 ELSE 0 END) AS verified
                FROM leads
            """)
            
            stats = {"total": 0, "hot": 0, "warm": 0, "cold": 0, "verified": 0}
            if stats_res.rows:
                s = stats_res.rows[0]
                stats = {
                    "total": int(s.get("total") or 0),
                    "hot": int(s.get("hot") or 0),
                    "warm": int(s.get("warm") or 0),
                    "cold": int(s.get("cold") or 0),
                    "verified": int(s.get("verified") or 0),
                }

            return {
                "leads": leads,
                "stats": stats
            }
        except Exception as e:
            print(f"GET /leads database error: {e}")
            raise HTTPException(status_code=500, detail="Database error")

    # GET /api/leads/export/excel
    @router.get("/export/excel")
    def export_excel():
        try:
            res = db.query("SELECT * FROM leads ORDER BY score DESC")
            
            wb = openpyxl.Workbook()
            ws = wb.active
            ws.title = "Leads"

            columns = [
                ("Company", "company_name", 30),
                ("Contact Person", "contact_person", 20),
                ("Email", "contact_email", 30),
                ("Phone", "contact_phone", 18),
                ("Website", "website", 30),
                ("LinkedIn", "linkedin", 30),
                ("Location", "location", 20),
                ("Industry", "industry", 20),
                ("Score", "score", 8),
                ("Temperature", "temperature", 12),
                ("Intent Signal", "intent_signal", 40),
                ("Platform", "source_platform", 15),
                ("Source Link", "source_link", 50),
                ("Email Verified", "email_verified", 14),
            ]

            # Write header row
            for col_idx, (header, _, width) in enumerate(columns, 1):
                cell = ws.cell(row=1, column=col_idx, value=header)
                cell.font = Font(bold=True, color="FFFFFF")
                cell.fill = PatternFill(start_color="0D1117", end_color="0D1117", fill_type="solid")
                ws.column_dimensions[openpyxl.utils.get_column_letter(col_idx)].width = width

            # Write data rows
            for row_idx, row_data in enumerate(res.rows, 2):
                for col_idx, (_, key, _) in enumerate(columns, 1):
                    val = row_data.get(key)
                    # Convert boolean values to strings
                    if isinstance(val, bool):
                        val = str(val)
                    ws.cell(row=row_idx, column=col_idx, value=val)

            # Save in BytesIO buffer
            buf = BytesIO()
            wb.save(buf)
            buf.seek(0)

            return StreamingResponse(
                buf,
                media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                headers={
                    "Content-Disposition": "attachment; filename=leadforge-leads.xlsx"
                }
            )
        except Exception as e:
            print(f"Export Excel failed: {e}")
            raise HTTPException(status_code=500, detail="Export failed")

    # DELETE /api/leads/:id
    @router.delete("/{lead_id}")
    def delete_lead(lead_id: str):
        try:
            db.query("DELETE FROM leads WHERE id = %s", (lead_id,))
            return {"success": True}
        except Exception as e:
            print(f"DELETE lead {lead_id} failed: {e}")
            raise HTTPException(status_code=500, detail="Delete failed")

    # DELETE /api/leads
    @router.delete("")
    @router.delete("/")
    def delete_all_leads():
        try:
            res = db.query("DELETE FROM leads")
            return {"message": f"{res.rowCount} leads deleted successfully"}
        except Exception as e:
            print(f"DELETE all leads failed: {e}")
            raise HTTPException(status_code=500, detail="Failed to delete leads")

    return router

def map_lead(row):
    return {
        "id": str(row.get("id")),
        "companyName": row.get("company_name"),
        "contactPerson": row.get("contact_person"),
        "contactEmail": row.get("contact_email"),
        "contactPhone": row.get("contact_phone"),
        "website": row.get("website"),
        "linkedIn": row.get("linkedin"),
        "location": row.get("location"),
        "industry": row.get("industry"),
        "score": row.get("score"),
        "temperature": row.get("temperature"),
        "intentSignal": row.get("intent_signal"),
        "sourcePlatform": row.get("source_platform"),
        "sourceLink": row.get("source_link"),
        "emailVerified": row.get("email_verified"),
        "phoneVerified": row.get("phone_verified"),
        "createdAt": row.get("created_at").isoformat() if row.get("created_at") else None,
    }
