// Sample garment models shown until real ones are created. Replace with database rows later.
import aLine from "@/assets/garments/churidar-aline.jpg.asset.json";
import anarkali from "@/assets/garments/churidar-anarkali.jpg.asset.json";
import straight from "@/assets/garments/churidar-straight.jpg.asset.json";
import princess from "@/assets/garments/kurti-princess.jpg.asset.json";

import {
  blankProduction,
  churidarMeasurementTemplate,
  type CategoryId,
  type DesignPart,
  type GarmentModel,
  type ModelStatus,
  type Production,
  type VersionEntry,
} from "./garment-models";

type Sample = {
  id: string;
  code: string;
  name: string;
  category: CategoryId;
  description: string;
  image: string;
  design: [neck: string, sleeve: string, body: string, bottom: string];
  fabric: string;
  lining: string;
  status: ModelStatus;
  publishedVersion: number;
  history: VersionEntry[];
  updatedAt: string;
};

const SAMPLES: Sample[] = [
  {
    id: "sample-straight-churidar",
    code: "THK-CHU-0001",
    name: "Classic Straight Cut Churidar",
    category: "churidar",
    description:
      "Everyday straight cut churidar with a round neck and 3/4 sleeves. Comfortable fit for office and college wear.",
    image: straight.url,
    design: ["Round Neck", "3/4 Sleeve", "Straight Cut", "Churidar Pant"],
    fabric: "Cotton silk",
    lining: "",
    status: "published",
    publishedVersion: 2,
    history: [
      { version: 1, date: "2026-10-04T09:30:00.000Z", by: "Anjali K", note: "First published version" },
      {
        version: 2,
        date: "2026-12-12T11:15:00.000Z",
        by: "Anjali K",
        note: "Added Back Neck Depth as an optional measurement",
      },
    ],
    updatedAt: "2026-12-12T11:15:00.000Z",
  },
  {
    id: "sample-anarkali-churidar",
    code: "THK-CHU-0002",
    name: "Festive Anarkali Churidar",
    category: "churidar",
    description:
      "Flared anarkali with a V neck, full sleeves and a gold border. Made for weddings and festival orders.",
    image: anarkali.url,
    design: ["V Neck", "Full Sleeve", "Anarkali", "Churidar Pant"],
    fabric: "Georgette",
    lining: "Cotton lining",
    status: "published",
    publishedVersion: 1,
    history: [
      { version: 1, date: "2026-11-20T08:00:00.000Z", by: "Fathima P", note: "First published version" },
    ],
    updatedAt: "2026-11-20T08:00:00.000Z",
  },
  {
    id: "sample-aline-churidar",
    code: "THK-CHU-0003",
    name: "A-Line Cotton Churidar with Palazzo",
    category: "churidar",
    description:
      "Light A-line cotton top with a boat neck and short sleeves, paired with a palazzo bottom for summer.",
    image: aLine.url,
    design: ["Boat Neck", "Short Sleeve", "A-Line", "Palazzo"],
    fabric: "Pure cotton",
    lining: "",
    status: "pending_approval",
    publishedVersion: 0,
    history: [],
    updatedAt: "2026-12-21T14:40:00.000Z",
  },
  {
    id: "sample-princess-kurti",
    code: "THK-KUR-0001",
    name: "Princess Cut Printed Kurti",
    category: "kurti",
    description: "Knee-length princess cut kurti with a square neck and bell sleeves.",
    image: princess.url,
    design: ["Square Neck", "Bell Sleeve", "Princess Cut", ""],
    fabric: "Printed cotton",
    lining: "",
    status: "draft",
    publishedVersion: 0,
    history: [],
    updatedAt: "2026-12-24T10:05:00.000Z",
  },
];

const PART_KEYS = ["neck", "sleeve", "body", "bottom"] as const;

function sampleProduction(sample: Sample): Production {
  const production = blankProduction();
  production.fabric = {
    mainFabric: sample.fabric,
    liningRequired: sample.lining !== "",
    liningType: sample.lining,
    fabricDirection: "Cut along the straight grain (lengthwise)",
    notes: "Pre-wash cotton fabrics before cutting to avoid shrinkage.",
  };
  production.cutting = {
    notes: "Mark all pieces with tailor's chalk before cutting.",
    seamAllowance: "1 inch on sides, 0.5 inch on neck and armhole",
    special: "Match the border or print at the centre front.",
  };
  production.stitching = {
    neckFinishing: "Piping with matching facing",
    sleeveFinishing: "Folded hem, 1 inch",
    sideStitching: "Overlock, then plain seam with side slits",
    bottomFinishing: "Double-fold hem",
    special: "Press every seam before final finishing.",
  };
  return production;
}

export function sampleModels(): GarmentModel[] {
  return SAMPLES.map((sample) => {
    let counter = 0;
    const designParts: DesignPart[] = PART_KEYS.map((key, index) => {
      const designType = sample.design[index] ?? "";
      return { key, designType, designName: designType, referenceImage: "", description: "", notes: "" };
    });
    return {
      id: sample.id,
      code: sample.code,
      name: sample.name,
      category: sample.category,
      description: sample.description,
      gender: "women",
      ageGroup: "adult",
      images: { main: sample.image, front: "", back: "", side: "" },
      technicalSketch: "",
      designParts,
      measurements: churidarMeasurementTemplate(() => `${sample.id}-mp-${++counter}`).filter(
        (point) => sample.category === "churidar" || !point.name.startsWith("Bottom"),
      ),
      production: sampleProduction(sample),
      status: sample.status,
      publishedVersion: sample.publishedVersion,
      history: sample.history,
      createdAt: sample.history[0]?.date ?? sample.updatedAt,
      updatedAt: sample.updatedAt,
    };
  });
}
