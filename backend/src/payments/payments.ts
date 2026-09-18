// Abstracción de pagos desacoplada. Precio beta: $99 MXN pago único.
// No se implementa suscripción ni se almacenan datos de tarjetas.
// El proveedor real (Stripe/MercadoPago/etc.) se conectará después.

export const BETA_PRICE_MXN = 99;
export const BETA_PLAN_ID = "beta-unico";

export interface CheckoutRequest {
  planId: string;
  email?: string;
}

export interface CheckoutResponse {
  status: "not_configured" | "ready";
  checkoutUrl: string | null;
  priceMXN: number;
  planId: string;
  message: string;
}

export interface PaymentProvider {
  readonly name: string;
  createCheckout(req: CheckoutRequest): Promise<CheckoutResponse>;
}

/** Implementación stub: deja la integración lista sin fingir un cobro real. */
export class StubPaymentProvider implements PaymentProvider {
  readonly name = "stub";
  async createCheckout(req: CheckoutRequest): Promise<CheckoutResponse> {
    if (req.planId !== BETA_PLAN_ID) {
      throw new Error("Plan no válido");
    }
    return {
      status: "not_configured",
      checkoutUrl: null,
      priceMXN: BETA_PRICE_MXN,
      planId: BETA_PLAN_ID,
      message:
        "El pago aún no está habilitado. El análisis gratuito funciona con normalidad; te avisaremos cuando el desbloqueo de $99 MXN esté disponible.",
    };
  }
}
