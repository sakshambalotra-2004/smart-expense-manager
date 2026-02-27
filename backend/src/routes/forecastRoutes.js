/**
 * forecastRoutes.js
 * Routes for ML-based expense forecasting
 */

import express from "express";
import {
  getForecast,
  getAnomalies,
  getCategorySuggestion,
} from "../controllers/forecastController.js";
import protect from "../middleware/authMiddleware.js";

const router = express.Router();

// GET /api/forecast
// Returns next month's predicted expenses by category
router.get("/", protect, getForecast);

// GET /api/forecast/anomalies
// Returns expenses flagged as unusually high via Z-score analysis
router.get("/anomalies", protect, getAnomalies);

// POST /api/forecast/suggest-category
// Body: { description: "Starbucks coffee" }
// Returns a suggested category based on the description
router.post("/suggest-category", protect, getCategorySuggestion);

export default router;