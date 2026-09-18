// Tests del PII Scrubber: endurecimiento RFC/CURP/IPv4/email-sin-TLD.
// Todos los datos son ficticios.

import { describe, expect, it } from "vitest";
import { scrubPii } from "./scrubber";

const PARTICIPANTS = ["María González", "Mi Negocio"];

function countOf(text: string, token: string): number {
  return (text.match(new RegExp(token.replace(/[[\]]/g, "\\$&"), "g")) ?? []).length;
}

describe("debe detectar", () => {
  it("RFC válido → [TAX_ID]", () => {
    const r = scrubPii("Mi RFC es GODE800101XXX para la factura", PARTICIPANTS);
    expect(r.scrubbedText).toContain("[TAX_ID]");
    expect(r.scrubbedText).not.toContain("GODE800101XXX");
  });

  it("CURP válida → [TAX_ID]", () => {
    const r = scrubPii("Mi CURP es GODE800101HDFNRN09", PARTICIPANTS);
    expect(r.scrubbedText).toContain("[TAX_ID]");
    expect(r.scrubbedText).not.toContain("GODE800101HDFNRN09");
  });

  it("IPv4 válida → [IP]", () => {
    const r = scrubPii("Mi IP es 192.168.0.1 por si acaso", PARTICIPANTS);
    expect(r.scrubbedText).toContain("[IP]");
    expect(r.scrubbedText).not.toContain("192.168.0.1");
  });

  it("email normal → [EMAIL]", () => {
    const r = scrubPii("Escríbeme a ana@test.com", PARTICIPANTS);
    expect(r.scrubbedText).toContain("[EMAIL]");
    expect(r.scrubbedText).not.toContain("ana@test.com");
  });

  it("email sin TLD → [EMAIL]", () => {
    const r = scrubPii("Escríbeme a ana@test cuando puedas", PARTICIPANTS);
    expect(r.scrubbedText).toContain("[EMAIL]");
    expect(r.scrubbedText).not.toContain("ana@test");
  });

  it("múltiples apariciones se cuentan todas", () => {
    const r = scrubPii("a ana@test y a ana@test y a ana@test", []);
    expect(countOf(r.scrubbedText, "[EMAIL]")).toBe(3);
    expect(r.replacements).toBe(3);
  });

  it("PII mezclado con texto comercial conserva el contexto", () => {
    const r = scrubPii("Cuesta $4,500, escríbeme a ana@test.com al 5512345678", PARTICIPANTS);
    expect(r.scrubbedText).toContain("$4,500");
    expect(r.scrubbedText).toContain("[EMAIL]");
    expect(r.scrubbedText).toContain("[PHONE]");
    expect(r.scrubbedText).not.toContain("ana@test.com");
    expect(r.scrubbedText).not.toContain("5512345678");
  });
});

describe("no debe detectar", () => {
  it("precios intactos", () => {
    for (const price of ["$4,500", "$12,300.50", "$99"]) {
      const r = scrubPii(`Cuesta ${price} e incluye instalación`, []);
      expect(r.scrubbedText).toContain(price);
      expect(r.replacements).toBe(0);
    }
  });

  it("fechas intactas", () => {
    const r = scrubPii("Nos vemos el 12/08/2026 por la mañana", []);
    expect(r.scrubbedText).toContain("12/08/2026");
    expect(r.replacements).toBe(0);
  });

  it("números de pedido intactos", () => {
    const r = scrubPii("Tu pedido 123456 está en camino", []);
    expect(r.scrubbedText).toContain("123456");
    expect(r.replacements).toBe(0);
  });

  it("SKU intacto", () => {
    const r = scrubPii("El modelo SKU ABC-123 está disponible", []);
    expect(r.scrubbedText).toContain("ABC-123");
    expect(r.scrubbedText).not.toContain("[TAX_ID]");
  });

  it("teléfonos se enmascaran como [PHONE], nunca como [IP]", () => {
    const r = scrubPii("Llámame al 5512345678 o al (55) 1234-5678", []);
    expect(r.scrubbedText).toContain("[PHONE]");
    expect(r.scrubbedText).not.toContain("[IP]");
    expect(r.scrubbedText).not.toContain("5512345678");
  });

  it("versiones intactas", () => {
    const r = scrubPii("Actualiza a la versión 2.0 o a la v3.1", []);
    expect(r.scrubbedText).toContain("2.0");
    expect(r.scrubbedText).toContain("v3.1");
    expect(r.replacements).toBe(0);
  });

  it("texto comercial normal intacto", () => {
    const text = "¿Tienen disponible esta semana? Quiero comprar";
    const r = scrubPii(text, []);
    expect(r.scrubbedText).toBe(text);
    expect(r.replacements).toBe(0);
  });
});

describe("orden del pipeline", () => {
  it("192.168.100.12 → [IP] y NUNCA [PHONE]", () => {
    const r = scrubPii("El servidor es 192.168.100.12", []);
    expect(r.scrubbedText).toContain("[IP]");
    expect(r.scrubbedText).not.toContain("[PHONE]");
    expect(r.scrubbedText).not.toContain("192.168.100.12");
  });
});

describe("comportamiento existente preservado", () => {
  it("nombres de participantes → Cliente N", () => {
    const r = scrubPii("Hola María González, ¿cómo estás?", PARTICIPANTS);
    expect(r.scrubbedText).toContain("Cliente 1");
    expect(r.scrubbedText).not.toContain("María González");
  });

  it("direcciones, URLs y tarjetas siguen funcionando", () => {
    const r = scrubPii("Vivo en Calle Falsa 123, mira https://mifix.com/recibo?id=999, tarjeta 4111 1111 1111 1111", []);
    expect(r.scrubbedText).toContain("[ADDRESS]");
    expect(r.scrubbedText).toContain("[LINK]");
    expect(r.scrubbedText).toContain("[CARD]");
    expect(r.scrubbedText).not.toContain("Calle Falsa 123");
    expect(r.scrubbedText).not.toContain("4111 1111 1111 1111");
  });

  it("CLABE de 18 dígitos → exactamente [ACCOUNT] (regresión)", () => {
    const r = scrubPii("012345678901234567", []);
    expect(r.scrubbedText).toBe("[ACCOUNT]");
    expect(r.scrubbedText).not.toContain("[PHONE]");
    expect(r.scrubbedText).not.toContain("567");
  });

  it("cuenta/identificador de 16+ dígitos → [ACCOUNT]", () => {
    const r = scrubPii("Referencia 01234567890123456", []);
    expect(r.scrubbedText).toContain("[ACCOUNT]");
    expect(r.scrubbedText).not.toContain("01234567890123456");
    expect(r.scrubbedText).not.toContain("[PHONE]");
  });

  it("guía de 22 dígitos → [ACCOUNT]", () => {
    const r = scrubPii("Guía 1234567890123456789012", []);
    expect(r.scrubbedText).toContain("[ACCOUNT]");
    expect(r.scrubbedText).not.toContain("1234567890123456789012");
    expect(r.scrubbedText).not.toContain("[PHONE]");
  });
});

describe("direcciones: falsos positivos corregidos", () => {
  it.each([
    "Avísame cuando puedas",
    "Me interesa el producto",
    "Falta confirmar el pago",
    "Te mando el texto mañana",
    "Es de color rojo",
    "Voy a pintar la oficina",
    "Oferta extra esta semana",
    "El pago es alto",
    "Quieres un elote",
    "Vamos a avisar al cliente",
    "El intento anterior fallo",
    "Ponlo en la cola",
    "Lee el contexto",
    "el numero de pedido es 12345",
  ])("intacto: %s", (text) => {
    const r = scrubPii(text, []);
    expect(r.scrubbedText).toBe(text);
    expect(r.replacements).toBe(0);
  });

  it("número + teléfono se protege vía [PHONE], no [ADDRESS]", () => {
    const r = scrubPii("Mi numero es 5512345678", []);
    expect(r.scrubbedText).toContain("[PHONE]");
    expect(r.scrubbedText).not.toContain("[ADDRESS]");
    expect(r.scrubbedText).not.toContain("5512345678");
  });
});

describe("direcciones reales protegidas", () => {
  it.each([
    "Calle Falsa 123",
    "Av. Juárez 456",
    "Lote 4",
    "Manzana 8",
    "Depto. 302",
    "Calle 5 de Mayo #123",
    "Colonia Centro",
    "Vivo en Colonia Centro",
    "Blvd. Díaz Ordaz 7890",
    "C.P. 44100",
    "Lote 4, Manzana 8",
    "Depto. 302, Edificio C",
  ])("protegida: %s", (text) => {
    const r = scrubPii(text, []);
    expect(r.scrubbedText).toContain("[ADDRESS]");
  });

  it("Col. Roma, C.P. 44100 se protege completo", () => {
    const r = scrubPii("Col. Roma, C.P. 44100", []);
    expect(r.scrubbedText).toBe("[ADDRESS], [ADDRESS]");
  });
});

describe("direcciones: casos ambiguos documentados", () => {
  it("Col. Roma sin número queda intacta (FN aceptado)", () => {
    const r = scrubPii("Col. Roma", []);
    expect(r.scrubbedText).toBe("Col. Roma");
  });

  it("Av. Insurgentes sin número queda intacta (FN aceptado)", () => {
    const r = scrubPii("Av. Insurgentes", []);
    expect(r.scrubbedText).toBe("Av. Insurgentes");
  });

  it("piso sin número queda intacto (ambiguo hasta para humanos)", () => {
    const r = scrubPii("Vivo en el piso tres", []);
    expect(r.scrubbedText).toBe("Vivo en el piso tres");
  });
});

describe("aliases de participantes", () => {
  const JUAN = ["Juan Pérez", "Mi Negocio"];

  it("A: pila y completo se anonimizan", () => {
    expect(scrubPii("Hola Juan.", JUAN).scrubbedText).toBe("Hola Cliente 1.");
    expect(scrubPii("Juan quiere comprar.", JUAN).scrubbedText).toBe("Cliente 1 quiere comprar.");
    expect(scrubPii("Juan Pérez confirmó.", JUAN).scrubbedText).toBe("Cliente 1 confirmó.");
  });

  it("B: colisión entre participantes no genera alias", () => {
    const collision = ["Juan Pérez", "Juan López"];
    expect(scrubPii("Hola Juan", collision).scrubbedText).toBe("Hola Juan");
    expect(scrubPii("Juan Pérez confirmó.", collision).scrubbedText).toBe("Cliente 1 confirmó.");
    expect(scrubPii("Juan López escribió.", collision).scrubbedText).toBe("Cliente 2 escribió.");
  });

  it("C: diminutivos permanecen intactos", () => {
    expect(scrubPii("Juanito quiere comprar", JUAN).scrubbedText).toBe("Juanito quiere comprar");
  });

  it("D: participante de un solo nombre funciona como antes", () => {
    expect(scrubPii("María quiere comprar", ["María"]).scrubbedText).toBe("Cliente 1 quiere comprar");
  });

  it("E: segundo token solo si es inequívoco", () => {
    expect(scrubPii("Alberto quiere comprar", ["Luis Alberto"]).scrubbedText).toBe(
      "Cliente 1 quiere comprar"
    );
    const dosAlbertos = ["Luis Alberto", "Alberto Ruiz"];
    expect(scrubPii("Alberto quiere comprar", dosAlbertos).scrubbedText).toBe("Alberto quiere comprar");
  });

  it("F: el reemplazo afecta únicamente el span", () => {
    expect(scrubPii("El cliente Juan quiere comprar.", JUAN).scrubbedText).toBe(
      "El cliente Cliente 1 quiere comprar."
    );
  });

  it("alias de 4 caracteres funciona", () => {
    expect(scrubPii("Hola Rosa.", ["Rosa María"]).scrubbedText).toBe("Hola Cliente 1.");
  });

  it("nombres de 3 caracteres no generan alias", () => {
    expect(scrubPii("Leo vino ayer", ["Leo Messi"]).scrubbedText).toBe("Leo vino ayer");
    expect(scrubPii("Leo Messi confirmó.", ["Leo Messi"]).scrubbedText).toBe("Cliente 1 confirmó.");
  });

  it("minúsculas intactas (case-sensitive como antes)", () => {
    expect(scrubPii("hola juan", JUAN).scrubbedText).toBe("hola juan");
  });

  it("nombre completo gana frente al alias", () => {
    const r = scrubPii("Juan Pérez confirmó.", JUAN);
    expect(r.scrubbedText).toBe("Cliente 1 confirmó.");
    expect(r.scrubbedText).not.toContain("Juan");
  });
});

describe("emails Unicode", () => {
  it.each([["ñoñ@test.com"], ["José@test.com"], ["müller@test.com"], ["用户@test.com"], ["δοκιμή@test.com"]])(
    "Unicode → [EMAIL]: %s",
    (mail) => {
      const r = scrubPii(`escribe a ${mail}`, []);
      expect(r.scrubbedText).toContain("[EMAIL]");
      expect(r.scrubbedText).not.toContain(mail);
    }
  );

  it.each([["john@test.com"], ["john@test"], ["john.doe+sales@example.com"], ["a.b-c_d+e@test.com"]])(
    "control ASCII intacto en comportamiento: %s",
    (mail) => {
      const r = scrubPii(`escribe a ${mail}`, []);
      expect(r.scrubbedText).toContain("[EMAIL]");
      expect(r.scrubbedText).not.toContain(mail);
    }
  );

  it("punycode sigue protegido", () => {
    const r = scrubPii("escribe a info@xn--mnchen-3ya.de", []);
    expect(r.scrubbedText).toContain("[EMAIL]");
  });

  it("dominio IDN crudo queda como residual documentado", () => {
    const r = scrubPii("escribe a juan@münchen.de", []);
    expect(r.scrubbedText).toBe("escribe a juan@münchen.de");
  });

  it.each([["a@b"], ["juan @test.com"], ["juan@ test.com"], ["juan.test.com"], ["sin arroba aquí"]])(
    "malformado rechazado como antes: %s",
    (text) => {
      const r = scrubPii(text, []);
      expect(r.scrubbedText).not.toContain("[EMAIL]");
    }
  );
});

describe("interacción nombre + email", () => {
  it("Juan Pérez <ñoñ@test.com> → Cliente 1 <[EMAIL]>", () => {
    const r = scrubPii("Juan Pérez <ñoñ@test.com>", ["Juan Pérez"]);
    expect(r.scrubbedText).toBe("Cliente 1 <[EMAIL]>");
  });
});
