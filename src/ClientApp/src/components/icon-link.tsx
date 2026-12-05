import { useRender } from "@base-ui/react/use-render";
import type { ReactElement, ReactNode } from "react";
import { buttonVariants } from "./button";
import { cn } from "./cn";

interface IconLinkProps {
  render: ReactElement;
  overImage?: boolean;
  children: ReactNode;
}

export function IconLink({ render, overImage = false, children }: IconLinkProps) {
  return useRender({
    render,
    props: {
      className: cn(
        buttonVariants({ variant: overImage ? "overlay" : "secondary", size: "icon" }),
        "focus-visible:shadow-focus",
      ),
      children: <span aria-hidden="true">{children}</span>,
    },
  });
}
