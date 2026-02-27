/**
 * forecastController.js
 * Handles ML-based expense forecasting, anomaly detection, and category suggestion
 */

import Expense from "../models/Expense.js";
import {
  forecastExpenses,
  detectAnomalies,
  suggestCategory,
} from "../services/mlService.js";

/**
 * GET /api/forecast
 * Predicts next month's spending per category using weighted moving average.
 */
export const getForecast = async (req, res) => {
  try {
    const expenses = await Expense.find({ user: req.user._id }).lean();

    if (!expenses.length) {
      return res.status(200).json({
        message: "No expenses found. Add some expenses to generate a forecast.",
        forecast: null,
      });
    }

    const forecast = forecastExpenses(expenses);

    return res.status(200).json({
      message: forecast.message,
      forecast: {
        total:         forecast.total,
        byCategory:    forecast.byCategory,
        basedOnMonths: forecast.basedOnMonths,
      },
    });
  } catch (error) {
    console.error("[getForecast Error]", error.message);
    return res.status(500).json({ message: "Server error while generating forecast." });
  }
};

/**
 * GET /api/forecast/anomalies
 * Returns expenses that are statistically unusual (Z-score > 2) per category.
 */
export const getAnomalies = async (req, res) => {
  try {
    const expenses = await Expense.find({ user: req.user._id }).lean();

    if (expenses.length < 5) {
      return res.status(200).json({
        message: "Need at least 5 expenses to detect anomalies.",
        anomalies: [],
      });
    }

    const anomalies = detectAnomalies(expenses);

    return res.status(200).json({
      message: anomalies.length
        ? `${anomalies.length} anomalous expense(s) detected.`
        : "No anomalies detected. Your spending looks consistent.",
      count:     anomalies.length,
      anomalies,
    });
  } catch (error) {
    console.error("[getAnomalies Error]", error.message);
    return res.status(500).json({ message: "Server error while detecting anomalies." });
  }
};

/**
 * POST /api/forecast/suggest-category
 * Body: { description: "Starbucks coffee" }
 * Returns a suggested expense category based on keyword matching.
 */
export const getCategorySuggestion = async (req, res) => {
  try {
    const { description } = req.body;

    if (!description || typeof description !== "string") {
      return res.status(400).json({
        message: "Please provide a description string in the request body.",
      });
    }

    const category = suggestCategory(description.trim());

    return res.status(200).json({
      description: description.trim(),
      suggestedCategory: category,
    });
  } catch (error) {
    console.error("[getCategorySuggestion Error]", error.message);
    return res.status(500).json({ message: "Server error while suggesting category." });
  }
};