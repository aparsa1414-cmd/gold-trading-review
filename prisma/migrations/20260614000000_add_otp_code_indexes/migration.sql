-- CreateIndex
CREATE INDEX "otp_codes_phone_code_purpose_consumedAt_expiresAt_idx" ON "otp_codes"("phone", "code", "purpose", "consumedAt", "expiresAt");

-- CreateIndex
CREATE INDEX "otp_codes_userId_code_purpose_consumedAt_expiresAt_idx" ON "otp_codes"("userId", "code", "purpose", "consumedAt", "expiresAt");

-- CreateIndex
CREATE INDEX "otp_codes_expiresAt_idx" ON "otp_codes"("expiresAt");
