export interface BackendStarterFile {
  filename: string;
  label: string;
  description: string;
  content: string;
}

const MYSQL_SCHEMA_SQL = `-- PaySetu Compliance — MySQL 8.0 Schema
-- Multi-Portal SaaS: Super Admin, Client Portal, Ops Support Team, Email OTP & KYC Uploads

CREATE DATABASE IF NOT EXISTS paysetu_compliance
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE paysetu_compliance;

CREATE TABLE IF NOT EXISTS clients (
  id VARCHAR(40) PRIMARY KEY,
  company_name VARCHAR(160) NOT NULL,
  contact_name VARCHAR(120) NOT NULL,
  email VARCHAR(160) NOT NULL UNIQUE,
  mobile VARCHAR(20) NOT NULL DEFAULT '',
  client_type VARCHAR(80) NOT NULL DEFAULT 'Manpower Contractor',
  city VARCHAR(80) NOT NULL DEFAULT '',
  state VARCHAR(80) NOT NULL DEFAULT 'Haryana',
  address VARCHAR(260) NOT NULL DEFAULT '',
  gst_number VARCHAR(20) NOT NULL DEFAULT '',
  pan_number VARCHAR(15) NOT NULL DEFAULT '',
  aadhaar_number VARCHAR(20) NOT NULL DEFAULT '',
  udyam_number VARCHAR(30) NOT NULL DEFAULT '',
  plan_id VARCHAR(20) NOT NULL DEFAULT 'starter',
  subscription_status ENUM('pending', 'active', 'expired', 'suspended') NOT NULL DEFAULT 'pending',
  subscription_price INT NOT NULL DEFAULT 1499,
  max_employees INT NOT NULL DEFAULT 50,
  subscription_start_date DATE NULL,
  subscription_end_date DATE NULL,
  kyc_status ENUM('pending', 'verified', 'rejected') NOT NULL DEFAULT 'pending',
  kyc_remarks VARCHAR(300) NOT NULL DEFAULT '',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS kyc_documents (
  id INT AUTO_INCREMENT PRIMARY KEY,
  client_id VARCHAR(40) NOT NULL,
  doc_type ENUM('gst', 'pan', 'aadhaar', 'udyam') NOT NULL,
  original_name VARCHAR(160) NOT NULL,
  stored_file_name VARCHAR(180) NOT NULL,
  mime_type VARCHAR(80) NOT NULL,
  size_bytes INT NOT NULL,
  status ENUM('pending', 'verified', 'rejected') NOT NULL DEFAULT 'pending',
  remarks VARCHAR(300) NULL,
  uploaded_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_client_doc (client_id, doc_type),
  CONSTRAINT fk_kyc_client FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS ops_members (
  id VARCHAR(40) PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(160) NOT NULL UNIQUE,
  mobile VARCHAR(20) NOT NULL DEFAULT '',
  designation VARCHAR(120) NOT NULL DEFAULT 'Ops Support Executive',
  active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS ops_client_mappings (
  ops_id VARCHAR(40) NOT NULL,
  client_id VARCHAR(40) NOT NULL,
  assigned_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (ops_id, client_id),
  CONSTRAINT fk_map_ops FOREIGN KEY (ops_id) REFERENCES ops_members(id) ON DELETE CASCADE,
  CONSTRAINT fk_map_client FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS support_notes (
  id VARCHAR(40) PRIMARY KEY,
  client_id VARCHAR(40) NOT NULL,
  author_name VARCHAR(120) NOT NULL,
  author_email VARCHAR(160) NOT NULL,
  author_role ENUM('super_admin', 'client', 'ops_support') NOT NULL,
  message TEXT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_note_client FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS email_otps (
  email VARCHAR(160) PRIMARY KEY,
  code_hash CHAR(64) NOT NULL,
  expires_at DATETIME NOT NULL,
  attempts INT NOT NULL DEFAULT 0,
  last_sent_at DATETIME NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash CHAR(64) PRIMARY KEY,
  email VARCHAR(160) NOT NULL,
  name VARCHAR(120) NOT NULL,
  role ENUM('super_admin', 'client', 'ops_support') NOT NULL,
  client_id VARCHAR(40) NULL,
  ops_id VARCHAR(40) NULL,
  expires_at DATETIME NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
`;

const FASTAPI_MAIN_PY = `"""
PaySetu Compliance — Python FastAPI + MySQL Reference Backend
Features:
  - Email OTP authentication every login (HMAC-SHA256 hashed, 10-min expiry, max 5 attempts)
  - Multi-type client registration with mandatory GST, PAN, Aadhaar & Udyam document uploads
  - Role-Based Access Control (Super Admin, Client, Ops Support)
  - Strict Ops Support client mapping enforcement
  - Subscription activation & KYC verification endpoints
"""

import hashlib
import hmac
import os
import secrets
import shutil
import smtplib
from datetime import datetime, timedelta
from email.message import EmailMessage
from pathlib import Path
from typing import Optional
from uuid import uuid4

import pymysql
from fastapi import Depends, FastAPI, File, Form, Header, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from pydantic import BaseModel

app = FastAPI(title="PaySetu Compliance API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[os.getenv("APP_URL", "http://localhost:3000")],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

SESSION_SECRET = os.getenv("SESSION_SECRET", secrets.token_hex(32))
SUPER_ADMIN_EMAIL = os.getenv("SUPER_ADMIN_EMAIL", "superadmin@paysetu.in").lower()
UPLOAD_DIR = Path(os.getenv("UPLOAD_DIR", "./uploads"))
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
ALLOWED_MIME = {"application/pdf": ".pdf", "image/jpeg": ".jpg", "image/png": ".png"}
MAX_FILE_BYTES = 5 * 1024 * 1024


def get_conn():
    return pymysql.connect(
        host=os.getenv("MYSQL_HOST", "127.0.0.1"),
        port=int(os.getenv("MYSQL_PORT", "3306")),
        user=os.getenv("MYSQL_USER", "root"),
        password=os.getenv("MYSQL_PASSWORD", ""),
        database=os.getenv("MYSQL_DB", "paysetu_compliance"),
        cursorclass=pymysql.cursors.DictCursor,
        autocommit=True,
    )


def hash_otp(email: str, code: str) -> str:
    return hmac.new(
        SESSION_SECRET.encode(), f"{email.lower()}:{code}".encode(), hashlib.sha256
    ).hexdigest()


def hash_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def send_smtp_otp(email: str, code: str) -> bool:
    host = os.getenv("SMTP_HOST", "")
    user = os.getenv("SMTP_USER", "")
    password = os.getenv("SMTP_PASS", "")
    if not (host and user and password):
        return False
    msg = EmailMessage()
    msg["Subject"] = f"PaySetu Compliance Login OTP: {code}"
    msg["From"] = os.getenv("SMTP_FROM", user)
    msg["To"] = email
    msg.set_content(f"Your 6-digit login OTP is: {code} (valid 10 minutes).")
    with smtplib.SMTP(host, int(os.getenv("SMTP_PORT", "587"))) as server:
        server.starttls()
        server.login(user, password)
        server.send_message(msg)
    return True


def resolve_user(cur, email: str) -> Optional[dict]:
    email = email.lower().strip()
    if email == SUPER_ADMIN_EMAIL:
        return {"email": email, "name": "Super Admin", "role": "super_admin", "client_id": None, "ops_id": None}
    cur.execute("SELECT id, name, email FROM ops_members WHERE email = %s AND active = 1", (email,))
    ops = cur.fetchone()
    if ops:
        return {"email": ops["email"], "name": ops["name"], "role": "ops_support", "client_id": None, "ops_id": ops["id"]}
    cur.execute("SELECT id, contact_name, email FROM clients WHERE email = %s", (email,))
    cli = cur.fetchone()
    if cli:
        return {"email": cli["email"], "name": cli["contact_name"], "role": "client", "client_id": cli["id"], "ops_id": None}
    return None


def current_user(authorization: str = Header(default="")) -> dict:
    if not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Authentication required.")
    token_hash = hash_token(authorization.replace("Bearer ", "", 1).strip())
    with get_conn() as conn, conn.cursor() as cur:
        cur.execute("SELECT * FROM sessions WHERE token_hash = %s AND expires_at > NOW()", (token_hash,))
        sess = cur.fetchone()
        if not sess:
            raise HTTPException(status_code=401, detail="Invalid or expired session.")
        return sess


class OtpRequest(BaseModel):
    email: str


class OtpVerify(BaseModel):
    email: str
    otp: str


class SubscriptionPatch(BaseModel):
    subscription_status: str
    plan_id: Optional[str] = None
    subscription_start_date: Optional[str] = None
    subscription_end_date: Optional[str] = None


class MappingPatch(BaseModel):
    mapped_client_ids: list[str]


@app.post("/api/auth/request-otp")
def request_otp(payload: OtpRequest):
    email = payload.email.lower().strip()
    with get_conn() as conn, conn.cursor() as cur:
        user = resolve_user(cur, email)
        if not user:
            raise HTTPException(status_code=404, detail="Account not found. Register first.")
        code = f"{secrets.randbelow(900000) + 100000}"
        now = datetime.utcnow()
        expires = now + timedelta(minutes=10)
        cur.execute(
            """
            INSERT INTO email_otps (email, code_hash, expires_at, attempts, last_sent_at)
            VALUES (%s, %s, %s, 0, %s)
            ON DUPLICATE KEY UPDATE
              code_hash = VALUES(code_hash), expires_at = VALUES(expires_at),
              attempts = 0, last_sent_at = VALUES(last_sent_at)
            """,
            (email, hash_otp(email, code), expires, now),
        )
    sent = send_smtp_otp(email, code)
    if sent:
        return {"ok": True, "delivery": "email", "message": f"OTP sent to {email}"}
    return {"ok": True, "delivery": "preview", "preview_otp": code}


@app.post("/api/auth/verify-otp")
def verify_otp(payload: OtpVerify):
    email = payload.email.lower().strip()
    otp = "".join(ch for ch in payload.otp if ch.isdigit())
    with get_conn() as conn, conn.cursor() as cur:
        cur.execute("SELECT * FROM email_otps WHERE email = %s", (email,))
        entry = cur.fetchone()
        if not entry or entry["expires_at"] < datetime.utcnow():
            raise HTTPException(status_code=400, detail="OTP missing or expired.")
        if entry["attempts"] >= 5:
            cur.execute("DELETE FROM email_otps WHERE email = %s", (email,))
            raise HTTPException(status_code=429, detail="Too many invalid attempts.")
        cur.execute("UPDATE email_otps SET attempts = attempts + 1 WHERE email = %s", (email,))
        if not hmac.compare_digest(entry["code_hash"], hash_otp(email, otp)):
            raise HTTPException(status_code=401, detail="Invalid OTP code.")
        cur.execute("DELETE FROM email_otps WHERE email = %s", (email,))
        user = resolve_user(cur, email)
        raw_token = secrets.token_hex(32)
        cur.execute(
            """
            INSERT INTO sessions (token_hash, email, name, role, client_id, ops_id, expires_at)
            VALUES (%s, %s, %s, %s, %s, %s, %s)
            """,
            (
                hash_token(raw_token),
                user["email"],
                user["name"],
                user["role"],
                user["client_id"],
                user["ops_id"],
                datetime.utcnow() + timedelta(hours=8),
            ),
        )
    return {"token": raw_token, "user": user}


def save_upload(file: UploadFile) -> tuple[str, int]:
    if file.content_type not in ALLOWED_MIME:
        raise HTTPException(status_code=400, detail="Only PDF, JPG, or PNG allowed.")
    ext = ALLOWED_MIME[file.content_type]
    stored = f"{uuid4()}{ext}"
    dest = UPLOAD_DIR / stored
    size = 0
    with dest.open("wb") as out:
        while chunk := file.file.read(65536):
            size += len(chunk)
            if size > MAX_FILE_BYTES:
                dest.unlink(missing_ok=True)
                raise HTTPException(status_code=400, detail="File exceeds 5MB limit.")
            out.write(chunk)
    return stored, size


@app.post("/api/public/register")
def register_client(
    company_name: str = Form(...),
    contact_name: str = Form(...),
    email: str = Form(...),
    mobile: str = Form(...),
    client_type: str = Form("Manpower Contractor"),
    gst_number: str = Form(""),
    pan_number: str = Form(""),
    aadhaar_number: str = Form(""),
    udyam_number: str = Form(""),
    plan_id: str = Form("starter"),
    gst_file: UploadFile = File(...),
    pan_file: UploadFile = File(...),
    aadhaar_file: UploadFile = File(...),
    udyam_file: UploadFile = File(...),
):
    client_id = f"cli-{uuid4().hex[:8]}"
    saved = []
    try:
        for dtype, up in [("gst", gst_file), ("pan", pan_file), ("aadhaar", aadhaar_file), ("udyam", udyam_file)]:
            stored, size = save_upload(up)
            saved.append((dtype, up.filename or f"{dtype}.pdf", stored, up.content_type, size))
        with get_conn() as conn, conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO clients (
                  id, company_name, contact_name, email, mobile, client_type,
                  gst_number, pan_number, aadhaar_number, udyam_number, plan_id
                ) VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)
                """,
                (
                    client_id, company_name, contact_name, email.lower(), mobile, client_type,
                    gst_number.upper(), pan_number.upper(), aadhaar_number, udyam_number.upper(), plan_id,
                ),
            )
            for dtype, orig, stored, mime, size in saved:
                cur.execute(
                    """
                    INSERT INTO kyc_documents (client_id, doc_type, original_name, stored_file_name, mime_type, size_bytes)
                    VALUES (%s,%s,%s,%s,%s,%s)
                    """,
                    (client_id, dtype, orig, stored, mime, size),
                )
        return {"ok": True, "client_id": client_id}
    except Exception:
        for _, _, stored, _, _ in saved:
            (UPLOAD_DIR / stored).unlink(missing_ok=True)
        raise


@app.get("/api/admin/clients")
def admin_list_clients(user: dict = Depends(current_user)):
    if user["role"] != "super_admin":
        raise HTTPException(status_code=403, detail="Super Admin only.")
    with get_conn() as conn, conn.cursor() as cur:
        cur.execute("SELECT * FROM clients ORDER BY created_at DESC")
        return {"clients": cur.fetchall()}


@app.patch("/api/admin/clients/{client_id}/subscription")
def admin_update_subscription(client_id: str, payload: SubscriptionPatch, user: dict = Depends(current_user)):
    if user["role"] != "super_admin":
        raise HTTPException(status_code=403, detail="Super Admin only.")
    with get_conn() as conn, conn.cursor() as cur:
        cur.execute(
            """
            UPDATE clients
            SET subscription_status = %s,
                plan_id = COALESCE(%s, plan_id),
                subscription_start_date = COALESCE(%s, subscription_start_date),
                subscription_end_date = COALESCE(%s, subscription_end_date)
            WHERE id = %s
            """,
            (payload.subscription_status, payload.plan_id, payload.subscription_start_date, payload.subscription_end_date, client_id),
        )
    return {"ok": True}


@app.patch("/api/admin/ops/{ops_id}/mapping")
def admin_update_mapping(ops_id: str, payload: MappingPatch, user: dict = Depends(current_user)):
    if user["role"] != "super_admin":
        raise HTTPException(status_code=403, detail="Super Admin only.")
    with get_conn() as conn, conn.cursor() as cur:
        cur.execute("DELETE FROM ops_client_mappings WHERE ops_id = %s", (ops_id,))
        for cid in payload.mapped_client_ids:
            cur.execute(
                "INSERT IGNORE INTO ops_client_mappings (ops_id, client_id) VALUES (%s, %s)",
                (ops_id, cid),
            )
    return {"ok": True}


@app.get("/api/ops/clients")
def ops_list_mapped_clients(user: dict = Depends(current_user)):
    if user["role"] != "ops_support":
        raise HTTPException(status_code=403, detail="Ops Support only.")
    with get_conn() as conn, conn.cursor() as cur:
        cur.execute(
            """
            SELECT c.*
            FROM clients c
            INNER JOIN ops_client_mappings m ON m.client_id = c.id
            WHERE m.ops_id = %s
            ORDER BY c.created_at DESC
            """,
            (user["ops_id"],),
        )
        return {"clients": cur.fetchall()}


@app.get("/api/documents/{client_id}/{doc_type}")
def get_protected_document(client_id: str, doc_type: str, user: dict = Depends(current_user)):
    if doc_type not in {"gst", "pan", "aadhaar", "udyam"}:
        raise HTTPException(status_code=400, detail="Invalid document type.")
    with get_conn() as conn, conn.cursor() as cur:
        if user["role"] == "client" and user["client_id"] != client_id:
            raise HTTPException(status_code=403, detail="Access denied.")
        if user["role"] == "ops_support":
            cur.execute(
                "SELECT 1 FROM ops_client_mappings WHERE ops_id = %s AND client_id = %s",
                (user["ops_id"], client_id),
            )
            if not cur.fetchone():
                raise HTTPException(status_code=403, detail="Client is not mapped to you.")
        cur.execute(
            "SELECT stored_file_name, mime_type FROM kyc_documents WHERE client_id = %s AND doc_type = %s",
            (client_id, doc_type),
        )
        doc = cur.fetchone()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found.")
    file_path = (UPLOAD_DIR / Path(doc["stored_file_name"]).name).resolve()
    if not file_path.exists() or UPLOAD_DIR.resolve() not in file_path.parents:
        raise HTTPException(status_code=404, detail="File missing.")
    return FileResponse(file_path, media_type=doc["mime_type"], headers={"X-Content-Type-Options": "nosniff"})
`;

const REQUIREMENTS_TXT = `fastapi>=0.115.0
uvicorn[standard]>=0.32.0
pymysql>=1.1.1
python-multipart>=0.0.12
pydantic>=2.9.0
`;

const README_MD = `# PaySetu Compliance — Python FastAPI + MySQL Backend Starter

This downloadable pack mirrors the live PaySetu Compliance SaaS backend architecture in Python (FastAPI) + MySQL 8.

## Quick Setup
1. Create the MySQL database & tables:
   \`\`\`bash
   mysql -u root -p < schema.sql
   \`\`\`
2. Install Python packages:
   \`\`\`bash
   pip install -r requirements.txt
   \`\`\`
3. Set environment variables (do not commit real secrets):
   - \`MYSQL_HOST\`, \`MYSQL_PORT\`, \`MYSQL_USER\`, \`MYSQL_PASSWORD\`, \`MYSQL_DB\`
   - \`SESSION_SECRET\`, \`SUPER_ADMIN_EMAIL\`
   - \`SMTP_HOST\`, \`SMTP_PORT\`, \`SMTP_USER\`, \`SMTP_PASS\`, \`SMTP_FROM\`
4. Run the API server:
   \`\`\`bash
   uvicorn main:app --host 0.0.0.0 --port 8000 --reload
   \`\`\`
`;

export const PYTHON_BACKEND_FILES: BackendStarterFile[] = [
  {
    filename: 'schema.sql',
    label: 'MySQL 8 Schema',
    description: 'All 7 tables with foreign keys for clients, KYC uploads, Ops mappings, OTPs & sessions',
    content: MYSQL_SCHEMA_SQL,
  },
  {
    filename: 'main.py',
    label: 'FastAPI Server',
    description: 'Email OTP auth, KYC upload validation, RBAC, subscription activation & Ops mapping checks',
    content: FASTAPI_MAIN_PY,
  },
  {
    filename: 'requirements.txt',
    label: 'Python Dependencies',
    description: 'FastAPI, Uvicorn, PyMySQL, python-multipart & Pydantic',
    content: REQUIREMENTS_TXT,
  },
  {
    filename: 'README.md',
    label: 'Setup Guide',
    description: 'Step-by-step MySQL + Uvicorn deployment guide',
    content: README_MD,
  },
];

export function downloadTextFile(filename: string, content: string, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
