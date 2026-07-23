let otpDevEchoFlag: boolean =
  process.env.NODE_ENV !== 'production' && process.env.OTP_DEV_ECHO === 'true'

export function getOtpDevEcho(): boolean {
  return otpDevEchoFlag
}

export function setOtpDevEcho(enabled: boolean): void {
  if (process.env.NODE_ENV === 'production') return
  otpDevEchoFlag = !!enabled
}
