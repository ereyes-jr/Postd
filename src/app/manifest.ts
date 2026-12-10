import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Postd — Interactive Digital Greeting Cards",
    short_name: "Postd",
    description:
      "Interactive 3D greeting cards with handwriting, stickers, soundtracks, and printable keepsakes.",
    start_url: "/",
    display: "standalone",
    background_color: "#090D16",
    theme_color: "#0F172A",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
      {
        src: "/apple-icon",
        sizes: "180x180",
        type: "image/png",
      },
    ],
  };
}
