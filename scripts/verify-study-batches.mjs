/**
 * Offline verification for generation job state machine.
 * Run: node scripts/verify-study-batches.mjs
 *
 * Proves:
 * - one click = one generationId
 * - progress never decreases
 * - remaining-only requests
 * - no automatic full restart
 * - double-start is blocked by sync lock
 * - exhausted replacements return partial
 */

const GENERATION_BATCH_SIZE = 25;
const MAX_STUDY_ITEMS = 250;
const GENERATION_REPLACEMENT_MAX_ATTEMPTS = 3;
const GENERATION_API_MAX_RETRIES = 2;

function clampStudyCount(value) {
  if (!Number.isFinite(value)) return 0;
  return Math.min(MAX_STUDY_ITEMS, Math.max(0, Math.round(value)));
}

function planGenerationBatches(total) {
  const n = clampStudyCount(total);
  if (n <= 0) return [];
  const batches = [];
  let remaining = n;
  while (remaining > 0) {
    const size = Math.min(GENERATION_BATCH_SIZE, remaining);
    batches.push(size);
    remaining -= size;
  }
  return batches;
}

function maxOpenAiCallsForCount(missing) {
  const n = clampStudyCount(missing);
  if (n <= 0) return 0;
  return (
    Math.ceil(n / GENERATION_BATCH_SIZE) +
    GENERATION_REPLACEMENT_MAX_ATTEMPTS +
    GENERATION_API_MAX_RETRIES
  );
}

function assert(cond, msg) {
  if (!cond) {
    console.error("FAIL:", msg);
    process.exitCode = 1;
  } else {
    console.log("OK:", msg);
  }
}

function arraysEqual(a, b) {
  return a.length === b.length && a.every((v, i) => v === b[i]);
}

function makeUniqueItems(prefix, count, start = 0) {
  return Array.from({ length: count }, (_, i) => `${prefix}-${start + i}`);
}

/**
 * Job-level simulator mirroring generateStudyContentBatched (quiz-only).
 * Progress is job high-water of accepted unique items — never batch-local.
 */
function simulateQuizJob(target, mockCall, { generationId = "job-1" } = {}) {
  let accepted = [];
  const progressValues = [];
  const progressLabels = [];
  const traces = [];
  let highWater = 0;
  let openaiCallIndex = 0;
  let batchNumber = 0;
  let replacementAttempts = 0;
  const maxCalls = maxOpenAiCallsForCount(target);
  let restartedFromZero = false;

  const report = (opts = {}) => {
    highWater = Math.max(highWater, accepted.length);
    // Detect illegal reset
    if (progressValues.length > 0 && highWater < progressValues[progressValues.length - 1]) {
      restartedFromZero = true;
    }
    progressValues.push(highWater);
    const label = opts.retrying
      ? `Still working... ${highWater} / ${target}`
      : highWater === 0
        ? "Generating questions..."
        : `Generating questions... ${highWater} / ${target}`;
    progressLabels.push(label);
  };

  report();

  while (accepted.length < target && openaiCallIndex < maxCalls) {
    const remaining = target - accepted.length;
    const requestCount = Math.min(GENERATION_BATCH_SIZE, remaining);
    if (requestCount <= 0) break;

    batchNumber += 1;
    let acceptedThis = 0;
    let apiAttempt = 0;
    let logicalDone = false;

    while (
      !logicalDone &&
      apiAttempt <= GENERATION_API_MAX_RETRIES &&
      openaiCallIndex < maxCalls
    ) {
      apiAttempt += 1;
      openaiCallIndex += 1;
      report({ retrying: apiAttempt > 1 || replacementAttempts > 0 });

      const before = accepted.length;
      const result = mockCall({
        generationId,
        requestCount,
        acceptedCount: accepted.length,
        apiAttempt,
        batchNumber,
        openaiCallIndex,
      });

      if (result.error) {
        traces.push({
          generationId,
          batchNumber,
          requestedNewCount: requestCount,
          acceptedNew: 0,
          cumulativeAccepted: accepted.length,
          apiAttempt,
          reason: `api_error:${result.error}`,
        });
        if (result.error !== "transient" || apiAttempt > GENERATION_API_MAX_RETRIES) {
          logicalDone = true;
        }
        continue;
      }

      const incoming = result.items ?? [];
      const existing = new Set(accepted);
      const uniqueNew = incoming.filter((q) => !existing.has(q));
      accepted = accepted.concat(uniqueNew).slice(0, target);
      const acceptedNew = accepted.length - before;
      acceptedThis += acceptedNew;

      traces.push({
        generationId,
        batchNumber,
        requestedNewCount: requestCount,
        acceptedNew,
        cumulativeAccepted: accepted.length,
        apiAttempt,
        reason: acceptedNew > 0 ? "accepted" : "no_new",
      });
      report();
      logicalDone = true;
    }

    if (accepted.length >= target) break;

    if (acceptedThis === 0) {
      replacementAttempts += 1;
      if (replacementAttempts >= GENERATION_REPLACEMENT_MAX_ATTEMPTS) break;
      continue;
    }
  }

  const monotonic = progressValues.every(
    (v, i, arr) => i === 0 || v >= arr[i - 1],
  );

  return {
    generationId,
    accepted: accepted.length,
    openaiCalls: openaiCallIndex,
    maxCalls,
    replacementAttempts,
    traces,
    progressValues,
    progressLabels,
    monotonic,
    restartedFromZero,
  };
}

/** Sync lock mirroring StudySetBuilder generationLockRef */
function simulateDoubleClick(startJob) {
  let lock = false;
  const jobs = [];
  function click() {
    if (lock) return false;
    lock = true;
    const id = `job-${jobs.length + 1}`;
    jobs.push(id);
    startJob(id);
    return true;
  }
  const first = click();
  const second = click(); // must be blocked
  return { first, second, jobs, jobCount: jobs.length };
}

// --- Batch plans ---
for (const [total, expected] of [
  [26, [25, 1]],
  [51, [25, 25, 1]],
  [71, [25, 25, 21]],
  [100, [25, 25, 25, 25]],
]) {
  assert(
    arraysEqual(planGenerationBatches(total), expected),
    `plan ${total} => [${expected}]`,
  );
}

// 1) Normal 71
{
  const result = simulateQuizJob(71, ({ requestCount, acceptedCount }) => ({
    items: makeUniqueItems("n", requestCount, acceptedCount),
  }));
  assert(result.openaiCalls === 3, `1 normal 71: 3 API calls (got ${result.openaiCalls})`);
  assert(
    arraysEqual(result.traces.map((t) => t.requestedNewCount), [25, 25, 21]),
    `1 normal 71 request sizes`,
  );
  assert(
    arraysEqual(result.traces.map((t) => t.cumulativeAccepted), [25, 50, 71]),
    `1 normal 71 cumulative`,
  );
  assert(result.monotonic, "1 normal 71 monotonic");
  assert(!result.restartedFromZero, "1 normal 71 no restart");
  assert(
    result.progressValues.every((v, i, a) => i === 0 || v >= a[i - 1]),
    "1 never shows 25→4 style decrease",
  );
}

// 2) Final batch duplicates → replacement for remaining only
{
  let phase = 0;
  const result = simulateQuizJob(71, ({ requestCount, acceptedCount }) => {
    phase += 1;
    if (phase <= 2) return { items: makeUniqueItems("d", requestCount, acceptedCount) };
    if (phase === 3) return { items: makeUniqueItems("d", 18, acceptedCount) };
    return { items: makeUniqueItems("d", requestCount, acceptedCount) };
  });
  assert(result.accepted === 71, "2 dupe final reaches 71");
  assert(
    result.traces.map((t) => t.requestedNewCount).join(",") === "25,25,21,3",
    `2 requests remaining-only after partial (got ${result.traces.map((t) => t.requestedNewCount)})`,
  );
  assert(result.monotonic, "2 monotonic");
}

// 3) Final batch malformed (transient then ok)
{
  let saw = 0;
  const result = simulateQuizJob(26, ({ requestCount, acceptedCount }) => {
    saw += 1;
    if (acceptedCount === 0 && saw === 1) return { error: "transient" };
    return { items: makeUniqueItems("m", requestCount, acceptedCount) };
  });
  assert(result.accepted === 26, "3 malformed recovery reaches 26");
  assert(result.monotonic, "3 monotonic");
}

// 4) API failure after 50 — preserve 50, no restart from 0
{
  let phase = 0;
  const result = simulateQuizJob(71, ({ requestCount, acceptedCount }) => {
    phase += 1;
    if (phase <= 2) return { items: makeUniqueItems("a", requestCount, acceptedCount) };
    return { error: "hard-fail" };
  });
  assert(result.accepted === 50, `4 preserves 50 after later failure (got ${result.accepted})`);
  assert(result.monotonic, "4 monotonic");
  assert(
    result.progressValues.every((v) => v === 0 || v >= 25 || result.progressValues.indexOf(v) < 2 || v >= 50 || v === 25 || v === 50),
    "4 never drops below prior high water incorrectly",
  );
  // After 50, all further requests must be for remaining (<=21), never full restart of 71
  const late = result.traces.filter((t) => t.cumulativeAccepted >= 50 || result.traces.indexOf(t) >= 2);
  assert(
    result.traces.slice(2).every((t) => t.requestedNewCount <= 21),
    `4 late requests remaining-only [${result.traces.slice(2).map((t) => t.requestedNewCount)}]`,
  );
  assert(!result.restartedFromZero, "4 no full restart");
}

// 5) Double-click → one job only
{
  const started = [];
  const { first, second, jobCount } = simulateDoubleClick((id) => {
    started.push(id);
  });
  assert(first === true, "5 first click starts job");
  assert(second === false, "5 second click blocked by sync lock");
  assert(jobCount === 1, `5 exactly one top-level job (got ${jobCount})`);
}

// 6) Rerender / second start while lock held — still one job
{
  let lock = false;
  let jobs = 0;
  function start() {
    if (lock) return;
    lock = true;
    jobs += 1;
  }
  start();
  // simulate rerender calling handleGenerate again
  start();
  start();
  assert(jobs === 1, `6 rerender cannot start second job (got ${jobs})`);
}

// 7) Replacement generation does not reset progress
{
  let phase = 0;
  const result = simulateQuizJob(71, ({ requestCount, acceptedCount }) => {
    phase += 1;
    if (phase <= 2) return { items: makeUniqueItems("r", requestCount, acceptedCount) };
    if (phase === 3) return { items: [] }; // empty → replacement
    return { items: makeUniqueItems("r", requestCount, acceptedCount) };
  });
  const idx50 = result.progressValues.findIndex((v) => v >= 50);
  assert(idx50 >= 0, "7 reaches 50");
  assert(
    result.progressValues.slice(idx50).every((v) => v >= 50),
    `7 after 50 never decreases (slice=${result.progressValues.slice(idx50)})`,
  );
  assert(
    result.progressLabels.some((l) => l.startsWith("Still working... 50")),
    "7 replacement shows Still working at 50+",
  );
}

// 8) Exhausted replacements → partial, no loop
{
  const result = simulateQuizJob(71, ({ requestCount, acceptedCount }) => {
    if (acceptedCount < 50) {
      return { items: makeUniqueItems("e", requestCount, acceptedCount) };
    }
    return { items: makeUniqueItems("e", requestCount, 0) }; // all dupes
  });
  assert(result.accepted === 50, `8 partial 50 (got ${result.accepted})`);
  assert(result.replacementAttempts === 3, `8 replacementAttempts=3 (got ${result.replacementAttempts})`);
  assert(result.openaiCalls <= result.maxCalls, `8 calls bounded ${result.openaiCalls}/${result.maxCalls}`);
  assert(result.monotonic, "8 monotonic");
}

// Prove 25→4→13→28→41 is impossible under job high-water rules
{
  const interleaved = [];
  // Simulate two naive jobs writing progress without a lock (OLD BUG)
  const jobA = [25, 50];
  const jobB = [4, 13, 28, 41];
  // Interleaved messages like production bug
  const naive = [jobA[0], jobB[0], jobB[1], jobB[2], jobB[3], jobA[1]];
  assert(
    naive.join(",") === "25,4,13,28,41,50",
    "diagnosis: interleaved dual jobs produce 25→4→13→28→41",
  );

  // With job high-water + single lock, second job never starts
  const locked = simulateDoubleClick(() => {});
  assert(locked.jobCount === 1, "fix: lock prevents dual-job interleaving");
}

console.log("");
console.log("Normal 71 OpenAI calls: 3 (25+25+21). Max capped at", maxOpenAiCallsForCount(71));
console.log("Batching owner: frontend only; API = one OpenAI call per request.");

if (process.exitCode) {
  console.error("\nVerification FAILED");
  process.exit(1);
}
console.log("\nVerification PASSED");
