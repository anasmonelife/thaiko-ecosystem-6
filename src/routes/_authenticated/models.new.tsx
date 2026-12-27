import { createFileRoute, redirect } from "@tanstack/react-router";
import { useState } from "react";

import { ModelWizard } from "@/components/garments/model-wizard";
import {
  blankModel,
  canManageGarmentModels,
  canPublishGarmentModels,
} from "@/lib/garment-models";
import { getGarmentModels } from "@/lib/garment-store";
import { pageMeta } from "@/lib/head";

export const Route = createFileRoute("/_authenticated/models/new")({
  beforeLoad: ({ context }) => {
    if (!canManageGarmentModels(context.me.roles)) throw redirect({ to: "/dashboard" });
  },
  head: () => ({
    meta: pageMeta(
      "പുതിയ മോഡൽ (New Garment Model) – THAIKO",
      "Create a garment model with its design, measurement template and stitching instructions.",
    ),
  }),
  component: NewModelPage,
});

function NewModelPage() {
  const { me } = Route.useRouteContext();
  const [initial] = useState(() =>
    blankModel(
      getGarmentModels().map((model) => model.code),
      new Date().toISOString(),
      () => crypto.randomUUID(),
    ),
  );
  return (
    <ModelWizard
      initial={initial}
      isNew
      publisher={me.fullName || me.email}
      canPublish={canPublishGarmentModels(me.roles)}
    />
  );
}
