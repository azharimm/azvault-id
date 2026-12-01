import { cn } from "@/lib/utils";

/**
 * Official AzVault logo (`.vault` monolith + A/V vault monogram + warm brass core pin).
 * Source: /data/OpenBot/Shared/azvault-mockup/azvault-logo.svg
 */
export function Logo({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      fill="none"
      role="img"
      aria-label="Logo AzVault"
      className={cn("size-9", className)}
    >
      <defs>
        <linearGradient
          id="azv-bg"
          x1="8"
          y1="6"
          x2="56"
          y2="58"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#0F766E" />
          <stop offset="100%" stopColor="#064E3B" />
        </linearGradient>
        <linearGradient
          id="azv-brass"
          x1="25"
          y1="22"
          x2="39"
          y2="44"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#FBBF24" />
          <stop offset="100%" stopColor="#D97706" />
        </linearGradient>
      </defs>
      <path
        d="M14 8C10.6863 8 8 10.6863 8 14V50C8 53.3137 10.6863 56 14 56H50C53.3137 56 56 53.3137 56 50V22L42 8H14Z"
        fill="url(#azv-bg)"
      />
      <path
        d="M14 9.5H41.3787L54.5 22.6213V50C54.5 52.4853 52.4853 54.5 50 54.5H14C11.5147 54.5 9.5 52.4853 9.5 50V14C9.5 11.5147 11.5147 9.5 14 9.5Z"
        stroke="rgba(255,255,255,0.16)"
        strokeWidth="1"
      />
      <path
        d="M42 8V18C42 20.2091 43.7909 22 46 22H56L42 8Z"
        fill="#14B8A6"
        fillOpacity="0.45"
      />
      <path
        d="M32 16L45.5 31.5L32 48L18.5 31.5L32 16ZM32 23.2L24.7 31.5L32 40.6L39.3 31.5L32 23.2Z"
        fill="#F8FAFC"
      />
      <rect
        x="23"
        y="30.2"
        width="18"
        height="3.2"
        rx="1.6"
        fill="#F8FAFC"
      />
      <circle
        cx="32"
        cy="31.8"
        r="3.4"
        fill="url(#azv-brass)"
        stroke="#064E3B"
        strokeWidth="1.2"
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
