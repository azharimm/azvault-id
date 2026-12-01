import { cn } from "@/lib/utils";

/**
 * Renders a secret with a mask when hidden, and a syntax-coloured reveal:
 * digits sky-blue, symbols brass/amber, letters neutral.
 */
export function SecretText({
  value,
  revealed,
  mask = "••••••••••••",
  className,
  multiline = false,
}: {
  value: string;
  revealed: boolean;
  mask?: string;
  className?: string;
  multiline?: boolean;
}) {
  if (!revealed) {
    return (
      <span className={cn("mono-tabular tracking-wider", className)}>
        {mask}
      </span>
    );
  }

  return (
    <span
      className={cn(
        "mono-tabular break-all",
        multiline && "whitespace-pre-wrap",
        className,
      )}
    >
      {Array.from(value).map((ch, index) => {
        let tone = "";
        if (/[0-9]/.test(ch)) tone = "text-sky-600 dark:text-sky-400";
        else if (/[^A-Za-z0-9]/.test(ch)) {
          tone = "text-brass-600 dark:text-brass-400";
        }
        return (
          <span key={index} className={tone}>
            {ch}
          </span>
        );
      })}
    </span>
  );
}