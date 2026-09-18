export const MAX_FILE_BYTES = 2 * 1024 * 1024; // 2 MB
export const MAX_TEXT_CHARS = 200_000;

export function validateFile(file: File): string | null {
  if (!file.name.toLowerCase().endsWith(".txt")) {
    return "Solo aceptamos archivos .txt exportados desde WhatsApp.";
  }
  if (file.size === 0) {
    return "El archivo está vacío. Exporta el chat sin medios e inténtalo de nuevo.";
  }
  if (file.size > MAX_FILE_BYTES) {
    return "El archivo supera 2 MB. Divide la conversación o pega solo la parte relevante.";
  }
  return null;
}

export function validateText(text: string): string | null {
  const trimmed = text.trim();
  if (trimmed.length < 20) {
    return "La conversación parece estar vacía. Agrega más mensajes e inténtalo nuevamente.";
  }
  if (trimmed.length > MAX_TEXT_CHARS) {
    return `El texto supera ${Math.round(MAX_TEXT_CHARS / 1024)} KB. Pega una parte más corta.`;
  }
  return null;
}

export function readFileAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(new Error("No pudimos leer el archivo. Inténtalo de nuevo."));
    reader.readAsText(file, "utf-8");
  });
}
