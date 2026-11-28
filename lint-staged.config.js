// Runs on staged files only (husky pre-commit). Package boundaries are checked by `pnpm -w lint`.
export default {
  '*.{ts,tsx,js,mjs,cjs}': ['eslint --max-warnings=0 --fix', 'prettier --write'],
  '*.{json,yml,yaml,css,html}': ['prettier --write --ignore-unknown'],
};
