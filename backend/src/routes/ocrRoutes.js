/**
 * ocrRoutes.js
 * Routes for OCR receipt scanning
 */

import express from "express";
import multer from "multer";
import path from "path";
import { scanReceipt } from "../controllers/ocrController.js";
import protect from "../middleware/authMiddleware.js";

const router = express.Router();

// Multer config — store uploads in /uploads, accept images only
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, "uploads/");
  },
  filename: (req, file, cb) => {
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `receipt-${unique}${path.extname(file.originalname)}`);
  },
});

const fileFilter = (req, file, cb) => {
  const allowed = ["image/jpeg", "image/png", "image/webp", "image/bmp", "image/tiff"];
  if (allowed.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error("Only image files are allowed (jpeg, png, webp, bmp, tiff)"), false);
  }
};

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB max
});

// POST /api/ocr/scan
// Upload a receipt image and extract expense data from it
router.post("/scan", protect, upload.single("receipt"), scanReceipt);

export default router;