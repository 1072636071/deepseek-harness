/**
 * The pressure trigger reading the optional user threshold policy: ratio and
 * absolute-cap precedence, the retained-tail fallback on both sides, and the
 * isolation and logging behavior of the consumer.
 *
 * Fixtures are local to this file: the sibling suite's helpers are private.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { Context } from '@deepseek-ai/cordis'
import type { Fiber } from '@deepseek-ai/cordis'
import { createVolatile, updateVolatile } from '@deepseek-ai/cosmokit'
import BasicCompactionEngine from '@deepseek-ai/dsh-compaction-basic'
import type {
  BasicCompactionConfig,
  ResolvedCompactSpec,
  UserThresholdPolicy,
} from '@deepseek-ai/dsh-compaction-basic'
import {
  resolveCompactSpec,
  resolveConfig,
  resolveTargetPolicy,
  resolveThresholdPolicy,
} from '@deepseek-ai/dsh-compaction-basic/src/config.ts'
import ThresholdPolicy from '@deepseek-ai/dsh-compaction-threshold'
import type { CompactionThreshold, Config as ThresholdConfig } from '@deepseek-ai/dsh-compaction-threshold'
import LlmRuntime from '@deepseek-ai/dsh-llm'
import { createMessage, createUserMessage, LlmAdapter } from '@deepseek-ai/dsh-llm'
import type { ContentBlock, LlmResolvedModelInfo, StreamChunk } from '@deepseek-ai/dsh-llm'
import type { SessionId } from '@deepseek-ai/dsh-session'
import type { Session as SessionInterface } from '@deepseek-ai/dsh-session'
import SessionStore, { Session } from '@deepseek-ai/dsh-session-store'
import PersistedSessionDataService from '@deepseek-ai/dsh-session-data-persisted'
import SessionProjectionRegistry from '@deepseek-ai/dsh-session-projection'
import TokenMeter from '@deepseek-ai/dsh-token-meter'
import { agentEvents, type Agent } from '@deepseek-ai/dsh-agent'
import { brandString } from '@deepseek-ai/dsh-brand'
import { createDetachedSession } from '@deepseek-ai/dsh-agent-loop-testkit'
import type { SummarizationInput, SummaryResult } from '@deepseek-ai/dsh-compaction-basic/src/summarizer.ts'

const SIGNAL = new AbortController().signal
const MODEL = 'test-model'
const TARGET = { provider: MODEL, model: MODEL }

/** Adapter whose only role is declaring the routed model's context window. */
class ContextAdapter extends LlmAdapter {
  constructor(private readonly contextWindow: number) {
    super()
  }

  override resolveModel(provider: string, model: string): Promise<LlmResolvedModelInfo> {
    return Promise.resolve({
      provider,
      id: model,
      name: model,
      context: { contextWindow: this.contextWindow },
    })
  }

  override async * stream(): AsyncIterable<StreamChunk> {
    yield { type: 'finish', reason: { kind: 'stop' } }
  }
}

/** Compaction backend with a fixed, tiny summary so pressure compaction always shrinks. */
class TestCompactionEngine extends BasicCompactionEngine {
  override async summarize(_input: SummarizationInput): Promise<SummaryResult> {
    const summary: ContentBlock[] = [{ type: 'text', text: 'small checkpoint' }]
    return { summary, provider: 'summary-provider', model: 'summary-model', maxTokens: 123 }
  }
}

/** Engine composition with one adapter route and the services compaction requires. */
function createContext(contextWindow = 1_000): Context {
  const ctx = new Context()
  void new LlmRuntime(ctx)
  // The registry is a required injection of TokenMeter; mount it synchronously.
  new PersistedSessionDataService(ctx)
  new SessionStore(ctx)
  new SessionProjectionRegistry(ctx)
  void new TokenMeter(ctx)
  ctx.llm.registerAdapter([MODEL], new ContextAdapter(contextWindow))
  return ctx
}

function agent(session: SessionInterface): Agent {
  return {
    session,
    options: { provider: MODEL, model: MODEL },
  } as Agent
}

/** A routed session with no history, whose measured pressure stays far below any threshold under test. */
async function routedSession(ctx: Context): Promise<Session> {
  const session = await createDetachedSession(ctx, { id: brandString<SessionId>(`routed-${ctx.fiber.uid}`) })
  session.append('turn/start', { turn: 1 })
  session.append('request/header', {
    header: { config: { provider: MODEL, model: MODEL } },
    reason: 'initial',
  })
  return session
}

/** Closed conversational turns followed by one open turn, mirroring a real pressure history. */
async function conversation(ctx: Context, turns = 4): Promise<Session> {
  const text = 'fixture '.repeat(40).trim()
  const session = await createDetachedSession(ctx, { id: brandString<SessionId>(`conversation-${turns}`) })
  for (let turn = 1; turn <= turns; turn += 1) {
    session.append('turn/start', { turn })
    session.append('user/message', createUserMessage({
      content: [{ type: 'text', text: `${text} user ${turn}` }],
      source: { kind: 'user' },
    }), { surfaceOp: 'append' })
    session.append('step/start', { turn, step: 1 })
    if (turn === 1) {
      session.append('request/header', {
        header: { config: { provider: MODEL, model: MODEL } },
        reason: 'initial',
      })
    }
    session.append('assistant/message', {
      stream: [],
      turn,
      step: 1,
      message: createMessage({
        role: 'assistant',
        content: [{ type: 'text', text: `${text} assistant ${turn}` }],
        source: { kind: 'model', ...{ provider: MODEL, model: MODEL } },
      }),
    }, { surfaceOp: 'append' })
    session.append('step/end', { turn, step: 1 })
    session.append('turn/end', { turn, reason: { kind: 'completed' } })
  }
  session.append('turn/start', { turn: turns + 1 })
  return session
}

/** Resolve one trigger from validated config, an optional user policy, and one capacity. */
function specFor(
  config: BasicCompactionConfig,
  window: number,
  output: number,
  user?: UserThresholdPolicy,
): ResolvedCompactSpec {
  const resolved = resolveConfig(config)
  return resolveCompactSpec(
    resolveTargetPolicy(resolved, TARGET),
    window,
    output,
    resolveThresholdPolicy(resolved, TARGET, user),
  )
}

/** Drive the automatic pressure check the way the agent loop does. */
function preStep(ctx: Context, owner: Agent): Promise<unknown> {
  return agentEvents(ctx, owner).waterfall(
    'agent/pre-step',
    { modelSelection: { provider: MODEL, model: MODEL }, messages: [], turn: 1, step: 1, signal: SIGNAL },
    () => Promise.resolve({ kind: 'enter' as const, messages: [] }),
  )
}

/** Mount the user threshold policy and return the fiber that owns its live references. */
async function mountPolicy(ctx: Context, config: object = {}): Promise<Fiber> {
  const fiber = ctx.plugin(ThresholdPolicy, config)
  await fiber
  return fiber
}

/** Commit a new value into a running policy's live reference, as the Loader does. */
function commitRatio(fiber: Fiber, value: number | undefined): void {
  updateVolatile((fiber.effectiveConfig as ThresholdConfig).thresholdRatio, createVolatile<number | undefined>(value))
  fiber.ctx.emit('loader/volatile-update', [['thresholdRatio']])
}

/** The mounted policy service, read by name because the property proxy needs a declared injection. */
function policyService(ctx: Context): CompactionThreshold {
  return ctx.get('compactionThreshold') as CompactionThreshold
}

let fixtureCtx!: Context
beforeEach(() => {
  fixtureCtx = createContext()
})
afterEach(async () => {
  await fixtureCtx.fiber.dispose()
})

describe('user threshold policy resolution', () => {
  it('caps a million-token window at the configured maximum', () => {
    const spec = specFor({}, 1_048_576, 131_072, { maxThresholdTokens: 400_000 })

    expect(spec.thresholdTokens).toBe(400_000)
  })

  it('keeps the deployment threshold when no policy service is mounted', () => {
    const resolved = resolveConfig({})
    const spec = resolveCompactSpec(resolveTargetPolicy(resolved, TARGET), 262_144, 131_072)

    expect(spec.thresholdTokens).toBe(229_376)
    expect(spec).not.toHaveProperty('clamped')
  })

  it('applies the user ratio over the deployment default', () => {
    const spec = specFor({ headroomTokens: 0, maxTokens: 8192, minSummaryTokens: 1 }, 1_000, 0, { thresholdRatio: 0.5 })

    expect(spec.thresholdTokens).toBe(500)
    expect(spec.thresholdRatio).toBe(0.5)
  })

  it('takes the smaller of the cap and the capacity limit', () => {
    const spec = specFor({}, 262_144, 131_072, { maxThresholdTokens: 400_000 })

    expect(spec.thresholdTokens).toBe(229_376)
  })

  it('honours a two-token maximum above the retained tail', () => {
    const spec = specFor(
      { headroomTokens: 0, maxTokens: 8192, minSummaryTokens: 1, retainTail: true, retainTokens: 1 },
      1_000,
      0,
      { maxThresholdTokens: 2 },
    )

    expect(spec.thresholdTokens).toBe(2)
    expect(spec.retainTokens).toBe(1)
    expect(spec).not.toHaveProperty('clamped')
  })

  it('falls back to the base threshold when the cap is below the retained tail', () => {
    const spec = specFor(
      { headroomTokens: 0, maxTokens: 8192, minSummaryTokens: 1, retainTail: true, retainTokens: 100 },
      1_000,
      0,
      { maxThresholdTokens: 5 },
    )

    expect(spec.thresholdTokens).toBe(900)
    expect(spec.clamped).toEqual([{ side: 'cap', value: 5 }])
  })

  it('clamps a user ratio that would starve the retained tail', () => {
    const spec = specFor(
      { headroomTokens: 0, maxTokens: 8192, minSummaryTokens: 1, retainTail: true, retainTokens: 100 },
      1_000,
      0,
      { thresholdRatio: 0.1 },
    )

    expect(spec.thresholdTokens).toBe(101)
    expect(spec.clamped).toEqual([{ side: 'ratio', value: 0.1 }])
  })

  it('reports both clamped values when the ratio and the cap both starve the tail', () => {
    const spec = specFor(
      { headroomTokens: 0, maxTokens: 8192, minSummaryTokens: 1, retainTail: true, retainTokens: 100 },
      1_000,
      0,
      { thresholdRatio: 0.1, maxThresholdTokens: 5 },
    )

    expect(spec.thresholdTokens).toBe(101)
    expect(spec.clamped).toEqual([{ side: 'ratio', value: 0.1 }, { side: 'cap', value: 5 }])
  })

  it('blames the capacity rather than the ratio when the window leaves no room', () => {
    const spec = specFor(
      { headroomTokens: 900, maxTokens: 8192, minSummaryTokens: 1, retainTail: true, retainTokens: 100 },
      1_000,
      0,
      { thresholdRatio: 0.95 },
    )

    expect(spec.thresholdTokens).toBe(101)
    expect(spec.clamped).toEqual([{ side: 'capacity', value: 100 }])
  })

  it('lets an exact model policy outrank the user ratio', () => {
    const spec = specFor(
      {
        headroomTokens: 0,
        maxTokens: 8192,
        minSummaryTokens: 1,
        modelPolicies: [{ ...TARGET, thresholdRatio: 0.5 }],
      },
      1_000,
      0,
      { thresholdRatio: 0.7 },
    )

    expect(spec.thresholdTokens).toBe(500)
  })

  it('treats an explicit override equal to the default as exact', () => {
    const spec = specFor(
      {
        headroomTokens: 0,
        maxTokens: 8192,
        minSummaryTokens: 1,
        modelPolicies: [{ ...TARGET, thresholdRatio: 0.8 }],
      },
      1_000,
      0,
      { thresholdRatio: 0.5 },
    )

    expect(spec.thresholdTokens).toBe(800)
  })

  it('never raises the threshold above the base', () => {
    const config: BasicCompactionConfig = { headroomTokens: 0, maxTokens: 8192, minSummaryTokens: 1 }
    const base = specFor(config, 1_000, 0).thresholdTokens

    for (const maxThresholdTokens of [1, 100, 500, 800, 900, 400_000]) {
      expect(specFor(config, 1_000, 0, { maxThresholdTokens }).thresholdTokens)
        .toBeLessThanOrEqual(base)
    }
    expect(base).toBe(900)
  })
})

describe('user threshold policy through the pressure check', () => {
  it('names the cap and the retained budget in the fallback warning', async () => {
    const warnings: string[] = []
    fixtureCtx.logger.warn = ((message: string) => void warnings.push(message)) as typeof fixtureCtx.logger.warn
    await mountPolicy(fixtureCtx, { maxThresholdTokens: 5 })
    void new TestCompactionEngine(fixtureCtx, {
      headroomTokens: 0,
      maxTokens: 8192,
      minSummaryTokens: 1,
      retainTail: true,
      retainTokens: 100,
    })
    const session = await routedSession(fixtureCtx)

    await preStep(fixtureCtx, agent(session))
    await preStep(fixtureCtx, agent(session))

    expect(warnings).toEqual([
      expect.stringContaining('maxThresholdTokens (5)'),
    ])
    expect(warnings[0]).toContain('compacting at 900 tokens with 100 retained')
  })

  it('names the ratio and the retained budget in the clamp warning', async () => {
    const warnings: string[] = []
    fixtureCtx.logger.warn = ((message: string) => void warnings.push(message)) as typeof fixtureCtx.logger.warn
    await mountPolicy(fixtureCtx, { thresholdRatio: 0.1 })
    void new TestCompactionEngine(fixtureCtx, {
      headroomTokens: 0,
      maxTokens: 8192,
      minSummaryTokens: 1,
      retainTail: true,
      retainTokens: 100,
    })
    const session = await routedSession(fixtureCtx)

    await preStep(fixtureCtx, agent(session))
    await preStep(fixtureCtx, agent(session))

    expect(warnings).toEqual([
      expect.stringContaining('thresholdRatio (0.1)'),
    ])
    expect(warnings[0]).toContain('compacting at 101 tokens with 100 retained')
  })

  it('warns again when the user changes the clamped value', async () => {
    const warnings: string[] = []
    fixtureCtx.logger.warn = ((message: string) => void warnings.push(message)) as typeof fixtureCtx.logger.warn
    const fiber = await mountPolicy(fixtureCtx, { thresholdRatio: 0.1 })
    void new TestCompactionEngine(fixtureCtx, {
      headroomTokens: 0,
      maxTokens: 8192,
      minSummaryTokens: 1,
      retainTail: true,
      retainTokens: 100,
    })
    const session = await routedSession(fixtureCtx)

    await preStep(fixtureCtx, agent(session))
    commitRatio(fiber, 0.05)
    await preStep(fixtureCtx, agent(session))

    expect(warnings).toHaveLength(2)
    expect(warnings[0]).toContain('thresholdRatio (0.1)')
    expect(warnings[1]).toContain('thresholdRatio (0.05)')
  })

  it('applies a volatile ratio change to the next pressure check', async () => {
    const fiber = await mountPolicy(fixtureCtx, { thresholdRatio: 0.7 })
    const engine = new TestCompactionEngine(fixtureCtx, { headroomTokens: 0, maxTokens: 8192, minSummaryTokens: 1 })
    const first = resolveCompactSpec(
      resolveTargetPolicy(engine.config, TARGET),
      1_000,
      0,
      resolveThresholdPolicy(engine.config, TARGET, policyService(fixtureCtx).policyFor(TARGET)),
    )

    commitRatio(fiber, 0.5)

    const second = resolveCompactSpec(
      resolveTargetPolicy(engine.config, TARGET),
      1_000,
      0,
      resolveThresholdPolicy(engine.config, TARGET, policyService(fixtureCtx).policyFor(TARGET)),
    )

    expect(first.thresholdTokens).toBe(700)
    expect(second.thresholdTokens).toBe(500)
  })

  it('resolves the same threshold twice without a policy change', async () => {
    await mountPolicy(fixtureCtx, { thresholdRatio: 0.6 })
    const engine = new TestCompactionEngine(fixtureCtx, { headroomTokens: 0, maxTokens: 8192, minSummaryTokens: 1 })
    const resolved = (): number => resolveCompactSpec(
      resolveTargetPolicy(engine.config, TARGET),
      1_000,
      0,
      resolveThresholdPolicy(engine.config, TARGET, policyService(fixtureCtx).policyFor(TARGET)),
    ).thresholdTokens

    expect(resolved()).toBe(600)
    expect(resolved()).toBe(600)
  })

  it('logs the resolved threshold on a pressure compaction', async () => {
    const logs: string[] = []
    fixtureCtx.logger.info = ((message: string) => void logs.push(message)) as typeof fixtureCtx.logger.info
    await mountPolicy(fixtureCtx, { thresholdRatio: 0.5 })
    void new TestCompactionEngine(fixtureCtx, { headroomTokens: 0, maxTokens: 8192, minSummaryTokens: 1 })
    const session = await conversation(fixtureCtx)
    expect(fixtureCtx.tokenMeter.measure(session).totalTokens).toBeGreaterThan(500)

    await preStep(fixtureCtx, agent(session))

    expect(session.snapshotEvents().some(event => event.type === 'compaction/summary')).toBe(true)
    expect(logs).toContainEqual(expect.stringContaining('trigger 500 tokens'))
  })

  it('reports the cap through an isolated compaction group', async () => {
    const ctx = createContext(1_048_576)
    try {
      await mountPolicy(ctx, { maxThresholdTokens: 400_000 })
      const isolated = ctx.isolate('compaction')
      const engine = new TestCompactionEngine(isolated, {})
      // The isolated realm shadows only `compaction`, so the policy is read
      // back from the root plane the host mounted it on.
      const policy = isolated.get('compactionThreshold')!.policyFor(TARGET)
      const spec = resolveCompactSpec(
        resolveTargetPolicy(engine.config, TARGET),
        1_048_576,
        131_072,
        resolveThresholdPolicy(engine.config, TARGET, policy),
      )

      expect(spec.thresholdTokens).toBe(400_000)
    } finally {
      await ctx.fiber.dispose()
    }
  })
})
