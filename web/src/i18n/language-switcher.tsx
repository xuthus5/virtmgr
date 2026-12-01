import { Languages } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getLanguage, setLanguage } from "@/i18n";

export function LanguageSwitcher({ compact = false }: { compact?: boolean }) {
  const language = getLanguage();
  const nextLanguage = language === "en" ? "zh-CN" : "en";
  const label = language === "en" ? "中文" : "English";
  const ariaLabel = language === "en" ? "Switch to Chinese" : "切换到英文";

  return (
    <Button
      variant="ghost"
      size={compact ? "icon" : "sm"}
      onClick={() => setLanguage(nextLanguage)}
      aria-label={ariaLabel}
      title={ariaLabel}
      data-testid="language-switcher"
    >
      <Languages className="h-4 w-4" />
      {compact ? null : <span>{label}</span>}
    </Button>
  );
}
