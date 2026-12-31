"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { Trash2 } from "lucide-react";

type Confirmation = { title: string; description: string };

function ConfirmDialog({ title, description, onClose }: Confirmation & { onClose: (confirmed: boolean) => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onCancel={(event) => { event.preventDefault(); onClose(false); }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose(false); }}
      className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-sm rounded-xl border border-black/10 bg-white p-0 text-[#171717] shadow-xl backdrop:bg-black/30 backdrop:backdrop-blur-[1px]"
    >
      <div className="p-5">
        <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-red-50 text-red-700">
          <Trash2 className="h-5 w-5" strokeWidth={1.7} />
        </div>
        <h2 id={titleId} className="text-base font-semibold">{title}</h2>
        <p id={descriptionId} className="mt-1.5 text-[13px] leading-5 text-[#525252]">{description}</p>
      </div>
      <div className="flex justify-end gap-2 border-t border-black/10 bg-[#fafafa] px-5 py-3">
        <button type="button" autoFocus onClick={() => onClose(false)} className="h-9 rounded-lg border border-black/10 bg-white px-3 text-[13px] text-[#525252] hover:bg-[#f4f4f5]">Cancel</button>
        <button type="button" onClick={() => onClose(true)} className="h-9 rounded-lg bg-red-600 px-3 text-[13px] font-medium text-white hover:bg-red-700">Delete</button>
      </div>
    </dialog>
  );
}

export function useConfirmDialog() {
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const resolveRef = useRef<((confirmed: boolean) => void) | null>(null);
  const confirm = useCallback((options: Confirmation) => new Promise<boolean>((resolve) => {
    resolveRef.current?.(false);
    resolveRef.current = resolve;
    setConfirmation(options);
  }), []);
  const close = useCallback((confirmed: boolean) => {
    resolveRef.current?.(confirmed);
    resolveRef.current = null;
    setConfirmation(null);
  }, []);
  useEffect(() => () => { resolveRef.current?.(false); }, []);
  return { confirm, dialog: confirmation ? <ConfirmDialog {...confirmation} onClose={close} /> : null };
}
