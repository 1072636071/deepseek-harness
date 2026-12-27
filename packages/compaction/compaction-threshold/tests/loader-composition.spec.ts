/** Threshold policy through a real Loader composition, including a cross-context profile read. */
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { afterEach, describe, expect, it } from 'vitest'
import { Context } from '@deepseek-ai/cordis'
import Include, { parseEntryYaml } from '@deepseek-ai/cordis-plugin-include'
import type { PatchOptions } from '@deepseek-ai/cordis-plugin-include'
import Loader from '@deepseek-ai/cordis-plugin-loader'
import type { ModuleLoaderV2 } from '@deepseek-ai/cordis-plugin-loader'
import { readFile } from 'node:fs/promises'
import ThresholdPolicy from '../src/index.ts'

const ROW_LINES = [
  '- id: compaction-threshold',
  "  name: '@deepseek-ai/dsh-compaction-threshold'",
] as const
const PATCH_FILE = 'cordis.patch.yml'
const TARGET = { provider: 'llm-pi-ai', model: 'k3' }

let root: string | undefined
let context: Context | undefined

afterEach(async () => {
  await context?.fiber.dispose()
  context = undefined
  if (root !== undefined) await rm(root, { recursive: true, force: true })
  root = undefined
})

/** Read the profile patch a previous process left beside `cordis.yml`. */
async function profilePatch(): Promise<PatchOptions[]> {
  const text = await readFile(join(root as string, PATCH_FILE), 'utf8')
  return parseEntryYaml(text) as PatchOptions[]
}

/**
 * Boot one Context over the shared temporary profile directory.
 * @param lines - `cordis.yml` entry rows for this boot.
 * @param withProfilePatch - also apply the profile patch file the directory holds.
 * @returns the booted Context, still owned by the test teardown.
 */
async function boot(lines: readonly string[], withProfilePatch = false): Promise<Context> {
  root ??= await mkdtemp(join(tmpdir(), 'dsh-compaction-threshold-'))
  const configPath = join(root, 'cordis.yml')
  await writeFile(configPath, [...lines, ''].join('\n'))

  const ctx = new Context()
  context = ctx
  ctx.baseUrl = pathToFileURL(root).href + '/'
  await ctx.plugin(Loader)
  ctx.loader.builtins.include = Include
  const modules = new Map<string, unknown>([
    ['@deepseek-ai/dsh-compaction-threshold', ThresholdPolicy],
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
    config: {
      path: pathToFileURL(configPath).href,
      ...withProfilePatch ? { patches: await profilePatch() } : {},
    },
  })
  await ctx.loader.await()
  return ctx
}

describe('compaction threshold Loader composition', () => {
  it('loads both fields from the shipped row shape', async () => {
    const ctx = await boot([
      ...ROW_LINES,
      '  config:',
      '    thresholdRatio: 0.6',
      '    maxThresholdTokens: 400000',
    ])

    const unloaded = [...ctx.loader.entries()]
      .filter(entry => entry.fiber === undefined && !entry.disabled)
      .map(entry => entry.options.name)
    expect(unloaded).toEqual([])
    expect(ctx.compactionThreshold.policyFor(TARGET)).toEqual({
      thresholdRatio: 0.6,
      maxThresholdTokens: 400000,
    })
  })

  it('reads the ratio written to the profile patch by a previous process', async () => {
    const first = await boot(ROW_LINES)
    expect(first.compactionThreshold.policyFor(TARGET)).toEqual({})
    await writeFile(join(root as string, PATCH_FILE), [
      '- id: compaction-threshold',
      '  config:',
      '    thresholdRatio: 0.55',
      '',
    ].join('\n'))
    await first.fiber.dispose()
    context = undefined

    const second = await boot(ROW_LINES, true)
    expect(second.compactionThreshold.policyFor(TARGET)).toEqual({ thresholdRatio: 0.55 })
  })
})
