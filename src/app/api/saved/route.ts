import { createSaved, listSaved } from "@/lib/db/queries";
import { json, readJson, readQuery, withWorkspace } from "@/lib/route";
import { savedCreateSchema, savedListQuerySchema } from "@/lib/schemas";

export function GET(req: Request) {
  return withWorkspace(req, async (ws) => {
    const { type, limit } = readQuery(req, savedListQuerySchema);
    return json({ items: await listSaved(ws, type, limit) });
  });
}

export function POST(req: Request) {
  return withWorkspace(req, async (ws) => {
    const input = await readJson(req, savedCreateSchema);
    return json({ item: await createSaved(ws, input) }, 201);
  });
}
