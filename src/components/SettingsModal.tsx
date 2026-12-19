"use client";

import { useRef, useState } from "react";
import { Download, Upload, ScrollText, RotateCcw } from "lucide-react";
import { useStore } from "./StoreProvider";
import { Button, Modal } from "./ui";
import { Certificate, DownloadPactButton, SignedLine } from "./PactCertificate";

export function SettingsModal({ onClose }: { onClose: () => void }) {
  const { state, importJson, reset, notify } = useStore();
  const [view, setView] = useState<"menu" | "pact">("menu");
  const [confirmReset, setConfirmReset] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const file = useRef<HTMLInputElement>(null);

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "kept-2027-data.json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    notify("Exported kept-2027-data.json");
  };

  const onImport = async (f: File | undefined) => {
    if (!f) return;
    const ok = importJson(await f.text());
    if (ok) {
      notify("Imported your data");
      onClose();
    } else setError("That file isn't a valid Kept export.");
    if (file.current) file.current.value = "";
  };

  if (view === "pact" && state.pact) {
    return (
      <Modal title="My 2027 Pact" onClose={onClose}>
        <div className="space-y-4">
          <Certificate pact={state.pact} rules={state.rules}>
            <SignedLine pact={state.pact} />
          </Certificate>
          <div className="flex flex-col gap-3">
            <DownloadPactButton pact={state.pact} rules={state.rules} />
            <Button variant="quiet" onClick={() => setView("menu")}>Back to settings</Button>
          </div>
        </div>
      </Modal>
    );
  }

  return (
    <Modal title="Settings" onClose={onClose}>
      <div className="flex flex-col gap-3">
        <Button variant="ghost" className="justify-start" onClick={exportJson}>
          <Download size={16} aria-hidden /> Export JSON
        </Button>
        <Button variant="ghost" className="justify-start" onClick={() => file.current?.click()}>
          <Upload size={16} aria-hidden /> Import JSON
        </Button>
        <input
          ref={file}
          type="file"
          accept="application/json,.json"
          aria-label="Import JSON file"
          className="hidden"
          onChange={(e) => onImport(e.target.files?.[0])}
        />
        <Button variant="ghost" className="justify-start" onClick={() => setView("pact")}>
          <ScrollText size={16} aria-hidden /> View my 2027 Pact
        </Button>
        {error && <p role="alert" className="text-sm text-oxblood">{error}</p>}
        {confirmReset ? (
          <div className="rounded-2xl border border-oxblood/40 bg-oxblood-tint p-4">
            <p className="text-sm">This clears your pact, vault, and logs on this device.</p>
            <div className="mt-3 flex gap-2">
              <Button onClick={() => { reset(); onClose(); }}>Yes, reset</Button>
              <Button variant="ghost" onClick={() => setConfirmReset(false)}>Cancel</Button>
            </div>
          </div>
        ) : (
          <Button variant="ghost" className="justify-start text-oxblood" onClick={() => setConfirmReset(true)}>
            <RotateCcw size={16} aria-hidden /> Reset demo data
          </Button>
        )}
        <p className="pt-2 text-xs text-muted">Everything is stored only in this browser.</p>
      </div>
    </Modal>
  );
}
