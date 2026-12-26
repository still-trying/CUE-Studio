import { getProfile, saveProfile } from "@/lib/db/queries";
import { json, readJson, withWorkspace } from "@/lib/route";
import { profileSchema } from "@/lib/schemas";

export function GET(req: Request) {
  return withWorkspace(req, async (ws) => json({ profile: await getProfile(ws) }));
}

export function PUT(req: Request) {
  return withWorkspace(req, async (ws) => {
    const profile = await readJson(req, profileSchema);
    return json({ profile: await saveProfile(ws, profile) });
  });
}
