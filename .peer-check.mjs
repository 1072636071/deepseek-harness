import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import semver from 'semver'

const checkout = 'E:\\work\\sp\\deepseek-harness'
const profileDir = 'C:\\Users\\jxc123\\.dsh\\profiles\\web'

function walk(root, depth, out = []) {
  if (depth < 0) return out
  for (const name of readdirSync(root)) {
    if (name === 'node_modules' || name.startsWith('.')) continue
    const full = join(root, name)
    if (statSync(full).isDirectory()) walk(full, depth - 1, out)
    else if (name === 'package.json') out.push(full)
  }
  return out
}

const host = new Map()
for (const file of [...walk(join(checkout, 'packages'), 2), ...walk(join(checkout, 'vendor'), 2)]) {
  const pkg = JSON.parse(readFileSync(file, 'utf8'))
  if (pkg.name && !host.has(pkg.name)) host.set(pkg.name, pkg.version)
}

const runtime = JSON.parse(readFileSync(join(checkout, 'packages/boot/app-boot/package.json'), 'utf8')).version
const satisfies = (version, range) => semver.satisfies(version, range, { includePrerelease: true })
console.log('runtime', runtime)

const profile = JSON.parse(readFileSync(join(profileDir, 'package.json'), 'utf8'))
for (const [name, spec] of Object.entries(profile.dependencies ?? {})) {
  if (!spec.startsWith('link:')) continue
  const pkg = JSON.parse(readFileSync(join(spec.slice(5), 'package.json'), 'utf8'))
  const engines = Object.hasOwn(pkg.engines ?? {}, 'dsh') ? pkg.engines.dsh : undefined
  if (engines) {
    console.log('## ' + name + ' (' + pkg.version + ') engines.dsh=' + engines
      + ' | ' + (satisfies(runtime, engines) ? 'OK' : 'FAIL') + '  [peers ignored]')
    continue
  }
  console.log('## ' + name + ' (' + pkg.version + ')')
  for (const [dep, range] of Object.entries(pkg.peerDependencies ?? {})) {
    if (dep !== '@deepseek-ai/dsh' && !dep.startsWith('@deepseek-ai/dsh-')) continue
    const requirement = ['workspace:^', 'workspace:~', 'workspace:*'].includes(range) ? runtime : range
    console.log('   ' + dep + ' wants ' + range + ' | ' + (satisfies(runtime, requirement) ? 'OK' : 'FAIL'))
  }
}
