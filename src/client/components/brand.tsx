import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

/**
 * Official AzVault mark: rounded-square teal tile with a white vault ring, a
 * white "A/V" monogram, and the warm brass core pin.
 * Source: /data/shared_openbot_data/azvault_new_logo/icon.svg
 */
export function Logo({ className }: { className?: string }) {
  const { t } = useI18n();
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      fill="none"
      role="img"
      aria-label={t("brand.logoAlt")}
      className={cn("size-9", className)}
    >
      <rect width="64" height="64" rx="14.08" fill="#0F766E" />
      <path
        fill="#F8F7F4"
        fillRule="evenodd"
        d="M8.8 32A23.2 23.2 0 1 1 55.2 32A23.2 23.2 0 1 1 8.8 32ZM15.4 32A16.6 16.6 0 1 0 48.6 32A16.6 16.6 0 1 0 15.4 32Z"
      />
      <path
        fill="#FBBF24"
        d="M31.575 9.95H32.425A1.15 1.15 0 0 1 33.575 11.1V13.1A1.15 1.15 0 0 1 32.425 14.25H31.575A1.15 1.15 0 0 1 30.425 13.1V11.1A1.15 1.15 0 0 1 31.575 9.95Z"
      />
      <path
        fill="#F8F7F4"
        fillRule="evenodd"
        d="M30.908 21.666A1.208 1.208 0 0 1 33.092 21.666L43.344 43.402A1.05 1.05 0 0 1 42.394 44.9L39.419 44.9A0.892 0.892 0 0 1 38.612 44.388L35.798 38.421A0.735 0.735 0 0 1 35.133 38L28.867 38A0.735 0.735 0 0 1 28.202 38.421L25.388 44.388A0.892 0.892 0 0 1 24.581 44.9L21.606 44.9A1.05 1.05 0 0 1 20.656 43.402ZM31.367 31.711A0.7 0.7 0 0 1 32.633 31.711L33.289 33.101A0.7 0.7 0 0 1 32.656 34.1L31.344 34.1A0.7 0.7 0 0 1 30.711 33.101Z"
      />
    </svg>
  );
}

export function BrandWordmark({
  className,
  subtitle,
}: {
  className?: string;
  subtitle?: string;
}) {
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <Logo className="size-9 rounded-xl shadow-sm" />
      <div className="leading-tight">
        <span className="text-lg font-bold tracking-tight">AzVault</span>
        {subtitle ? (
          <p className="text-[11px] text-muted-foreground">{subtitle}</p>
        ) : null}
      </div>
    </div>
  );
}
