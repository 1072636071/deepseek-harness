/** Threshold policy reads and load-time validation through a bare Context. */
import { Context } from '@deepseek-ai/cordis'
import type { Fiber } from '@deepseek-ai/cordis'
import { createVolatile, updateVolatile } from '@deepseek-ai/cosmokit'
import { describe, expect, it, onTestFinished } from 'vitest'
import ThresholdPolicy from '../src/index.ts'
import type { CompactionThreshold, Config } from '../src/index.ts'

const TARGET = { provider: 'llm-pi-ai', model: 'k3' }

/** Count service constructions, so a remount is observable independently of Context proxies. */
let constructions = 0

/** Identical service whose constructor records each mount. */
class CountedThreshold extends ThresholdPolicy {
  constructor(ctx: Context, config: Config) {
    super(ctx, config)
    constructions += 1
  }
}

/** Services are read by name: the property proxy needs a declared injection. */
function service(ctx: Context): CompactionThreshold {
  return ctx.get('compactionThreshold') as CompactionThreshold
}

/** Mount the policy service and dispose the context when the test finishes. */
async function mount(plugin: typeof ThresholdPolicy, config: object = {}): Promise<{ ctx: Context; fiber: Fiber }> {
  const ctx = new Context()
  onTestFinished(() => ctx.fiber.dispose())
  const fiber = ctx.plugin(plugin, config)
  await fiber
  return { ctx, fiber }
}

/** Commit a new value into a running plugin's live reference, as the Loader does. */
function commit(fiber: Fiber, field: keyof Config, value: number | undefined): void {
  updateVolatile((fiber.effectiveConfig as Config)[field], createVolatile<number | undefined>(value))
  fiber.ctx.emit('loader/volatile-update', [[field]])
}

describe('compaction threshold policy', () => {
  it('reports the configured maximum without a ratio', async () => {
    const { ctx } = await mount(ThresholdPolicy, { maxThresholdTokens: 400000 })
    const policy = service(ctx).policyFor(TARGET)
    expect(policy).toEqual({ maxThresholdTokens: 400000 })
    expect(Object.hasOwn(policy, 'thresholdRatio')).toBe(false)
    expect(Object.isFrozen(policy)).toBe(true)
  })

  it('reports no override before either value is set', async () => {
    const { ctx } = await mount(ThresholdPolicy)
    const policy = service(ctx).policyFor(TARGET)
    expect(Object.hasOwn(policy, 'thresholdRatio')).toBe(false)
    expect(Object.hasOwn(policy, 'maxThresholdTokens')).toBe(false)
    expect(Object.keys(policy)).toEqual([])
    expect(Object.isFrozen(policy)).toBe(true)
  })

  it('rejects a zero ratio at load', async () => {
    const ctx = new Context()
    onTestFinished(() => ctx.fiber.dispose())
    await expect(ctx.plugin(ThresholdPolicy, { thresholdRatio: 0 }))
      .rejects.toThrow(/compaction-threshold: thresholdRatio \(0\) must be a number in \(0, 1\]/)
  })

  it('rejects a ratio above one at load', async () => {
    const ctx = new Context()
    onTestFinished(() => ctx.fiber.dispose())
    await expect(ctx.plugin(ThresholdPolicy, { thresholdRatio: 1.2 }))
      .rejects.toThrow(/thresholdRatio[^]*1\.2/)
  })

  it('rejects a zero maximum at load', async () => {
    const ctx = new Context()
    onTestFinished(() => ctx.fiber.dispose())
    await expect(ctx.plugin(ThresholdPolicy, { maxThresholdTokens: 0 }))
      .rejects.toThrow(/maxThresholdTokens[^]*0/)
  })

  it('rejects a fractional maximum at load', async () => {
    const ctx = new Context()
    onTestFinished(() => ctx.fiber.dispose())
    await expect(ctx.plugin(ThresholdPolicy, { maxThresholdTokens: 1.5 }))
      .rejects.toThrow(/maxThresholdTokens[^]*1\.5/)
  })

  it('rejects a non-integer maximum before the schema does', async () => {
    const ctx = new Context()
    onTestFinished(() => ctx.fiber.dispose())
    const config: Config = {
      thresholdRatio: createVolatile<number | undefined>(undefined),
      maxThresholdTokens: createVolatile<number | undefined>(0.5),
    }
    expect(() => new ThresholdPolicy(ctx, config))
      .toThrow(/compaction-threshold: maxThresholdTokens \(0\.5\) must be a positive integer/)
  })

  it('rejects a non-finite ratio before the schema does', async () => {
    const ctx = new Context()
    onTestFinished(() => ctx.fiber.dispose())
    const config: Config = {
      thresholdRatio: createVolatile<number | undefined>(Number.NaN),
      maxThresholdTokens: createVolatile<number | undefined>(undefined),
    }
    expect(() => new ThresholdPolicy(ctx, config))
      .toThrow(/compaction-threshold: thresholdRatio \(NaN\) must be a number in \(0, 1\]/)
  })

  it('reports the latest volatile ratio without remounting', async () => {
    constructions = 0
    const { ctx, fiber } = await mount(CountedThreshold, { thresholdRatio: 0.7 })
    expect(service(ctx).policyFor(TARGET)).toEqual({ thresholdRatio: 0.7 })

    commit(fiber, 'thresholdRatio', 0.5)

    expect(service(ctx).policyFor(TARGET)).toEqual({ thresholdRatio: 0.5 })
    // One construction across both reads: the update re-read the live reference.
    expect(constructions).toBe(1)
  })
})
