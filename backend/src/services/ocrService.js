/**
 * ocrService.js
 * OCR Service using Google Gemini 1.5 Flash Vision — free tier, no billing needed.
 *
 * Install: npm install @google/generative-ai
 * .env:    GEMINI_API_KEY=your_gemini_api_key
 */

import fs from "fs";
import { GoogleGenerativeAI } from "@google/generative-ai";

// Lazy initialization — ensures dotenv loads before key is read
let _client = null;
const getClient = () => {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error("GEMINI_API_KEY is not set in your .env file.");
  }
  if (!_client) {
    _client = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
  }
  return _client;
};

/**
 * Sends receipt image to Gemini and returns structured expense data.
 *
 * @param {string} imagePath - Absolute path to the image file
 * @returns {Promise<Object>} - { amount, date, merchant, category, rawText }
 */
export const extractTextFromImage = async (imagePath) => {
  if (!fs.existsSync(imagePath)) {
    throw new Error(`Image file not found: ${imagePath}`);
  }

  const genAI = getClient();
  const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

  const imageBuffer = fs.readFileSync(imagePath);
  const base64Image = imageBuffer.toString("base64");
  const mimeType = imagePath.match(/\.png$/i)
    ? "image/png"
    : imagePath.match(/\.webp$/i)
    ? "image/webp"
    : "image/jpeg";

  const prompt = `You are a receipt parser. Extract the following fields from this receipt image and return ONLY a valid JSON object with no markdown, no backticks, no explanation:
{
  "merchant": "short business name only (e.g. D*Mart, not D*Mart AVENUE SUPERMARTS LTD.)",
  "amount": total amount paid as a number (e.g. 502.50),
  "date": "date in YYYY-MM-DD format",
  "category": "one of: Food, Shopping, Transport, Entertainment, Health, Utilities, Education, Travel, Other",
  "rawText": "all visible text from the receipt"
}

Rules:
- merchant must be the short brand/store name only, not the full legal name
- amount must be a number, not a string
- date must be YYYY-MM-DD format
- For Indian receipts: use UPI Payment or Total amount as the final amount
- category must be chosen from this list based on what was purchased:
    * Food → restaurants, cafes, food delivery, grocery-only stores (bigbasket, blinkit, zepto)
    * Shopping → supermarkets selling mixed goods (DMart, Big Bazaar), clothing, electronics, amazon, flipkart
    * Transport → uber, ola, fuel, bus, train, flight, parking
    * Entertainment → netflix, movies, games, concerts, spotify
    * Health → pharmacy, hospital, clinic, gym, medicine
    * Utilities → electricity, internet, phone bill, gas, recharge
    * Education → courses, books, tuition, workshops
    * Travel → hotels, flights, holiday packages, airbnb
    * Other → anything that doesn't fit above
- If a field cannot be found, use null
- Return ONLY the JSON, nothing else`;

  const result = await model.generateContent([
    prompt,
    {
      inlineData: {
        mimeType,
        data: base64Image,
      },
    },
  ]);

  const content = result.response.text().trim();

  // Strip any accidental markdown backticks
  const cleaned = content.replace(/```json|```/g, "").trim();

  return JSON.parse(cleaned);
};

/**
 * Full pipeline: Gemini Vision extract → return structured data.
 *
 * @param {string} imagePath
 * @returns {Promise<Object>}
 */
export const processReceiptImage = async (imagePath) => {
  try {
    const parsed = await extractTextFromImage(imagePath);

    return {
      success: true,
      data: {
        amount:   parsed.amount   ?? null,
        date:     parsed.date     ?? null,
        merchant: parsed.merchant ?? null,
        category: parsed.category ?? "Other",
        rawText:  parsed.rawText  ?? "",
      },
    };
  } catch (error) {
    console.error("[OCR Service Error]", error.message);
    return { success: false, error: error.message, data: null };
  } finally {
    try {
      if (fs.existsSync(imagePath)) fs.unlinkSync(imagePath);
    } catch (_) {}
  }
};

/**
 * Validates uploaded file is an allowed image type.
 *
 * @param {string} mimetype
 * @returns {boolean}
 */
export const isValidImageType = (mimetype) => {
  const allowed = ["image/jpeg", "image/png", "image/webp", "image/bmp", "image/tiff"];
  return allowed.includes(mimetype);
};