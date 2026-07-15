import cors from "cors";
import express from "express";
import { scanRouter } from "./routes/scan.js";
import { translateRouter } from "./routes/translate.js";

const app = express();
const allowedOrigins = process.env.CLIENT_ORIGIN?.split(",").map((origin) => origin.trim());
app.use(cors({
  // 개발 중에는 LAN 클라이언트를 허용하고, 배포 시 CLIENT_ORIGIN으로 제한합니다.
  origin: allowedOrigins?.length ? allowedOrigins : true
}));
app.use(express.json({ limit: "5mb" }));
app.get("/api/health", (_req, res) => res.json({ ok: true }));
app.use("/api/scan", scanRouter);
app.use("/api/translate", translateRouter);
app.use((error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  const message = error instanceof Error ? error.message : "서버 오류가 발생했습니다.";
  res.status(message.includes("지원") || message.includes("올바른") || message.includes("형식") ? 400 : 500).json({ message });
});

const port = Number(process.env.PORT ?? 4000);
const host = "0.0.0.0";
app.listen(port, host, () => console.log(`API listening on http://${host}:${port}`));
