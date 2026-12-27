import { createFileRoute, Link, redirect } from "@tanstack/react-router";

import { ModelWizard } from "@/components/garments/model-wizard";
import { Button } from "@/components/ui/button";
import { bi } from "@/lib/bilingual";
import { canManageGarmentModels, canPublishGarmentModels } from "@/lib/garment-models";
import { useGarmentModels } from "@/lib/garment-store";
import { pageMeta } from "@/lib/head";

export const Route = createFileRoute("/_authenticated/models/$modelId")({
  beforeLoad: ({ context }) => {
    if (!canManageGarmentModels(context.me.roles)) throw redirect({ to: "/dashboard" });
  },
  head: () => ({
    meta: pageMeta(
      "മോഡൽ തിരുത്തുക (Edit Garment Model) – THAIKO",
      "Edit a garment model's design, measurement template and stitching instructions.",
    ),
  }),
  component: EditModelPage,
});

function EditModelPage() {
  const { modelId } = Route.useParams();
  const { me } = Route.useRouteContext();
  const model = useGarmentModels().find((item) => item.id === modelId);

  if (!model) {
    return (
      <div className="rounded-2xl border bg-card p-6 text-center">
        <p className="text-lg font-semibold text-foreground">ഈ മോഡൽ കണ്ടെത്താനായില്ല</p>
        <p className="text-sm text-muted-foreground">This garment model was not found.</p>
        <Button asChild className="mt-4">
          <Link to="/models">{bi("മോഡലുകളിലേക്ക് മടങ്ങുക", "Back to Garment Models")}</Link>
        </Button>
      </div>
    );
  }

  return (
    <ModelWizard
      key={model.id}
      initial={model}
      isNew={false}
      publisher={me.fullName || me.email}
      canPublish={canPublishGarmentModels(me.roles)}
    />
  );
}
