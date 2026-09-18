import { Router } from "express";
import { parseWhatsAppExport, toConversationString } from "../lib/parser";
import { scrubPii } from "../lib/scrubber";
import { filterRelevant } from "../lib/relevanceFilter";
import { validateAnalyzeInput } from "../middleware/security";
import { AIOrchestrator } from "../ai/orchestrator";
import type { AIProvider } from "../ai/types";

export interface AnalyzeMeta {
  provider: string;
  messagesParsed: number;
  participants: number;
  piiReplacements: number;
  wasFiltered: boolean;
  signalsFound: string[];
}

export function createAnalyzeRouter(orchestrator: AIOrchestrator, _providers: AIProvider[]): Router {
  const router = Router();

  router.post("/", async (req, res, next) => {
    try {
      const { text } = validateAnalyzeInput(req.body);

      // 1. Parser
      const parsed = parseWhatsAppExport(text);
      if (parsed.messages.length === 0) {
        res.status(400).json({
          error: "No pudimos reconocer mensajes en el texto. Pega una exportación de WhatsApp o más mensajes.",
        });
        return;
      }
      if (parsed.messages.length > 5000) {
        res.status(400).json({
          error: "La conversación supera 5,000 mensajes. Divide el archivo en partes e inténtalo de nuevo.",
        });
        return;
      }

      // 2. Normalización + filtro de relevancia (preselección, no decisión final)
      const fullConversation = toConversationString(parsed.messages);
      const filtered = filterRelevant(parsed.messages, toConversationString);

      // 3. PII scrubber (antes de cualquier llamada IA)
      const scrubbed = scrubPii(filtered.relevantText || fullConversation, parsed.participants);

      // 4. Orquestador IA (Groq → OpenRouter → heurístico local si está permitido)
      const result = await orchestrator.analyze(scrubbed.scrubbedText);

      const meta: AnalyzeMeta = {
        provider: result.provider,
        messagesParsed: parsed.messages.length,
        participants: parsed.participants.length,
        piiReplacements: scrubbed.replacements,
        wasFiltered: filtered.wasFiltered,
        signalsFound: filtered.signalsFound.slice(0, 12),
      };

      // No se guardan conversaciones: todo queda en memoria por request.
      res.json({ result, meta });
    } catch (e) {
      next(e);
    }
  });

  return router;
}
