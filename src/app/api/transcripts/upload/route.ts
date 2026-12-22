import { type HandleUploadBody, handleUpload } from "@vercel/blob/client";
import { headers } from "next/headers";
import { athleteOfAudioPath, idOfAudioPath } from "@/features/transcripts/segments";
import { auth } from "@/lib/auth";
import { getAthleteById } from "@/lib/queries/athletes";
import { getTranscriptById } from "@/lib/queries/transcripts";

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
        const id = idOfAudioPath(pathname);
        if (!athleteId || !id || !(await getAthleteById(athleteId))) {
          throw new Error("Not a gesprek recording");
        }
        // A registered recording is final: its audio is being transcribed or kept
        // for a retry, and must not be replaced.
        if (await getTranscriptById(id)) throw new Error("Recording already registered");
        return {
          allowedContentTypes: ["audio/webm", "audio/mp4"],
          maximumSizeInBytes: MAX_BYTES,
          addRandomSuffix: false,
          // Until then the recorder may send it again: an upload whose answer got lost
          // has stored the file, and the retry has to be able to write over it.
          allowOverwrite: true,
        };
      },
    });
    return Response.json(result);
  } catch (err) {
    return Response.json({ error: (err as Error).message }, { status: 400 });
  }
}
