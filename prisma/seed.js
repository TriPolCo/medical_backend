const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

async function main() {
  console.log("🌱 Initializing TrioHarvest Database (JavaScript)...");

  // 1. Create Default Admin
  const defaultAdmin = await prisma.admin.upsert({
    where: { phone: "9337172632" },
    update: {},
    create: {
      name: "Kanhnu Polai",
      phone: "9337172632",
      password: "Polai79@79",
      role: "SUPER_ADMIN",
    },
  });
  console.log(`✅ Default Admin ready: ${defaultAdmin.name} (${defaultAdmin.phone})`);

  // 2. Create Crops with Emojis
  const cropsData = [
    { name: "Cauliflower", emoji: "🥦", standardBagKg: 20.0 },
    { name: "Brinjal", emoji: "🍆", standardBagKg: 30.0 },
    { name: "Tomato", emoji: "🍅", standardBagKg: 25.0 },
    { name: "Chilli", emoji: "🌶️", standardBagKg: 15.0 },
  ];

  for (const item of cropsData) {
    const crop = await prisma.crop.upsert({
      where: { name: item.name },
      update: { emoji: item.emoji, standardBagKg: item.standardBagKg },
      create: item,
    });

    // Create Initial Active Batch with Growing Cost
    const existingBatch = await prisma.cropBatch.findFirst({
      where: { cropId: crop.id, isActive: true },
    });

    if (!existingBatch) {
      await prisma.cropBatch.create({
        data: {
          cropId: crop.id,
          batchName: `${crop.name} - Feb 2026 Planting`,
          growingCost: 15000.0,
          isActive: true,
        },
      });
    }
  }
  console.log("✅ Crops with Emojis & Active Batches created!");

  // 3. Create Buyers
  const buyersData = [
    { name: "Sahu Mart", phone: "9437123456", place: "Aska Mandi" },
    { name: "Rao Traders", phone: "9861234567", place: "Berhampur Mandi" },
  ];

  for (const b of buyersData) {
    await prisma.buyer.create({ data: b });
  }
  console.log("✅ Mandi Buyers created!");
}

main()
  .catch((e) => {
    console.error("❌ Seed error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });