import { purgeCache } from "@netlify/cache";
import type { Config, Context } from "@netlify/functions";
import { load, remove } from "../../server/store.ts";

export default async (req: Request, context: Context) => {
  const id = context.params.id ?? "";
  if (req.method === "DELETE") {
    const outcome = await remove(id, req.headers.get("x-delete-token") ?? "");
    if (outcome !== "deleted") return Response.json({ error: outcome }, { status: outcome === "missing" ? 404 : 403 });
    await purgeCache({ tags: [`report-${id}`] });
    return new Response(null, { status: 204 });
  }
  const filed = await load(id);
  if (!filed) return Response.json({ error: "missing" }, { status: 404, headers: { "cache-control": "no-store" } });
  return Response.json(
    { name: filed.answers.name, report: filed.report, filedAt: filed.filedAt },
    {
      headers: {
        "cache-control": "public, max-age=0, must-revalidate",
        "netlify-cdn-cache-control": "public, durable, s-maxage=31536000",
        "netlify-cache-tag": `report-${id}`,
        "x-robots-tag": "noindex",
      },
    },
  );
};

export const config: Config = {
  path: "/api/reports/:id",
  method: ["GET", "DELETE"],
};
