"use client";

import { useFormStatus } from "react-dom";

export function SubmitButton({
  children,
  pendingText,
  className = "btn-primary",
  name,
  value,
  formAction,
  pending: pendingProp,
}: {
  children: React.ReactNode;
  pendingText?: string;
  className?: string;
  name?: string;
  value?: string;
  formAction?: (formData: FormData) => void;
  /** Set when a form has several submit buttons, so only the one whose action runs shows the spinner. */
  pending?: boolean;
}) {
  const { pending: formPending } = useFormStatus();
  const pending = pendingProp ?? formPending;
  return (
    <button type="submit" className={className} disabled={formPending} name={name} value={value} formAction={formAction}>
      {pending ? (
        <>
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden />
          {pendingText ?? "Зачекайте…"}
        </>
      ) : (
        children
      )}
    </button>
  );
}
