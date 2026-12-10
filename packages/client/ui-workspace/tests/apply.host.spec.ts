/** The host Loader entry must stay inert so mounting it through a plugin tree never starts client services. */
import { expect, it } from 'vitest'
import { apply } from '../src/index.ts'

it('keeps the host Loader entry inert', () => {
  expect(apply).not.toThrow()
})
