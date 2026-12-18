import { type HandleUploadBody, handleUpload } from "@vercel/blob/client";
import { headers } from "next/headers";
import { athleteOfAudioPath } from "@/features/transcripts/segments";
import { auth } from "@/lib/auth";
import { getAthleteById } from "@/lib/queries/athletes";

// Token endpoint for the gesprek recorder's client upload. The browser asks here for
// a one-time token and then sends the audio straight to private Blob storage, so a
// long recording never hits the 4.5 MB request limit of a function.
export const runtime = "nodejs";

// About 9 hours at the recorder's 32 kbit/s; far above any gesprek.
const MAX_BYTES = 128 * 1024 * 1024;

export async function POST(req: Request): Promise<Response> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return new Response("Unauthorized", { status: 401 });

  const body = (await req.json()) as HandleUploadBody;
  try {
    const result = await handleUpload({
      body,
      request: req,
      onBeforeGenerateToken: async (pathname) => {
        // Only `gesprek-audio/<athleteId>/<uuid>.<ext>` of an existing athlete.
        const athleteId = athleteOfAudioPath(pathname);
        if (!athleteId || !(await getAthleteById(athleteId))) {
          throw new Error("Not a gesprek recording");
        }
        return {
          allowedContentTypes: ["audio/webm", "audio/mp4"],
          maximumSizeInBytes: MAX_BYTES,
          addRandomSuffix: false,
          allowOverwrite: false,
        };
      },
    });
    return Response.json(result);
  } catch (err) {
    return Response.json({ error: (err as Error).message }, { status: 400 });
  }
}
