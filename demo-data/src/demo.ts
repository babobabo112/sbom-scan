import axios from "axios";
import express from "express";
import mkdirp from "mkdirp";

const app = express();

app.get("/health", async (_request, response) => {
  await mkdirp("./runtime");
  const result = await axios.get("https://example.com/status");
  response.json({ upstream: result.status });
});

app.listen(3000);
