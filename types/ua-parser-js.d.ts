declare module 'ua-parser-js' {
  export default class UAParser {
    constructor(userAgent?: string)
    getResult(): {
      ua: string
      browser: { name?: string; version?: string }
      device: { model?: string; type?: string; vendor?: string }
      engine: { name?: string; version?: string }
      os: { name?: string; version?: string }
      cpu: { architecture?: string }
    }
  }
}
