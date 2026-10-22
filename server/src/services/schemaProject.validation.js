export function isValidSchemaProjectPayload(id, name, schema) {
  return typeof id === "string"
    && id.length >= 1
    && id.length <= 100
    && typeof name === "string"
    && name.trim().length >= 1
    && name.length <= 120
    && schema !== null
    && typeof schema === "object"
    && !Array.isArray(schema)
    && schema.id === id
    && schema.name === name
    && Array.isArray(schema.tables)
    && Array.isArray(schema.relationships);
}
