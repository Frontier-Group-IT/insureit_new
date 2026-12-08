"use client";

import { startTransition, useActionState, useEffect, useRef, type FormEvent } from "react";
import { AlertTriangle } from "lucide-react";

export type SaveVehicleState = { error: string | null };
export const initialSaveVehicleState: SaveVehicleState = { error: null };

function errorCopy(error: string) {
  if (error.startsWith("Vehicle could not be saved")) {
    return { title: "Vehicle could not be saved", message: "Please check the details and try again." };
  }
  if (error.startsWith("This registration number is already registered")) {
    return { title: "Vehicle already registered", message: "Check the number or contact Support to link it." };
  }
  return { title: "Check vehicle details", message: error };
}

export function CustomerVehicleForm({
  action,
  children,
}: {
  action: (state: SaveVehicleState, formData: FormData) => Promise<SaveVehicleState>;
  children: React.ReactNode;
}) {
  const [state, formAction, pending] = useActionState(async (previous: SaveVehicleState, data: FormData) => {
    return { ...await action(previous, data) };
  }, initialSaveVehicleState);
  const errorDialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (state.error && errorDialog.current && !errorDialog.current.open) errorDialog.current.showModal();
  }, [state]);
  const copy = state.error ? errorCopy(state.error) : null;

  function submit(event: FormEvent<HTMLFormElement>) {
    // Dispatch manually so React does not reset uncontrolled RC/manual fields on a returned error.
    event.preventDefault();
    if (pending) return;
    const data = new FormData(event.currentTarget);
    startTransition(() => formAction(data));
  }

  return (
    <>
      <form id="customer-add-vehicle-form" onSubmit={submit} className="customer-workflow space-y-1.5" aria-busy={pending}>
        <fieldset disabled={pending} className="space-y-1.5 disabled:opacity-70">
          {children}
        </fieldset>
      </form>
      <dialog ref={errorDialog} role="alertdialog" aria-modal="true" aria-labelledby="vehicle-save-error-title" aria-describedby="vehicle-save-error-message"
        className="fixed inset-0 m-auto max-h-[calc(100dvh-2rem)] w-max max-w-[calc(100vw-2rem)] overflow-auto rounded-[18px] border-0 bg-white p-0 text-center shadow-[0_16px_56px_rgba(15,23,42,.22)] backdrop:bg-[#101827]/50">
        <div className="flex min-w-[min(300px,calc(100vw-2rem))] flex-col items-center px-[18px] pb-4 pt-[17px]">
          <span className="grid h-14 w-14 place-items-center rounded-full bg-[#F7F4EB] text-[#A67620]">
            <AlertTriangle className="h-6 w-6" aria-hidden="true" />
          </span>
          <h2 id="vehicle-save-error-title" className="mt-3 text-[16px] font-bold text-[#17191E]">{copy?.title}</h2>
          <p id="vehicle-save-error-message" className="mt-2 max-w-[min(620px,calc(100vw-4.5rem))] text-[13px] leading-[18px] text-[#606777]">{copy?.message}</p>
          <div className="mt-4 w-full border-t border-[#E4E4E7] pt-3">
            <button type="button" autoFocus onClick={() => errorDialog.current?.close()} className="h-[42px] w-full rounded-[10px] bg-[#4130AE] px-4 text-[12px] font-bold text-white hover:bg-[#362697] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4130AE]">OK</button>
          </div>
        </div>
      </dialog>
    </>
  );
}
