/**
 * analyticsController.js
 * Handles spending summaries, category breakdowns, trends, and top expenses
 */

import Expense from "../models/Expense.js";
import { generateSpendingSummary } from "../services/mlService.js";

/**
 * GET /api/analytics/summary
 * Returns this month vs last month totals, trend %, and top 3 categories.
 */
export const getSpendingSummary = async (req, res) => {
  try {
    const expenses = await Expense.find({ user: req.user._id }).lean();

    if (!expenses.length) {
      return res.status(200).json({
        message: "No expenses found.",
        summary: null,
      });
    }

    const summary = generateSpendingSummary(expenses);

    return res.status(200).json({ summary });
  } catch (error) {
    console.error("[getSpendingSummary Error]", error.message);
    return res.status(500).json({ message: "Server error while generating summary." });
  }
};

/**
 * GET /api/analytics/categories
 * Returns total spending grouped by category for a given month.
 * Query: ?month=2024-12  (defaults to current month)
 */
export const getCategoryBreakdown = async (req, res) => {
  try {
    const { month } = req.query;

    let startDate, endDate;

    if (month) {
      const [year, mon] = month.split("-").map(Number);
      if (!year || !mon || mon < 1 || mon > 12) {
        return res.status(400).json({
          message: "Invalid month format. Use YYYY-MM (e.g. 2024-12).",
        });
      }
      startDate = new Date(year, mon - 1, 1);
      endDate   = new Date(year, mon, 1);
    } else {
      const now = new Date();
      startDate = new Date(now.getFullYear(), now.getMonth(), 1);
      endDate   = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    }

    const expenses = await Expense.find({
      user: req.user._id,
      date: { $gte: startDate, $lt: endDate },
    }).lean();

    if (!expenses.length) {
      return res.status(200).json({
        month:      month || "current",
        total:      0,
        breakdown:  [],
        message:    "No expenses found for this period.",
      });
    }

    // Aggregate by category
    const categoryMap = {};
    expenses.forEach((e) => {
      const cat = e.category || "Uncategorized";
      if (!categoryMap[cat]) categoryMap[cat] = { total: 0, count: 0 };
      categoryMap[cat].total += e.amount;
      categoryMap[cat].count += 1;
    });

    const total = expenses.reduce((sum, e) => sum + e.amount, 0);

    const breakdown = Object.entries(categoryMap)
      .map(([category, { total: catTotal, count }]) => ({
        category,
        total:      parseFloat(catTotal.toFixed(2)),
        count,
        percentage: parseFloat(((catTotal / total) * 100).toFixed(1)),
      }))
      .sort((a, b) => b.total - a.total);

    return res.status(200).json({
      month:    month || "current",
      total:    parseFloat(total.toFixed(2)),
      breakdown,
    });
  } catch (error) {
    console.error("[getCategoryBreakdown Error]", error.message);
    return res.status(500).json({ message: "Server error while fetching category breakdown." });
  }
};

/**
 * GET /api/analytics/trends
 * Returns total spending per month for the last N months.
 * Query: ?months=6  (default: 6, max: 24)
 */
export const getMonthlyTrends = async (req, res) => {
  try {
    let monthsBack = parseInt(req.query.months) || 6;
    if (monthsBack > 24) monthsBack = 24;

    const now      = new Date();
    const startDate = new Date(now.getFullYear(), now.getMonth() - (monthsBack - 1), 1);

    const expenses = await Expense.find({
      user: req.user._id,
      date: { $gte: startDate },
    }).lean();

    // Build a map of all months in range initialised to 0
    const trendsMap = {};
    for (let i = 0; i < monthsBack; i++) {
      const d   = new Date(now.getFullYear(), now.getMonth() - (monthsBack - 1 - i), 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      trendsMap[key] = { month: key, total: 0, count: 0 };
    }

    // Populate with actual expense data
    expenses.forEach((e) => {
      const d   = new Date(e.date);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      if (trendsMap[key]) {
        trendsMap[key].total += e.amount;
        trendsMap[key].count += 1;
      }
    });

    const trends = Object.values(trendsMap).map((entry) => ({
      ...entry,
      total: parseFloat(entry.total.toFixed(2)),
    }));

    return res.status(200).json({
      months: monthsBack,
      trends,
    });
  } catch (error) {
    console.error("[getMonthlyTrends Error]", error.message);
    return res.status(500).json({ message: "Server error while fetching trends." });
  }
};

/**
 * GET /api/analytics/top-expenses
 * Returns the N highest individual expenses for the logged-in user.
 * Query: ?limit=5  (default: 5, max: 20)
 */
export const getTopExpenses = async (req, res) => {
  try {
    let limit = parseInt(req.query.limit) || 5;
    if (limit > 20) limit = 20;

    const topExpenses = await Expense.find({ user: req.user._id })
      .sort({ amount: -1 })
      .limit(limit)
      .lean();

    return res.status(200).json({
      limit,
      count:    topExpenses.length,
      expenses: topExpenses,
    });
  } catch (error) {
    console.error("[getTopExpenses Error]", error.message);
    return res.status(500).json({ message: "Server error while fetching top expenses." });
  }
};