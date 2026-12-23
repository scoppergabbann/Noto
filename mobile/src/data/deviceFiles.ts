import { File, Paths } from "expo-file-system";
import { getDocumentAsync } from "expo-document-picker";
import { printToFileAsync } from "expo-print";
import { isAvailableAsync, shareAsync } from "expo-sharing";
import { randomUUID } from "expo-crypto";
import { check } from "../../../shared/finance";
import type { Selection } from "./access";

export async function pick(kind: "backup" | "rows" | "attachment"): Promise<Selection | null> {
  const result = await getDocumentAsync({
    type: kind === "attachment" ? ["image/png", "image/jpeg"] : "*/*",
    multiple: false,
    copyToCacheDirectory: true,
  });
  if (result.canceled) return null;
  const asset = result.assets[0];
  const file = new File(asset.uri);
  // Never delete a source document outside the app picker cache.
  const cached = file.uri.startsWith(Paths.cache.uri.replace(/\/$/, "") + "/");
  try {
    check(
      cached &&
        file.size > 0 &&
        file.size <= (kind === "attachment" ? 512000 : kind === "rows" ? 2000000 : 12000100),
      "Unsupported file",
    );
    const ext = asset.name.split(".").pop()?.toLowerCase();
    const bytes = file.bytesSync();
    if (kind === "rows") {
      check(ext === "xlsx" || ext === "csv", "CSV or XLSX required");
      return { kind: ext, bytes };
    }
    if (kind === "attachment")
      check(
        (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) ||
          (bytes[0] === 137 && bytes[1] === 80 && bytes[2] === 78 && bytes[3] === 71),
        "PNG or JPEG required",
      );
    return { kind, bytes };
  } finally {
    if (cached && file.exists) file.delete();
  }
}
export async function send(
  kind: "xlsx" | "pdf" | "noto",
  data: Uint8Array | string,
  verify: () => void,
) {
  check(await isAvailableAsync(), "Sharing disabled");
  verify();
  const file =
    typeof data === "string"
      ? new File((await printToFileAsync({ html: data })).uri)
      : new File(Paths.cache, "Noto-" + randomUUID() + "." + kind);
  try {
    verify();
    if (typeof data !== "string") {
      file.create();
      await file.write(data);
    }
    verify();
    await shareAsync(file.uri, {
      mimeType:
        kind === "pdf"
          ? "application/pdf"
          : kind === "xlsx"
            ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            : "application/octet-stream",
    });
  } finally {
    if (file.exists) file.delete();
  }
}
