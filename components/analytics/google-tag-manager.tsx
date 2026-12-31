import { GoogleTagManager as NextGoogleTagManager } from "@next/third-parties/google";
import { GOOGLE_TAG_MANAGER_ID } from "@/lib/gtm";

export function GoogleTagManager() {
  return <NextGoogleTagManager gtmId={GOOGLE_TAG_MANAGER_ID} />;
}
