import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const password = await bcrypt.hash("password123", 12);
  const people = [
    { name: "Alex Rivera", email: "alex@example.com" },
    { name: "Bo Chen", email: "bo@example.com" },
    { name: "Cy Patel", email: "cy@example.com" },
  ];

  const users = [];
  for (const p of people) {
    const u = await prisma.user.upsert({
      where: { email: p.email },
      update: {},
      create: { ...p, password },
    });
    users.push(u);
  }

  const group = await prisma.group.create({
    data: {
      name: "Apartment 4B",
      members: {
        create: users.map((u, i) => ({
          userId: u.id,
          role: i === 0 ? "owner" : "member",
        })),
      },
    },
  });

  const [alex, bo, cy] = users;
  await prisma.expense.create({
    data: {
      groupId: group.id,
      description: "Groceries",
      amount: 90,
      payerId: alex.id,
      splitType: "EQUAL",
      category: "Food",
      splits: {
        create: [
          { userId: alex.id, amount: 30 },
          { userId: bo.id, amount: 30 },
          { userId: cy.id, amount: 30 },
        ],
      },
    },
  });

  console.log("Seeded. Login with alex@example.com / password123");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
