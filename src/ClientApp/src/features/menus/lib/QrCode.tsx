import type { MenuQrCode } from "../../../apiClient/generated/data-contracts";

export function QrCode({ qrCode, label }: { qrCode: MenuQrCode; label: string }) {
  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`0 0 ${String(qrCode.size)} ${String(qrCode.size)}`}
      shapeRendering="crispEdges"
      className="mx-auto block size-52"
    >
      <rect width={qrCode.size} height={qrCode.size} fill="#fbf6ee" />
      <path d={qrCode.path} fill="#1c1712" />
    </svg>
  );
}
