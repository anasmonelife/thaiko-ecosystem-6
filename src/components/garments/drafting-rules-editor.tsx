import { ArrowDown, ArrowUp, Pencil, Plus, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";

import { Field, SectionCard } from "@/components/garments/field";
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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { bi } from "@/lib/bilingual";
import {
  formatCalculatedValue,
  parseFormula,
  resolveAndEvaluateRules,
  type FormulaVariable,
} from "@/lib/cutting/formula-parser";
import {
  TARGET_DIMENSIONS,
  blankDraftingRule,
  reorderDraftingRules,
  validateDraftingRule,
  type AllowanceUnit,
  type DraftingRule,
  type PatternPiece,
} from "@/lib/cutting/types";
import type { MeasurementPoint } from "@/lib/garment-models";

/** Turns a measurement name like "Shoulder Width" into a formula key like "SHOULDER_WIDTH". */
export function toVariableKey(name: string): string {
  return name
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .replace(/^(\d)/, "M_$1");
}

function defaultSampleValue(name: string): number {
  const n = name.toLowerCase();
  if (n.includes("bust") || n.includes("chest")) return 36;
  if (n.includes("waist")) return 30;
  if (n.includes("hip")) return 38;
  if (n.includes("shoulder")) return 14;
  if (n.includes("length")) return 40;
  if (n.includes("sleeve")) return 16;
  if (n.includes("neck")) return 6;
  if (n.includes("armhole")) return 16;
  if (n.includes("bottom") || n.includes("opening")) return 14;
  return 10;
}

export function DraftingRulesEditor({
  modelId,
  modelVersion,
  pieces,
  measurements,
  rules,
  readOnly,
  defaultUnit,
  onRulesChange,
}: {
  modelId: string;
  modelVersion: number;
  pieces: PatternPiece[];
  measurements: MeasurementPoint[];
  rules: DraftingRule[];
  readOnly: boolean;
  defaultUnit: AllowanceUnit;
  onRulesChange: (next: DraftingRule[]) => void;
}) {
  const [editing, setEditing] = useState<{ rule: DraftingRule; isNew: boolean } | null>(null);
  const [deleting, setDeleting] = useState<DraftingRule | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [sampleInputs, setSampleInputs] = useState<Record<string, number>>(() => {
    const init: Record<string, number> = {};
    for (const m of measurements) {
      const key = toVariableKey(m.name);
      if (key) init[key] = defaultSampleValue(m.name);
    }
    return init;
  });

  const measurementKeys = useMemo(() => {
    const seen = new Set<string>();
    return measurements
      .map((m) => ({
        key: toVariableKey(m.name),
        unit: m.unit,
        labelMl: m.nameMl,
        labelEn: m.name,
      }))
      .filter((item) => {
        if (!item.key || seen.has(item.key)) return false;
        seen.add(item.key);
        return true;
      });
  }, [measurements]);

  const baseVariables = useMemo(() => {
    const vars: Record<string, FormulaVariable> = {};
    for (const item of measurementKeys) {
      vars[item.key] = {
        key: item.key,
        value: sampleInputs[item.key] ?? defaultSampleValue(item.labelEn),
        unit: item.unit,
        labelMl: item.labelMl,
        labelEn: item.labelEn,
      };
    }
    return vars;
  }, [measurementKeys, sampleInputs]);

  const resolvedAll = useMemo(
    () => resolveAndEvaluateRules(rules, baseVariables),
    [rules, baseVariables],
  );

  const previewResolution = useMemo(() => {
    if (!editing) return null;
    const normalizedKey = editing.rule.ruleKey.trim().toUpperCase();
    const draftRule: DraftingRule = {
      ...editing.rule,
      ruleKey: normalizedKey || "DRAFT_RULE",
      isEnabled: true,
    };
    const simulated = editing.isNew
      ? [...rules, draftRule]
      : rules.map((r) => (r.id === editing.rule.id ? draftRule : r));
    return {
      key: draftRule.ruleKey,
      res: resolveAndEvaluateRules(simulated, baseVariables),
    };
  }, [editing, rules, baseVariables]);

  const pieceById = useMemo(() => new Map(pieces.map((p) => [p.id, p])), [pieces]);

  function openNew() {
    const firstPiece = pieces[0];
    if (!firstPiece) return;
    setErrors([]);
    setEditing({
      isNew: true,
      rule: blankDraftingRule(
        modelId,
        modelVersion,
        firstPiece.id,
        () => crypto.randomUUID(),
        rules.length,
        defaultUnit,
      ),
    });
  }

  function openEdit(rule: DraftingRule) {
    setErrors([]);
    setEditing({ isNew: false, rule: { ...rule } });
  }

  function insertVariable(key: string) {
    if (!editing) return;
    const current = editing.rule.expression;
    const sep = current.trim() && !/[\s(+\-*/]$/.test(current) ? " " : "";
    setEditing({
      ...editing,
      rule: { ...editing.rule, expression: `${current}${sep}${key}` },
    });
  }

  function saveRule() {
    if (!editing) return;
    const existingKeys = rules
      .filter((r) => r.id !== editing.rule.id)
      .map((r) => r.ruleKey);

    const issues = validateDraftingRule(editing.rule, existingKeys);
    if (!pieces.some((p) => p.id === editing.rule.pieceId)) {
      issues.push({
        field: "pieceId",
        ml: "പാറ്റേൺ പീസ് തിരഞ്ഞെടുക്കുക",
        en: "Select a pattern piece",
      });
    }

    const parsed = parseFormula(editing.rule.expression);
    if (parsed.error) {
      issues.push({
        field: "expression",
        ml: parsed.error.ml,
        en: parsed.error.en,
      });
    }

    const knownMeasurementKeys = new Set(measurementKeys.map((m) => m.key));
    const derivedKeys = new Set(
      rules
        .filter((r) => r.id !== editing.rule.id)
        .map((r) => r.ruleKey.trim().toUpperCase()),
    );

    const unknownVars = parsed.variables.filter(
      (v) => !knownMeasurementKeys.has(v) && !derivedKeys.has(v),
    );
    if (unknownVars.length > 0) {
      issues.push({
        field: "expression",
        ml: `തിരിച്ചറിയാത്ത അളവ് / വേരിയബിൾ: ${unknownVars.join(", ")}`,
        en: `Unknown variable(s): ${unknownVars.join(", ")}`,
      });
    }

    if (previewResolution) {
      const evalRes = previewResolution.res.ruleResults[previewResolution.key];
      if (evalRes?.error?.code === "circular_dependency") {
        issues.push({
          field: "expression",
          ml: evalRes.error.ml,
          en: evalRes.error.en,
        });
      }
    }

    if (issues.length > 0) {
      setErrors(issues.map((i) => `${i.ml} (${i.en})`));
      return;
    }

    const measurementRefs = parsed.variables.filter((v) => knownMeasurementKeys.has(v));
    const derivedRefs = parsed.variables.filter((v) => derivedKeys.has(v));

    const normalized: DraftingRule = {
      ...editing.rule,
      ruleKey: editing.rule.ruleKey.trim().toUpperCase(),
      nameEn: editing.rule.nameEn.trim(),
      nameMl: editing.rule.nameMl.trim(),
      expression: editing.rule.expression.trim(),
      descriptionEn: editing.rule.descriptionEn.trim(),
      descriptionMl: editing.rule.descriptionMl.trim(),
      measurementRefs,
      derivedRefs,
    };

    const next = editing.isNew
      ? [...rules, normalized]
      : rules.map((r) => (r.id === normalized.id ? normalized : r));

    onRulesChange(next.map((r, index) => ({ ...r, sortOrder: index })));
    setEditing(null);
  }

  return (
    <SectionCard
      title={bi("ഡ്രാഫ്റ്റിംഗ് റൂളുകൾ", "Drafting Rules")}
      subtitle="ഫോർമുലകൾ നിർവചിച്ച് സാമ്പിൾ അളവുകളിൽ തത്സമയം പരിശോധിക്കുക · Define formulas and preview calculations"
    >
      {!readOnly ? (
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" onClick={openNew} disabled={pieces.length === 0}>
            <Plus className="size-4" /> {bi("റൂൾ ചേർക്കുക", "Add Drafting Rule")}
          </Button>
          {pieces.length === 0 ? (
            <span className="text-xs text-muted-foreground">
              {bi(
                "റൂൾ ചേർക്കാൻ ആദ്യം ഒരു പാറ്റേൺ പീസ് ചേർക്കുക.",
                "Add a pattern piece first to attach drafting rules.",
              )}
            </span>
          ) : null}
        </div>
      ) : null}

      {measurementKeys.length > 0 ? (
        <div className="rounded-xl border bg-background p-3">
          <p className="mb-2 text-xs font-medium text-muted-foreground">
            {bi(
              "സാമ്പിൾ അളവുകൾ (പ്രിവ്യൂ കണക്കുകൂട്ടലിനായി)",
              "Sample Measurement Values (for live preview)",
            )}
          </p>
          <div className="grid gap-2 sm:grid-cols-4">
            {measurementKeys.map((m) => (
              <div key={m.key} className="space-y-1">
                <Label htmlFor={`sample-${m.key}`} className="text-xs">
                  <span className="font-mono font-semibold">{m.key}</span> ({m.unit})
                </Label>
                <Input
                  id={`sample-${m.key}`}
                  type="number"
                  step="0.25"
                  className="h-9"
                  value={sampleInputs[m.key] ?? ""}
                  onChange={(e) => {
                    const num = Number(e.target.value);
                    setSampleInputs((prev) => ({
                      ...prev,
                      [m.key]: Number.isFinite(num) ? num : 0,
                    }));
                  }}
                />
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {rules.length === 0 ? (
        <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
          {bi("ഇതുവരെ ഡ്രാഫ്റ്റിംഗ് റൂളുകൾ ചേർത്തിട്ടില്ല.", "No drafting rules added yet.")}
        </p>
      ) : (
        <ul className="space-y-2">
          {rules.map((rule, index) => {
            const piece = pieceById.get(rule.pieceId);
            const result = resolvedAll.ruleResults[rule.ruleKey];
            const dim = TARGET_DIMENSIONS.find((d) => d.id === rule.targetDimension);
            return (
              <li
                key={rule.id}
                className="flex flex-col gap-3 rounded-xl border bg-background p-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-foreground">
                      {rule.nameMl} <span className="text-muted-foreground">· {rule.nameEn}</span>
                    </span>
                    <Badge variant="outline" className="font-mono text-xs">
                      {rule.ruleKey}
                    </Badge>
                    {!rule.isEnabled ? (
                      <Badge variant="secondary" className="text-xs">
                        {bi("നിർജ്ജീവം", "Disabled")}
                      </Badge>
                    ) : null}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {piece ? `${piece.nameMl} (${piece.code})` : bi("പീസ് ലഭ്യമല്ല", "Missing piece")}
                    {" · "}
                    {dim ? `${dim.ml} (${dim.en})` : rule.targetDimension}
                  </p>
                  <p className="font-mono text-xs text-foreground">{rule.expression}</p>
                  {rule.isEnabled && result ? (
                    result.ok && result.value !== null ? (
                      <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                        {bi("സാമ്പിൾ ഫലം", "Preview")}:{" "}
                        {formatCalculatedValue(result.value)} {result.unit}
                      </p>
                    ) : result.error ? (
                      <p className="text-xs font-medium text-destructive">
                        {result.error.ml} ({result.error.en})
                      </p>
                    ) : null
                  ) : null}
                </div>

                {!readOnly ? (
                  <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                    <Switch
                      checked={rule.isEnabled}
                      aria-label="Toggle rule"
                      onCheckedChange={(checked) =>
                        onRulesChange(
                          rules.map((r) => (r.id === rule.id ? { ...r, isEnabled: checked } : r)),
                        )
                      }
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      disabled={index === 0}
                      aria-label="Move rule up"
                      onClick={() => onRulesChange(reorderDraftingRules(rules, index, index - 1))}
                    >
                      <ArrowUp className="size-4" />
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      disabled={index === rules.length - 1}
                      aria-label="Move rule down"
                      onClick={() => onRulesChange(reorderDraftingRules(rules, index, index + 1))}
                    >
                      <ArrowDown className="size-4" />
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      aria-label="Edit rule"
                      onClick={() => openEdit(rule)}
                    >
                      <Pencil className="size-4" />
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      aria-label="Delete rule"
                      onClick={() => setDeleting(rule)}
                    >
                      <Trash2 className="size-4 text-destructive" />
                    </Button>
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}

      <Dialog open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>
              {editing?.isNew
                ? bi("പുതിയ ഡ്രാഫ്റ്റിംഗ് റൂൾ", "New Drafting Rule")
                : bi("ഡ്രാഫ്റ്റിംഗ് റൂൾ തിരുത്തുക", "Edit Drafting Rule")}
            </DialogTitle>
          </DialogHeader>
          {editing ? (
            <div className="space-y-3">
              {errors.length > 0 ? (
                <ul className="list-disc rounded-lg border border-destructive/40 bg-destructive/5 py-2 pl-6 pr-3 text-sm text-destructive">
                  {errors.map((err) => (
                    <li key={err}>{err}</li>
                  ))}
                </ul>
              ) : null}

              <div className="grid gap-3 sm:grid-cols-2">
                <Field label={bi("റൂൾ കോഡ്", "Rule Key")} htmlFor="rule-key">
                  <Input
                    id="rule-key"
                    className="h-10 font-mono uppercase"
                    placeholder="FRONT_WIDTH"
                    value={editing.rule.ruleKey}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        rule: { ...editing.rule, ruleKey: e.target.value },
                      })
                    }
                  />
                </Field>
                <Field label={bi("പാറ്റേൺ പീസ്", "Pattern Piece")} htmlFor="rule-piece">
                  <Select
                    value={editing.rule.pieceId}
                    onValueChange={(value) =>
                      setEditing({ ...editing, rule: { ...editing.rule, pieceId: value } })
                    }
                  >
                    <SelectTrigger id="rule-piece" className="h-10">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {pieces.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.nameMl} · {p.code}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                <Field label={bi("മലയാളം പേര്", "Malayalam Name")} htmlFor="rule-ml">
                  <Input
                    id="rule-ml"
                    className="h-10"
                    value={editing.rule.nameMl}
                    onChange={(e) =>
                      setEditing({ ...editing, rule: { ...editing.rule, nameMl: e.target.value } })
                    }
                  />
                </Field>
                <Field label={bi("ഇംഗ്ലീഷ് പേര്", "English Name")} htmlFor="rule-en">
                  <Input
                    id="rule-en"
                    className="h-10"
                    value={editing.rule.nameEn}
                    onChange={(e) =>
                      setEditing({ ...editing, rule: { ...editing.rule, nameEn: e.target.value } })
                    }
                  />
                </Field>
                <Field label={bi("ടാർഗെറ്റ് അളവ്", "Target Dimension")} htmlFor="rule-target">
                  <Select
                    value={editing.rule.targetDimension}
                    onValueChange={(value) =>
                      setEditing({
                        ...editing,
                        rule: { ...editing.rule, targetDimension: value },
                      })
                    }
                  >
                    <SelectTrigger id="rule-target" className="h-10">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {TARGET_DIMENSIONS.map((d) => (
                        <SelectItem key={d.id} value={d.id}>
                          {d.ml} · {d.en}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                <Field label={bi("യൂണിറ്റ്", "Unit")} htmlFor="rule-unit">
                  <Select
                    value={editing.rule.unit}
                    onValueChange={(value) =>
                      setEditing({
                        ...editing,
                        rule: { ...editing.rule, unit: value as AllowanceUnit },
                      })
                    }
                  >
                    <SelectTrigger id="rule-unit" className="h-10">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="inch">Inch (ഇഞ്ച്)</SelectItem>
                      <SelectItem value="cm">CM (സെന്റീമീറ്റർ)</SelectItem>
                    </SelectContent>
                  </Select>
                </Field>
              </div>

              <div className="space-y-1.5">
                <Label>{bi("വേരിയബിൾ ചേർക്കുക", "Insert Variable")}</Label>
                <div className="flex flex-wrap gap-1.5">
                  {measurementKeys.map((m) => (
                    <Button
                      key={m.key}
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-7 font-mono text-xs"
                      onClick={() => insertVariable(m.key)}
                    >
                      {m.key}
                    </Button>
                  ))}
                  {rules
                    .filter((r) => r.id !== editing.rule.id && r.isEnabled)
                    .map((r) => (
                      <Button
                        key={r.id}
                        type="button"
                        variant="secondary"
                        size="sm"
                        className="h-7 font-mono text-xs"
                        onClick={() => insertVariable(r.ruleKey)}
                      >
                        {r.ruleKey}
                      </Button>
                    ))}
                </div>
              </div>

              <Field label={bi("ഫോർമുല", "Formula Expression")} htmlFor="rule-expr">
                <Textarea
                  id="rule-expr"
                  rows={2}
                  className="font-mono"
                  placeholder="(BUST / 4) + 1.5"
                  value={editing.rule.expression}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      rule: { ...editing.rule, expression: e.target.value },
                    })
                  }
                />
              </Field>

              {previewResolution ? (
                <div className="rounded-lg border bg-muted/40 p-3 text-sm">
                  {(() => {
                    const res = previewResolution.res.ruleResults[previewResolution.key];
                    if (!res) return null;
                    if (res.ok && res.value !== null) {
                      return (
                        <p className="font-medium text-emerald-700 dark:text-emerald-400">
                          {bi("സാമ്പിൾ ഫലം", "Live Preview")}:{" "}
                          {formatCalculatedValue(res.value)} {res.unit}
                        </p>
                      );
                    }
                    if (res.error) {
                      return (
                        <p className="font-medium text-destructive">
                          {res.error.ml} ({res.error.en})
                        </p>
                      );
                    }
                    return null;
                  })()}
                </div>
              ) : null}

              <div className="grid gap-3 sm:grid-cols-2">
                <Field label={bi("വിവരണം (മലയാളം)", "Description (Malayalam)")} htmlFor="rule-desc-ml">
                  <Input
                    id="rule-desc-ml"
                    className="h-10"
                    value={editing.rule.descriptionMl}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        rule: { ...editing.rule, descriptionMl: e.target.value },
                      })
                    }
                  />
                </Field>
                <Field label={bi("വിവരണം (ഇംഗ്ലീഷ്)", "Description (English)")} htmlFor="rule-desc-en">
                  <Input
                    id="rule-desc-en"
                    className="h-10"
                    value={editing.rule.descriptionEn}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        rule: { ...editing.rule, descriptionEn: e.target.value },
                      })
                    }
                  />
                </Field>
              </div>
            </div>
          ) : null}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setEditing(null)}>
              {bi("റദ്ദാക്കുക", "Cancel")}
            </Button>
            <Button type="button" onClick={saveRule}>
              {bi("സേവ് ചെയ്യുക", "Save Rule")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleting !== null} onOpenChange={(open) => !open && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {bi("ഡ്രാഫ്റ്റിംഗ് റൂൾ ഒഴിവാക്കണോ?", "Delete drafting rule?")}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {deleting ? `${deleting.nameMl} (${deleting.ruleKey})` : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{bi("വേണ്ട", "Cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (deleting) {
                  onRulesChange(
                    rules
                      .filter((r) => r.id !== deleting.id)
                      .map((r, index) => ({ ...r, sortOrder: index })),
                  );
                }
                setDeleting(null);
              }}
            >
              {bi("ഒഴിവാക്കുക", "Delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </SectionCard>
  );
}
