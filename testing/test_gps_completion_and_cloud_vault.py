"""
testing/test_gps_completion_and_cloud_vault.py
==============================================
Verify:
1. Calendar shows ONLY GPS-completed journeys (not searched or uncompleted saved routes)
2. Dashboard updates Completed Rides + Total Amount Spent + spent_by_mode strictly from GPS-completed rides
3. Server rejects GPS completion if origin/destination GPS progression criteria fail
4. Per-user Cloud Document Vault stores blobs persistently with reserved user quota (Web + App accessible)
"""

import os
from uuid import uuid4
from fastapi.testclient import TestClient
from main import app
from backend.db import SessionLocal, User, USER_DOC_RESERVED_QUOTA_BYTES

client = TestClient(app)


def test_gps_completion_updates_dashboard_spend_and_calendar_strictly():
    username = f"gps_test_{uuid4().hex[:8]}"
    signup = client.post("/api/auth/signup", json={
        "username": username,
        "password": "TestPassword123!",
    })
    assert signup.status_code == 200
    token = signup.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    try:
        # 1. Log a searched route and a saved bookmark -> MUST NOT count as completed or spent
        client.post("/api/user/journey", headers=headers, json={
            "from_stop": "Indiranagar",
            "to_stop": "Whitefield",
            "mode": "search",
            "cost": 0,
            "duration": 0,
            "distance": 0.0,
            "date": "2026-12-22",
            "is_saved": False,
        })
        client.post("/api/user/journey", headers=headers, json={
            "from_stop": "Indiranagar",
            "to_stop": "Whitefield",
            "mode": "cab",
            "cost": 450,
            "duration": 40,
            "distance": 13.0,
            "date": "2026-12-22",
            "is_saved": True,
            "custom_name": "Office Saved",
        })

        dash0 = client.get("/api/user/dashboard", headers=headers).json()
        assert dash0["total_completed"] == 0
        assert dash0["total_spent"] == 0
        cal0 = client.get("/api/user/calendar", headers=headers).json()
        assert len(cal0["journeys"]) == 0

        # 2. Attempt GPS completion without reaching destination -> MUST fail 400
        bad_gps = client.post("/api/user/journey/complete-gps", headers=headers, json={
            "from_stop": "Indiranagar",
            "to_stop": "Whitefield",
            "mode": "metro",
            "cost": 50,
            "duration": 30,
            "distance": 12.5,
            "src_lat": 12.9784,
            "src_lng": 77.6408,
            "dst_lat": 12.9698,
            "dst_lng": 77.7500,
            "gps_start_lat": 12.9784,
            "gps_start_lng": 77.6408,
            "gps_end_lat": 12.9785,
            "gps_end_lng": 77.6410,
            "gps_traveled_km": 0.02,
        })
        assert bad_gps.status_code == 400

        # 3. Complete two journeys with valid source->destination GPS progression across distinct modes
        ok1 = client.post("/api/user/journey/complete-gps", headers=headers, json={
            "from_stop": "Indiranagar",
            "to_stop": "MG Road",
            "mode": "metro",
            "cost": 30,
            "duration": 14,
            "distance": 4.2,
            "date": "2026-12-22",
            "src_lat": 12.9784,
            "src_lng": 77.6408,
            "dst_lat": 12.9756,
            "dst_lng": 77.6066,
            "gps_start_lat": 12.9785,
            "gps_start_lng": 77.6409,
            "gps_end_lat": 12.9755,
            "gps_end_lng": 77.6067,
            "gps_traveled_km": 4.2,
        })
        assert ok1.status_code == 200
        assert ok1.json()["gps_verified"] is True

        ok2 = client.post("/api/user/journey/complete-gps", headers=headers, json={
            "from_stop": "Majestic",
            "to_stop": "Silk Board",
            "mode": "bmtc",
            "cost": 25,
            "duration": 38,
            "distance": 11.4,
            "date": "2026-12-22",
            "src_lat": 12.9767,
            "src_lng": 77.5713,
            "dst_lat": 12.9174,
            "dst_lng": 77.6238,
            "gps_start_lat": 12.9768,
            "gps_start_lng": 77.5714,
            "gps_end_lat": 12.9175,
            "gps_end_lng": 77.6237,
            "gps_traveled_km": 11.4,
        })
        assert ok2.status_code == 200

        dash1 = client.get("/api/user/dashboard", headers=headers).json()
        assert dash1["total_completed"] == 2
        assert dash1["total_spent"] == 55
        assert dash1["spent_by_mode"]["metro"] == 30
        assert dash1["spent_by_mode"]["bmtc"] == 25
        assert dash1["completed_by_mode"]["metro"] == 1
        assert dash1["completed_by_mode"]["bmtc"] == 1

        cal1 = client.get("/api/user/calendar", headers=headers).json()
        assert len(cal1["journeys"]) == 2
        assert all(j["is_completed"] and j["gps_verified"] for j in cal1["journeys"])
    finally:
        db = SessionLocal()
        try:
            u = db.query(User).filter(User.username == username).first()
            if u:
                db.delete(u)
                db.commit()
        finally:
            db.close()


def test_cloud_document_vault_quota_and_persistence():
    username = f"vault_test_{uuid4().hex[:8]}"
    signup = client.post("/api/auth/signup", json={
        "username": username,
        "password": "TestPassword123!",
    })
    assert signup.status_code == 200
    token = signup.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    try:
        # 1. Reserved quota starts at full 10 MB with 0 used
        q0 = client.get("/api/user/documents/quota", headers=headers)
        assert q0.status_code == 200
        assert q0.json()["reserved_bytes"] == USER_DOC_RESERVED_QUOTA_BYTES
        assert q0.json()["used_bytes"] == 0

        # 2. Upload Driving License document
        payload = b"%PDF-1.4\nSample Karnataka Driving License Content\n"
        up = client.post(
            "/api/user/documents",
            headers=headers,
            data={
                "doc_type": "Driving License",
                "doc_number": "KA05-2026-001122",
                "expiry_date": "2035-12-31",
            },
            files={"file": ("dl_card.pdf", payload, "application/pdf")},
        )
        assert up.status_code == 200
        doc_id = up.json()["document_id"]
        assert up.json()["quota"]["used_bytes"] == len(payload)

        # 3. Verify document serves from Cloud DB even if local disk cache is deleted
        docs = client.get("/api/user/documents", headers=headers).json()
        assert len(docs) == 1
        assert docs[0]["storage_provider"] in ("cloud_db", "s3")
        disk_name = docs[0]["file_path"].split("/")[-1]
        disk_full = os.path.join("backend", "uploads", disk_name)
        if os.path.exists(disk_full):
            os.remove(disk_full)

        dl = client.get(f"/api/user/documents/{doc_id}/file", headers=headers)
        assert dl.status_code == 200
        assert dl.content == payload

        # 4. Exceeding reserved quota returns HTTP 413
        oversized = b"X" * (USER_DOC_RESERVED_QUOTA_BYTES + 1024)
        over = client.post(
            "/api/user/documents",
            headers=headers,
            data={
                "doc_type": "Insurance Policy",
                "doc_number": "INS-99999",
                "expiry_date": "2028-01-01",
            },
            files={"file": ("huge.pdf", oversized, "application/pdf")},
        )
        assert over.status_code == 413

        # 5. Delete document and confirm reserved quota is restored
        d = client.delete(f"/api/user/documents/{doc_id}", headers=headers)
        assert d.status_code == 200
        q1 = client.get("/api/user/documents/quota", headers=headers).json()
        assert q1["used_bytes"] == 0
    finally:
        db = SessionLocal()
        try:
            u = db.query(User).filter(User.username == username).first()
            if u:
                db.delete(u)
                db.commit()
        finally:
            db.close()
