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
    await create_all_tables()
    await _seed_if_empty()
    yield


async def _seed_if_empty():
    from app.core.database import AsyncSessionLocal
    from sqlalchemy import select, func
    from app.models.user import User
    async with AsyncSessionLocal() as db:
        try:
            result = await db.execute(select(func.count()).select_from(User))
            if result.scalar() == 0:
                from seed_data import seed
                await seed(db)
                print("[BioRx] Demo data seeded.")
        except Exception as e:
            print(f"[BioRx] Seed skipped: {e}")


app = FastAPI(
    title="BioRx-Verify API",
    description="AI-powered biometric prescription & patient verification.",
    version="1.0.0",
    lifespan=lifespan,
    docs_url="/api/docs",
    redoc_url="/api/redoc",
)

app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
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


# Always show full traceback so we can debug on Render
@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    import traceback
    detail = traceback.format_exc()
    print(f"[BioRx ERROR] {detail}")  # logs to Render console
    return JSONResponse(
        status_code=500,
        content={"detail": detail[:2000]}  # return first 2000 chars of traceback
    )
