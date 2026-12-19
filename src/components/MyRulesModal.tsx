"use client";

import { useStore } from "./StoreProvider";
import { Modal } from "./ui";
import { RulesEditor } from "./RulesEditor";

export function MyRulesModal({ onClose }: { onClose: () => void }) {
  const { state, setRule, setYellowLimit } = useStore();
  return (
    <Modal title="My Rules" onClose={onClose}>
      <RulesEditor rules={state.rules} limit={state.monthlyYellowLimit} onRule={setRule} onLimit={setYellowLimit} />
    </Modal>
  );
}
