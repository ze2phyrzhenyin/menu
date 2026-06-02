"use client";

import { useEffect, useState } from "react";
import { buildQRCodeDataUri, buildQRCodeSvg } from "@/lib/qrcode";

function safeDownloadName(label: string) {
  return `${label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "") || "table-qr"}.svg`;
}

export function QRCodePreview({ label, url }: { label: string; url: string }) {
  const [dataUri, setDataUri] = useState<string | null>(null);
  const [svgDataUri, setSvgDataUri] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([buildQRCodeDataUri(url), buildQRCodeSvg(url)])
      .then(([nextDataUri, svg]) => {
        if (!cancelled) {
          setDataUri(nextDataUri);
          setSvgDataUri(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setDataUri(null);
          setSvgDataUri(null);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [url]);

  return (
    <div className="qr-preview-wrap">
      <div
        aria-label={label}
        className="qr-preview"
        role="img"
        style={dataUri ? { backgroundImage: `url("${dataUri}")` } : undefined}
      />
      {svgDataUri ? (
        <a className="secondary-button no-print" download={safeDownloadName(label)} href={svgDataUri}>
          Download SVG
        </a>
      ) : null}
    </div>
  );
}
