import { NextRequest, NextResponse } from "next/server";
import { getPrisma } from "@/lib/db";
import { auth } from "@/lib/auth";
import { createListingSchema } from "@/lib/validations/listing";
import { nearestMetro } from "@/lib/metro";

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (session.user.role !== "OWNER") {
      return NextResponse.json({ error: "Only owners can create listings" }, { status: 403 });
    }

    const parsed = createListingSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten().fieldErrors }, { status: 400 });
    }

    const d = parsed.data;
    const metro = nearestMetro(d.longitude, d.latitude);
    const prisma = await getPrisma();

    const rows = await prisma.$queryRawUnsafe<{ id: string }[]>(
      `INSERT INTO listings (
        "id", "title", "description", "rent", "deposit", "maintenance",
        "propertyType", "furnishing", "bedrooms", "bathrooms", "floor", "totalFloors",
        "area", "amenities", "availableFrom", "address", "location", "images",
        "nearestMetroName", "nearestMetroDistance", "nearestMetroWalkTime",
        "userId", "allows", "pgGender", "waterSource", "powerBackup", "createdAt", "updatedAt"
       ) VALUES (
        gen_random_uuid(), $1, $2, $3, $4, $5,
        $6::"PropertyType", $7::"FurnishingStatus", $8, $9, $10, $11,
        $12, $13, $14, $15, ST_SetSRID(ST_MakePoint($16, $17), 4326)::geography, $18,
        $19, $20, $21,
        $22, $23, $24, $25, $26, NOW(), NOW()
       )
       RETURNING "id"`,
      d.title,
      d.description,
      d.rent,
      d.deposit ?? null,
      d.maintenance ?? null,
      d.propertyType,
      d.furnishing,
      d.propertyType === "FLAT" ? d.bedrooms ?? null : null,
      d.bathrooms ?? null,
      d.floor ?? null,
      d.totalFloors ?? null,
      d.area ?? null,
      d.amenities,
      d.availableFrom ? new Date(d.availableFrom) : null,
      d.address,
      d.longitude,
      d.latitude,
      d.images,
      metro.station.name,
      metro.distance,
      metro.walkMinutes,
      session.user.id,
      d.allows,
      d.propertyType === "PG" ? d.pgGender ?? null : null,
      d.waterSource ?? null,
      d.powerBackup ?? null,
    );

    return NextResponse.json({ id: rows[0].id }, { status: 201 });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
