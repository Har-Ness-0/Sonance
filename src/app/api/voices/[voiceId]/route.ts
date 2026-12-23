import { auth } from "@clerk/nextjs/server";
import { prisma } from "@/lib/db";
import {
  getSignedAudioUrl,
  isLocalStorage,
  readLocalAudio,
} from "@/lib/r2";

function detectAudioContentType(buf: Buffer): string {
  if (buf.length >= 12 && buf.subarray(0, 4).toString("ascii") === "RIFF" && buf.subarray(8, 12).toString("ascii") === "WAVE") {
    return "audio/wav";
  }
  if (buf.length >= 4 && buf.subarray(0, 4).toString("ascii") === "OggS") {
    return "audio/ogg";
  }
  if (buf.length >= 4 && buf.subarray(0, 4).toString("ascii") === "fLaC") {
    return "audio/flac";
  }
  if (buf.length >= 4 && buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) {
    return "audio/webm";
  }
  if (buf.length >= 8 && buf.subarray(4, 8).toString("ascii") === "ftyp") {
    return "audio/mp4";
  }
  if (buf.length >= 3 && (buf.subarray(0, 3).toString("ascii") === "ID3" || (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0))) {
    return "audio/mpeg";
  }
  return "audio/wav";
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ voiceId: string }> },
) {
  const { userId, orgId } = await auth();

  if (!userId || !orgId) {
    return new Response("Unauthorized", { status: 401 });
  }

  const { voiceId } = await params;

  const voice = await prisma.voice.findUnique({
    where: { id: voiceId },
    select: {
      variant: true,
      orgId: true,
      r2ObjectKey: true,
    },
  });

  if (!voice) {
    return new Response("Not found", { status: 404 });
  }

  if (voice.variant === "CUSTOM" && voice.orgId !== orgId) {
    return new Response("Not found", { status: 404 });
  }

  if (!voice.r2ObjectKey) {
    return new Response("Voice audio is not available yet", { status: 409 });
  }

  const cacheControl =
    voice.variant === "SYSTEM"
      ? "public, max-age=86400"
      : "private, max-age=3600";

  if (isLocalStorage) {
    try {
      const audioBuffer = await readLocalAudio(voice.r2ObjectKey);
      return new Response(new Uint8Array(audioBuffer), {
        headers: {
          "Content-Type": detectAudioContentType(audioBuffer),
          "Cache-Control": cacheControl,
        },
      });
    } catch {
      return new Response("Failed to read voice audio", { status: 502 });
    }
  }

  const signedUrl = await getSignedAudioUrl(voice.r2ObjectKey);
  const audioResponse = await fetch(signedUrl);

  if (!audioResponse.ok) {
    return new Response("Failed to fetch voice audio", { status: 502 });
  }

  const contentType =
    audioResponse.headers.get("content-type") || "audio/wav";

  return new Response(audioResponse.body, {
    headers: {
      "Content-Type": contentType,
      "Cache-Control": cacheControl,
    },
  });
}