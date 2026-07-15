import { Router } from "express";
import { translateToKorean } from "../services/translation.js";

export const translateRouter = Router();

translateRouter.post("/", async (req, res, next) => {
  try {
    const { summary, details } = req.body as { summary?: unknown; details?: unknown };
    if (typeof summary !== "string" || typeof details !== "string") {
      return res.status(400).json({ message: "summary와 details 문자열이 필요합니다." });
    }
    if (summary.length + details.length > 20_000) {
      return res.status(400).json({ message: "번역할 내용이 너무 깁니다." });
    }

    const [translatedSummary, translatedDetails] = await Promise.all([
      translateToKorean(summary),
      translateToKorean(details)
    ]);
    return res.json({ summary: translatedSummary, details: translatedDetails });
  } catch (error) { return next(error); }
});
