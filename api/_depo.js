// Upstash Redis'e REST ile bağlanır; adres ve anahtar Vercel'in ortam değişkenlerinden gelir.
const URL_ = process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL;
export const ANAHTAR = process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN;

/** komutlar: [['GET', 'a'], ...] → sonuçlar */
export async function redis(...komutlar) {
  if (!URL_ || !ANAHTAR) throw new Error('Veritabanı bağlı değil');
  const y = await fetch(`${URL_}/pipeline`, {
    method: 'POST', headers: { Authorization: `Bearer ${ANAHTAR}` }, body: JSON.stringify(komutlar), signal: AbortSignal.timeout(4000),
  });
  if (!y.ok) throw new Error(`Veritabanı ${y.status}`);
  return (await y.json()).map(s => { if (s.error) throw new Error(s.error); return s.result; });
}
