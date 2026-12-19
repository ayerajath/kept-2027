"use client";

import { yellowAllowanceStatus, yellowLeftLabel } from "@/lib/calculations";
import { useStore } from "./StoreProvider";
import { Modal } from "./ui";
import { RulesEditor } from "./RulesEditor";

export function MyRulesModal({ onClose }: { onClose: () => void }) {
  const { state, setRule, setYellowLimit } = useStore();
  const y = yellowAllowanceStatus(state.vault, state.rules, state.monthlyYellowLimit);
  return (
    <Modal title="My Rules" onClose={onClose}>
      <div className="space-y-4">
        <RulesEditor rules={state.rules} limit={state.monthlyYellowLimit} onRule={setRule} onLimit={setYellowLimit} />
        <p className="num text-sm font-semibold text-brass">{yellowLeftLabel(y)}</p>
      </div>
    </Modal>
  );
}
