import {
  MELIPAYAMAK_PATTERNS,
  PATTERN_REGISTRY_BY_KEY,
} from '@/lib/sms-pattern-registry'

describe('MeliPayamak pattern registry', () => {
  it('exports all 5 required pattern keys', () => {
    const keys = MELIPAYAMAK_PATTERNS.map((p) => p.key)
    expect(keys).toContain('otp.login')
    expect(keys).toContain('otp.adminLogin')
    expect(keys).toContain('otp.passwordReset')
    expect(keys).toContain('otp.withdrawal')
    expect(keys).toContain('otp.transfer')
    expect(keys.length).toBe(5)
  })

  it('every pattern has exactly one variable: code', () => {
    for (const p of MELIPAYAMAK_PATTERNS) {
      expect(p.variables).toEqual(['code'])
      expect(p.variables.length).toBe(1)
    }
  })

  it('every recommended text includes %0', () => {
    for (const p of MELIPAYAMAK_PATTERNS) {
      expect(p.recommendedText).toContain('%0')
    }
  })

  it('no recommended text includes %1 (single variable only)', () => {
    for (const p of MELIPAYAMAK_PATTERNS) {
      expect(p.recommendedText).not.toContain('%1')
    }
  })

  it('every pattern has a non-empty title and description', () => {
    for (const p of MELIPAYAMAK_PATTERNS) {
      expect(p.title).toBeTruthy()
      expect(p.description).toBeTruthy()
    }
  })

  it('PATTERN_REGISTRY_BY_KEY includes all keys', () => {
    for (const p of MELIPAYAMAK_PATTERNS) {
      expect(PATTERN_REGISTRY_BY_KEY[p.key]).toBeDefined()
      expect(PATTERN_REGISTRY_BY_KEY[p.key].title).toBe(p.title)
    }
  })
})

describe('.env.example MeliPayamak vars', () => {
  it('env.example file exists', () => {
    const fs = require('fs')
    const path = require('path')
    const content = fs.readFileSync(
      path.resolve(process.cwd(), '.env.example'),
      'utf8'
    )
    expect(content).toContain('MELIPAYAMAK_USERNAME')
    expect(content).toContain('MELIPAYAMAK_PASSWORD')
  })
})
