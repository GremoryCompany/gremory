"use strict";
const PLANS = Object.freeze({
  apoiador: { name: "Apoiador", cents: 200, days: 7 },
  bronze: { name: "Bronze", cents: 400, days: 15 },
  prata: { name: "Prata", cents: 800, days: 30 },
  ouro: { name: "Ouro", cents: 1500, days: 60 },
  diamante: { name: "Diamante", cents: 2500, days: 90 },
});
function quote(plan, cents, config = {}) {
  if (plan !== "doacao") {
    const item = (config.plans || PLANS)[plan];
    if (
      !item ||
      !Number.isSafeInteger(item.cents) ||
      !Number.isSafeInteger(item.days) ||
      item.cents < 100 ||
      item.cents > 100000 ||
      item.days < 1 ||
      item.days > 365
    )
      throw Error("Plano inválido.");
    return { ...item, plan };
  }
  if (!Number.isSafeInteger(cents) || cents < 200 || cents > 100000)
    throw Error("Contribua entre R$ 2 e R$ 1.000.");
  const rule = config.donation || { centsPerDay: 0, maxDays: 90 };
  return {
    plan,
    name: "Doação",
    cents,
    days:
      rule.centsPerDay > 0
        ? Math.min(rule.maxDays ?? 90, Math.floor(cents / rule.centsPerDay))
        : 0,
  };
}
function entitlement(value, now = Date.now()) {
  let until = Number(value?.baseUntil) || 0;
  for (const grant of Object.values(value?.grants || {}).sort(
    (a, b) => a.at - b.at,
  )) {
    if (!grant.revoked)
      until = Math.max(until, grant.at) + grant.days * 86400000;
  }
  return {
    active: until > now,
    expiresAt: until,
    daysRemaining: Math.max(0, Math.ceil((until - now) / 86400000)),
  };
}
module.exports = { PLANS, quote, entitlement };
