/**
 * The user threshold policy as a real deployment reads it: a test-only
 * `cordis.yml` booted through the Loader, with the compaction backend mounted
 * inside an isolated preset-style group and reading the root-plane policy.
 *
 * Fixtures are local to this file: the sibling suites' helpers are private.
 */
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { afterEach, describe, expect, it } from 'vitest'
import { Context } from '@deepseek-ai/cordis'
import Include from '@deepseek-ai/cordis-plugin-include'
import Loader, { Group } from '@deepseek-ai/cordis-plugin-loader'
import type { ModuleLoaderV2 } from '@deepseek-ai/cordis-plugin-loader'
import LlmRuntime, { createMessage, createUserMessage, LlmAdapter } from '@deepseek-ai/dsh-llm'
import type { LlmResolvedModelInfo, StreamChunk } from '@deepseek-ai/dsh-llm'
import SessionStore from '@deepseek-ai/dsh-session-store'
import type { Session as SessionInterface } from '@deepseek-ai/dsh-session'
import type { SessionId } from '@deepseek-ai/dsh-session'
import PersistedSessionDataService from '@deepseek-ai/dsh-session-data-persisted'
import SessionProjectionRegistry from '@deepseek-ai/dsh-session-projection'
import TokenMeter from '@deepseek-ai/dsh-token-meter'
import BasicCompactionEngine from '@deepseek-ai/dsh-compaction-basic'
import { agentEvents, type Agent } from '@deepseek-ai/dsh-agent'
import { brandString } from '@deepseek-ai/dsh-brand'
import { createDetachedSession } from '@deepseek-ai/dsh-agent-loop-testkit'
import ThresholdPolicy from '../src/index.ts'

const MODEL = 'test-model'
/** Window and output reservation of the modeled million-token route. */
const CONTEXT_WINDOW = 1_048_576
const RESERVED_OUTPUT_TOKENS = 131_072
/** Deployment capacity threshold with the shipped 65536 headroom and 0.8 ratio. */
const BASE_THRESHOLD = 838_860
const SIGNAL = new AbortController().signal

/** Adapter whose only role is declaring the routed model's capacity and cap. */
class ScriptedAdapter extends LlmAdapter {
  override resolveModel(provider: string, model: string): Promise<LlmResolvedModelInfo> {
    return Promise.resolve({
      provider,
      id: model,
      name: model,
      context: { contextWindow: CONTEXT_WINDOW },
      defaultMaxTokens: RESERVED_OUTPUT_TOKENS,
    })
  }

  override async * stream(): AsyncIterable<StreamChunk> {
    yield { type: 'block-start', index: 0, blockType: 'text' }
    yield { type: 'text-delta', index: 0, text: 'checkpoint' }
    yield { type: 'finish', reason: { kind: 'stop' } }
  }
}

let root: string | undefined
let context: Context | undefined
let logs: string[] = []

afterEach(async () => {
  await context?.fiber.dispose()
  context = undefined
  if (root !== undefined) await rm(root, { recursive: true, force: true })
  root = undefined
})

/** The composition rows every case shares; `policy` is the threshold row's `config`. */
function composition(policy: readonly string[]): string[] {
  return [
    '- id: llm',
    "  name: '@deepseek-ai/dsh-llm'",
    '- id: sessions',
    "  name: '@deepseek-ai/dsh-session-store'",
    '- id: session-data',
    "  name: '@deepseek-ai/dsh-session-data-persisted'",
    '- id: session-projections',
    "  name: '@deepseek-ai/dsh-session-projection'",
    '- id: token-meter',
    "  name: '@deepseek-ai/dsh-token-meter'",
    '- id: compaction-threshold',
    "  name: '@deepseek-ai/dsh-compaction-threshold'",
    ...policy.length === 0 ? [] : ['  config:', ...policy],
    // The backend lives in a preset-shaped isolated group, as it does in the
    // shipped bundles; only the policy stays on the root plane.
    '- id: compaction',
    '  name: cordis:group',
    '  group: true',
    '  isolate:',
    '    compaction: true',
    '  config:',
    '    - id: compaction-basic',
    "      name: '@deepseek-ai/dsh-compaction-basic'",
  ]
}

/** The threshold row's config lines for one case. */
function policyConfig(fields: Readonly<Record<string, number>>): string[] {
  return Object.entries(fields).map(([key, value]) => `    ${key}: ${value}`)
}

/**
 * Boot one test-only profile through the real Loader and Include.
 * @param policy - threshold row config lines, or an empty list for no override.
 * @returns the booted composition, owned by the test teardown.
 */
async function boot(policy: readonly string[]): Promise<Context> {
  root = await mkdtemp(join(tmpdir(), 'dsh-compaction-composition-'))
  const configPath = join(root, 'cordis.yml')
  await writeFile(configPath, [...composition(policy), ''].join('\n'))

  const ctx = new Context()
  context = ctx
  ctx.baseUrl = pathToFileURL(root).href + '/'
  await ctx.plugin(Loader)
  ctx.loader.builtins.include = Include
  ctx.loader.builtins.group = Group
  const modules = new Map<string, unknown>([
    ['@deepseek-ai/dsh-llm', LlmRuntime],
    ['@deepseek-ai/dsh-session-store', SessionStore],
    ['@deepseek-ai/dsh-session-data-persisted', PersistedSessionDataService],
    ['@deepseek-ai/dsh-session-projection', SessionProjectionRegistry],
    ['@deepseek-ai/dsh-token-meter', TokenMeter],
    ['@deepseek-ai/dsh-compaction-threshold', ThresholdPolicy],
    ['@deepseek-ai/dsh-compaction-basic', BasicCompactionEngine],
  ])
  const stub: Pick<ModuleLoaderV2, 'version' | 'import'> = {
    version: 'v2',
    async import(specifier: string) {
      if (!modules.has(specifier)) throw new Error(`unexpected Loader import: ${specifier}`)
      return modules.get(specifier)
    },
  }
  ctx.loader.internal = stub as ModuleLoaderV2
  await ctx.loader.create({
    name: 'cordis:include',
    config: { path: pathToFileURL(configPath).href },
  })
  await ctx.loader.await()

  const unloaded = [...ctx.loader.entries()]
    .filter(entry => entry.fiber === undefined && !entry.disabled)
    .map(entry => entry.options.name)
  expect(unloaded).toEqual([])

  ctx.llm.registerAdapter([MODEL], new ScriptedAdapter())
  logs = []
  ctx.logger.info = ((message: string) => void logs.push(message)) as typeof ctx.logger.info
  return ctx
}

/** Structural agent over a detached session, as the loop hands it to pre-step. */
function agent(session: SessionInterface): Agent {
  return {
    session,
    options: { provider: MODEL, model: MODEL },
  } as Agent
}

/**
 * A closed-turn history followed by one open turn, sized by the caller through
 * the number of turns.
 * @param ctx - composition that owns the session data.
 * @param turns - closed turns before the open one; five turns cross 400000 tokens.
 * @returns the routed session.
 */
async function conversation(ctx: Context, turns = 5): Promise<SessionInterface> {
  const filler = 'x'.repeat(200_000)
  const session = await createDetachedSession(ctx, { id: brandString<SessionId>(`million-${turns}`) })
  for (let turn = 1; turn <= turns; turn += 1) {
    session.append('turn/start', { turn })
    session.append('user/message', createUserMessage({
      content: [{ type: 'text', text: `${filler} user ${turn}` }],
      source: { kind: 'user' },
    }), { surfaceOp: 'append' })
    session.append('step/start', { turn, step: 1 })
    if (turn === 1) {
      session.append('request/header', {
        header: { config: { provider: MODEL, model: MODEL, maxTokens: RESERVED_OUTPUT_TOKENS } },
        reason: 'initial',
      })
    }
    session.append('assistant/message', {
      stream: [],
      turn,
      step: 1,
      message: createMessage({
        role: 'assistant',
        content: [{ type: 'text', text: `${filler} assistant ${turn}` }],
        source: { kind: 'model', ...{ provider: MODEL, model: MODEL } },
      }),
    }, { surfaceOp: 'append' })
    session.append('step/end', { turn, step: 1 })
    session.append('turn/end', { turn, reason: { kind: 'completed' } })
  }
  session.append('turn/start', { turn: turns + 1 })
  return session
}

/** Drive the automatic pressure check through the real agent dispatch. */
function preStep(ctx: Context, owner: Agent): Promise<unknown> {
  return agentEvents(ctx, owner).waterfall(
    'agent/pre-step',
    { modelSelection: { provider: MODEL, model: MODEL }, messages: [], turn: 1, step: 1, signal: SIGNAL },
    () => Promise.resolve({ kind: 'enter' as const, messages: [] }),
  )
}

/** Count durable automatic compaction openings in one session. */
function compactions(session: SessionInterface): number {
  return session.snapshotEvents().filter(event => event.type === 'compaction/start').length
}

describe('real threshold composition', () => {
  it('compacts a million-token session at the configured maximum', async () => {
    const ctx = await boot(policyConfig({ maxThresholdTokens: 400_000 }))
    const session = await conversation(ctx)
    const measured = ctx.tokenMeter.measure(session).totalTokens
    expect(measured).toBeGreaterThan(400_000)
    expect(measured).toBeLessThan(BASE_THRESHOLD)

    await preStep(ctx, agent(session))

    expect(compactions(session)).toBe(1)
  })

  it('leaves the same session uncompacted without the maximum', async () => {
    const ctx = await boot([])
    const session = await conversation(ctx)
    const measured = ctx.tokenMeter.measure(session).totalTokens
    expect(measured).toBeGreaterThan(400_000)
    expect(measured).toBeLessThan(BASE_THRESHOLD)

    await preStep(ctx, agent(session))

    expect(compactions(session)).toBe(0)
  })

  it('applies a volatile ratio change across a mounted composition', async () => {
    const ctx = await boot(policyConfig({ thresholdRatio: 0.9 }))
    const session = await conversation(ctx)
    await preStep(ctx, agent(session))
    // 0.9 of the whole window stays above this history, so the first check holds.
    expect(compactions(session)).toBe(0)

    const entry = [...ctx.loader.entries()].find(candidate => candidate.options.id === 'compaction-threshold')!
    // A volatile-only change: the Loader commits it without remounting the service.
    await entry.update({ config: { thresholdRatio: 0.3 } })
    await ctx.loader.await()

    await preStep(ctx, agent(session))

    expect(compactions(session)).toBe(1)
    // 0.3 of the 1048576-token window, below the capacity limit of 851968.
    expect(logs).toContainEqual(expect.stringContaining('trigger 314572 tokens'))
  })

  it('logs the resolved threshold on the pressure compaction', async () => {
    const ctx = await boot(policyConfig({ maxThresholdTokens: 400_000 }))
    const session = await conversation(ctx)

    await preStep(ctx, agent(session))

    expect(logs).toContainEqual(expect.stringContaining('trigger 400000 tokens'))
  })
})
