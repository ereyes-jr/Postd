import { ImageResponse } from "next/og";
import { VALID_ENVELOPE_THEMES, resolveEnvelopeSpec, type EnvelopeThemeId } from "@/lib/envelopes";
import { getThemeById } from "@/lib/themes";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const rawTo = (searchParams.get("to") ?? "").trim().slice(0, 48);
  const rawTheme = (searchParams.get("theme") ?? "default").trim();
  const rawEnv = (searchParams.get("env") ?? "match").trim();

  const theme = getThemeById(rawTheme);
  const envId: EnvelopeThemeId = VALID_ENVELOPE_THEMES.has(rawEnv as EnvelopeThemeId)
    ? (rawEnv as EnvelopeThemeId)
    : "match";
  const env = resolveEnvelopeSpec(theme, envId);

  const recipientLine = rawTo ? `For ${rawTo}` : "For Someone Special";

  return new ImageResponse(
    (
      <div
        style={{
          width: "1200px",
          height: "630px",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background:
            "linear-gradient(160deg, #1E293B 0%, #0F172A 65%, #070B14 100%)",
          position: "relative",
          fontFamily: "Georgia, serif",
        }}
      >
        {/* Subtle decorative stars */}
        <div
          style={{
            position: "absolute",
            top: "54px",
            left: "110px",
            width: "8px",
            height: "8px",
            borderRadius: "9999px",
            background: "rgba(255,255,255,0.35)",
          }}
        />
        <div
          style={{
            position: "absolute",
            top: "120px",
            right: "140px",
            width: "10px",
            height: "10px",
            borderRadius: "9999px",
            background: "rgba(253,224,71,0.4)",
          }}
        />
        <div
          style={{
            position: "absolute",
            bottom: "88px",
            left: "180px",
            width: "6px",
            height: "6px",
            borderRadius: "9999px",
            background: "rgba(255,255,255,0.28)",
          }}
        />
        <div
          style={{
            position: "absolute",
            bottom: "110px",
            right: "190px",
            width: "8px",
            height: "8px",
            borderRadius: "9999px",
            background: "rgba(255,255,255,0.3)",
          }}
        />

        {/* Sealed Envelope Card */}
        <div
          style={{
            width: "660px",
            height: "430px",
            borderRadius: "28px",
            backgroundColor: env.colorHex,
            boxShadow: "0 30px 80px rgba(0, 0, 0, 0.58)",
            border: "1px solid rgba(255,255,255,0.18)",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "flex-end",
            position: "relative",
            overflow: "hidden",
            paddingBottom: "46px",
          }}
        >
          {/* Envelope Top V-Flap SVG */}
          <svg
            width="660"
            height="245"
            viewBox="0 0 660 245"
            style={{ position: "absolute", top: 0, left: 0 }}
          >
            <polygon points="0,0 660,0 330,235" fill={env.flapColorHex} />
            <polyline
              points="18,10 330,222 642,10"
              fill="none"
              stroke="#E2C378"
              strokeWidth="2"
              strokeDasharray="6 6"
              opacity="0.65"
            />
          </svg>

          {/* Wax Seal */}
          <div
            style={{
              position: "absolute",
              top: "196px",
              left: "294px",
              width: "72px",
              height: "72px",
              borderRadius: "9999px",
              background: env.sealHex || "#DC2626",
              border: "3px solid #E2C378",
              boxShadow: "0 10px 24px rgba(0,0,0,0.45)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <svg width="28" height="28" viewBox="0 0 24 24">
              <path
                d="M12 2 L14.4 9.6 L22 12 L14.4 14.4 L12 22 L9.6 14.4 L2 12 L9.6 9.6 Z"
                fill="#FEF3C7"
              />
            </svg>
          </div>

          {/* Addressing Copy */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: "8px",
              color: env.textColorHex,
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "10px",
                fontSize: "15px",
                letterSpacing: "4px",
                opacity: 0.78,
                fontFamily: "sans-serif",
                fontWeight: 600,
              }}
            >
              <svg width="11" height="11" viewBox="0 0 24 24">
                <path
                  d="M12 2 L14.4 9.6 L22 12 L14.4 14.4 L12 22 L9.6 14.4 L2 12 L9.6 9.6 Z"
                  fill={env.textColorHex}
                />
              </svg>
              <span>SPECIAL DELIVERY</span>
              <svg width="11" height="11" viewBox="0 0 24 24">
                <path
                  d="M12 2 L14.4 9.6 L22 12 L14.4 14.4 L12 22 L9.6 14.4 L2 12 L9.6 9.6 Z"
                  fill={env.textColorHex}
                />
              </svg>
            </div>
            <div style={{ fontSize: "40px", fontWeight: 400 }}>{recipientLine}</div>
            <div
              style={{
                fontSize: "14px",
                letterSpacing: "2px",
                opacity: 0.72,
                fontFamily: "sans-serif",
                marginTop: "2px",
              }}
            >
              TAP TO UNSEAL GREETING CARD
            </div>
          </div>
        </div>
      </div>
    ),
    { width: 1200, height: 630 },
  );
}
