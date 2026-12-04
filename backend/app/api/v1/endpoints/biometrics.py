"""Biometric enrollment and verification endpoints."""

import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.models.biometric import BiometricTemplate
from app.models.patient import Patient, PatientConsent
from app.models.user import User
from app.biometric.encryption import encrypt_embedding, decrypt_embedding
from app.biometric.provider_factory import get_face_provider
from app.security.dependencies import get_current_user, require_admin, require_clinical_staff
from app.audit.logger import audit

router = APIRouter()


@router.post("/enroll")
async def enroll_biometric(
    patient_id: str = Form(...),
    consent_confirmed: bool = Form(...),
    image: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_clinical_staff),
):
    """
    Enroll a patient's facial biometric.
    Requires explicit consent (consent_confirmed=true in form).
    """
    if not consent_confirmed:
        raise HTTPException(
            status_code=400,
            detail="Informed consent is required before biometric enrollment.",
        )

    # Verify patient exists
    result = await db.execute(select(Patient).where(Patient.id == patient_id))
    patient: Patient | None = result.scalar_one_or_none()
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found.")

    image_bytes = await image.read()
    if len(image_bytes) < 1000:
        raise HTTPException(status_code=400, detail="Image too small or unreadable.")

    provider = get_face_provider()
    try:
        embedding_result = await provider.generate_embedding(image_bytes)
    except ValueError as e:
        raise HTTPException(status_code=422, detail=f"Face processing failed: {e}")

    if not embedding_result.liveness_passed:
        await audit(
            db,
            action="biometric.enrollment_liveness_failed",
            outcome="failure",
            user_id=str(current_user.id),
            user_role=current_user.role.value,
            patient_id=patient_id,
        )
        await db.commit()
        raise HTTPException(
            status_code=422,
            detail="Liveness check failed during enrollment. Retry with a live face capture.",
        )

    encrypted = encrypt_embedding(embedding_result.embedding)

    # Revoke existing template if present
    existing = await db.execute(
        select(BiometricTemplate).where(
            BiometricTemplate.patient_id == patient_id,
            BiometricTemplate.is_active == True,
        )
    )
    old_template = existing.scalar_one_or_none()
    if old_template:
        old_template.is_active = False
        old_template.revoked_at = datetime.now(timezone.utc)
        db.add(old_template)

    template = BiometricTemplate(
        id=uuid.uuid4(),
        patient_id=uuid.UUID(patient_id),
        embedding_encrypted=encrypted,
        embedding_dim=len(embedding_result.embedding),
        model_name=embedding_result.model_name,
        is_active=True,
        enrollment_quality_score=embedding_result.quality_score,
        enrolled_by=current_user.id,
    )
    db.add(template)

    # Record consent
    consent = PatientConsent(
        id=uuid.uuid4(),
        patient_id=uuid.UUID(patient_id),
        consent_type="biometric_enrollment",
        consented=True,
        consented_by=patient.full_name,
        witnessed_by=current_user.full_name,
    )
    db.add(consent)

    # Mark patient as biometrically enrolled
    patient.biometric_enrolled = True
    db.add(patient)

    await audit(
        db,
        action="biometric.enrolled",
        outcome="success",
        user_id=str(current_user.id),
        user_role=current_user.role.value,
        patient_id=patient_id,
        details={
            "model": embedding_result.model_name,
            "quality_score": embedding_result.quality_score,
            "warnings": embedding_result.warnings,
        },
    )
    await db.commit()

    return {
        "message": "Biometric template enrolled successfully.",
        "patient_id": patient_id,
        "model": embedding_result.model_name,
        "quality_score": embedding_result.quality_score,
        "warnings": embedding_result.warnings,
    }


@router.post("/verify")
async def verify_biometric(
    patient_id: str = Form(...),
    image: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_clinical_staff),
):
    """
    Compare a live capture against a stored template.
    Returns similarity score and match status.
    Does NOT grant access on its own — requires second identifier and human confirmation.
    """
    from app.core.config import get_settings
    settings = get_settings()

    result = await db.execute(
        select(BiometricTemplate).where(
            BiometricTemplate.patient_id == patient_id,
            BiometricTemplate.is_active == True,
            BiometricTemplate.revoked_at == None,
        )
    )
    template: BiometricTemplate | None = result.scalar_one_or_none()
    if not template:
        raise HTTPException(status_code=404, detail="No active biometric template for this patient.")

    image_bytes = await image.read()
    provider = get_face_provider()

    try:
        probe = await provider.generate_embedding(image_bytes)
    except ValueError as e:
        raise HTTPException(status_code=422, detail=f"Face processing failed: {e}")

    if not probe.liveness_passed:
        await audit(
            db,
            action="biometric.liveness_failed",
            outcome="failure",
            user_id=str(current_user.id),
            patient_id=patient_id,
        )
        await db.commit()
        raise HTTPException(status_code=422, detail="Liveness check failed.")

    stored = decrypt_embedding(template.embedding_encrypted)
    match = await provider.compare_embeddings(
        probe.embedding, stored, threshold=settings.FACE_SIMILARITY_THRESHOLD
    )

    outcome = "success" if match.matched else "failure"
    await audit(
        db,
        action="biometric.verified",
        outcome=outcome,
        user_id=str(current_user.id),
        user_role=current_user.role.value,
        patient_id=patient_id,
        details={
            "similarity_score": match.similarity_score,
            "threshold": settings.FACE_SIMILARITY_THRESHOLD,
            "confidence": match.confidence_level,
        },
    )
    await db.commit()

    return {
        "matched": match.matched,
        "similarity_score": match.similarity_score,
        "confidence_level": match.confidence_level,
        "requires_review": match.requires_review,
        "warnings": match.warnings + probe.warnings,
        "note": "Facial recognition is assistive only. A second patient identifier and authorized staff confirmation are required.",
    }


@router.post("/search-by-face")
async def search_by_face(
    image: UploadFile = File(...),
    top_k: int = Form(3),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_clinical_staff),
):
    """
    Search for a patient by comparing a live face capture against ALL
    enrolled biometric templates.

    Returns the top matching patients sorted by similarity score.
    A second identifier must still be confirmed before any clinical action.
    """
    from app.core.config import get_settings
    settings = get_settings()

    image_bytes = await image.read()
    if len(image_bytes) < 1000:
        raise HTTPException(status_code=400, detail="Image too small or unreadable.")

    provider = get_face_provider()

    # Generate probe embedding
    try:
        probe = await provider.generate_embedding(image_bytes)
    except ValueError as e:
        raise HTTPException(status_code=422, detail=f"Face processing failed: {e}")

    if not probe.liveness_passed:
        raise HTTPException(status_code=422, detail="Liveness check failed.")

    # Load all active biometric templates
    templates_result = await db.execute(
        select(BiometricTemplate).where(
            BiometricTemplate.is_active == True,
            BiometricTemplate.revoked_at == None,
        )
    )
    templates = templates_result.scalars().all()

    if not templates:
        return {"matches": [], "total_enrolled": 0, "message": "No patients have biometric templates enrolled."}

    # Compare probe against each template
    matches = []
    for template in templates:
        try:
            stored = decrypt_embedding(template.embedding_encrypted)
            match = await provider.compare_embeddings(
                probe.embedding, stored, threshold=settings.FACE_SIMILARITY_THRESHOLD
            )
            if match.similarity_score > 0.3:  # Only include plausible matches
                matches.append({
                    "patient_id": str(template.patient_id),
                    "similarity_score": match.similarity_score,
                    "confidence_level": match.confidence_level,
                    "matched": match.matched,
                })
        except Exception:
            continue

    # Sort by similarity score descending, take top_k
    matches.sort(key=lambda x: x["similarity_score"], reverse=True)
    top_matches = matches[:top_k]

    # Enrich with patient details
    enriched = []
    for m in top_matches:
        pat_result = await db.execute(
            select(Patient).where(Patient.id == m["patient_id"])
        )
        patient = pat_result.scalar_one_or_none()
        if patient:
            enriched.append({
                **m,
                "patient_name": patient.full_name.replace("[DEMO] ", ""),
                "patient_pid": patient.patient_id,
                "medical_record_number": patient.medical_record_number,
                "date_of_birth": str(patient.date_of_birth),
                "blood_group": patient.blood_group,
                "is_active": patient.is_active,
            })

    await audit(
        db,
        action="biometric.face_search",
        outcome="success" if enriched else "no_match",
        user_id=str(current_user.id),
        user_role=current_user.role.value,
        details={
            "top_match_score": enriched[0]["similarity_score"] if enriched else 0,
            "total_templates": len(templates),
            "results_returned": len(enriched),
        },
    )
    await db.commit()

    return {
        "matches": enriched,
        "total_enrolled": len(templates),
        "probe_warnings": probe.warnings,
        "note": "Face search is assistive only. Always confirm with a second patient identifier.",
    }


@router.delete("/{patient_id}")
async def revoke_biometric(
    patient_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_clinical_staff),
):
    result = await db.execute(
        select(BiometricTemplate).where(
            BiometricTemplate.patient_id == patient_id,
            BiometricTemplate.is_active == True,
        )
    )
    template = result.scalar_one_or_none()
    if not template:
        raise HTTPException(status_code=404, detail="No active biometric template found.")

    template.is_active = False
    template.revoked_at = datetime.now(timezone.utc)
    db.add(template)

    # Update patient flag
    pat_result = await db.execute(select(Patient).where(Patient.id == patient_id))
    patient = pat_result.scalar_one_or_none()
    if patient:
        patient.biometric_enrolled = False
        db.add(patient)

    await audit(
        db,
        action="biometric.revoked",
        outcome="success",
        user_id=str(current_user.id),
        user_role=current_user.role.value,
        patient_id=patient_id,
    )
    await db.commit()
    return {"message": "Biometric template revoked."}
