import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";

/** Phones: write the PNG to the cache and open the system share sheet. */
export async function sharePng(base64: string, name: string): Promise<boolean> {
  try {
    if (!(await Sharing.isAvailableAsync())) return false;
    const f = new File(Paths.cache, name);
    f.writeSync(base64.replace(/\s/g, ""), { encoding: "base64" });
    await Sharing.shareAsync(f.uri, { mimeType: "image/png", UTI: "public.png" });
    return true;
  } catch { return false; }
}
