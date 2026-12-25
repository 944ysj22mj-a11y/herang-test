/**
 * Ourbit adapter — HONEST STUB.
 * Official public REST trading API documentation and testnet endpoints for Ourbit
 * could not be verified. We NEVER guess endpoints or fake balances/connections.
 */
export function getOurbitMeta() {
  return {
    id: "ourbit",
    name: "Ourbit",
    nameFa: "اوربیت",
    configured: false,
    hasTestnetKeys: false,
    hasRealKeys: false,
    supportsTestnet: false,
    tradingEnabled: false,
    readOnly: true,
    docsStatus: "unverified_unavailable",
    noteFa: "مستندات رسمی عمومی REST API و محیط Testnet برای Ourbit یافت نشد / تأیید نشده است. هیچ اتصال جعلی ساخته نمی‌شود.",
  };
}

export async function getOurbitBalance() {
  return {
    ok: false,
    status: 501,
    code: "DOCS_UNAVAILABLE",
    exchange: "ourbit",
    error: "مستندات رسمی REST API صرافی Ourbit در دسترس نیست؛ اتصال غیرفعال است تا اطلاعات واقعی تأیید شود.",
  };
}
