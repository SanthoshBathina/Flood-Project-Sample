import { allocate } from "../../../lib/allocate";

export async function POST(req) {
  const { areas, resources } = await req.json();
  if (!Array.isArray(areas) || !resources) return Response.json({ error: "areas and resources are required" }, { status: 400 });
  return Response.json(allocate(areas, resources));
}
