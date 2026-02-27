/**
 * analyticsRoutes.js
 * Routes for expense analytics and spending insights
 */

import express from "express";
import {
  getSpendingSummary,
  getCategoryBreakdown,
  getMonthlyTrends,
  getTopExpenses,
} from "../controllers/analyticsController.js";
import protect from "../middleware/authMiddleware.js";

const router = express.Router();

// GET /api/analytics/summary
// Returns this month vs last month totals and trend percentage
router.get("/summary", protect, getSpendingSummary);

// GET /api/analytics/categories
// Returns spending breakdown by category for the current month
// Optional query: ?month=2024-12 to specify a month
router.get("/categories", protect, getCategoryBreakdown);

// GET /api/analytics/trends
// Returns monthly totals over the past N months
// Optional query: ?months=6 (default: 6)
router.get("/trends", protect, getMonthlyTrends);

// GET /api/analytics/top-expenses
// Returns the highest individual expenses
// Optional query: ?limit=5 (default: 5)
router.get("/top-expenses", protect, getTopExpenses);

export default router;