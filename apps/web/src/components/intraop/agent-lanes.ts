/**
 * One lane per volatile agent (10.9.1): several may run at once, each in its own row. The empty lane to start an agent is there only
 * while there is none; a second agent is started from the first one's menu ("Start a second agent"), so no empty row sits beside the
 * agents that were started. A stopped agent keeps its row.
 */
export function agentLanes<S extends { name: string }>(
  agents: S[],
  displayAgentName: (name: string) => string,
  emptyLabel: string,
): { key: string; label: string; agents: S[] }[] {
  const names = [...new Set(agents.map(agent => agent.name))]
  if (names.length === 0) return [{ key: "agent-new", label: emptyLabel, agents: [] }]
  return names.map(name => ({ key: `agent-${name}`, label: displayAgentName(name), agents: agents.filter(agent => agent.name === name) }))
}
