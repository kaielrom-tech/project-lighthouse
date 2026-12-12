export async function awardPetXp(
  activityKey: string,
  amount = 8,
): Promise<void> {
  try {
    await fetch("/api/pets/activity", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ activityKey, amount }),
    });
  } catch {
    // Pets are optional and must never block study flows.
  }
  if (typeof window === "undefined") return;
  try {
    const key = "project-lighthouse.pet.v1";
    const raw = window.localStorage.getItem(key);
    const current = raw
      ? (JSON.parse(raw) as { xp?: number; level?: number; adopted?: boolean; lastRewardAt?: number; lastRewardKey?: string })
      : {};
    if (current.adopted === false) return;
    const now = Date.now();
    if (current.lastRewardKey === activityKey && now - (current.lastRewardAt ?? 0) < 60_000) return;
    const xp = Math.max(0, (current.xp ?? 0) + amount);
    window.localStorage.setItem(
      key,
      JSON.stringify({
        ...current,
        xp,
        level: Math.max(1, Math.floor(xp / 40) + 1),
        lastRewardAt: now,
        lastRewardKey: activityKey,
        inventory: Array.isArray((current as { inventory?: string[] }).inventory)
          ? (current as { inventory?: string[] }).inventory
          : ["kibble"],
      }),
    );
  } catch {
    // Ignore local storage failures.
  }
}
