# BioRx-Verify

**AI-Powered Biometric Prescription & Patient Medication Verification System**

> ⚠️ **DEMO MODE** — This application ships with a mock biometric provider for development. It is **not** ready for clinical use without formal safety validation, regulatory compliance assessment, and replacement of all demo components with production-grade services.

---

## Overview

BioRx-Verify is a full-stack medication safety platform for hospitals, clinics, and pharmacies. It enforces **three-way verification** before medication administration:

1. **Patient Identity** — Facial recognition (assistive) + mandatory second identifier
2. **Prescription** — Active, correct patient, correct medication, valid schedule
3. **Medication** — Barcode scan matched against inventory, not expired, not recalled

---

## Technology Stack

| Layer | Technology |
|-------|-----------|
| Frontend | Next.js 14, React 18, TypeScript, Tailwind CSS |
| Backend | Python 3.11, FastAPI, SQLAlchemy (async) |
| Database | PostgreSQL 16 + pgvector |
| Auth | JWT (access + refresh rotation), Argon2 password hashing |
| Biometrics | DeepFace (production) / Mock provider (demo) |
| Barcode | html5-qrcode, manual entry fallback |
| Container | Docker, Docker Compose |

---

## Quick Start

### Prerequisites

- Docker Desktop
- Git

### 1. Clone and configure

```bash
git clone <repo>
cd biorx-verify
cp .env.example .env
# Edit .env — set strong passwords and a real BIOMETRIC_ENCRYPTION_KEY
```

### 2. Start all services

```bash
docker-compose up --build
```

### 3. Seed demo data

```bash
docker-compose exec backend python seed_data.py
```

### 4. Access the application

| Service | URL |
|---------|-----|
| Frontend | http://localhost:3000 |
| Backend API | http://localhost:8000 |
| API Docs (dev) | http://localhost:8000/api/docs |

---

## Demo Credentials

> These passwords are for local development only. **Never deploy with these credentials.**

| Role | Email | Password |
|------|-------|----------|
| Hospital Admin | admin@demo.biorx | Demo@Admin123 |
| Doctor | doctor@demo.biorx | Demo@Doctor123 |
| Nurse | nurse@demo.biorx | Demo@Nurse123 |
| Pharmacist | pharma@demo.biorx | Demo@Pharma123 |

---

## Demo Workflow

**Happy path — successful verification:**

1. Login as **Admin** → Register a patient (or use PAT-DEMO-0001)
2. Enroll biometric: Dashboard → Biometric Management → Start Camera → Capture → Enroll
3. Login as **Doctor** → Prescriptions → New Prescription for the patient
4. Login as **Nurse** → Three-Way Verification
5. Enter patient ID → provide second identifier (MRN: `MRN-DEMO-0001`)
6. Scan barcode: `BARCODE-AMOX-500`
7. Run verification → see VERIFIED result
8. Confirm administration → record saved

**Negative scenarios:**

| Test | Barcode | Expected Result |
|------|---------|-----------------|
| Allergy alert | `BARCODE-PENI-500` | ALLERGY_ALERT (Patient 2) |
| Expired medicine | `BATCH-BARCODE-LISI-EXPIRED` | EXPIRED_MEDICATION |
| Wrong medication | `BARCODE-METF-500` for Amoxicillin Rx | PRESCRIPTION_MISMATCH |

---

## Project Structure

```
biorx-verify/
├── frontend/                   Next.js application
│   ├── app/                    App router pages
│   │   ├── (auth)/login/       Login page
│   │   ├── (dashboard)/        All protected dashboard pages
│   │   └── dashboard/          Redirect handler
│   ├── components/             Reusable UI components
│   │   ├── biometric/          Webcam capture
│   │   ├── scanner/            Barcode scanner
│   │   ├── verification/       Verification status panel
│   │   ├── layout/             Sidebar, TopBar, Shell
│   │   └── ui/                 Button, Input, Card, Badge, etc.
│   ├── contexts/               AuthContext
│   ├── services/               API client (axios)
│   ├── types/                  TypeScript interfaces
│   └── utils/                  cn(), formatDate(), etc.
│
├── backend/                    FastAPI application
│   ├── app/
│   │   ├── api/v1/             REST endpoints (auth, patients, biometrics, …)
│   │   ├── models/             SQLAlchemy models (23 tables)
│   │   ├── schemas/            Pydantic schemas
│   │   ├── security/           JWT, password hashing, auth dependencies
│   │   ├── biometric/          Provider interface + mock + DeepFace + encryption
│   │   ├── verification/       Three-way verification engine
│   │   └── audit/              Append-only audit logger
│   ├── migrations/             Alembic async migrations
│   ├── tests/                  Pytest unit + safety tests
│   └── seed_data.py            Demo data seeder
│
├── database/
│   └── init.sql                PostgreSQL extensions init
│
├── docker-compose.yml
├── .env.example
└── README.md
```

---

## Running Tests

```bash
# Backend unit tests
docker-compose exec backend pytest tests/ -v

# Or locally with venv
cd backend
pip install -r requirements.txt
pytest tests/ -v
```

---

## API Documentation

Interactive docs available at http://localhost:8000/api/docs when `DEBUG=true`.

Key endpoints:

| Method | Path | Description |
|--------|------|-------------|
| POST | /api/v1/auth/login | Authenticate user |
| GET | /api/v1/auth/me | Current user info |
| POST | /api/v1/patients | Register patient |
| POST | /api/v1/biometrics/enroll | Enroll facial biometric |
| POST | /api/v1/biometrics/verify | Verify facial match |
| POST | /api/v1/prescriptions | Create prescription |
| POST | /api/v1/medications/scan | Scan barcode |
| POST | /api/v1/verification/three-way | Full 3-way verification |
| POST | /api/v1/administrations/confirm | Confirm administration |
| GET | /api/v1/audit-logs | Audit trail |
| GET | /api/v1/dashboard/statistics | Dashboard stats |

---

## Security Architecture

- **Authentication**: JWT access tokens (30 min) + refresh token rotation (7 days)
- **Passwords**: Argon2 hashing via passlib
- **Biometric templates**: AES-256 (Fernet) encrypted at rest
- **Role isolation**: 5 roles with hospital-level data separation
- **Account lockout**: After 5 failed login attempts (15 min lockout)
- **Audit logs**: Append-only; application DB user has no UPDATE/DELETE on `audit_logs`
- **Headers**: X-Content-Type-Options, X-Frame-Options, X-XSS-Protection, HSTS (prod)
- **Rate limiting**: slowapi middleware

---

## Production Deployment Checklist

Before any production use:

- [ ] Replace all demo passwords
- [ ] Generate strong `JWT_SECRET_KEY` (≥64 random chars)
- [ ] Generate `BIOMETRIC_ENCRYPTION_KEY` (Fernet key)
- [ ] Set `DEMO_MODE=false`
- [ ] Set `DEBUG=false`
- [ ] Configure `APP_ENV=production`
- [ ] Enable TLS/HTTPS
- [ ] Conduct formal security assessment
- [ ] Conduct clinical safety validation
- [ ] Obtain regulatory approval for your jurisdiction (HIPAA / DPDPA / CE marking etc.)
- [ ] Validate face recognition threshold through clinical trials
- [ ] Integrate real liveness detection module
- [ ] Configure database backup strategy
- [ ] Set up monitoring and alerting

---

## ⚠️ Safety & Compliance Disclaimer

This system is an **assistive tool**, not a medical device or diagnostic system. It does not:
- Diagnose patients
- Replace clinical judgment
- Provide absolute certainty of patient identity from biometrics alone

Always require a **second patient identifier** and **authorized staff confirmation** before medication administration. No verification result should bypass clinical judgment.

Regulatory compliance (HIPAA, India DPDPA, EU MDR, etc.) requires formal assessment by qualified legal, clinical, and security professionals — this codebase alone does not constitute compliance.
