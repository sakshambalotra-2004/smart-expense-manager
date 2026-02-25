"""
main.py — FastAPI Application Entry Point
Initializes the app, registers all routers, and configures middleware.
"""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.api.v1 import auth, expenses, ocr, forecast, categories, analytics
from app.db.base import Base
from app.db.session import engine

# Create all database tables on startup
Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="Smart Expense & Budget Manager",
    description="AI-powered expense tracking with OCR, auto-categorization, and forecasting",
    version="1.0.0"
)

# ─── CORS ───────────────────────────────────────────────────────────────────
# Allow React frontend (running on localhost:5173) to communicate with this API
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ─── ROUTERS ─────────────────────────────────────────────────────────────────
app.include_router(auth.router,       prefix="/api/v1/auth",       tags=["Auth"])
app.include_router(expenses.router,   prefix="/api/v1/expenses",   tags=["Expenses"])
app.include_router(ocr.router,        prefix="/api/v1/ocr",        tags=["OCR"])
app.include_router(forecast.router,   prefix="/api/v1/forecast",   tags=["Forecast"])
app.include_router(categories.router, prefix="/api/v1/categories", tags=["Categories"])
app.include_router(analytics.router,  prefix="/api/v1/analytics",  tags=["Analytics"])


@app.get("/")
def root():
    return {"message": "Smart Expense Manager API is running 🚀"}