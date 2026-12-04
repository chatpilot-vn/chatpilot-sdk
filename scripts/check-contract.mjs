import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const specUrl = process.env.OPENAPI_URL ?? "https://chatpilot.vn/openapi.json";
const strict = process.argv.includes("--strict");
const manifest = JSON.parse(
  readFileSync(new URL("../contract/sdk-operations.json", import.meta.url), "utf8"),
);

const response = await fetch(specUrl).catch((error) => {
  console.error(`Could not fetch ${specUrl}: ${error instanceof Error ? error.message : error}`);
  process.exit(strict ? 1 : 0);
});

if (response.status === 404 || response.status === 403) {
  console.log(
    `Authoritative OpenAPI spec is not published yet at ${specUrl} (HTTP ${response.status}). See docs/cross-repo.md.`,
  );
  process.exit(strict ? 1 : 0);
}

if (!response.ok) {
  console.error(`OpenAPI fetch failed: HTTP ${response.status} ${specUrl}`);
  process.exit(1);
}

const spec = await response.json().catch(() => undefined);
if (!spec || typeof spec !== "object" || !spec.paths) {
  console.error(`OpenAPI document at ${specUrl} is not an object with paths.`);
  process.exit(strict ? 1 : 0);
}

const typeProperties = loadTypeProperties(
  fileURLToPath(new URL("../src/types.ts", import.meta.url)),
);
const problems = [];
const sdkKeys = new Set();

for (const operation of manifest.operations) {
  const key = `${operation.httpMethod} ${normalizePath(operation.path)}`;
  sdkKeys.add(key);
  const match = findOperation(spec, operation.httpMethod, operation.path);
  if (!match) {
    problems.push(
      `${operation.sdk} ${operation.httpMethod} ${operation.path} is missing from the spec.`,
    );
    continue;
  }
  if (!operation.requestType) continue;
  const expected = typeProperties.get(operation.requestType);
  if (!expected) {
    problems.push(`${operation.sdk} references unknown type ${operation.requestType}.`);
    continue;
  }
  const actual =
    operation.requestIn === "query" ? queryProperties(spec, match) : bodyProperties(spec, match);
  if (!actual) {
    problems.push(`${operation.sdk} has no ${operation.requestIn} schema in the spec.`);
    continue;
  }
  compareProperties(operation.sdk, expected, actual, problems);
}

for (const [path, item] of Object.entries(spec.paths ?? {})) {
  for (const method of Object.keys(item)) {
    if (!["get", "post", "put", "delete", "patch"].includes(method)) continue;
    const key = `${method.toUpperCase()} ${normalizePath(path)}`;
    if (!sdkKeys.has(key)) {
      problems.push(`Spec operation ${method.toUpperCase()} ${path} has no SDK method.`);
    }
  }
}

if (problems.length > 0) {
  console.error(`OpenAPI drift against ${specUrl}:`);
  for (const problem of problems) console.error(`  ${problem}`);
  process.exit(1);
}

console.log(`contract ok ${specUrl}`);

function normalizePath(path) {
  return path
    .split("/")
    .map((segment) => (segment.startsWith("{") && segment.endsWith("}") ? "{}" : segment))
    .join("/");
}

function findOperation(spec, method, path) {
  const wanted = normalizePath(path);
  for (const [specPath, item] of Object.entries(spec.paths ?? {})) {
    if (normalizePath(specPath) !== wanted) continue;
    const operation = item[method.toLowerCase()];
    if (operation) return { pathItem: item, operation };
  }
  return undefined;
}

function bodyProperties(spec, match) {
  const content = match.operation.requestBody?.content ?? {};
  const media = content["application/json"] ?? content["application/*+json"];
  return schemaProperties(spec, media?.schema);
}

function queryProperties(spec, match) {
  const parameters = [...(match.pathItem.parameters ?? []), ...(match.operation.parameters ?? [])];
  const properties = {};
  for (const parameter of parameters) {
    const resolved = parameter.$ref ? resolveRef(spec, parameter) : parameter;
    if (resolved?.in === "query" && typeof resolved.name === "string") {
      properties[resolved.name] = resolved.schema ?? { type: "string" };
    }
  }
  return properties;
}

function schemaProperties(spec, schema) {
  const resolved = resolveSchema(spec, schema);
  if (!resolved?.properties) return undefined;
  return resolved.properties;
}

function resolveSchema(spec, schema) {
  if (!schema) return undefined;
  if (schema.$ref) return resolveSchema(spec, resolveRef(spec, schema));
  if (Array.isArray(schema.allOf)) {
    const properties = {};
    for (const part of schema.allOf) {
      Object.assign(properties, resolveSchema(spec, part)?.properties ?? {});
    }
    return { properties };
  }
  return schema;
}

function resolveRef(spec, node) {
  const ref = node.$ref;
  if (typeof ref !== "string" || !ref.startsWith("#/")) return undefined;
  let current = spec;
  for (const part of ref.slice(2).split("/")) {
    current = current?.[part];
  }
  return current;
}

function compareProperties(label, expected, actual, problems) {
  const actualNames = new Set(Object.keys(actual));
  for (const property of expected) {
    if (!actualNames.has(property.name)) {
      problems.push(`${label} property ${property.name} is missing from the spec.`);
      continue;
    }
    if (!property.nested) continue;
    const nestedExpected = typeProperties.get(property.nested);
    const nestedActual = schemaProperties(spec, actual[property.name]);
    if (nestedExpected && nestedActual) {
      compareProperties(`${label}.${property.name}`, nestedExpected, nestedActual, problems);
    }
  }
  for (const name of actualNames) {
    if (!expected.some((property) => property.name === name)) {
      problems.push(`${label} spec property ${name} is not on the SDK type.`);
    }
  }
}

function loadTypeProperties(fileName) {
  const program = ts.createProgram([fileName], {
    strict: true,
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.ESNext,
  });
  const source = program.getSourceFile(fileName);
  if (!source) throw new Error(`Could not read ${fileName}`);
  const map = new Map();
  for (const statement of source.statements) {
    if (!ts.isInterfaceDeclaration(statement)) continue;
    const properties = [];
    for (const member of statement.members) {
      if (!ts.isPropertySignature(member) || !member.name || !ts.isIdentifier(member.name))
        continue;
      let nested;
      if (
        member.type &&
        ts.isTypeReferenceNode(member.type) &&
        ts.isIdentifier(member.type.typeName)
      ) {
        nested = member.type.typeName.text;
      }
      properties.push({ name: member.name.text, nested });
    }
    map.set(statement.name.text, properties);
  }
  return map;
}
