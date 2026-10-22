import { useEffect, useRef } from "react";
import { useNodesInitialized, useReactFlow } from "@xyflow/react";

export default function InitialFitView() {
  const nodesInitialized = useNodesInitialized();
  const { fitView } = useReactFlow();
  const hasFitted = useRef(false);

  useEffect(() => {
    if (nodesInitialized && !hasFitted.current) {
      hasFitted.current = true;
      fitView({ padding: 0.2 });
    }
  }, [fitView, nodesInitialized]);

  return null;
}
