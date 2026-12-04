import { forwardRef, type ComponentType } from "react";
import { Button, type ButtonProps } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

/** Same commands and refs as Button; only the compact presentation differs. */
export const ShoppingToolbarButton = forwardRef<HTMLButtonElement, ButtonProps & {
  label: string;
  icon: ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
}>(({ label, icon: Icon, className, ...props }, ref) => (
  <TooltipProvider delayDuration={350}>
    <Tooltip>
      <TooltipTrigger asChild>
        <Button ref={ref} type="button" size="sm" aria-label={label} title={label}
          className={cn("h-9 shrink-0 text-xs max-lg:w-9 max-lg:px-0 lg:h-8", className)} {...props}>
          <Icon aria-hidden={true} />
          <span className="hidden lg:inline">{label}</span>
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  </TooltipProvider>
));
ShoppingToolbarButton.displayName = "ShoppingToolbarButton";