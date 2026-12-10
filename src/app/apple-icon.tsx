import { ImageResponse } from "next/og";

export const size = {
  width: 180,
  height: 180,
};

export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(145deg, #1E293B 0%, #0F172A 60%, #090D16 100%)",
          borderRadius: 38,
        }}
      >
        <div
          style={{
            position: "relative",
            width: 122,
            height: 88,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: "#9E1F28",
            borderRadius: 14,
            border: "2px solid rgba(255,255,255,0.16)",
            boxShadow: "0 14px 28px rgba(0,0,0,0.45)",
            overflow: "hidden",
          }}
        >
          {/* Upper envelope flap highlight */}
          <div
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              right: 0,
              height: 44,
              display: "flex",
              background: "#B91C1C",
              borderBottom: "2px solid rgba(253,248,238,0.28)",
            }}
          />
          {/* Gold-rimmed wax seal */}
          <div
            style={{
              position: "relative",
              marginTop: 6,
              width: 44,
              height: 44,
              borderRadius: 999,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              background: "#DC2626",
              border: "3px solid #FDE68A",
            }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24">
              <path
                d="M12 2 L14.4 9.6 L22 12 L14.4 14.4 L12 22 L9.6 14.4 L2 12 L9.6 9.6 Z"
                fill="#FFFBEB"
              />
            </svg>
          </div>
        </div>
      </div>
    ),
    size
  );
}
