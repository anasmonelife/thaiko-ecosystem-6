import type { AllowanceUnit, DraftingRule } from "./types";

export const INCH_TO_CM = 2.54;

export interface FormulaError {
  code:
    | "empty"
    | "invalid_char"
    | "unexpected_token"
    | "unclosed_paren"
    | "invalid_number"
    | "division_by_zero"
    | "missing_variable"
    | "invalid_unit"
    | "circular_dependency"
    | "unknown_variable";
  ml: string;
  en: string;
  detail?: string;
}

export interface FormulaVariable {
  /** Machine identifier used inside formulas, e.g. BUST or pt_bust. */
  key: string;
  value: number;
  unit: AllowanceUnit | "unitless";
  labelMl?: string;
  labelEn?: string;
}

export type TokenType =
  | "number"
  | "ident"
  | "plus"
  | "minus"
  | "star"
  | "slash"
  | "percent"
  | "lparen"
  | "rparen"
  | "eof";

export interface Token {
  type: TokenType;
  value: string;
  pos: number;
}

export type AstNode =
  | { kind: "number"; value: number }
  | { kind: "variable"; name: string }
  | { kind: "unary"; op: "-" | "+"; operand: AstNode }
  | { kind: "percent"; operand: AstNode }
  | { kind: "binary"; op: "+" | "-" | "*" | "/"; left: AstNode; right: AstNode };

export function isValidUnit(unit: string): unit is AllowanceUnit {
  return unit === "inch" || unit === "cm";
}

export function convertUnit(
  value: number,
  from: AllowanceUnit,
  to: AllowanceUnit,
): number {
  if (!isValidUnit(from) || !isValidUnit(to)) {
    throw new Error(`Invalid unit conversion: ${String(from)} -> ${String(to)}`);
  }
  if (from === to) return value;
  return from === "inch" ? value * INCH_TO_CM : value / INCH_TO_CM;
}

/** Round only for UI display, never during intermediate evaluation. */
export function formatCalculatedValue(value: number, decimals = 2): string {
  if (!Number.isFinite(value)) return "—";
  const rounded = Number(value.toFixed(decimals));
  return Object.is(rounded, -0) ? "0" : String(rounded);
}

export function tokenizeFormula(
  expression: string,
): { tokens: Token[]; error?: FormulaError } {
  const tokens: Token[] = [];
  let i = 0;

  while (i < expression.length) {
    const ch = expression[i];
    if (ch === undefined) break;

    if (/\s/.test(ch)) {
      i += 1;
      continue;
    }

    if (/[0-9.]/.test(ch)) {
      const start = i;
      let dotCount = 0;
      while (i < expression.length) {
        const cur = expression[i];
        if (cur === undefined) break;
        if (cur === ".") {
          dotCount += 1;
          i += 1;
        } else if (/[0-9]/.test(cur)) {
          i += 1;
        } else {
          break;
        }
      }
      const raw = expression.slice(start, i);
      if (dotCount > 1 || raw === "." || !Number.isFinite(Number(raw))) {
        return {
          tokens: [],
          error: {
            code: "invalid_number",
            ml: `തെറ്റായ സംഖ്യ: "${raw}"`,
            en: `Invalid number: "${raw}"`,
            detail: raw,
          },
        };
      }
      tokens.push({ type: "number", value: raw, pos: start });
      continue;
    }

    if (/[A-Za-z_]/.test(ch)) {
      const start = i;
      while (i < expression.length) {
        const cur = expression[i];
        if (cur === undefined || !/[A-Za-z0-9_]/.test(cur)) break;
        i += 1;
      }
      tokens.push({ type: "ident", value: expression.slice(start, i), pos: start });
      continue;
    }

    const singleMap: Record<string, TokenType> = {
      "+": "plus",
      "-": "minus",
      "*": "star",
      "/": "slash",
      "%": "percent",
      "(": "lparen",
      ")": "rparen",
    };

    const mapped = singleMap[ch];
    if (mapped) {
      tokens.push({ type: mapped, value: ch, pos: i });
      i += 1;
      continue;
    }

    return {
      tokens: [],
      error: {
        code: "invalid_char",
        ml: `അനുവദനീയമല്ലാത്ത ചിഹ്നം: "${ch}"`,
        en: `Unsupported character: "${ch}"`,
        detail: ch,
      },
    };
  }

  tokens.push({ type: "eof", value: "", pos: expression.length });
  return { tokens };
}

export function parseFormula(
  expression: string,
): { ast: AstNode | null; variables: string[]; error?: FormulaError } {
  const trimmed = expression.trim();
  if (!trimmed) {
    return {
      ast: null,
      variables: [],
      error: {
        code: "empty",
        ml: "ഫോർമുല നൽകുക",
        en: "Enter a formula expression",
      },
    };
  }

  const lexed = tokenizeFormula(trimmed);
  if (lexed.error) return { ast: null, variables: [], error: lexed.error };

  const tokens = lexed.tokens;
  let pos = 0;
  const vars = new Set<string>();

  const peek = (): Token => tokens[pos] ?? { type: "eof", value: "", pos: trimmed.length };
  const consume = (): Token => {
    const t = peek();
    pos += 1;
    return t;
  };

  function parseExpression(): { node: AstNode | null; error?: FormulaError } {
    const leftRes = parseTerm();
    if (leftRes.error || !leftRes.node) return leftRes;
    let node = leftRes.node;

    while (peek().type === "plus" || peek().type === "minus") {
      const opTok = consume();
      const rightRes = parseTerm();
      if (rightRes.error || !rightRes.node) return rightRes;
      node = {
        kind: "binary",
        op: opTok.type === "plus" ? "+" : "-",
        left: node,
        right: rightRes.node,
      };
    }

    return { node };
  }

  function parseTerm(): { node: AstNode | null; error?: FormulaError } {
    const leftRes = parseUnary();
    if (leftRes.error || !leftRes.node) return leftRes;
    let node = leftRes.node;

    while (peek().type === "star" || peek().type === "slash") {
      const opTok = consume();
      const rightRes = parseUnary();
      if (rightRes.error || !rightRes.node) return rightRes;
      node = {
        kind: "binary",
        op: opTok.type === "star" ? "*" : "/",
        left: node,
        right: rightRes.node,
      };
    }

    return { node };
  }

  function parseUnary(): { node: AstNode | null; error?: FormulaError } {
    const t = peek();
    if (t.type === "plus" || t.type === "minus") {
      consume();
      const operandRes = parseUnary();
      if (operandRes.error || !operandRes.node) return operandRes;
      return {
        node: {
          kind: "unary",
          op: t.type === "minus" ? "-" : "+",
          operand: operandRes.node,
        },
      };
    }
    return parsePostfix();
  }

  function parsePostfix(): { node: AstNode | null; error?: FormulaError } {
    const primRes = parsePrimary();
    if (primRes.error || !primRes.node) return primRes;
    let node = primRes.node;

    while (peek().type === "percent") {
      consume();
      node = { kind: "percent", operand: node };
    }

    return { node };
  }

  function parsePrimary(): { node: AstNode | null; error?: FormulaError } {
    const t = peek();

    if (t.type === "number") {
      consume();
      return { node: { kind: "number", value: Number(t.value) } };
    }

    if (t.type === "ident") {
      consume();
      vars.add(t.value);
      return { node: { kind: "variable", name: t.value } };
    }

    if (t.type === "lparen") {
      consume();
      const inner = parseExpression();
      if (inner.error || !inner.node) return inner;
      if (peek().type !== "rparen") {
        return {
          node: null,
          error: {
            code: "unclosed_paren",
            ml: "അടയ്ക്കാത്ത ബ്രാക്കറ്റ് ')' കുറവാണ്",
            en: "Missing closing parenthesis ')'",
          },
        };
      }
      consume();
      return inner;
    }

    return {
      node: null,
      error: {
        code: "unexpected_token",
        ml: `ഫോർമുലയിലെ പിശക്: "${t.value || "അവസാനം"}"`,
        en: `Unexpected token in formula: "${t.value || "end of input"}"`,
        detail: t.value,
      },
    };
  }

  const parsed = parseExpression();
  if (parsed.error || !parsed.node) {
    return { ast: null, variables: Array.from(vars), ...(parsed.error ? { error: parsed.error } : {}) };
  }

  if (peek().type !== "eof") {
    const extra = peek();
    return {
      ast: null,
      variables: Array.from(vars),
      error: {
        code: "unexpected_token",
        ml: `അധിക ചിഹ്നം/വാക്ക്: "${extra.value}"`,
        en: `Unexpected token: "${extra.value}"`,
        detail: extra.value,
      },
    };
  }

  return { ast: parsed.node, variables: Array.from(vars) };
}

export interface EvalResult {
  ok: boolean;
  value: number | null;
  unit: AllowanceUnit;
  referencedVariables: string[];
  missingVariables: string[];
  error?: FormulaError;
}

export function evaluateFormula(
  expression: string,
  variables: Record<string, FormulaVariable>,
  targetUnit: AllowanceUnit,
): EvalResult {
  if (!isValidUnit(targetUnit)) {
    return {
      ok: false,
      value: null,
      unit: "inch",
      referencedVariables: [],
      missingVariables: [],
      error: {
        code: "invalid_unit",
        ml: `സാധുവല്ലാത്ത യൂണിറ്റ്: "${String(targetUnit)}"`,
        en: `Invalid unit: "${String(targetUnit)}" (use inch or cm)`,
      },
    };
  }

  const parsed = parseFormula(expression);
  if (parsed.error || !parsed.ast) {
    return {
      ok: false,
      value: null,
      unit: targetUnit,
      referencedVariables: parsed.variables,
      missingVariables: [],
      ...(parsed.error ? { error: parsed.error } : {}),
    };
  }

  const missing: string[] = [];
  for (const name of parsed.variables) {
    const entry = variables[name];
    if (!entry || !Number.isFinite(entry.value)) {
      missing.push(name);
    }
  }

  if (missing.length > 0) {
    return {
      ok: false,
      value: null,
      unit: targetUnit,
      referencedVariables: parsed.variables,
      missingVariables: missing,
      error: {
        code: "missing_variable",
        ml: `അളവ് ലഭ്യമല്ല: ${missing.join(", ")}`,
        en: `Missing variable value(s): ${missing.join(", ")}`,
        detail: missing.join(", "),
      },
    };
  }

  let evalError: FormulaError | undefined;

  function evalNode(node: AstNode): number {
    if (evalError) return 0;

    switch (node.kind) {
      case "number":
        return node.value;
      case "variable": {
        const entry = variables[node.name];
        if (!entry) return 0;
        if (entry.unit === "unitless") return entry.value;
        if (!isValidUnit(entry.unit)) {
          evalError = {
            code: "invalid_unit",
            ml: `"${node.name}" എന്ന വേരിയബിളിന് സാധുവല്ലാത്ത യൂണിറ്റ്`,
            en: `Invalid unit on variable "${node.name}"`,
            detail: node.name,
          };
          return 0;
        }
        return convertUnit(entry.value, entry.unit, targetUnit);
      }
      case "unary": {
        const val = evalNode(node.operand);
        return node.op === "-" ? -val : val;
      }
      case "percent": {
        return evalNode(node.operand) / 100;
      }
      case "binary": {
        const left = evalNode(node.left);
        const right = evalNode(node.right);
        if (evalError) return 0;
        if (node.op === "+") return left + right;
        if (node.op === "-") return left - right;
        if (node.op === "*") return left * right;
        if (right === 0) {
          evalError = {
            code: "division_by_zero",
            ml: "പൂജ്യം കൊണ്ട് ഹരിക്കാൻ കഴിയില്ല",
            en: "Division by zero is not allowed",
          };
          return 0;
        }
        return left / right;
      }
    }
  }

  const result = evalNode(parsed.ast);
  if (evalError) {
    return {
      ok: false,
      value: null,
      unit: targetUnit,
      referencedVariables: parsed.variables,
      missingVariables: [],
      error: evalError,
    };
  }

  if (!Number.isFinite(result)) {
    return {
      ok: false,
      value: null,
      unit: targetUnit,
      referencedVariables: parsed.variables,
      missingVariables: [],
      error: {
        code: "invalid_number",
        ml: "കണക്കുകൂട്ടിയ ഫലം സാധുവല്ല",
        en: "Calculated result is not a finite number",
      },
    };
  }

  return {
    ok: true,
    value: result,
    unit: targetUnit,
    referencedVariables: parsed.variables,
    missingVariables: [],
  };
}

export interface DependencyResolution {
  orderedRuleKeys: string[];
  cycles: string[][];
  ruleResults: Record<string, EvalResult>;
}

/**
 * Resolves drafting rules in dependency order, detects circular dependencies,
 * and evaluates each enabled rule without intermediate rounding.
 */
export function resolveAndEvaluateRules(
  rules: readonly DraftingRule[],
  baseVariables: Record<string, FormulaVariable>,
): DependencyResolution {
  const enabledRules = rules.filter((r) => r.isEnabled);
  const byKey = new Map<string, DraftingRule>();
  for (const rule of enabledRules) {
    byKey.set(rule.ruleKey, rule);
  }

  const deps = new Map<string, string[]>();
  for (const rule of enabledRules) {
    const parsed = parseFormula(rule.expression);
    const ruleDeps = parsed.variables.filter((name) => byKey.has(name));
    deps.set(rule.ruleKey, ruleDeps);
  }

  const state = new Map<string, "unvisited" | "visiting" | "visited">();
  const stack: string[] = [];
  const ordered: string[] = [];
  const cycles: string[][] = [];
  const inCycle = new Set<string>();

  function visit(key: string) {
    const s = state.get(key) ?? "unvisited";
    if (s === "visited") return;
    if (s === "visiting") {
      const idx = stack.indexOf(key);
      const cycle = idx >= 0 ? [...stack.slice(idx), key] : [key, key];
      cycles.push(cycle);
      for (const node of cycle) inCycle.add(node);
      return;
    }

    state.set(key, "visiting");
    stack.push(key);
    for (const dep of deps.get(key) ?? []) {
      visit(dep);
    }
    stack.pop();
    state.set(key, "visited");
    ordered.push(key);
  }

  for (const rule of enabledRules) {
    visit(rule.ruleKey);
  }

  const env: Record<string, FormulaVariable> = { ...baseVariables };
  const ruleResults: Record<string, EvalResult> = {};

  for (const key of ordered) {
    const rule = byKey.get(key);
    if (!rule) continue;

    if (inCycle.has(key)) {
      ruleResults[key] = {
        ok: false,
        value: null,
        unit: rule.unit,
        referencedVariables: deps.get(key) ?? [],
        missingVariables: [],
        error: {
          code: "circular_dependency",
          ml: `സർക്കുലർ ഡിപെൻഡൻസി കണ്ടെത്തി: ${key}`,
          en: `Circular dependency detected involving "${key}"`,
          detail: key,
        },
      };
      continue;
    }

    const res = evaluateFormula(rule.expression, env, rule.unit);
    ruleResults[key] = res;

    if (res.ok && res.value !== null) {
      env[rule.ruleKey] = {
        key: rule.ruleKey,
        value: res.value,
        unit: rule.unit,
        labelMl: rule.nameMl,
        labelEn: rule.nameEn,
      };
    }
  }

  return { orderedRuleKeys: ordered, cycles, ruleResults };
}
