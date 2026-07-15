import axios from "axios";
import NodeCache from "node-cache";

const translationCache = new NodeCache({ stdTTL: 86_400, checkperiod: 3_600 });

export async function translateToKorean(text: string): Promise<string> {
  const normalized = text.trim();
  if (!normalized) return "";

  const cached = translationCache.get<string>(normalized);
  if (cached) return cached;

  const { data } = await axios.get<unknown>("https://translate.googleapis.com/translate_a/single", {
    params: { client: "gtx", sl: "en", tl: "ko", dt: "t", q: normalized },
    timeout: 12_000
  });

  if (!Array.isArray(data) || !Array.isArray(data[0])) {
    throw new Error("번역 서비스 응답을 처리할 수 없습니다.");
  }

  const translated = data[0]
    .filter(Array.isArray)
    .map((part: unknown[]) => typeof part[0] === "string" ? part[0] : "")
    .join("");

  if (!translated) throw new Error("번역 결과가 비어 있습니다.");
  translationCache.set(normalized, translated);
  return translated;
}
