import { readFileSync } from "node:fs";
import ts from "typescript";

/**
 * Reads the public props of a component from its source, for the parity test:
 * a React props type, or a Vue file's props, events (`saved` → `onSaved`) and
 * slots. Nothing is imported or rendered.
 */
const SCRIPT = /<script setup[^>]*>([\s\S]*?)<\/script>/;
const TEMPLATE = /<template>([\s\S]*)<\/template>/;
const PARAMETERS_OF = /^Parameters<typeof (\w+)>\[0\]$/;
const SLOT = /<slot\b[^>]*?\s(:?)name="([^"]+)"/g;

const parse = (path: string, text: string) =>
  ts.createSourceFile(
    path,
    text,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX
  );

const memberNames = (members: readonly ts.TypeElement[]): string[] =>
  members.flatMap((member) =>
    member.name &&
    (ts.isIdentifier(member.name) || ts.isStringLiteral(member.name))
      ? [member.name.text]
      : []
  );

/**
 * The members of an interface, an object type, or a component function's
 * props of a file (intersections and `Parameters<typeof Other>[0]` included).
 */
export function reactProps(path: string, name: string): string[] {
  const file = parse(path, readFileSync(path, "utf8"));
  const read = (type: ts.TypeNode | undefined): string[] => {
    if (!type) {
      return [];
    }
    if (ts.isTypeLiteralNode(type)) {
      return memberNames(type.members);
    }
    if (ts.isIntersectionTypeNode(type)) {
      return type.types.flatMap(read);
    }
    const other = PARAMETERS_OF.exec(type.getText(file))?.[1];
    if (other) {
      return declared(other);
    }
    return ts.isTypeReferenceNode(type)
      ? declared(type.typeName.getText(file))
      : [];
  };
  const declared = (wanted: string): string[] => {
    for (const statement of file.statements) {
      if (
        ts.isInterfaceDeclaration(statement) &&
        statement.name.text === wanted
      ) {
        return memberNames(statement.members);
      }
      if (
        ts.isTypeAliasDeclaration(statement) &&
        statement.name.text === wanted
      ) {
        return read(statement.type);
      }
      if (
        ts.isFunctionDeclaration(statement) &&
        statement.name?.text === wanted
      ) {
        return read(statement.parameters[0]?.type);
      }
    }
    return [];
  };
  const found = declared(name);
  if (!found.length) {
    throw new Error(`No props found for ${name} in ${path}`);
  }
  return [...new Set(found)].sort();
}

const eventProp = (event: string) =>
  `on${event.charAt(0).toUpperCase()}${event.slice(1)}`;

/** A Vue component's props and events, by their React names, and its slots. */
export function vueProps(path: string): { props: string[]; slots: string[] } {
  const source = readFileSync(path, "utf8");
  const script = SCRIPT.exec(source)?.[1] ?? "";
  const found: Record<string, string[]> = { defineProps: [], defineEmits: [] };
  const visit = (node: ts.Node) => {
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression)) {
      const type = node.typeArguments?.[0];
      const name = node.expression.text;
      if (type && ts.isTypeLiteralNode(type) && name in found) {
        found[name] = memberNames(type.members);
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(parse(path, script));
  const slots = [...(TEMPLATE.exec(source)?.[1] ?? "").matchAll(SLOT)].map(
    (match) => match[2] ?? ""
  );
  return {
    props: [
      ...new Set([
        ...(found.defineProps ?? []),
        ...(found.defineEmits ?? []).map(eventProp),
      ]),
    ].sort(),
    slots: [...new Set(slots)].sort(),
  };
}
