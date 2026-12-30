/**
 * ts-jest copies the shebang of the command line entry point, which is a syntax
 * error inside the module wrapper of Jest. The line stays, so coverage and
 * stack traces keep their line numbers.
 */
const tsJest = require('ts-jest').default;

module.exports = {
  createTransformer(config) {
    const transformer = tsJest.createTransformer(config);
    return {
      process: (source, path, options) => {
        const result = transformer.process(source, path, options);
        return { ...result, code: result.code.replace(/^#!.*/, '') };
      },
    };
  },
};
