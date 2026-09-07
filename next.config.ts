import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The floating dev-tools badge overlaps buttons and images in the corner
  // of the page; keep it off so the UI is never obscured.
  devIndicators: false,
};

export default nextConfig;
