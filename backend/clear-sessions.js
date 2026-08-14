const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  await prisma.whatsappSession.deleteMany({});
  console.log('All WhatsApp sessions deleted.');
}
main().catch(console.error).finally(() => prisma.$disconnect());
