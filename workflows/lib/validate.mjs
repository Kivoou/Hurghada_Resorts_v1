/**
 * Minimal JSON-Schema validator covering the keywords used in
 * schema/resort.schema.json (type incl. arrays, enum, min/max, pattern,
 * minLength, minItems, uniqueItems, items, required, additionalProperties).
 * No external deps.
 */
const TYPE_CHECKS = {
  object: (v) => v !== null && typeof v === 'object' && !Array.isArray(v),
  array: Array.isArray,
  string: (v) => typeof v === 'string',
  number: (v) => typeof v === 'number' && Number.isFinite(v),
  integer: Number.isInteger,
  null: (v) => v === null,
};

export function validate(value, node, pointer = '') {
  const at = pointer || '/';
  if (node.type) {
    const types = [node.type].flat();
    if (!types.some((t) => TYPE_CHECKS[t](value))) return [`${at}: expected ${types.join('|')}`];
    if (value === null) return []; // null passed an explicit "null" type; skip other keywords
  }
  const errors = [];
  const fail = (msg) => errors.push(`${at}: ${msg}`);
  if (node.enum && !node.enum.includes(value)) fail(`"${value}" not in enum`);
  if (node.minimum !== undefined && value < node.minimum) fail(`${value} < ${node.minimum}`);
  if (node.maximum !== undefined && value > node.maximum) fail(`${value} > ${node.maximum}`);
  if (node.minLength !== undefined && value.length < node.minLength) fail('too short');
  if (node.pattern && !new RegExp(node.pattern).test(value)) fail(`"${value}" !~ ${node.pattern}`);
  if (Array.isArray(value)) {
    if (node.minItems !== undefined && value.length < node.minItems) fail('too few items');
    if (node.uniqueItems && new Set(value).size !== value.length) fail('duplicate items');
    if (node.items) value.forEach((item, i) => errors.push(...validate(item, node.items, `${pointer}/${i}`)));
  } else if (TYPE_CHECKS.object(value)) {
    for (const key of node.required ?? []) if (!(key in value)) fail(`missing "${key}"`);
    for (const [key, child] of Object.entries(value)) {
      if (node.properties?.[key]) errors.push(...validate(child, node.properties[key], `${pointer}/${key}`));
      else if (node.additionalProperties === false) fail(`unexpected "${key}"`);
    }
  }
  return errors;
}
