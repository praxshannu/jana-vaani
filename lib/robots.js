// Which addresses a site asks robots to leave alone.
// "*" stands for anything and a final "$" for the end of the address.
const rule = (path) =>
  new RegExp('^' + path.replace(/[.+?^{}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\$(?!$)/g, '\\$'));

export function robotsRules(text) {
  const rules = [];
  let applies = false;
  let inAgents = false;
  for (const line of text.split('\n')) {
    const [, key, value] = line.match(/^\s*([a-z-]+)\s*:\s*([^#]*)/i) ?? [];
    if (!key) continue;
    if (key.toLowerCase() === 'user-agent') {
      applies = (inAgents && applies) || value.trim() === '*';
      inAgents = true;
      continue;
    }
    inAgents = false;
    if (applies && /^(dis)?allow$/i.test(key) && value.trim()) rules.push({ allow: key.toLowerCase() === 'allow', path: value.trim() });
  }
  // The longest matching rule wins, and allow wins a tie.
  return (path) => {
    const best = rules.filter((r) => rule(r.path).test(path)).sort((a, b) => b.path.length - a.path.length || Number(b.allow) - Number(a.allow))[0];
    return best?.allow ?? true;
  };
}
