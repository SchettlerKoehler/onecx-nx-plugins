/**
 * Reading spec files. Free of @nx/devkit, because create-workspace uses it
 * before there is a workspace.
 */
export * from './model';
export { parseSpec, readSpecFile, SpecError } from './parse-spec';
export { familyOf, schemaPath } from './structure';
export { encodeSpec, readNewAppSpec } from './new-app';
