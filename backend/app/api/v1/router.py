"""Main API v1 router — registers all endpoint sub-routers."""

from fastapi import APIRouter

from app.api.v1.endpoints import (
    auth,
    patients,
    biometrics,
    prescriptions,
    medications,
    verification,
    administration,
    alerts,
    audit,
    dashboard,
    users,
)

api_router = APIRouter()

api_router.include_router(auth.router,          prefix="/auth",           tags=["Authentication"])
api_router.include_router(patients.router,      prefix="/patients",       tags=["Patients"])
api_router.include_router(biometrics.router,    prefix="/biometrics",     tags=["Biometrics"])
api_router.include_router(prescriptions.router, prefix="/prescriptions",  tags=["Prescriptions"])
api_router.include_router(medications.router,   prefix="/medications",    tags=["Medications"])
api_router.include_router(verification.router,  prefix="/verification",   tags=["Verification"])
api_router.include_router(administration.router,prefix="/administrations",tags=["Administration"])
api_router.include_router(alerts.router,        prefix="/alerts",         tags=["Alerts"])
api_router.include_router(audit.router,         prefix="/audit-logs",     tags=["Audit"])
api_router.include_router(dashboard.router,     prefix="/dashboard",      tags=["Dashboard"])
api_router.include_router(users.router,         prefix="/users",          tags=["Users"])
