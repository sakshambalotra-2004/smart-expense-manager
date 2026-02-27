/**
 * ocrController.js
 * Scans a receipt image and auto-saves it as an expense in one step.
 */

import path from "path";
import { processReceiptImage, isValidImageType } from "../services/ocrService.js";
import Expense from "../models/Expense.js";

/**
 * Cleans merchant name — takes first part only, strips leading noise characters.
 */
const cleanMerchant = (merchant) => {
  if (!merchant) return null;
  return merchant.split(/\n|\s{2,}/)[0].replace(/^[^a-zA-Z0-9]+/, "").trim();
};

/**
 * POST /api/ocr/scan
 *
 * ?save=false → scan only, no DB save
 * default     → scan + auto-save
 */
export const scanReceipt = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: "No image file uploaded." });
    }

    if (!isValidImageType(req.file.mimetype)) {
      return res.status(400).json({
        message: "Invalid file type. Please upload a jpeg, png, webp, bmp, or tiff image.",
      });
    }

    const imagePath = path.resolve(req.file.path);
    const result = await processReceiptImage(imagePath);

    if (!result.success) {
      return res.status(500).json({
        message: "Failed to process receipt image.",
        error: result.error,
      });
    }

    const { amount, date, rawText } = result.data;
    const merchant  = cleanMerchant(result.data.merchant);

    // Use category from Gemini directly — no need for suggestCategory anymore
    const category  = result.data.category || "Other";

    const warnings = [];
    if (!amount)   warnings.push("Could not detect a total amount — saved as 0, please update.");
    if (!date)     warnings.push("Could not detect a date — saved as today.");
    if (!merchant) warnings.push("Could not detect a merchant name.");

    const shouldSave = req.query.save !== "false";
    let savedExpense = null;

    if (shouldSave) {
      savedExpense = await Expense.create({
        user:        req.user._id,
        title:       merchant || "Unknown Merchant",
        amount:      amount   || 0,
        date:        date     ? new Date(date) : new Date(),
        category,
        description: "Auto-saved from receipt scan",
      });
    }

    return res.status(shouldSave ? 201 : 200).json({
      message: shouldSave
        ? "Receipt scanned and expense saved successfully."
        : "Receipt scanned successfully.",
      data: { amount: amount ?? null, date: date ?? null, merchant: merchant ?? null, category, rawText },
      expense:  savedExpense ?? undefined,
      warnings: warnings.length > 0 ? warnings : undefined,
    });
  } catch (error) {
    console.error("[scanReceipt Error]", error.message);
    return res.status(500).json({ message: "Server error during OCR processing." });
  }
};