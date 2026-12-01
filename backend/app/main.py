"""BioRx-Verify FastAPI Application"""

from contextlib import asynccontextmanager
from fastapi import FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.util import get_remote_address
from slowapi.errors import RateLimitExceeded

from app.core.config import get_settings
from app.core.database import create_all_tables
from app.api.v1.router import api_router

settings = get_settings()
limiter = Limiter(key_func=get_remote_address)


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Auto-create tables in SQLite dev mode
    if settings.DATABASE_URL.startswith("sqlite"):
        await create_all_tables()
        # Seed demo data if DB is empty
        await _seed_if_empty()
    yield


async def _seed_if_empty():
    """Auto-seed demo data when running with SQLite."""
    from app.core.database import AsyncSessionLocal
    from sqlalchemy import select, func
    from app.models.user import User
    async with AsyncSessionLocal() as db:
        result = await db.execute(select(func.count()).select_from(User))
        count = result.scalar()
        if count == 0:
            try:
                from seed_data import seed
                await seed(db)
                print("\n✅ Demo data auto-seeded.\n")
            except Exception as e:
                print(f"⚠ Auto-seed failed (non-fatal): {e}")


app = FastAPI(
    title="BioRx-Verify API",
    description="AI-powered biometric prescription & patient verification. ⚠️ DEMO MODE.",
    version="1.0.0",
    lifespan=lifespan,
    docs_url="/api/docs",
    redoc_url="/api/redoc",
)

app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def add_security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    return response


app.include_router(api_router, prefix=settings.API_PREFIX)


@app.get("/health", tags=["Health"])
async def health():
    return {"status": "ok", "demo_mode": settings.DEMO_MODE, "env": settings.APP_ENV}


@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    if settings.DEBUG:
        import traceback
        detail = traceback.format_exc()
    else:
        detail = "An unexpected error occurred."
    return JSONResponse(status_code=500, content={"detail": detail})
