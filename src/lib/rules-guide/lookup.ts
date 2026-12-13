export type Shortcut = { title: string; href: string; label: string; outside?: boolean };

function normalize(text: string) {
  return text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "")
    .replace(/œ/g, "oe").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

// Only titles cross the client boundary. Details and spoilers stay on the server.
export function shortcuts(items: Shortcut[], input: string) {
  const q = normalize(input);
  if (q.length < 2) return [];
  const words = q.split(" ");
  return items.flatMap(item => {
    const title = normalize(item.title);
    if (!words.every(word => title.includes(word))) return [];
    const rank = (item.outside ? 3 : 0) + (title === q ? 0 : title.startsWith(q) ? 1 : 2);
    return [{ item, rank }];
  }).sort((a,b) => a.rank - b.rank).slice(0, 5).map(hit => hit.item);
}
