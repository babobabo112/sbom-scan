import { Router } from "express";
import { parseManifest } from "../services/parser.js";
import { scanDependencies } from "../services/osv.js";

export const scanRouter = Router();

scanRouter.post("/", async (req, res, next) => {
  try {
    const { content, fileName, lockContent, sourceCode } = req.body as { content?: unknown; fileName?: unknown; lockContent?: unknown; sourceCode?: unknown };
    if (typeof content !== "string" || typeof fileName !== "string") {
      return res.status(400).json({ message: "content와 fileName 문자열이 필요합니다." });
    }
    if (lockContent !== undefined && typeof lockContent !== "string") return res.status(400).json({ message: "lockContent는 문자열이어야 합니다." });
    if (sourceCode !== undefined && typeof sourceCode !== "string") return res.status(400).json({ message: "sourceCode는 문자열이어야 합니다." });
    const dependencies = parseManifest(content, fileName, lockContent, sourceCode);
    const packages = await scanDependencies(dependencies);
    return res.json({ packages });
  } catch (error) { return next(error); }
});
