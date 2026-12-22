"use client";

import type { ButtonHTMLAttributes, ReactNode } from "react";

type ConfirmSubmitProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  message: string;
  children: ReactNode;
};

export function ConfirmSubmit({ message, children, ...props }: ConfirmSubmitProps) {
  return (
    <button
      {...props}
      type={props.type ?? "submit"}
      onClick={(event) => {
        if (!window.confirm(message)) {
          event.preventDefault();
        }
        props.onClick?.(event);
      }}
    >
      {children}
    </button>
  );
}
