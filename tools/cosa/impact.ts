import { capabilityIndex, loadManifests, type Result } from "./model";

export interface Consumer {
  capability: string;
  distance: number;
  via: string;
}

export interface ImpactResult extends Result {
  consumers: Consumer[];
}

export function impact(root: string, id: string): ImpactResult {
  const { manifests } = loadManifests(root);
  const index = capabilityIndex(manifests);
  if (!index.has(id)) {
    return { ok: false, lines: [`Capacidad desconocida: ${id}`], consumers: [] };
  }

  // Invertir las dependencias permite recorrer los consumidores hacia afuera.
  const direct = new Map<string, string[]>();
  for (const [consumer, { cap }] of index) {
    for (const dependency of cap.dependencies ?? []) {
      const list = direct.get(dependency.target) ?? [];
      list.push(consumer);
      direct.set(dependency.target, list);
    }
  }

  const best = new Map<string, { distance: number; via: string }>();
  const queue: { capability: string; distance: number }[] = [{ capability: id, distance: 0 }];
  const visitedDistance = new Map<string, number>([[id, 0]]);
  for (let cursor = 0; cursor < queue.length; cursor++) {
    const current = queue[cursor];
    for (const consumer of direct.get(current.capability) ?? []) {
      if (consumer === id) continue;
      const distance = current.distance + 1;
      const previous = best.get(consumer);
      if (!previous || distance < previous.distance || (distance === previous.distance && current.capability < previous.via)) {
        best.set(consumer, { distance, via: current.capability });
      }
      if ((visitedDistance.get(consumer) ?? Infinity) > distance) {
        visitedDistance.set(consumer, distance);
        queue.push({ capability: consumer, distance });
      }
    }
  }

  const consumers = [...best].map(([capability, value]) => ({ capability, ...value }))
    .sort((a, b) => a.distance - b.distance || a.capability.localeCompare(b.capability));
  const lines = consumers.length
    ? consumers.map(({ capability }) => `${capability} — ${index.get(capability)?.cap.contract ?? ""}`)
    : [`Sin consumidores para ${id}.`];
  return { ok: true, lines, consumers };
}
