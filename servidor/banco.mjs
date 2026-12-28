/* Redis da Upstash por REST (integração da Vercel). Sem as variáveis o banco fica desligado e o aplicativo segue local. */
export function banco(env = process.env) {
  const url = env.KV_REST_API_URL || env.UPSTASH_REDIS_REST_URL;
  const token = env.KV_REST_API_TOKEN || env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;
  return async (...comando) => {
    const r = await fetch(url, {
      method: "POST",
      headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
      body: JSON.stringify(comando),
      signal: AbortSignal.timeout(8000),
    });
    const j = await r.json();
    if (!r.ok || j.error) throw new Error("banco: " + (j.error || r.status));
    return j.result;
  };
}
