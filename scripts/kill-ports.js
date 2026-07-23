/* eslint-disable no-console */

const { execSync } = require('child_process')

function parsePortArgs(args) {
  const ports = new Set()
  for (const arg of args) {
    if (!arg) continue
    const rangeMatch = /^([0-9]+)-([0-9]+)$/.exec(arg)
    if (rangeMatch) {
      const start = Number(rangeMatch[1])
      const end = Number(rangeMatch[2])
      if (!Number.isFinite(start) || !Number.isFinite(end)) continue
      const min = Math.min(start, end)
      const max = Math.max(start, end)
      for (let port = min; port <= max; port++) ports.add(port)
      continue
    }

    const single = Number(arg)
    if (Number.isFinite(single) && single > 0) ports.add(single)
  }
  return Array.from(ports).sort((a, b) => a - b)
}

function run(cmd) {
  try {
    return execSync(cmd, { stdio: ['ignore', 'pipe', 'pipe'] }).toString('utf8')
  } catch (error) {
    return ''
  }
}

function killPortsWindows(ports) {
  const netstat = run('netstat -ano -p tcp')
  if (!netstat) return { killed: 0, pids: new Set() }

  const pids = new Set()
  const lines = netstat.split(/\r?\n/)
  for (const port of ports) {
    const portToken = `:${port}`
    for (const line of lines) {
      // Example:
      //   TCP    0.0.0.0:3000           0.0.0.0:0              LISTENING       12345
      //   TCP    [::]:3000              [::]:0                 LISTENING       12345
      if (!line.includes('LISTENING')) continue
      if (!line.includes(portToken)) continue
      const m = /LISTENING\s+(\d+)\s*$/.exec(line.trim())
      if (m) pids.add(m[1])
    }
  }

  let killed = 0
  for (const pid of pids) {
    const out = run(`taskkill /PID ${pid} /F`)
    if (out !== '') killed++
  }

  return { killed, pids }
}

function killPortsUnix(ports) {
  const pids = new Set()

  for (const port of ports) {
    // Try lsof first
    const lsof = run(`lsof -ti tcp:${port}`)
    if (lsof) {
      for (const pid of lsof.split(/\s+/).filter(Boolean)) pids.add(pid)
      continue
    }

    // Try fuser as fallback
    const fuser = run(`fuser -n tcp ${port} 2>/dev/null`)
    if (fuser) {
      for (const pid of fuser.split(/\s+/).filter(Boolean)) pids.add(pid)
    }
  }

  let killed = 0
  for (const pid of pids) {
    const out = run(`kill -9 ${pid}`)
    // kill returns empty on success often; count it anyway
    killed++
  }

  return { killed, pids }
}

function main() {
  const args = process.argv.slice(2)
  const ports = parsePortArgs(args.length ? args : ['3000-3010'])

  if (ports.length === 0) {
    console.log('No ports specified; nothing to do.')
    process.exit(0)
  }

  const isWindows = process.platform === 'win32'
  const result = isWindows ? killPortsWindows(ports) : killPortsUnix(ports)

  if (result.pids.size === 0) {
    console.log(`No listeners found on ports: ${ports.join(', ')}`)
    return
  }

  console.log(
    `Killed ${result.pids.size} process(es) listening on ports: ${ports.join(', ')}`
  )
}

main()
