import { SahLoader } from "@/components/common/sah-loader";

/** Shown while a portal page loads its data (it is also the boundary that lets pages read the signed-in person). */
export default function Loading() {
  return <SahLoader size={120} label="Loading…" className="min-h-[60vh]" />;
}
