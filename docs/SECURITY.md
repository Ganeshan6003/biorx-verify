# BioRx-Verify Security & Privacy Documentation

## Authentication Security

### JWT Tokens
- Access tokens expire in 30 minutes (configurable via `ACCESS_TOKEN_EXPIRE_MINUTES`)
- Refresh tokens expire in 7 days and rotate on every use (old token revoked)
- Token hashes are stored in the database; raw tokens are never persisted
- Algorithm: HS256 with a minimum 64-character secret key

### Password Security
- Passwords are hashed with **Argon2id** via passlib
- Raw passwords are never logged or stored
- Failed login attempts are tracked per user
- Account lockout after 5 consecutive failures (15-minute lockout)

### Role-Based Access Control
Five roles with hospital-level data isolation:
- `super_admin` — full system access
- `hospital_admin` — hospital-scoped administration
- `doctor` — prescription management, patient read
- `nurse` — verification workflow, administration recording
- `pharmacist` — inventory management, barcode registration

---

## Biometric Data Security

### Storage
- Raw facial images are **not** stored in the database
- Facial embeddings are encrypted using AES-256 (Fernet symmetric encryption)
- The encryption key is stored in environment variables, not in code
- Biometric templates are stored in a separate table (`biometric_templates`) with restricted access

### Consent
- Explicit informed consent is required before enrollment (`PatientConsent` table)
- Consent records are timestamped and auditable
- Patients may revoke biometric enrollment (`DELETE /api/v1/biometrics/{patient_id}`)

### Limitations (Current Demo Implementation)
- The mock provider simulates facial recognition — no real biometric analysis occurs
- Production deployment requires a validated face recognition model with proper liveness detection
- Liveness detection (PAD) is not fully implemented — integrate a dedicated module before clinical use
- Do not set a fixed similarity threshold without clinical validation testing

---

## Audit Logging

### Properties
- Append-only: the application DB user has INSERT-only permissions on `audit_logs`
- Timestamps stored in UTC
- No passwords, tokens, or biometric embeddings are logged
- Every verification attempt is logged regardless of outcome

### Logged Events
- Authentication (login, logout, failed attempts, lockouts)
- Patient registration and updates
- Biometric enrollment and verification
- Prescription creation and discontinuation
- Medication scans
- Three-way verification (all outcomes)
- Medication administration (confirmed and not administered)
- Safety alert acknowledgments
- User management actions

---

## Data Isolation

- All queries for hospital-scoped roles are filtered by `hospital_id`
- A nurse at Hospital A cannot access patients or records from Hospital B
- Super admins have cross-hospital access

---

## Transport Security

- All production traffic must use HTTPS (TLS 1.2+)
- HSTS header is set in production mode (`Strict-Transport-Security: max-age=63072000`)
- API does not accept credentials over plain HTTP in production

---

## Privacy Design Principles

1. **Data minimization** — only collect biometric data necessary for verification
2. **Purpose limitation** — biometric data used only for patient identity verification
3. **Storage limitation** — biometric templates can be revoked and deleted
4. **Transparency** — informed consent collected before enrollment
5. **Alternative identification** — non-biometric workflow available if patient declines or enrollment fails
6. **Access restriction** — biometric endpoints restricted by role; embeddings never exposed through public APIs

---

## Known Limitations (Demo)

| Item | Status | Required for Production |
|------|--------|------------------------|
| Liveness detection (PAD) | Mock only | Real PAD module required |
| Face recognition | Mock (random) | Validated DeepFace or equivalent |
| Similarity threshold | 0.80 default | Clinical validation required |
| Biometric encryption key | Per-process in dev | Managed key store in prod |
| HTTPS | Not configured | Required |
| Backup | Not configured | Required |
| Monitoring/alerting | Not configured | Required |
