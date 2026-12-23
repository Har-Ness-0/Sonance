import fs from "node:fs/promises";
import path from "node:path";
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";

import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

import { env } from "./env";

const hasR2Config = Boolean(
  env.R2_ACCOUNT_ID &&
    env.R2_ACCESS_KEY_ID &&
    env.R2_SECRET_ACCESS_KEY &&
    env.R2_BUCKET_NAME,
);

export const isLocalStorage = env.STORAGE_MODE === "local" || !hasR2Config;

const localStorageRoot = path.resolve(process.cwd(), env.LOCAL_STORAGE_DIR);

function resolveLocalPath(key: string): string {
  const normalizedKey = key.replace(/^\/+/, "");
  const resolved = path.resolve(localStorageRoot, normalizedKey);
  if (
    resolved !== localStorageRoot &&
    !resolved.startsWith(localStorageRoot + path.sep)
  ) {
    throw new Error(`Invalid storage key: ${key}`);
  }
  return resolved;
}

const r2 = hasR2Config
  ? new S3Client({
      region: "auto",
      endpoint: `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: env.R2_ACCESS_KEY_ID!,
        secretAccessKey: env.R2_SECRET_ACCESS_KEY!,
      },
    })
  : null;

type UploadAudioOptions = {
  buffer: Buffer;
  key: string;
  contentType?: string;
};

export async function uploadAudio({
  buffer,
  key,
  contentType = "audio/wav",
}: UploadAudioOptions): Promise<void> {
  if (isLocalStorage) {
    const filePath = resolveLocalPath(key);
    await fs.mkdir(path.dirname(filePath), { recursive: true });
    await fs.writeFile(filePath, buffer);
    return;
  }

  await r2!.send(
    new PutObjectCommand({
      Bucket: env.R2_BUCKET_NAME!,
      Key: key,
      Body: buffer,
      ContentType: contentType,
    }),
  );
}

export async function deleteAudio(key: string): Promise<void> {
  if (isLocalStorage) {
    const filePath = resolveLocalPath(key);
    await fs.unlink(filePath).catch((err: NodeJS.ErrnoException) => {
      if (err.code !== "ENOENT") throw err;
    });
    return;
  }

  await r2!.send(
    new DeleteObjectCommand({
      Bucket: env.R2_BUCKET_NAME!,
      Key: key,
    }),
  );
}

export async function getSignedAudioUrl(key: string): Promise<string> {
  if (!r2 || !env.R2_BUCKET_NAME) {
    throw new Error("R2 is not configured");
  }
  const command = new GetObjectCommand({
    Bucket: env.R2_BUCKET_NAME,
    Key: key,
  });
  return getSignedUrl(r2, command, { expiresIn: 3600 }); // 1 hour
}

export async function readLocalAudio(key: string): Promise<Buffer> {
  const filePath = resolveLocalPath(key);
  return fs.readFile(filePath);
}
