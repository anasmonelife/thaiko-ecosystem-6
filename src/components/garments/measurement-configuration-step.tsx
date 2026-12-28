import { ArrowDown, ArrowUp, Eye, GripVertical, ImageIcon, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";

import { MeasurementChecklist } from "@/components/garments/measurement-checklist";
import { MeasurementPointEditor } from "@/components/garments/measurement-point-editor";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { bi } from "@/lib/bilingual";
import {
  blankMeasurementPoint,
  churidarMeasurementTemplate,
  moveItem,
  type GarmentModel,
  type MeasurementPoint,
  type MeasurementUnit,
} from "@/lib/garment-models";
import { cn } from "@/lib/utils";

type Editing = { point: MeasurementPoint; isNew: boolean };

export function MeasurementConfigurationStep({
  model,
  onChange,
}: {
  model: GarmentModel;
  onChange: (model: GarmentModel) => void;
}) {
  const points = model.measurements;
  const [editing, setEditing] = useState<Editing | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [deleting, setDeleting] = useState<MeasurementPoint | null>(null);
  const setPoints = (measurements: MeasurementPoint[]) => onChange({ ...model, measurements });
  const patchPoint = (id: string, patch: Partial<MeasurementPoint>) =>
    setPoints(points.map((point) => (point.id === id ? { ...point, ...patch } : point)));
  const requiredCount = points.filter((point) => point.required).length;

  function savePoint(point: MeasurementPoint) {
    setPoints(
      points.some((item) => item.id === point.id)
        ? points.map((item) => (item.id === point.id ? point : item))
        : [...points, point],
    );
    setEditing(null);
  }

  function dropOn(index: number) {
    if (dragIndex !== null) setPoints(moveItem(points, dragIndex, index));
    setDragIndex(null);
  }

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border bg-card p-4 shadow-xs md:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <h3 className="text-lg font-semibold text-foreground">
              {bi("അളവുകളുടെ ടെംപ്ലേറ്റ്", "Measurement Template")}
            </h3>
            <p className="text-sm text-muted-foreground">
              ഈ മോഡലിന് മാത്രമുള്ള അളവുകൾ. ചേർക്കാം, തിരുത്താം, ക്രമം മാറ്റാം · This model's own
              measurement points.
            </p>
            <p className="mt-1 text-sm font-medium text-foreground" aria-live="polite">
              {points.length} അളവുകൾ · {requiredCount} നിർബന്ധം (Required) ·{" "}
              {points.length - requiredCount} ഐച്ഛികം (Optional)
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            <Button type="button" variant="outline" onClick={() => setPreviewOpen(true)}>
              <Eye /> {bi("പ്രിവ്യൂ", "Preview instructions")}
            </Button>
            <Button
              type="button"
              onClick={() =>
                setEditing({ point: blankMeasurementPoint(() => crypto.randomUUID()), isNew: true })
              }
            >
              <Plus /> {bi("അളവ് ചേർക്കുക", "Add Measurement Point")}
            </Button>
          </div>
        </div>

        {points.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed p-6 text-center">
            <p className="text-muted-foreground">അളവുകൾ ചേർത്തിട്ടില്ല · No measurement points yet</p>
            <Button
              type="button"
              variant="outline"
              className="mt-3"
              onClick={() => setPoints(churidarMeasurementTemplate(() => crypto.randomUUID()))}
            >
              {bi("ചുരിദാർ സാമ്പിൾ അളവുകൾ ചേർക്കുക", "Load Churidar sample points")}
            </Button>
          </div>
              ) : (
          <>
            <div className="mt-4 hidden overflow-x-auto rounded-xl border md:block">

          
            <table className="w-full min-w-[60rem] text-left text-sm">
              <caption className="sr-only">Measurement points</caption>
              <thead className="bg-muted text-xs text-muted-foreground">
                <tr>
                  <th scope="col" className="px-2 py-2.5 font-semibold">
                    {bi("ക്രമം", "Sequence")}
                  </th>
                  <th scope="col" className="px-2 py-2.5 font-semibold">
                    Measurement Name
                  </th>
                  <th scope="col" className="px-2 py-2.5 font-semibold">
                    മലയാളം പേര്
                  </th>
                  <th scope="col" className="px-2 py-2.5 font-semibold">
                    Body Area
                  </th>
                  <th scope="col" className="px-2 py-2.5 font-semibold">
                    Unit
                  </th>
                  <th scope="col" className="px-2 py-2.5 font-semibold">
                    {bi("നിർബന്ധം", "Required")}
                  </th>
                  <th scope="col" className="px-2 py-2.5 font-semibold">
                    Instruction
                  </th>
                  <th scope="col" className="px-2 py-2.5 font-semibold">
                    Image
                  </th>
                  <th scope="col" className="px-2 py-2.5 font-semibold">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody>
                {points.map((point, index) => (
                  <tr
                    key={point.id}
                    draggable
                    onDragStart={() => setDragIndex(index)}
                    onDragEnd={() => setDragIndex(null)}
                    onDragOver={(event) => event.preventDefault()}
                    onDrop={() => dropOn(index)}
                    className={cn(
                      "border-t bg-card align-middle",
                      dragIndex === index && "opacity-50",
                    )}
                  >
                    <td className="px-2 py-2">
                      <div className="flex items-center gap-1">
                        <GripVertical
                          className="size-4 shrink-0 cursor-grab text-muted-foreground"
                          aria-hidden
                        />
                        <span className="w-5 text-center font-semibold">{index + 1}</span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          disabled={index === 0}
                          aria-label={`Move ${point.name} up`}
                          onClick={() => setPoints(moveItem(points, index, index - 1))}
                        >
                          <ArrowUp />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          disabled={index === points.length - 1}
                          aria-label={`Move ${point.name} down`}
                          onClick={() => setPoints(moveItem(points, index, index + 1))}
                        >
                          <ArrowDown />
                        </Button>
                      </div>
                    </td>
                    <th scope="row" className="px-2 py-2 font-semibold text-foreground">
                      {point.name || "—"}
                    </th>
                    <td className="px-2 py-2">{point.nameMl || "—"}</td>
                    <td className="px-2 py-2 text-muted-foreground">{point.bodyArea}</td>
                    <td className="px-2 py-2">
                      <Select
                        value={point.unit}
                        onValueChange={(unit) => patchPoint(point.id, { unit: unit as MeasurementUnit })}
                      >
                        <SelectTrigger className="h-8 w-20" aria-label={`${point.name} unit`}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="inch">inch</SelectItem>
                          <SelectItem value="cm">cm</SelectItem>
                        </SelectContent>
                      </Select>
                    </td>
                    <td className="px-2 py-2">
                      <div className="flex items-center gap-2">
                        <Switch
                          checked={point.required}
                          aria-label={`${point.name} required`}
                          onCheckedChange={(required) => patchPoint(point.id, { required })}
                        />
                        <span className="text-xs text-muted-foreground">
                          {point.required ? "Required" : "Optional"}
                        </span>
                      </div>
                    </td>
                    <td className="max-w-56 px-2 py-2 text-xs text-muted-foreground">
                      <span className="line-clamp-2">
                        {point.instructionMl || point.instructionEn || "—"}
                      </span>
                    </td>
                    <td className="px-2 py-2">
                      {point.referenceImage ? (
                        <img
                          src={point.referenceImage}
                          alt={`${point.name} reference`}
                          className="size-10 rounded-md border object-cover"
                        />
                      ) : (
                        <ImageIcon className="size-5 text-muted-foreground/50" aria-label="No image" />
                      )}
                    </td>
                    <td className="px-2 py-2">
                      <div className="flex gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Edit ${point.name}`}
                          onClick={() => setEditing({ point, isNew: false })}
                        >
                          <Pencil />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Delete ${point.name}`}
                          onClick={() => setDeleting(point)}
                        >
                          <Trash2 className="text-destructive" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
                       </table>
          </div>
                  <ul className="mt-4 space-y-3 md:hidden" aria-label="Measurement points">
            {points.map((point, index) => (
              <li key={point.id} className="space-y-3 rounded-xl border bg-card p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-muted-foreground">
                      #{index + 1} · {point.bodyArea}
                    </p>
                    <p className="font-semibold text-foreground">{point.name || "—"}</p>
                    <p className="text-sm text-muted-foreground">{point.nameMl || "—"}</p>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      disabled={index === 0}
                      aria-label={`Move ${point.name} up`}
                      onClick={() => setPoints(moveItem(points, index, index - 1))}
                    >
                      <ArrowUp />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      disabled={index === points.length - 1}
                      aria-label={`Move ${point.name} down`}
                      onClick={() => setPoints(moveItem(points, index, index + 1))}
                    >
                      <ArrowDown />
                    </Button>
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <Select
                    value={point.unit}
                    onValueChange={(unit) => patchPoint(point.id, { unit: unit as MeasurementUnit })}
                  >
                    <SelectTrigger className="h-9 w-24" aria-label={`${point.name} unit`}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="inch">inch</SelectItem>
                      <SelectItem value="cm">cm</SelectItem>
                    </SelectContent>
                  </Select>
                  <div className="flex items-center gap-2">
                    <Switch
                      checked={point.required}
                      aria-label={`${point.name} required`}
                      onCheckedChange={(required) => patchPoint(point.id, { required })}
                    />
                    <span className="text-xs text-muted-foreground">
                      {point.required ? "Required" : "Optional"}
                    </span>
                  </div>
                  <div className="flex gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Edit ${point.name}`}
                      onClick={() => setEditing({ point, isNew: false })}
                    >
                      <Pencil />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Delete ${point.name}`}
                      onClick={() => setDeleting(point)}
                    >
                      <Trash2 className="text-destructive" />
                    </Button>
                  </div>
                </div>
              </li>
            ))}
          </ul>

          </>
        )}

        {points.length > 0 ? (
          <p className="mt-2 text-xs text-muted-foreground">
            വരി വലിച്ചോ അമ്പടയാളം അമർത്തിയോ ക്രമം മാറ്റാം · Drag a row or use the arrows to reorder.
          </p>
        ) : null}
      </section>

      {editing ? (
        <MeasurementPointEditor
          key={editing.point.id}
          point={editing.point}
          isNew={editing.isNew}
          onSave={savePoint}
          onClose={() => setEditing(null)}
        />
      ) : null}

      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>അളവ് നിർദ്ദേശങ്ങൾ</DialogTitle>
            <DialogDescription>Measurement instructions preview</DialogDescription>
          </DialogHeader>
          <MeasurementChecklist points={points} />
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleting !== null} onOpenChange={(open) => !open && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{bi("ഈ അളവ് നീക്കണോ?", "Delete this measurement point?")}</AlertDialogTitle>
            <AlertDialogDescription>
              {deleting?.nameMl || deleting?.name} ({deleting?.name}) ഈ മോഡലിൽ നിന്ന് നീക്കം ചെയ്യപ്പെടും ·
              This point will be removed from this model.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{bi("വേണ്ട", "Cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (deleting) setPoints(points.filter((item) => item.id !== deleting.id));
                setDeleting(null);
              }}
            >
              {bi("നീക്കുക", "Delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
            

  );
}

