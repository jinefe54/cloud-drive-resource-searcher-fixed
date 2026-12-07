import { DEFAULT_CHANNELS, DRIVES } from "../_lib/core";

/** GET /api/health —— 前端用它判断后端是否已部署，并读取默认频道与支持的网盘 */
export const onRequest = async (context: { env: { TG_CHANNELS?: string; PANSOU_API?: string; ACCESS_TOKEN?: string } }) => {
  const { env } = context;
  const channels = env.TG_CHANNELS ? env.TG_CHANNELS.split(/[,\s，]+/).filter(Boolean) : DEFAULT_CHANNELS;
  return new Response(
    JSON.stringify({
      ok: true,
      service: "pan-search",
      needToken: Boolean(env.ACCESS_TOKEN),
      pansou: Boolean(env.PANSOU_API),
      channels,
      drives: DRIVES.map((d) => ({ id: d.id, name: d.name })),
    }),
    { headers: { "Content-Type": "application/json; charset=utf-8", "Access-Control-Allow-Origin": "*" } },
  );
};
