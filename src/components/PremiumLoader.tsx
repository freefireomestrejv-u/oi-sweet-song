import { Loader2 } from "lucide-react";

interface PremiumLoaderProps {
  text?: string;
}

export default function PremiumLoader({ text }: PremiumLoaderProps) {
  return (
    <div className="flex items-center justify-center gap-2 text-muted-foreground">
      <Loader2 className="h-5 w-5 animate-spin text-primary" />
      {text && <span className="text-sm">{text}</span>}
    </div>
  );
}
