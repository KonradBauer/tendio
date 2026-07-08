import { db } from "./index";
import { companyProfile } from "./schema";

async function seed() {
  const existing = await db.select().from(companyProfile).limit(1);
  if (existing.length > 0) {
    console.log("Profil już istnieje, pomijam seed.");
    return;
  }

  await db.insert(companyProfile).values({
    name: "Nexor Sp. z o.o.",
    industry: "Instalacje elektryczne i fotowoltaika (OZE)",
    keywords: [
      "fotowoltaika",
      "instalacja elektryczna",
      "panele PV",
      "pompa ciepła",
      "oświetlenie",
      "przyłącze",
    ],
    cpvCodes: ["09331200", "45311000", "45315300", "09332000"],
    provinces: [
      "wielkopolskie",
      "lubuskie",
      "zachodniopomorskie",
      "pomorskie",
      "kujawsko-pomorskie",
      "łódzkie",
      "dolnośląskie",
      "opolskie",
    ],
    budgetMin: 50000,
    budgetMax: 2000000,
  });

  console.log("Profil Nexor Sp. z o.o. zapisany.");
}

seed()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
