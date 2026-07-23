import { PrismaClient, AdminRole } from '@prisma/client'
import bcrypt from 'bcryptjs'

const prisma = new PrismaClient()

function requiredEnv(name: string): string {
  const value = process.env[name]
  if (!value || value.startsWith('CHANGE_ME')) {
    throw new Error(`${name} must be set to a local development value before seeding`)
  }
  return value
}

async function main() {
  const adminPhone = requiredEnv('SEED_ADMIN_PHONE')
  const adminPassword = requiredEnv('SEED_ADMIN_PASSWORD')
  const customerPhone = requiredEnv('SEED_CUSTOMER_PHONE')
  const customerPassword = requiredEnv('SEED_CUSTOMER_PASSWORD')

  const adminUser = await prisma.user.upsert({
    where: { phone: adminPhone },
    update: {},
    create: {
      phone: adminPhone,
      email: 'admin@example.invalid',
      hashedPassword: await bcrypt.hash(adminPassword, 10),
      firstName: 'Admin',
      lastName: 'User',
    },
  })

  await prisma.admin.upsert({
    where: { userId: adminUser.id },
    update: { role: AdminRole.SUPER_ADMIN, isActive: true },
    create: {
      userId: adminUser.id,
      role: AdminRole.SUPER_ADMIN,
      isActive: true,
    },
  })

  await prisma.user.upsert({
    where: { phone: customerPhone },
    update: {},
    create: {
      phone: customerPhone,
      email: 'customer@example.invalid',
      hashedPassword: await bcrypt.hash(customerPassword, 10),
      firstName: 'Customer',
      lastName: 'User',
    },
  })

  console.log('Seed completed with local environment-provided identities.')
}

main()
  .catch((error) => {
    console.error(error)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
