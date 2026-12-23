import { PrismaClient } from "@prisma/client";
import { AuthService } from "../src/auth/auth.service";
import { seed } from "./seed";

export type DemoSeedConfig = {
  ownerEmail: string;
  ownerPassword: string;
  adminEmail: string;
  adminPassword: string;
};

/** Reads demo credentials without ever providing a fallback password. */
export function readDemoConfig(
  env: NodeJS.ProcessEnv = process.env,
): DemoSeedConfig {
  const ownerEmail = env.DEMO_OWNER_EMAIL?.trim().toLowerCase();
  const ownerPassword = env.DEMO_OWNER_PASSWORD;
  const adminEmail = env.DEMO_ADMIN_EMAIL?.trim().toLowerCase();
  const adminPassword = env.DEMO_ADMIN_PASSWORD;

  if (!ownerEmail || !ownerPassword || !adminEmail || !adminPassword) {
    throw new Error(
      "DEMO_OWNER_EMAIL and DEMO_OWNER_PASSWORD are required, together with DEMO_ADMIN_EMAIL and DEMO_ADMIN_PASSWORD",
    );
  }
  if (
    ownerEmail.length > 320 ||
    adminEmail.length > 320 ||
    !/^\S+@\S+\.\S+$/.test(ownerEmail) ||
    !/^\S+@\S+\.\S+$/.test(adminEmail)
  ) {
    throw new Error("Demo emails must be valid email addresses");
  }
  if (
    ownerPassword.trim().length < 12 ||
    ownerPassword.length > 200 ||
    adminPassword.trim().length < 12 ||
    adminPassword.length > 200
  ) {
    throw new Error("Demo passwords must be 12–200 characters");
  }
  if (ownerEmail === adminEmail) {
    throw new Error("Demo owner and admin emails must be different");
  }

  return { ownerEmail, ownerPassword, adminEmail, adminPassword };
}

async function ensureRole(
  prisma: PrismaClient,
  userId: string,
  roleName: "OWNER" | "ADMIN",
) {
  const role = await prisma.role.findUniqueOrThrow({
    where: { name: roleName },
  });
  await prisma.userRole.upsert({
    where: { userId_roleId: { userId, roleId: role.id } },
    update: {},
    create: { userId, roleId: role.id },
  });
}

async function ensureTerritory(
  prisma: PrismaClient,
  userId: string,
  countryCode: string,
  citySlug: string,
) {
  const country = await prisma.country.findUniqueOrThrow({
    where: { code: countryCode },
  });
  const territory = await prisma.territory.findUniqueOrThrow({
    where: { countryId_slug: { countryId: country.id, slug: citySlug } },
  });
  await prisma.userTerritory.upsert({
    where: { userId_territoryId: { userId, territoryId: territory.id } },
    update: {},
    create: { userId, territoryId: territory.id },
  });
}

type DemoOffering = {
  mode: "SHORT_STAY" | "LONG_TERM";
  currency: string;
  basePrice: number;
  minimumNights?: number;
  leaseDurationMonths?: number;
};

type DemoProperty = {
  countryCode: string;
  citySlug: string;
  neighborhoodSlug: string;
  slug: string;
  title: string;
  description: string;
  category: string;
  subcategory: string;
  publicLocationLabel: string;
  publicLatitude: number;
  publicLongitude: number;
  exactAddress: string;
  offerings: DemoOffering[];
};

const demoProperties: DemoProperty[] = [
  {
    countryCode: "KE",
    citySlug: "nairobi",
    neighborhoodSlug: "kilimani",
    slug: "demo-kilimani-courtyard",
    title: "Kilimani Courtyard Apartment",
    description:
      "A calm, furnished apartment close to Nairobi's cafés and everyday essentials.",
    category: "residential",
    subcategory: "apartment",
    publicLocationLabel: "Kilimani, Nairobi",
    publicLatitude: -1.2921,
    publicLongitude: 36.8219,
    exactAddress: "Demo address, Kilimani",
    offerings: [
      {
        mode: "SHORT_STAY",
        currency: "KES",
        basePrice: 5000,
        minimumNights: 2,
      },
      {
        mode: "LONG_TERM",
        currency: "KES",
        basePrice: 100000,
        leaseDurationMonths: 12,
      },
    ],
  },
  {
    countryCode: "UG",
    citySlug: "kampala",
    neighborhoodSlug: "kololo",
    slug: "demo-kololo-garden-suite",
    title: "Kololo Garden Suite",
    description:
      "A bright garden suite in a quiet Kampala neighborhood, ready for a longer stay.",
    category: "residential",
    subcategory: "furnished_stay",
    publicLocationLabel: "Kololo, Kampala",
    publicLatitude: 0.3376,
    publicLongitude: 32.5882,
    exactAddress: "Demo address, Kololo",
    offerings: [
      {
        mode: "SHORT_STAY",
        currency: "UGX",
        basePrice: 180000,
        minimumNights: 2,
      },
      {
        mode: "LONG_TERM",
        currency: "UGX",
        basePrice: 2400000,
        leaseDurationMonths: 6,
      },
    ],
  },
];

/** Idempotently creates real, published records for a manual demo environment. */
export async function seedDemo(
  prisma: PrismaClient,
  config: DemoSeedConfig,
): Promise<void> {
  await seed(prisma);

  const kenya = await prisma.country.findUniqueOrThrow({
    where: { code: "KE" },
  });
  const ownerPasswordHash = await AuthService.hashPassword(
    config.ownerPassword,
  );
  const adminPasswordHash = await AuthService.hashPassword(
    config.adminPassword,
  );
  const owner = await prisma.user.upsert({
    where: { email: config.ownerEmail },
    update: {
      passwordHash: ownerPasswordHash,
      firstName: "Demo",
      lastName: "Owner",
      status: "ACTIVE",
      countryId: kenya.id,
      emailVerified: true,
      phoneVerified: true,
      authorizationAttested: true,
    },
    create: {
      email: config.ownerEmail,
      passwordHash: ownerPasswordHash,
      firstName: "Demo",
      lastName: "Owner",
      countryId: kenya.id,
      emailVerified: true,
      phoneVerified: true,
      authorizationAttested: true,
    },
  });
  const admin = await prisma.user.upsert({
    where: { email: config.adminEmail },
    update: {
      passwordHash: adminPasswordHash,
      firstName: "Demo",
      lastName: "Admin",
      status: "ACTIVE",
      countryId: kenya.id,
      emailVerified: true,
    },
    create: {
      email: config.adminEmail,
      passwordHash: adminPasswordHash,
      firstName: "Demo",
      lastName: "Admin",
      countryId: kenya.id,
      emailVerified: true,
    },
  });

  await ensureRole(prisma, owner.id, "OWNER");
  await ensureRole(prisma, admin.id, "ADMIN");
  await ensureTerritory(prisma, admin.id, "KE", "nairobi");
  await ensureTerritory(prisma, admin.id, "UG", "kampala");

  for (const demo of demoProperties) {
    const country = await prisma.country.findUniqueOrThrow({
      where: { code: demo.countryCode },
    });
    const city = await prisma.city.findUniqueOrThrow({
      where: { countryId_slug: { countryId: country.id, slug: demo.citySlug } },
    });
    const neighborhood = await prisma.neighborhood.findUniqueOrThrow({
      where: { cityId_slug: { cityId: city.id, slug: demo.neighborhoodSlug } },
    });
    const property = await prisma.property.upsert({
      where: { slug: demo.slug },
      update: {
        ownerId: owner.id,
        countryId: country.id,
        cityId: city.id,
        neighborhoodId: neighborhood.id,
        title: demo.title,
        description: demo.description,
        category: demo.category,
        subcategory: demo.subcategory,
        publicLocationLabel: demo.publicLocationLabel,
        publicLatitude: demo.publicLatitude,
        publicLongitude: demo.publicLongitude,
        exactAddress: demo.exactAddress,
        exactLatitude: demo.publicLatitude,
        exactLongitude: demo.publicLongitude,
        authorizationAttested: true,
        status: "PUBLISHED",
        verificationValidUntil: new Date(
          Date.now() + 365 * 24 * 60 * 60 * 1000,
        ),
      },
      create: {
        ownerId: owner.id,
        countryId: country.id,
        cityId: city.id,
        neighborhoodId: neighborhood.id,
        title: demo.title,
        slug: demo.slug,
        description: demo.description,
        category: demo.category,
        subcategory: demo.subcategory,
        publicLocationLabel: demo.publicLocationLabel,
        publicLatitude: demo.publicLatitude,
        publicLongitude: demo.publicLongitude,
        exactAddress: demo.exactAddress,
        exactLatitude: demo.publicLatitude,
        exactLongitude: demo.publicLongitude,
        authorizationAttested: true,
        status: "PUBLISHED",
        verificationValidUntil: new Date(
          Date.now() + 365 * 24 * 60 * 60 * 1000,
        ),
      },
    });

    for (const offering of demo.offerings) {
      await prisma.offering.upsert({
        where: {
          propertyId_mode: { propertyId: property.id, mode: offering.mode },
        },
        update: {
          currency: offering.currency,
          basePrice: offering.basePrice,
          negotiable: false,
          minimumNights: offering.minimumNights,
          leaseDurationMonths: offering.leaseDurationMonths,
        },
        create: {
          propertyId: property.id,
          mode: offering.mode,
          currency: offering.currency,
          basePrice: offering.basePrice,
          negotiable: false,
          minimumNights: offering.minimumNights,
          leaseDurationMonths: offering.leaseDurationMonths,
        },
      });
    }
  }
}

async function main() {
  const prisma = new PrismaClient();
  try {
    const config = readDemoConfig();
    await seedDemo(prisma, config);
    console.log(
      JSON.stringify({
        ownerEmail: config.ownerEmail,
        adminEmail: config.adminEmail,
        propertySlugs: demoProperties.map(({ slug }) => slug),
      }),
    );
  } finally {
    await prisma.$disconnect();
  }
}

if (process.argv[1]?.endsWith("/prisma/seed-demo.ts")) {
  void main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
