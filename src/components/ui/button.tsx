import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

// Primary, secondary, ghost, danger. 44 px high on touch.
const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-md border border-transparent text-base font-medium whitespace-nowrap transition-[background-color,border-color,color,transform,opacity,box-shadow] duration-150 ease-out active:scale-[0.985] select-none disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: "studio-cta bg-primary text-primary-foreground hover:bg-accent-glow",
        secondary:
          "border-foreground/[0.1] bg-surface/60 text-foreground backdrop-blur-md hover:border-border-strong hover:bg-surface-2/80",
        ghost: "text-foreground hover:bg-foreground/[0.06]",
        destructive: "border-danger/70 bg-transparent text-danger hover:border-danger hover:bg-danger/10",
      },
      size: {
        default: "h-11 px-4",
        sm: "min-h-11 sm:min-h-9 px-3 text-sm",
        icon: "size-11",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

function Button({
  className,
  variant = "default",
  size = "default",
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  );
}

export { Button, buttonVariants };
