"""Deterministic ID and number generators for patients, prescriptions, etc."""

import random
import string
import time


def generate_patient_id() -> str:
    """Generate a unique patient ID like PAT-20261116-A3F2."""
    suffix = "".join(random.choices(string.ascii_uppercase + string.digits, k=4))
    from datetime import date
    today = date.today().strftime("%Y%m%d")
    return f"PAT-{today}-{suffix}"


def generate_prescription_number() -> str:
    """Generate a prescription number like RX-20261116-00042."""
    from datetime import date
    today = date.today().strftime("%Y%m%d")
    seq = random.randint(10000, 99999)
    return f"RX-{today}-{seq}"
