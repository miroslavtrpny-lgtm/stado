// Tlačítko, které otevře Poradce (Claude v aplikaci); případnou otázku připraví do pole.
import { Sparkles } from "lucide-react";
import { otevritPoradce } from "@/lib/poradce";
import { Button } from "@/components/ui/button";

export function ZeptejSePoradce({ vychoziOtazka, label = "Zeptat se poradce", size = "sm", variant = "outline" }: {
  vychoziOtazka?: string;
  label?: string;
  size?: "sm" | "default";
  variant?: "outline" | "default";
}) {
  return (
    <Button size={size} variant={variant} onClick={() => otevritPoradce(vychoziOtazka)}>
      <Sparkles className="size-4" /> {label}
    </Button>
  );
}
