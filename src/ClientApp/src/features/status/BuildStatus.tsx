import { useSuspenseQuery } from "@tanstack/react-query";
import { statusQueries } from "./statusQueries";

export function BuildStatus() {
  const { data: status } = useSuspenseQuery(statusQueries.current());

  return (
    <dl>
      <dt>Version</dt>
      <dd>{status.version}</dd>
      <dt>Schema</dt>
      <dd>{status.schema}</dd>
    </dl>
  );
}
