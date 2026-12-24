import type { MetadataRoute } from "next";

/** Lets phones install the site. On Android it then appears in the Share menu of the SMS app. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "SentinelAI",
    short_name: "SentinelAI",
    description: "Helps a helpdesk tell customers whether a message or link is a scam, in Bangla, Banglish or English.",
    lang: "bn",
    start_url: "/",
    display: "standalone",
    background_color: "#f2f6f5",
    theme_color: "#0f5c60",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    // POST, so the message never appears in an address, a browser history or a server log.
    share_target: {
      action: "/share",
      method: "post",
      enctype: "application/x-www-form-urlencoded",
      params: { title: "title", text: "text", url: "url" },
    },
  };
}
