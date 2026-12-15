"use client";

import { useEffect, useRef, useState, type ReactNode, type FormEvent } from "react";

const PREFIX = "insureit:customer-claim-stage-draft:v1:";
const MAX_AGE = 24 * 60 * 60 * 1000;

export function customerClaimStageDraftKey(accountId: string, claimId: string, stage: string): string {
  return PREFIX + encodeURIComponent(accountId) + ":" + encodeURIComponent(claimId) + ":" + encodeURIComponent(stage);
}

type Draft = { savedAt: number; values: Record<string, string> };

export function saveCustomerClaimDraft(form: HTMLFormElement, key: string): void {
  try {
    const values: Record<string, string> = {};
    new FormData(form).forEach((value, name) => {
      if (typeof value === "string" && !["account", "claim", "stage"].includes(name)) values[name] = value;
    });
    window.sessionStorage.setItem(key, JSON.stringify({ savedAt: Date.now(), values }));
  } catch { /* Storage is optional; never block claim entry. */ }
}

export function restoreCustomerClaimDraft(form: HTMLFormElement, key: string): void {
  try {
    const raw = window.sessionStorage.getItem(key);
    if (!raw) return;
    const draft = JSON.parse(raw) as Draft;
    if (!draft?.savedAt || Date.now() - draft.savedAt > MAX_AGE || !draft.values || typeof draft.values !== "object") {
      window.sessionStorage.removeItem(key);
      return;
    }
    for (const [name, value] of Object.entries(draft.values)) {
      if (typeof value !== "string") continue;
      const control = form.elements.namedItem(name);
      if (!(control instanceof HTMLInputElement || control instanceof HTMLTextAreaElement || control instanceof HTMLSelectElement)) continue;
      if (control instanceof HTMLInputElement && control.type === "hidden" && control.closest("[data-claim-choice]")) {
        const parent = control.closest("[data-claim-choice]");
        const choice = Array.from(parent?.querySelectorAll<HTMLButtonElement>("[data-choice-value]") ?? []).find(button => button.dataset.choiceValue === value);
        choice?.click(); // Updates the controlled Yes/No choice through React.
      } else if (!(control instanceof HTMLInputElement && ["file", "checkbox", "radio"].includes(control.type))) {
        control.value = value;
        // The shared date display is React-controlled; notify it after a draft restore
        // while preserving the original YYYY-MM-DD native input and server payload.
        if (control instanceof HTMLInputElement && control.type === "date") {
          control.dispatchEvent(new CustomEvent("customer-spot-draft-restore", { detail: value }));
        }
      }
    }
  } catch { /* Malformed or blocked storage must not prevent entry. */ }
}

export function clearCustomerClaimDraft(key: string): void {
  try { window.sessionStorage.removeItem(key); } catch {}
}

export function CustomerClaimStageDraftForm({
  id, accountId, claimId, stage, className, children, explicitSave = false,
}: {
  id: string; accountId: string; claimId: string; stage: string; className: string; children: ReactNode; explicitSave?: boolean;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const key = customerClaimStageDraftKey(accountId, claimId, stage);
  const baseline = useRef<string | null>(null);
  const [resetVersion, setResetVersion] = useState(0);
  const signature = (form: HTMLFormElement) => JSON.stringify(Array.from(new FormData(form).entries()).filter(([, value]) => typeof value === "string"));
  function notify(form: HTMLFormElement) {
    if (!explicitSave) return;
    const choices = Array.from(form.querySelectorAll<HTMLInputElement>("[data-claim-choice] input[type=hidden]"));
    const enabled = baseline.current !== null && signature(form) !== baseline.current && form.checkValidity() && choices.every(choice => Boolean(choice.value));
    form.dispatchEvent(new CustomEvent("external-claim-dirty", { detail: enabled }));
  }
  useEffect(() => {
    const form = formRef.current;
    if (!form) return;
    if (explicitSave) baseline.current = signature(form);
    restoreCustomerClaimDraft(form, key);
    const reset = () => { clearCustomerClaimDraft(key); setResetVersion(version => version + 1); };
    const inspect = () => notify(form);
    form.addEventListener("external-claim-reset", reset);
    form.addEventListener("external-claim-inspect", inspect);
    const initial = window.setTimeout(inspect, 0);
    const onChoice = (event: MouseEvent) => {
      if (event.target instanceof Element && event.target.closest("[data-claim-choice]")) {
        window.setTimeout(() => { saveCustomerClaimDraft(form, key); notify(form); }, 0);
      }
    };
    form.addEventListener("click", onChoice);
    return () => { window.clearTimeout(initial); form.removeEventListener("click", onChoice); form.removeEventListener("external-claim-reset", reset); form.removeEventListener("external-claim-inspect", inspect); };
  }, [key, resetVersion, explicitSave]);
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); // Enter and button clicks share the same guarded handler.
    const form = event.currentTarget;
    saveCustomerClaimDraft(form, key);
    const button = document.querySelector<HTMLButtonElement>(`[data-claim-stage-save="${id}"]`);
    button?.click();
  }
  return <form ref={formRef} id={id} className={className} onInput={event => { saveCustomerClaimDraft(event.currentTarget, key); notify(event.currentTarget); }} onChange={event => { saveCustomerClaimDraft(event.currentTarget, key); notify(event.currentTarget); }} onSubmit={submit}>
    {explicitSave ? <div key={resetVersion} className="contents">{children}</div> : children}
  </form>;
}
