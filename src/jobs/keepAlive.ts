import cron from "node-cron";
import axios from "axios";

// Free hosts such as Render put a service to sleep after 15 minutes without
// inbound traffic, so ping every 10 minutes.
const SCHEDULE = "*/10 * * * *";

export function startKeepAliveJob(): void {
  // Render sets RENDER_EXTERNAL_URL by itself. On other hosts, set
  // KEEP_ALIVE_URL to the public URL (a localhost ping does not count as traffic).
  const baseUrl = (
    process.env.KEEP_ALIVE_URL?.trim() || process.env.RENDER_EXTERNAL_URL
  )?.replace(/\/+$/, "");

  if (!baseUrl) {
    console.log("Keep-alive job off: no public URL set");
    return;
  }

  const url = `${baseUrl}/health`;

  cron.schedule(SCHEDULE, async () => {
    try {
      const { status } = await axios.get(url, { timeout: 30_000 });
      console.log(`Keep-alive ping ${status}`);
    } catch (err: any) {
      // A failed ping must never crash the server.
      console.error("Keep-alive ping failed:", err.message || err.code);
    }
  });

  console.log(`Keep-alive job on: ${url} (${SCHEDULE})`);
}